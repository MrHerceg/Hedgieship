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
    CoupleMember,
    CravingItem,
    ImportantDate,
    Pet,
    PetDailySynergy,
    PetSpeciesProgress,
    PetStreakFreeze,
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
from app.services.pet_logic import (
    compute_streak_from_days,
    get_or_create_pet,
    get_pet_image_url,
    sync_pet_streak_fields,
)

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
        "avatar_url": f"/api/avatar/{user.telegram_id}.jpg" if user.avatar_file_id else None,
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


async def serialize_couple(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
) -> dict[str, Any]:
    if members is None:
        members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)

    today = settings.today_local()
    days_together: int | None = None
    if couple.relationship_start_date is not None:
        delta = (today - couple.relationship_start_date).days
        days_together = max(0, delta)

    s_type = normalize_space_type(getattr(couple, "space_type", "couple"))

    # Friend spaces hide "dreams", so exclude them from the wishlist counter
    wishes_conds = [
        WishlistItem.couple_id == couple.id,
        WishlistItem.is_gifted.is_(False),
    ]
    if s_type == "friend":
        wishes_conds.append(WishlistItem.category != "dreams")

    counts_row = (
        await db.execute(
            select(
                select(func.count(WishlistItem.id)).where(*wishes_conds).scalar_subquery(),
                select(func.count(TodoItem.id))
                .where(TodoItem.couple_id == couple.id, TodoItem.is_done.is_(False))
                .scalar_subquery(),
                select(func.count(ShoppingItem.id))
                .where(ShoppingItem.couple_id == couple.id, ShoppingItem.is_bought.is_(False))
                .scalar_subquery(),
                select(func.count(CravingItem.id))
                .where(CravingItem.couple_id == couple.id, CravingItem.is_fulfilled.is_(False))
                .scalar_subquery(),
                select(func.count(ImportantDate.id))
                .where(ImportantDate.couple_id == couple.id)
                .scalar_subquery(),
                select(func.count(PlaceItem.id))
                .where(PlaceItem.couple_id == couple.id, PlaceItem.is_visited.is_(False))
                .scalar_subquery(),
            )
        )
    ).one()

    (
        wishes_count,
        open_todos_count,
        open_shopping_count,
        open_cravings_count,
        dates_count,
        places_count,
    ) = (int(v or 0) for v in counts_row)

    bot_username = settings.bot_username
    invite_link = f"https://t.me/{bot_username}?start=invite_{couple.invite_code}" if bot_username else None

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


async def load_user_spaces_bundle(
    db: AsyncSession,
    current_user: User,
) -> tuple[
    list[Couple],
    list[dict[str, Any]],
    dict[int, list[User]],
    dict[int, Pet],
    dict[int, tuple[int, set[date], set[date]]],
]:
    """Batch-load all user spaces, members, pets, and streaks in constant SQL queries (zero N+1)."""
    spaces = await get_user_spaces(db, current_user.id)
    if not spaces:
        return [], [], {}, {}, {}

    space_ids = [sp.id for sp in spaces]
    today = settings.today_local()

    # 1. Batch-load all members for all spaces
    mem_res = await db.execute(
        select(CoupleMember.couple_id, User)
        .join(User, User.id == CoupleMember.user_id)
        .where(CoupleMember.couple_id.in_(space_ids))
        .order_by(CoupleMember.id.asc())
    )
    members_by_couple: dict[int, list[User]] = {sid: [] for sid in space_ids}
    for cid, u in mem_res.all():
        members_by_couple.setdefault(cid, []).append(u)

    # 2. Batch-load all pets (lazily creating any missing pet)
    pet_res = await db.execute(select(Pet).where(Pet.couple_id.in_(space_ids)))
    pets_by_couple: dict[int, Pet] = {p.couple_id: p for p in pet_res.scalars().all()}
    for sid in space_ids:
        if sid not in pets_by_couple:
            pets_by_couple[sid] = await get_or_create_pet(db, sid)

    pet_ids = [p.id for p in pets_by_couple.values()]

    # 3 & 4. Batch-load completed synergy days, streak freezes, and per-species progress for all pets
    fed_by_pet: dict[int, set[date]] = {pid: set() for pid in pet_ids}
    frozen_by_pet: dict[int, set[date]] = {pid: set() for pid in pet_ids}
    progress_by_pet_species: dict[tuple[int, str], PetSpeciesProgress] = {}
    if pet_ids:
        syn_res = await db.execute(
            select(PetDailySynergy.pet_id, PetDailySynergy.feed_date).where(
                PetDailySynergy.pet_id.in_(pet_ids),
                PetDailySynergy.bonus_awarded.is_(True),
            )
        )
        for pid, fdate in syn_res.all():
            fed_by_pet.setdefault(pid, set()).add(fdate)

        frz_res = await db.execute(
            select(PetStreakFreeze.pet_id, PetStreakFreeze.freeze_date).where(
                PetStreakFreeze.pet_id.in_(pet_ids)
            )
        )
        for pid, frz_date in frz_res.all():
            frozen_by_pet.setdefault(pid, set()).add(frz_date)

        prog_res = await db.execute(
            select(PetSpeciesProgress).where(PetSpeciesProgress.pet_id.in_(pet_ids))
        )
        for row in prog_res.scalars().all():
            progress_by_pet_species[(row.pet_id, row.species)] = row

    me_serialized = serialize_user(current_user)
    streak_info_by_pet: dict[int, tuple[int, set[date], set[date]]] = {}
    out: list[dict[str, Any]] = []

    for sp in spaces:
        members = members_by_couple.get(sp.id, [])
        partner = next((m for m in members if m.id != current_user.id), None)
        pet = pets_by_couple[sp.id]
        fed_days = fed_by_pet.get(pet.id, set())
        frozen_days = frozen_by_pet.get(pet.id, set())
        streak, latest_covered = compute_streak_from_days(fed_days, frozen_days, today)
        await sync_pet_streak_fields(db, pet, streak, latest_covered)
        streak_info_by_pet[pet.id] = (streak, fed_days, frozen_days)

        active_prog = progress_by_pet_species.get((pet.id, pet.species))
        eff_level = active_prog.level if active_prog is not None else pet.level
        eff_display_stage = active_prog.display_stage if active_prog is not None else None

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
                "me": me_serialized,
                "partner": serialize_user(partner) if partner else None,
                "pet_name": pet.name,
                "pet_species": pet.species,
                "pet_image_url": get_pet_image_url(pet.species, eff_level, eff_display_stage),
                "streak_days": streak,
            }
        )

    return spaces, out, members_by_couple, pets_by_couple, streak_info_by_pet


async def serialize_user_spaces(db: AsyncSession, current_user: User) -> list[dict[str, Any]]:
    """Serialize compact switcher summaries for every space the user belongs to."""
    _, serialized, _, _, _ = await load_user_spaces_bundle(db, current_user)
    return serialized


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
