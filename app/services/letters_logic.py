"""Background delivery scheduler for Time-Capsule Letters («Письмо в будущее»)."""

from __future__ import annotations

import logging
from datetime import datetime

from sqlalchemy import select

from app.config import settings
from app.database import async_session_factory
from app.models import Couple, TimeCapsuleLetter, User
from app.services.couple_service import get_space_members
from app.services.notifier import format_space_notification, send_telegram_message

logger = logging.getLogger("hedgieship.letters")


async def process_due_time_capsule_letters(now_override: datetime | None = None) -> int:
    """Deliver body-free Telegram notifications for letters whose open_date has arrived (from 09:00 local time)."""
    now_local = now_override or settings.now_local()
    if now_local.hour < 9:
        return 0
    today = now_local.date()

    notified = 0
    async with async_session_factory() as db:
        res = await db.execute(
            select(TimeCapsuleLetter).where(
                TimeCapsuleLetter.unlock_notified.is_(False),
                TimeCapsuleLetter.is_opened.is_(False),
                TimeCapsuleLetter.open_date <= today,
            )
        )
        letters = list(res.scalars().all())
        if not letters:
            return 0

        couple_cache: dict[int, Couple | None] = {}
        members_cache: dict[int, list[User]] = {}
        dirty = False

        for letter in letters:
            if letter.couple_id not in couple_cache:
                c_res = await db.execute(select(Couple).where(Couple.id == letter.couple_id))
                couple_cache[letter.couple_id] = c_res.scalar_one_or_none()
                members_cache[letter.couple_id] = await get_space_members(db, letter.couple_id)

            couple = couple_cache[letter.couple_id]
            members = members_cache[letter.couple_id]
            if couple is None or getattr(couple, "space_type", "couple") == "friend":
                letter.unlock_notified = True
                dirty = True
                continue

            sender = next((m for m in members if m.id == letter.sender_user_id), None)
            recipient = next((m for m in members if m.id != letter.sender_user_id), None)
            if recipient is None:
                continue

            sender_name = sender.display_name if sender else "Ваш партнёр"
            # STRICT PRIVACY: never include letter body in Telegram notification!
            body_msg = (
                f"💌 Вам пришло письмо в будущее от {sender_name}!\n"
                "Оно уже ждёт вас — откройте раздел «Почта» в Hedgieship, чтобы прочитать его."
            )
            await send_telegram_message(
                recipient.telegram_id,
                format_space_notification(couple.name, couple.space_type, body_msg),
                couple_id=couple.id,
            )
            letter.unlock_notified = True
            dirty = True
            notified += 1

        if dirty:
            await db.commit()

    return notified

