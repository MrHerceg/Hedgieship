"""Quests REST endpoints: view daily/weekly/milestone quests and claim rewards."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.quests_logic import claim_quest_rewards, evaluate_quests_state

router = APIRouter(prefix="/quests", tags=["quests"])


class ClaimQuestRequest(BaseModel):
    quest_key: str = Field(..., min_length=1, max_length=40)


@router.get("")
async def get_quests(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    quests = await evaluate_quests_state(db, couple, current_user)
    if db.new or db.dirty or db.deleted:
        await db.commit()
    return {"quests": quests}


@router.post("/claim")
async def claim_single_quest(
    body: ClaimQuestRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    try:
        result = await claim_quest_rewards(
            db=db,
            couple=couple,
            current_user=current_user,
            quest_keys=[body.quest_key.strip()],
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    partner_tg_id = result.pop("partner_telegram_id", None)
    reward = result["reward"]
    pet_state = result["pet"]

    if partner_tg_id and reward["evolved"]:
        body_msg = (
            f"✨ {current_user.display_name} забрал(а) награду за задание (+{reward['xp_gained']} XP), "
            f"и {pet_state['name']} ({reward['species_label']}) повзрослел до стадии «{reward['new_stage_label']}»!"
        )
        background_tasks.add_task(
            send_telegram_message,
            partner_tg_id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple_id=couple.id,
        )

    return result


@router.post("/claim-all")
async def claim_all_quests(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    try:
        result = await claim_quest_rewards(
            db=db,
            couple=couple,
            current_user=current_user,
            quest_keys=None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    partner_tg_id = result.pop("partner_telegram_id", None)
    reward = result["reward"]
    pet_state = result["pet"]

    if partner_tg_id and reward["evolved"]:
        body_msg = (
            f"✨ {current_user.display_name} забрал(а) награды за задания (+{reward['xp_gained']} XP), "
            f"и {pet_state['name']} ({reward['species_label']}) повзрослел до стадии «{reward['new_stage_label']}»!"
        )
        background_tasks.add_task(
            send_telegram_message,
            partner_tg_id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple_id=couple.id,
        )

    return result
