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


import os

engine = create_async_engine(
    settings.database_url,
    echo=False,
    pool_pre_ping=True,
    pool_recycle=1800,
    pool_size=int(os.getenv("MYSQL_POOL_SIZE", "3")),
    max_overflow=int(os.getenv("MYSQL_MAX_OVERFLOW", "5")),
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

    # Helper for idempotent ADD COLUMN migrations
    async def _ensure_col(table_name: str, col_name: str, alter_sql: str) -> None:
        chk = await conn.execute(
            text(
                "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
                "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = :tbl AND COLUMN_NAME = :col"
            ),
            {"db": settings.mysql_database, "tbl": table_name, "col": col_name},
        )
        if chk.scalar_one() == 0:
            await conn.execute(text(alter_sql))

    # 6. Add pets.scene (custom backdrop behind pet)
    await _ensure_col(
        "pets",
        "scene",
        "ALTER TABLE pets ADD COLUMN scene VARCHAR(32) NOT NULL DEFAULT 'none' AFTER species",
    )

    # 7. Add trip budget fields to place_items
    await _ensure_col(
        "place_items",
        "budget_tier",
        "ALTER TABLE place_items ADD COLUMN budget_tier VARCHAR(16) NULL AFTER description",
    )
    await _ensure_col(
        "place_items",
        "budget_amount",
        "ALTER TABLE place_items ADD COLUMN budget_amount DECIMAL(12, 2) NULL AFTER budget_tier",
    )
    await _ensure_col(
        "place_items",
        "budget_currency",
        "ALTER TABLE place_items ADD COLUMN budget_currency VARCHAR(8) NULL AFTER budget_amount",
    )

    # 8. Add tags_json column across all record tables
    for tbl in ("important_dates", "shopping_items", "todo_items", "craving_items", "wishlist_items", "place_items"):
        await _ensure_col(
            tbl,
            "tags_json",
            f"ALTER TABLE {tbl} ADD COLUMN tags_json TEXT NULL",
        )

    # 9. Add per-space shared theme on couples (backfill from existing member's theme once)
    theme_col = await conn.execute(
        text(
            "SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS "
            "WHERE TABLE_SCHEMA = :db AND TABLE_NAME = 'couples' AND COLUMN_NAME = 'theme'"
        ),
        {"db": settings.mysql_database},
    )
    if theme_col.scalar_one() == 0:
        await conn.execute(
            text(
                "ALTER TABLE couples "
                "ADD COLUMN theme VARCHAR(32) NOT NULL DEFAULT 'pearl_rose' AFTER currency"
            )
        )
        await conn.execute(
            text(
                "UPDATE couples c "
                "JOIN (SELECT couple_id, MIN(user_id) AS uid FROM couple_members GROUP BY couple_id) cm "
                "  ON cm.couple_id = c.id "
                "JOIN users u ON u.id = cm.uid "
                "SET c.theme = u.theme "
                "WHERE u.theme IN ('pearl_rose', 'mint_cream', 'sky_silk', 'peach_sunset')"
            )
        )

    # 10. Migrate existing pet level & XP onto each couple's currently selected species (one-time per pet)
    await conn.execute(
        text(
            "INSERT IGNORE INTO pet_species_progress (pet_id, species, level, xp, total_xp, display_stage) "
            "SELECT "
            "  p.id, "
            "  p.species, "
            "  p.level, "
            "  p.xp, "
            "  p.total_xp, "
            "  CASE "
            "    WHEN p.level < 5 THEN 'baby' "
            "    WHEN p.level < 10 THEN 'teen' "
            "    ELSE 'adult' "
            "  END "
            "FROM pets p "
            "WHERE NOT EXISTS ( "
            "  SELECT 1 FROM pet_species_progress psp WHERE psp.pet_id = p.id "
            ")"
        )
    )

    # 11. Enforce updated growth stage thresholds (teen >= 5, adult >= 10) on persisted display_stage
    await conn.execute(
        text(
            "UPDATE pet_species_progress "
            "SET display_stage = 'baby' "
            "WHERE level < 5 AND display_stage <> 'baby'"
        )
    )
    await conn.execute(
        text(
            "UPDATE pet_species_progress "
            "SET display_stage = 'teen' "
            "WHERE level >= 5 AND level < 10 AND display_stage = 'adult'"
        )
    )

    # 12. Track daily Match-3 helper tool usage per user per day (resets at 00:00 local time)
    await _ensure_col(
        "match3_daily_plays",
        "mallet_used",
        "ALTER TABLE match3_daily_plays ADD COLUMN mallet_used INT NOT NULL DEFAULT 0 AFTER xp_awarded_levels",
    )
    await _ensure_col(
        "match3_daily_plays",
        "shuffle_used",
        "ALTER TABLE match3_daily_plays ADD COLUMN shuffle_used INT NOT NULL DEFAULT 0 AFTER mallet_used",
    )
    await _ensure_col(
        "match3_daily_plays",
        "hint_used",
        "ALTER TABLE match3_daily_plays ADD COLUMN hint_used INT NOT NULL DEFAULT 0 AFTER shuffle_used",
    )

    # 13. Add pet wardrobe (3 accessory slots) and room decor (3 combinable scene zones) columns
    await _ensure_col(
        "pets",
        "acc_head",
        "ALTER TABLE pets ADD COLUMN acc_head VARCHAR(40) NOT NULL DEFAULT 'none' AFTER scene",
    )
    await _ensure_col(
        "pets",
        "acc_eyes",
        "ALTER TABLE pets ADD COLUMN acc_eyes VARCHAR(40) NOT NULL DEFAULT 'none' AFTER acc_head",
    )
    await _ensure_col(
        "pets",
        "acc_neck",
        "ALTER TABLE pets ADD COLUMN acc_neck VARCHAR(40) NOT NULL DEFAULT 'none' AFTER acc_eyes",
    )
    await _ensure_col(
        "pets",
        "decor_top",
        "ALTER TABLE pets ADD COLUMN decor_top VARCHAR(40) NOT NULL DEFAULT 'none' AFTER acc_neck",
    )
    await _ensure_col(
        "pets",
        "decor_left",
        "ALTER TABLE pets ADD COLUMN decor_left VARCHAR(40) NOT NULL DEFAULT 'none' AFTER decor_top",
    )
    await _ensure_col(
        "pets",
        "decor_right",
        "ALTER TABLE pets ADD COLUMN decor_right VARCHAR(40) NOT NULL DEFAULT 'none' AFTER decor_left",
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

