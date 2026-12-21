"""Places API: Dates & Meetings, Cities & Trips, Random Picker, Surprise Dates, Photo Upload & Notifications."""

from __future__ import annotations

import asyncio
import base64
import io
import random
import re
import uuid
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from PIL import Image, ImageOps
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import CURRENCY_SYMBOLS, MONTHS_SHORT_RU, VALID_CURRENCIES, require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Couple, PlaceItem, User
from app.services.couple_service import get_space_members
from app.services.notifier import (
    format_space_notification,
    send_telegram_message,
    send_tracked_item_notification,
    space_actor_role,
    sync_notification_item_removed,
)
from app.services.place_reminders import (
    format_place_date_ru,
    is_surprise_hidden_for,
    parse_place_event_datetime,
)
from app.services.quests_logic import evaluate_quests_state, record_place_visited_event
from app.services.tag_service import dump_tags_json, parse_tags_json, register_space_tags

router = APIRouter(prefix="/places", tags=["places"])

MAX_IMAGE_BYTES = 15 * 1024 * 1024
VALID_SECTIONS = {"date", "trip"}
VALID_DATE_KINDS = {"planned", "spontaneous"}
VALID_TRIP_KINDS = {"city", "trip"}
VALID_BUDGET_TIERS = {"cheap", "medium", "expensive"}
BUDGET_TIER_LABELS = {
    "cheap": "Дёшево",
    "medium": "Средне",
    "expensive": "Дорого",
}
TIME_RE = re.compile(r"^([01]\d|2[0-3]):([0-5]\d)$")


class UploadPlaceImageRequest(BaseModel):
    data_url: str = Field(..., min_length=20)


class CreatePlaceRequest(BaseModel):
    section: str = Field(default="date")  # date | trip
    place_kind: str | None = Field(default=None)  # date: planned|spontaneous ; trip: city|trip
    title: str = Field(..., min_length=1, max_length=180)
    location: str | None = Field(default=None, max_length=220)
    event_date: date | None = None
    event_time: str | None = Field(default=None, max_length=5)
    end_date: date | None = None
    description: str | None = Field(default=None, max_length=1500)
    budget_tier: str | None = Field(default=None)  # cheap | medium | expensive
    budget_amount: Decimal | None = Field(default=None, ge=0, le=99999999)
    budget_currency: str | None = Field(default=None, max_length=8)
    tags: list[str] | None = None
    url: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    is_surprise: bool = False
    remind_day_before: bool = True
    remind_2h_before: bool = True


class UpdatePlaceRequest(BaseModel):
    section: str | None = None
    place_kind: str | None = None
    title: str | None = Field(default=None, min_length=1, max_length=180)
    location: str | None = Field(default=None, max_length=220)
    event_date: date | None = None
    clear_event_date: bool = False
    event_time: str | None = Field(default=None, max_length=5)
    clear_event_time: bool = False
    end_date: date | None = None
    clear_end_date: bool = False
    description: str | None = Field(default=None, max_length=1500)
    budget_tier: str | None = None
    clear_budget_tier: bool = False
    budget_amount: Decimal | None = Field(default=None, ge=0, le=99999999)
    clear_budget_amount: bool = False
    budget_currency: str | None = None
    tags: list[str] | None = None
    url: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    is_surprise: bool | None = None
    surprise_revealed: bool | None = None
    is_visited: bool | None = None
    remind_day_before: bool | None = None
    remind_2h_before: bool | None = None


class RandomPlaceRequest(BaseModel):
    section: str = Field(default="date")  # date | trip | all
    exclude_id: int | None = None


def _normalize_section(raw: str | None) -> str:
    val = (raw or "date").strip().lower()
    return val if val in VALID_SECTIONS else "date"


def _normalize_kind(section: str, raw: str | None, has_date: bool) -> str:
    val = (raw or "").strip().lower()
    if section == "trip":
        return val if val in VALID_TRIP_KINDS else "trip"
    if val in VALID_DATE_KINDS:
        return val
    return "planned" if has_date else "spontaneous"


def _clean_time(raw: str | None) -> str | None:
    if not raw:
        return None
    val = raw.strip()
    if not val:
        return None
    if not TIME_RE.match(val):
        raise HTTPException(status_code=400, detail="Время должно быть в формате ЧЧ:ММ")
    return val


def _clean_url(raw: str | None) -> str | None:
    if not raw:
        return None
    val = raw.strip()
    if not val:
        return None
    if not val.startswith(("http://", "https://", "/uploads/")):
        val = "https://" + val
    return val[:512]


def _compute_place_countdown(
    event_date: date | None,
    end_date: date | None,
    today: date,
) -> dict[str, Any]:
    if event_date is None:
        return {"countdown_text": None, "countdown_kind": "none", "sort_days": 99999}

    delta = (event_date - today).days
    if end_date and event_date <= today <= end_date:
        return {"countdown_text": "сейчас", "countdown_kind": "today", "sort_days": 0}
    if delta == 0:
        return {"countdown_text": "сегодня", "countdown_kind": "today", "sort_days": 0}
    if delta == 1:
        return {"countdown_text": "завтра", "countdown_kind": "soon", "sort_days": 1}
    if 2 <= delta <= 7:
        return {"countdown_text": f"через {delta} дн.", "countdown_kind": "soon", "sort_days": delta}
    if delta > 7:
        return {"countdown_text": f"через {delta} дн.", "countdown_kind": "upcoming", "sort_days": delta}
    return {"countdown_text": "прошло", "countdown_kind": "past", "sort_days": 50000 - delta}


def serialize_place(
    item: PlaceItem,
    couple: Couple,
    current_user: User,
    users_by_id: dict[int, User],
    now_local: datetime | None = None,
) -> dict[str, Any]:
    now = now_local or settings.now_local()
    today = now.date()
    is_creator = item.created_by_user_id == current_user.id
    creator = users_by_id.get(item.created_by_user_id)
    is_friend = getattr(couple, "space_type", "couple") == "friend"

    hidden = is_surprise_hidden_for(item, current_user.id, now)
    cd = _compute_place_countdown(item.event_date, item.end_date, today)

    date_label: str | None = None
    if item.event_date is not None:
        start_lbl = format_place_date_ru(item.event_date)
        if item.section == "trip" and item.end_date and item.end_date > item.event_date:
            end_lbl = format_place_date_ru(item.end_date)
            date_label = f"{start_lbl} — {end_lbl}"
        else:
            date_label = start_lbl

    default_placeholder = (
        "/static/assets/places/trip_placeholder.webp"
        if item.section == "trip"
        else "/static/assets/places/date_placeholder.webp"
    )

    if hidden:
        masked_title = "Встреча-сюрприз" if is_friend else "Свидание-сюрприз"
        return {
            "id": item.id,
            "section": item.section,
            "place_kind": item.place_kind,
            "title": masked_title,
            "location": "Секретное место",
            "event_date": item.event_date.isoformat() if item.event_date else None,
            "event_time": item.event_time,
            "end_date": item.end_date.isoformat() if item.end_date else None,
            "date_label": date_label,
            "month_short": MONTHS_SHORT_RU.get(item.event_date.month, "") if item.event_date else None,
            "day": item.event_date.day if item.event_date else None,
            "countdown_text": cd["countdown_text"],
            "countdown_kind": cd["countdown_kind"],
            "description": "Подробности, фото и место откроются автоматически к началу или когда автор раскроет сюрприз.",
            "budget_tier": None,
            "budget_tier_label": None,
            "budget_amount": None,
            "budget_currency": None,
            "budget_display": None,
            "tags": [],
            "url": None,
            "image_url": None,
            "placeholder_url": default_placeholder,
            "is_surprise": True,
            "surprise_revealed": False,
            "is_masked_surprise": True,
            "can_reveal_surprise": False,
            "is_visited": item.is_visited,
            "remind_day_before": item.remind_day_before,
            "remind_2h_before": item.remind_2h_before,
            "is_creator": False,
            "created_by_name": creator.display_name if creator else "",
            "created_by_initials": (creator.first_name[:1] or "?").upper() if creator else "?",
            "created_by_avatar_url": (
                f"/api/avatar/{creator.telegram_id}.jpg" if (creator and creator.avatar_file_id) else None
            ),
            "_sort_days": cd["sort_days"],
        }

    still_secret_for_partner = bool(
        item.is_surprise
        and not item.surprise_revealed
        and not item.is_visited
        and (
            item.event_date is None
            or (
                parse_place_event_datetime(item.event_date, item.event_time) is not None
                and now < parse_place_event_datetime(item.event_date, item.event_time)  # type: ignore[operator]
            )
            if item.event_time
            else (item.event_date is None or now.date() < item.event_date)
        )
    )

    tier = item.budget_tier if item.budget_tier in VALID_BUDGET_TIERS else None
    curr = item.budget_currency if item.budget_currency in VALID_CURRENCIES else couple.currency
    sym = CURRENCY_SYMBOLS.get(curr, curr)
    amount_num = float(item.budget_amount) if item.budget_amount is not None else None
    if amount_num is not None:
        fmt_amt = (
            f"{int(amount_num):,}".replace(",", " ")
            if amount_num.is_integer()
            else f"{amount_num:,.2f}".replace(",", " ")
        )
        budget_display = f"{fmt_amt} {sym}"
    else:
        budget_display = None

    return {
        "id": item.id,
        "section": item.section,
        "place_kind": item.place_kind,
        "title": item.title,
        "location": item.location,
        "event_date": item.event_date.isoformat() if item.event_date else None,
        "event_time": item.event_time,
        "end_date": item.end_date.isoformat() if item.end_date else None,
        "date_label": date_label,
        "month_short": MONTHS_SHORT_RU.get(item.event_date.month, "") if item.event_date else None,
        "day": item.event_date.day if item.event_date else None,
        "countdown_text": cd["countdown_text"],
        "countdown_kind": cd["countdown_kind"],
        "description": item.description,
        "budget_tier": tier,
        "budget_tier_label": BUDGET_TIER_LABELS.get(tier) if tier else None,
        "budget_amount": amount_num,
        "budget_currency": curr,
        "budget_display": budget_display,
        "tags": parse_tags_json(item.tags_json),
        "url": item.url,
        "image_url": item.image_url,
        "placeholder_url": default_placeholder,
        "is_surprise": item.is_surprise,
        "surprise_revealed": item.surprise_revealed or (item.is_surprise and not still_secret_for_partner),
        "is_masked_surprise": False,
        "can_reveal_surprise": bool(is_creator and still_secret_for_partner),
        "is_visited": item.is_visited,
        "remind_day_before": item.remind_day_before,
        "remind_2h_before": item.remind_2h_before,
        "is_creator": is_creator,
        "created_by_name": creator.display_name if creator else "",
        "created_by_initials": (creator.first_name[:1] or "?").upper() if creator else "?",
        "created_by_avatar_url": (
            f"/api/avatar/{creator.telegram_id}.jpg" if (creator and creator.avatar_file_id) else None
        ),
        "_sort_days": cd["sort_days"],
    }


def _strip_sort(d: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in d.items() if k != "_sort_days"}


@router.get("")
async def list_places(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    members = await get_space_members(db, couple.id)
    users_by_id = {u.id: u for u in members}

    res = await db.execute(
        select(PlaceItem)
        .where(PlaceItem.couple_id == couple.id)
        .order_by(PlaceItem.is_visited.asc(), PlaceItem.id.desc())
    )
    items = list(res.scalars().all())
    now_local = settings.now_local()

    serialized = [serialize_place(i, couple, current_user, users_by_id, now_local) for i in items]
    # Sort: unvisited first, then nearest upcoming date first, then newest
    serialized.sort(key=lambda x: (1 if x["is_visited"] else 0, x["_sort_days"], -x["id"]))

    dates = [_strip_sort(x) for x in serialized if x["section"] == "date"]
    trips = [_strip_sort(x) for x in serialized if x["section"] == "trip"]

    return {
        "dates": dates,
        "trips": trips,
        "counts": {
            "dates_planned": sum(1 for x in dates if not x["is_visited"]),
            "dates_visited": sum(1 for x in dates if x["is_visited"]),
            "trips_planned": sum(1 for x in trips if not x["is_visited"]),
            "trips_visited": sum(1 for x in trips if x["is_visited"]),
            "total_planned": sum(1 for x in serialized if not x["is_visited"]),
        },
    }


def _process_and_save_place_webp(raw_data_url: str) -> str:
    raw = raw_data_url.strip()
    if "," in raw:
        raw = raw.split(",", 1)[1]
    try:
        binary = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise ValueError("Некорректный формат изображения") from exc

    if len(binary) > MAX_IMAGE_BYTES:
        raise ValueError("Изображение слишком большое (максимум 15 МБ)")

    try:
        with Image.open(io.BytesIO(binary)) as img:
            oriented = ImageOps.exif_transpose(img)
            rgb = oriented.convert("RGB")
            rgb.thumbnail((880, 880), Image.Resampling.LANCZOS)
            filename = f"place_{uuid.uuid4().hex[:16]}.webp"
            dest = settings.uploads_dir / filename
            rgb.save(dest, format="WEBP", quality=82, method=4)
    except Exception as exc:
        raise ValueError("Не удалось обработать изображение") from exc

    return filename


@router.post("/upload-image")
async def upload_place_image(
    body: UploadPlaceImageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await require_couple(db, current_user)
    try:
        filename = await asyncio.to_thread(_process_and_save_place_webp, body.data_url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"image_url": f"/uploads/{filename}"}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_place(
    body: CreatePlaceRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    section = _normalize_section(body.section)
    ev_time = _clean_time(body.event_time)
    ev_date = body.event_date
    end_date = body.end_date if (section == "trip" and body.end_date and (not ev_date or body.end_date >= ev_date)) else None
    kind = _normalize_kind(section, body.place_kind, has_date=ev_date is not None)
    is_surprise = bool(body.is_surprise and section == "date")
    b_tier = (body.budget_tier or "").strip().lower()
    if b_tier not in VALID_BUDGET_TIERS:
        b_tier = None
    b_curr = (body.budget_currency or couple.currency).strip().upper()
    if b_curr not in VALID_CURRENCIES:
        b_curr = couple.currency
    cleaned_tags = await register_space_tags(db, couple.id, "places", body.tags)

    item = PlaceItem(
        couple_id=couple.id,
        created_by_user_id=current_user.id,
        section=section,
        place_kind=kind,
        title=body.title.strip()[:180],
        location=(body.location.strip()[:220] if body.location and body.location.strip() else None),
        event_date=ev_date,
        event_time=ev_time if section == "date" else None,
        end_date=end_date,
        description=(body.description.strip()[:1500] if body.description and body.description.strip() else None),
        budget_tier=b_tier if section == "trip" else None,
        budget_amount=body.budget_amount if section == "trip" else None,
        budget_currency=b_curr if (section == "trip" and body.budget_amount is not None) else None,
        tags_json=dump_tags_json(cleaned_tags),
        url=_clean_url(body.url),
        image_url=_clean_url(body.image_url),
        is_surprise=is_surprise,
        surprise_revealed=False,
        is_visited=False,
        remind_day_before=bool(body.remind_day_before),
        remind_2h_before=bool(body.remind_2h_before),
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    users_by_id = {u.id: u for u in members}
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None:
        is_friend = getattr(couple, "space_type", "couple") == "friend"
        role = space_actor_role(couple.space_type)
        date_str = format_place_date_ru(item.event_date)
        time_str = f" в {item.event_time}" if item.event_time else ""

        if item.is_surprise:
            noun = "встречу-сюрприз" if is_friend else "свидание-сюрприз"
            when = f" ({date_str}{time_str})" if date_str else ""
            body_msg = f"🎁 {current_user.display_name} подготовил(а) {noun}{when}. Подробности в секрете до начала!"
        elif item.section == "trip":
            section_lbl = "город" if item.place_kind == "city" else "путешествие"
            when = f"\n📅 {date_str}" + (f" — {format_place_date_ru(item.end_date)}" if item.end_date else "") if date_str else ""
            loc = f"\n📍 {item.location}" if item.location else ""
            ser_preview = serialize_place(item, couple, current_user, users_by_id)
            budget_bits = [b for b in (ser_preview["budget_tier_label"], ser_preview["budget_display"]) if b]
            bud = f"\n💰 {' · '.join(budget_bits)}" if budget_bits else ""
            body_msg = f"✈️ {current_user.display_name} добавил(а) {section_lbl}: «{item.title}»{loc}{when}{bud}"
        else:
            when = f"\n📅 {date_str}{time_str}" if date_str else ""
            loc = f"\n📍 {item.location}" if item.location else ""
            icon = "📍" if is_friend else "💐"
            noun = "встречу" if is_friend else "свидание"
            if item.place_kind == "spontaneous" and not date_str:
                noun = "идею места"
                icon = "💡"
            body_msg = f"{icon} {current_user.display_name} добавил(а) {noun}: «{item.title}»{loc}{when}"

        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "places",
            item.id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple.name,
            couple.space_type,
        )

    return {"item": _strip_sort(serialize_place(item, couple, current_user, users_by_id))}


@router.patch("/{item_id}")
async def update_place(
    item_id: int,
    body: UpdatePlaceRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(PlaceItem).where(PlaceItem.id == item_id, PlaceItem.couple_id == couple.id)
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Место не найдено")

    # Prevent non-creator from overwriting hidden surprise fields
    if is_surprise_hidden_for(item, current_user.id):
        raise HTTPException(status_code=403, detail="Скрытый сюрприз может редактировать только автор")

    was_revealed = item.surprise_revealed
    schedule_changed = False

    if body.section is not None:
        item.section = _normalize_section(body.section)
    if body.title is not None:
        cleaned = body.title.strip()
        if cleaned:
            item.title = cleaned[:180]
    if body.location is not None:
        item.location = body.location.strip()[:220] or None

    if body.clear_event_date:
        if item.event_date is not None:
            schedule_changed = True
        item.event_date = None
    elif body.event_date is not None:
        if item.event_date != body.event_date:
            schedule_changed = True
        item.event_date = body.event_date

    if body.clear_event_time:
        if item.event_time is not None:
            schedule_changed = True
        item.event_time = None
    elif body.event_time is not None:
        new_t = _clean_time(body.event_time)
        if item.event_time != new_t:
            schedule_changed = True
        item.event_time = new_t

    if body.clear_end_date:
        item.end_date = None
    elif body.end_date is not None:
        item.end_date = body.end_date if (not item.event_date or body.end_date >= item.event_date) else None
    elif item.event_date and item.end_date and item.end_date < item.event_date:
        item.end_date = None

    if body.place_kind is not None:
        item.place_kind = _normalize_kind(item.section, body.place_kind, has_date=item.event_date is not None)
    if body.description is not None:
        item.description = body.description.strip()[:1500] or None
    if body.clear_budget_tier:
        item.budget_tier = None
    elif body.budget_tier is not None:
        bt = body.budget_tier.strip().lower()
        item.budget_tier = bt if bt in VALID_BUDGET_TIERS else None
    if body.clear_budget_amount:
        item.budget_amount = None
    elif body.budget_amount is not None:
        item.budget_amount = body.budget_amount
    if body.budget_currency is not None:
        bc = body.budget_currency.strip().upper()
        if bc in VALID_CURRENCIES:
            item.budget_currency = bc
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "places", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)
    if body.url is not None:
        item.url = _clean_url(body.url)
    if body.image_url is not None:
        item.image_url = _clean_url(body.image_url)

    if body.is_surprise is not None and item.created_by_user_id == current_user.id:
        item.is_surprise = bool(body.is_surprise and item.section == "date")
    if body.surprise_revealed is not None and item.created_by_user_id == current_user.id:
        item.surprise_revealed = bool(body.surprise_revealed)

    was_visited = bool(item.is_visited)
    if body.is_visited is not None:
        item.is_visited = body.is_visited
        item.visited_at = datetime.utcnow() if body.is_visited else None
        if body.is_visited and not was_visited:
            await record_place_visited_event(db, couple.id, current_user.id, item.id)

    if body.remind_day_before is not None:
        item.remind_day_before = body.remind_day_before
    if body.remind_2h_before is not None:
        item.remind_2h_before = body.remind_2h_before

    if schedule_changed:
        item.reminded_day_before = False
        item.reminded_2h_before = False

    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    users_by_id = {u.id: u for u in members}
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None and item.is_surprise and item.surprise_revealed and not was_revealed:
        loc_part = f"\n📍 {item.location}" if item.location else ""
        body_msg = f"🎉 {current_user.display_name} раскрыл(а) сюрприз: «{item.title}»!{loc_part}"
        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "places",
            item.id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple.name,
            couple.space_type,
        )

    quests_summary = None
    if body.is_visited and not was_visited:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "places", [item.id])
        quests_summary = (await evaluate_quests_state(db, couple, current_user, members=members))["summary"]

    return {
        "item": _strip_sort(serialize_place(item, couple, current_user, users_by_id)),
        "quests_summary": quests_summary,
    }


@router.post("/{item_id}/reveal")
async def reveal_surprise_place(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(PlaceItem).where(PlaceItem.id == item_id, PlaceItem.couple_id == couple.id)
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Место не найдено")
    if item.created_by_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Раскрыть сюрприз досрочно может только его автор")

    was_revealed = item.surprise_revealed
    item.surprise_revealed = True
    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    users_by_id = {u.id: u for u in members}
    partner = next((m for m in members if m.id != current_user.id), None)

    if partner is not None and not was_revealed:
        loc_part = f"\n📍 {item.location}" if item.location else ""
        body_msg = f"🎉 {current_user.display_name} раскрыл(а) сюрприз: «{item.title}»!{loc_part}"
        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "places",
            item.id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple.name,
            couple.space_type,
        )

    return {"item": _strip_sort(serialize_place(item, couple, current_user, users_by_id))}


@router.delete("/{item_id}")
async def delete_place(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(PlaceItem).where(PlaceItem.id == item_id, PlaceItem.couple_id == couple.id)
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Место не найдено")
    if is_surprise_hidden_for(item, current_user.id):
        raise HTTPException(status_code=403, detail="Нельзя удалить скрытый сюрприз до его открытия")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "places", [deleted_id])
    return {"ok": True}


@router.post("/random")
async def pick_random_place(
    body: RandomPlaceRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    members = await get_space_members(db, couple.id)
    users_by_id = {u.id: u for u in members}

    q = select(PlaceItem).where(
        PlaceItem.couple_id == couple.id,
        PlaceItem.is_visited.is_(False),
    )
    if body.section in VALID_SECTIONS:
        q = q.where(PlaceItem.section == body.section)

    res = await db.execute(q)
    now_local = settings.now_local()
    candidates = [
        item for item in res.scalars().all() if not is_surprise_hidden_for(item, current_user.id, now_local)
    ]

    if not candidates:
        return {"item": None, "total_candidates": 0}

    pool = [c for c in candidates if c.id != body.exclude_id] if len(candidates) > 1 and body.exclude_id else candidates
    picked = random.choice(pool)
    return {
        "item": _strip_sort(serialize_place(picked, couple, current_user, users_by_id, now_local)),
        "total_candidates": len(candidates),
    }

