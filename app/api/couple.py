"""Couple pairing, code invite, settings update, and leave endpoints."""

from __future__ import annotations

from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.common import VALID_CURRENCIES, require_couple, serialize_couple
from app.auth import get_current_user
from app.database import get_db
from app.models import Couple, User
from app.services.couple_service import create_couple_for_user, join_couple_by_code
from app.services.pet_logic import serialize_pet_state

router = APIRouter(prefix="/couple", tags=["couple"])


class CreateCoupleRequest(BaseModel):
    couple_name: str | None = Field(default=None, max_length=128)
    pet_species: str = Field(default="hedgehog")
    pet_name: str = Field(default="Пушистик", max_length=64)


class JoinCoupleRequest(BaseModel):
    code: str = Field(..., min_length=4, max_length=32)


class UpdateCoupleRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=128)
    relationship_start_date: date | None = None
    clear_start_date: bool = False
    currency: str | None = None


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
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    couple_data = await serialize_couple(db, couple, current_user)
    pet_data = await serialize_pet_state(db, couple, current_user)
    return {"couple": couple_data, "pet": pet_data}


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
    return {"couple": couple_data, "pet": pet_data}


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
    return {"couple": await serialize_couple(db, couple, current_user)}


@router.post("/leave")
async def leave_couple(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict[str, Any]:
    couple = await require_couple(db, current_user)
    couple_id = couple.id
    current_user.couple_id = None
    await db.flush()

    remaining_res = await db.execute(select(User).where(User.couple_id == couple_id))
    remaining = list(remaining_res.scalars().all())
    if not remaining:
        await db.delete(couple)

    await db.commit()
    return {"ok": True}

