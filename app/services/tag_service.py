"""Space-scoped reusable custom tags & default tag presets across all sections."""

from __future__ import annotations

import json
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.dialects.mysql import insert as mysql_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import SpaceTag

VALID_TAG_SCOPES = {"shopping", "todos", "cravings", "places", "wishlist", "dates"}

DEFAULT_TAGS_BY_SCOPE: dict[str, list[str]] = {
    "shopping": ["Срочно", "На ужин", "По акции", "Для дома", "Вкусное"],
    "todos": ["Дом", "Срочно", "Выходные", "Вместе", "Покупки"],
    "cravings": ["Прямо сейчас", "Вкусняшка", "Уют", "Прогулка", "Забота"],
    "places": ["Кафе", "Прогулка", "Кино", "Романтика", "Природа", "Море", "Горы", "Уикенд"],
    "wishlist": ["День рождения", "Праздник", "Для уюта", "Техника", "Одежда", "Мечта"],
    "dates": ["Годовщина", "День рождения", "Поездка", "Праздник", "Важное"],
}


def normalize_tag_name(raw: str | None) -> str:
    cleaned = (raw or "").strip().lstrip("#").strip()
    cleaned = " ".join(cleaned.split())
    return cleaned[:32]


def normalize_tag_list(raw_tags: Iterable[str] | None) -> list[str]:
    if not raw_tags:
        return []
    out: list[str] = []
    seen_lower: set[str] = set()
    for item in raw_tags:
        name = normalize_tag_name(item)
        if not name:
            continue
        low = name.lower()
        if low in seen_lower:
            continue
        seen_lower.add(low)
        out.append(name)
        if len(out) >= 8:
            break
    return out


def parse_tags_json(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return normalize_tag_list(str(x) for x in parsed if x is not None)
    except Exception:
        pass
    return []


def dump_tags_json(tags: Iterable[str] | None) -> str | None:
    cleaned = normalize_tag_list(tags)
    return json.dumps(cleaned, ensure_ascii=False) if cleaned else None


async def register_space_tags(
    db: AsyncSession,
    couple_id: int,
    scope: str,
    tags: Iterable[str] | None,
) -> list[str]:
    """Ensure any custom tags used in an item are saved in space_tags for future quick-selection."""
    cleaned = normalize_tag_list(tags)
    if not cleaned or scope not in VALID_TAG_SCOPES:
        return cleaned

    defaults_low = {t.lower() for t in DEFAULT_TAGS_BY_SCOPE.get(scope, [])}
    res = await db.execute(
        select(SpaceTag.name).where(SpaceTag.couple_id == couple_id, SpaceTag.scope == scope)
    )
    existing_low = {row[0].lower() for row in res.all()}

    to_insert: list[dict[str, object]] = []
    for tag in cleaned:
        low = tag.lower()
        if low in defaults_low or low in existing_low:
            continue
        to_insert.append({"couple_id": couple_id, "scope": scope, "name": tag[:48]})
        existing_low.add(low)

    if to_insert:
        stmt = mysql_insert(SpaceTag).values(to_insert).prefix_with("IGNORE")
        await db.execute(stmt)
        await db.flush()
    return cleaned


async def get_space_tags_map(db: AsyncSession, couple_id: int) -> dict[str, list[str]]:
    """Return merged list of default + custom tags per scope for a space."""
    res = await db.execute(
        select(SpaceTag)
        .where(SpaceTag.couple_id == couple_id)
        .order_by(SpaceTag.id.asc())
    )
    custom_by_scope: dict[str, list[str]] = {s: [] for s in VALID_TAG_SCOPES}
    for row in res.scalars().all():
        if row.scope in custom_by_scope:
            custom_by_scope[row.scope].append(row.name)

    merged: dict[str, list[str]] = {}
    for scope in VALID_TAG_SCOPES:
        combined: list[str] = []
        seen: set[str] = set()
        for t in [*custom_by_scope[scope], *DEFAULT_TAGS_BY_SCOPE.get(scope, [])]:
            low = t.lower()
            if low not in seen:
                seen.add(low)
                combined.append(t)
        merged[scope] = combined
    return merged

