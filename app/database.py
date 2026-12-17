"""Async SQLAlchemy engine and session management for MySQL 8.0."""

from __future__ import annotations

from collections.abc import AsyncGenerator

import pymysql
from sqlalchemy import text
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

from app.config import settings


class Base(DeclarativeBase):
    pass


engine = create_async_engine(
    settings.database_url,
    echo=False,
    pool_pre_ping=True,
    pool_recycle=1800,
    pool_size=10,
    max_overflow=20,
)

async_session_factory = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autoflush=False,
)


def ensure_database_exists() -> None:
    """Create the MySQL schema if it does not already exist."""
    conn = pymysql.connect(
        host=settings.mysql_host,
        port=settings.mysql_port,
        user=settings.mysql_user,
        password=settings.mysql_password,
        charset="utf8mb4",
    )
    try:
        with conn.cursor() as cur:
            cur.execute(
                f"CREATE DATABASE IF NOT EXISTS `{settings.mysql_database}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        conn.commit()
    finally:
        conn.close()


async def _run_safe_migrations(conn) -> None:
    """Apply non-destructive schema upgrades for existing MySQL databases."""
    # 1. Add wishlist_items.category if upgrading from initial schema
    col_check = await conn.execute(
        text(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'wishlist_items' AND COLUMN_NAME = 'category'"
        ),
        {"db": settings.mysql_database},
    )
    if col_check.scalar_one() == 0:
        await conn.execute(
            text(
                "ALTER TABLE wishlist_items "
                "ADD COLUMN category VARCHAR(24) NOT NULL DEFAULT 'gifts' AFTER owner_user_id, "
                "ADD INDEX ix_wishlist_items_category (category)"
            )
        )

    # 2. Expand wishlist_items.note length from 300 to 600 chars for richer dream/movie descriptions
    note_check = await conn.execute(
        text(
            "SELECT CHARACTER_MAXIMUM_LENGTH FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'wishlist_items' AND COLUMN_NAME = 'note'"
        ),
        {"db": settings.mysql_database},
    )
    note_len = note_check.scalar_one_or_none()
    if note_len is not None and int(note_len) < 600:
        await conn.execute(
            text("ALTER TABLE wishlist_items MODIFY COLUMN note VARCHAR(600) NULL")
        )

    # 3. Add pets.freezes_remaining (default 3 freezes per couple) if upgrading
    freeze_col = await conn.execute(
        text(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'pets' AND COLUMN_NAME = 'freezes_remaining'"
        ),
        {"db": settings.mysql_database},
    )
    if freeze_col.scalar_one() == 0:
        await conn.execute(
            text(
                "ALTER TABLE pets "
                "ADD COLUMN freezes_remaining INT NOT NULL DEFAULT 3 AFTER best_streak"
            )
        )

    # 4. Add couples.space_type ('couple' | 'friend'), defaulting existing couples to 'couple'
    space_type_col = await conn.execute(
        text(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'couples' AND COLUMN_NAME = 'space_type'"
        ),
        {"db": settings.mysql_database},
    )
    if space_type_col.scalar_one() == 0:
        await conn.execute(
            text(
                "ALTER TABLE couples "
                "ADD COLUMN space_type VARCHAR(16) NOT NULL DEFAULT 'couple' AFTER name"
            )
        )

    # 5. Backfill couple_members from existing users.couple_id so every existing couple member is preserved
    await conn.execute(
        text(
            "INSERT IGNORE INTO couple_members (couple_id, user_id) "
            "SELECT couple_id, id FROM users WHERE couple_id IS NOT NULL"
        )
    )


async def init_db() -> None:
    """Ensure schema exists, create tables, and apply safe migrations."""
    ensure_database_exists()
    # Import models so metadata is populated before create_all
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        await _run_safe_migrations(conn)


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_factory() as session:
        yield session

