"""Pet wardrobe (30 accessories across head/eyes/neck) & room decor (10 items across 3 zones) with live DB achievements."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    Couple,
    CravingItem,
    ImportantDate,
    LoveCoupon,
    Match3UserProgress,
    Pet,
    PetDailySynergy,
    PetInteractionLog,
    PetSpeciesProgress,
    PiggyBank,
    PlaceItem,
    QuestClaim,
    ShoppingItem,
    TimeCapsuleLetter,
    TodoItem,
    WishlistItem,
)

# 3 accessory slots × 10 items = 30 accessories (head, eyes, aura) + 10 room decor items
WARDROBE_SLOTS = ("head", "eyes", "aura")
DECOR_ZONES = ("top", "left", "right")

SLOT_TO_PET_COL = {
    "head": "acc_head",
    "eyes": "acc_eyes",
    "aura": "acc_neck",  # Reuses pets.acc_neck column cleanly with zero downtime
    "top": "decor_top",
    "left": "decor_left",
    "right": "decor_right",
}

WARDROBE_ITEMS: list[dict[str, Any]] = [
    # --- HEAD (10) ---
    {
        "key": "sprout_leaf",
        "slot": "head",
        "title": "Весенний росток",
        "metric": "free",
        "target": 1,
        "hint": "Подарок при знакомстве с питомцем",
    },
    {
        "key": "flower_crown",
        "slot": "head",
        "title": "Весенний венок",
        "metric": "pet_actions",
        "target": 5,
        "hint": "Погладить или порадовать питомца 5 раз",
    },
    {
        "key": "french_beret",
        "slot": "head",
        "title": "Французский берет",
        "metric": "places_visited",
        "target": 3,
        "hint": "Посетить 3 места или свидания",
    },
    {
        "key": "cozy_beanie",
        "slot": "head",
        "title": "Вязаная шапочка",
        "metric": "streak_best",
        "target": 7,
        "hint": "Удержать огонёк 7 дней подряд",
    },
    {
        "key": "chef_hat",
        "slot": "head",
        "title": "Колпак шефа",
        "metric": "todos_done",
        "target": 10,
        "hint": "Выполнить 10 общих дел",
    },
    {
        "key": "santa_hat",
        "slot": "head",
        "title": "Новогодний колпак",
        "metric": "match3_total",
        "target": 10,
        "hint": "Пройти 10 уровней в мини-игре",
    },
    {
        "key": "sailor_cap",
        "slot": "head",
        "title": "Капитанская фуражка",
        "metric": "trips_any",
        "target": 2,
        "hint": "Добавить или посетить 2 путешествия",
    },
    {
        "key": "wizard_hat",
        "slot": "head",
        "title": "Звёздный колпак",
        "metric": "quests_claimed",
        "target": 15,
        "hint": "Забрать награду за 15 заданий",
    },
    {
        "key": "bunny_ears",
        "slot": "head",
        "title": "Ушки зайки",
        "metric": "cravings_done",
        "target": 15,
        "hint": "Исполнить 15 быстрых желаний",
    },
    {
        "key": "golden_crown",
        "slot": "head",
        "title": "Золотая корона",
        "metric": "streak_best",
        "target": 30,
        "hint": "Удержать огонёк 30 дней подряд",
    },
    # --- EYES (10) ---
    {
        "key": "round_glasses",
        "slot": "eyes",
        "title": "Круглые очки",
        "metric": "free",
        "target": 1,
        "hint": "Стартовый аксессуар из шкатулки",
    },
    {
        "key": "heart_glasses",
        "slot": "eyes",
        "title": "Очки-сердечки",
        "metric": "cravings_done",
        "target": 5,
        "hint": "Исполнить 5 быстрых желаний",
    },
    {
        "key": "star_glasses",
        "slot": "eyes",
        "title": "Звёздные очки",
        "metric": "match3_total",
        "target": 5,
        "hint": "Пройти 5 уровней в мини-игре",
    },
    {
        "key": "retro_shades",
        "slot": "eyes",
        "title": "Солнечные очки",
        "metric": "places_any",
        "target": 5,
        "hint": "Добавить 5 мест или путешествий",
    },
    {
        "key": "cat_eye_glasses",
        "slot": "eyes",
        "title": "Очки «кошачий глаз»",
        "metric": "wishes_any",
        "target": 5,
        "hint": "Добавить 5 записей в вишлист",
    },
    {
        "key": "rosy_blush",
        "slot": "eyes",
        "title": "Милый румянец",
        "metric": "pet_actions",
        "target": 15,
        "hint": "Порадовать питомца 15 раз",
    },
    {
        "key": "scholar_monocle",
        "slot": "eyes",
        "title": "Золотой монокль",
        "metric": "todos_done",
        "target": 20,
        "hint": "Выполнить 20 общих дел",
    },
    {
        "key": "aviator_shades",
        "slot": "eyes",
        "title": "Очки-авиаторы",
        "metric": "match3_total",
        "target": 25,
        "hint": "Пройти 25 уровней в мини-игре",
    },
    {
        "key": "sleep_mask",
        "slot": "eyes",
        "title": "Маска для сна",
        "metric": "streak_best",
        "target": 14,
        "hint": "Удержать огонёк 14 дней подряд",
    },
    {
        "key": "masquerade_mask",
        "slot": "eyes",
        "title": "Бальная маска",
        "metric": "match3_total",
        "target": 50,
        "hint": "Пройти 50 уровней в мини-игре",
    },
    # --- AURA / WINGS / FLOATING COMPANIONS (10) — zero clash with pets' built-in scarves & bows! ---
    {
        "key": "floating_hearts",
        "slot": "aura",
        "title": "Облачко сердечек",
        "metric": "free",
        "target": 1,
        "hint": "Стартовый эффект из шкатулки",
    },
    {
        "key": "angel_wings",
        "slot": "aura",
        "title": "Крылышки ангела",
        "metric": "max_pet_level",
        "target": 3,
        "hint": "Дорастить питомца до 3 уровня",
    },
    {
        "key": "butterfly_duo",
        "slot": "aura",
        "title": "Бабочки-подружки",
        "metric": "coupons_any",
        "target": 3,
        "hint": "Подарить или активировать 3 купона",
        "friend_metric": "cravings_done",
        "friend_target": 8,
        "friend_hint": "Исполнить 8 быстрых желаний",
    },
    {
        "key": "sparkle_aura",
        "slot": "aura",
        "title": "Звёздное сияние",
        "metric": "wishes_gifted",
        "target": 3,
        "hint": "Исполнить 3 желания из вишлиста",
    },
    {
        "key": "fairy_wings",
        "slot": "aura",
        "title": "Крылья феи",
        "metric": "pet_actions",
        "target": 10,
        "hint": "Порадовать питомца 10 раз",
    },
    {
        "key": "petal_swirl",
        "slot": "aura",
        "title": "Вихрь лепестков",
        "metric": "home_done",
        "target": 25,
        "hint": "Выполнить 25 покупок или дел",
        "friend_metric": "todos_done",
        "friend_target": 15,
        "friend_hint": "Выполнить 15 общих дел",
    },
    {
        "key": "tiny_bird",
        "slot": "aura",
        "title": "Птичка-спутник",
        "metric": "dates_any",
        "target": 3,
        "hint": "Сохранить 3 важные даты",
    },
    {
        "key": "rainbow_arc",
        "slot": "aura",
        "title": "Нежная радуга",
        "metric": "cravings_done",
        "target": 30,
        "hint": "Исполнить 30 быстрых желаний",
    },
    {
        "key": "floating_lanterns",
        "slot": "aura",
        "title": "Тёплые светлячки",
        "metric": "letters_any",
        "target": 2,
        "hint": "Отправить 2 письма в будущее",
        "friend_metric": "quests_claimed",
        "friend_target": 25,
        "friend_hint": "Забрать награду за 25 заданий",
    },
    {
        "key": "galaxy_halo",
        "slot": "aura",
        "title": "Космическая аура",
        "metric": "max_pet_level",
        "target": 10,
        "hint": "Вырастить питомца до взрослого (10 ур.)",
    },
    # --- ROOM DECOR: TOP (3) ---
    {
        "key": "fairy_garland",
        "slot": "top",
        "title": "Гирлянда огоньков",
        "metric": "max_pet_level",
        "target": 2,
        "hint": "Достичь 2 уровня питомца",
    },
    {
        "key": "paper_bunting",
        "slot": "top",
        "title": "Праздничные флажки",
        "metric": "quests_claimed",
        "target": 5,
        "hint": "Забрать награду за 5 заданий",
    },
    {
        "key": "dream_catcher",
        "slot": "top",
        "title": "Ловец снов",
        "metric": "streak_best",
        "target": 10,
        "hint": "Удержать огонёк 10 дней подряд",
    },
    # --- ROOM DECOR: LEFT (3) ---
    {
        "key": "cozy_bed",
        "slot": "left",
        "title": "Мягкая лежанка",
        "metric": "free",
        "target": 1,
        "hint": "Первый предмет уюта для домика",
    },
    {
        "key": "potted_plant",
        "slot": "left",
        "title": "Уютная монстера",
        "metric": "todos_done",
        "target": 5,
        "hint": "Выполнить 5 общих дел",
    },
    {
        "key": "warm_lamp",
        "slot": "left",
        "title": "Ночник-грибок",
        "metric": "max_pet_level",
        "target": 5,
        "hint": "Вырастить питомца до подростка (5 ур.)",
    },
    # --- ROOM DECOR: RIGHT (4) ---
    {
        "key": "food_bowl",
        "slot": "right",
        "title": "Мисочка угощений",
        "metric": "feed_days",
        "target": 3,
        "hint": "Покормить питомца вместе 3 дня",
    },
    {
        "key": "mini_tree",
        "slot": "right",
        "title": "Нарядная ёлочка",
        "metric": "max_pet_level",
        "target": 4,
        "hint": "Достичь 4 уровня питомца",
    },
    {
        "key": "yarn_basket",
        "slot": "right",
        "title": "Корзинка игрушек",
        "metric": "match3_total",
        "target": 15,
        "hint": "Пройти 15 уровней в мини-игре",
    },
    {
        "key": "treasure_chest",
        "slot": "right",
        "title": "Сундучок мечты",
        "metric": "piggy_any",
        "target": 1,
        "hint": "Создать копилку на мечту",
        "friend_metric": "max_pet_level",
        "friend_target": 8,
        "friend_hint": "Достичь 8 уровня питомца",
    },
]

ITEMS_BY_SLOT: dict[str, dict[str, dict[str, Any]]] = {}
for _it in WARDROBE_ITEMS:
    ITEMS_BY_SLOT.setdefault(_it["slot"], {})[_it["key"]] = _it


def get_equipped_dict(pet: Pet) -> dict[str, str]:
    """Return validated equipped wardrobe & room decor keys from a Pet row."""
    out: dict[str, str] = {}
    for slot, col in SLOT_TO_PET_COL.items():
        val = getattr(pet, col, "none") or "none"
        if val != "none" and val not in ITEMS_BY_SLOT.get(slot, {}):
            val = "none"
        out[slot] = val
    return out


async def compute_space_achievement_metrics(
    db: AsyncSession,
    couple: Couple,
    pet: Pet,
) -> dict[str, int]:
    """Aggregate all live achievement counters for a space in a single efficient SQL round-trip."""
    cid = couple.id
    pid = pet.id

    row = (
        await db.execute(
            select(
                select(func.coalesce(func.max(PetSpeciesProgress.level), pet.level))
                .where(PetSpeciesProgress.pet_id == pid)
                .scalar_subquery(),
                select(func.count(PetDailySynergy.id))
                .where(PetDailySynergy.pet_id == pid, PetDailySynergy.bonus_awarded.is_(True))
                .scalar_subquery(),
                select(func.coalesce(func.sum(Match3UserProgress.total_completed), 0))
                .where(Match3UserProgress.couple_id == cid)
                .scalar_subquery(),
                select(func.count(TodoItem.id))
                .where(TodoItem.couple_id == cid, TodoItem.is_done.is_(True))
                .scalar_subquery(),
                select(func.count(ShoppingItem.id))
                .where(ShoppingItem.couple_id == cid, ShoppingItem.is_bought.is_(True))
                .scalar_subquery(),
                select(func.count(CravingItem.id))
                .where(CravingItem.couple_id == cid, CravingItem.is_fulfilled.is_(True))
                .scalar_subquery(),
                select(func.count(PlaceItem.id))
                .where(PlaceItem.couple_id == cid)
                .scalar_subquery(),
                select(func.count(PlaceItem.id))
                .where(PlaceItem.couple_id == cid, PlaceItem.is_visited.is_(True))
                .scalar_subquery(),
                select(func.count(PlaceItem.id))
                .where(PlaceItem.couple_id == cid, PlaceItem.section == "trip")
                .scalar_subquery(),
                select(func.count(WishlistItem.id))
                .where(WishlistItem.couple_id == cid)
                .scalar_subquery(),
                select(func.count(WishlistItem.id))
                .where(WishlistItem.couple_id == cid, WishlistItem.is_gifted.is_(True))
                .scalar_subquery(),
                select(func.count(ImportantDate.id))
                .where(ImportantDate.couple_id == cid)
                .scalar_subquery(),
                select(func.count(QuestClaim.id))
                .where(QuestClaim.couple_id == cid)
                .scalar_subquery(),
                select(func.count(PetInteractionLog.id))
                .where(PetInteractionLog.couple_id == cid)
                .scalar_subquery(),
                select(func.count(LoveCoupon.id))
                .where(LoveCoupon.couple_id == cid)
                .scalar_subquery(),
                select(func.count(TimeCapsuleLetter.id))
                .where(TimeCapsuleLetter.couple_id == cid)
                .scalar_subquery(),
                select(func.count(PiggyBank.id))
                .where(PiggyBank.couple_id == cid)
                .scalar_subquery(),
            )
        )
    ).one()

    (
        max_pet_level,
        feed_days,
        match3_total,
        todos_done,
        shopping_done,
        cravings_done,
        places_any,
        places_visited,
        trips_any,
        wishes_any,
        wishes_gifted,
        dates_any,
        quests_claimed,
        pet_actions,
        coupons_any,
        letters_any,
        piggy_any,
    ) = (int(v or 0) for v in row)

    best_streak = max(int(pet.best_streak or 0), int(pet.streak_days or 0))
    return {
        "free": 1,
        "max_pet_level": max(1, max_pet_level, int(pet.level or 1)),
        "streak_best": best_streak,
        "feed_days": feed_days,
        "match3_total": match3_total,
        "todos_done": todos_done,
        "shopping_done": shopping_done,
        "home_done": todos_done + shopping_done,
        "cravings_done": cravings_done,
        "places_any": places_any,
        "places_visited": places_visited,
        "trips_any": trips_any,
        "wishes_any": wishes_any,
        "wishes_gifted": wishes_gifted,
        "dates_any": dates_any,
        "quests_claimed": quests_claimed,
        "pet_actions": pet_actions,
        "coupons_any": coupons_any,
        "letters_any": letters_any,
        "piggy_any": piggy_any,
    }


async def evaluate_wardrobe_state(
    db: AsyncSession,
    couple: Couple,
    pet: Pet,
) -> dict[str, Any]:
    """Build complete wardrobe + room decor catalog with live unlock status and progress bars."""
    is_friend = getattr(couple, "space_type", "couple") == "friend"
    metrics = await compute_space_achievement_metrics(db, couple, pet)
    equipped = get_equipped_dict(pet)

    items_by_slot: dict[str, list[dict[str, Any]]] = {
        slot: [] for slot in (*WARDROBE_SLOTS, *DECOR_ZONES)
    }
    unlocked_acc = 0
    unlocked_decor = 0

    for item in WARDROBE_ITEMS:
        metric_key = item["friend_metric"] if (is_friend and "friend_metric" in item) else item["metric"]
        target = int(item["friend_target"] if (is_friend and "friend_target" in item) else item["target"])
        hint = item["friend_hint"] if (is_friend and "friend_hint" in item) else item["hint"]
        current = int(metrics.get(metric_key, 0))
        unlocked = current >= target
        slot = item["slot"]

        if unlocked:
            if slot in WARDROBE_SLOTS:
                unlocked_acc += 1
            else:
                unlocked_decor += 1

        items_by_slot[slot].append(
            {
                "key": item["key"],
                "slot": slot,
                "title": item["title"],
                "hint": hint,
                "unlocked": unlocked,
                "progress": min(current, target),
                "target": target,
                "is_equipped": equipped.get(slot) == item["key"],
            }
        )

    return {
        "equipped": equipped,
        "slots": items_by_slot,
        "summary": {
            "accessories_unlocked": unlocked_acc,
            "accessories_total": 30,
            "decor_unlocked": unlocked_decor,
            "decor_total": 10,
            "total_unlocked": unlocked_acc + unlocked_decor,
            "total_items": 40,
        },
    }

