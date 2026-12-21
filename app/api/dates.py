"""Important dates CRUD endpoints with Russian countdowns."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import compute_date_countdown, require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import ImportantDate, User
from app.services.couple_service import get_space_members
from app.services.notifier import (
    format_space_notification,
    send_tracked_item_notification,
    sync_notification_item_removed,
)
from app.services.pet_logic import format_date_ru
from app.services.tag_service import dump_tags_json, parse_tags_json, register_space_tags

router = APIRouter(prefix="/dates", tags=["dates"])

VALID_CATEGORIES = {"anniversary", "birthday", "trip", "special"}


class CreateDateRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    event_date: date
    is_recurring: bool = True
    category: str = "special"
    note: str | None = Field(default=None, max_length=300)
    tags: list[str] | None = None


class UpdateDateRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    event_date: date | None = None
    is_recurring: bool | None = None
    category: str | None = None
    note: str | None = Field(default=None, max_length=300)
    tags: list[str] | None = None


def _serialize_date(item: ImportantDate, today: date) -> dict[str, Any]:
    cd = compute_date_countdown(item.event_date, item.is_recurring, today)
    return {
        "id": item.id,
        "title": item.title,
        "event_date": item.event_date.isoformat(),
        "is_recurring": item.is_recurring,
        "recurrence_label": "Каждый год" if item.is_recurring else "Разовое событие",
        "category": item.category,
        "note": item.note,
        "tags": parse_tags_json(item.tags_json),
        "month_short": cd["month_short"],
        "day": cd["day"],
        "year": cd["year"],
        "days_until": cd["days_until"],
        "is_past": cd["is_past"],
        "status_text": cd["status_text"],
        "status_kind": cd["status_kind"],
        "_sort": cd["sort_key"],
    }


@router.get("")
async def list_dates(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    today = settings.today_local()

    res = await db.execute(select(ImportantDate).where(ImportantDate.couple_id == couple.id))
    items = [_serialize_date(row, today) for row in res.scalars().all()]
    items.sort(key=lambda x: x["_sort"])
    cleaned = [{k: v for k, v in item.items() if k != "_sort"} for item in items]
    return {"dates": cleaned}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_date(
    body: CreateDateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    category = body.category if body.category in VALID_CATEGORIES else "special"

    cleaned_tags = await register_space_tags(db, couple.id, "dates", body.tags)
    item = ImportantDate(
        couple_id=couple.id,
        title=body.title.strip()[:160],
        event_date=body.event_date,
        is_recurring=body.is_recurring,
        category=category,
        note=body.note.strip()[:300] if body.note else None,
        tags_json=dump_tags_json(cleaned_tags),
        created_by_user_id=current_user.id,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    data = _serialize_date(item, settings.today_local())
    data.pop("_sort", None)

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        date_str = f"{format_date_ru(item.event_date)} {item.event_date.year}"
        recur_str = "ежегодно" if item.is_recurring else "разово"
        body_msg = f"📅 {current_user.display_name} добавил(а) дату: «{item.title}» ({date_str}, {recur_str})"
        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "dates",
            item.id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple.name,
            couple.space_type,
        )

    return {"date": data}


@router.patch("/{date_id}")
async def update_date(
    date_id: int,
    body: UpdateDateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(ImportantDate).where(
            ImportantDate.id == date_id,
            ImportantDate.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Дата не найдена")

    if body.title is not None and body.title.strip():
        item.title = body.title.strip()[:160]
    if body.event_date is not None:
        item.event_date = body.event_date
    if body.is_recurring is not None:
        item.is_recurring = body.is_recurring
    if body.category is not None and body.category in VALID_CATEGORIES:
        item.category = body.category
    if body.note is not None:
        item.note = body.note.strip()[:300] or None
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "dates", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)

    await db.commit()
    await db.refresh(item)
    data = _serialize_date(item, settings.today_local())
    data.pop("_sort", None)
    return {"date": data}


@router.delete("/{date_id}")
async def delete_date(
    date_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(ImportantDate).where(
            ImportantDate.id == date_id,
            ImportantDate.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Дата не найдена")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "dates", [deleted_id])
    return {"ok": True}

