"""Telegram WebApp initData HMAC-SHA256 verification and user resolution."""

from __future__ import annotations

import hashlib
import hmac
import json
import time
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import parse_qsl

import httpx
from fastapi import Depends, Header, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.database import get_db
from app.models import User


def verify_telegram_init_data(init_data: str, bot_token: str) -> dict[str, Any]:
    """Validate Telegram Mini App initData signature and return parsed user payload."""
    if not init_data or not bot_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing Telegram initData")

    pairs = parse_qsl(init_data, keep_blank_values=True)
    data_map: dict[str, str] = dict(pairs)
    received_hash = data_map.pop("hash", None)
    if not received_hash:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing initData hash")

    # Optional freshness check (allow up to 48 hours for long-lived mobile Mini App tabs)
    auth_date_str = data_map.get("auth_date")
    if auth_date_str and auth_date_str.isdigit():
        if time.time() - int(auth_date_str) > 172800:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Telegram session expired")

    check_string = "\n".join(f"{k}={v}" for k, v in sorted(data_map.items()))
    secret_key = hmac.new(b"WebAppData", bot_token.encode("utf-8"), hashlib.sha256).digest()
    computed_hash = hmac.new(secret_key, check_string.encode("utf-8"), hashlib.sha256).hexdigest()

    if not hmac.compare_digest(computed_hash, received_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Telegram signature")

    user_raw = data_map.get("user")
    if not user_raw:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing user in initData")

    try:
        user_payload = json.loads(user_raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid user JSON") from exc

    if "id" not in user_payload:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing telegram user id")

    return user_payload


async def fetch_telegram_avatar_file_id(telegram_id: int) -> str | None:
    """Fetch the user's latest Telegram profile photo file_id via Bot API."""
    if not settings.bot_token or telegram_id < 10000:
        return None
    url = f"https://api.telegram.org/bot{settings.bot_token}/getUserProfilePhotos"
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url, params={"user_id": telegram_id, "limit": 1})
            if resp.status_code != 200:
                return None
            payload = resp.json()
            photos = payload.get("result", {}).get("photos", [])
            if photos and photos[0]:
                # Pick medium size (index 1 if present, else last)
                sizes = photos[0]
                chosen = sizes[1] if len(sizes) > 1 else sizes[-1]
                return chosen.get("file_id")
    except Exception:
        return None
    return None


async def upsert_telegram_user(
    db: AsyncSession,
    telegram_id: int,
    first_name: str,
    last_name: str | None = None,
    username: str | None = None,
    refresh_avatar: bool = True,
) -> User:
    result = await db.execute(select(User).where(User.telegram_id == telegram_id))
    user = result.scalar_one_or_none()
    now = datetime.utcnow()

    dirty = False
    if user is None:
        user = User(
            telegram_id=telegram_id,
            first_name=first_name[:128] or "Пользователь",
            last_name=last_name[:128] if last_name else None,
            username=username[:128] if username else None,
        )
        db.add(user)
        await db.flush()
        dirty = True
    else:
        new_first = (first_name or user.first_name)[:128]
        new_last = last_name[:128] if last_name else None
        new_username = username[:128] if username else None
        if user.first_name != new_first:
            user.first_name = new_first
            dirty = True
        if user.last_name != new_last:
            user.last_name = new_last
            dirty = True
        if user.username != new_username:
            user.username = new_username
            dirty = True
        if dirty:
            await db.flush()

    if refresh_avatar and (
        user.avatar_checked_at is None or (now - user.avatar_checked_at) > timedelta(hours=12)
    ):
        file_id = await fetch_telegram_avatar_file_id(telegram_id)
        if file_id:
            user.avatar_file_id = file_id
        user.avatar_checked_at = now
        await db.flush()
        dirty = True

    if dirty:
        await db.commit()
        await db.refresh(user)
    return user


async def get_current_user(
    db: AsyncSession = Depends(get_db),
    x_telegram_init_data: str | None = Header(default=None, alias="X-Telegram-Init-Data"),
    x_dev_user_id: str | None = Header(default=None, alias="X-Dev-User-Id"),
    dev_user: int | None = Query(default=None),
) -> User:
    if x_telegram_init_data:
        tg_user = verify_telegram_init_data(x_telegram_init_data, settings.bot_token)
        return await upsert_telegram_user(
            db=db,
            telegram_id=int(tg_user["id"]),
            first_name=str(tg_user.get("first_name", "Пользователь")),
            last_name=tg_user.get("last_name"),
            username=tg_user.get("username"),
        )

    if settings.allow_dev_auth:
        raw_id = x_dev_user_id or (str(dev_user) if dev_user is not None else None)
        if raw_id and raw_id.isdigit():
            tg_id = int(raw_id)
            default_names = {
                1001: ("Алексей", "herceg_dev"),
                1002: ("Анна", "anna_dev"),
            }
            fname, uname = default_names.get(tg_id, (f"Партнёр {tg_id}", f"user_{tg_id}"))
            return await upsert_telegram_user(
                db=db,
                telegram_id=tg_id,
                first_name=fname,
                username=uname,
                refresh_avatar=False,
            )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Откройте приложение через Telegram-бота @Hedgieship_bot",
    )

