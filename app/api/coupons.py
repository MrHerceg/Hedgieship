"""Love / Wish Coupons endpoints (couple spaces only)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Couple, LoveCoupon, User
from app.services.couple_service import get_space_members
from app.services.notifier import (
    format_space_notification,
    send_telegram_message,
    send_tracked_item_notification,
    sync_notification_item_removed,
)

router = APIRouter(prefix="/coupons", tags=["coupons"])

VALID_ICON_KEYS = {"heart", "spa", "coffee", "film", "utensils", "sparkles", "gift", "moon", "music", "star"}
VALID_COLORS = {"rose", "peach", "lavender", "mint", "gold", "sky"}

COUPON_PRESETS: list[dict[str, str]] = [
    {
        "title": "Массаж 20 минут",
        "description": "Расслабляющий массаж спины и плеч по первому требованию",
        "icon_key": "spa",
        "color_theme": "rose",
    },
    {
        "title": "Завтрак в постель",
        "description": "Любимый кофе и вкусный завтрак прямо с утра",
        "icon_key": "coffee",
        "color_theme": "peach",
    },
    {
        "title": "Выбор фильма без споров",
        "description": "Любой фильм или сериал на твой вкус и уютный вечер",
        "icon_key": "film",
        "color_theme": "lavender",
    },
    {
        "title": "Ужин за мой счёт",
        "description": "Любимое кафе, доставка или домашний ужин от меня",
        "icon_key": "utensils",
        "color_theme": "gold",
    },
    {
        "title": "День без домашних дел",
        "description": "Я беру на себя все дела по дому на целый день",
        "icon_key": "sparkles",
        "color_theme": "mint",
    },
    {
        "title": "Долгие обнимашки",
        "description": "Внезапная порция тепла и внимания без телефона",
        "icon_key": "heart",
        "color_theme": "sky",
    },
]


class CreateCouponRequest(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=400)
    icon_key: str = Field(default="heart")
    color_theme: str = Field(default="rose")
    expires_at: date | None = None


def _require_couple_space(couple: Couple) -> None:
    if getattr(couple, "space_type", "couple") == "friend":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Купоны любви доступны только в пространстве «Пара»",
        )


def _serialize_coupon(
    c: LoveCoupon,
    current_user: User,
    users_by_id: dict[int, User],
    today: date,
) -> dict[str, Any]:
    creator = users_by_id.get(c.created_by_user_id)
    recipient = users_by_id.get(c.recipient_user_id) if c.recipient_user_id else None
    is_mine_gifted = c.created_by_user_id == current_user.id
    is_expired = (not c.is_used) and (c.expires_at is not None) and (c.expires_at < today)
    can_use = (not is_mine_gifted) and (not c.is_used) and (not is_expired)
    can_delete = is_mine_gifted and (not c.is_used)

    return {
        "id": c.id,
        "title": c.title,
        "description": c.description,
        "icon_key": c.icon_key if c.icon_key in VALID_ICON_KEYS else "heart",
        "color_theme": c.color_theme if c.color_theme in VALID_COLORS else "rose",
        "expires_at": c.expires_at.isoformat() if c.expires_at else None,
        "is_used": c.is_used,
        "is_expired": is_expired,
        "used_at": c.used_at.isoformat() if c.used_at else None,
        "created_at": c.created_at.isoformat() if c.created_at else None,
        "created_by_user_id": c.created_by_user_id,
        "created_by_name": creator.display_name if creator else "Партнёр",
        "recipient_name": recipient.display_name if recipient else None,
        "is_mine_gifted": is_mine_gifted,
        "can_use": can_use,
        "can_delete": can_delete,
    }


@router.get("")
async def list_coupons(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    today = settings.today_local()

    res = await db.execute(
        select(LoveCoupon)
        .where(LoveCoupon.couple_id == couple.id)
        .order_by(LoveCoupon.is_used.asc(), LoveCoupon.id.desc())
    )
    items = list(res.scalars().all())

    received: list[dict[str, Any]] = []
    gifted: list[dict[str, Any]] = []
    for c in items:
        s = _serialize_coupon(c, current_user, users_by_id, today)
        if s["is_mine_gifted"]:
            gifted.append(s)
        else:
            received.append(s)

    active_received = sum(1 for x in received if not x["is_used"] and not x["is_expired"])
    active_gifted = sum(1 for x in gifted if not x["is_used"] and not x["is_expired"])

    return {
        "presets": COUPON_PRESETS,
        "received": received,
        "gifted": gifted,
        "summary": {
            "active_received": active_received,
            "active_gifted": active_gifted,
            "used_total": sum(1 for c in items if c.is_used),
        },
    }


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_coupon(
    body: CreateCouponRequest,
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

    if body.expires_at is not None and body.expires_at < today:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Срок действия купона не может быть в прошлом",
        )

    title = body.title.strip()
    if not title:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Введите название купона")

    icon_key = body.icon_key if body.icon_key in VALID_ICON_KEYS else "heart"
    color_theme = body.color_theme if body.color_theme in VALID_COLORS else "rose"
    desc = body.description.strip() if body.description else None

    coupon = LoveCoupon(
        couple_id=couple.id,
        created_by_user_id=current_user.id,
        recipient_user_id=partner.id if partner else None,
        title=title[:140],
        description=desc[:400] if desc else None,
        icon_key=icon_key,
        color_theme=color_theme,
        expires_at=body.expires_at,
    )
    db.add(coupon)
    await db.commit()
    await db.refresh(coupon)

    if partner is not None:
        desc_line = f"\n«{coupon.description}»" if coupon.description else ""
        msg = f"🎟 {current_user.display_name} подарил(а) тебе купон: «{coupon.title}»{desc_line}"
        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "coupons",
            coupon.id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple.name,
            couple.space_type,
        )

    return {"coupon": _serialize_coupon(coupon, current_user, users_by_id, today)}


@router.post("/{coupon_id}/use")
async def use_coupon(
    coupon_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)
    today = settings.today_local()

    res = await db.execute(
        select(LoveCoupon)
        .where(LoveCoupon.id == coupon_id, LoveCoupon.couple_id == couple.id)
        .with_for_update()
    )
    coupon = res.scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Купон не найден")
    if coupon.created_by_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Активировать купон может только получатель",
        )
    if coupon.is_used:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Этот купон уже активирован")
    if coupon.expires_at is not None and coupon.expires_at < today:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Срок действия этого купона истёк")

    coupon.is_used = True
    coupon.used_at = datetime.utcnow()
    coupon.used_by_user_id = current_user.id
    coupon.recipient_user_id = current_user.id
    await db.commit()
    await db.refresh(coupon)

    members = await get_space_members(db, couple.id)
    users_by_id = {m.id: m for m in members}
    creator = users_by_id.get(coupon.created_by_user_id)

    background_tasks.add_task(sync_notification_item_removed, couple.id, "coupons", [coupon.id])
    if creator is not None and creator.id != current_user.id:
        msg = f"🎉 {current_user.display_name} активировал(а) купон «{coupon.title}»!\nПора исполнять обещание 💛"
        background_tasks.add_task(
            send_telegram_message,
            creator.telegram_id,
            format_space_notification(couple.name, couple.space_type, msg),
            couple_id=couple.id,
        )

    return {"coupon": _serialize_coupon(coupon, current_user, users_by_id, today)}


@router.delete("/{coupon_id}")
async def delete_coupon(
    coupon_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    _require_couple_space(couple)

    res = await db.execute(
        select(LoveCoupon).where(LoveCoupon.id == coupon_id, LoveCoupon.couple_id == couple.id)
    )
    coupon = res.scalar_one_or_none()
    if coupon is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Купон не найден")
    if coupon.created_by_user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Удалить купон может только тот, кто его подарил",
        )
    if coupon.is_used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Использованный купон хранится в истории пары",
        )

    await db.delete(coupon)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "coupons", [coupon_id])
    return {"deleted": True, "id": coupon_id}

