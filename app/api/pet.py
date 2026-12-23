"""Shared pet endpoints: state, tap-to-feed (30+30), streak calendar, freezes, switch species."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import PetInteractionLog, User
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.pet_logic import (
    PET_INTERACT_COOLDOWN_SECONDS,
    SCENE_META,
    SPECIES_META,
    STAGE_META,
    VALID_SCENES,
    VALID_SPECIES,
    VALID_STAGES,
    apply_streak_freeze,
    get_or_create_pet,
    get_or_create_species_progress,
    get_streak_calendar,
    get_unlocked_stages,
    process_pet_tap,
    serialize_pet_state,
)
from app.services.quests_logic import evaluate_quests_state
from app.services.wardrobe_logic import (
    DECOR_ZONES,
    ITEMS_BY_SLOT,
    SLOT_TO_PET_COL,
    evaluate_wardrobe_state,
    get_decor_scene_conflict,
    get_equipped_dict,
)

router = APIRouter(prefix="/pet", tags=["pet"])


class TapPetRequest(BaseModel):
    count: int = Field(default=1, ge=1, le=30)


class UpdatePetRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    species: str | None = Field(default=None)
    scene: str | None = Field(default=None)
    display_stage: str | None = Field(default=None)


class FreezeDayRequest(BaseModel):
    freeze_date: date


class UpdateWardrobeRequest(BaseModel):
    head: str | None = None
    eyes: str | None = None
    aura: str | None = None
    neck: str | None = None  # legacy alias mapped cleanly to aura
    top: str | None = None
    left: str | None = None
    right: str | None = None


class PetInteractRequest(BaseModel):
    action_type: str = Field(default="pet")  # pet | play | hug | kiss | wave | highfive
    message: str | None = Field(default=None, max_length=120)


INTERACT_META: dict[str, dict[str, str]] = {
    "pet": {
        "label": "Погладить",
        "bubble": "Мурр... так приятно и уютно!",
        "tg_icon": "🐾",
        "tg_phrase": "передал(а) тебе нежное поглаживание",
    },
    "play": {
        "label": "Поиграть",
        "bubble": "Ура! Поиграем вместе!",
        "tg_icon": "✨",
        "tg_phrase": "зовёт тебя поиграть вместе",
    },
    "hug": {
        "label": "Обнимашки",
        "bubble": "Крепкие обнимашки для тебя!",
        "tg_icon": "🤗",
        "tg_phrase": "передал(а) тебе крепкие обнимашки",
    },
    "kiss": {
        "label": "Поцелуйчик",
        "bubble": "Нежный поцелуйчик прямо в щёчку!",
        "tg_icon": "💋",
        "tg_phrase": "передал(а) тебе сладкий поцелуйчик",
    },
    "wave": {
        "label": "Передать привет",
        "bubble": "Машет лапкой и передаёт привет!",
        "tg_icon": "👋",
        "tg_phrase": "передал(а) тебе тёплый привет",
    },
    "highfive": {
        "label": "Дать пять",
        "bubble": "Дай пять лапкой!",
        "tg_icon": "🙌",
        "tg_phrase": "передал(а) тебе бодрое «дай пять»",
    },
}


@router.get("")
async def get_pet(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    if db.new or db.dirty or db.deleted or db.info.pop("needs_commit", False):
        await db.commit()
    return {"pet": pet_data}


@router.get("/streak-calendar")
async def get_pet_streak_calendar(
    year: int | None = Query(default=None, ge=2020, le=2100),
    month: int | None = Query(default=None, ge=1, le=12),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    cal = await get_streak_calendar(db=db, couple=couple, current_user=current_user, year=year, month=month)
    return {"calendar": cal}


@router.post("/freeze")
async def freeze_streak_day(
    body: FreezeDayRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await require_couple(db, current_user)
    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Заморозки срабатывают автоматически при пропуске дня — вручную активировать их не нужно.",
    )


@router.post("/tap")
async def tap_pet(
    body: TapPetRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    result = await process_pet_tap(db=db, couple=couple, current_user=current_user, count=body.count)

    partner_tg_id = result.pop("partner_telegram_id", None)
    pet_state = result["pet"]

    if partner_tg_id:
        if result["both_completed_now"]:
            msg = f"🔥 Оба покормили {pet_state['name']} (30/30)! Огонёк: {pet_state['streak_days']} дн."
            if result["evolved"]:
                msg += f"\n✨ Питомец подрос: {result['new_stage_label']}!"
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
                couple_id=couple.id,
            )
        elif result["user_completed_now"] and not pet_state["partner_done"]:
            msg = (
                f"🍓 {current_user.display_name} покормил(а) {pet_state['name']} (30/30).\n"
                "Остались твои 30 тапов на сегодня, чтобы огонёк не погас 🔥"
            )
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
                couple_id=couple.id,
            )

    if result["both_completed_now"]:
        result["quests_summary"] = (await evaluate_quests_state(db, couple, current_user))["summary"]

    return result


@router.patch("")
async def update_pet(
    body: UpdatePetRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet = await get_or_create_pet(db, couple.id, for_update=True)
    species_changed = False
    scene_changed = False
    stage_changed = False

    if body.name is not None:
        cleaned = body.name.strip()
        if cleaned:
            pet.name = cleaned[:64]

    if body.species is not None:
        sp = body.species.strip().lower()
        if sp not in VALID_SPECIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неизвестный вид питомца",
            )
        if pet.species != sp:
            pet.species = sp
            species_changed = True

    active_prog = await get_or_create_species_progress(db, pet, pet.species, for_update=True)

    if body.display_stage is not None:
        st = body.display_stage.strip().lower()
        if st not in VALID_STAGES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неизвестный возраст питомца",
            )
        unlocked = get_unlocked_stages(active_prog.level)
        if st not in unlocked:
            meta = STAGE_META[st]
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Возраст «{meta['label']}» откроется на {meta['min_level']} уровне этого питомца",
            )
        if active_prog.display_stage != st:
            active_prog.display_stage = st
            stage_changed = True

    # Keep Pet mirror columns synced to the active species
    pet.level = active_prog.level
    pet.xp = active_prog.xp
    pet.total_xp = active_prog.total_xp

    if body.scene is not None:
        sc = body.scene.strip().lower()
        if sc not in VALID_SCENES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Неизвестная сцена для питомца",
            )
        if pet.scene != sc:
            pet.scene = sc
            scene_changed = True

    await db.commit()
    members = await get_space_members(db, couple.id)
    state = await serialize_pet_state(db, couple, current_user, members=members, pet=pet)

    if species_changed or scene_changed or stage_changed:
        partner = next((m for m in members if m.id != current_user.id), None)
        if partner is not None:
            pet_icons = {
                "hedgehog": "🦔",
                "bear": "🐻",
                "cat": "🐱",
                "dog": "🐶",
                "reindeer": "🦌",
                "squirrel": "🐿",
                "bunny": "🐰",
                "fox": "🦊",
            }
            changes = []
            if species_changed or stage_changed:
                ic = pet_icons.get(pet.species, "🐾")
                changes.append(f"{ic} {SPECIES_META[pet.species]['label']} ({state['display_stage_label']})")
            if scene_changed:
                changes.append(f"🖼 {SCENE_META[pet.scene]['label']}")
            body_msg = (
                f"🎨 {current_user.display_name} обновил(а) образ {pet.name}: "
                + ", ".join(changes)
            )
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )

    return {"pet": state}


@router.get("/wardrobe")
async def get_pet_wardrobe(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet = await get_or_create_pet(db, couple.id)
    wardrobe = await evaluate_wardrobe_state(db, couple, pet)
    return {"wardrobe": wardrobe}


@router.patch("/wardrobe")
async def update_pet_wardrobe(
    body: UpdateWardrobeRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet = await get_or_create_pet(db, couple.id, for_update=True)
    eval_state = await evaluate_wardrobe_state(db, couple, pet)

    unlocked_by_slot: dict[str, set[str]] = {
        slot: {it["key"] for it in items if it["unlocked"]}
        for slot, items in eval_state["slots"].items()
    }

    requested = {
        "head": body.head,
        "eyes": body.eyes,
        "aura": body.aura if body.aura is not None else body.neck,
        "top": body.top,
        "left": body.left,
        "right": body.right,
    }
    changed_titles: list[str] = []
    any_changed = False

    for slot, raw_val in requested.items():
        if raw_val is None:
            continue
        val = raw_val.strip().lower()
        if val != "none":
            if val not in ITEMS_BY_SLOT.get(slot, {}):
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Неизвестный аксессуар или предмет декора",
                )
            if val not in unlocked_by_slot.get(slot, set()):
                item_meta = ITEMS_BY_SLOT[slot][val]
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"«{item_meta['title']}» пока закрыт — {item_meta['hint'].lower()}",
                )
            if slot in DECOR_ZONES:
                conflict_msg = get_decor_scene_conflict(val, getattr(pet, "scene", "none") or "none")
                if conflict_msg:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=conflict_msg,
                    )
        col = SLOT_TO_PET_COL[slot]
        if getattr(pet, col, "none") != val:
            setattr(pet, col, val)
            any_changed = True
            if val != "none":
                changed_titles.append(ITEMS_BY_SLOT[slot][val]["title"])

    await db.commit()
    members = await get_space_members(db, couple.id)
    pet_state = await serialize_pet_state(db, couple, current_user, members=members, pet=pet)
    updated_wardrobe = await evaluate_wardrobe_state(db, couple, pet)

    if any_changed and changed_titles:
        partner = next((m for m in members if m.id != current_user.id), None)
        if partner is not None:
            items_txt = ", ".join(changed_titles[:3])
            body_msg = f"🎀 {current_user.display_name} обновил(а) гардероб {pet.name}: {items_txt}"
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )

    return {"pet": pet_state, "wardrobe": updated_wardrobe, "equipped": get_equipped_dict(pet)}


@router.post("/interact")
async def interact_with_pet(
    body: PetInteractRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    # Row-lock Pet to serialize rapid double-taps so partner never gets duplicate Telegram alerts
    pet = await get_or_create_pet(db, couple.id, for_update=True)
    is_friend = getattr(couple, "space_type", "couple") == "friend"

    action_type = body.action_type.strip().lower()
    allowed = {"pet", "play", "wave", "highfive"} if is_friend else {"pet", "play", "hug", "kiss"}
    if action_type not in allowed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Неизвестное действие с питомцем",
        )

    meta = INTERACT_META[action_type]
    custom_msg = body.message.strip()[:120] if body.message and body.message.strip() else None
    bubble_text = custom_msg or meta["bubble"]

    now_utc = datetime.utcnow()
    cooldown_cutoff = now_utc - timedelta(seconds=PET_INTERACT_COOLDOWN_SECONDS)
    anti_spam_cutoff = now_utc - timedelta(seconds=30)
    upper_bound = now_utc + timedelta(seconds=5)

    # Locking current-read (.with_for_update(read=True)) bypasses InnoDB REPEATABLE READ snapshot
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
        .with_for_update(read=True)
    )
    last_notified_at = cd_res.scalar_one_or_none()
    cooldown_remaining = 0
    if last_notified_at is not None:
        elapsed = max(0.0, (now_utc - last_notified_at).total_seconds())
        cooldown_remaining = max(0, min(PET_INTERACT_COOLDOWN_SECONDS, int(PET_INTERACT_COOLDOWN_SECONDS - elapsed)))

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    should_notify = (partner is not None) and (cooldown_remaining == 0)

    # Record interaction row (throttled to 1 log per 30s if not notifying to prevent achievement farming)
    should_insert = should_notify
    if not should_insert:
        recent_res = await db.execute(
            select(PetInteractionLog.id)
            .where(
                PetInteractionLog.couple_id == couple.id,
                PetInteractionLog.actor_user_id == current_user.id,
                PetInteractionLog.created_at >= anti_spam_cutoff,
                PetInteractionLog.created_at <= upper_bound,
            )
            .limit(1)
            .with_for_update(read=True)
        )
        should_insert = recent_res.scalar_one_or_none() is None

    if should_insert:
        db.add(
            PetInteractionLog(
                couple_id=couple.id,
                pet_id=pet.id,
                actor_user_id=current_user.id,
                action_type=action_type,
                message_text=bubble_text,
                notified_partner=should_notify,
                created_at=now_utc,
            )
        )
        await db.commit()
    else:
        await db.commit()

    if should_notify and partner is not None:
        cooldown_remaining = PET_INTERACT_COOLDOWN_SECONDS
        note_line = f"\n«{custom_msg}»" if custom_msg else ""
        tg_body = (
            f"{meta['tg_icon']} {pet.name} {meta['tg_phrase']} от {current_user.display_name}!{note_line}"
        )
        background_tasks.add_task(
            send_telegram_message,
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, tg_body),
            couple_id=couple.id,
        )

    return {
        "ok": True,
        "action_type": action_type,
        "bubble_text": bubble_text,
        "actor_name": current_user.display_name,
        "notified_partner": should_notify,
        "has_partner": partner is not None,
        "cooldown_remaining_sec": cooldown_remaining,
    }
