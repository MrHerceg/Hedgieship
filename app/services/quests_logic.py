"""Quests & XP rewards logic: daily, weekly, and streak milestone quests with anti-farm protection."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import (
    Couple,
    DailyMood,
    Pet,
    PlaceItem,
    QuestClaim,
    QuestProgressEvent,
    User,
    WeeklyCheckin,
)
from app.services.checkin_logic import get_week_start
from app.services.couple_service import get_space_members
from app.services.pet_logic import (
    MAX_FREEZES_PER_COUPLE,
    SPECIES_META,
    award_active_pet_xp,
    get_or_create_pet,
    get_or_create_species_progress,
    recalculate_pet_streak,
    serialize_pet_state,
)

# Event types persisted in quest_progress_events (deduplicated per couple + type + period + entity_id)
EVT_TODO_DAY = "todo_done_day"
EVT_TODO_WEEK = "todo_done_week"
EVT_CRAVING_DAY = "craving_done_day"
EVT_SHOPPING_DAY = "shopping_bought_day"
EVT_PLACE_WEEK = "place_visited_week"

QUEST_DEFS: list[dict[str, Any]] = [
    # Daily quests (reset at local midnight)
    {
        "key": "daily_mood_both",
        "group": "daily",
        "title": "Настроение вдвоём",
        "description": "Оба участника отметили своё настроение за сегодня",
        "xp": 10,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 2,
        "action_target": "mood",
        "action_label": "Отметить",
    },
    {
        "key": "daily_todo_done",
        "group": "daily",
        "title": "Закрыть общее дело",
        "description": "Выполнить хотя бы 1 дело из списка «Дела» сегодня",
        "xp": 10,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 1,
        "action_target": "home_todos",
        "action_label": "К делам",
    },
    {
        "key": "daily_craving_fulfilled",
        "group": "daily",
        "title": "Исполнить желание",
        "description": "Отметить выполненным быстрое желание из «Желаний»",
        "xp": 10,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 1,
        "action_target": "home_cravings",
        "action_label": "К желаниям",
    },
    {
        "key": "daily_shopping_bought",
        "group": "daily",
        "title": "Закупиться по списку",
        "description": "Отметить купленным хотя бы 1 товар в «Покупках»",
        "xp": 5,
        "freeze_bonus": False,
        "couples_only": True,
        "target": 1,
        "action_target": "home_shopping",
        "action_label": "К покупкам",
    },
    # Weekly quests (reset Monday 00:00 local time)
    {
        "key": "weekly_checkin_both",
        "group": "weekly",
        "title": "Чек-ин недели вдвоём",
        "description": "Оба партнёра прошли еженедельный чек-ин на выходных (сб–вс)",
        "xp": 35,
        "freeze_bonus": False,
        "couples_only": True,
        "target": 2,
        "action_target": "checkins",
        "action_label": "К чек-ину",
    },
    {
        "key": "weekly_place_visited",
        "group": "weekly",
        "title": "Сходить в место",
        "description": "Отметить запланированное свидание, встречу или поездку посещённым",
        "xp": 30,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 1,
        "action_target": "places",
        "action_label": "К местам",
    },
    {
        "key": "weekly_todos_5",
        "group": "weekly",
        "title": "5 общих дел за неделю",
        "description": "Закрыть 5 разных дел из списка на этой неделе",
        "xp": 25,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 5,
        "action_target": "home_todos",
        "action_label": "К делам",
    },
    # One-time streak milestones per space
    {
        "key": "milestone_streak_7",
        "group": "milestone",
        "title": "Огонёк 7 дней",
        "description": "Поддерживать огонёк активности 7 дней подряд",
        "xp": 50,
        "freeze_bonus": False,
        "couples_only": False,
        "target": 7,
        "action_target": "pet_feed",
        "action_label": "К питомцу",
    },
    {
        "key": "milestone_streak_14",
        "group": "milestone",
        "title": "Огонёк 14 дней",
        "description": "Держать огонёк 14 дней подряд (+1 заморозка, если меньше 3)",
        "xp": 100,
        "freeze_bonus": True,
        "couples_only": False,
        "target": 14,
        "action_target": "pet_feed",
        "action_label": "К питомцу",
    },
    {
        "key": "milestone_streak_30",
        "group": "milestone",
        "title": "Огонёк 30 дней",
        "description": "Держать огонёк 30 дней подряд (+1 заморозка, если меньше 3)",
        "xp": 200,
        "freeze_bonus": True,
        "couples_only": False,
        "target": 30,
        "action_target": "pet_feed",
        "action_label": "К питомцу",
    },
]

QUEST_DEF_MAP: dict[str, dict[str, Any]] = {q["key"]: q for q in QUEST_DEFS}


async def record_quest_event(
    db: AsyncSession,
    couple_id: int,
    user_id: int | None,
    event_type: str,
    period_key: str,
    entity_id: int,
) -> None:
    """Idempotently record a deduplicated quest progress event (cannot farm by toggling same item)."""
    await db.execute(
        mysql_insert(QuestProgressEvent)
        .values(
            couple_id=couple_id,
            user_id=user_id,
            event_type=event_type,
            period_key=period_key,
            entity_id=entity_id,
        )
        .prefix_with("IGNORE")
    )


async def record_todo_completed_event(db: AsyncSession, couple_id: int, user_id: int, todo_id: int) -> None:
    today = settings.today_local()
    today_key = today.isoformat()
    week_key = get_week_start(today).isoformat()
    await record_quest_event(db, couple_id, user_id, EVT_TODO_DAY, today_key, todo_id)
    await record_quest_event(db, couple_id, user_id, EVT_TODO_WEEK, week_key, todo_id)


async def record_craving_fulfilled_event(db: AsyncSession, couple_id: int, user_id: int, craving_id: int) -> None:
    today_key = settings.today_local().isoformat()
    await record_quest_event(db, couple_id, user_id, EVT_CRAVING_DAY, today_key, craving_id)


async def record_shopping_bought_event(db: AsyncSession, couple_id: int, user_id: int, item_id: int) -> None:
    today_key = settings.today_local().isoformat()
    await record_quest_event(db, couple_id, user_id, EVT_SHOPPING_DAY, today_key, item_id)


async def record_place_visited_event(db: AsyncSession, couple_id: int, user_id: int, place_id: int) -> None:
    week_key = get_week_start(settings.today_local()).isoformat()
    await record_quest_event(db, couple_id, user_id, EVT_PLACE_WEEK, week_key, place_id)


def _period_key_for_group(group: str, today: date, week_start: date) -> str:
    if group == "daily":
        return today.isoformat()
    if group == "weekly":
        return week_start.isoformat()
    return "all"


async def evaluate_quests_state(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
    pet: Pet | None = None,
    streak_info: tuple[int, set[date], set[date]] | None = None,
) -> dict[str, Any]:
    """Compute live progress, completion, and claim status for every quest in the space."""
    today = settings.today_local()
    week_start = get_week_start(today)
    today_key = today.isoformat()
    week_key = week_start.isoformat()
    is_friend = getattr(couple, "space_type", "couple") == "friend"

    if members is None:
        members = await get_space_members(db, couple.id)
    member_ids = [m.id for m in members]

    if pet is None:
        pet = await get_or_create_pet(db, couple.id)
    if streak_info is not None:
        effective_streak = streak_info[0]
    else:
        effective_streak, _, _ = await recalculate_pet_streak(db, pet, today)
    best_or_current_streak = max(effective_streak, int(pet.best_streak or 0))

    # 1. Batch-load today's and this week's quest_progress_events counts in 1 query
    ev_res = await db.execute(
        select(
            QuestProgressEvent.event_type,
            QuestProgressEvent.period_key,
            func.count(QuestProgressEvent.id),
        )
        .where(
            QuestProgressEvent.couple_id == couple.id,
            QuestProgressEvent.period_key.in_([today_key, week_key]),
        )
        .group_by(QuestProgressEvent.event_type, QuestProgressEvent.period_key)
    )
    event_counts: dict[tuple[str, str], int] = {
        (row[0], row[1]): int(row[2]) for row in ev_res.all()
    }

    # 2. Today's moods count across members
    mood_count = 0
    if member_ids:
        mood_res = await db.execute(
            select(func.count(DailyMood.id)).where(
                DailyMood.user_id.in_(member_ids),
                DailyMood.mood_date == today,
            )
        )
        mood_count = int(mood_res.scalar_one() or 0)

    # 3. This week's checkins count (couples only)
    checkin_count = 0
    if not is_friend and member_ids:
        chk_res = await db.execute(
            select(func.count(WeeklyCheckin.id)).where(
                WeeklyCheckin.couple_id == couple.id,
                WeeklyCheckin.week_start == week_start,
                WeeklyCheckin.user_id.in_(member_ids),
            )
        )
        checkin_count = int(chk_res.scalar_one() or 0)

    # 4. Fallback check for places visited this week even if marked before quest_progress_events existed
    # Convert local week boundaries to naive UTC to match PlaceItem.visited_at (stored via datetime.utcnow)
    places_visited_week = event_counts.get((EVT_PLACE_WEEK, week_key), 0)
    if places_visited_week == 0:
        week_start_local = datetime(week_start.year, week_start.month, week_start.day, tzinfo=settings.tz)
        week_start_utc = week_start_local.astimezone(timezone.utc).replace(tzinfo=None)
        next_week_utc = (week_start_local + timedelta(days=7)).astimezone(timezone.utc).replace(tzinfo=None)
        pl_res = await db.execute(
            select(func.count(PlaceItem.id)).where(
                PlaceItem.couple_id == couple.id,
                PlaceItem.is_visited.is_(True),
                PlaceItem.visited_at.is_not(None),
                PlaceItem.visited_at >= week_start_utc,
                PlaceItem.visited_at < next_week_utc,
            )
        )
        places_visited_week = int(pl_res.scalar_one() or 0)

    # 5. Load all existing claims for today, this week, and milestones in 1 query
    claims_res = await db.execute(
        select(QuestClaim).where(
            QuestClaim.couple_id == couple.id,
            QuestClaim.period_key.in_([today_key, week_key, "all"]),
        )
    )
    claims_map: dict[tuple[str, str], QuestClaim] = {
        (c.quest_key, c.period_key): c for c in claims_res.scalars().all()
    }

    progress_lookup: dict[str, int] = {
        "daily_mood_both": min(2, mood_count),
        "daily_todo_done": min(1, event_counts.get((EVT_TODO_DAY, today_key), 0)),
        "daily_craving_fulfilled": min(1, event_counts.get((EVT_CRAVING_DAY, today_key), 0)),
        "daily_shopping_bought": min(1, event_counts.get((EVT_SHOPPING_DAY, today_key), 0)),
        "weekly_checkin_both": min(2, checkin_count),
        "weekly_place_visited": min(1, places_visited_week),
        "weekly_todos_5": min(5, event_counts.get((EVT_TODO_WEEK, week_key), 0)),
        "milestone_streak_7": min(7, best_or_current_streak),
        "milestone_streak_14": min(14, best_or_current_streak),
        "milestone_streak_30": min(30, best_or_current_streak),
    }

    daily_items: list[dict[str, Any]] = []
    weekly_items: list[dict[str, Any]] = []
    milestone_items: list[dict[str, Any]] = []

    claimable_count = 0
    claimable_xp_total = 0
    daily_done = 0
    weekly_done = 0

    for qdef in QUEST_DEFS:
        if qdef["couples_only"] and is_friend:
            continue
        key = qdef["key"]
        group = qdef["group"]
        period_key = _period_key_for_group(group, today, week_start)
        target = int(qdef["target"])
        progress = int(progress_lookup.get(key, 0))
        completed = progress >= target
        claim_row = claims_map.get((key, period_key))
        claimed = claim_row is not None
        can_claim = completed and not claimed

        if can_claim:
            claimable_count += 1
            claimable_xp_total += int(qdef["xp"])
        if group == "daily" and (completed or claimed):
            daily_done += 1
        elif group == "weekly" and (completed or claimed):
            weekly_done += 1

        # Friend-friendly wording adaptation
        desc = qdef["description"]
        if is_friend and key == "weekly_place_visited":
            desc = "Отметить запланированную встречу или поездку посещённой"

        item = {
            "key": key,
            "group": group,
            "period_key": period_key,
            "title": qdef["title"],
            "description": desc,
            "xp": int(qdef["xp"]),
            "freeze_bonus": bool(qdef["freeze_bonus"]),
            "progress": min(target, progress),
            "target": target,
            "completed": completed,
            "claimed": claimed,
            "can_claim": can_claim,
            "action_target": qdef["action_target"],
            "action_label": qdef["action_label"],
        }
        if group == "daily":
            daily_items.append(item)
        elif group == "weekly":
            weekly_items.append(item)
        else:
            milestone_items.append(item)

    active_prog = await get_or_create_species_progress(db, pet, pet.species)
    active_species = pet.species if pet.species in SPECIES_META else "hedgehog"

    summary = {
        "claimable_count": claimable_count,
        "claimable_xp_total": claimable_xp_total,
        "daily_done": daily_done,
        "daily_total": len(daily_items),
        "weekly_done": weekly_done,
        "weekly_total": len(weekly_items),
    }

    return {
        "daily": daily_items,
        "weekly": weekly_items,
        "milestones": milestone_items,
        "summary": summary,
        "active_pet": {
            "name": pet.name,
            "species": active_species,
            "species_label": SPECIES_META[active_species]["label"],
            "level": max(1, int(active_prog.level)),
            "freezes_remaining": int(pet.freezes_remaining),
            "freezes_total": MAX_FREEZES_PER_COUPLE,
        },
    }


async def claim_quest_rewards(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    quest_keys: list[str] | None = None,
) -> dict[str, Any]:
    """Claim one specific quest (if quest_keys provided) or all currently ready quests atomically."""
    # Lock Pet row first to prevent concurrent double-claims across both partners
    pet = await get_or_create_pet(db, couple.id, for_update=True)
    active_prog = await get_or_create_species_progress(db, pet, pet.species, for_update=True)
    members = await get_space_members(db, couple.id)
    today = settings.today_local()
    streak_info = await recalculate_pet_streak(db, pet, today)

    state_before = await evaluate_quests_state(
        db,
        couple,
        current_user,
        members=members,
        pet=pet,
        streak_info=streak_info,
    )
    all_items = state_before["daily"] + state_before["weekly"] + state_before["milestones"]
    items_by_key = {item["key"]: item for item in all_items}

    if quest_keys is not None:
        if len(quest_keys) == 1:
            q_key = quest_keys[0]
            target_item = items_by_key.get(q_key)
            if target_item is None:
                raise ValueError("Задание не найдено")
            if target_item["claimed"]:
                raise ValueError("Награда за это задание уже забрана")
            if not target_item["completed"]:
                raise ValueError("Задание ещё не выполнено")
            to_claim = [target_item]
        else:
            to_claim = [items_by_key[k] for k in quest_keys if k in items_by_key and items_by_key[k]["can_claim"]]
    else:
        to_claim = [item for item in all_items if item["can_claim"]]

    if not to_claim:
        raise ValueError("Сейчас нет готовых наград для получения")

    total_xp = 0
    freezes_added = 0
    claimed_titles: list[str] = []

    for item in to_claim:
        freeze_will_award = bool(item["freeze_bonus"] and pet.freezes_remaining < MAX_FREEZES_PER_COUPLE)
        ins_res = await db.execute(
            mysql_insert(QuestClaim)
            .values(
                couple_id=couple.id,
                quest_key=item["key"],
                period_key=item["period_key"],
                claimed_by_user_id=current_user.id,
                xp_awarded=item["xp"],
                species_awarded=active_prog.species,
                freeze_awarded=freeze_will_award,
            )
            .prefix_with("IGNORE")
        )
        if ins_res.rowcount == 1:
            total_xp += int(item["xp"])
            claimed_titles.append(item["title"])
            if freeze_will_award and pet.freezes_remaining < MAX_FREEZES_PER_COUPLE:
                pet.freezes_remaining = min(MAX_FREEZES_PER_COUPLE, pet.freezes_remaining + 1)
                freezes_added += 1

    if total_xp == 0 and freezes_added == 0:
        raise ValueError("Награда уже была забрана")

    xp_result = await award_active_pet_xp(db, pet, total_xp, active_prog=active_prog)
    await db.commit()

    pet_state = await serialize_pet_state(
        db, couple, current_user, members=members, pet=pet, streak_info=streak_info
    )
    quests_after = await evaluate_quests_state(
        db, couple, current_user, members=members, pet=pet, streak_info=streak_info
    )

    partner = next((m for m in members if m.id != current_user.id), None)
    return {
        "pet": pet_state,
        "quests": quests_after,
        "reward": {
            "xp_gained": xp_result["xp_gained"],
            "claimed_count": len(claimed_titles),
            "claimed_titles": claimed_titles,
            "freezes_added": freezes_added,
            "leveled_up": xp_result["leveled_up"],
            "evolved": xp_result["evolved"],
            "new_level": xp_result["new_level"],
            "new_stage_label": xp_result["new_stage_label"],
            "species_label": xp_result["species_label"],
        },
        "partner_telegram_id": partner.telegram_id if partner else None,
    }

