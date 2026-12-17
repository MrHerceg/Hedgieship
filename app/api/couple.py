"""Spaces (couples & friends): list, switch, create, join by code, update, and leave."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import (
    VALID_CURRENCIES,
    require_couple,
    serialize_couple,
    serialize_user_spaces,
)
from app.auth import get_current_user
from app.database import get_db
from app.models import User
from app.services.couple_service import (
    VALID_SPACE_TYPES,
    create_couple_for_user,
    join_couple_by_code,
    leave_space,
    normalize_space_type,
    switch_active_space,
)
from app.services.pet_logic import serialize_pet_state

router = APIRouter(prefix="/couple", tags=["couple"])


class CreateCoupleRequest(BaseModel):
    couple_name: str | None = Field(default=None, max_length=128)
    space_type: str = Field(default="couple")  # couple | friend
    pet_species: str = Field(default="hedgehog")
    pet_name: str = Field(default="Пушистик", max_length=64)


class JoinCoupleRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=32)


class SwitchSpaceRequest(BaseModel):
    couple_id: int


class UpdateCoupleRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    space_type: str | None = None
    relationship_start_date: date | None = None
    clear_start_date: bool = False
    currency: str | None = None


@router.get("/spaces")
async def list_spaces(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    spaces = await serialize_user_spaces(db, current_user)
    await db.commit()
    return {"spaces": spaces}


@router.post("/switch")
async def switch_space(
    body: SwitchSpaceRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        couple = await switch_active_space(db=db, user=current_user, couple_id=body.couple_id)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    couple_data = await serialize_couple(db, couple, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    spaces = await serialize_user_spaces(db, current_user)
    await db.commit()
    return {"couple": couple_data, "pet": pet_data, "spaces": spaces}


@router.post("/create")
async def create_couple(
    body: CreateCoupleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        couple = await create_couple_for_user(
            db=db,
            user=current_user,
            couple_name=body.couple_name,
            pet_species=body.pet_species,
            pet_name=body.pet_name,
            space_type=normalize_space_type(body.space_type),
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    couple_data = await serialize_couple(db, couple, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    spaces = await serialize_user_spaces(db, current_user)
    await db.commit()
    return {"couple": couple_data, "pet": pet_data, "spaces": spaces}


@router.post("/join")
async def join_couple(
    body: JoinCoupleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    try:
        couple, _ = await join_couple_by_code(db=db, user=current_user, raw_code=body.code)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    couple_data = await serialize_couple(db, couple, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    spaces = await serialize_user_spaces(db, current_user)
    await db.commit()
    return {"couple": couple_data, "pet": pet_data, "spaces": spaces}


@router.patch("")
async def update_couple(
    body: UpdateCoupleRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)

    if body.name is not None:
        cleaned = body.name.strip()
        if cleaned:
            couple.name = cleaned[:128]

    if body.space_type is not None:
        st = body.space_type.strip().lower()
        if st not in VALID_SPACE_TYPES:
            raise HTTPException(status_code=400, detail="Допустимые типы пространства: couple или friend")
        couple.space_type = st

    if body.clear_start_date:
        couple.relationship_start_date = None
    elif body.relationship_start_date is not None:
        couple.relationship_start_date = body.relationship_start_date

    if body.currency is not None:
        curr = body.currency.upper().strip()
        if curr not in VALID_CURRENCIES:
            raise HTTPException(status_code=400, detail="Неподдерживаемая валюта")
        couple.currency = curr

    await db.commit()
    await db.refresh(couple)
    return {
        "couple": await serialize_couple(db, couple, current_user),
        "spaces": await serialize_user_spaces(db, current_user),
    }


@router.post("/leave")
async def leave_couple(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    next_active = await leave_space(db=db, user=current_user, couple_id=couple.id)
    spaces = await serialize_user_spaces(db, current_user)
    await db.commit()
    return {
        "ok": True,
        "next_couple_id": next_active.id if next_active else None,
        "spaces": spaces,
    }
