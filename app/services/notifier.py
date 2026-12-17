"""Telegram notification helper with compact emoji formatting, space deep-links, Close button, and live-editing batches."""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import select

from app.config import settings
from app.database import async_session_factory
from app.models import NotificationBatch

logger = logging.getLogger("hedgieship.notifier")

BATCH_WINDOW_MINUTES = 15
MAX_BATCH_ITEMS = 35
_batch_locks: dict[tuple[int, int, str], asyncio.Lock] = {}


def _get_batch_lock(couple_id: int, actor_user_id: int, kind: str) -> asyncio.Lock:
    key = (couple_id, actor_user_id, kind)
    lock = _batch_locks.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _batch_locks[key] = lock
    return lock


def _build_webapp_url(couple_id: int | None = None) -> str | None:
    base = (settings.webapp_url or "").strip()
    if not base.startswith("https://"):
        return None
    if couple_id is not None and couple_id > 0:
        sep = "&" if "?" in base else "?"
        return f"{base}{sep}space={couple_id}"
    return base


def _webapp_reply_markup(
    couple_id: int | None = None,
    include_webapp_button: bool = True,
    include_close_button: bool = True,
) -> dict[str, Any] | None:
    row: list[dict[str, Any]] = []
    if include_webapp_button:
        target_url = _build_webapp_url(couple_id)
        if target_url:
            row.append(
                {
                    "text": "Открыть Hedgieship",
                    "web_app": {"url": target_url},
                }
            )
    if include_close_button:
        row.append(
            {
                "text": "✕ Закрыть",
                "callback_data": "notif:close",
            }
        )
    if not row:
        return None
    return {"inline_keyboard": [row]}


async def send_telegram_message(
    telegram_id: int,
    text: str,
    include_webapp_button: bool = True,
    couple_id: int | None = None,
    include_close_button: bool = True,
) -> int | None:
    """Send a compact notification message via Telegram Bot API with space deep-link and Close button."""
    if not settings.bot_token or telegram_id < 10000:
        return None

    payload: dict[str, Any] = {
        "chat_id": telegram_id,
        "text": text,
    }

    markup = _webapp_reply_markup(
        couple_id=couple_id,
        include_webapp_button=include_webapp_button,
        include_close_button=include_close_button,
    )
    if markup:
        payload["reply_markup"] = markup

    url = f"https://api.telegram.org/bot{settings.bot_token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                logger.debug("Telegram notify non-200 for %s: %s", telegram_id, resp.text)
                return None
            data = resp.json()
            return data.get("result", {}).get("message_id")
    except Exception as exc:
        logger.debug("Failed to notify %s: %s", telegram_id, exc)
        return None


async def edit_telegram_message(
    telegram_id: int,
    message_id: int,
    text: str,
    include_webapp_button: bool = True,
    couple_id: int | None = None,
    include_close_button: bool = True,
) -> bool:
    """Edit an existing Telegram notification message in-place."""
    if not settings.bot_token or telegram_id < 10000 or not message_id:
        return False

    payload: dict[str, Any] = {
        "chat_id": telegram_id,
        "message_id": message_id,
        "text": text,
    }
    markup = _webapp_reply_markup(
        couple_id=couple_id,
        include_webapp_button=include_webapp_button,
        include_close_button=include_close_button,
    )
    if markup:
        payload["reply_markup"] = markup

    url = f"https://api.telegram.org/bot{settings.bot_token}/editMessageText"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code == 200:
                return True
            # Treat "message is not modified" as success
            if "message is not modified" in resp.text.lower():
                return True
            logger.debug("Telegram edit non-200 for %s/%s: %s", telegram_id, message_id, resp.text)
            return False
    except Exception as exc:
        logger.debug("Failed to edit message %s for %s: %s", message_id, telegram_id, exc)
        return False


def space_actor_role(space_type: str | None) -> str:
    """Return Russian actor prefix matching the space type ('Ваш друг' or 'Ваш партнёр')."""
    return "Ваш друг" if (space_type or "couple").strip().lower() == "friend" else "Ваш партнёр"


def format_space_notification(
    space_name: str,
    space_type: str | None,
    body: str,
) -> str:
    """Prepend compact emoji space header so multi-space users immediately see which space sent the alert."""
    is_friend = (space_type or "couple").strip().lower() == "friend"
    icon = "🤝" if is_friend else "💕"
    clean_name = (space_name or "Hedgieship").strip()
    return f"{icon} {clean_name}\n{body}"


def _format_batch_message(
    actor_name: str,
    kind: str,
    items: list[str],
    space_name: str = "",
    space_type: str = "couple",
) -> str:
    count = len(items)
    if kind == "shopping":
        header = (
            f"🛒 {actor_name} добавил(а) в покупки:"
            if count == 1
            else f"🛒 {actor_name} добавил(а) в покупки ({count}):"
        )
    elif kind == "cravings":
        header = (
            f"✨ {actor_name} хочет прямо сейчас:"
            if count == 1
            else f"✨ {actor_name} хочет прямо сейчас ({count}):"
        )
    else:
        header = (
            f"✅ {actor_name} добавил(а) в дела:"
            if count == 1
            else f"✅ {actor_name} добавил(а) в дела ({count}):"
        )
    bullets = "\n".join(f"• {line}" for line in items)
    body = f"{header}\n{bullets}"
    return format_space_notification(space_name, space_type, body) if space_name else body


async def notify_partner_list_addition(
    couple_id: int,
    actor_user_id: int,
    actor_name: str,
    recipient_telegram_id: int,
    kind: str,
    item_line: str,
    space_name: str = "",
    space_type: str = "couple",
) -> None:
    """Send or edit a single batched Telegram message for shopping/todo additions to avoid spam."""
    if not settings.bot_token or recipient_telegram_id < 10000:
        return

    lock = _get_batch_lock(couple_id, actor_user_id, kind)
    async with lock:
        now = datetime.utcnow()
        window_cutoff = now - timedelta(minutes=BATCH_WINDOW_MINUTES)

        async with async_session_factory() as db:
            res = await db.execute(
                select(NotificationBatch).where(
                    NotificationBatch.couple_id == couple_id,
                    NotificationBatch.actor_user_id == actor_user_id,
                    NotificationBatch.kind == kind,
                )
            )
            batch = res.scalar_one_or_none()

            # Try editing existing recent message first
            if (
                batch is not None
                and batch.recipient_telegram_id == recipient_telegram_id
                and batch.updated_at >= window_cutoff
            ):
                try:
                    existing_items = json.loads(batch.items_json)
                    if not isinstance(existing_items, list):
                        existing_items = []
                except Exception:
                    existing_items = []

                if len(existing_items) < MAX_BATCH_ITEMS:
                    updated_items = [*existing_items, item_line]
                    text = _format_batch_message(actor_name, kind, updated_items, space_name, space_type)
                    edited = await edit_telegram_message(
                        telegram_id=recipient_telegram_id,
                        message_id=batch.telegram_message_id,
                        text=text,
                        couple_id=couple_id,
                    )
                    if edited:
                        batch.items_json = json.dumps(updated_items, ensure_ascii=False)
                        batch.updated_at = now
                        await db.commit()
                        return

            # Start a fresh batch message (either first time, window expired, or old message deleted)
            fresh_items = [item_line]
            text = _format_batch_message(actor_name, kind, fresh_items, space_name, space_type)
            msg_id = await send_telegram_message(recipient_telegram_id, text, couple_id=couple_id)
            if not msg_id:
                return

            if batch is None:
                batch = NotificationBatch(
                    couple_id=couple_id,
                    actor_user_id=actor_user_id,
                    recipient_telegram_id=recipient_telegram_id,
                    kind=kind,
                    telegram_message_id=msg_id,
                    items_json=json.dumps(fresh_items, ensure_ascii=False),
                    updated_at=now,
                )
                db.add(batch)
            else:
                batch.recipient_telegram_id = recipient_telegram_id
                batch.telegram_message_id = msg_id
                batch.items_json = json.dumps(fresh_items, ensure_ascii=False)
                batch.updated_at = now

            await db.commit()
