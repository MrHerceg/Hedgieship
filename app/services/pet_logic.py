"""Pet growth, daily 30+30 feeding, XP progression, and streak logic."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Couple, Pet, PetDailyFeed, PetDailySynergy, User

TAPS_PER_PARTNER = 30
VALID_SPECIES = {"hedgehog", "bear"}

SPECIES_META = {
    "hedgehog": {
        "label": "Ёжик",
        "description": "Нежный и уютный хранитель вашей пары",
    },
    "bear": {
        "label": "Медвежонок",
        "description": "Тёплый и ласковый спутник вашей пары",
    },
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
    return f"/static/assets/pets/{safe_species}_{stage_key}.png"


def compute_effective_streak(pet: Pet, today: date) -> int:
    """Return active streak count; resets to 0 if more than 1 full day was missed."""
    if pet.last_streak_date is None:
        return 0
    if pet.last_streak_date < today - timedelta(days=1):
        return 0
    return pet.streak_days


async def get_or_create_pet(db: AsyncSession, couple_id: int) -> Pet:
    res = await db.execute(select(Pet).where(Pet.couple_id == couple_id))
    pet = res.scalar_one_or_none()
    if pet is None:
        pet = Pet(couple_id=couple_id, name="Пушистик", species="hedgehog")
        db.add(pet)
        await db.flush()
    return pet


async def serialize_pet_state(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
) -> dict[str, Any]:
    today = settings.today_local()
    pet = await get_or_create_pet(db, couple.id)

    effective_streak = compute_effective_streak(pet, today)
    if effective_streak == 0 and pet.streak_days != 0:
        pet.streak_days = 0
        await db.flush()

    feeds_res = await db.execute(
        select(PetDailyFeed).where(
            PetDailyFeed.pet_id == pet.id,
            PetDailyFeed.feed_date == today,
        )
    )
    feeds_by_user = {f.user_id: f for f in feeds_res.scalars().all()}

    partner = next((m for m in couple.members if m.id != current_user.id), None)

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
        status_label = f"{partner.display_name} покормил(а), твоя очередь"
    else:
        status_key = "hungry"
        status_label = "Хочет есть"

    stage_key, stage_label = get_growth_stage(pet.level)
    xp_needed = xp_for_next_level(pet.level)

    return {
        "id": pet.id,
        "name": pet.name,
        "species": pet.species,
        "species_label": SPECIES_META.get(pet.species, SPECIES_META["hedgehog"])["label"],
        "level": pet.level,
        "stage": stage_key,
        "stage_label": stage_label,
        "image_url": get_pet_image_url(pet.species, pet.level),
        "xp": pet.xp,
        "xp_needed": xp_needed,
        "total_xp": pet.total_xp,
        "streak_days": effective_streak,
        "best_streak": pet.best_streak,
        "streak_completed_today": pet.last_streak_date == today,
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
    pet = await get_or_create_pet(db, couple.id)

    # Refresh stale streak if needed before updating
    if compute_effective_streak(pet, today) == 0 and pet.streak_days != 0:
        pet.streak_days = 0

    feed_res = await db.execute(
        select(PetDailyFeed).where(
            PetDailyFeed.pet_id == pet.id,
            PetDailyFeed.user_id == current_user.id,
            PetDailyFeed.feed_date == today,
        )
    )
    my_feed = feed_res.scalar_one_or_none()
    if my_feed is None:
        my_feed = PetDailyFeed(
            pet_id=pet.id,
            user_id=current_user.id,
            feed_date=today,
            taps=0,
        )
        db.add(my_feed)
        await db.flush()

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

    partner = next((m for m in couple.members if m.id != current_user.id), None)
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
        syn_res = await db.execute(
            select(PetDailySynergy).where(
                PetDailySynergy.pet_id == pet.id,
                PetDailySynergy.feed_date == today,
            )
        )
        synergy = syn_res.scalar_one_or_none()
        if synergy is None:
            synergy = PetDailySynergy(pet_id=pet.id, feed_date=today, bonus_awarded=False)
            db.add(synergy)
            await db.flush()

        if not synergy.bonus_awarded:
            synergy.bonus_awarded = True
            synergy.completed_at = datetime.utcnow()
            xp_gained += 15  # Couple synergy bonus (+45 XP full couple day)
            both_completed_now = True

            if pet.last_streak_date == today - timedelta(days=1):
                pet.streak_days = max(1, pet.streak_days) + 1
            elif pet.last_streak_date != today:
                pet.streak_days = 1

            pet.last_streak_date = today
            pet.best_streak = max(pet.best_streak, pet.streak_days)

    if xp_gained > 0:
        pet.xp += xp_gained
        pet.total_xp += xp_gained
        while pet.xp >= xp_for_next_level(pet.level):
            pet.xp -= xp_for_next_level(pet.level)
            pet.level += 1
            leveled_up = True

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
