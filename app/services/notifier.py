"""Telegram notification helper with compact emoji formatting, space deep-links, Close button, live-editing & auto-deleting tracked messages."""

from __future__ import annotations

import asyncio
import json
import logging
from datetime import datetime, timedelta
from typing import Any, Iterable

import httpx
from sqlalchemy import delete, select

from app.config import settings
from app.database import async_session_factory
from app.models import TrackedNotification

logger = logging.getLogger("hedgieship.notifier")

BATCH_WINDOW_MINUTES = 15
TRACKED_TTL_HOURS = 48
MAX_BATCH_ITEMS = 35
LIST_BATCH_KINDS = {"shopping", "todos", "cravings"}

_kind_locks: dict[tuple[int, str], asyncio.Lock] = {}


def _get_kind_lock(couple_id: int, kind: str) -> asyncio.Lock:
    key = (couple_id, kind)
    lock = _kind_locks.get(key)
    if lock is None:
        lock = asyncio.Lock()
        _kind_locks[key] = lock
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


async def edit_telegram_message_detailed(
    telegram_id: int,
    message_id: int,
    text: str,
    include_webapp_button: bool = True,
    couple_id: int | None = None,
    include_close_button: bool = True,
) -> str:
    """Edit an existing Telegram message in-place; returns 'ok', 'gone', or 'error'."""
    if not settings.bot_token or telegram_id < 10000 or not message_id:
        return "error"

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
                return "ok"
            low = resp.text.lower()
            if "message is not modified" in low:
                return "ok"
            if (
                "message to edit not found" in low
                or "message can't be edited" in low
                or "chat not found" in low
                or "message_id_invalid" in low
            ):
                return "gone"
            logger.debug("Telegram edit non-200 for %s/%s: %s", telegram_id, message_id, resp.text)
            return "error"
    except Exception as exc:
        logger.debug("Failed to edit message %s for %s: %s", message_id, telegram_id, exc)
        return "error"


async def edit_telegram_message(
    telegram_id: int,
    message_id: int,
    text: str,
    include_webapp_button: bool = True,
    couple_id: int | None = None,
    include_close_button: bool = True,
) -> bool:
    """Edit an existing Telegram notification message in-place."""
    res = await edit_telegram_message_detailed(
        telegram_id=telegram_id,
        message_id=message_id,
        text=text,
        include_webapp_button=include_webapp_button,
        couple_id=couple_id,
        include_close_button=include_close_button,
    )
    return res == "ok"


async def delete_telegram_message(telegram_id: int, message_id: int) -> bool:
    """Delete an existing Telegram notification message (safe if already deleted)."""
    if not settings.bot_token or telegram_id < 10000 or not message_id:
        return False

    url = f"https://api.telegram.org/bot{settings.bot_token}/deleteMessage"
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            resp = await client.post(url, json={"chat_id": telegram_id, "message_id": message_id})
            if resp.status_code == 200:
                return True
            low = resp.text.lower()
            if "message to delete not found" in low or "message can't be deleted" in low:
                return True
            logger.debug("Telegram delete non-200 for %s/%s: %s", telegram_id, message_id, resp.text)
            return False
    except Exception as exc:
        logger.debug("Failed to delete message %s for %s: %s", message_id, telegram_id, exc)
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


def _parse_tracked_items(raw_json: str) -> list[dict[str, Any]]:
    try:
        parsed = json.loads(raw_json)
        if not isinstance(parsed, list):
            return []
        out: list[dict[str, Any]] = []
        for entry in parsed:
            if isinstance(entry, dict):
                out.append({"id": entry.get("id"), "line": str(entry.get("line") or "")})
            elif isinstance(entry, str):
                out.append({"id": None, "line": entry})
        return out
    except Exception:
        return []


async def notify_partner_list_addition(
    couple_id: int,
    actor_user_id: int,
    actor_name: str,
    recipient_telegram_id: int,
    kind: str,
    item_line: str,
    space_name: str = "",
    space_type: str = "couple",
    item_id: int | None = None,
) -> None:
    """Send or edit a single batched Telegram message for shopping/todo/craving additions and track item IDs."""
    if not settings.bot_token or recipient_telegram_id < 10000:
        return

    lock = _get_kind_lock(couple_id, kind)
    async with lock:
        now = datetime.utcnow()
        window_cutoff = now - timedelta(minutes=BATCH_WINDOW_MINUTES)
        ttl_cutoff = now - timedelta(hours=TRACKED_TTL_HOURS)
        new_entry = {"id": item_id, "line": item_line}

        async with async_session_factory() as db:
            # Prune stale notifications older than 48h (Telegram cannot edit/delete older ones)
            await db.execute(
                delete(TrackedNotification).where(
                    TrackedNotification.couple_id == couple_id,
                    TrackedNotification.kind == kind,
                    TrackedNotification.created_at < ttl_cutoff,
                )
            )

            res = await db.execute(
                select(TrackedNotification)
                .where(
                    TrackedNotification.couple_id == couple_id,
                    TrackedNotification.actor_user_id == actor_user_id,
                    TrackedNotification.recipient_telegram_id == recipient_telegram_id,
                    TrackedNotification.kind == kind,
                    TrackedNotification.updated_at >= window_cutoff,
                )
                .order_by(TrackedNotification.updated_at.desc())
                .limit(1)
            )
            batch = res.scalar_one_or_none()

            if batch is not None:
                existing_entries = _parse_tracked_items(batch.items_json)
                if len(existing_entries) < MAX_BATCH_ITEMS:
                    updated_entries = [*existing_entries, new_entry]
                    lines = [e["line"] for e in updated_entries if e["line"]]
                    text = _format_batch_message(actor_name, kind, lines, space_name, space_type)
                    edit_status = await edit_telegram_message_detailed(
                        telegram_id=recipient_telegram_id,
                        message_id=batch.telegram_message_id,
                        text=text,
                        couple_id=couple_id,
                    )
                    if edit_status == "ok":
                        batch.actor_name = actor_name[:120]
                        batch.space_name = space_name[:120]
                        batch.space_type = space_type[:16]
                        batch.items_json = json.dumps(updated_entries, ensure_ascii=False)
                        batch.updated_at = now
                        await db.commit()
                        return
                    if edit_status == "gone":
                        # User already closed or deleted that message — remove stale record and send fresh
                        await db.delete(batch)

            fresh_entries = [new_entry]
            text = _format_batch_message(actor_name, kind, [item_line], space_name, space_type)
            msg_id = await send_telegram_message(recipient_telegram_id, text, couple_id=couple_id)
            if not msg_id:
                await db.commit()
                return

            db.add(
                TrackedNotification(
                    couple_id=couple_id,
                    actor_user_id=actor_user_id,
                    actor_name=actor_name[:120],
                    space_name=space_name[:120],
                    space_type=space_type[:16],
                    recipient_telegram_id=recipient_telegram_id,
                    kind=kind,
                    telegram_message_id=msg_id,
                    items_json=json.dumps(fresh_entries, ensure_ascii=False),
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()


async def send_tracked_item_notification(
    couple_id: int,
    actor_user_id: int,
    actor_name: str,
    recipient_telegram_id: int,
    kind: str,
    item_id: int,
    text: str,
    space_name: str = "",
    space_type: str = "couple",
) -> None:
    """Send a single-item Telegram alert (wishlist / places / dates) and track it for auto-delete on completion/deletion."""
    if not settings.bot_token or recipient_telegram_id < 10000:
        return

    lock = _get_kind_lock(couple_id, kind)
    async with lock:
        msg_id = await send_telegram_message(recipient_telegram_id, text, couple_id=couple_id)
        if not msg_id:
            return
        now = datetime.utcnow()
        ttl_cutoff = now - timedelta(hours=TRACKED_TTL_HOURS)
        async with async_session_factory() as db:
            await db.execute(
                delete(TrackedNotification).where(
                    TrackedNotification.couple_id == couple_id,
                    TrackedNotification.kind == kind,
                    TrackedNotification.created_at < ttl_cutoff,
                )
            )
            db.add(
                TrackedNotification(
                    couple_id=couple_id,
                    actor_user_id=actor_user_id,
                    actor_name=actor_name[:120],
                    space_name=space_name[:120],
                    space_type=space_type[:16],
                    recipient_telegram_id=recipient_telegram_id,
                    kind=kind,
                    telegram_message_id=msg_id,
                    items_json=json.dumps([{"id": item_id, "line": ""}], ensure_ascii=False),
                    created_at=now,
                    updated_at=now,
                )
            )
            await db.commit()


async def sync_notification_item_removed(
    couple_id: int,
    kind: str,
    item_ids: Iterable[int],
) -> None:
    """Remove completed/deleted item(s) from open Telegram notifications, or auto-delete the message when empty."""
    ids_set = {int(x) for x in item_ids if x is not None}
    if not ids_set:
        return

    lock = _get_kind_lock(couple_id, kind)
    async with lock:
        now = datetime.utcnow()
        ttl_cutoff = now - timedelta(hours=TRACKED_TTL_HOURS)

        async with async_session_factory() as db:
            res = await db.execute(
                select(TrackedNotification).where(
                    TrackedNotification.couple_id == couple_id,
                    TrackedNotification.kind == kind,
                )
            )
            rows = list(res.scalars().all())
            if not rows:
                return

            dirty = False
            for row in rows:
                if row.created_at < ttl_cutoff:
                    await db.delete(row)
                    dirty = True
                    continue

                entries = _parse_tracked_items(row.items_json)
                if not any(e.get("id") in ids_set for e in entries):
                    continue

                remaining = [e for e in entries if e.get("id") not in ids_set]
                if not remaining:
                    # Every item in this notification was completed or deleted -> delete Telegram message automatically!
                    await delete_telegram_message(row.recipient_telegram_id, row.telegram_message_id)
                    await db.delete(row)
                    dirty = True
                elif kind in LIST_BATCH_KINDS:
                    lines = [e["line"] for e in remaining if e["line"]]
                    if not lines:
                        await delete_telegram_message(row.recipient_telegram_id, row.telegram_message_id)
                        await db.delete(row)
                        dirty = True
                        continue
                    text = _format_batch_message(
                        row.actor_name,
                        kind,
                        lines,
                        row.space_name,
                        row.space_type,
                    )
                    edit_status = await edit_telegram_message_detailed(
                        telegram_id=row.recipient_telegram_id,
                        message_id=row.telegram_message_id,
                        text=text,
                        couple_id=couple_id,
                    )
                    if edit_status == "gone":
                        await db.delete(row)
                        dirty = True
                    elif edit_status == "ok":
                        row.items_json = json.dumps(remaining, ensure_ascii=False)
                        dirty = True

            if dirty:
                await db.commit()


async def sync_notification_item_updated(
    couple_id: int,
    kind: str,
    item_id: int,
    new_line: str,
) -> None:
    """Update an active list item's text inside an open Telegram notification if edited while uncompleted."""
    if kind not in LIST_BATCH_KINDS:
        return

    lock = _get_kind_lock(couple_id, kind)
    async with lock:
        now = datetime.utcnow()
        ttl_cutoff = now - timedelta(hours=TRACKED_TTL_HOURS)

        async with async_session_factory() as db:
            res = await db.execute(
                select(TrackedNotification).where(
                    TrackedNotification.couple_id == couple_id,
                    TrackedNotification.kind == kind,
                    TrackedNotification.created_at >= ttl_cutoff,
                )
            )
            rows = list(res.scalars().all())
            dirty = False
            for row in rows:
                entries = _parse_tracked_items(row.items_json)
                changed = False
                for e in entries:
                    if e.get("id") == item_id and e.get("line") != new_line:
                        e["line"] = new_line
                        changed = True
                if not changed:
                    continue
                lines = [e["line"] for e in entries if e["line"]]
                text = _format_batch_message(
                    row.actor_name,
                    kind,
                    lines,
                    row.space_name,
                    row.space_type,
                )
                edit_status = await edit_telegram_message_detailed(
                    telegram_id=row.recipient_telegram_id,
                    message_id=row.telegram_message_id,
                    text=text,
                    couple_id=couple_id,
                )
                if edit_status == "gone":
                    await db.delete(row)
                    dirty = True
                elif edit_status == "ok":
                    row.items_json = json.dumps(entries, ensure_ascii=False)
                    dirty = True

            if dirty:
                await db.commit()


async def forget_tracked_notification_message(
    recipient_telegram_id: int,
    telegram_message_id: int,
) -> None:
    """Remove tracking row when a user manually dismisses a notification via the Close button."""
    if not recipient_telegram_id or not telegram_message_id:
        return
    try:
        async with async_session_factory() as db:
            await db.execute(
                delete(TrackedNotification).where(
                    TrackedNotification.recipient_telegram_id == recipient_telegram_id,
                    TrackedNotification.telegram_message_id == telegram_message_id,
                )
            )
            await db.commit()
    except Exception as exc:
        logger.debug("Failed to forget tracked notification %s/%s: %s", recipient_telegram_id, telegram_message_id, exc)
