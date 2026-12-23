"""Pet growth, daily 30+30 feeding, XP progression, streak calendar, and 3-freeze logic."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import (
    Couple,
    ImportantDate,
    Pet,
    PetDailyFeed,
    PetDailySynergy,
    PetInteractionLog,
    PetSpeciesProgress,
    PetStreakFreeze,
    User,
)
from app.services.couple_service import get_space_members
from app.services.wardrobe_logic import get_equipped_dict

TAPS_PER_PARTNER = 30
MAX_FREEZES_PER_COUPLE = 3
MAX_FREEZE_LOOKBACK_DAYS = 31
SPECIES_ORDER = ("hedgehog", "bear", "cat", "dog", "reindeer", "squirrel", "bunny", "fox")
VALID_SPECIES = set(SPECIES_ORDER)
STAGE_ORDER = ("baby", "teen", "adult")
VALID_STAGES = set(STAGE_ORDER)

STAGE_META = {
    "baby": {
        "label": "Малыш",
        "min_level": 1,
    },
    "teen": {
        "label": "Подросток",
        "min_level": 5,
    },
    "adult": {
        "label": "Взрослый",
        "min_level": 10,
    },
}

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
    "squirrel": {
        "label": "Белочка",
        "description": "Ловкая любительница желудей",
    },
    "bunny": {
        "label": "Зайчик",
        "description": "Ласковый ценитель ягодок и яблок",
    },
    "fox": {
        "label": "Лисичка",
        "description": "Уютная сладкоежка с какао и печеньем",
    },
}

VALID_SCENES = {
    "none",
    "cozy_room",
    "meadow",
    "evening_terrace",
    "cafe_window",
    "winter_village",
    "magic_forest",
}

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
    "magic_forest": {
        "label": "Сказочная роща",
        "description": "Солнечная дубовая опушка с ягодами и светлячками",
        "image_url": "/static/assets/scenes/magic_forest.webp",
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
    """XP required to advance from `level` to `level + 1`.

    Calibrated for ~14 days to Level 10 (Adult, 1890 XP total) with feeding + quests + Match-3:
    Lv 1->2: 90, 2->3: 120, 3->4: 150, 4->5 (Teen): 180 [540 total],
    5->6: 210, 6->7: 240, 7->8: 270, 8->9: 300, 9->10 (Adult): 330 [1890 total].
    """
    return 90 + max(0, level - 1) * 30


def get_growth_stage(level: int) -> tuple[str, str]:
    """Return highest unlocked (stage_key, Russian label) for a pet species' current level."""
    if level < 5:
        return "baby", "Малыш"
    if level < 10:
        return "teen", "Подросток"
    return "adult", "Взрослый"


async def award_active_pet_xp(
    db: AsyncSession,
    pet: Pet,
    xp_amount: int,
    active_prog: PetSpeciesProgress | None = None,
) -> dict[str, Any]:
    """Award XP to the active pet species, handling level-ups, auto-stage-equip, and Pet mirror sync.

    Caller should hold row locks (or call inside a transaction) and commit afterward.
    """
    if active_prog is None:
        active_prog = await get_or_create_species_progress(db, pet, pet.species, for_update=True)

    xp_gain = max(0, int(xp_amount))
    previous_max_stage, _ = get_growth_stage(active_prog.level)
    leveled_up = False

    if xp_gain > 0:
        active_prog.xp += xp_gain
        active_prog.total_xp += xp_gain
        while active_prog.xp >= xp_for_next_level(active_prog.level):
            active_prog.xp -= xp_for_next_level(active_prog.level)
            active_prog.level += 1
            leveled_up = True

    new_max_stage, new_stage_label = get_growth_stage(active_prog.level)
    evolved = new_max_stage != previous_max_stage
    if evolved:
        active_prog.display_stage = new_max_stage

    pet.level = active_prog.level
    pet.xp = active_prog.xp
    pet.total_xp = active_prog.total_xp

    return {
        "xp_gained": xp_gain,
        "leveled_up": leveled_up,
        "evolved": evolved,
        "new_level": active_prog.level,
        "new_stage": new_max_stage,
        "new_stage_label": new_stage_label,
        "species": active_prog.species,
        "species_label": SPECIES_META.get(active_prog.species, SPECIES_META["hedgehog"])["label"],
    }


def get_unlocked_stages(level: int) -> list[str]:
    """Return ordered list of stage keys unlocked at `level`."""
    return [st for st in STAGE_ORDER if level >= STAGE_META[st]["min_level"]]


def resolve_display_stage(level: int, requested_stage: str | None) -> tuple[str, str]:
    """Return a valid unlocked (display_stage_key, label) for `level`."""
    unlocked = set(get_unlocked_stages(level))
    if requested_stage in unlocked:
        return requested_stage, STAGE_META[requested_stage]["label"]
    return get_growth_stage(level)


def get_pet_stage_image_url(species: str, stage_key: str) -> str:
    safe_species = species if species in VALID_SPECIES else "hedgehog"
    safe_stage = stage_key if stage_key in VALID_STAGES else "baby"
    return f"/static/assets/pets/{safe_species}_{safe_stage}.webp"


def get_pet_image_url(species: str, level: int, display_stage: str | None = None) -> str:
    stage_key, _ = resolve_display_stage(level, display_stage)
    return get_pet_stage_image_url(species, stage_key)


def format_date_ru(d: date) -> str:
    return f"{d.day} {MONTHS_GENITIVE_RU.get(d.month, '')}"


def get_day_phase_info(now_local: datetime | None = None) -> dict[str, Any]:
    """Compute local day/night phase (night sleep window is 23:00-07:00 Europe/Minsk)."""
    now = now_local or settings.now_local()
    h = now.hour
    if h >= 23 or h < 7:
        return {"day_phase": "night", "is_sleeping": True, "greeting": "Сладко дремлет ночью"}
    if h < 11:
        return {"day_phase": "morning", "is_sleeping": False, "greeting": "Доброе утро!"}
    if h < 19:
        return {"day_phase": "day", "is_sleeping": False, "greeting": "Рад видеть вас!"}
    return {"day_phase": "evening", "is_sleeping": False, "greeting": "Уютного вечера!"}


async def detect_today_holiday(
    db: AsyncSession,
    couple: Couple,
    today: date,
) -> dict[str, Any] | None:
    """Detect if today matches any ImportantDate or couple anniversary for festive Pet mode."""
    dates_res = await db.execute(
        select(ImportantDate).where(ImportantDate.couple_id == couple.id)
    )
    for item in dates_res.scalars().all():
        matched = False
        if item.is_recurring:
            if item.event_date.month == today.month and item.event_date.day == today.day:
                matched = True
            elif (
                item.event_date.month == 2
                and item.event_date.day == 29
                and not calendar.isleap(today.year)
                and today.month == 2
                and today.day == 28
            ):
                matched = True
        elif item.event_date == today:
            matched = True

        if matched:
            years = today.year - item.event_date.year
            subtitle = f"Уже {years} г. вместе!" if (item.is_recurring and years > 0) else "Особенный день для вас"
            return {
                "title": item.title,
                "subtitle": subtitle,
                "category": item.category or "special",
                "source": "important_date",
            }

    if getattr(couple, "space_type", "couple") != "friend" and couple.relationship_start_date is not None:
        start = couple.relationship_start_date
        if start < today:
            anniv_match = (start.month == today.month and start.day == today.day) or (
                start.month == 2
                and start.day == 29
                and not calendar.isleap(today.year)
                and today.month == 2
                and today.day == 28
            )
            if anniv_match:
                years = today.year - start.year
                return {
                    "title": "Годовщина отношений",
                    "subtitle": f"Сегодня {years} г. с начала вашей истории!" if years > 0 else "Особенная дата вашей пары",
                    "category": "anniversary",
                    "source": "anniversary",
                }
    return None


PET_INTERACT_COOLDOWN_SECONDS = 600  # 10 minutes between Telegram pet notes per user per space


async def load_recent_pet_interaction(
    db: AsyncSession,
    couple: Couple,
    pet: Pet,
    current_user: User,
    members: list[User],
) -> tuple[dict[str, Any] | None, int]:
    """Return (partner's latest pet note within 2h, current_user Telegram cooldown seconds)."""
    now_utc = datetime.utcnow()
    two_hours_ago = now_utc - timedelta(hours=2)
    cooldown_cutoff = now_utc - timedelta(seconds=PET_INTERACT_COOLDOWN_SECONDS)
    upper_bound = now_utc + timedelta(seconds=5)

    # Check current user's Telegram notification cooldown (UTC-safe bounds)
    cd_res = await db.execute(
        select(PetInteractionLog.created_at)
        .where(
            PetInteractionLog.couple_id == couple.id,
            PetInteractionLog.actor_user_id == current_user.id,
            PetInteractionLog.notified_partner.is_(True),
            PetInteractionLog.created_at >= cooldown_cutoff,
            PetInteractionLog.created_at <= upper_bound,
        )
        .order_by(PetInteractionLog.created_at.desc())
        .limit(1)
    )
    last_notified_at = cd_res.scalar_one_or_none()
    cooldown_sec = 0
    if last_notified_at is not None:
        elapsed = max(0.0, (now_utc - last_notified_at).total_seconds())
        cooldown_sec = max(0, min(PET_INTERACT_COOLDOWN_SECONDS, int(PET_INTERACT_COOLDOWN_SECONDS - elapsed)))

    # Return ONLY partner's latest interaction note within 2 hours (own actions never persist across reloads)
    note_res = await db.execute(
        select(PetInteractionLog)
        .where(
            PetInteractionLog.couple_id == couple.id,
            PetInteractionLog.pet_id == pet.id,
            PetInteractionLog.actor_user_id != current_user.id,
            PetInteractionLog.created_at >= two_hours_ago,
            PetInteractionLog.created_at <= upper_bound,
        )
        .order_by(PetInteractionLog.created_at.desc())
        .limit(1)
    )
    chosen = note_res.scalar_one_or_none()
    if chosen is None:
        return None, cooldown_sec

    users_by_id = {m.id: m for m in members}
    actor = users_by_id.get(chosen.actor_user_id)
    return (
        {
            "id": chosen.id,
            "action_type": chosen.action_type,
            "message": chosen.message_text,
            "actor_user_id": chosen.actor_user_id,
            "actor_name": actor.display_name if actor else "Партнёр",
            "from_partner": True,
            "created_at": chosen.created_at.isoformat() if chosen.created_at else None,
        },
        cooldown_sec,
    )


async def get_or_create_species_progress(
    db: AsyncSession,
    pet: Pet,
    species: str,
    for_update: bool = False,
) -> PetSpeciesProgress:
    """Fetch or lazily initialize per-species level/XP/display_stage row for a couple's pet."""
    safe_species = species if species in VALID_SPECIES else "hedgehog"
    q = select(PetSpeciesProgress).where(
        PetSpeciesProgress.pet_id == pet.id,
        PetSpeciesProgress.species == safe_species,
    )
    if for_update:
        q = q.with_for_update()
    res = await db.execute(q)
    prog = res.scalar_one_or_none()
    if prog is not None:
        return prog

    # Defensive fallback: if this pet somehow has zero rows yet and we're loading its active species,
    # carry over legacy pets.level/xp/total_xp; otherwise start fresh at Level 1 (baby).
    init_level, init_xp, init_total_xp, init_stage = 1, 0, 0, "baby"
    if safe_species == pet.species:
        any_res = await db.execute(
            select(PetSpeciesProgress.id).where(PetSpeciesProgress.pet_id == pet.id).limit(1)
        )
        if any_res.scalar_one_or_none() is None:
            init_level = max(1, int(pet.level or 1))
            init_xp = max(0, int(pet.xp or 0))
            init_total_xp = max(0, int(pet.total_xp or 0))
            init_stage = get_growth_stage(init_level)[0]

    await db.execute(
        mysql_insert(PetSpeciesProgress)
        .values(
            pet_id=pet.id,
            species=safe_species,
            level=init_level,
            xp=init_xp,
            total_xp=init_total_xp,
            display_stage=init_stage,
        )
        .prefix_with("IGNORE")
    )
    await db.flush()
    q2 = select(PetSpeciesProgress).where(
        PetSpeciesProgress.pet_id == pet.id,
        PetSpeciesProgress.species == safe_species,
    )
    if for_update:
        q2 = q2.with_for_update()
    res2 = await db.execute(q2)
    return res2.scalar_one()


async def load_all_species_progress(db: AsyncSession, pet: Pet) -> dict[str, PetSpeciesProgress]:
    """Load all persisted per-species progress rows for `pet` in 1 query (ensuring active species exists)."""
    res = await db.execute(select(PetSpeciesProgress).where(PetSpeciesProgress.pet_id == pet.id))
    rows = {row.species: row for row in res.scalars().all()}
    active_sp = pet.species if pet.species in VALID_SPECIES else "hedgehog"
    if active_sp not in rows:
        rows[active_sp] = await get_or_create_species_progress(db, pet, active_sp)
    return rows


def serialize_species_progress_list(
    progress_map: dict[str, PetSpeciesProgress],
    active_species: str,
) -> list[dict[str, Any]]:
    """Build per-species summary list with unlocked/locked stage metadata for Pet Studio."""
    out: list[dict[str, Any]] = []
    for sp in SPECIES_ORDER:
        prog = progress_map.get(sp)
        level = max(1, int(prog.level)) if prog is not None else 1
        xp = max(0, int(prog.xp)) if prog is not None else 0
        total_xp = max(0, int(prog.total_xp)) if prog is not None else 0
        max_stage, max_stage_label = get_growth_stage(level)
        display_stage, display_stage_label = resolve_display_stage(
            level, prog.display_stage if prog is not None else "baby"
        )
        unlocked = get_unlocked_stages(level)
        unlocked_set = set(unlocked)
        stages_list = [
            {
                "key": st,
                "label": STAGE_META[st]["label"],
                "min_level": STAGE_META[st]["min_level"],
                "unlocked": st in unlocked_set,
                "is_selected": st == display_stage,
                "image_url": get_pet_stage_image_url(sp, st),
            }
            for st in STAGE_ORDER
        ]
        meta = SPECIES_META[sp]
        out.append(
            {
                "species": sp,
                "label": meta["label"],
                "description": meta["description"],
                "is_active": sp == active_species,
                "level": level,
                "xp": xp,
                "xp_needed": xp_for_next_level(level),
                "total_xp": total_xp,
                "display_stage": display_stage,
                "display_stage_label": display_stage_label,
                "max_stage": max_stage,
                "max_stage_label": max_stage_label,
                "unlocked_stages": unlocked,
                "image_url": get_pet_stage_image_url(sp, display_stage),
                "stages": stages_list,
            }
        )
    return out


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
        db.info["needs_commit"] = True
    return changed


def _find_auto_freeze_gap(
    fed_days: set[date],
    frozen_days: set[date],
    today: date,
    freezes_remaining: int,
) -> list[date]:
    """Return past missed dates that should be silently auto-frozen to preserve an active streak.

    Only bridges completed past days up to yesterday when:
    - Yesterday is NOT already covered (fed or frozen)
    - There is an active streak (>= 1 fed day) immediately before the gap
    - Available freezes >= gap length (never wastes freezes on an unbridgeable gap)
    """
    if freezes_remaining <= 0 or not fed_days:
        return []
    yesterday = today - timedelta(days=1)
    covered = fed_days | frozen_days
    if yesterday in covered:
        return []

    past_covered = [d for d in covered if d < today]
    if not past_covered:
        return []
    last_covered = max(past_covered)

    # Confirm the chain ending at last_covered actually has >= 1 fed day
    cursor = last_covered
    chain_fed = 0
    while cursor in covered:
        if cursor in fed_days:
            chain_fed += 1
        cursor -= timedelta(days=1)
    if chain_fed <= 0:
        return []

    gap_days = (yesterday - last_covered).days
    if gap_days < 1 or gap_days > freezes_remaining:
        return []

    return [last_covered + timedelta(days=offset) for offset in range(1, gap_days + 1)]


async def recalculate_pet_streak(db: AsyncSession, pet: Pet, today: date) -> tuple[int, set[date], set[date]]:
    """Recompute active streak from completed synergy days and automatic silent streak freezes.

    A completed day (both partners reached 30/30) increments the streak flame.
    If both partners missed yesterday (or a short bridgeable gap) and freezes remain,
    a streak freeze is applied automatically and silently (no notifications).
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

    # Fast check before acquiring a row lock: only lock Pet when an auto-freeze is actually needed
    candidate_dates = _find_auto_freeze_gap(fed_days, frozen_days, today, int(pet.freezes_remaining or 0))
    if candidate_dates:
        locked_pet = (
            await db.execute(select(Pet).where(Pet.id == pet.id).with_for_update())
        ).scalar_one()
        # Re-read under lock so concurrent midnight requests never double-consume a freeze
        syn_res2 = await db.execute(
            select(PetDailySynergy.feed_date).where(
                PetDailySynergy.pet_id == pet.id,
                PetDailySynergy.bonus_awarded.is_(True),
            )
        )
        fed_days = set(syn_res2.scalars().all())
        frz_res2 = await db.execute(
            select(PetStreakFreeze.freeze_date).where(PetStreakFreeze.pet_id == pet.id)
        )
        frozen_days = set(frz_res2.scalars().all())

        dates_to_freeze = _find_auto_freeze_gap(
            fed_days, frozen_days, today, int(locked_pet.freezes_remaining or 0)
        )
        applied_any = False
        for d in dates_to_freeze:
            if locked_pet.freezes_remaining <= 0:
                break
            ins_res = await db.execute(
                mysql_insert(PetStreakFreeze)
                .values(
                    pet_id=locked_pet.id,
                    freeze_date=d,
                    used_by_user_id=None,
                )
                .prefix_with("IGNORE")
            )
            if ins_res.rowcount == 1:
                locked_pet.freezes_remaining = max(0, locked_pet.freezes_remaining - 1)
                frozen_days.add(d)
                applied_any = True
        if applied_any:
            pet.freezes_remaining = locked_pet.freezes_remaining
            await db.flush()
            db.info["needs_commit"] = True

    streak, latest_covered = compute_streak_from_days(fed_days, frozen_days, today)
    await sync_pet_streak_fields(db, pet, streak, latest_covered)
    return streak, fed_days, frozen_days


async def process_auto_streak_freezes(today_override: date | None = None) -> int:
    """Background pass: silently apply automatic streak freezes for any space that missed yesterday."""
    from app.database import async_session_factory

    today = today_override or settings.today_local()
    applied_pets = 0
    async with async_session_factory() as db:
        pets_res = await db.execute(select(Pet).where(Pet.freezes_remaining > 0))
        pets = list(pets_res.scalars().all())
        for pet in pets:
            before = int(pet.freezes_remaining or 0)
            await recalculate_pet_streak(db, pet, today)
            if int(pet.freezes_remaining or 0) < before:
                applied_pets += 1
        if db.new or db.dirty or db.deleted or db.info.pop("needs_commit", False):
            await db.commit()
    return applied_pets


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

    active_species = pet.species if pet.species in VALID_SPECIES else "hedgehog"
    progress_map = await load_all_species_progress(db, pet)
    active_prog = progress_map[active_species]

    active_level = max(1, int(active_prog.level))
    active_xp = max(0, int(active_prog.xp))
    active_total_xp = max(0, int(active_prog.total_xp))
    max_stage_key, max_stage_label = get_growth_stage(active_level)
    display_stage_key, display_stage_label = resolve_display_stage(active_level, active_prog.display_stage)
    unlocked_stages = get_unlocked_stages(active_level)
    xp_needed = xp_for_next_level(active_level)
    scene_key = pet.scene if getattr(pet, "scene", "none") in VALID_SCENES else "none"
    scene_info = SCENE_META[scene_key]
    day_info = get_day_phase_info()
    holiday_today = await detect_today_holiday(db, couple, today)
    recent_note, interact_cooldown_sec = await load_recent_pet_interaction(
        db, couple, pet, current_user, members
    )

    return {
        "id": pet.id,
        "name": pet.name,
        "species": active_species,
        "species_label": SPECIES_META.get(active_species, SPECIES_META["hedgehog"])["label"],
        "scene": scene_key,
        "scene_label": scene_info["label"],
        "scene_image_url": scene_info["image_url"],
        "wardrobe": get_equipped_dict(pet),
        "day_phase": day_info["day_phase"],
        "is_sleeping": day_info["is_sleeping"],
        "day_greeting": day_info["greeting"],
        "holiday_today": holiday_today,
        "recent_note": recent_note,
        "interact_cooldown_sec": interact_cooldown_sec,
        "level": active_level,
        "stage": display_stage_key,
        "stage_label": display_stage_label,
        "display_stage": display_stage_key,
        "display_stage_label": display_stage_label,
        "max_stage": max_stage_key,
        "max_stage_label": max_stage_label,
        "unlocked_stages": unlocked_stages,
        "image_url": get_pet_stage_image_url(active_species, display_stage_key),
        "xp": active_xp,
        "xp_needed": xp_needed,
        "total_xp": active_total_xp,
        "species_progress": serialize_species_progress_list(progress_map, active_species),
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
    active_prog = await get_or_create_species_progress(db, pet, pet.species, for_update=True)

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
        # Locking read (FOR SHARE) bypasses InnoDB REPEATABLE READ snapshot so simultaneous 30/30 taps
        # by both partners always see each other's committed progress and never miss the +15 XP synergy bonus.
        p_res = await db.execute(
            select(PetDailyFeed)
            .where(
                PetDailyFeed.pet_id == pet.id,
                PetDailyFeed.user_id == partner.id,
                PetDailyFeed.feed_date == today,
            )
            .with_for_update(read=True)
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

    xp_result = await award_active_pet_xp(db, pet, xp_gained, active_prog=active_prog)
    leveled_up = xp_result["leveled_up"]
    evolved = xp_result["evolved"]
    new_stage_label = xp_result["new_stage_label"]

    await recalculate_pet_streak(db, pet, today)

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
    if db.new or db.dirty or db.deleted or db.info.pop("needs_commit", False):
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

    days_list: list[dict[str, Any]] = []
    for day_num in range(1, days_in_month + 1):
        d = date(target_year, target_month, day_num)
        my_t = my_taps_map.get(d, 0)
        partner_t = partner_taps_map.get(d, 0)

        if d in fed_days:
            day_status = "fed"
        elif d in frozen_days:
            day_status = "frozen"
        elif d > today:
            day_status = "future"
        elif d < couple_since:
            day_status = "before_couple"
        elif d == today:
            day_status = "today_pending"
        else:
            day_status = "partial" if (my_t > 0 or partner_t > 0) else "missed"

        days_list.append(
            {
                "date": d.isoformat(),
                "day": day_num,
                "label_ru": format_date_ru(d),
                "status": day_status,
                "is_today": d == today,
                "my_taps": my_t,
                "partner_taps": partner_t,
                "can_freeze": False,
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
        "auto_freeze_enabled": True,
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
