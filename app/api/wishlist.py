"""Wishlist CRUD with categories (gifts, watch, dreams), photo uploads, and secret gift booking."""

from __future__ import annotations

import asyncio
import base64
import io
import uuid
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from PIL import Image, ImageOps
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import CURRENCY_SYMBOLS, VALID_CURRENCIES, require_couple, serialize_user
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Couple, User, WishlistItem
from app.services.couple_service import get_space_members
from app.services.notifier import (
    format_space_notification,
    send_tracked_item_notification,
    sync_notification_item_removed,
)
from app.services.tag_service import dump_tags_json, parse_tags_json, register_space_tags

router = APIRouter(prefix="/wishlist", tags=["wishlist"])

MAX_IMAGE_BYTES = 15 * 1024 * 1024  # 15 MB
VALID_WISH_CATEGORIES = {"gifts", "watch", "dreams"}


class CreateWishlistRequest(BaseModel):
    category: str = Field(default="gifts")  # gifts | watch | dreams
    title: str = Field(..., min_length=1, max_length=160)
    price: Decimal | None = Field(default=None, ge=0, le=99999999)
    currency: str | None = None
    link: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    note: str | None = Field(default=None, max_length=600)
    priority: str = Field(default="normal")  # normal | high
    tags: list[str] | None = None


class UpdateWishlistRequest(BaseModel):
    category: str | None = None
    title: str | None = Field(default=None, min_length=1, max_length=160)
    price: Decimal | None = Field(default=None, ge=0, le=99999999)
    clear_price: bool = False
    currency: str | None = None
    link: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    note: str | None = Field(default=None, max_length=600)
    priority: str | None = None
    tags: list[str] | None = None
    is_gifted: bool | None = None
    is_completed: bool | None = None


class ReserveWishlistRequest(BaseModel):
    reserved: bool


class UploadImageRequest(BaseModel):
    data_url: str = Field(..., min_length=20)


def _sanitize_url(url: str | None) -> str | None:
    if not url:
        return None
    cleaned = url.strip()
    if not cleaned:
        return None
    if cleaned.startswith("/uploads/"):
        return cleaned[:512]
    if cleaned.startswith(("http://", "https://")):
        return cleaned[:512]
    return f"https://{cleaned}"[:512]


def _normalize_category(raw: str | None) -> str:
    cat = (raw or "gifts").strip().lower()
    return cat if cat in VALID_WISH_CATEGORIES else "gifts"


def _serialize_wish(
    item: WishlistItem,
    current_user: User,
    couple: Couple,
    members_map: dict[int, dict[str, Any]],
) -> dict[str, Any]:
    category = _normalize_category(getattr(item, "category", "gifts"))
    is_mine = item.owner_user_id == current_user.id
    curr = item.currency or couple.currency
    symbol = CURRENCY_SYMBOLS.get(curr, curr)
    price_num = float(item.price) if item.price is not None and category == "gifts" else None

    if price_num is not None:
        formatted_price = (
            f"{int(price_num):,}".replace(",", " ")
            if price_num.is_integer()
            else f"{price_num:,.2f}".replace(",", " ")
        )
        price_display = f"{formatted_price} {symbol}"
    else:
        price_display = None

    # STRICT PRIVACY: secret booking applies only to partner's gifts; owner NEVER sees it!
    is_reserved = False if (is_mine or category != "gifts") else bool(item.reserved_by_user_id)
    reserved_by_me = (
        False if (is_mine or category != "gifts") else (item.reserved_by_user_id == current_user.id)
    )

    return {
        "id": item.id,
        "category": category,
        "owner_user_id": item.owner_user_id,
        "author": members_map.get(item.owner_user_id),
        "is_mine": is_mine,
        "title": item.title,
        "price": price_num,
        "currency": curr,
        "currency_symbol": symbol,
        "price_display": price_display,
        "link": item.link,
        "image_url": item.image_url,
        "note": item.note,
        "tags": parse_tags_json(item.tags_json),
        "priority": item.priority,
        "is_reserved": is_reserved,
        "reserved_by_me": reserved_by_me,
        "is_gifted": item.is_gifted,
        "is_completed": item.is_gifted,
    }


@router.get("")
async def list_wishlist(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    members = await get_space_members(db, couple.id)
    members_map = {u.id: serialize_user(u) for u in members}

    res = await db.execute(
        select(WishlistItem)
        .where(WishlistItem.couple_id == couple.id)
        .order_by(
            WishlistItem.is_gifted.asc(),
            WishlistItem.priority.asc(),  # 'high' sorts before 'normal'
            WishlistItem.created_at.desc(),
        )
    )
    items = [_serialize_wish(row, current_user, couple, members_map) for row in res.scalars().all()]

    gifts = [i for i in items if i["category"] == "gifts"]
    watch = [i for i in items if i["category"] == "watch"]
    dreams = [i for i in items if i["category"] == "dreams"]

    mine = [i for i in gifts if i["is_mine"]]
    partner_items = [i for i in gifts if not i["is_mine"]]

    return {
        "mine": mine,
        "partner": partner_items,
        "watch": watch,
        "dreams": dreams,
        "counts": {
            "gifts": sum(1 for i in gifts if not i["is_completed"]),
            "watch": sum(1 for i in watch if not i["is_completed"]),
            "dreams": sum(1 for i in dreams if not i["is_completed"]),
        },
    }


def _process_and_save_wish_webp(raw_data_url: str) -> str:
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
            filename = f"wish_{uuid.uuid4().hex[:16]}.webp"
            dest = settings.uploads_dir / filename
            rgb.save(dest, format="WEBP", quality=82, method=4)
    except Exception as exc:
        raise ValueError("Не удалось обработать изображение") from exc

    return filename


@router.post("/upload-image")
async def upload_wishlist_image(
    body: UploadImageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await require_couple(db, current_user)
    try:
        filename = await asyncio.to_thread(_process_and_save_wish_webp, body.data_url)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {"image_url": f"/uploads/{filename}"}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_wishlist_item(
    body: CreateWishlistRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    category = _normalize_category(body.category)
    curr = body.currency.upper().strip() if body.currency else couple.currency
    if curr not in VALID_CURRENCIES:
        curr = couple.currency

    cleaned_tags = await register_space_tags(db, couple.id, "wishlist", body.tags)
    item = WishlistItem(
        couple_id=couple.id,
        owner_user_id=current_user.id,
        category=category,
        title=body.title.strip()[:160],
        price=body.price if category == "gifts" else None,
        currency=curr if category == "gifts" else None,
        link=_sanitize_url(body.link),
        image_url=_sanitize_url(body.image_url),
        note=body.note.strip()[:600] if body.note else None,
        tags_json=dump_tags_json(cleaned_tags),
        priority="high" if body.priority == "high" else "normal",
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    members = await get_space_members(db, couple.id)
    members_map = {u.id: serialize_user(u) for u in members}
    serialized = _serialize_wish(item, current_user, couple, members_map)

    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        if category == "gifts":
            price_part = f" ({serialized['price_display']})" if serialized["price_display"] else ""
            prio_part = " ⭐" if item.priority == "high" else ""
            body_msg = f"🎁 {current_user.display_name} добавил(а) подарок: «{item.title}»{price_part}{prio_part}"
        elif category == "watch":
            body_msg = f"🎬 {current_user.display_name} добавил(а) «Посмотреть»: «{item.title}»"
        else:
            prio_part = " ⭐" if item.priority == "high" else ""
            body_msg = f"🌟 {current_user.display_name} добавил(а) мечту: «{item.title}»{prio_part}"
        background_tasks.add_task(
            send_tracked_item_notification,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "wishlist",
            item.id,
            format_space_notification(couple.name, couple.space_type, body_msg),
            couple.name,
            couple.space_type,
        )

    return {"item": serialized}


@router.patch("/{item_id}")
async def update_wishlist_item(
    item_id: int,
    body: UpdateWishlistRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(WishlistItem).where(
            WishlistItem.id == item_id,
            WishlistItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Запись не найдена")

    members = await get_space_members(db, couple.id)
    members_map = {u.id: serialize_user(u) for u in members}

    category = _normalize_category(item.category)
    completed_val = body.is_completed if body.is_completed is not None else body.is_gifted
    was_completed = bool(item.is_gifted)

    # For gifts & dreams: partner can toggle completion (gifted/fulfilled), owner edits details.
    # For shared watch list: either partner can edit or mark watched.
    if item.owner_user_id != current_user.id and category != "watch":
        if completed_val is not None:
            item.is_gifted = completed_val
            await db.commit()
            await db.refresh(item)
            if item.is_gifted and not was_completed:
                background_tasks.add_task(sync_notification_item_removed, couple.id, "wishlist", [item.id])
            return {"item": _serialize_wish(item, current_user, couple, members_map)}
        raise HTTPException(status_code=403, detail="Редактировать можно только свои записи")

    if body.category is not None:
        item.category = _normalize_category(body.category)
        if item.category != "gifts":
            item.price = None
            item.currency = None
            item.reserved_by_user_id = None
    if body.title is not None and body.title.strip():
        item.title = body.title.strip()[:160]
    if item.category == "gifts":
        if body.clear_price:
            item.price = None
        elif body.price is not None:
            item.price = body.price
        if body.currency is not None and body.currency.upper() in VALID_CURRENCIES:
            item.currency = body.currency.upper()
    if body.link is not None:
        item.link = _sanitize_url(body.link)
    if body.image_url is not None:
        item.image_url = _sanitize_url(body.image_url)
    if body.note is not None:
        item.note = body.note.strip()[:600] or None
    if body.priority in {"normal", "high"}:
        item.priority = body.priority
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "wishlist", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)
    if completed_val is not None:
        item.is_gifted = completed_val

    await db.commit()
    await db.refresh(item)
    if item.is_gifted and not was_completed:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "wishlist", [item.id])
    return {"item": _serialize_wish(item, current_user, couple, members_map)}


@router.post("/{item_id}/reserve")
async def reserve_wishlist_item(
    item_id: int,
    body: ReserveWishlistRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(WishlistItem).where(
            WishlistItem.id == item_id,
            WishlistItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Желание не найдено")
    if _normalize_category(item.category) != "gifts":
        raise HTTPException(status_code=400, detail="Секретная бронь доступна только в категории «Подарки»")
    if item.owner_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Нельзя бронировать собственное желание")

    item.reserved_by_user_id = current_user.id if body.reserved else None
    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    members_map = {u.id: serialize_user(u) for u in members}
    return {"item": _serialize_wish(item, current_user, couple, members_map)}


@router.delete("/{item_id}")
async def delete_wishlist_item(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(WishlistItem).where(
            WishlistItem.id == item_id,
            WishlistItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Запись не найдена")
    category = _normalize_category(item.category)
    if item.owner_user_id != current_user.id and category != "watch":
        raise HTTPException(status_code=403, detail="Удалить можно только свою запись")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "wishlist", [deleted_id])
    return {"ok": True}
