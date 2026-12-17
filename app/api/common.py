"""Shared serializers and helpers across API endpoints."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Couple, ImportantDate, ShoppingItem, TodoItem, User, WishlistItem

VALID_THEMES = {"pearl_rose", "mint_cream", "sky_silk", "peach_sunset"}
VALID_CURRENCIES = {"BYN", "RUB", "USD", "EUR"}

CURRENCY_SYMBOLS = {
    "BYN": "Br",
    "RUB": "₽",
    "USD": "$",
    "EUR": "€",
}

MONTHS_SHORT_RU = {
    1: "ЯНВ",
    2: "ФЕВ",
    3: "МАР",
    4: "АПР",
    5: "МАЙ",
    6: "ИЮНЬ",
    7: "ИЮЛЬ",
    8: "АВГ",
    9: "СЕНТ",
    10: "ОКТ",
    11: "НОЯБ",
    12: "ДЕК",
}


def serialize_user(user: User) -> dict[str, Any]:
    initials = (user.first_name[:1] or "?").upper()
    return {
        "id": user.id,
        "telegram_id": user.telegram_id,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "display_name": user.display_name,
        "initials": initials,
        "has_avatar": bool(user.avatar_file_id),
        "avatar_url": f"/api/avatar/{user.telegram_id}" if user.avatar_file_id else None,
        "theme": user.theme if user.theme in VALID_THEMES else "pearl_rose",
    }


async def require_couple(db: AsyncSession, user: User) -> Couple:
    if user.couple_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала создайте пару или присоединитесь по коду приглашения",
        )
    res = await db.execute(select(Couple).where(Couple.id == user.couple_id))
    couple = res.scalar_one_or_none()
    if couple is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Пара не найдена")
    return couple


async def serialize_couple(db: AsyncSession, couple: Couple, current_user: User) -> dict[str, Any]:
    members_res = await db.execute(select(User).where(User.couple_id == couple.id).order_by(User.id.asc()))
    members = list(members_res.scalars().all())
    partner = next((m for m in members if m.id != current_user.id), None)

    today = settings.today_local()
    days_together: int | None = None
    if couple.relationship_start_date is not None:
        delta = (today - couple.relationship_start_date).days
        days_together = max(0, delta)

    wishes_count = (
        await db.execute(
            select(func.count(WishlistItem.id)).where(
                WishlistItem.couple_id == couple.id,
                WishlistItem.is_gifted.is_(False),
            )
        )
    ).scalar_one()

    open_todos_count = (
        await db.execute(
            select(func.count(TodoItem.id)).where(
                TodoItem.couple_id == couple.id,
                TodoItem.is_done.is_(False),
            )
        )
    ).scalar_one()

    open_shopping_count = (
        await db.execute(
            select(func.count(ShoppingItem.id)).where(
                ShoppingItem.couple_id == couple.id,
                ShoppingItem.is_bought.is_(False),
            )
        )
    ).scalar_one()

    dates_count = (
        await db.execute(
            select(func.count(ImportantDate.id)).where(ImportantDate.couple_id == couple.id)
        )
    ).scalar_one()

    bot_username = settings.bot_username
    invite_link = f"https://t.me/{bot_username}?start=invite_{couple.invite_code}" if bot_username else None

    return {
        "id": couple.id,
        "name": couple.name,
        "invite_code": couple.invite_code,
        "invite_link": invite_link,
        "relationship_start_date": (
            couple.relationship_start_date.isoformat() if couple.relationship_start_date else None
        ),
        "days_together": days_together,
        "currency": couple.currency,
        "currency_symbol": CURRENCY_SYMBOLS.get(couple.currency, couple.currency),
        "me": serialize_user(current_user),
        "partner": serialize_user(partner) if partner else None,
        "members": [serialize_user(m) for m in members],
        "is_complete": len(members) >= 2,
        "stats": {
            "wishes_count": wishes_count,
            "open_todos_count": open_todos_count,
            "open_shopping_count": open_shopping_count,
            "dates_count": dates_count,
        },
    }


def compute_date_countdown(event_date: date, is_recurring: bool, today: date) -> dict[str, Any]:
    """Compute Russian countdown text and sort key for an important date."""
    if is_recurring:
        try:
            target = event_date.replace(year=today.year)
        except ValueError:
            # Handle Feb 29 on non-leap years
            target = date(today.year, 2, 28)
        if target < today:
            try:
                target = event_date.replace(year=today.year + 1)
            except ValueError:
                target = date(today.year + 1, 2, 28)
        days_until = (target - today).days
        is_past = False
    else:
        days_until = (event_date - today).days
        is_past = days_until < 0

    if days_until == 0:
        status_text = "сегодня"
        status_kind = "today"
        sort_key = (0, 0)
    elif days_until == 1:
        status_text = "завтра"
        status_kind = "soon"
        sort_key = (0, 1)
    elif days_until > 1:
        status_text = f"через {days_until} дн."
        status_kind = "soon" if days_until <= 14 else "upcoming"
        sort_key = (0, days_until)
    else:
        status_text = "прошло"
        status_kind = "past"
        sort_key = (1, abs(days_until))

    return {
        "month_short": MONTHS_SHORT_RU.get(event_date.month, ""),
        "day": event_date.day,
        "year": event_date.year,
        "days_until": days_until,
        "is_past": is_past,
        "status_text": status_text,
        "status_kind": status_kind,
        "sort_key": sort_key,
    }

