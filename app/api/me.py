"""Bootstrap /me endpoint, theme preference, and Telegram avatar proxy."""

from __future__ import annotations

import hashlib
import time
from typing import Any

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, Header, HTTPException, Query, Response, status
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import (
    THEME_LABELS,
    VALID_THEMES,
    compute_date_countdown,
    load_user_spaces_bundle,
    serialize_couple,
    serialize_user,
)
from app.api.places import serialize_place
from app.auth import get_current_user
from app.config import settings
from app.database import async_session_factory, get_db
from app.models import (
    CoupleMember,
    DailyMood,
    ImportantDate,
    LoveCoupon,
    PiggyBank,
    PlaceItem,
    TimeCapsuleLetter,
    User,
)
from app.services.checkin_logic import get_current_week_brief
from app.services.couple_service import ensure_active_couple, get_space_members
from app.services.match3_logic import build_match3_summary
from app.services.notifier import format_space_notification, send_telegram_message
from app.services.pet_logic import serialize_pet_state
from app.services.quests_logic import evaluate_quests_state
from app.services.tag_service import get_space_tags_map

router = APIRouter(tags=["me"])

# In-memory cache for Telegram avatar bytes: telegram_id -> (expires_ts, bytes, mime_type, etag)
_avatar_cache: dict[int, tuple[float, bytes, str, str]] = {}
_AVATAR_CACHE_TTL_SEC = 21600  # 6 hours
_AVATAR_CACHE_MAX_ENTRIES = 500
_AVATAR_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=86400"


def invalidate_avatar_cache(telegram_id: int) -> None:
    _avatar_cache.pop(telegram_id, None)


def _detect_image_mime(data: bytes, file_path: str | None = None) -> str:
    """Detect true image MIME type from magic bytes so Cloudflare & iOS WKWebView cache avatars."""
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data.startswith((b"GIF87a", b"GIF89a")):
        return "image/gif"
    if file_path:
        low = file_path.lower()
        if low.endswith(".png"):
            return "image/png"
        if low.endswith(".webp"):
            return "image/webp"
        if low.endswith(".gif"):
            return "image/gif"
    return "image/jpeg"


class ThemeUpdate(BaseModel):
    theme: str


async def build_bootstrap_response(db: AsyncSession, current_user: User) -> dict[str, Any]:
    """Build complete Mini App bootstrap payload reusing batch-loaded spaces/members/pets."""
    user_data = serialize_user(current_user)
    (
        spaces_orm,
        spaces_data,
        members_by_couple,
        pets_by_couple,
        streak_info_by_pet,
    ) = await load_user_spaces_bundle(db, current_user)

    if not spaces_orm:
        if current_user.couple_id is not None:
            current_user.couple_id = None
            await db.flush()
        if db.new or db.dirty or db.deleted:
            await db.commit()
        return {
            "user": user_data,
            "couple": None,
            "spaces": spaces_data,
            "pet": None,
            "moods": None,
            "upcoming_dates": [],
            "upcoming_places": [],
            "checkin_brief": None,
            "quests_summary": None,
            "match3_summary": None,
            "extras_summary": None,
            "tags_map": {},
            "bot_username": settings.bot_username,
        }

    couple = next((s for s in spaces_orm if s.id == current_user.couple_id), None)
    if couple is None:
        couple = spaces_orm[0]
        current_user.couple_id = couple.id
        await db.flush()
        for sp_item in spaces_data:
            sp_item["is_active"] = sp_item["id"] == couple.id

    members = members_by_couple.get(couple.id, [])
    pet = pets_by_couple.get(couple.id)
    streak_info = streak_info_by_pet.get(pet.id) if pet is not None else None

    couple_data = await serialize_couple(db, couple, current_user, members=members)
    pet_data = await serialize_pet_state(
        db,
        couple,
        current_user,
        members=members,
        pet=pet,
        streak_info=streak_info,
    )
    if db.new or db.dirty or db.deleted or db.info.pop("needs_commit", False):
        await db.commit()

    # Today's moods (scoped by member user IDs so daily mood works across all user spaces)
    today = settings.today_local()
    member_ids = [m.id for m in members]
    mood_map: dict[int, DailyMood] = {}
    if member_ids:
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

    is_friend = getattr(couple, "space_type", "couple") == "friend"
    checkin_brief = None if is_friend else await get_current_week_brief(db, couple, current_user, members=members)
    extras_summary: dict[str, int] | None = None
    if not is_friend:
        ex_row = (
            await db.execute(
                select(
                    select(func.count(LoveCoupon.id))
                    .where(
                        LoveCoupon.couple_id == couple.id,
                        LoveCoupon.created_by_user_id != current_user.id,
                        LoveCoupon.is_used.is_(False),
                        or_(LoveCoupon.expires_at.is_(None), LoveCoupon.expires_at >= today),
                    )
                    .scalar_subquery(),
                    select(func.count(TimeCapsuleLetter.id))
                    .where(
                        TimeCapsuleLetter.couple_id == couple.id,
                        TimeCapsuleLetter.sender_user_id != current_user.id,
                        TimeCapsuleLetter.is_opened.is_(False),
                        TimeCapsuleLetter.open_date <= today,
                    )
                    .scalar_subquery(),
                    select(func.count(TimeCapsuleLetter.id))
                    .where(
                        TimeCapsuleLetter.couple_id == couple.id,
                        TimeCapsuleLetter.sender_user_id != current_user.id,
                        TimeCapsuleLetter.is_opened.is_(False),
                        TimeCapsuleLetter.open_date > today,
                    )
                    .scalar_subquery(),
                    select(func.count(PiggyBank.id))
                    .where(
                        PiggyBank.couple_id == couple.id,
                        PiggyBank.is_broken.is_(False),
                    )
                    .scalar_subquery(),
                )
            )
        ).one()
        extras_summary = {
            "coupons_active": int(ex_row[0] or 0),
            "letters_ready": int(ex_row[1] or 0),
            "letters_sealed": int(ex_row[2] or 0),
            "piggy_count": int(ex_row[3] or 0),
        }

    quests_full = await evaluate_quests_state(
        db,
        couple,
        current_user,
        members=members,
        pet=pet,
        streak_info=streak_info,
    )
    match3_summary = await build_match3_summary(db, couple, current_user, members=members)
    tags_map = await get_space_tags_map(db, couple.id)

    return {
        "user": user_data,
        "couple": couple_data,
        "spaces": spaces_data,
        "pet": pet_data,
        "moods": moods_data,
        "upcoming_dates": upcoming,
        "upcoming_places": upcoming_places,
        "checkin_brief": checkin_brief,
        "quests_summary": quests_full["summary"],
        "match3_summary": match3_summary,
        "extras_summary": extras_summary,
        "tags_map": tags_map,
        "bot_username": settings.bot_username,
    }


@router.get("/me")
async def get_bootstrap(
    space_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    """Return complete initial state for the Mini App including all user spaces."""
    if space_id is not None and space_id > 0 and current_user.couple_id != space_id:
        mem_chk = await db.execute(
            select(CoupleMember.couple_id).where(
                CoupleMember.couple_id == space_id,
                CoupleMember.user_id == current_user.id,
            )
        )
        if mem_chk.scalar_one_or_none() is not None:
            current_user.couple_id = space_id
            await db.flush()

    return await build_bootstrap_response(db, current_user)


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


def _etag_matches(if_none_match: str | None, etag: str) -> bool:
    if not if_none_match:
        return False
    target = etag.strip().strip('"')
    for part in if_none_match.split(","):
        token = part.strip()
        if token == "*":
            return True
        if token.startswith("W/"):
            token = token[2:].strip()
        if token.strip('"') == target:
            return True
    return False


@router.get("/avatar/{telegram_id_raw}")
async def get_avatar(
    telegram_id_raw: str,
    if_none_match: str | None = Header(default=None, alias="If-None-Match"),
) -> Response:
    """Proxy Telegram profile photo with true image MIME, .jpg edge caching, ETag/304, and zero DB on hit."""
    cleaned = telegram_id_raw.removesuffix(".jpg")
    if not cleaned.isdigit():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Avatar not found")
    telegram_id = int(cleaned)

    now = time.time()
    cached = _avatar_cache.get(telegram_id)
    if cached and cached[0] > now:
        _, data, mime_type, etag = cached
        headers = {"Cache-Control": _AVATAR_CACHE_CONTROL, "ETag": etag}
        if _etag_matches(if_none_match, etag):
            return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
        return Response(content=data, media_type=mime_type, headers=headers)

    if not settings.bot_token:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Avatar not found")

    # Open DB briefly only on cache miss and release the connection before hitting Telegram API
    async with async_session_factory() as db:
        res = await db.execute(select(User.avatar_file_id).where(User.telegram_id == telegram_id))
        avatar_file_id = res.scalar_one_or_none()

    if not avatar_file_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Avatar not found")

    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            meta_resp = await client.get(
                f"https://api.telegram.org/bot{settings.bot_token}/getFile",
                params={"file_id": avatar_file_id},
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

            data = img_resp.content
            mime_type = _detect_image_mime(data, file_path)
            etag = f'"{hashlib.sha256(data).hexdigest()[:16]}"'

            if len(_avatar_cache) >= _AVATAR_CACHE_MAX_ENTRIES:
                # Evict expired entries first, then oldest entry
                expired_keys = [k for k, v in _avatar_cache.items() if v[0] <= now]
                for k in expired_keys:
                    _avatar_cache.pop(k, None)
                if len(_avatar_cache) >= _AVATAR_CACHE_MAX_ENTRIES:
                    oldest_key = min(_avatar_cache, key=lambda k: _avatar_cache[k][0])
                    _avatar_cache.pop(oldest_key, None)

            _avatar_cache[telegram_id] = (now + _AVATAR_CACHE_TTL_SEC, data, mime_type, etag)
            headers = {"Cache-Control": _AVATAR_CACHE_CONTROL, "ETag": etag}
            if _etag_matches(if_none_match, etag):
                return Response(status_code=status.HTTP_304_NOT_MODIFIED, headers=headers)
            return Response(content=data, media_type=mime_type, headers=headers)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=404, detail="Avatar unavailable") from exc

