"""Scheduled Telegram reminders and surprise-visibility logic for Places (dates, meetings & trips)."""

from __future__ import annotations

import asyncio
import logging
from datetime import date, datetime, time
from typing import Any

from sqlalchemy import or_, select

from app.config import settings
from app.database import async_session_factory
from app.models import Couple, PlaceItem
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message

logger = logging.getLogger("hedgieship.place_reminders")

MONTHS_GENITIVE_RU = {
    1: "января",
    2: "февраля",
    3: "марта",
    4: "апреля",
    5: "мая",
    6: "июня",
    7: "июля",
    8: "августа",
    9: "сентября",
    10: "октября",
    11: "ноября",
    12: "декабря",
}


def format_place_date_ru(d: date | None) -> str:
    if d is None:
        return ""
    return f"{d.day} {MONTHS_GENITIVE_RU.get(d.month, '')}"


def parse_place_event_datetime(event_date: date | None, event_time: str | None) -> datetime | None:
    """Build timezone-aware local datetime for a place event (defaults to 10:00 if time is omitted)."""
    if event_date is None:
        return None
    hour, minute = 10, 0
    if event_time:
        parts = event_time.strip().split(":")
        if len(parts) == 2 and parts[0].isdigit() and parts[1].isdigit():
            h, m = int(parts[0]), int(parts[1])
            if 0 <= h <= 23 and 0 <= m <= 59:
                hour, minute = h, m
    return datetime.combine(event_date, time(hour=hour, minute=minute), tzinfo=settings.tz)


def is_surprise_hidden_for(item: PlaceItem, viewer_user_id: int, now_local: datetime | None = None) -> bool:
    """Return True if a surprise meeting's secret details must stay masked for this viewer."""
    if not item.is_surprise or item.surprise_revealed or item.is_visited:
        return False
    if item.created_by_user_id == viewer_user_id:
        return False

    now = now_local or settings.now_local()
    if item.event_date is not None:
        if item.event_time:
            ev_dt = parse_place_event_datetime(item.event_date, item.event_time)
            if ev_dt is not None and now >= ev_dt:
                return False
        else:
            # No specific time: reveal at start of event day
            if now.date() >= item.event_date:
                return False
    return True


def _build_reminder_text(
    item: PlaceItem,
    couple: Couple,
    recipient_user_id: int,
    kind: str,  # "day_before" | "2h_before"
    now_local: datetime,
) -> str:
    hidden = is_surprise_hidden_for(item, recipient_user_id, now_local)
    space_type = getattr(couple, "space_type", "couple")
    is_friend = space_type == "friend"
    date_lbl = format_place_date_ru(item.event_date)
    time_part = f" в {item.event_time}" if item.event_time else ""

    if hidden:
        if kind == "day_before":
            phrase = "встреча-сюрприз" if is_friend else "свидание-сюрприз"
            body = f"⏰ Завтра {phrase} ({date_lbl}{time_part}) 🎁 Подробности откроются к началу."
        else:
            phrase = "встреча-сюрприз" if is_friend else "свидание-сюрприз"
            body = f"⏰ Скоро начинается {phrase} ({date_lbl}{time_part}) 🎁"
        return format_space_notification(couple.name, space_type, body)

    if item.section == "trip":
        noun = "поездка"
        icon = "✈️"
    elif is_friend:
        noun = "встреча"
        icon = "📍"
    else:
        noun = "свидание"
        icon = "💐"

    loc_part = f"\n📍 {item.location}" if item.location else ""
    if kind == "day_before":
        body = f"⏰ Завтра {noun} «{item.title}» ({date_lbl}{time_part}) {icon}{loc_part}"
    else:
        body = f"⏰ Уже скоро {noun} «{item.title}» ({date_lbl}{time_part}) {icon}{loc_part}"
    return format_space_notification(couple.name, space_type, body)


async def process_due_place_reminders(now_override: datetime | None = None) -> dict[str, Any]:
    """Scan upcoming places and send due 1-day and 2-hour Telegram reminders to both members."""
    now_local = now_override or settings.now_local()
    sent_day = 0
    sent_2h = 0

    async with async_session_factory() as db:
        res = await db.execute(
            select(PlaceItem).where(
                PlaceItem.is_visited.is_(False),
                PlaceItem.event_date.is_not(None),
                or_(
                    (PlaceItem.remind_day_before.is_(True)) & (PlaceItem.reminded_day_before.is_(False)),
                    (PlaceItem.remind_2h_before.is_(True)) & (PlaceItem.reminded_2h_before.is_(False)),
                ),
            )
        )
        items = list(res.scalars().all())
        if not items:
            return {"checked": 0, "sent_day": 0, "sent_2h": 0}

        couple_cache: dict[int, Couple | None] = {}
        members_cache: dict[int, list] = {}
        dirty = False

        for item in items:
            ev_dt = parse_place_event_datetime(item.event_date, item.event_time)
            if ev_dt is None:
                continue
            delta_sec = (ev_dt - now_local).total_seconds()

            # Past events older than 30 min: mark flags so we don't rescan forever
            if delta_sec < -1800:
                if item.remind_day_before and not item.reminded_day_before:
                    item.reminded_day_before = True
                    dirty = True
                if item.remind_2h_before and not item.reminded_2h_before:
                    item.reminded_2h_before = True
                    dirty = True
                continue

            due_kind: str | None = None
            if item.remind_2h_before and not item.reminded_2h_before and -1800 <= delta_sec <= 7200:
                due_kind = "2h_before"
                item.reminded_2h_before = True
                if item.remind_day_before and not item.reminded_day_before:
                    # Already inside 2h window — skip stale day-before reminder
                    item.reminded_day_before = True
                dirty = True
            elif item.remind_day_before and not item.reminded_day_before and 7200 < delta_sec <= 86400:
                due_kind = "day_before"
                item.reminded_day_before = True
                dirty = True

            if due_kind is None:
                continue

            if item.couple_id not in couple_cache:
                c_res = await db.execute(select(Couple).where(Couple.id == item.couple_id))
                couple_cache[item.couple_id] = c_res.scalar_one_or_none()
                members_cache[item.couple_id] = await get_space_members(db, item.couple_id)

            couple = couple_cache[item.couple_id]
            members = members_cache[item.couple_id]
            if couple is None or not members:
                continue

            for member in members:
                text = _build_reminder_text(item, couple, member.id, due_kind, now_local)
                await send_telegram_message(member.telegram_id, text, couple_id=couple.id)

            if due_kind == "day_before":
                sent_day += 1
            else:
                sent_2h += 1

        if dirty:
            await db.commit()

    return {"checked": len(items), "sent_day": sent_day, "sent_2h": sent_2h}


async def run_place_reminders_loop(interval_seconds: int = 60) -> None:
    """Periodic background loop delivering place reminders, silent auto-freezes, Saturday check-in alerts, and due letters."""
    from app.services.checkin_logic import process_saturday_checkin_notifications
    from app.services.letters_logic import process_due_time_capsule_letters
    from app.services.pet_logic import process_auto_streak_freezes

    logger.info(
        "Background scheduler loop started (places + auto-freezes + weekend check-in + letters, every %ds)",
        interval_seconds,
    )
    while True:
        try:
            stats = await process_due_place_reminders()
            if stats["sent_day"] or stats["sent_2h"]:
                logger.info(
                    "Sent place reminders: day_before=%d, 2h_before=%d",
                    stats["sent_day"],
                    stats["sent_2h"],
                )
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Place reminder check error: %s", exc)

        try:
            frozen_count = await process_auto_streak_freezes()
            if frozen_count:
                logger.info("Silently applied automatic streak freeze for %d pet(s)", frozen_count)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Auto streak freeze check error: %s", exc)

        try:
            checkin_notified = await process_saturday_checkin_notifications()
            if checkin_notified:
                logger.info("Sent Saturday 08:00 check-in notifications to %d couple(s)", checkin_notified)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Saturday check-in notification error: %s", exc)

        try:
            letters_notified = await process_due_time_capsule_letters()
            if letters_notified:
                logger.info("Sent due time-capsule letter notifications: %d", letters_notified)
        except asyncio.CancelledError:
            raise
        except Exception as exc:
            logger.warning("Time-capsule letter notification error: %s", exc)

        await asyncio.sleep(interval_seconds)

