"""Match-3 mini-game 'Угощения для питомца': 60 looping levels, per-user progress, daily XP cap & Duet Bonus."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import (
    Couple,
    Match3DailyDuet,
    Match3DailyPlay,
    Match3UserProgress,
    User,
)
from app.services.couple_service import get_space_members
from app.services.pet_logic import (
    award_active_pet_xp,
    get_or_create_pet,
    get_or_create_species_progress,
    serialize_pet_state,
)

MATCH3_TOTAL_LEVELS = 60
MATCH3_DAILY_REWARD_CAP = 3
MATCH3_XP_PER_LEVEL = 10
MATCH3_DUET_BONUS_XP = 15

TREAT_CATALOG: list[dict[str, str]] = [
    {"id": 0, "key": "berry", "label": "Клубничка", "image_url": "/static/assets/treats/berry.webp", "color": "#E26674"},
    {"id": 1, "key": "honey", "label": "Медовое печенье", "image_url": "/static/assets/treats/honey.webp", "color": "#E5A53D"},
    {"id": 2, "key": "apple", "label": "Яблочко", "image_url": "/static/assets/treats/apple.webp", "color": "#5EAD72"},
    {"id": 3, "key": "milk", "label": "Молочко", "image_url": "/static/assets/treats/milk.webp", "color": "#64A7D8"},
    {"id": 4, "key": "candy", "label": "Конфетка", "image_url": "/static/assets/treats/candy.webp", "color": "#A77ED9"},
    {"id": 5, "key": "acorn", "label": "Орешек", "image_url": "/static/assets/treats/acorn.webp", "color": "#B87E52"},
]

CHAPTER_NAMES: list[tuple[int, int, str]] = [
    (1, 10, "Солнечная полянка"),
    (11, 20, "Уютная пекарня"),
    (21, 30, "Ягодный сад"),
    (31, 40, "Снежная веранда"),
    (41, 50, "Звёздная кофейня"),
    (51, 60, "Праздничный стол"),
]


def _chapter_title(level_num: int) -> str:
    for lo, hi, title in CHAPTER_NAMES:
        if lo <= level_num <= hi:
            return title
    return "Угощения"


def _make_board_layout(size: int, pattern: str) -> list[list[int]]:
    """Generate a playable board mask (1 = active cell, 0 = cutout)."""
    mask = [[1 for _ in range(size)] for _ in range(size)]
    if pattern == "corners":
        mask[0][0] = mask[0][size - 1] = mask[size - 1][0] = mask[size - 1][size - 1] = 0
    elif pattern == "heart" and size >= 6:
        # Soft cozy heart silhouette
        mask[0][0] = mask[0][size - 1] = 0
        mask[0][size // 2] = 0
        mask[size - 1][0] = mask[size - 1][1] = 0
        mask[size - 1][size - 1] = mask[size - 1][size - 2] = 0
        if size >= 7:
            mask[size - 2][0] = mask[size - 2][size - 1] = 0
    elif pattern == "diamond" and size >= 7:
        for r, c in ((0, 0), (0, 1), (1, 0), (0, 5), (0, 6), (1, 6), (5, 0), (6, 0), (6, 1), (5, 6), (6, 5), (6, 6)):
            mask[r][c] = 0
    elif pattern == "ribbon" and size >= 7:
        mask[0][3] = mask[6][3] = mask[3][0] = mask[3][6] = 0
    return mask


def _make_ice_map(size: int, mask: list[list[int]], ice_pattern: str, layers: int = 1) -> list[list[int]]:
    """Generate frost/ice obstacle layer (0 = clear, 1 = thin ice, 2 = thick ice)."""
    ice = [[0 for _ in range(size)] for _ in range(size)]
    if ice_pattern == "none" or layers <= 0:
        return ice

    mid = size // 2
    if ice_pattern == "center_4":
        coords = [(mid - 1, mid - 1), (mid - 1, mid), (mid, mid - 1), (mid, mid)]
    elif ice_pattern == "center_band":
        coords = [(mid, c) for c in range(1, size - 1)]
    elif ice_pattern == "two_rows":
        coords = [(r, c) for r in (mid - 1, mid + 1) for c in range(1, size - 1)]
    elif ice_pattern == "plus":
        coords = [(mid, c) for c in range(1, size - 1)] + [(r, mid) for r in range(1, size - 1)]
    elif ice_pattern == "checker_mid":
        coords = [
            (r, c)
            for r in range(1, size - 1)
            for c in range(1, size - 1)
            if (r + c) % 2 == 0
        ]
    elif ice_pattern == "frame_inner":
        coords = [
            (r, c)
            for r in range(1, size - 1)
            for c in range(1, size - 1)
            if r in (1, size - 2) or c in (1, size - 2)
        ]
    elif ice_pattern == "bottom_strip":
        coords = [(r, c) for r in (size - 2, size - 1) for c in range(size)]
    else:
        coords = []

    for r, c in coords:
        if 0 <= r < size and 0 <= c < size and mask[r][c] == 1:
            ice[r][c] = layers
    return ice


def build_match3_level_config(level_num: int, cycle: int = 1) -> dict[str, Any]:
    """Return balanced, deterministic level definition for level 1..60 (and looping cycle >= 1)."""
    lvl = max(1, min(MATCH3_TOTAL_LEVELS, int(level_num)))
    cyc = max(1, int(cycle))
    # Gentle bonus challenge on subsequent cycles without making levels unfair
    cycle_bump = min(6, (cyc - 1) * 2)

    if lvl <= 9:
        size = 6
        treat_count = 4 if lvl <= 4 else 5
    elif lvl <= 30:
        size = 7
        treat_count = 5
    else:
        size = 7
        treat_count = 6

    # Board shape variety (special shapes on milestone levels)
    if lvl in (10, 30, 50, 60):
        board_pattern = "heart"
    elif lvl in (20, 40):
        board_pattern = "diamond"
    elif lvl in (15, 25, 35, 45, 55):
        board_pattern = "corners"
    elif lvl in (18, 38, 48):
        board_pattern = "ribbon"
    else:
        board_pattern = "full"

    mask = _make_board_layout(size, board_pattern)

    # Ice obstacle variety starting at Level 5, double-layer ice from Level 26
    ice_pattern = "none"
    ice_layers = 0
    if lvl >= 5:
        mod = lvl % 6
        if lvl in (5, 7, 9):
            ice_pattern, ice_layers = "center_4", 1
        elif lvl in (6, 8):
            ice_pattern, ice_layers = "none", 0
        elif lvl == 10:
            ice_pattern, ice_layers = "center_band", 1
        elif 11 <= lvl <= 25:
            patterns = ["none", "center_band", "center_4", "plus", "bottom_strip", "checker_mid"]
            ice_pattern = patterns[mod]
            ice_layers = 1 if ice_pattern != "none" else 0
        elif 26 <= lvl <= 45:
            patterns = ["center_band", "plus", "two_rows", "checker_mid", "frame_inner", "bottom_strip"]
            ice_pattern = patterns[mod]
            # Avoid double-layer ice on wide 14-16 cell patterns (frame_inner / bottom_strip)
            ice_layers = 2 if (lvl % 3 == 0 and ice_pattern not in ("frame_inner", "bottom_strip")) else 1
        else:
            patterns = ["plus", "two_rows", "checker_mid", "frame_inner", "bottom_strip", "center_band"]
            ice_pattern = patterns[mod]
            ice_layers = 2 if (lvl % 2 == 0 and ice_pattern not in ("frame_inner", "bottom_strip")) else 1

    ice_map = _make_ice_map(size, mask, ice_pattern, ice_layers)
    # Never leave double-layer ice on hard-to-reach 2-neighbor edge/corner cells (e.g. heart tips)
    if ice_layers >= 2:
        for r in range(size):
            for c in range(size):
                if ice_map[r][c] >= 2:
                    neighbors = sum(
                        1
                        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1))
                        if 0 <= r + dr < size and 0 <= c + dc < size and mask[r + dr][c + dc] == 1
                    )
                    if neighbors <= 2:
                        ice_map[r][c] = 1
    ice_cells = sum(1 for row in ice_map for v in row if v > 0)

    # Build goals: mix of treat collection and ice melting
    goals: list[dict[str, Any]] = []
    if ice_cells > 0:
        goals.append({"type": "ice", "target": ice_cells, "label": "Льдинки"})

    # Pick 1 or 2 treats deterministically per level
    t1 = (lvl * 2 - 1) % treat_count
    t2 = (t1 + 2) % treat_count
    t3 = (t1 + 4) % treat_count

    if lvl <= 4:
        base_amt = 10 + lvl * 2 + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": base_amt})
        if lvl >= 3:
            goals.append({"type": "treat", "treat_id": t2, "target": 10 + cycle_bump})
        moves = 18 + (lvl % 2) * 2
    elif lvl <= 10:
        amt1 = 12 + (lvl - 4) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if ice_cells == 0:
            goals.append({"type": "treat", "treat_id": t2, "target": amt1})
        moves = 20 if ice_cells > 0 else 19
    elif lvl <= 25:
        amt1 = 14 + (lvl - 10) // 2 + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if ice_cells <= 6:
            goals.append({"type": "treat", "treat_id": t2, "target": max(12, amt1 - 2)})
        moves = 21 + (2 if ice_cells >= 9 else 0)
    elif lvl <= 45:
        amt1 = 15 + (lvl - 25) // 3 + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if ice_layers == 1:
            goals.append({"type": "treat", "treat_id": t2, "target": max(13, amt1 - 2)})
        moves = 23 + (3 if ice_layers == 2 else 0)
    else:
        amt1 = 16 + (lvl - 45) // 3 + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if lvl == 60 or ice_layers == 1:
            goals.append({"type": "treat", "treat_id": t2, "target": max(14, amt1 - 2)})
        if lvl in (54, 58, 60) and ice_cells <= 10:
            goals.append({"type": "treat", "treat_id": t3, "target": 12 + cycle_bump})
        moves = 25 + (3 if ice_layers == 2 else 0)

    # Extra generous +2 moves on Cycle 2+ to keep it cozy
    if cyc >= 2:
        moves += 2

    target_score = 450 + lvl * 28 + (ice_cells * 35)

    return {
        "level": lvl,
        "cycle": cyc,
        "total_levels": MATCH3_TOTAL_LEVELS,
        "chapter": _chapter_title(lvl),
        "size": size,
        "treat_count": treat_count,
        "moves": moves,
        "target_score": target_score,
        "board_pattern": board_pattern,
        "mask": mask,
        "ice": ice_map,
        "goals": goals,
    }


async def _get_or_create_user_progress(
    db: AsyncSession,
    couple_id: int,
    user_id: int,
    for_update: bool = False,
) -> Match3UserProgress:
    q = select(Match3UserProgress).where(
        Match3UserProgress.couple_id == couple_id,
        Match3UserProgress.user_id == user_id,
    )
    if for_update:
        q = q.with_for_update()
    res = await db.execute(q)
    prog = res.scalar_one_or_none()
    if prog is not None:
        return prog

    await db.execute(
        mysql_insert(Match3UserProgress)
        .values(
            couple_id=couple_id,
            user_id=user_id,
            current_level=1,
            cycle=1,
            total_completed=0,
            best_score=0,
        )
        .prefix_with("IGNORE")
    )
    await db.flush()
    q2 = select(Match3UserProgress).where(
        Match3UserProgress.couple_id == couple_id,
        Match3UserProgress.user_id == user_id,
    )
    if for_update:
        q2 = q2.with_for_update()
    return (await db.execute(q2)).scalar_one()


async def build_match3_summary(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
) -> dict[str, Any]:
    """Lightweight summary for /api/me bootstrap and pet card badge (2 small indexed queries)."""
    today = settings.today_local()
    if members is None:
        members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)

    prog_res = await db.execute(
        select(Match3UserProgress).where(
            Match3UserProgress.couple_id == couple.id,
            Match3UserProgress.user_id == current_user.id,
        )
    )
    prog = prog_res.scalar_one_or_none()
    cur_level = int(prog.current_level) if prog else 1
    cur_cycle = int(prog.cycle) if prog else 1
    total_completed = int(prog.total_completed) if prog else 0
    best_score = int(prog.best_score) if prog else 0

    daily_res = await db.execute(
        select(Match3DailyPlay).where(
            Match3DailyPlay.couple_id == couple.id,
            Match3DailyPlay.play_date == today,
        )
    )
    daily_rows = list(daily_res.scalars().all())
    by_user = {r.user_id: r for r in daily_rows}
    rewarded_today = sum(int(r.xp_awarded_levels) for r in daily_rows)

    my_daily = by_user.get(current_user.id)
    partner_daily = by_user.get(partner.id) if partner else None
    my_played_today = bool(my_daily and my_daily.levels_completed > 0)
    partner_played_today = bool(partner_daily and partner_daily.levels_completed > 0)

    duet_res = await db.execute(
        select(Match3DailyDuet.bonus_awarded).where(
            Match3DailyDuet.couple_id == couple.id,
            Match3DailyDuet.play_date == today,
        )
    )
    duet_done = bool(duet_res.scalar_one_or_none())

    return {
        "current_level": cur_level,
        "cycle": cur_cycle,
        "total_levels": MATCH3_TOTAL_LEVELS,
        "total_completed": total_completed,
        "best_score": best_score,
        "rewarded_today": min(MATCH3_DAILY_REWARD_CAP, rewarded_today),
        "rewarded_cap": MATCH3_DAILY_REWARD_CAP,
        "xp_per_level": MATCH3_XP_PER_LEVEL,
        "duet_bonus_xp": MATCH3_DUET_BONUS_XP,
        "my_played_today": my_played_today,
        "partner_played_today": partner_played_today,
        "duet_done": duet_done,
        "has_partner": partner is not None,
        "partner_name": partner.display_name if partner else None,
    }


async def get_match3_state(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    members: list[User] | None = None,
) -> dict[str, Any]:
    """Full Match-3 state including current level board config and treats catalog."""
    summary = await build_match3_summary(db, couple, current_user, members=members)
    # Also fetch partner's progress for friendly display
    if members is None:
        members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    partner_level = 1
    partner_cycle = 1
    if partner is not None:
        p_res = await db.execute(
            select(Match3UserProgress).where(
                Match3UserProgress.couple_id == couple.id,
                Match3UserProgress.user_id == partner.id,
            )
        )
        p_prog = p_res.scalar_one_or_none()
        if p_prog:
            partner_level = int(p_prog.current_level)
            partner_cycle = int(p_prog.cycle)

    level_config = build_match3_level_config(summary["current_level"], summary["cycle"])
    return {
        **summary,
        "partner_level": partner_level,
        "partner_cycle": partner_cycle,
        "treats": TREAT_CATALOG,
        "level_config": level_config,
    }


async def complete_match3_level(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    level: int,
    cycle: int,
    score: int,
    moves_left: int,
    stars: int,
) -> dict[str, Any]:
    """Record completion of current Match-3 level, advance 1..60 loop, and grant daily XP / Duet Bonus."""
    today = settings.today_local()

    # Lock Pet row first to serialize daily cap & duet bonus checks across both partners
    pet = await get_or_create_pet(db, couple.id, for_update=True)
    active_prog = await get_or_create_species_progress(db, pet, pet.species, for_update=True)
    user_prog = await _get_or_create_user_progress(db, couple.id, current_user.id, for_update=True)

    # Idempotency guard: if a flaky mobile retry sends an already-advanced level, return clean state
    if int(level) != int(user_prog.current_level) or int(cycle) != int(user_prog.cycle):
        raise ValueError("Этот уровень уже пройден — загружаем следующий!")

    clean_score = max(0, min(500000, int(score)))
    clean_stars = max(1, min(3, int(stars)))

    # Advance personal 1..60 looping level progression
    cycle_completed = False
    if user_prog.current_level >= MATCH3_TOTAL_LEVELS:
        user_prog.current_level = 1
        user_prog.cycle += 1
        cycle_completed = True
    else:
        user_prog.current_level += 1
    user_prog.total_completed += 1
    if clean_score > user_prog.best_score:
        user_prog.best_score = clean_score

    # Ensure daily play row for current_user
    await db.execute(
        mysql_insert(Match3DailyPlay)
        .values(
            couple_id=couple.id,
            user_id=current_user.id,
            play_date=today,
            levels_completed=0,
            xp_awarded_levels=0,
        )
        .prefix_with("IGNORE")
    )
    daily_res = await db.execute(
        select(Match3DailyPlay)
        .where(
            Match3DailyPlay.couple_id == couple.id,
            Match3DailyPlay.play_date == today,
        )
        .with_for_update()
    )
    daily_rows = list(daily_res.scalars().all())
    by_user = {r.user_id: r for r in daily_rows}
    my_daily = by_user[current_user.id]

    space_rewarded_today = sum(int(r.xp_awarded_levels) for r in daily_rows)
    level_xp = 0
    if space_rewarded_today < MATCH3_DAILY_REWARD_CAP:
        level_xp = MATCH3_XP_PER_LEVEL
        my_daily.xp_awarded_levels += 1

    my_daily.levels_completed += 1

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    partner_daily = by_user.get(partner.id) if partner else None
    partner_played = bool(partner_daily and partner_daily.levels_completed > 0)

    duet_xp = 0
    duet_completed_now = False
    if partner is not None and partner_played and my_daily.levels_completed > 0:
        await db.execute(
            mysql_insert(Match3DailyDuet)
            .values(couple_id=couple.id, play_date=today, bonus_awarded=False)
            .prefix_with("IGNORE")
        )
        duet_res = await db.execute(
            select(Match3DailyDuet)
            .where(
                Match3DailyDuet.couple_id == couple.id,
                Match3DailyDuet.play_date == today,
            )
            .with_for_update()
        )
        duet_row = duet_res.scalar_one()
        if not duet_row.bonus_awarded:
            duet_row.bonus_awarded = True
            duet_row.awarded_at = datetime.utcnow()
            duet_xp = MATCH3_DUET_BONUS_XP
            duet_completed_now = True

    total_xp = level_xp + duet_xp
    xp_result = await award_active_pet_xp(db, pet, total_xp, active_prog=active_prog)
    await db.commit()

    pet_state = await serialize_pet_state(db, couple, current_user, members=members, pet=pet)
    game_state = await get_match3_state(db, couple, current_user, members=members)

    return {
        "game": game_state,
        "pet": pet_state,
        "reward": {
            "level_xp": level_xp,
            "duet_xp": duet_xp,
            "total_xp": xp_result["xp_gained"],
            "duet_completed_now": duet_completed_now,
            "cycle_completed": cycle_completed,
            "stars": clean_stars,
            "moves_left": max(0, int(moves_left)),
            "leveled_up": xp_result["leveled_up"],
            "evolved": xp_result["evolved"],
            "new_level": xp_result["new_level"],
            "new_stage_label": xp_result["new_stage_label"],
            "species_label": xp_result["species_label"],
        },
        "partner_telegram_id": partner.telegram_id if partner else None,
    }
