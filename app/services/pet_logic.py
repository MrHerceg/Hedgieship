"""Pet growth, daily 30+30 feeding, XP progression, streak calendar, and 3-freeze logic."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Couple, Pet, PetDailyFeed, PetDailySynergy, PetStreakFreeze, User
from app.services.couple_service import get_space_members

TAPS_PER_PARTNER = 30
MAX_FREEZES_PER_COUPLE = 3
MAX_FREEZE_LOOKBACK_DAYS = 31
VALID_SPECIES = {"hedgehog", "bear", "cat", "dog", "reindeer"}

SPECIES_META = {
    "hedgehog": {
        "label": "Ёжик",
        "description": "Нежный и уютный хранитель",
    },
    "bear": {
        "label": "Медвежонок",
        "description": "Тёплый и ласковый спутник",
    },
    "cat": {
        "label": "Котик",
        "description": "Мягкий и игривый мурлыка",
    },
    "dog": {
        "label": "Собачка",
        "description": "Верный и радостный друг",
    },
    "reindeer": {
        "label": "Оленёнок",
        "description": "Новогодний пушистый малыш",
    },
}

VALID_SCENES = {"none", "cozy_room", "meadow", "evening_terrace", "cafe_window", "winter_village"}

SCENE_META = {
    "none": {
        "label": "Без фона",
        "description": "Чистый пастельный фон в цветах темы",
        "image_url": None,
    },
    "cozy_room": {
        "label": "Уютная гостиная",
        "description": "Солнечная комната с мягким ковром",
        "image_url": "/static/assets/scenes/cozy_room.webp",
    },
    "meadow": {
        "label": "Цветочная поляна",
        "description": "Нежные холмы и полевые цветы",
        "image_url": "/static/assets/scenes/meadow.webp",
    },
    "evening_terrace": {
        "label": "Вечерняя веранда",
        "description": "Тёплые гирлянды и закатное небо",
        "image_url": "/static/assets/scenes/evening_terrace.webp",
    },
    "cafe_window": {
        "label": "Кофейня у окна",
        "description": "Уютный подоконник и свежая выпечка",
        "image_url": "/static/assets/scenes/cafe_window.webp",
    },
    "winter_village": {
        "label": "Зимняя сказка",
        "description": "Домик Санты, сани и мягкий снег",
        "image_url": "/static/assets/scenes/winter_village.webp",
    },
}

MONTHS_RU = {
    1: "Январь",
    2: "Февраль",
    3: "Март",
    4: "Апрель",
    5: "Май",
    6: "Июнь",
    7: "Июль",
    8: "Август",
    9: "Сентябрь",
    10: "Октябрь",
    11: "Ноябрь",
    12: "Декабрь",
}

MONTHS_GENITIVE_RU = {
    1: "января",
    2: "февраля",
    3: "марта",
    4: "апреля",
    5: "мая",
    6: "июня",
    7: "июля",
    8: "августа",
    9: "сентября",
    10: "октября",
    11: "ноября",
    12: "декабря",
}


def xp_for_next_level(level: int) -> int:
    """XP required to advance from `level` to `level + 1`."""
    return 40 + max(0, level - 1) * 35


def get_growth_stage(level: int) -> tuple[str, str]:
    """Return (stage_key, Russian label) for a pet's current level."""
    if level <= 2:
        return "baby", "Малыш"
    if level <= 5:
        return "teen", "Подросток"
    return "adult", "Взрослый"


def get_pet_image_url(species: str, level: int) -> str:
    safe_species = species if species in VALID_SPECIES else "hedgehog"
    stage_key, _ = get_growth_stage(level)
    return f"/static/assets/pets/{safe_species}_{stage_key}.webp"


def format_date_ru(d: date) -> str:
    return f"{d.day} {MONTHS_GENITIVE_RU.get(d.month, '')}"


async def get_or_create_pet(db: AsyncSession, couple_id: int, for_update: bool = False) -> Pet:
    q = select(Pet).where(Pet.couple_id == couple_id)
    if for_update:
        q = q.with_for_update()
    res = await db.execute(q)
    pet = res.scalar_one_or_none()
    if pet is None:
        await db.execute(
            mysql_insert(Pet)
            .values(
                couple_id=couple_id,
                name="Пушистик",
                species="hedgehog",
                freezes_remaining=MAX_FREEZES_PER_COUPLE,
            )
            .prefix_with("IGNORE")
        )
        await db.flush()
        res = await db.execute(select(Pet).where(Pet.couple_id == couple_id).with_for_update())
        pet = res.scalar_one()
    return pet


def compute_streak_from_days(
    fed_days: set[date],
    frozen_days: set[date],
    today: date,
) -> tuple[int, date | None]:
    """Pure streak calculator from synergy-completed days and freeze-protected days."""
    covered_days = fed_days | frozen_days
    if today in covered_days:
        cursor: date | None = today
    elif (today - timedelta(days=1)) in covered_days:
        cursor = today - timedelta(days=1)
    else:
        cursor = None

    streak = 0
    latest_covered: date | None = cursor
    while cursor is not None and cursor in covered_days:
        if cursor in fed_days:
            streak += 1
        cursor -= timedelta(days=1)
    return streak, latest_covered


async def sync_pet_streak_fields(
    db: AsyncSession,
    pet: Pet,
    streak: int,
    latest_covered: date | None,
) -> bool:
    """Update cached streak columns on Pet only when values actually changed."""
    changed = False
    if pet.streak_days != streak:
        pet.streak_days = streak
        changed = True
    if streak > pet.best_streak:
        pet.best_streak = streak
        changed = True
    if latest_covered is not None and pet.last_streak_date != latest_covered:
        pet.last_streak_date = latest_covered
        changed = True
    if changed:
        await db.flush()
    return changed


async def recalculate_pet_streak(db: AsyncSession, pet: Pet, today: date) -> tuple[int, set[date], set[date]]:
    """Recompute active streak from completed synergy days and streak freezes.

    A completed day (both partners reached 30/30) increments the streak flame.
    A frozen day preserves continuity across a missed day without breaking the chain.
    """
    syn_res = await db.execute(
        select(PetDailySynergy.feed_date).where(
            PetDailySynergy.pet_id == pet.id,
            PetDailySynergy.bonus_awarded.is_(True),
        )
    )
    fed_days: set[date] = set(syn_res.scalars().all())

    frz_res = await db.execute(
        select(PetStreakFreeze.freeze_date).where(PetStreakFreeze.pet_id == pet.id)
    )
    frozen_days: set[date] = set(frz_res.scalars().all())

    streak, latest_covered = compute_streak_from_days(fed_days, frozen_days, today)
    await sync_pet_streak_fields(db, pet, streak, latest_covered)
    return streak, fed_days, frozen_days


async def serialize_pet_state(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
    pet: Pet | None = None,
    streak_info: tuple[int, set[date], set[date]] | None = None,
) -> dict[str, Any]:
    today = settings.today_local()
    if pet is None:
        pet = await get_or_create_pet(db, couple.id)
    if streak_info is not None:
        effective_streak, fed_days, frozen_days = streak_info
    else:
        effective_streak, fed_days, frozen_days = await recalculate_pet_streak(db, pet, today)

    feeds_res = await db.execute(
        select(PetDailyFeed).where(
            PetDailyFeed.pet_id == pet.id,
            PetDailyFeed.feed_date == today,
        )
    )
    feeds_by_user = {f.user_id: f for f in feeds_res.scalars().all()}

    if members is None:
        members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)

    my_taps = feeds_by_user[current_user.id].taps if current_user.id in feeds_by_user else 0
    partner_taps = feeds_by_user[partner.id].taps if partner and partner.id in feeds_by_user else 0

    my_done = my_taps >= TAPS_PER_PARTNER
    partner_done = partner is not None and partner_taps >= TAPS_PER_PARTNER
    both_done = my_done and partner_done

    if both_done:
        status_key = "fed"
        status_label = "Сыт и доволен"
    elif partner is None:
        if my_done:
            status_key = "waiting_partner"
            status_label = "Твоя норма 30/30 готова"
        else:
            status_key = "hungry"
            status_label = "Ждёт твоих тапов"
    elif my_done and not partner_done:
        status_key = "waiting_partner"
        status_label = f"Ждёт {partner.display_name} ({partner_taps}/{TAPS_PER_PARTNER})"
    elif not my_done and partner_done:
        status_key = "waiting_me"
        status_label = "Ждёт твоих тапов"
    else:
        status_key = "hungry"
        status_label = "Хочет есть"

    stage_key, stage_label = get_growth_stage(pet.level)
    xp_needed = xp_for_next_level(pet.level)
    scene_key = pet.scene if getattr(pet, "scene", "none") in VALID_SCENES else "none"
    scene_info = SCENE_META[scene_key]

    return {
        "id": pet.id,
        "name": pet.name,
        "species": pet.species,
        "species_label": SPECIES_META.get(pet.species, SPECIES_META["hedgehog"])["label"],
        "scene": scene_key,
        "scene_label": scene_info["label"],
        "scene_image_url": scene_info["image_url"],
        "level": pet.level,
        "stage": stage_key,
        "stage_label": stage_label,
        "image_url": get_pet_image_url(pet.species, pet.level),
        "xp": pet.xp,
        "xp_needed": xp_needed,
        "total_xp": pet.total_xp,
        "streak_days": effective_streak,
        "best_streak": pet.best_streak,
        "streak_completed_today": today in fed_days,
        "frozen_today": today in frozen_days,
        "freezes_remaining": pet.freezes_remaining,
        "freezes_total": MAX_FREEZES_PER_COUPLE,
        "taps_target_per_partner": TAPS_PER_PARTNER,
        "my_taps": my_taps,
        "my_done": my_done,
        "partner_taps": partner_taps,
        "partner_done": partner_done,
        "partner_name": partner.display_name if partner else None,
        "has_partner": partner is not None,
        "both_done": both_done,
        "status_key": status_key,
        "status_label": status_label,
    }


async def process_pet_tap(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    count: int = 1,
) -> dict[str, Any]:
    """Apply 1..30 feeding taps for current_user (Variant B: 30 taps per partner per day)."""
    today = settings.today_local()
    # Serialize concurrent taps / simultaneous partner 30/30 finishes on the single Pet row
    pet = await get_or_create_pet(db, couple.id, for_update=True)

    await db.execute(
        mysql_insert(PetDailyFeed)
        .values(
            pet_id=pet.id,
            user_id=current_user.id,
            feed_date=today,
            taps=0,
        )
        .prefix_with("IGNORE")
    )
    feed_res = await db.execute(
        select(PetDailyFeed)
        .where(
            PetDailyFeed.pet_id == pet.id,
            PetDailyFeed.user_id == current_user.id,
            PetDailyFeed.feed_date == today,
        )
        .with_for_update()
    )
    my_feed = feed_res.scalar_one()

    clamped_count = max(1, min(TAPS_PER_PARTNER, count))
    old_taps = my_feed.taps
    new_taps = min(TAPS_PER_PARTNER, old_taps + clamped_count)
    delta = new_taps - old_taps

    xp_gained = 0
    user_completed_now = False
    both_completed_now = False
    leveled_up = False
    previous_stage, _ = get_growth_stage(pet.level)

    if delta > 0:
        my_feed.taps = new_taps
        # Gradual XP (+1 XP every 3 taps -> +10 XP over 30 taps)
        xp_gained += (new_taps // 3) - (old_taps // 3)
        if old_taps < TAPS_PER_PARTNER and new_taps == TAPS_PER_PARTNER:
            my_feed.completed_at = datetime.utcnow()
            xp_gained += 5  # Personal completion bonus (total 15 XP per partner)
            user_completed_now = True

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    partner_done = False
    if partner is not None:
        p_res = await db.execute(
            select(PetDailyFeed).where(
                PetDailyFeed.pet_id == pet.id,
                PetDailyFeed.user_id == partner.id,
                PetDailyFeed.feed_date == today,
            )
        )
        p_feed = p_res.scalar_one_or_none()
        partner_done = p_feed is not None and p_feed.taps >= TAPS_PER_PARTNER

    if my_feed.taps >= TAPS_PER_PARTNER and partner_done:
        await db.execute(
            mysql_insert(PetDailySynergy)
            .values(pet_id=pet.id, feed_date=today, bonus_awarded=False)
            .prefix_with("IGNORE")
        )
        syn_res = await db.execute(
            select(PetDailySynergy)
            .where(
                PetDailySynergy.pet_id == pet.id,
                PetDailySynergy.feed_date == today,
            )
            .with_for_update()
        )
        synergy = syn_res.scalar_one()

        if not synergy.bonus_awarded:
            synergy.bonus_awarded = True
            synergy.completed_at = datetime.utcnow()
            xp_gained += 15  # Couple synergy bonus (+45 XP full couple day)
            both_completed_now = True
            await db.flush()

    if xp_gained > 0:
        pet.xp += xp_gained
        pet.total_xp += xp_gained
        while pet.xp >= xp_for_next_level(pet.level):
            pet.xp -= xp_for_next_level(pet.level)
            pet.level += 1
            leveled_up = True

    await recalculate_pet_streak(db, pet, today)
    new_stage, new_stage_label = get_growth_stage(pet.level)
    evolved = new_stage != previous_stage

    await db.commit()
    state = await serialize_pet_state(db, couple, current_user)
    return {
        "pet": state,
        "delta_taps": delta,
        "xp_gained": xp_gained,
        "user_completed_now": user_completed_now,
        "both_completed_now": both_completed_now,
        "leveled_up": leveled_up,
        "evolved": evolved,
        "new_stage_label": new_stage_label,
        "partner_telegram_id": partner.telegram_id if partner else None,
    }


def _couple_start_calendar_date(couple: Couple, fed_days: set[date], today: date) -> date:
    created = couple.created_at.date() if couple.created_at else today
    if fed_days:
        earliest_fed = min(fed_days)
        return min(created, earliest_fed)
    return created


async def get_streak_calendar(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    year: int | None = None,
    month: int | None = None,
) -> dict[str, Any]:
    """Build monthly activity calendar showing fed days, freezes, and freezable missed days."""
    today = settings.today_local()
    target_year = year if (year is not None and 2020 <= year <= 2100) else today.year
    target_month = month if (month is not None and 1 <= month <= 12) else today.month

    pet = await get_or_create_pet(db, couple.id)
    streak, fed_days, frozen_days = await recalculate_pet_streak(db, pet, today)
    if db.new or db.dirty or db.deleted:
        await db.commit()

    first_day = date(target_year, target_month, 1)
    days_in_month = calendar.monthrange(target_year, target_month)[1]
    last_day = date(target_year, target_month, days_in_month)

    feeds_res = await db.execute(
        select(PetDailyFeed).where(
            PetDailyFeed.pet_id == pet.id,
            PetDailyFeed.feed_date >= first_day,
            PetDailyFeed.feed_date <= last_day,
        )
    )
    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    my_taps_map: dict[date, int] = {}
    partner_taps_map: dict[date, int] = {}
    for row in feeds_res.scalars().all():
        if row.user_id == current_user.id:
            my_taps_map[row.feed_date] = row.taps
        elif partner is not None and row.user_id == partner.id:
            partner_taps_map[row.feed_date] = row.taps

    couple_since = _couple_start_calendar_date(couple, fed_days, today)
    min_freeze_date = max(couple_since, today - timedelta(days=MAX_FREEZE_LOOKBACK_DAYS))
    can_use_any_freeze = pet.freezes_remaining > 0

    days_list: list[dict[str, Any]] = []
    for day_num in range(1, days_in_month + 1):
        d = date(target_year, target_month, day_num)
        my_t = my_taps_map.get(d, 0)
        partner_t = partner_taps_map.get(d, 0)

        if d in fed_days:
            day_status = "fed"
            can_freeze = False
        elif d in frozen_days:
            day_status = "frozen"
            can_freeze = False
        elif d > today:
            day_status = "future"
            can_freeze = False
        elif d < couple_since:
            day_status = "before_couple"
            can_freeze = False
        elif d == today:
            day_status = "today_pending"
            can_freeze = can_use_any_freeze and d >= min_freeze_date
        else:
            day_status = "partial" if (my_t > 0 or partner_t > 0) else "missed"
            can_freeze = can_use_any_freeze and d >= min_freeze_date

        days_list.append(
            {
                "date": d.isoformat(),
                "day": day_num,
                "label_ru": format_date_ru(d),
                "status": day_status,
                "is_today": d == today,
                "my_taps": my_t,
                "partner_taps": partner_t,
                "can_freeze": can_freeze,
            }
        )

    return {
        "year": target_year,
        "month": target_month,
        "month_label": f"{MONTHS_RU[target_month]} {target_year}",
        "first_weekday": first_day.weekday(),  # 0=Mon .. 6=Sun
        "today": today.isoformat(),
        "couple_created_date": couple_since.isoformat(),
        "streak_days": streak,
        "best_streak": pet.best_streak,
        "total_fed_days": len(fed_days),
        "freezes_remaining": pet.freezes_remaining,
        "freezes_total": MAX_FREEZES_PER_COUPLE,
        "partner_name": partner.display_name if partner else None,
        "days": days_list,
    }


async def apply_streak_freeze(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    freeze_date: date,
) -> dict[str, Any]:
    """Use 1 of the couple's 3 streak freezes on a missed (or today's unfinished) day."""
    today = settings.today_local()
    pet = await get_or_create_pet(db, couple.id, for_update=True)

    if pet.freezes_remaining <= 0:
        raise ValueError("У вашей пары не осталось заморозок (использованы все 3 из 3)")

    if freeze_date > today:
        raise ValueError("Нельзя заморозить будущий день")

    _, fed_days, frozen_days = await recalculate_pet_streak(db, pet, today)
    couple_since = _couple_start_calendar_date(couple, fed_days, today)
    min_freeze_date = max(couple_since, today - timedelta(days=MAX_FREEZE_LOOKBACK_DAYS))

    if freeze_date < couple_since:
        raise ValueError("Нельзя заморозить день до создания пары")
    if freeze_date < min_freeze_date:
        raise ValueError(f"Заморозить можно пропущенный день не старше {MAX_FREEZE_LOOKBACK_DAYS} дней")
    if freeze_date in fed_days:
        raise ValueError("В этот день оба партнёра уже покормили питомца")
    if freeze_date in frozen_days:
        raise ValueError("Этот день уже защищён заморозкой")

    ins_res = await db.execute(
        mysql_insert(PetStreakFreeze)
        .values(
            pet_id=pet.id,
            freeze_date=freeze_date,
            used_by_user_id=current_user.id,
        )
        .prefix_with("IGNORE")
    )
    if ins_res.rowcount == 0:
        raise ValueError("Этот день уже защищён заморозкой")
    pet.freezes_remaining = max(0, pet.freezes_remaining - 1)
    await db.flush()

    await recalculate_pet_streak(db, pet, today)
    await db.commit()

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    pet_state = await serialize_pet_state(db, couple, current_user)
    cal = await get_streak_calendar(
        db=db,
        couple=couple,
        current_user=current_user,
        year=freeze_date.year,
        month=freeze_date.month,
    )
    return {
        "pet": pet_state,
        "calendar": cal,
        "freeze_date_label": format_date_ru(freeze_date),
        "partner_telegram_id": partner.telegram_id if partner else None,
    }
