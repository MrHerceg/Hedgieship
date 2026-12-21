"""Shared & Personal Dream Piggy Banks («Копилки на мечту») API — couple spaces only."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import CURRENCY_SYMBOLS, VALID_CURRENCIES, require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import Couple, PiggyBank, PiggyBankEntry, User
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message

router = APIRouter(prefix="/piggy", tags=["piggy"])

VALID_SCOPES = {"shared", "personal"}
VALID_PIGGY_ICONS = {"piggy", "plane", "home", "gift", "ring", "star", "camera", "car"}
VALID_PIGGY_COLORS = {"rose", "mint", "sky", "peach", "lavender", "gold"}


class CreatePiggyRequest(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    target_amount: Decimal = Field(gt=Decimal("0"), le=Decimal("999999999"))
    scope: str = Field(default="shared")  # shared | personal
    currency: str | None = Field(default=None)
    note: str | None = Field(default=None, max_length=400)
    icon_key: str = Field(default="piggy")
    color_theme: str = Field(default="rose")


class UpdatePiggyRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    target_amount: Decimal | None = Field(default=None, gt=Decimal("0"), le=Decimal("999999999"))
    note: str | None = Field(default=None, max_length=400)
    icon_key: str | None = None
    color_theme: str | None = None


class ContributePiggyRequest(BaseModel):
    amount: Decimal = Field(gt=Decimal("0"), le=Decimal("999999999"))
    direction: str = Field(default="deposit")  # deposit | withdraw
    note: str | None = Field(default=None, max_length=200)


def _require_couple_space(couple: Couple) -> None:
    if getattr(couple, "space_type", "couple") == "friend":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Копилки доступны только в пространстве «Пара»",
        )


def _can_manage(bank: PiggyBank, user_id: int) -> bool:
    return bank.scope == "shared" or bank.owner_user_id == user_id


def _fmt_money(amount: Decimal, currency: str) -> str:
    sym = CURRENCY_SYMBOLS.get(currency, currency)
    f = float(amount)
    formatted = f"{int(f):,}".replace(",", " ") if f.is_integer() else f"{f:,.2f}".replace(",", " ")
    return f"{formatted} {sym}"


def _serialize_bank(
    bank: PiggyBank,
    current_user: User,
    users_by_id: dict[int, User],
    entries: list[PiggyBankEntry],
) -> dict[str, Any]:
    owner = users_by_id.get(bank.owner_user_id)
    can_manage = _can_manage(bank, current_user.id)
    target = float(bank.target_amount or Decimal("1"))
    current = float(bank.current_amount or Decimal("0"))
    pct = min(100, int(round((current / target) * 100))) if target > 0 else 0
    is_goal_reached = (bank.current_amount or Decimal("0")) >= (bank.target_amount or Decimal("1"))

    serialized_entries = []
    for e in entries[:15]:
        actor = users_by_id.get(e.user_id) if e.user_id else None
        serialized_entries.append(
            {
                "id": e.id,
                "amount": float(e.amount),
                "note": e.note,
                "user_id": e.user_id,
                "user_name": actor.display_name if actor else "Партнёр",
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
        )

    return {
        "id": bank.id,
        "scope": bank.scope,
        "scope_label": "Общая" if bank.scope == "shared" else "Личная",
        "owner_user_id": bank.owner_user_id,
        "owner_name": owner.display_name if owner else "Партнёр",
        "is_mine": bank.owner_user_id == current_user.id,
        "can_manage": can_manage,
        "title": bank.title,
        "note": bank.note,
        "icon_key": bank.icon_key if bank.icon_key in VALID_PIGGY_ICONS else "piggy",
        "color_theme": bank.color_theme if bank.color_theme in VALID_PIGGY_COLORS else "rose",
        "target_amount": target,
        "current_amount": current,
        "remaining_amount": max(0.0, round(target - current, 2)),
        "currency": bank.currency,
        "currency_symbol": CURRENCY_SYMBOLS.get(bank.currency, bank.currency),
        "progress_pct": pct,
        "is_goal_reached": is_goal_reached,
        "can_smash": can_manage and (not bank.is_broken) and is_goal_reached,
        "is_broken": bank.is_broken,
        "broken_at": bank.broken_at.isoformat() if bank.broken_at else None,
        "created_at": bank.created_at.isoformat() if bank.created_at else None,
        "entries": serialized_entries,
    }


@router.get("")
async def list_piggy_banks(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}

    res = await db.execute(
        select(PiggyBank)
        .where(PiggyBank.couple_id == couple.id)
        .order_by(PiggyBank.is_broken.asc(), PiggyBank.id.desc())
    )
    banks = list(res.scalars().all())
    bank_ids = [b.id for b in banks]

    entries_by_bank: dict[int, list[PiggyBankEntry]] = {bid: [] for bid in bank_ids}
    if bank_ids:
        e_res = await db.execute(
            select(PiggyBankEntry)
            .where(PiggyBankEntry.piggy_bank_id.in_(bank_ids))
            .order_by(PiggyBankEntry.id.desc())
        )
        for entry in e_res.scalars().all():
            entries_by_bank.setdefault(entry.piggy_bank_id, []).append(entry)

    active: list[dict[str, Any]] = []
    broken: list[dict[str, Any]] = []
    for b in banks:
        item = _serialize_bank(b, current_user, users_by_id, entries_by_bank.get(b.id, []))
        if b.is_broken:
            broken.append(item)
        else:
            active.append(item)

    return {
        "active": active,
        "broken": broken,
        "summary": {
            "active_count": len(active),
            "shared_count": sum(1 for x in active if x["scope"] == "shared"),
            "personal_count": sum(1 for x in active if x["scope"] == "personal"),
            "broken_count": len(broken),
        },
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_piggy_bank(
    body: CreatePiggyRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Введите название копилки")

    scope = body.scope if body.scope in VALID_SCOPES else "shared"
    currency = (body.currency or couple.currency or "BYN").upper()
    if currency not in VALID_CURRENCIES:
        currency = couple.currency if couple.currency in VALID_CURRENCIES else "BYN"
    icon_key = body.icon_key if body.icon_key in VALID_PIGGY_ICONS else "piggy"
    color_theme = body.color_theme if body.color_theme in VALID_PIGGY_COLORS else "rose"
    note = body.note.strip() if body.note else None

    bank = PiggyBank(
        couple_id=couple.id,
        owner_user_id=current_user.id,
        scope=scope,
        title=title[:160],
        note=note[:400] if note else None,
        icon_key=icon_key,
        color_theme=color_theme,
        target_amount=body.target_amount.quantize(Decimal("0.01")),
        current_amount=Decimal("0.00"),
        currency=currency,
    )
    db.add(bank)
    await db.commit()
    await db.refresh(bank)

    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        scope_word = "общую копилку" if scope == "shared" else "личную копилку"
        msg = (
            f"🐷 {current_user.display_name} открыл(а) {scope_word} «{bank.title}» — "
            f"цель {_fmt_money(bank.target_amount, bank.currency)}"
        )
        background_tasks.add_task(
            send_telegram_message,
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {"piggy": _serialize_bank(bank, current_user, users_by_id, [])}


@router.post("/{bank_id}/contribute")
async def contribute_piggy_bank(
    bank_id: int,
    body: ContributePiggyRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(PiggyBank)
        .where(PiggyBank.id == bank_id, PiggyBank.couple_id == couple.id)
        .with_for_update()
    )
    bank = res.scalar_one_or_none()
    if bank is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Копилка не найдена")
    if bank.is_broken:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Эта копилка уже разбита")
    if not _can_manage(bank, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Пополнять личную копилку может только её владелец",
        )

    direction = body.direction if body.direction in {"deposit", "withdraw"} else "deposit"
    delta = body.amount.quantize(Decimal("0.01"))
    if direction == "withdraw":
        if delta > bank.current_amount:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="В копилке недостаточно средств для снятия этой суммы",
            )
        signed_amount = -delta
    else:
        if bank.current_amount + delta > Decimal("9999999999.99"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Превышена максимальная сумма копилки",
            )
        signed_amount = delta

    was_reached = bank.current_amount >= bank.target_amount
    bank.current_amount = max(Decimal("0.00"), (bank.current_amount + signed_amount).quantize(Decimal("0.01")))
    now_reached = bank.current_amount >= bank.target_amount
    goal_just_reached = (not was_reached) and now_reached

    entry = PiggyBankEntry(
        piggy_bank_id=bank.id,
        user_id=current_user.id,
        amount=signed_amount,
        note=body.note.strip()[:200] if body.note and body.note.strip() else None,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(bank)

    e_res = await db.execute(
        select(PiggyBankEntry)
        .where(PiggyBankEntry.piggy_bank_id == bank.id)
        .order_by(PiggyBankEntry.id.desc())
        .limit(15)
    )
    entries = list(e_res.scalars().all())
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None and direction == "deposit":
        pct = min(100, int(round((float(bank.current_amount) / float(bank.target_amount)) * 100)))
        if goal_just_reached:
            msg = (
                f"🎯 {current_user.display_name} добавил(а) +{_fmt_money(delta, bank.currency)} в копилку «{bank.title}»!\n"
                f"Цель 100% собрана ({_fmt_money(bank.current_amount, bank.currency)}) — можно разбивать копилку! 🪙"
            )
        else:
            msg = (
                f"🪙 {current_user.display_name} пополнил(а) копилку «{bank.title}» на +{_fmt_money(delta, bank.currency)}\n"
                f"Собрано {_fmt_money(bank.current_amount, bank.currency)} из {_fmt_money(bank.target_amount, bank.currency)} ({pct}%)"
            )
        background_tasks.add_task(
            send_telegram_message,
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {
        "piggy": _serialize_bank(bank, current_user, users_by_id, entries),
        "goal_just_reached": goal_just_reached,
    }


@router.post("/{bank_id}/smash")
async def smash_piggy_bank(
    bank_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(PiggyBank)
        .where(PiggyBank.id == bank_id, PiggyBank.couple_id == couple.id)
        .with_for_update()
    )
    bank = res.scalar_one_or_none()
    if bank is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Копилка не найдена")
    if bank.is_broken:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Эта копилка уже разбита")
    if not _can_manage(bank, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Разбить личную копилку может только её владелец",
        )
    if bank.current_amount < bank.target_amount:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала накопите 100% суммы, чтобы разбить копилку",
        )

    bank.is_broken = True
    bank.broken_at = datetime.utcnow()
    await db.commit()
    await db.refresh(bank)

    e_res = await db.execute(
        select(PiggyBankEntry)
        .where(PiggyBankEntry.piggy_bank_id == bank.id)
        .order_by(PiggyBankEntry.id.desc())
        .limit(15)
    )
    entries = list(e_res.scalars().all())
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None:
        msg = (
            f"🎉 {current_user.display_name} разбил(а) копилку «{bank.title}»!\n"
            f"Накоплено {_fmt_money(bank.current_amount, bank.currency)} — пусть мечта скорее сбудется ✨"
        )
        background_tasks.add_task(
            send_telegram_message,
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {"piggy": _serialize_bank(bank, current_user, users_by_id, entries)}


@router.patch("/{bank_id}")
async def update_piggy_bank(
    bank_id: int,
    body: UpdatePiggyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(PiggyBank).where(PiggyBank.id == bank_id, PiggyBank.couple_id == couple.id)
    )
    bank = res.scalar_one_or_none()
    if bank is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Копилка не найдена")
    if bank.is_broken:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Нельзя редактировать разбитую копилку")
    if not _can_manage(bank, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Редактировать личную копилку может только её владелец",
        )

    if body.title is not None and body.title.strip():
        bank.title = body.title.strip()[:160]
    if body.target_amount is not None:
        bank.target_amount = body.target_amount.quantize(Decimal("0.01"))
    if body.note is not None:
        bank.note = body.note.strip()[:400] if body.note.strip() else None
    if body.icon_key is not None and body.icon_key in VALID_PIGGY_ICONS:
        bank.icon_key = body.icon_key
    if body.color_theme is not None and body.color_theme in VALID_PIGGY_COLORS:
        bank.color_theme = body.color_theme

    await db.commit()
    await db.refresh(bank)

    e_res = await db.execute(
        select(PiggyBankEntry)
        .where(PiggyBankEntry.piggy_bank_id == bank.id)
        .order_by(PiggyBankEntry.id.desc())
        .limit(15)
    )
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    return {"piggy": _serialize_bank(bank, current_user, users_by_id, list(e_res.scalars().all()))}


@router.delete("/{bank_id}")
async def delete_piggy_bank(
    bank_id: int,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(PiggyBank).where(PiggyBank.id == bank_id, PiggyBank.couple_id == couple.id)
    )
    bank = res.scalar_one_or_none()
    if bank is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Копилка не найдена")
    if not _can_manage(bank, current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Удалить личную копилку может только её владелец",
        )

    await db.delete(bank)
    await db.commit()
    return {"deleted": True, "id": bank_id}

