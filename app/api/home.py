"""Home section endpoints: shared shopping list, to-do list, and quick cravings ('Желания')."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple, serialize_user
from app.auth import get_current_user
from app.database import get_db
from app.models import CravingItem, ShoppingItem, TodoItem, User
from app.services.couple_service import get_space_members
from app.services.notifier import (
    notify_partner_list_addition,
    sync_notification_item_removed,
    sync_notification_item_updated,
)
from app.services.quests_logic import (
    evaluate_quests_state,
    record_craving_fulfilled_event,
    record_shopping_bought_event,
    record_todo_completed_event,
)
from app.services.tag_service import dump_tags_json, parse_tags_json, register_space_tags

router = APIRouter(prefix="/home", tags=["home"])

SHOPPING_CATEGORIES = [
    "Молочное и яйца",
    "Овощи и фрукты",
    "Хлеб и выпечка",
    "Мясо и рыба",
    "Напитки",
    "Сладости и снеки",
    "Бытовое",
    "Другое",
]

# Smart keyword-based auto-categorization for quick-add groceries
CATEGORY_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("Молочное и яйца", ("молок", "сыр", "сливк", "творог", "йогурт", "кефир", "масл", "яйц", "сметан")),
    ("Овощи и фрукты", ("карто", "яблок", "банан", "помид", "томат", "огур", "лук", "морков", "апельс", "лимон", "авокад", "зелен", "салат", "виноград", "клубн", "ягод", "перец", "чеснок")),
    ("Хлеб и выпечка", ("хлеб", "батон", "булк", "круасс", "лаваш", "торт", "пирог", "печень")),
    ("Мясо и рыба", ("куриц", "филе", "мяс", "свинин", "говяд", "рыб", "лосос", "кревет", "колбас", "сосиск", "фарш")),
    ("Напитки", ("вод", "сок", "чай", "кофе", "кола", "лимонад", "компот", "вино")),
    ("Сладости и снеки", ("шокол", "конфет", "чипс", "орех", "мармелад", "морожен", "зефир", "мёд", "мед")),
    ("Бытовое", ("мыло", "шампун", "порош", "бумаг", "салфет", "губк", "зубн", "средств", "пакет", "лампоч")),
]


def infer_shopping_category(title: str, explicit: str | None, list_type: str) -> str:
    if explicit and explicit.strip():
        return explicit.strip()[:48]
    if list_type == "other":
        return "Бытовое"
    lower = title.lower()
    for cat, keywords in CATEGORY_KEYWORDS:
        if any(kw in lower for kw in keywords):
            return cat
    return "Другое"


class CreateShoppingRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=160)
    list_type: str = Field(default="groceries")  # groceries | other
    category: str | None = Field(default=None, max_length=48)
    tags: list[str] | None = None


class UpdateShoppingRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    category: str | None = Field(default=None, max_length=48)
    is_bought: bool | None = None
    tags: list[str] | None = None


class CreateTodoRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    assigned_to_user_id: int | None = None
    priority: str = Field(default="normal")  # normal | high
    tags: list[str] | None = None


class UpdateTodoRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    is_done: bool | None = None
    assigned_to_user_id: int | None = None
    clear_assignee: bool = False
    priority: str | None = None
    tags: list[str] | None = None


class CreateCravingRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    tags: list[str] | None = None


class UpdateCravingRequest(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=200)
    is_fulfilled: bool | None = None
    tags: list[str] | None = None


@router.get("")
async def get_home_data(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    members = await get_space_members(db, couple.id)
    members_map = {u.id: serialize_user(u) for u in members}

    shop_res = await db.execute(
        select(ShoppingItem)
        .where(ShoppingItem.couple_id == couple.id)
        .order_by(ShoppingItem.is_bought.asc(), ShoppingItem.created_at.desc())
    )
    shopping = [
        {
            "id": item.id,
            "title": item.title,
            "list_type": item.list_type,
            "category": item.category,
            "tags": parse_tags_json(item.tags_json),
            "is_bought": item.is_bought,
            "added_by": members_map.get(item.added_by_user_id),
        }
        for item in shop_res.scalars().all()
    ]

    todo_res = await db.execute(
        select(TodoItem)
        .where(TodoItem.couple_id == couple.id)
        .order_by(TodoItem.is_done.asc(), TodoItem.priority.asc(), TodoItem.created_at.desc())
    )
    todos = [
        {
            "id": item.id,
            "title": item.title,
            "is_done": item.is_done,
            "priority": item.priority,
            "tags": parse_tags_json(item.tags_json),
            "assigned_to": members_map.get(item.assigned_to_user_id),
            "created_by": members_map.get(item.created_by_user_id),
        }
        for item in todo_res.scalars().all()
    ]

    craving_res = await db.execute(
        select(CravingItem)
        .where(CravingItem.couple_id == couple.id)
        .order_by(CravingItem.is_fulfilled.asc(), CravingItem.created_at.desc())
    )
    cravings = [
        {
            "id": item.id,
            "title": item.title,
            "is_fulfilled": item.is_fulfilled,
            "tags": parse_tags_json(item.tags_json),
            "created_by": members_map.get(item.created_by_user_id),
            "fulfilled_by": members_map.get(item.fulfilled_by_user_id),
        }
        for item in craving_res.scalars().all()
    ]

    return {
        "shopping": shopping,
        "todos": todos,
        "cravings": cravings,
        "categories": SHOPPING_CATEGORIES,
    }


@router.post("/shopping", status_code=status.HTTP_201_CREATED)
async def add_shopping_item(
    body: CreateShoppingRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    list_type = "other" if body.list_type == "other" else "groceries"
    title = body.title.strip()[:160]
    category = infer_shopping_category(title, body.category, list_type)

    cleaned_tags = await register_space_tags(db, couple.id, "shopping", body.tags)
    item = ShoppingItem(
        couple_id=couple.id,
        title=title,
        list_type=list_type,
        category=category,
        tags_json=dump_tags_json(cleaned_tags),
        added_by_user_id=current_user.id,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        item_line = f"{item.title} ({item.category})"
        background_tasks.add_task(
            notify_partner_list_addition,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "shopping",
            item_line,
            couple.name,
            couple.space_type,
            item.id,
        )

    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "list_type": item.list_type,
            "category": item.category,
            "tags": parse_tags_json(item.tags_json),
            "is_bought": item.is_bought,
            "added_by": serialize_user(current_user),
        }
    }


@router.patch("/shopping/{item_id}")
async def update_shopping_item(
    item_id: int,
    body: UpdateShoppingRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(ShoppingItem).where(
            ShoppingItem.id == item_id,
            ShoppingItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Элемент не найден")

    was_bought = bool(item.is_bought)
    text_changed = False
    if body.title is not None and body.title.strip():
        new_title = body.title.strip()[:160]
        if new_title != item.title:
            item.title = new_title
            text_changed = True
    if body.category is not None and body.category.strip():
        new_cat = body.category.strip()[:48]
        if new_cat != item.category:
            item.category = new_cat
            text_changed = True
    if body.is_bought is not None:
        item.is_bought = body.is_bought
        if body.is_bought and not was_bought:
            await record_shopping_bought_event(db, couple.id, current_user.id, item.id)
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "shopping", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)

    await db.commit()
    await db.refresh(item)
    if item.is_bought and not was_bought:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "shopping", [item.id])
    elif text_changed and not item.is_bought:
        background_tasks.add_task(
            sync_notification_item_updated,
            couple.id,
            "shopping",
            item.id,
            f"{item.title} ({item.category})",
        )
    quests_summary = None
    if body.is_bought and not was_bought:
        quests_summary = (await evaluate_quests_state(db, couple, current_user))["summary"]
    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "category": item.category,
            "tags": parse_tags_json(item.tags_json),
            "is_bought": item.is_bought,
        },
        "quests_summary": quests_summary,
    }


@router.delete("/shopping/{item_id}")
async def delete_shopping_item(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(ShoppingItem).where(
            ShoppingItem.id == item_id,
            ShoppingItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Элемент не найден")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "shopping", [deleted_id])
    return {"ok": True}


@router.post("/shopping/clear-bought")
async def clear_bought_shopping(
    background_tasks: BackgroundTasks,
    list_type: str | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    sel = select(ShoppingItem.id).where(
        ShoppingItem.couple_id == couple.id,
        ShoppingItem.is_bought.is_(True),
    )
    stmt = delete(ShoppingItem).where(
        ShoppingItem.couple_id == couple.id,
        ShoppingItem.is_bought.is_(True),
    )
    if list_type in {"groceries", "other"}:
        sel = sel.where(ShoppingItem.list_type == list_type)
        stmt = stmt.where(ShoppingItem.list_type == list_type)
    cleared_ids = [r[0] for r in (await db.execute(sel)).all()]
    await db.execute(stmt)
    await db.commit()
    if cleared_ids:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "shopping", cleared_ids)
    return {"ok": True}


@router.post("/todos", status_code=status.HTTP_201_CREATED)
async def add_todo_item(
    body: CreateTodoRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    members = await get_space_members(db, couple.id)
    member_ids = {m.id for m in members}
    assignee_id = body.assigned_to_user_id if body.assigned_to_user_id in member_ids else None
    priority = "high" if body.priority == "high" else "normal"

    cleaned_tags = await register_space_tags(db, couple.id, "todos", body.tags)
    item = TodoItem(
        couple_id=couple.id,
        title=body.title.strip()[:200],
        assigned_to_user_id=assignee_id,
        priority=priority,
        tags_json=dump_tags_json(cleaned_tags),
        created_by_user_id=current_user.id,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        item_line = f"{item.title} [Важное]" if item.priority == "high" else item.title
        background_tasks.add_task(
            notify_partner_list_addition,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "todos",
            item_line,
            couple.name,
            couple.space_type,
            item.id,
        )

    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "is_done": item.is_done,
            "priority": item.priority,
            "tags": parse_tags_json(item.tags_json),
            "assigned_to_user_id": item.assigned_to_user_id,
        }
    }


@router.patch("/todos/{item_id}")
async def update_todo_item(
    item_id: int,
    body: UpdateTodoRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(TodoItem).where(
            TodoItem.id == item_id,
            TodoItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Задача не найдена")

    was_done = bool(item.is_done)
    text_changed = False
    if body.title is not None and body.title.strip():
        new_title = body.title.strip()[:200]
        if new_title != item.title:
            item.title = new_title
            text_changed = True
    if body.is_done is not None:
        item.is_done = body.is_done
        if body.is_done and not was_done:
            await record_todo_completed_event(db, couple.id, current_user.id, item.id)
    if body.clear_assignee:
        item.assigned_to_user_id = None
    elif body.assigned_to_user_id is not None:
        members = await get_space_members(db, couple.id)
        member_ids = {m.id for m in members}
        if body.assigned_to_user_id in member_ids:
            item.assigned_to_user_id = body.assigned_to_user_id
    if body.priority in {"normal", "high"}:
        if body.priority != item.priority:
            item.priority = body.priority
            text_changed = True
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "todos", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)

    await db.commit()
    await db.refresh(item)
    if item.is_done and not was_done:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "todos", [item.id])
    elif text_changed and not item.is_done:
        updated_line = f"{item.title} [Важное]" if item.priority == "high" else item.title
        background_tasks.add_task(sync_notification_item_updated, couple.id, "todos", item.id, updated_line)
    quests_summary = None
    if body.is_done and not was_done:
        quests_summary = (await evaluate_quests_state(db, couple, current_user))["summary"]
    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "is_done": item.is_done,
            "priority": item.priority,
            "tags": parse_tags_json(item.tags_json),
        },
        "quests_summary": quests_summary,
    }


@router.delete("/todos/{item_id}")
async def delete_todo_item(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(TodoItem).where(
            TodoItem.id == item_id,
            TodoItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Задача не найдена")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "todos", [deleted_id])
    return {"ok": True}


@router.post("/cravings", status_code=status.HTTP_201_CREATED)
async def add_craving_item(
    body: CreateCravingRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    title = body.title.strip()[:200]
    cleaned_tags = await register_space_tags(db, couple.id, "cravings", body.tags)
    item = CravingItem(
        couple_id=couple.id,
        title=title,
        tags_json=dump_tags_json(cleaned_tags),
        created_by_user_id=current_user.id,
    )
    db.add(item)
    await db.commit()
    await db.refresh(item)

    members = await get_space_members(db, couple.id)
    partner = next((m for m in members if m.id != current_user.id), None)
    if partner is not None:
        background_tasks.add_task(
            notify_partner_list_addition,
            couple.id,
            current_user.id,
            current_user.display_name,
            partner.telegram_id,
            "cravings",
            item.title,
            couple.name,
            couple.space_type,
            item.id,
        )

    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "is_fulfilled": item.is_fulfilled,
            "tags": parse_tags_json(item.tags_json),
            "created_by": serialize_user(current_user),
            "fulfilled_by": None,
        }
    }


@router.patch("/cravings/{item_id}")
async def update_craving_item(
    item_id: int,
    body: UpdateCravingRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(CravingItem).where(
            CravingItem.id == item_id,
            CravingItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Желание не найдено")

    was_fulfilled = bool(item.is_fulfilled)
    text_changed = False
    if body.title is not None and body.title.strip():
        new_title = body.title.strip()[:200]
        if new_title != item.title:
            item.title = new_title
            text_changed = True
    if body.is_fulfilled is not None:
        item.is_fulfilled = body.is_fulfilled
        item.fulfilled_by_user_id = current_user.id if body.is_fulfilled else None
        if body.is_fulfilled and not was_fulfilled:
            await record_craving_fulfilled_event(db, couple.id, current_user.id, item.id)
    if body.tags is not None:
        cleaned_tags = await register_space_tags(db, couple.id, "cravings", body.tags)
        item.tags_json = dump_tags_json(cleaned_tags)

    await db.commit()
    await db.refresh(item)
    if item.is_fulfilled and not was_fulfilled:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "cravings", [item.id])
    elif text_changed and not item.is_fulfilled:
        background_tasks.add_task(sync_notification_item_updated, couple.id, "cravings", item.id, item.title)
    quests_summary = None
    if body.is_fulfilled and not was_fulfilled:
        quests_summary = (await evaluate_quests_state(db, couple, current_user))["summary"]
    return {
        "item": {
            "id": item.id,
            "title": item.title,
            "is_fulfilled": item.is_fulfilled,
            "tags": parse_tags_json(item.tags_json),
        },
        "quests_summary": quests_summary,
    }


@router.delete("/cravings/{item_id}")
async def delete_craving_item(
    item_id: int,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    res = await db.execute(
        select(CravingItem).where(
            CravingItem.id == item_id,
            CravingItem.couple_id == couple.id,
        )
    )
    item = res.scalar_one_or_none()
    if item is None:
        raise HTTPException(status_code=404, detail="Желание не найдено")

    deleted_id = item.id
    await db.delete(item)
    await db.commit()
    background_tasks.add_task(sync_notification_item_removed, couple.id, "cravings", [deleted_id])
    return {"ok": True}


@router.post("/cravings/clear-fulfilled")
async def clear_fulfilled_cravings(
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    cleared_ids = [
        r[0]
        for r in (
            await db.execute(
                select(CravingItem.id).where(
                    CravingItem.couple_id == couple.id,
                    CravingItem.is_fulfilled.is_(True),
                )
            )
        ).all()
    ]
    await db.execute(
        delete(CravingItem).where(
            CravingItem.couple_id == couple.id,
            CravingItem.is_fulfilled.is_(True),
        )
    )
    await db.commit()
    if cleared_ids:
        background_tasks.add_task(sync_notification_item_removed, couple.id, "cravings", cleared_ids)
    return {"ok": True}

