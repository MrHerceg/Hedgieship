"""Weekly 10-question couple check-in definitions, mutual unlock, and chart analytics."""

from __future__ import annotations

import json
from datetime import date, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Couple, User, WeeklyCheckin
from app.services.couple_service import get_space_members

CHECKIN_QUESTIONS: list[dict[str, str]] = [
    {
        "key": "heard",
        "short": "Услышанность",
        "text": "Насколько вы чувствовали себя услышанным(ой) на этой неделе?",
    },
    {
        "key": "conflicts",
        "short": "Разногласия",
        "text": "Насколько бережно разрешились разногласия, если они возникали?",
    },
    {
        "key": "gratitude",
        "short": "Благодарность",
        "text": "Насколько вы благодарны партнёру за эту неделю?",
    },
    {
        "key": "time",
        "short": "Время вместе",
        "text": "Насколько вы довольны временем, которое вы провели вместе?",
    },
    {
        "key": "care",
        "short": "Забота",
        "text": "Насколько вы чувствовали заботу и поддержку от партнёра?",
    },
    {
        "key": "intimacy",
        "short": "Близость",
        "text": "Насколько эмоционально близкими вы ощущали себя на этой неделе?",
    },
    {
        "key": "honesty",
        "short": "Открытость",
        "text": "Насколько легко вам было открыто говорить о своих чувствах?",
    },
    {
        "key": "fun",
        "short": "Радость",
        "text": "Сколько радости, лёгкости и тёплых моментов было между вами?",
    },
    {
        "key": "teamwork",
        "short": "Команда",
        "text": "Насколько слаженно вы справлялись с бытом и общими делами?",
    },
    {
        "key": "harmony",
        "short": "Гармония",
        "text": "Насколько гармоничной и счастливой ощущалась эта неделя в паре?",
    },
]

QUESTION_KEYS = [q["key"] for q in CHECKIN_QUESTIONS]

MONTHS_SHORT_GEN = {
    1: "янв",
    2: "фев",
    3: "мар",
    4: "апр",
    5: "мая",
    6: "июн",
    7: "июл",
    8: "авг",
    9: "сен",
    10: "окт",
    11: "ноя",
    12: "дек",
}


def get_week_start(d: date) -> date:
    """Return Monday of the ISO week containing `d`."""
    return d - timedelta(days=d.weekday())


def format_week_range(week_start: date) -> str:
    week_end = week_start + timedelta(days=6)
    if week_start.month == week_end.month:
        return f"{week_start.day}–{week_end.day} {MONTHS_SHORT_GEN[week_start.month]}"
    return (
        f"{week_start.day} {MONTHS_SHORT_GEN[week_start.month]} – "
        f"{week_end.day} {MONTHS_SHORT_GEN[week_end.month]}"
    )


def format_week_short(week_start: date) -> str:
    return f"{week_start.day} {MONTHS_SHORT_GEN[week_start.month]}"


def parse_answers(raw_json: str) -> dict[str, int]:
    try:
        parsed = json.loads(raw_json)
        if isinstance(parsed, dict):
            return {k: int(parsed[k]) for k in QUESTION_KEYS if k in parsed}
    except Exception:
        pass
    return {}


def validate_answers(answers: dict[str, int]) -> tuple[dict[str, int], Decimal]:
    cleaned: dict[str, int] = {}
    for key in QUESTION_KEYS:
        if key not in answers:
            raise ValueError("Ответьте на все 10 вопросов еженедельного опроса")
        val = int(answers[key])
        if val < 1 or val > 10:
            raise ValueError("Оценка каждого вопроса должна быть от 1 до 10")
        cleaned[key] = val
    avg = Decimal(sum(cleaned.values())) / Decimal(len(QUESTION_KEYS))
    return cleaned, avg.quantize(Decimal("0.01"))


async def build_checkins_overview(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
) -> dict[str, Any]:
    """Return current week check-in state, strict mutual-unlock history, and dual-line chart series."""
    today = settings.today_local()
    current_week_start = get_week_start(today)

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)

    rows_res = await db.execute(
        select(WeeklyCheckin)
        .where(WeeklyCheckin.couple_id == couple.id)
        .order_by(WeeklyCheckin.week_start.desc())
    )
    rows = list(rows_res.scalars().all())

    by_week: dict[date, dict[int, WeeklyCheckin]] = {}
    for row in rows:
        by_week.setdefault(row.week_start, {})[row.user_id] = row

    def _serialize_week(ws: date) -> dict[str, Any]:
        entries = by_week.get(ws, {})
        my_entry = entries.get(current_user.id)
        partner_entry = entries.get(partner.id) if partner else None

        my_done = my_entry is not None
        partner_done = partner_entry is not None
        both_done = my_done and partner_done

        my_answers = parse_answers(my_entry.answers_json) if my_entry else None
        # STRICT MUTUAL UNLOCK: partner answers stay completely hidden until BOTH partners complete!
        partner_answers = parse_answers(partner_entry.answers_json) if (both_done and partner_entry) else None

        my_avg = float(my_entry.avg_score) if my_entry else None
        partner_avg = float(partner_entry.avg_score) if (both_done and partner_entry) else None

        avg_diff: float | None = None
        if both_done and my_answers and partner_answers:
            diffs = [abs(my_answers[k] - partner_answers[k]) for k in QUESTION_KEYS]
            avg_diff = round(sum(diffs) / len(diffs), 2)

        return {
            "week_start": ws.isoformat(),
            "week_end": (ws + timedelta(days=6)).isoformat(),
            "week_label": format_week_range(ws),
            "week_short": format_week_short(ws),
            "is_current_week": ws == current_week_start,
            "my_completed": my_done,
            "partner_completed": partner_done,
            "both_completed": both_done,
            "my_answers": my_answers,
            "partner_answers": partner_answers,
            "my_avg": my_avg,
            "partner_avg": partner_avg,
            "avg_diff": avg_diff,
            "my_note": my_entry.note if my_entry else None,
            "partner_note": partner_entry.note if (both_done and partner_entry) else None,
        }

    current_week = _serialize_week(current_week_start)

    all_week_starts = sorted(by_week.keys(), reverse=True)
    if current_week_start not in by_week:
        all_week_starts = [current_week_start, *all_week_starts]

    history = [_serialize_week(ws) for ws in all_week_starts]

    # Chronological list of mutually unlocked weeks for the "All Time" chart
    all_time_series = [
        {
            "week_start": w["week_start"],
            "week_label": w["week_label"],
            "week_short": w["week_short"],
            "my_avg": w["my_avg"],
            "partner_avg": w["partner_avg"],
            "avg_diff": w["avg_diff"],
        }
        for w in reversed(history)
        if w["both_completed"]
    ]

    return {
        "questions": CHECKIN_QUESTIONS,
        "me_name": current_user.display_name,
        "partner_name": partner.display_name if partner else None,
        "has_partner": partner is not None,
        "current_week": current_week,
        "history": history,
        "all_time_series": all_time_series,
    }


async def get_current_week_brief(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
) -> dict[str, Any]:
    """Lightweight status summary for the main 'Мы' screen."""
    today = settings.today_local()
    ws = get_week_start(today)
    res = await db.execute(
        select(WeeklyCheckin.user_id).where(
            WeeklyCheckin.couple_id == couple.id,
            WeeklyCheckin.week_start == ws,
        )
    )
    done_ids = set(res.scalars().all())
    if members is None:
        members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    my_done = current_user.id in done_ids
    partner_done = partner is not None and partner.id in done_ids
    return {
        "week_label": format_week_range(ws),
        "my_completed": my_done,
        "partner_completed": partner_done,
        "both_completed": my_done and partner_done,
    }

