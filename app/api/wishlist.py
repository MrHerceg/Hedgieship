"""Wishlist CRUD, base64 image upload with Pillow optimization, and secret gift booking."""

from __future__ import annotations

import base64
import io
import uuid
from decimal import Decimal
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from PIL import Image
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import CURRENCY_SYMBOLS, VALID_CURRENCIES, require_couple
from app.auth import get_current_user
from app.config import settings
from app.database import get_db
from app.models import Couple, User, WishlistItem

router = APIRouter(prefix="/wishlist", tags=["wishlist"])

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


class CreateWishlistRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    price: Decimal | None = Field(default=None, ge=0, le=99999999)
    currency: str | None = None
    link: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    note: str | None = Field(default=None, max_length=300)
    priority: str = Field(default="normal")  # normal | high


class UpdateWishlistRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    price: Decimal | None = Field(default=None, ge=0, le=99999999)
    clear_price: bool = False
    currency: str | None = None
    link: str | None = Field(default=None, max_length=512)
    image_url: str | None = Field(default=None, max_length=512)
    note: str | None = Field(default=None, max_length=300)
    priority: str | None = None
    is_gifted: bool | None = None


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


def _serialize_wish(item: WishlistItem, current_user: User, couple: Couple) -> dict[str, Any]:
    is_mine = item.owner_user_id == current_user.id
    curr = item.currency or couple.currency
    symbol = CURRENCY_SYMBOLS.get(curr, curr)
    price_num = float(item.price) if item.price is not None else None

    if price_num is not None:
        formatted_price = (
            f"{int(price_num):,}".replace(",", " ")
            if price_num.is_integer()
            else f"{price_num:,.2f}".replace(",", " ")
        )
        price_display = f"{formatted_price} {symbol}"
    else:
        price_display = None

    # STRICT PRIVACY: owner NEVER sees if their partner reserved their gift!
    is_reserved = False if is_mine else bool(item.reserved_by_user_id)
    reserved_by_me = False if is_mine else (item.reserved_by_user_id == current_user.id)

    return {
        "id": item.id,
        "owner_user_id": item.owner_user_id,
        "is_mine": is_mine,
        "title": item.title,
        "price": price_num,
        "currency": curr,
        "currency_symbol": symbol,
        "price_display": price_display,
        "link": item.link,
        "image_url": item.image_url,
        "note": item.note,
        "priority": item.priority,
        "is_reserved": is_reserved,
        "reserved_by_me": reserved_by_me,
        "is_gifted": item.is_gifted,
    }


@router.get("")
async def list_wishlist(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(WishlistItem)
        .where(WishlistItem.couple_id == couple.id)
        .order_by(
            WishlistItem.is_gifted.asc(),
            WishlistItem.priority.asc(),  # 'high' sorts before 'normal'
            WishlistItem.created_at.desc(),
        )
    )
    items = [_serialize_wish(row, current_user, couple) for row in res.scalars().all()]
    mine = [i for i in items if i["is_mine"]]
    partner_items = [i for i in items if not i["is_mine"]]
    return {"mine": mine, "partner": partner_items}


@router.post("/upload-image")
async def upload_wishlist_image(
    body: UploadImageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    await require_couple(db, current_user)
    raw = body.data_url.strip()
    if "," in raw:
        raw = raw.split(",", 1)[1]
    try:
        binary = base64.b64decode(raw, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Некорректный формат изображения") from exc

    if len(binary) > MAX_IMAGE_BYTES:
        raise HTTPException(status_code=400, detail="Изображение слишком большое (максимум 5 МБ)")

    try:
        with Image.open(io.BytesIO(binary)) as img:
            rgb = img.convert("RGB")
            rgb.thumbnail((960, 960), Image.Resampling.LANCZOS)
            filename = f"wish_{uuid.uuid4().hex[:16]}.jpg"
            dest = settings.uploads_dir / filename
            rgb.save(dest, format="JPEG", quality=86, optimize=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Не удалось обработать изображение") from exc

    return {"image_url": f"/uploads/{filename}"}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_wishlist_item(
    body: CreateWishlistRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    curr = body.currency.upper().strip() if body.currency else couple.currency
    if curr not in VALID_CURRENCIES:
        curr = couple.currency

    item = WishlistItem(
        couple_id=couple.id,
        owner_user_id=current_user.id,
        title=body.title.strip()[:160],
        price=body.price,
        currency=curr,
        link=_sanitize_url(body.link),
        image_url=_sanitize_url(body.image_url),
        note=body.note.strip()[:300] if body.note else None,
        priority="high" if body.priority == "high" else "normal",
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return {"item": _serialize_wish(item, current_user, couple)}


@router.patch("/{item_id}")
async def update_wishlist_item(
    item_id: int,
    body: UpdateWishlistRequest,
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

    # Partner can only toggle is_gifted; owner can edit all fields
    if item.owner_user_id != current_user.id:
        if body.is_gifted is not None:
            item.is_gifted = body.is_gifted
            await db.commit()
            await db.refresh(item)
            return {"item": _serialize_wish(item, current_user, couple)}
        raise HTTPException(status_code=403, detail="Редактировать можно только свои желания")

    if body.title is not None and body.title.strip():
        item.title = body.title.strip()[:160]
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
        item.note = body.note.strip()[:300] or None
    if body.priority in {"normal", "high"}:
        item.priority = body.priority
    if body.is_gifted is not None:
        item.is_gifted = body.is_gifted

    await db.commit()
    await db.refresh(item)
    return {"item": _serialize_wish(item, current_user, couple)}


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
    if item.owner_user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Нельзя бронировать собственное желание")

    item.reserved_by_user_id = current_user.id if body.reserved else None
    await db.commit()
    await db.refresh(item)
    return {"item": _serialize_wish(item, current_user, couple)}


@router.delete("/{item_id}")
async def delete_wishlist_item(
    item_id: int,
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
    if item.owner_user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Удалить можно только своё желание")

    await db.delete(item)
    await db.commit()
    return {"ok": True}
