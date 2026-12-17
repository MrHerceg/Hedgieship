"""Lightweight Telegram notification helper (strictly plain text, no emojis)."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.config import settings

logger = logging.getLogger("hedgieship.notifier")


async def send_telegram_message(
    telegram_id: int,
    text: str,
    include_webapp_button: bool = True,
) -> None:
    """Send a gentle notification message to a user via Telegram Bot API."""
    if not settings.bot_token or telegram_id < 10000:
        return

    payload: dict[str, Any] = {
        "chat_id": telegram_id,
        "text": text,
    }

    if include_webapp_button and settings.webapp_url.startswith("https://"):
        payload["reply_markup"] = {
            "inline_keyboard": [
                [
                    {
                        "text": "Открыть Hedgieship",
                        "web_app": {"url": settings.webapp_url},
                    }
                ]
            ]
        }

    url = f"https://api.telegram.org/bot{settings.bot_token}/sendMessage"
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(url, json=payload)
            if resp.status_code != 200:
                logger.debug("Telegram notify non-200 for %s: %s", telegram_id, resp.text)
    except Exception as exc:
        logger.debug("Failed to notify %s: %s", telegram_id, exc)

