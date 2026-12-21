"""Match-3 mini-game 'Угощения для питомца': 100 looping levels with progressive difficulty, per-user progress, daily XP cap & Duet Bonus."""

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

MATCH3_TOTAL_LEVELS = 100
MATCH3_DAILY_REWARD_CAP = 3
MATCH3_XP_PER_LEVEL = 10
MATCH3_DUET_BONUS_XP = 15

MATCH3_DAILY_TOOL_LIMITS: dict[str, int] = {
    "mallet": 1,
    "shuffle": 2,
    "hint": 3,
}

_TOOL_FIELD_MAP: dict[str, str] = {
    "mallet": "mallet_used",
    "shuffle": "shuffle_used",
    "hint": "hint_used",
}

_TOOL_DEPLETED_MSG: dict[str, str] = {
    "mallet": "Молоточек на сегодня уже потрачен — новый появится завтра в 00:00.",
    "shuffle": "Перемешивания на сегодня закончились — обновятся завтра в 00:00.",
    "hint": "Подсказки на сегодня закончились — обновятся завтра в 00:00.",
}


def _serialize_daily_tools(daily_row: Match3DailyPlay | None) -> dict[str, dict[str, int]]:
    out: dict[str, dict[str, int]] = {}
    for key, limit in MATCH3_DAILY_TOOL_LIMITS.items():
        field = _TOOL_FIELD_MAP[key]
        used = int(getattr(daily_row, field, 0) or 0) if daily_row is not None else 0
        out[key] = {
            "remaining": max(0, limit - used),
            "limit": limit,
            "used": used,
        }
    return out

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
    (61, 70, "Хрустальная оранжерея"),
    (71, 80, "Карамельный замок"),
    (81, 90, "Северное сияние"),
    (91, 100, "Королевский пир"),
]


def _chapter_title(level_num: int) -> str:
    for lo, hi, title in CHAPTER_NAMES:
        if lo <= level_num <= hi:
            return title
    return "Угощения"


def _make_board_layout(size: int, pattern: str) -> list[list[int]]:
    """Generate a symmetric playable board mask (1 = active cell, 0 = cutout) for sizes 6, 7, 8."""
    mask = [[1 for _ in range(size)] for _ in range(size)]
    n = size
    mid = n // 2

    if pattern == "corners":
        for r, c in ((0, 0), (0, n - 1), (n - 1, 0), (n - 1, n - 1)):
            mask[r][c] = 0
    elif pattern == "heart" and n >= 6:
        mask[0][0] = mask[0][n - 1] = 0
        if n % 2 == 1:
            mask[0][mid] = 0
        elif n >= 8:
            mask[0][mid - 1] = mask[0][mid] = 0
        mask[n - 1][0] = mask[n - 1][1] = 0
        mask[n - 1][n - 1] = mask[n - 1][n - 2] = 0
        if n >= 7:
            mask[n - 2][0] = mask[n - 2][n - 1] = 0
        if n >= 8:
            mask[n - 1][2] = mask[n - 1][n - 3] = 0
            mask[n - 2][1] = mask[n - 2][n - 2] = 0
            mask[n - 3][0] = mask[n - 3][n - 1] = 0
    elif pattern == "diamond" and n >= 7:
        for r, c in (
            (0, 0), (0, 1), (1, 0),
            (0, n - 2), (0, n - 1), (1, n - 1),
            (n - 2, 0), (n - 1, 0), (n - 1, 1),
            (n - 2, n - 1), (n - 1, n - 2), (n - 1, n - 1),
        ):
            mask[r][c] = 0
    elif pattern == "ribbon" and n >= 7:
        if n % 2 == 1:
            for r, c in ((0, mid), (n - 1, mid), (mid, 0), (mid, n - 1)):
                mask[r][c] = 0
        else:
            for r, c in (
                (0, mid - 1), (0, mid),
                (n - 1, mid - 1), (n - 1, mid),
                (mid - 1, 0), (mid, 0),
                (mid - 1, n - 1), (mid, n - 1),
            ):
                mask[r][c] = 0
    elif pattern == "hourglass" and n >= 7:
        if n % 2 == 1:
            for r in (mid - 1, mid, mid + 1):
                mask[r][0] = mask[r][n - 1] = 0
        else:
            for r, c in (
                (mid - 1, 0), (mid, 0), (mid - 1, n - 1), (mid, n - 1),
                (0, 0), (0, n - 1), (n - 1, 0), (n - 1, n - 1),
            ):
                mask[r][c] = 0
    elif pattern == "arch" and n >= 7:
        mask[0][0] = mask[0][n - 1] = 0
        if n % 2 == 1:
            for c in (mid - 1, mid, mid + 1):
                mask[n - 1][c] = 0
        else:
            for r in (n - 2, n - 1):
                mask[r][mid - 1] = mask[r][mid] = 0
    elif pattern == "center_hole" and n >= 7:
        if n % 2 == 1:
            mask[mid][mid] = 0
        else:
            for r in (mid - 1, mid):
                for c in (mid - 1, mid):
                    mask[r][c] = 0
    return mask


def _make_ice_map(
    size: int,
    mask: list[list[int]],
    ice_pattern: str,
    layers: int = 1,
    core_layers: int | None = None,
) -> list[list[int]]:
    """Generate frost/ice obstacle layer (0 = clear, 1 = thin ice, 2 = thick ice, plus mixed-layer cores)."""
    ice = [[0 for _ in range(size)] for _ in range(size)]
    if ice_pattern == "none" or layers <= 0:
        return ice

    n = size
    mid = n // 2
    base_layer = max(1, min(2, layers))
    inner_layer = max(base_layer, min(2, core_layers)) if core_layers is not None else base_layer

    def paint(coords: list[tuple[int, int]], lvl_val: int) -> None:
        for r, c in coords:
            if 0 <= r < n and 0 <= c < n and mask[r][c] == 1:
                ice[r][c] = max(ice[r][c], lvl_val)

    if ice_pattern == "center_4":
        r0 = mid - 1
        c0 = mid - 1
        paint([(r0, c0), (r0, c0 + 1), (r0 + 1, c0), (r0 + 1, c0 + 1)], base_layer)
    elif ice_pattern == "center_band":
        paint([(mid, c) for c in range(1, n - 1)], base_layer)
    elif ice_pattern == "two_rows":
        rows = (mid - 1, mid + 1) if n <= 7 else (2, n - 3)
        paint([(r, c) for r in rows for c in range(1, n - 1)], base_layer)
    elif ice_pattern == "plus":
        cols = [mid] if n % 2 == 1 else [mid - 1, mid]
        rows = [mid] if n % 2 == 1 else [mid - 1, mid]
        coords = [(r, c) for r in rows for c in range(1, n - 1)] + [(r, c) for r in range(1, n - 1) for c in cols]
        paint(coords, base_layer)
    elif ice_pattern == "x_cross":
        coords = [(i, i) for i in range(1, n - 1)] + [(i, n - 1 - i) for i in range(1, n - 1)]
        paint(coords, base_layer)
    elif ice_pattern == "twin_pillars":
        coords = [(r, c) for r in range(1, n - 1) for c in (1, n - 2)]
        paint(coords, base_layer)
    elif ice_pattern == "checker_mid":
        coords = [(r, c) for r in range(1, n - 1) for c in range(1, n - 1) if (r + c) % 2 == 0]
        paint(coords, base_layer)
    elif ice_pattern == "frame_inner":
        coords = [
            (r, c)
            for r in range(1, n - 1)
            for c in range(1, n - 1)
            if r in (1, n - 2) or c in (1, n - 2)
        ]
        paint(coords, base_layer)
    elif ice_pattern == "bottom_strip":
        c_lo = 1 if n >= 8 else 0
        c_hi = n - 1 if n >= 8 else n
        coords = [(r, c) for r in (n - 2, n - 1) for c in range(c_lo, c_hi)]
        paint(coords, base_layer)
    elif ice_pattern == "fortress":
        # Cozy 1-layer outer moat around a 2-layer inner frost core
        core_lo = 2
        core_hi = n - 2
        core_coords = [(r, c) for r in range(core_lo, core_hi) for c in range(core_lo, core_hi)]
        moat_coords = (
            [(1, c) for c in range(core_lo, core_hi)]
            + [(n - 2, c) for c in range(core_lo, core_hi)]
            + [(r, 1) for r in range(core_lo, core_hi)]
            + [(r, n - 2) for r in range(core_lo, core_hi)]
        )
        paint(moat_coords, 1)
        paint(core_coords, inner_layer)
    elif ice_pattern == "double_ring":
        ring_coords = [
            (r, c)
            for r in range(1, n - 1)
            for c in range(1, n - 1)
            if r in (1, n - 2) or c in (1, n - 2)
        ]
        if n % 2 == 1:
            core_coords = [(r, c) for r in range(mid - 1, mid + 2) for c in range(mid - 1, mid + 2)]
        else:
            # Symmetric 12-cell core on 8x8 (2x2 center + 4 twin arms around it)
            core_coords = [
                (r, c)
                for r in range(mid - 2, mid + 2)
                for c in range(mid - 2, mid + 2)
                if not (r in (mid - 2, mid + 1) and c in (mid - 2, mid + 1))
            ]
        paint(ring_coords, 1)
        paint(core_coords, inner_layer)
    elif ice_pattern == "full_frost":
        inner_all = [(r, c) for r in range(1, n - 1) for c in range(1, n - 1)]
        paint(inner_all, 1)
        if inner_layer >= 2:
            if n % 2 == 1:
                paint([(r, c) for r in range(mid - 1, mid + 2) for c in range(mid - 1, mid + 2)], 2)
            else:
                paint(
                    [
                        (r, c)
                        for r in range(mid - 2, mid + 2)
                        for c in range(mid - 2, mid + 2)
                        if not (r in (mid - 2, mid + 1) and c in (mid - 2, mid + 1))
                    ],
                    2,
                )

    return ice


def _make_lock_map(
    size: int,
    mask: list[list[int]],
    ice_map: list[list[int]],
    lock_pattern: str,
) -> list[list[int]]:
    """Generate immovable padlock cells (0 = unlocked, 1 = locked).

    Strict fairness guarantees:
    - Never overlaps with ice (ice_map[r][c] == 0)
    - Never sits on a 2-neighbor corner/dead-end (neighbors >= 3)
    - Always lies on at least one contiguous 3-cell horizontal or vertical playable run
      so the player can always match 3 with it even without boosters.
    """
    locks = [[0 for _ in range(size)] for _ in range(size)]
    if lock_pattern == "none":
        return locks

    n = size
    mid = n // 2

    def is_fair_lock_cell(r: int, c: int) -> bool:
        if not (0 <= r < n and 0 <= c < n):
            return False
        if mask[r][c] != 1 or ice_map[r][c] > 0:
            return False
        neighbors = sum(
            1
            for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1))
            if 0 <= r + dr < n and 0 <= c + dc < n and mask[r + dr][c + dc] == 1
        )
        if neighbors < 3:
            return False
        # Must belong to a contiguous horizontal OR vertical run of >= 3 playable cells
        h_run = 1
        cc = c - 1
        while cc >= 0 and mask[r][cc] == 1:
            h_run += 1
            cc -= 1
        cc = c + 1
        while cc < n and mask[r][cc] == 1:
            h_run += 1
            cc += 1
        v_run = 1
        rr = r - 1
        while rr >= 0 and mask[rr][c] == 1:
            v_run += 1
            rr -= 1
        rr = r + 1
        while rr < n and mask[rr][c] == 1:
            v_run += 1
            rr += 1
        return h_run >= 3 or v_run >= 3

    def try_place_pairs(candidate_pairs: list[tuple[tuple[int, int], tuple[int, int]]], max_locks: int) -> None:
        placed = 0
        for (r1, c1), (r2, c2) in candidate_pairs:
            if placed + 2 > max_locks:
                return
            if (r1, c1) == (r2, c2):
                continue
            if (
                locks[r1][c1] == 0
                and locks[r2][c2] == 0
                and is_fair_lock_cell(r1, c1)
                and is_fair_lock_cell(r2, c2)
            ):
                locks[r1][c1] = 1
                locks[r2][c2] = 1
                placed += 2

    # All candidate pairs are strictly left-right mirror symmetric!
    p_outer_top = ((0, 2), (0, n - 3))
    p_outer_bot = ((n - 1, 2), (n - 1, n - 3))
    p_outer_up_lr = ((2, 0), (2, n - 1))
    p_outer_mid_lr = ((mid - 1, 0), (mid - 1, n - 1)) if n % 2 == 0 else ((mid, 0), (mid, n - 1))
    p_outer_dn_lr = ((n - 3, 0), (n - 3, n - 1))
    p_inner_top = ((1, 1), (1, n - 2))
    p_inner_bot = ((n - 2, 1), (n - 2, n - 2))
    p_inner_mid = ((mid, 1), (mid, n - 2))
    p_inner_up = ((2, 1), (2, n - 2))

    if lock_pattern == "pair_mid":
        try_place_pairs([p_inner_mid, p_outer_top, p_outer_mid_lr, p_outer_up_lr], 2)
    elif lock_pattern == "corners_4":
        try_place_pairs([p_inner_top, p_inner_bot, p_outer_top, p_outer_bot, p_outer_up_lr, p_outer_mid_lr], 4)
    elif lock_pattern == "side_4":
        try_place_pairs([p_inner_mid, p_outer_top, p_outer_bot, p_outer_up_lr, p_outer_mid_lr, p_inner_up], 4)
    elif lock_pattern == "outer_gates_4":
        try_place_pairs([p_outer_top, p_outer_bot, p_outer_up_lr, p_outer_mid_lr, p_outer_dn_lr, p_inner_top], 4)
    elif lock_pattern == "six_gates":
        try_place_pairs([p_outer_top, p_outer_bot, p_outer_up_lr, p_outer_mid_lr, p_outer_dn_lr, p_inner_top, p_inner_bot], 6)
    elif lock_pattern == "eight_vault":
        try_place_pairs([p_outer_top, p_outer_bot, p_outer_up_lr, p_outer_dn_lr, p_outer_mid_lr, p_inner_top, p_inner_bot], 8)

    return locks


def build_match3_level_config(level_num: int, cycle: int = 1) -> dict[str, Any]:
    """Return balanced, deterministic level definition for level 1..100 with smooth difficulty scaling."""
    lvl = max(1, min(MATCH3_TOTAL_LEVELS, int(level_num)))
    cyc = max(1, int(cycle))
    tier = (lvl - 1) // 10  # 0..9 across 10 chapters
    pos = (lvl - 1) % 10    # 0..9 inside chapter (9 = chapter finale)
    is_boss = pos == 9

    # Gentle bonus challenge on subsequent cycles (Круг 2, Круг 3...)
    cycle_bump = min(8, (cyc - 1) * 2)

    # 1) Progressive board size & treat variety
    if lvl <= 10:
        size = 6
        treat_count = 4 if lvl <= 4 else 5
    elif lvl <= 30:
        size = 7
        treat_count = 5
    elif lvl <= 70:
        size = 7
        treat_count = 6
    else:
        size = 8
        treat_count = 6

    # 2) Progressive board silhouettes (classic full boards + shaped milestones)
    if lvl in (10, 30, 50, 70, 100):
        board_pattern = "heart"
    elif lvl in (20, 60, 80):
        board_pattern = "diamond"
    elif lvl in (40, 90):
        board_pattern = "center_hole"
    elif pos == 4 and lvl >= 15:
        board_pattern = "corners" if tier % 2 == 1 else "hourglass"
    elif pos == 7 and lvl >= 18:
        board_pattern = "ribbon" if tier % 2 == 1 else "arch"
    elif pos == 2 and lvl >= 43:
        board_pattern = "center_hole" if tier % 2 == 0 else "corners"
    else:
        board_pattern = "full"

    mask = _make_board_layout(size, board_pattern)

    # 3) Progressive ice obstacles across 10 tiers
    ice_pattern = "none"
    ice_layers = 0
    core_layers: int | None = None

    if lvl >= 5:
        if lvl in (5, 7, 9):
            ice_pattern, ice_layers = "center_4", 1
        elif lvl in (6, 8):
            ice_pattern, ice_layers = "none", 0
        elif lvl == 10:
            ice_pattern, ice_layers = "center_band", 1
        elif lvl <= 20:
            patterns = ["none", "center_4", "center_band", "x_cross", "plus", "none", "bottom_strip", "checker_mid", "two_rows", "plus"]
            ice_pattern = patterns[pos]
            ice_layers = 1 if ice_pattern != "none" else 0
        elif lvl <= 30:
            patterns = ["center_band", "x_cross", "plus", "center_4", "two_rows", "checker_mid", "center_band", "bottom_strip", "frame_inner", "plus"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (3, 6, 9) else 1
        elif lvl <= 40:
            patterns = ["center_band", "x_cross", "two_rows", "twin_pillars", "plus", "checker_mid", "bottom_strip", "frame_inner", "two_rows", "fortress"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (2, 4, 8) else 1
            if ice_pattern == "fortress":
                ice_layers, core_layers = 1, 2
        elif lvl <= 50:
            patterns = ["x_cross", "twin_pillars", "two_rows", "fortress", "checker_mid", "plus", "bottom_strip", "frame_inner", "double_ring", "fortress"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (1, 5) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring") else None
        elif lvl <= 60:
            patterns = ["two_rows", "twin_pillars", "fortress", "checker_mid", "x_cross", "double_ring", "bottom_strip", "frame_inner", "fortress", "double_ring"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (0, 4) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring") else None
        elif lvl <= 70:
            patterns = ["twin_pillars", "fortress", "two_rows", "double_ring", "checker_mid", "fortress", "frame_inner", "double_ring", "full_frost", "double_ring"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (0, 2) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring", "full_frost") else None
        elif lvl <= 80:
            patterns = ["center_band", "plus", "twin_pillars", "x_cross", "fortress", "two_rows", "checker_mid", "double_ring", "fortress", "double_ring"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (1, 3, 5) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring") else None
        elif lvl <= 90:
            patterns = ["twin_pillars", "fortress", "two_rows", "checker_mid", "double_ring", "x_cross", "fortress", "frame_inner", "full_frost", "double_ring"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (0, 2, 5) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring", "full_frost") else None
        else:
            patterns = ["fortress", "two_rows", "double_ring", "twin_pillars", "full_frost", "fortress", "checker_mid", "double_ring", "full_frost", "double_ring"]
            ice_pattern = patterns[pos]
            ice_layers = 2 if pos in (1, 3, 6) else 1
            core_layers = 2 if ice_pattern in ("fortress", "double_ring", "full_frost") else None

    ice_map = _make_ice_map(size, mask, ice_pattern, ice_layers, core_layers=core_layers)

    # Fairness guard: never leave double-layer ice on hard-to-reach 2-neighbor edge/corner cells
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

    # 3b) Progressive padlock obstacles starting cleanly at Level 16 (pure-lock intro with 0 ice!)
    lock_pattern = "none"
    if lvl == 16:
        lock_pattern = "corners_4"
    elif lvl == 18:
        lock_pattern = "pair_mid"
    elif lvl == 20:
        lock_pattern = "outer_gates_4"
    elif 21 <= lvl <= 30:
        if pos in (1, 5):
            lock_pattern = "pair_mid"
        elif pos in (3, 7, 9):
            lock_pattern = "outer_gates_4"
    elif 31 <= lvl <= 50:
        if pos in (1, 5):
            lock_pattern = "side_4"
        elif pos in (3, 7, 9):
            lock_pattern = "outer_gates_4"
    elif 51 <= lvl <= 70:
        if pos in (0, 4, 8):
            lock_pattern = "outer_gates_4"
        elif pos in (2, 6, 9):
            lock_pattern = "six_gates"
    elif 71 <= lvl <= 80:
        if pos in (0, 3, 7):
            lock_pattern = "outer_gates_4"
        elif pos in (2, 5, 8, 9):
            lock_pattern = "six_gates"
    elif 81 <= lvl <= 100:
        if pos in (0, 3):
            lock_pattern = "outer_gates_4"
        elif pos in (2, 5, 7):
            lock_pattern = "six_gates"
        elif pos in (8, 9):
            lock_pattern = "eight_vault" if board_pattern != "heart" else "outer_gates_4"

    lock_map = _make_lock_map(size, mask, ice_map, lock_pattern)

    ice_cells = sum(1 for row in ice_map for v in row if v > 0)
    ice_hits = sum(v for row in ice_map for v in row)
    lock_cells = sum(1 for row in lock_map for v in row if v > 0)
    has_thick_ice = any(v >= 2 for row in ice_map for v in row)

    # 4) Progressive goals (strictly 1..3 goals per level so HUD always stays 1 crisp row!)
    goals: list[dict[str, Any]] = []
    if ice_cells > 0:
        goals.append({"type": "ice", "target": ice_cells, "label": "Льдинки"})
    if lock_cells > 0:
        goals.append({"type": "lock", "target": lock_cells, "label": "Замочки"})

    t1 = (lvl * 2 - 1) % treat_count
    t2 = (t1 + 2) % treat_count
    t3 = (t1 + 4) % treat_count

    def can_add_goal() -> bool:
        return len(goals) < 3

    if lvl <= 4:
        base_amt = 10 + lvl * 2 + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": base_amt})
        if lvl >= 3 and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": 10 + cycle_bump})
    elif lvl <= 10:
        amt1 = 12 + (lvl - 4) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if ice_cells == 0 and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": amt1})
    elif lvl <= 20:
        amt1 = 14 + (pos // 2) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_cells <= 6 or is_boss) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(12, amt1 - 2)})
    elif lvl <= 30:
        amt1 = 16 + (pos // 2) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 14 or is_boss) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(13, amt1 - 3)})
    elif lvl <= 50:
        amt1 = 15 + tier + (pos // 3) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 18 or is_boss) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(13, amt1 - 3)})
    elif lvl <= 70:
        amt1 = 17 + (tier - 4) * 2 + (pos // 3) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 24 or is_boss or pos in (3, 6)) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(14, amt1 - 3)})
        if ice_cells == 0 and can_add_goal():
            goals.append({"type": "treat", "treat_id": t3, "target": max(14, amt1 - 4)})
    elif lvl <= 80:
        amt1 = 22 + (pos // 2) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 30 or is_boss or pos in (2, 5, 8)) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(18, amt1 - 4)})
    elif lvl <= 90:
        amt1 = 24 + (pos // 2) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 36 or is_boss or pos in (1, 4, 7)) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(20, amt1 - 4)})
    else:
        amt1 = 26 + (pos // 2) + cycle_bump
        goals.append({"type": "treat", "treat_id": t1, "target": amt1})
        if (ice_hits <= 42 or is_boss or pos % 2 == 1) and can_add_goal():
            goals.append({"type": "treat", "treat_id": t2, "target": max(21, amt1 - 4)})

    # 5) Smoothly calibrated move budget accounting for ice, immovable locks & board size
    if lvl <= 4:
        moves = 18 + (lvl % 2) * 2
    elif lvl <= 10:
        moves = 20 if ice_cells > 0 else 19
    else:
        num_treat_goals = sum(1 for g in goals if g["type"] == "treat")
        base_treat_total = sum(int(g["target"]) for g in goals if g["type"] == "treat") - cycle_bump * num_treat_goals
        treat_w = 0.85 if treat_count <= 5 else 1.0
        board_eff = 1.0 if size <= 7 else 1.15
        has_obstacles = (ice_hits > 0) or (lock_cells > 0)
        effort = (
            ice_hits * 1.12
            + lock_cells * 1.48
            + base_treat_total * treat_w * (0.68 if has_obstacles else 0.96)
        ) / board_eff
        progress = (lvl - 11) / 89.0
        target_pressure = 1.04 + progress * 1.32 + (0.07 if is_boss else 0.0)
        raw_moves = round(effort / target_pressure)
        min_moves = 19 if size == 7 else 22
        max_moves = 26 if lvl <= 30 else (29 if size == 7 else 32)
        shape_pad = 1 if board_pattern in ("center_hole", "heart") and lvl >= 70 else 0
        lock_pad = 2 if lock_cells >= 6 else (1 if lock_cells >= 4 else 0)
        moves = max(min_moves, min(max_moves, raw_moves + shape_pad + lock_pad + (1 if has_thick_ice and lvl < 45 else 0)))

    # Slight +1 move cushion on Cycle 2+ while treat goals step up by cycle_bump
    if cyc >= 2:
        moves += 1

    target_score = 450 + lvl * 34 + (ice_hits * 32) + (lock_cells * 55) + (150 if is_boss else 0)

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
        "locks": lock_map,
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
        "tools": _serialize_daily_tools(my_daily),
    }


async def use_match3_tool(
    db: AsyncSession,
    couple: Couple,
    current_user: User,
    tool: str,
) -> dict[str, Any]:
    """Atomically consume 1 daily Match-3 helper charge (mallet/shuffle/hint) for current_user."""
    if tool not in MATCH3_DAILY_TOOL_LIMITS:
        raise ValueError("Неизвестный помощник.")

    today = settings.today_local()
    await db.execute(
        mysql_insert(Match3DailyPlay)
        .values(
            couple_id=couple.id,
            user_id=current_user.id,
            play_date=today,
            levels_completed=0,
            xp_awarded_levels=0,
            mallet_used=0,
            shuffle_used=0,
            hint_used=0,
        )
        .prefix_with("IGNORE")
    )
    row_res = await db.execute(
        select(Match3DailyPlay)
        .where(
            Match3DailyPlay.couple_id == couple.id,
            Match3DailyPlay.user_id == current_user.id,
            Match3DailyPlay.play_date == today,
        )
        .with_for_update()
    )
    daily_row = row_res.scalar_one()
    field = _TOOL_FIELD_MAP[tool]
    limit = MATCH3_DAILY_TOOL_LIMITS[tool]
    used = int(getattr(daily_row, field) or 0)

    if used >= limit:
        raise ValueError(_TOOL_DEPLETED_MSG[tool])

    setattr(daily_row, field, used + 1)
    await db.commit()
    return {
        "tool": tool,
        "tools": _serialize_daily_tools(daily_row),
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
    """Record completion of current Match-3 level, advance 1..100 loop, and grant daily XP / Duet Bonus."""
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

    # Advance personal 1..100 looping level progression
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
