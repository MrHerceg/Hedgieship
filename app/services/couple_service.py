"""Shared couple creation, invite-code pairing, and unlinking logic."""

from __future__ import annotations

import secrets
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Couple, Pet, User
from app.services.notifier import send_telegram_message

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"


async def generate_unique_invite_code(db: AsyncSession) -> str:
    for _ in range(25):
        code = "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        existing = await db.execute(select(Couple.id).where(Couple.invite_code == code))
        if existing.scalar_one_or_none() is None:
            return code
    raise RuntimeError("Could not generate unique invite code")


def normalize_invite_code(raw: str) -> str:
    cleaned = raw.strip().upper().replace(" ", "").replace("-", "")
    if cleaned.startswith("INVITE_"):
        cleaned = cleaned[7:]
    if cleaned.startswith("HDG") and len(cleaned) == 9:
        cleaned = cleaned[3:]
    return cleaned


async def create_couple_for_user(
    db: AsyncSession,
    user: User,
    couple_name: str | None = None,
    pet_species: str = "hedgehog",
    pet_name: str = "Пушистик",
) -> Couple:
    if user.couple_id is not None:
        raise ValueError("Вы уже состоите в паре")

    species = pet_species if pet_species in {"hedgehog", "bear"} else "hedgehog"
    code = await generate_unique_invite_code(db)
    name = (couple_name or f"{user.display_name} & ...").strip()[:128]

    couple = Couple(
        name=name,
        invite_code=code,
        created_by_user_id=user.id,
        currency="BYN",
    )
    db.add(couple)
    await db.flush()

    pet = Pet(
        couple_id=couple.id,
        name=(pet_name or "Пушистик").strip()[:64] or "Пушистик",
        species=species,
    )
    db.add(pet)
    user.couple_id = couple.id
    await db.commit()
    await db.refresh(couple)
    return couple


async def join_couple_by_code(
    db: AsyncSession,
    user: User,
    raw_code: str,
) -> tuple[Couple, User | None]:
    if user.couple_id is not None:
        raise ValueError("Вы уже состоите в паре. Сначала выйдите из текущей пары в настройках.")

    code = normalize_invite_code(raw_code)
    if len(code) < 4:
        raise ValueError("Введите корректный код приглашения")

    res = await db.execute(select(Couple).where(Couple.invite_code == code))
    couple = res.scalar_one_or_none()
    if couple is None:
        raise ValueError("Пара с таким кодом не найдена")

    members_res = await db.execute(select(User).where(User.couple_id == couple.id))
    members = list(members_res.scalars().all())
    if any(m.id == user.id for m in members):
        return couple, next((m for m in members if m.id != user.id), None)
    if len(members) >= 2:
        raise ValueError("В этой паре уже есть два партнёра")

    partner = members[0] if members else None
    user.couple_id = couple.id

    if partner and (couple.name.endswith("& ...") or couple.name == "Наша пара"):
        couple.name = f"{partner.display_name} & {user.display_name}"[:128]

    await db.commit()
    await db.refresh(couple)

    if partner is not None:
        await send_telegram_message(
            partner.telegram_id,
            f"{user.display_name} присоединился к вашей паре в Hedgieship. "
            "Заходите вместе заботиться о вашем питомце.",
        )

    return couple, partner

