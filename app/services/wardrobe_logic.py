"""Pet wardrobe (45 accessories across head/eyes/aura) & room decor (21 items across 3 zones) with scene-compatibility rules and diverse live DB achievements."""

from __future__ import annotations

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import (
    Couple,
    CravingItem,
    DailyMood,
    ImportantDate,
    LoveCoupon,
    Match3DailyDuet,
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
    WeeklyCheckin,
    WishlistItem,
)

# 3 accessory slots × 15 items = 45 accessories (head, eyes, aura) + 21 room decor items (7 top, 7 left, 7 right)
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

# Scene compatibility rules for Room Decor so background elements never clash or duplicate
DECOR_SCENE_CONFLICTS: dict[str, dict[str, str]] = {
    # LEFT (7)
    "potted_plant": {
        "cozy_room": "В гостиной уже есть растения у окна слева",
        "evening_terrace": "На веранде уже много растений в горшках",
        "winter_village": "Комнатное растение не подходит для зимнего снега",
        "magic_forest": "В роще уже много живой зелени и папоротников",
    },
    "plush_pillow": {
        "winter_village": "Мягкая подушка намокнет на зимнем снегу",
    },
    "picnic_basket": {
        "winter_village": "Корзинка для пикника больше подходит для тёплой погоды",
        "cafe_window": "В кофейне уже сервирован столик со сладостями",
    },
    "berry_stump": {
        "cozy_room": "Лесной пенёк лучше смотрится на природе, чем в гостиной",
        "cafe_window": "Лесной пенёк не подходит для интерьера кофейни",
        "evening_terrace": "Лесной пенёк лучше смотрится на природе",
    },
    # RIGHT (7)
    "mini_tree": {
        "winter_village": "На сцене «Зимняя сказка» справа уже стоят нарядные ёлки",
        "meadow": "Новогодняя ёлочка не сочетается с летней поляной",
        "magic_forest": "В дубовой роще новогодняя ёлка выбивается из атмосферы",
    },
    "yarn_basket": {
        "winter_village": "Корзинка с клубками лучше подходит для уюта без снега",
    },
    "snowman_plush": {
        "meadow": "Снеговичок растает на солнечной поляне",
        "magic_forest": "Снеговичок растает в тёплой летней роще",
        "evening_terrace": "Снеговичок не сочетается с тёплой летней верандой",
    },
    "tea_tray": {
        "cafe_window": "В кофейне справа на столике уже стоят чашка и выпечка",
    },
    "gift_stack": {
        "winter_village": "Справа на сцене уже стоят сани, полные подарков",
    },
    # TOP (7)
    "fairy_garland": {
        "evening_terrace": "На веранде уже натянута светящаяся гирлянда сверху",
        "meadow": "Над открытым небом поляны гирлянду не к чему закрепить",
        "winter_village": "В открытом ночном небе гирлянду не к чему закрепить",
    },
    "paper_bunting": {
        "meadow": "Над открытым небом поляны флажки не к чему подвесить",
        "winter_village": "В открытом ночном небе флажки не к чему подвесить",
    },
    "dream_catcher": {
        "meadow": "Ловец снов лучше крепить в помещении или под ветвями",
        "winter_village": "Ловец снов лучше крепить в помещении или под ветвями",
    },
    "cloud_mobile": {
        "meadow": "Над поляной уже плывут облака на самом небе",
    },
    "blossom_branch": {
        "winter_village": "Цветущая ветка сакуры не сочетается со снежной зимой",
        "evening_terrace": "На веранде уже свисают подвесные кашпо с зеленью",
    },
    "paper_lanterns": {
        "evening_terrace": "На веранде уже светится гирлянда тёплых лампочек",
        "meadow": "Над открытым небом поляны фонарики не к чему подвесить",
        "winter_village": "В открытом ночном небе фонарики не к чему подвесить",
    },
}

WARDROBE_ITEMS: list[dict[str, Any]] = [
    # --- HEAD (15) ---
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
        "target": 12,
        "hint": "Порадовать питомца 12 раз",
    },
    {
        "key": "strawberry_beret",
        "slot": "head",
        "title": "Клубничная шапочка",
        "metric": "cravings_done",
        "target": 10,
        "hint": "Исполнить 10 быстрых желаний",
    },
    {
        "key": "french_beret",
        "slot": "head",
        "title": "Французский берет",
        "metric": "places_visited",
        "target": 5,
        "hint": "Посетить 5 мест или свиданий",
    },
    {
        "key": "acorn_cap",
        "slot": "head",
        "title": "Шапочка-жёлудь",
        "metric": "match3_total",
        "target": 15,
        "hint": "Пройти 15 уровней в мини-игре",
    },
    {
        "key": "cozy_beanie",
        "slot": "head",
        "title": "Вязаная шапочка",
        "metric": "streak_best",
        "target": 10,
        "hint": "Удержать огонёк 10 дней подряд",
    },
    {
        "key": "chef_hat",
        "slot": "head",
        "title": "Колпак шефа",
        "metric": "todos_done",
        "target": 20,
        "hint": "Выполнить 20 общих дел",
    },
    {
        "key": "mushroom_cap",
        "slot": "head",
        "title": "Шляпка-мухоморчик",
        "metric": "match3_duets",
        "target": 5,
        "hint": "Сыграть вдвоём в мини-игру 5 дней",
    },
    {
        "key": "santa_hat",
        "slot": "head",
        "title": "Новогодний колпак",
        "metric": "feed_days",
        "target": 20,
        "hint": "Покормить питомца вдвоём 20 дней",
    },
    {
        "key": "sailor_cap",
        "slot": "head",
        "title": "Капитанская фуражка",
        "metric": "trips_visited",
        "target": 2,
        "hint": "Отметить посещёнными 2 путешествия",
    },
    {
        "key": "cloud_hat",
        "slot": "head",
        "title": "Облачная шапочка",
        "metric": "mood_days_both",
        "target": 14,
        "hint": "Отметить настроение вдвоём 14 дней",
    },
    {
        "key": "wizard_hat",
        "slot": "head",
        "title": "Звёздный колпак",
        "metric": "quests_claimed",
        "target": 30,
        "hint": "Забрать награду за 30 заданий",
    },
    {
        "key": "bunny_ears",
        "slot": "head",
        "title": "Ушки зайки",
        "metric": "cravings_done",
        "target": 35,
        "hint": "Исполнить 35 быстрых желаний",
    },
    {
        "key": "tiara_pearl",
        "slot": "head",
        "title": "Жемчужная диадема",
        "metric": "checkins_both",
        "target": 4,
        "hint": "Пройти вдвоём 4 чек-ина недели",
        "friend_metric": "quests_claimed",
        "friend_target": 45,
        "friend_hint": "Забрать награду за 45 заданий",
    },
    {
        "key": "golden_crown",
        "slot": "head",
        "title": "Золотая корона",
        "metric": "streak_best",
        "target": 45,
        "hint": "Удержать огонёк 45 дней подряд",
    },
    # --- EYES (15) ---
    {
        "key": "round_glasses",
        "slot": "eyes",
        "title": "Круглые очки",
        "metric": "free",
        "target": 1,
        "hint": "Стартовый аксессуар из шкатулки",
    },
    {
        "key": "daisy_glasses",
        "slot": "eyes",
        "title": "Очки-ромашки",
        "metric": "mood_days_both",
        "target": 7,
        "hint": "Отметить настроение вдвоём 7 дней",
    },
    {
        "key": "heart_glasses",
        "slot": "eyes",
        "title": "Очки-сердечки",
        "metric": "coupons_used",
        "target": 3,
        "hint": "Активировать 3 купона любви",
        "friend_metric": "cravings_done",
        "friend_target": 12,
        "friend_hint": "Исполнить 12 быстрых желаний",
    },
    {
        "key": "star_glasses",
        "slot": "eyes",
        "title": "Звёздные очки",
        "metric": "match3_total",
        "target": 20,
        "hint": "Пройти 20 уровней в мини-игре",
    },
    {
        "key": "berry_shades",
        "slot": "eyes",
        "title": "Ягодные очки",
        "metric": "movies_watched",
        "target": 4,
        "hint": "Посмотреть 4 фильма из «Посмотреть»",
    },
    {
        "key": "retro_shades",
        "slot": "eyes",
        "title": "Солнечные очки",
        "metric": "places_visited",
        "target": 8,
        "hint": "Посетить 8 мест или свиданий",
    },
    {
        "key": "cat_eye_glasses",
        "slot": "eyes",
        "title": "Очки «кошачий глаз»",
        "metric": "wishes_gifted",
        "target": 5,
        "hint": "Исполнить 5 желаний из вишлиста",
    },
    {
        "key": "square_nerd_glasses",
        "slot": "eyes",
        "title": "Умные очки",
        "metric": "quests_claimed",
        "target": 20,
        "hint": "Забрать награду за 20 заданий",
    },
    {
        "key": "rosy_blush",
        "slot": "eyes",
        "title": "Милый румянец",
        "metric": "pet_actions",
        "target": 30,
        "hint": "Порадовать питомца 30 раз",
    },
    {
        "key": "scholar_monocle",
        "slot": "eyes",
        "title": "Золотой монокль",
        "metric": "todos_done",
        "target": 40,
        "hint": "Выполнить 40 общих дел",
    },
    {
        "key": "sparkle_eyes",
        "slot": "eyes",
        "title": "Звёздный блеск",
        "metric": "pets_teen_count",
        "target": 2,
        "hint": "Дорастить 2 разных питомцев до подростка",
    },
    {
        "key": "aviator_shades",
        "slot": "eyes",
        "title": "Очки-авиаторы",
        "metric": "match3_total",
        "target": 50,
        "hint": "Пройти 50 уровней в мини-игре",
    },
    {
        "key": "crescent_glasses",
        "slot": "eyes",
        "title": "Лунные очки",
        "metric": "letters_opened",
        "target": 2,
        "hint": "Открыть 2 письма в будущее",
        "friend_metric": "feed_days",
        "friend_target": 30,
        "friend_hint": "Покормить питомца вдвоём 30 дней",
    },
    {
        "key": "sleep_mask",
        "slot": "eyes",
        "title": "Маска для сна",
        "metric": "streak_best",
        "target": 21,
        "hint": "Удержать огонёк 21 день подряд",
    },
    {
        "key": "masquerade_mask",
        "slot": "eyes",
        "title": "Бальная маска",
        "metric": "match3_total",
        "target": 100,
        "hint": "Пройти 100 уровней в мини-игре",
    },
    # --- AURA / WINGS / FLOATING COMPANIONS (15) ---
    {
        "key": "floating_hearts",
        "slot": "aura",
        "title": "Облачко сердечек",
        "metric": "free",
        "target": 1,
        "hint": "Стартовый эффект из шкатулки",
    },
    {
        "key": "bubble_ring",
        "slot": "aura",
        "title": "Мыльные пузыри",
        "metric": "quests_claimed",
        "target": 10,
        "hint": "Забрать награду за 10 заданий",
    },
    {
        "key": "angel_wings",
        "slot": "aura",
        "title": "Крылышки ангела",
        "metric": "max_pet_level",
        "target": 5,
        "hint": "Вырастить питомца до подростка (5 ур.)",
    },
    {
        "key": "butterfly_duo",
        "slot": "aura",
        "title": "Бабочки-подружки",
        "metric": "coupons_any",
        "target": 5,
        "hint": "Подарить 5 купонов любви",
        "friend_metric": "places_visited",
        "friend_target": 6,
        "friend_hint": "Посетить 6 мест и встреч",
    },
    {
        "key": "autumn_leaves",
        "slot": "aura",
        "title": "Осенний листопад",
        "metric": "match3_total",
        "target": 35,
        "hint": "Пройти 35 уровней в мини-игре",
    },
    {
        "key": "sparkle_aura",
        "slot": "aura",
        "title": "Звёздное сияние",
        "metric": "wishes_gifted",
        "target": 8,
        "hint": "Исполнить 8 желаний из вишлиста",
    },
    {
        "key": "music_notes",
        "slot": "aura",
        "title": "Мелодия любви",
        "metric": "movies_watched",
        "target": 8,
        "hint": "Посмотреть 8 фильмов из «Посмотреть»",
    },
    {
        "key": "fairy_wings",
        "slot": "aura",
        "title": "Крылья феи",
        "metric": "pet_actions",
        "target": 45,
        "hint": "Порадовать питомца 45 раз",
    },
    {
        "key": "petal_swirl",
        "slot": "aura",
        "title": "Вихрь лепестков",
        "metric": "shopping_done",
        "target": 35,
        "hint": "Отметить купленными 35 товаров",
        "friend_metric": "todos_done",
        "friend_target": 30,
        "friend_hint": "Выполнить 30 общих дел",
    },
    {
        "key": "tiny_bird",
        "slot": "aura",
        "title": "Птичка-спутник",
        "metric": "dates_any",
        "target": 5,
        "hint": "Сохранить 5 важных дат",
    },
    {
        "key": "snow_halo",
        "slot": "aura",
        "title": "Снежное сияние",
        "metric": "match3_duets",
        "target": 12,
        "hint": "Сыграть вдвоём в мини-игру 12 дней",
    },
    {
        "key": "rainbow_arc",
        "slot": "aura",
        "title": "Нежная радуга",
        "metric": "cravings_done",
        "target": 50,
        "hint": "Исполнить 50 быстрых желаний",
    },
    {
        "key": "floating_lanterns",
        "slot": "aura",
        "title": "Тёплые светлячки",
        "metric": "letters_any",
        "target": 4,
        "hint": "Отправить 4 письма в будущее",
        "friend_metric": "quests_claimed",
        "friend_target": 60,
        "friend_hint": "Забрать награду за 60 заданий",
    },
    {
        "key": "sun_halo",
        "slot": "aura",
        "title": "Солнечный нимб",
        "metric": "piggy_broken",
        "target": 2,
        "hint": "Разбить 2 копилки на мечту",
        "friend_metric": "pets_teen_count",
        "friend_target": 3,
        "friend_hint": "Дорастить 3 разных питомцев до подростка",
    },
    {
        "key": "galaxy_halo",
        "slot": "aura",
        "title": "Космическая аура",
        "metric": "max_pet_level",
        "target": 10,
        "hint": "Вырастить питомца до взрослого (10 ур.)",
    },
    # --- ROOM DECOR: LEFT (7) ---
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
        "target": 10,
        "hint": "Выполнить 10 общих дел",
    },
    {
        "key": "plush_pillow",
        "slot": "left",
        "title": "Подушка-сердечко",
        "metric": "coupons_any",
        "target": 2,
        "hint": "Подарить 2 купона любви",
        "friend_metric": "cravings_done",
        "friend_target": 8,
        "friend_hint": "Исполнить 8 быстрых желаний",
    },
    {
        "key": "picnic_basket",
        "slot": "left",
        "title": "Корзинка для пикника",
        "metric": "places_visited",
        "target": 4,
        "hint": "Посетить 4 места или свидания",
    },
    {
        "key": "berry_stump",
        "slot": "left",
        "title": "Пенёк с желудями",
        "metric": "match3_total",
        "target": 25,
        "hint": "Пройти 25 уровней в мини-игре",
    },
    {
        "key": "warm_lamp",
        "slot": "left",
        "title": "Ночник-грибок",
        "metric": "max_pet_level",
        "target": 6,
        "hint": "Дорастить питомца до 6 уровня",
    },
    {
        "key": "snow_lantern",
        "slot": "left",
        "title": "Фонарик уюта",
        "metric": "streak_best",
        "target": 14,
        "hint": "Удержать огонёк 14 дней подряд",
    },
    # --- ROOM DECOR: RIGHT (7) ---
    {
        "key": "food_bowl",
        "slot": "right",
        "title": "Мисочка угощений",
        "metric": "feed_days",
        "target": 7,
        "hint": "Покормить питомца вдвоём 7 дней",
    },
    {
        "key": "tea_tray",
        "slot": "right",
        "title": "Поднос с какао",
        "metric": "mood_days_both",
        "target": 10,
        "hint": "Отметить настроение вдвоём 10 дней",
    },
    {
        "key": "mini_tree",
        "slot": "right",
        "title": "Нарядная ёлочка",
        "metric": "max_pet_level",
        "target": 5,
        "hint": "Дорастить питомца до 5 уровня",
    },
    {
        "key": "yarn_basket",
        "slot": "right",
        "title": "Корзинка игрушек",
        "metric": "match3_total",
        "target": 30,
        "hint": "Пройти 30 уровней в мини-игре",
    },
    {
        "key": "snowman_plush",
        "slot": "right",
        "title": "Снеговичок-малыш",
        "metric": "match3_duets",
        "target": 8,
        "hint": "Сыграть вдвоём в мини-игру 8 дней",
    },
    {
        "key": "gift_stack",
        "slot": "right",
        "title": "Башенка подарков",
        "metric": "wishes_gifted",
        "target": 4,
        "hint": "Исполнить 4 желания из вишлиста",
    },
    {
        "key": "treasure_chest",
        "slot": "right",
        "title": "Сундучок мечты",
        "metric": "piggy_broken",
        "target": 1,
        "hint": "Разбить 1 копилку на мечту",
        "friend_metric": "max_pet_level",
        "friend_target": 8,
        "friend_hint": "Достичь 8 уровня питомца",
    },
    # --- ROOM DECOR: TOP (7) ---
    {
        "key": "fairy_garland",
        "slot": "top",
        "title": "Гирлянда огоньков",
        "metric": "max_pet_level",
        "target": 3,
        "hint": "Достичь 3 уровня питомца",
    },
    {
        "key": "paper_bunting",
        "slot": "top",
        "title": "Праздничные флажки",
        "metric": "quests_claimed",
        "target": 12,
        "hint": "Забрать награду за 12 заданий",
    },
    {
        "key": "cloud_mobile",
        "slot": "top",
        "title": "Пастельные облачка",
        "metric": "todos_done",
        "target": 15,
        "hint": "Выполнить 15 общих дел",
    },
    {
        "key": "blossom_branch",
        "slot": "top",
        "title": "Цветущая веточка",
        "metric": "places_visited",
        "target": 6,
        "hint": "Посетить 6 мест или свиданий",
    },
    {
        "key": "dream_catcher",
        "slot": "top",
        "title": "Ловец снов",
        "metric": "streak_best",
        "target": 18,
        "hint": "Удержать огонёк 18 дней подряд",
    },
    {
        "key": "paper_lanterns",
        "slot": "top",
        "title": "Бумажные фонарики",
        "metric": "checkins_both",
        "target": 3,
        "hint": "Пройти вдвоём 3 чек-ина недели",
        "friend_metric": "quests_claimed",
        "friend_target": 35,
        "friend_hint": "Забрать награду за 35 заданий",
    },
    {
        "key": "star_chimes",
        "slot": "top",
        "title": "Звёздная подвеска",
        "metric": "total_pet_levels",
        "target": 12,
        "hint": "Повысить уровни питомцев суммарно 12 раз",
    },
]

ITEMS_BY_SLOT: dict[str, dict[str, dict[str, Any]]] = {}
for _it in WARDROBE_ITEMS:
    ITEMS_BY_SLOT.setdefault(_it["slot"], {})[_it["key"]] = _it


def get_decor_scene_conflict(item_key: str, scene: str) -> str | None:
    """Return Russian explanation if a decor item clashes/duplicates on `scene`, else None."""
    if not item_key or item_key == "none" or not scene or scene == "none":
        return None
    return DECOR_SCENE_CONFLICTS.get(item_key, {}).get(scene)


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

    mood_both_sub = (
        select(DailyMood.mood_date)
        .where(DailyMood.couple_id == cid)
        .group_by(DailyMood.mood_date)
        .having(func.count(func.distinct(DailyMood.user_id)) >= 2)
        .subquery()
    )
    checkin_both_sub = (
        select(WeeklyCheckin.week_start)
        .where(WeeklyCheckin.couple_id == cid)
        .group_by(WeeklyCheckin.week_start)
        .having(func.count(func.distinct(WeeklyCheckin.user_id)) >= 2)
        .subquery()
    )

    row = (
        await db.execute(
            select(
                select(func.coalesce(func.max(PetSpeciesProgress.level), pet.level))
                .where(PetSpeciesProgress.pet_id == pid)
                .scalar_subquery(),
                select(func.coalesce(func.sum(PetSpeciesProgress.level - 1), 0))
                .where(PetSpeciesProgress.pet_id == pid, PetSpeciesProgress.level > 1)
                .scalar_subquery(),
                select(func.count(PetSpeciesProgress.id))
                .where(PetSpeciesProgress.pet_id == pid, PetSpeciesProgress.level >= 5)
                .scalar_subquery(),
                select(func.count(PetDailySynergy.id))
                .where(PetDailySynergy.pet_id == pid, PetDailySynergy.bonus_awarded.is_(True))
                .scalar_subquery(),
                select(func.coalesce(func.sum(Match3UserProgress.total_completed), 0))
                .where(Match3UserProgress.couple_id == cid)
                .scalar_subquery(),
                select(func.count(Match3DailyDuet.id))
                .where(Match3DailyDuet.couple_id == cid, Match3DailyDuet.bonus_awarded.is_(True))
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
                select(func.count(PlaceItem.id))
                .where(
                    PlaceItem.couple_id == cid,
                    PlaceItem.section == "trip",
                    PlaceItem.is_visited.is_(True),
                )
                .scalar_subquery(),
                select(func.count(WishlistItem.id))
                .where(WishlistItem.couple_id == cid)
                .scalar_subquery(),
                select(func.count(WishlistItem.id))
                .where(WishlistItem.couple_id == cid, WishlistItem.is_gifted.is_(True))
                .scalar_subquery(),
                select(func.count(WishlistItem.id))
                .where(
                    WishlistItem.couple_id == cid,
                    WishlistItem.category == "watch",
                    WishlistItem.is_gifted.is_(True),
                )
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
                select(func.count()).select_from(mood_both_sub).scalar_subquery(),
                select(func.count()).select_from(checkin_both_sub).scalar_subquery(),
                select(func.count(LoveCoupon.id))
                .where(LoveCoupon.couple_id == cid)
                .scalar_subquery(),
                select(func.count(LoveCoupon.id))
                .where(LoveCoupon.couple_id == cid, LoveCoupon.is_used.is_(True))
                .scalar_subquery(),
                select(func.count(TimeCapsuleLetter.id))
                .where(TimeCapsuleLetter.couple_id == cid)
                .scalar_subquery(),
                select(func.count(TimeCapsuleLetter.id))
                .where(TimeCapsuleLetter.couple_id == cid, TimeCapsuleLetter.is_opened.is_(True))
                .scalar_subquery(),
                select(func.count(PiggyBank.id))
                .where(PiggyBank.couple_id == cid)
                .scalar_subquery(),
                select(func.count(PiggyBank.id))
                .where(PiggyBank.couple_id == cid, PiggyBank.is_broken.is_(True))
                .scalar_subquery(),
            )
        )
    ).one()

    (
        max_pet_level,
        total_pet_levels,
        pets_teen_count,
        feed_days,
        match3_total,
        match3_duets,
        todos_done,
        shopping_done,
        cravings_done,
        places_any,
        places_visited,
        trips_any,
        trips_visited,
        wishes_any,
        wishes_gifted,
        movies_watched,
        dates_any,
        quests_claimed,
        pet_actions,
        mood_days_both,
        checkins_both,
        coupons_any,
        coupons_used,
        letters_any,
        letters_opened,
        piggy_any,
        piggy_broken,
    ) = (int(v or 0) for v in row)

    best_streak = max(int(pet.best_streak or 0), int(pet.streak_days or 0))
    return {
        "free": 1,
        "max_pet_level": max(1, max_pet_level, int(pet.level or 1)),
        "total_pet_levels": max(0, total_pet_levels),
        "pets_teen_count": pets_teen_count,
        "streak_best": best_streak,
        "feed_days": feed_days,
        "match3_total": match3_total,
        "match3_duets": match3_duets,
        "todos_done": todos_done,
        "shopping_done": shopping_done,
        "home_done": todos_done + shopping_done,
        "cravings_done": cravings_done,
        "places_any": places_any,
        "places_visited": places_visited,
        "trips_any": trips_any,
        "trips_visited": trips_visited,
        "wishes_any": wishes_any,
        "wishes_gifted": wishes_gifted,
        "movies_watched": movies_watched,
        "dates_any": dates_any,
        "quests_claimed": quests_claimed,
        "pet_actions": pet_actions,
        "mood_days_both": mood_days_both,
        "checkins_both": checkins_both,
        "coupons_any": coupons_any,
        "coupons_used": coupons_used,
        "letters_any": letters_any,
        "letters_opened": letters_opened,
        "piggy_any": piggy_any,
        "piggy_broken": piggy_broken,
    }


async def evaluate_wardrobe_state(
    db: AsyncSession,
    couple: Couple,
    pet: Pet,
) -> dict[str, Any]:
    """Build complete wardrobe (45) + room decor (21) catalog with live unlock status & scene compatibility."""
    is_friend = getattr(couple, "space_type", "couple") == "friend"
    metrics = await compute_space_achievement_metrics(db, couple, pet)
    equipped = get_equipped_dict(pet)
    active_scene = getattr(pet, "scene", "none") or "none"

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

        scene_conflict = (
            get_decor_scene_conflict(item["key"], active_scene) if slot in DECOR_ZONES else None
        )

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
                "scene_conflict": scene_conflict,
            }
        )

    return {
        "equipped": equipped,
        "active_scene": active_scene,
        "slots": items_by_slot,
        "scene_conflicts": DECOR_SCENE_CONFLICTS,
        "summary": {
            "accessories_unlocked": unlocked_acc,
            "accessories_total": 45,
            "decor_unlocked": unlocked_decor,
            "decor_total": 21,
            "total_unlocked": unlocked_acc + unlocked_decor,
            "total_items": 66,
        },
    }
