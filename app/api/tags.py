"""Reusable space tags endpoint (list and create custom tags across sections)."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import require_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.services.tag_service import (
    VALID_TAG_SCOPES,
    get_space_tags_map,
    normalize_tag_name,
    register_space_tags,
)

router = APIRouter(prefix="/tags", tags=["tags"])


class CreateTagRequest(BaseModel):
    scope: str = Field(..., min_length=2, max_length=24)
    name: str = Field(..., min_length=1, max_length=48)


@router.get("")
async def list_space_tags(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    tags_map = await get_space_tags_map(db, couple.id)
    return {"tags": tags_map}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_space_tag(
    body: CreateTagRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    scope = body.scope.strip().lower()
    if scope not in VALID_TAG_SCOPES:
        raise HTTPException(status_code=400, detail="Недопустимый раздел для тега")

    name = normalize_tag_name(body.name)
    if not name:
        raise HTTPException(status_code=400, detail="Введите название тега")

    await register_space_tags(db, couple.id, scope, [name])
    await db.commit()
    tags_map = await get_space_tags_map(db, couple.id)
    return {"tag": name, "tags": tags_map}

