"""Multi-space creation, invite-code pairing, switching, and leaving logic."""

from __future__ import annotations

import secrets
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Couple, CoupleMember, Pet, User
from app.services.notifier import format_space_notification, send_telegram_message, space_actor_role

CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
VALID_SPACE_TYPES = {"couple", "friend"}
SPACE_TYPE_LABELS = {
    "couple": "Пара",
    "friend": "Друг",
}


def normalize_space_type(raw: str | None) -> str:
    val = (raw or "couple").strip().lower()
    return val if val in VALID_SPACE_TYPES else "couple"


def space_type_label(space_type: str | None) -> str:
    return SPACE_TYPE_LABELS.get(normalize_space_type(space_type), "Пара")


async def get_space_members(db: AsyncSession, couple_id: int) -> list[User]:
    res = await db.execute(
        select(User)
        .join(CoupleMember, CoupleMember.user_id == User.id)
        .where(CoupleMember.couple_id == couple_id)
        .order_by(CoupleMember.id.asc())
    )
    return list(res.scalars().all())


async def get_user_spaces(db: AsyncSession, user_id: int) -> list[Couple]:
    res = await db.execute(
        select(Couple)
        .join(CoupleMember, CoupleMember.couple_id == Couple.id)
        .where(CoupleMember.user_id == user_id)
        .order_by(CoupleMember.id.asc())
    )
    return list(res.scalars().all())


async def ensure_active_couple(db: AsyncSession, user: User) -> Couple | None:
    """Resolve user's active space, verifying membership and falling back to another space if needed."""
    spaces = await get_user_spaces(db, user.id)
    if not spaces:
        if user.couple_id is not None:
            user.couple_id = None
            await db.flush()
        return None

    if user.couple_id is not None:
        matched = next((s for s in spaces if s.id == user.couple_id), None)
        if matched is not None:
            return matched

    first = spaces[0]
    user.couple_id = first.id
    await db.flush()
    return first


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
    space_type: str = "couple",
) -> Couple:
    s_type = normalize_space_type(space_type)
    # New spaces always start with Hedgehog by default; species/scenes are customized inside the app
    species = "hedgehog"
    code = await generate_unique_invite_code(db)
    name = (couple_name or f"{user.display_name} & ...").strip()[:128]

    couple = Couple(
        name=name,
        space_type=s_type,
        invite_code=code,
        created_by_user_id=user.id,
        currency="BYN",
    )
    db.add(couple)
    await db.flush()

    db.add(CoupleMember(couple_id=couple.id, user_id=user.id))
    db.add(
        Pet(
            couple_id=couple.id,
            name=(pet_name or "Пушистик").strip()[:64] or "Пушистик",
            species=species,
        )
    )
    user.couple_id = couple.id
    await db.commit()
    await db.refresh(couple, attribute_names=["members"])
    return couple


async def join_couple_by_code(
    db: AsyncSession,
    user: User,
    raw_code: str,
) -> tuple[Couple, User | None]:
    code = normalize_invite_code(raw_code)
    if len(code) < 4:
        raise ValueError("Введите корректный код приглашения")

    res = await db.execute(select(Couple).where(Couple.invite_code == code))
    couple = res.scalar_one_or_none()
    if couple is None:
        raise ValueError("Пространство с таким кодом не найдено")

    members = await get_space_members(db, couple.id)
    if any(m.id == user.id for m in members):
        user.couple_id = couple.id
        await db.commit()
        return couple, next((m for m in members if m.id != user.id), None)

    if len(members) >= 2:
        raise ValueError("В этом пространстве уже есть два участника")

    partner = members[0] if members else None
    db.add(CoupleMember(couple_id=couple.id, user_id=user.id))
    user.couple_id = couple.id

    if partner and (couple.name.endswith("& ...") or couple.name in {"Наша пара", "Наше пространство"}):
        couple.name = f"{partner.display_name} & {user.display_name}"[:128]

    await db.commit()
    await db.refresh(couple, attribute_names=["members"])

    if partner is not None:
        role = space_actor_role(couple.space_type)
        kind_phrase = "вашему пространству друзей" if couple.space_type == "friend" else "вашей паре"
        body = (
            f"{role} {user.display_name} присоединился к {kind_phrase} в Hedgieship. "
            "Заходите вместе заботиться о вашем питомце."
        )
        await send_telegram_message(
            partner.telegram_id,
            format_space_notification(couple.name, couple.space_type, body),
        )

    return couple, partner


async def switch_active_space(db: AsyncSession, user: User, couple_id: int) -> Couple:
    mem_res = await db.execute(
        select(CoupleMember).where(
            CoupleMember.couple_id == couple_id,
            CoupleMember.user_id == user.id,
        )
    )
    if mem_res.scalar_one_or_none() is None:
        raise ValueError("Вы не состоите в выбранном пространстве")

    c_res = await db.execute(select(Couple).where(Couple.id == couple_id))
    couple = c_res.scalar_one_or_none()
    if couple is None:
        raise ValueError("Пространство не найдено")

    user.couple_id = couple.id
    await db.commit()
    await db.refresh(couple, attribute_names=["members"])
    return couple


async def leave_space(db: AsyncSession, user: User, couple_id: int) -> Couple | None:
    await db.execute(
        delete(CoupleMember).where(
            CoupleMember.couple_id == couple_id,
            CoupleMember.user_id == user.id,
        )
    )
    await db.flush()

    next_spaces = await get_user_spaces(db, user.id)
    next_active = next_spaces[0] if next_spaces else None
    user.couple_id = next_active.id if next_active else None
    await db.flush()

    remaining_members = await get_space_members(db, couple_id)
    if not remaining_members:
        await db.execute(delete(Couple).where(Couple.id == couple_id))
        await db.flush()

    await db.commit()
    return next_active
