"""Bootstrap /me endpoint, theme preference, and Telegram avatar proxy."""

from __future__ import annotations

import time
from typing import Any

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query, Response, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import (
    THEME_LABELS,
    VALID_THEMES,
    compute_date_countdown,
    serialize_couple,
    serialize_user,
    serialize_user_spaces,
)
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import CoupleMember, DailyMood, ImportantDate, PlaceItem, User
from app.api.places import serialize_place
from app.services.checkin_logic import get_current_week_brief
from app.services.couple_service import ensure_active_couple, get_space_members
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.pet_logic import serialize_pet_state
from app.services.tag_service import get_space_tags_map

router = APIRouter(tags=["me"])

# Simple in-memory cache for Telegram avatar bytes: telegram_id -> (expires_ts, bytes, content_type)
_avatar_cache: dict[int, tuple[float, bytes, str]] = {}


class ThemeUpdate(BaseModel):
    theme: str


@router.get("/me")
async def get_bootstrap(
    space_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Return complete initial state for the Mini App including all user spaces."""
    if space_id is not None and space_id > 0:
        mem_chk = await db.execute(
            select(CoupleMember.couple_id).where(
                CoupleMember.couple_id == space_id,
                CoupleMember.user_id == current_user.id,
            )
        )
        if mem_chk.scalar_one_or_none() is not None and current_user.couple_id != space_id:
            current_user.couple_id = space_id
            await db.flush()

    user_data = serialize_user(current_user)
    couple = await ensure_active_couple(db, current_user)
    spaces = await serialize_user_spaces(db, current_user)

    if couple is None:
        await db.commit()
        return {
            "user": user_data,
            "couple": None,
            "spaces": spaces,
            "pet": None,
            "moods": None,
            "upcoming_dates": [],
            "upcoming_places": [],
            "checkin_brief": None,
            "tags_map": {},
            "bot_username": settings.bot_username,
        }

    couple_data = await serialize_couple(db, couple, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    await db.commit()

    # Today's moods (scoped by member user IDs so daily mood works across all user spaces)
    today = settings.today_local()
    members = await get_space_members(db, couple.id)
    member_ids = [m.id for m in members]
    mood_res = await db.execute(
        select(DailyMood).where(
            DailyMood.user_id.in_(member_ids),
            DailyMood.mood_date == today,
        )
    )
    mood_map = {m.user_id: m for m in mood_res.scalars().all()}
    partner_id = couple_data["partner"]["id"] if couple_data["partner"] else None

    my_mood = mood_map.get(current_user.id)
    partner_mood = mood_map.get(partner_id) if partner_id else None

    moods_data = {
        "my_mood": my_mood.mood if my_mood else None,
        "my_note": my_mood.note if my_mood else None,
        "partner_mood": partner_mood.mood if partner_mood else None,
        "partner_note": partner_mood.note if partner_mood else None,
    }

    # Nearest 3 upcoming important dates
    dates_res = await db.execute(
        select(ImportantDate).where(ImportantDate.couple_id == couple.id)
    )
    serialized_dates = []
    for item in dates_res.scalars().all():
        cd = compute_date_countdown(item.event_date, item.is_recurring, today)
        serialized_dates.append(
            {
                "id": item.id,
                "title": item.title,
                "event_date": item.event_date.isoformat(),
                "is_recurring": item.is_recurring,
                "category": item.category,
                "note": item.note,
                "month_short": cd["month_short"],
                "day": cd["day"],
                "status_text": cd["status_text"],
                "status_kind": cd["status_kind"],
                "_sort": cd["sort_key"],
            }
        )
    serialized_dates.sort(key=lambda d: d["_sort"])
    upcoming = [{k: v for k, v in d.items() if k != "_sort"} for d in serialized_dates[:3]]

    # Nearest 2 upcoming scheduled places (dates/meetings/trips)
    places_res = await db.execute(
        select(PlaceItem).where(
            PlaceItem.couple_id == couple.id,
            PlaceItem.is_visited.is_(False),
            PlaceItem.event_date.is_not(None),
        )
    )
    users_by_id = {m.id: m for m in members}
    now_local = settings.now_local()
    serialized_places = [
        serialize_place(p, couple, current_user, users_by_id, now_local)
        for p in places_res.scalars().all()
        if (p.end_date and p.end_date >= today) or (p.event_date and p.event_date >= today)
    ]
    serialized_places.sort(key=lambda x: (x["_sort_days"], x["event_time"] or "99:99", -x["id"]))
    upcoming_places = [{k: v for k, v in p.items() if k != "_sort_days"} for p in serialized_places[:2]]

    checkin_brief = await get_current_week_brief(db, couple, current_user)
    tags_map = await get_space_tags_map(db, couple.id)

    return {
        "user": user_data,
        "couple": couple_data,
        "spaces": spaces,
        "pet": pet_data,
        "moods": moods_data,
        "upcoming_dates": upcoming,
        "upcoming_places": upcoming_places,
        "checkin_brief": checkin_brief,
        "tags_map": tags_map,
        "bot_username": settings.bot_username,
    }


@router.patch("/me/theme")
async def update_theme(
    body: ThemeUpdate,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    if body.theme not in VALID_THEMES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Неизвестная тема")

    current_user.theme = body.theme
    couple = await ensure_active_couple(db, current_user)
    theme_changed = False
    if couple is not None and couple.theme != body.theme:
        couple.theme = body.theme
        theme_changed = True

    await db.commit()

    if couple is not None and theme_changed:
        members = await get_space_members(db, couple.id)
        partner = next((m for m in members if m.id != current_user.id), None)
        if partner is not None:
            theme_lbl = THEME_LABELS.get(body.theme, body.theme)
            body_msg = f"🎨 {current_user.display_name} сменил(а) цветовую тему на «{theme_lbl}»."
            background_tasks.add_task(
                send_telegram_message,
                partner.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )

    return {"theme": body.theme, "couple_id": couple.id if couple else None}


@router.get("/avatar/{telegram_id}")
async def get_avatar(telegram_id: int, db: AsyncSession = Depends(get_db)) -> Response:
    """Proxy Telegram profile photo safely without exposing bot token to frontend."""
    now = time.time()
    cached = _avatar_cache.get(telegram_id)
    if cached and cached[0] > now:
        return Response(
            content=cached[1],
            media_type=cached[2],
            headers={"Cache-Control": "public, max-age=86400"},
        )

    res = await db.execute(select(User).where(User.telegram_id == telegram_id))
    user = res.scalar_one_or_none()
    if user is None or not user.avatar_file_id or not settings.bot_token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Avatar not found")

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            meta_resp = await client.get(
                f"https://api.telegram.org/bot{settings.bot_token}/getFile",
                params={"file_id": user.avatar_file_id},
            )
            if meta_resp.status_code != 200:
                raise HTTPException(status_code=404, detail="Avatar fetch failed")
            file_path = meta_resp.json().get("result", {}).get("file_path")
            if not file_path:
                raise HTTPException(status_code=404, detail="Avatar file path missing")

            img_resp = await client.get(
                f"https://api.telegram.org/file/bot{settings.bot_token}/{file_path}"
            )
            if img_resp.status_code != 200:
                raise HTTPException(status_code=404, detail="Avatar download failed")

            content_type = img_resp.headers.get("content-type", "image/jpeg")
            data = img_resp.content
            _avatar_cache[telegram_id] = (now + 21600, data, content_type)
            return Response(
                content=data,
                media_type=content_type,
                headers={"Cache-Control": "public, max-age=86400"},
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=404, detail="Avatar unavailable") from exc

