"""Daily couple mood check-in endpoints."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import DailyMood, User
from app.services.couple_service import get_space_members
from app.services.quests_logic import evaluate_quests_state

router = APIRouter(prefix="/mood", tags=["mood"])

VALID_MOODS = {"great", "ok", "sad"}


class SetMoodRequest(BaseModel):
    mood: str
    note: str | None = Field(default=None, max_length=200)


@router.get("")
async def get_today_moods(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    today = settings.today_local()
    members = await get_space_members(db, couple.id)
    member_ids = [m.id for m in members]

    res = await db.execute(
        select(DailyMood).where(
            DailyMood.user_id.in_(member_ids),
            DailyMood.mood_date == today,
        )
    )
    mood_map = {m.user_id: m for m in res.scalars().all()}
    partner = next((m for m in members if m.id != current_user.id), None)

    my_mood = mood_map.get(current_user.id)
    partner_mood = mood_map.get(partner.id) if partner else None

    return {
        "moods": {
            "my_mood": my_mood.mood if my_mood else None,
            "my_note": my_mood.note if my_mood else None,
            "partner_mood": partner_mood.mood if partner_mood else None,
            "partner_note": partner_mood.note if partner_mood else None,
        }
    }


@router.post("")
async def set_today_mood(
    body: SetMoodRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    if body.mood not in VALID_MOODS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Некорректный статус настроения",
        )

    today = settings.today_local()
    cleaned_note = body.note.strip()[:200] if body.note else None

    update_cols: dict[str, Any] = {
        "couple_id": couple.id,
        "mood": body.mood,
    }
    if body.note is not None:
        update_cols["note"] = cleaned_note

    stmt = mysql_insert(DailyMood).values(
        couple_id=couple.id,
        user_id=current_user.id,
        mood_date=today,
        mood=body.mood,
        note=cleaned_note,
    )
    await db.execute(stmt.on_duplicate_key_update(**update_cols))
    await db.commit()

    members = await get_space_members(db, couple.id)
    member_ids = [m.id for m in members]
    mood_res = await db.execute(
        select(DailyMood).where(
            DailyMood.user_id.in_(member_ids),
            DailyMood.mood_date == today,
        )
    )
    mood_map = {m.user_id: m for m in mood_res.scalars().all()}
    partner = next((m for m in members if m.id != current_user.id), None)
    my_mood = mood_map.get(current_user.id)
    partner_mood = mood_map.get(partner.id) if partner else None

    quests_summary = (await evaluate_quests_state(db, couple, current_user, members=members))["summary"]
    return {
        "moods": {
            "my_mood": my_mood.mood if my_mood else body.mood,
            "my_note": my_mood.note if my_mood else cleaned_note,
            "partner_mood": partner_mood.mood if partner_mood else None,
            "partner_note": partner_mood.note if partner_mood else None,
        },
        "quests_summary": quests_summary,
    }

