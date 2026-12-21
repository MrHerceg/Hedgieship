"""Time-Capsule Letters («Письмо в будущее» / Почта) API — couple spaces only, strict server content lock."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Couple, TimeCapsuleLetter, User
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.pet_logic import format_date_ru

router = APIRouter(prefix="/letters", tags=["letters"])

VALID_ENVELOPES = {"cream", "blush", "lavender", "sage", "starry"}


class CreateLetterRequest(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    body: str = Field(min_length=1, max_length=4000)
    open_date: date
    envelope_theme: str = Field(default="cream")


def _require_couple_space(couple: Couple) -> None:
    if getattr(couple, "space_type", "couple") == "friend":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Почта и письма в будущее доступны только в пространстве «Пара»",
        )


def _serialize_letter(
    letter: TimeCapsuleLetter,
    current_user: User,
    users_by_id: dict[int, User],
    today: date,
    reveal_body_for_recipient: bool = False,
) -> dict[str, Any]:
    sender = users_by_id.get(letter.sender_user_id)
    recipient = users_by_id.get(letter.recipient_user_id) if letter.recipient_user_id else None
    is_sender = letter.sender_user_id == current_user.id
    days_left = max(0, (letter.open_date - today).days)
    is_due = today >= letter.open_date

    if letter.is_opened:
        status_key = "opened"
    elif is_due:
        status_key = "ready"
    else:
        status_key = "sealed"

    # STRICT PRIVACY: recipient never receives letter body until open_date AND opened (or explicit /open call)
    include_body = is_sender or (is_due and (letter.is_opened or reveal_body_for_recipient))

    return {
        "id": letter.id,
        "title": letter.title,
        "body": letter.body if include_body else None,
        "envelope_theme": letter.envelope_theme if letter.envelope_theme in VALID_ENVELOPES else "cream",
        "open_date": letter.open_date.isoformat(),
        "open_date_label": format_date_ru(letter.open_date),
        "days_left": days_left,
        "status": status_key,
        "is_opened": letter.is_opened,
        "opened_at": letter.opened_at.isoformat() if letter.opened_at else None,
        "created_at": letter.created_at.isoformat() if letter.created_at else None,
        "created_date_label": format_date_ru(letter.created_at.date()) if letter.created_at else "",
        "sender_user_id": letter.sender_user_id,
        "sender_name": sender.display_name if sender else "Партнёр",
        "recipient_name": recipient.display_name if recipient else None,
        "is_sender": is_sender,
        "can_open": (not is_sender) and is_due,
        "can_delete": is_sender and (not letter.is_opened),
    }


@router.get("")
async def list_letters(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    today = settings.today_local()

    res = await db.execute(
        select(TimeCapsuleLetter)
        .where(TimeCapsuleLetter.couple_id == couple.id)
        .order_by(TimeCapsuleLetter.is_opened.asc(), TimeCapsuleLetter.open_date.asc(), TimeCapsuleLetter.id.desc())
    )
    rows = list(res.scalars().all())

    inbox: list[dict[str, Any]] = []
    sent: list[dict[str, Any]] = []
    for row in rows:
        item = _serialize_letter(row, current_user, users_by_id, today)
        if item["is_sender"]:
            sent.append(item)
        else:
            inbox.append(item)

    # Sort inbox: ready-to-open first, then sealed (nearest date first), then opened (newest first)
    status_rank = {"ready": 0, "sealed": 1, "opened": 2}
    inbox.sort(key=lambda x: (status_rank.get(x["status"], 9), x["open_date"], -x["id"]))

    ready_unread = sum(1 for x in inbox if x["status"] == "ready")
    sealed_inbox = sum(1 for x in inbox if x["status"] == "sealed")
    opened_inbox = sum(1 for x in inbox if x["status"] == "opened")

    return {
        "inbox": inbox,
        "sent": sent,
        "summary": {
            "ready_unread": ready_unread,
            "sealed_inbox": sealed_inbox,
            "opened_inbox": opened_inbox,
            "total_sent": len(sent),
        },
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_letter(
    body: CreateLetterRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    users_by_id = {m.id: m for m in members}
    today = settings.today_local()

    if body.open_date < today:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Дата открытия письма не может быть в прошлом",
        )
    if body.open_date > today + timedelta(days=3660):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Выберите дату открытия не дальше чем через 10 лет",
        )

    title = body.title.strip()
    text_body = body.body.strip()
    if not title or not text_body:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Заполните тему и текст письма")

    env = body.envelope_theme if body.envelope_theme in VALID_ENVELOPES else "cream"
    opens_today = body.open_date == today

    letter = TimeCapsuleLetter(
        couple_id=couple.id,
        sender_user_id=current_user.id,
        recipient_user_id=partner.id if partner else None,
        title=title[:160],
        body=text_body[:4000],
        envelope_theme=env,
        open_date=body.open_date,
        is_opened=False,
        unlock_notified=opens_today,
    )
    db.add(letter)
    await db.commit()
    await db.refresh(letter)

    # STRICT PRIVACY: bot NEVER reveals letter text — only tells partner to open the Mailbox in Mini App!
    if partner is not None:
        if opens_today:
            msg = (
                f"💌 Вам пришло письмо от {current_user.display_name}!\n"
                "Откройте раздел «Почта» в Hedgieship, чтобы распечатать конверт и прочитать его."
            )
        else:
            date_lbl = format_date_ru(letter.open_date)
            year_suffix = f" {letter.open_date.year}" if letter.open_date.year != today.year else ""
            msg = (
                f"✉️ {current_user.display_name} запечатал(а) для тебя письмо в будущее!\n"
                f"Конверт откроется {date_lbl}{year_suffix} — оно уже ждёт в разделе «Почта»."
            )
        background_tasks.add_task(
            send_telegram_message,
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {"letter": _serialize_letter(letter, current_user, users_by_id, today)}


@router.post("/{letter_id}/open")
async def open_letter(
    letter_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    today = settings.today_local()

    res = await db.execute(
        select(TimeCapsuleLetter)
        .where(TimeCapsuleLetter.id == letter_id, TimeCapsuleLetter.couple_id == couple.id)
        .with_for_update()
    )
    letter = res.scalar_one_or_none()
    if letter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Письмо не найдено")
    if letter.sender_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Распечатать конверт может только получатель письма",
        )
    if today < letter.open_date:
        date_lbl = format_date_ru(letter.open_date)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Письмо запечатано до {date_lbl}",
        )

    first_open = not letter.is_opened
    if first_open:
        letter.is_opened = True
        letter.opened_at = datetime.utcnow()
        letter.recipient_user_id = current_user.id
        letter.unlock_notified = True
        await db.commit()
        await db.refresh(letter)

    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    sender = users_by_id.get(letter.sender_user_id)

    if first_open and sender is not None and sender.id != current_user.id:
        msg = f"✨ {current_user.display_name} открыл(а) и прочитал(а) твоё письмо «{letter.title}»!"
        background_tasks.add_task(
            send_telegram_message,
            sender.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {
        "first_open": first_open,
        "letter": _serialize_letter(letter, current_user, users_by_id, today, reveal_body_for_recipient=True),
    }


@router.delete("/{letter_id}")
async def delete_letter(
    letter_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(TimeCapsuleLetter).where(
            TimeCapsuleLetter.id == letter_id, TimeCapsuleLetter.couple_id == couple.id
        )
    )
    letter = res.scalar_one_or_none()
    if letter is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Письмо не найдено")
    if letter.sender_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Удалить письмо может только отправитель",
        )
    if letter.is_opened:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Прочитанное письмо сохраняется в почтовом архиве",
        )

    await db.delete(letter)
    await db.commit()
    return {"deleted": True, "id": letter_id}

