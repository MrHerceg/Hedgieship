"""Weekly couple check-in endpoints (10 questions, mutual unlock, chart data)."""

from __future__ import annotations

import json
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import User, WeeklyCheckin
from app.services.checkin_logic import (
    build_checkins_overview,
    format_week_range,
    get_week_start,
    is_checkin_window_open,
    validate_answers,
)
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.quests_logic import evaluate_quests_state

router = APIRouter(prefix="/checkins", tags=["checkins"])


class SubmitCheckinRequest(BaseModel):
    answers: dict[str, int]
    note: str | None = Field(default=None, max_length=400)


@router.get("")
async def get_checkins(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    return await build_checkins_overview(db, couple, current_user)


@router.post("/current")
async def submit_current_week_checkin(
    body: SubmitCheckinRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    if couple.space_type == "friend":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Еженедельный чек-ин доступен только для пространств типа «Пара».",
        )

    today = settings.today_local()
    if not is_checkin_window_open(today):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Еженедельный чек-ин открывается только в выходные — в субботу и воскресенье.",
        )

    try:
        cleaned_answers, avg_score = validate_answers(body.answers)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    ws = get_week_start(today)
    cleaned_note = body.note.strip()[:400] if body.note else None
    answers_payload = json.dumps(cleaned_answers, ensure_ascii=False)

    # Atomic MySQL upsert: rowcount == 1 iff newly inserted (first submission)
    ins_res = await db.execute(
        mysql_insert(WeeklyCheckin)
        .values(
            couple_id=couple.id,
            user_id=current_user.id,
            week_start=ws,
            answers_json=answers_payload,
            avg_score=avg_score,
            note=cleaned_note,
        )
        .on_duplicate_key_update(
            answers_json=answers_payload,
            avg_score=avg_score,
            note=cleaned_note,
        )
    )
    is_first_submission = ins_res.rowcount == 1
    await db.commit()

    overview = await build_checkins_overview(db, couple, current_user)
    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None and is_first_submission:
        week_lbl = format_week_range(ws)
        if overview["current_week"]["both_completed"]:
            body_msg = f"📊 {current_user.display_name} тоже прошёл(а) чек-ин ({week_lbl}) — ответы и графики открыты!"
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )
        else:
            body_msg = f"📝 {current_user.display_name} прошёл(а) чек-ин ({week_lbl}) — ответь на 10 вопросов, чтобы открыть сравнение."
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )

    overview["quests_summary"] = (
        await evaluate_quests_state(db, couple, current_user, members=members)
    )["summary"]
    return overview

