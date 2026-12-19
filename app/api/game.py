"""Mini-game REST endpoints for 'Угощения для питомца' (Match-3, 100 looping levels)."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.services.match3_logic import (
    MATCH3_TOTAL_LEVELS,
    complete_match3_level,
    get_match3_state,
    use_match3_tool,
)
from app.services.notifier import format_space_notification, send_telegram_message

router = APIRouter(prefix="/game", tags=["game"])


class CompleteMatch3Request(BaseModel):
    level: int = Field(..., ge=1, le=MATCH3_TOTAL_LEVELS)
    cycle: int = Field(default=1, ge=1, le=999)
    score: int = Field(default=0, ge=0, le=500000)
    moves_left: int = Field(default=0, ge=0, le=100)
    stars: int = Field(default=1, ge=1, le=3)


class UseMatch3ToolRequest(BaseModel):
    tool: Literal["mallet", "shuffle", "hint"]


@router.get("/match3")
async def get_match3(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    game = await get_match3_state(db, couple, current_user)
    return {"game": game}


@router.post("/match3/use-tool")
async def post_use_match3_tool(
    body: UseMatch3ToolRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    try:
        return await use_match3_tool(
            db=db,
            couple=couple,
            current_user=current_user,
            tool=body.tool,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc


@router.post("/match3/complete")
async def complete_match3(
    body: CompleteMatch3Request,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    try:
        result = await complete_match3_level(
            db=db,
            couple=couple,
            current_user=current_user,
            level=body.level,
            cycle=body.cycle,
            score=body.score,
            moves_left=body.moves_left,
            stars=body.stars,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    partner_tg_id = result.pop("partner_telegram_id", None)
    reward = result["reward"]
    pet_state = result["pet"]

    if partner_tg_id:
        if reward["evolved"]:
            msg = (
                f"✨ {current_user.display_name} сыграл(а) в «Угощения для питомца» (+{reward['total_xp']} XP), "
                f"и {pet_state['name']} ({reward['species_label']}) повзрослел: «{reward['new_stage_label']}»!"
            )
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
                couple_id=couple.id,
            )
        elif reward["duet_completed_now"]:
            msg = (
                f"🍓 Бонус дуэта в «Угощениях»! Оба прошли уровень сегодня — "
                f"{pet_state['name']} получил +{reward['duet_xp']} XP!"
            )
            background_tasks.add_task(
                send_telegram_message,
                partner_tg_id,
                format_space_notification(couple.name, couple.space_type, msg),
                couple_id=couple.id,
            )

    return result
