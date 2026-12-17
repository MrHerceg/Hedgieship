"""Shared serializers and helpers across API endpoints."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import (
    Couple,
    CravingItem,
    ImportantDate,
    PlaceItem,
    ShoppingItem,
    TodoItem,
    User,
    WishlistItem,
)
from app.services.couple_service import (
    ensure_active_couple,
    get_space_members,
    get_user_spaces,
    normalize_space_type,
    space_type_label,
)
from app.services.pet_logic import get_or_create_pet, get_pet_image_url, recalculate_pet_streak

VALID_THEMES = {"pearl_rose", "mint_cream", "sky_silk", "peach_sunset"}
THEME_LABELS = {
    "pearl_rose": "Жемчужная роза",
    "mint_cream": "Мятный крем",
    "sky_silk": "Небесный шёлк",
    "peach_sunset": "Персиковый закат",
}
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
    couple = await ensure_active_couple(db, user)
    if couple is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Сначала создайте пространство или присоединитесь по коду приглашения",
        )
    return couple


async def serialize_couple(db: AsyncSession, couple: Couple, current_user: User) -> dict[str, Any]:
    members = await get_space_members(db, couple.id)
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

    open_cravings_count = (
        await db.execute(
            select(func.count(CravingItem.id)).where(
                CravingItem.couple_id == couple.id,
                CravingItem.is_fulfilled.is_(False),
            )
        )
    ).scalar_one()

    dates_count = (
        await db.execute(
            select(func.count(ImportantDate.id)).where(ImportantDate.couple_id == couple.id)
        )
    ).scalar_one()

    places_count = (
        await db.execute(
            select(func.count(PlaceItem.id)).where(
                PlaceItem.couple_id == couple.id,
                PlaceItem.is_visited.is_(False),
            )
        )
    ).scalar_one()

    bot_username = settings.bot_username
    invite_link = f"https://t.me/{bot_username}?start=invite_{couple.invite_code}" if bot_username else None
    s_type = normalize_space_type(getattr(couple, "space_type", "couple"))

    return {
        "id": couple.id,
        "name": couple.name,
        "space_type": s_type,
        "space_type_label": space_type_label(s_type),
        "invite_code": couple.invite_code,
        "invite_link": invite_link,
        "relationship_start_date": (
            couple.relationship_start_date.isoformat() if couple.relationship_start_date else None
        ),
        "days_together": days_together,
        "currency": couple.currency,
        "currency_symbol": CURRENCY_SYMBOLS.get(couple.currency, couple.currency),
        "theme": couple.theme if getattr(couple, "theme", None) in VALID_THEMES else "pearl_rose",
        "me": serialize_user(current_user),
        "partner": serialize_user(partner) if partner else None,
        "members": [serialize_user(m) for m in members],
        "is_complete": len(members) >= 2,
        "stats": {
            "wishes_count": wishes_count,
            "open_todos_count": open_todos_count,
            "open_shopping_count": open_shopping_count,
            "open_cravings_count": open_cravings_count,
            "dates_count": dates_count,
            "places_count": places_count,
        },
    }


async def serialize_user_spaces(db: AsyncSession, current_user: User) -> list[dict[str, Any]]:
    """Serialize compact switcher summaries for every space the user belongs to."""
    spaces = await get_user_spaces(db, current_user.id)
    today = settings.today_local()
    out: list[dict[str, Any]] = []
    for sp in spaces:
        members = await get_space_members(db, sp.id)
        partner = next((m for m in members if m.id != current_user.id), None)
        pet = await get_or_create_pet(db, sp.id)
        streak, _, _ = await recalculate_pet_streak(db, pet, today)
        s_type = normalize_space_type(getattr(sp, "space_type", "couple"))
        out.append(
            {
                "id": sp.id,
                "name": sp.name,
                "space_type": s_type,
                "space_type_label": space_type_label(s_type),
                "invite_code": sp.invite_code,
                "theme": sp.theme if getattr(sp, "theme", None) in VALID_THEMES else "pearl_rose",
                "is_active": current_user.couple_id == sp.id,
                "is_complete": len(members) >= 2,
                "me": serialize_user(current_user),
                "partner": serialize_user(partner) if partner else None,
                "pet_name": pet.name,
                "pet_species": pet.species,
                "pet_image_url": get_pet_image_url(pet.species, pet.level),
                "streak_days": streak,
            }
        )
    return out


def compute_date_countdown(event_date: date, is_recurring: bool, today: date) -> dict[str, Any]:
    """Compute Russian countdown text and sort key for an important date."""
    if is_recurring:
        try:
            target = event_date.replace(year=today.year)
        except ValueError:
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
