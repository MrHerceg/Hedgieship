"""Shared pet endpoints: state, tap-to-feed (30+30), streak calendar, freezes, switch species."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.services.notifier import format_space_notification, send_telegram_message, space_actor_role
from app.services.pet_logic import (
    SCENE_META,
    SPECIES_META,
    VALID_SCENES,
    VALID_SPECIES,
    apply_streak_freeze,
    get_or_create_pet,
    get_streak_calendar,
    process_pet_tap,
    serialize_pet_state,
)

router = APIRouter(prefix="/pet", tags=["pet"])


class TapPetRequest(BaseModel):
    count: int = Field(default=1, ge=1, le=30)


class UpdatePetRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=64)
    species: str | None = Field(default=None)
    scene: str | None = Field(default=None)


class FreezeDayRequest(BaseModel):
    freeze_date: date


@router.get("")
async def get_pet(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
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
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    try:
        result = await apply_streak_freeze(
            db=db,
            couple=couple,
            current_user=current_user,
            freeze_date=body.freeze_date,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    partner_tg_id = result.pop("partner_telegram_id", None)
    freeze_label = result.pop("freeze_date_label", body.freeze_date.isoformat())
    pet_state = result["pet"]

    if partner_tg_id:
        role = space_actor_role(couple.space_type)
        body_msg = (
            f"{role} {current_user.display_name} использовал(а) заморозку огонька за {freeze_label}. "
            f"Огонёк активности: {pet_state['streak_days']} дн. "
            f"Осталось заморозок: {pet_state['freezes_remaining']} из {pet_state['freezes_total']}."
        )
        background_tasks.add_task(
            send_telegram_message,
            partner_tg_id,
            format_space_notification(couple.name, couple.space_type, body_msg),
        )

    return result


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
        role = space_actor_role(couple.space_type)
        both_lbl = "Оба участника" if couple.space_type == "friend" else "Оба партнёра"
        if result["both_completed_now"]:
            msg = (
                f"{both_lbl} покормили питомца {pet_state['name']} (30/30 от каждого). "
                f"Огонёк активности: {pet_state['streak_days']} дн."
            )
            if result["evolved"]:
                msg += f" Ваш питомец подрос и стал: {result['new_stage_label']}."
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
            )
        elif result["user_completed_now"] and not pet_state["partner_done"]:
            msg = (
                f"{role} {current_user.display_name} покормил(а) питомца {pet_state['name']} (30/30). "
                "Остались твои 30 тапов на сегодня, чтобы огонёк активности не погас."
            )
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
            )

    return result


@router.patch("")
async def update_pet(
    body: UpdatePetRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    pet = await get_or_create_pet(db, couple.id)
    species_changed = False
    scene_changed = False

    if body.name is not None:
        cleaned = body.name.strip()
        if cleaned:
            pet.name = cleaned[:64]

    if body.species is not None:
        sp = body.species.strip().lower()
        if sp not in VALID_SPECIES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Доступны питомцы: ёжик, медвежонок, котик и собачка",
            )
        if pet.species != sp:
            pet.species = sp
            species_changed = True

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
    state = await serialize_pet_state(db, couple, current_user)

    if species_changed or scene_changed:
        partner = next((m for m in couple.members if m.id != current_user.id), None)
        if partner is not None:
            role = space_actor_role(couple.space_type)
            changes = []
            if species_changed:
                changes.append(f"питомец — {SPECIES_META[pet.species]['label']}")
            if scene_changed:
                changes.append(f"сцена — {SCENE_META[pet.scene]['label']}")
            body_msg = (
                f"{role} {current_user.display_name} обновил(а) образ питомца {pet.name}: "
                + ", ".join(changes)
                + "."
            )
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
            )

    return {"pet": state}
