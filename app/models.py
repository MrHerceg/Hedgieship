"""MySQL 8.0 SQLAlchemy ORM models for Hedgieship."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class CoupleMember(Base):
    __tablename__ = "couple_members"
    __table_args__ = (UniqueConstraint("couple_id", "user_id", name="uq_couple_member"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    joined_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class Couple(Base):
    __tablename__ = "couples"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(128), default="Наша пара", nullable=False)
    space_type: Mapped[str] = mapped_column(String(16), default="couple", nullable=False)  # couple | friend
    invite_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, nullable=False)
    relationship_start_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    currency: Mapped[str] = mapped_column(String(8), default="BYN", nullable=False)
    theme: Mapped[str] = mapped_column(String(32), default="pearl_rose", nullable=False)
    created_by_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)

    members: Mapped[list[User]] = relationship(
        "User",
        secondary="couple_members",
        lazy="noload",
        passive_deletes=True,
    )
    pet: Mapped[Pet | None] = relationship("Pet", back_populates="couple", uselist=False, lazy="noload")


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    telegram_id: Mapped[int] = mapped_column(BigInteger, unique=True, index=True, nullable=False)
    username: Mapped[str | None] = mapped_column(String(128), nullable=True)
    first_name: Mapped[str] = mapped_column(String(128), default="Пользователь", nullable=False)
    last_name: Mapped[str | None] = mapped_column(String(128), nullable=True)
    avatar_file_id: Mapped[str | None] = mapped_column(String(256), nullable=True)
    avatar_checked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    # Active space pointer (user can belong to multiple spaces via couple_members)
    couple_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="SET NULL"), index=True, nullable=True
    )
    theme: Mapped[str] = mapped_column(String(32), default="pearl_rose", nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    couple: Mapped[Couple | None] = relationship("Couple", foreign_keys=[couple_id], lazy="noload")

    @property
    def display_name(self) -> str:
        return self.first_name or (f"@{self.username}" if self.username else f"ID {self.telegram_id}")


class Pet(Base):
    __tablename__ = "pets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(64), default="Пушистик", nullable=False)
    species: Mapped[str] = mapped_column(String(16), default="hedgehog", nullable=False)  # hedgehog | bear | cat | dog | reindeer
    scene: Mapped[str] = mapped_column(String(32), default="none", nullable=False)  # none | cozy_room | meadow | evening_terrace | cafe_window | winter_village
    acc_head: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    acc_eyes: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    acc_neck: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    decor_top: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    decor_left: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    decor_right: Mapped[str] = mapped_column(String(40), default="none", nullable=False)
    level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    streak_days: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    best_streak: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    freezes_remaining: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    last_streak_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    couple: Mapped[Couple] = relationship("Couple", back_populates="pet")


class PetSpeciesProgress(Base):
    """Per-species level, XP, and selectable display age/stage for a space's shared pet."""

    __tablename__ = "pet_species_progress"
    __table_args__ = (UniqueConstraint("pet_id", "species", name="uq_pet_species_progress"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    species: Mapped[str] = mapped_column(String(16), nullable=False)  # hedgehog | bear | cat | dog | reindeer
    level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_xp: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    display_stage: Mapped[str] = mapped_column(String(16), default="baby", nullable=False)  # baby | teen | adult
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class PetStreakFreeze(Base):
    __tablename__ = "pet_streak_freezes"
    __table_args__ = (UniqueConstraint("pet_id", "freeze_date", name="uq_pet_freeze_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    freeze_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    used_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class PetDailyFeed(Base):
    __tablename__ = "pet_daily_feeds"
    __table_args__ = (UniqueConstraint("pet_id", "user_id", "feed_date", name="uq_pet_user_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    feed_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    taps: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class PetDailySynergy(Base):
    __tablename__ = "pet_daily_synergy"
    __table_args__ = (UniqueConstraint("pet_id", "feed_date", name="uq_pet_synergy_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    pet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    feed_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    bonus_awarded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class DailyMood(Base):
    __tablename__ = "daily_moods"
    __table_args__ = (UniqueConstraint("user_id", "mood_date", name="uq_user_mood_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    mood_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    mood: Mapped[str] = mapped_column(String(16), nullable=False)  # great | ok | sad
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class ImportantDate(Base):
    __tablename__ = "important_dates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    event_date: Mapped[date] = mapped_column(Date, nullable=False)
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="special", nullable=False)
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class ShoppingItem(Base):
    __tablename__ = "shopping_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    list_type: Mapped[str] = mapped_column(String(24), default="groceries", nullable=False)  # groceries | other
    category: Mapped[str] = mapped_column(String(48), default="Другое", nullable=False)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_bought: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    added_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class TodoItem(Base):
    __tablename__ = "todo_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    is_done: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    assigned_to_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    priority: Mapped[str] = mapped_column(String(16), default="normal", nullable=False)  # normal | high
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class CravingItem(Base):
    """Simple right-now wants inside Home/Todos ('Хочу обнимашек', 'Хочу сок', 'Хочу гулять')."""

    __tablename__ = "craving_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    is_fulfilled: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    fulfilled_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class WishlistItem(Base):
    __tablename__ = "wishlist_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    category: Mapped[str] = mapped_column(
        String(24), default="gifts", index=True, nullable=False
    )  # gifts | watch | dreams
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    price: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    currency: Mapped[str | None] = mapped_column(String(8), nullable=True)
    link: Mapped[str | None] = mapped_column(String(512), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    note: Mapped[str | None] = mapped_column(String(600), nullable=True)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    priority: Mapped[str] = mapped_column(String(16), default="normal", nullable=False)  # normal | high
    reserved_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    is_gifted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class WeeklyCheckin(Base):
    __tablename__ = "weekly_checkins"
    __table_args__ = (
        UniqueConstraint("couple_id", "user_id", "week_start", name="uq_checkin_couple_user_week"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    week_start: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    answers_json: Mapped[str] = mapped_column(String(1024), nullable=False)
    avg_score: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False)
    note: Mapped[str | None] = mapped_column(String(400), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class NotificationBatch(Base):
    __tablename__ = "notification_batches"
    __table_args__ = (
        UniqueConstraint("couple_id", "actor_user_id", "kind", name="uq_notify_batch_actor_kind"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    recipient_telegram_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    kind: Mapped[str] = mapped_column(String(24), nullable=False)  # shopping | todos
    telegram_message_id: Mapped[int] = mapped_column(BigInteger, nullable=False)
    items_json: Mapped[str] = mapped_column(Text, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class TrackedNotification(Base):
    """Live-tracked Telegram notifications (batched lists & item alerts) that edit or auto-delete on completion/deletion."""

    __tablename__ = "tracked_notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    actor_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    space_name: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    space_type: Mapped[str] = mapped_column(String(16), default="couple", nullable=False)
    recipient_telegram_id: Mapped[int] = mapped_column(BigInteger, index=True, nullable=False)
    kind: Mapped[str] = mapped_column(String(24), index=True, nullable=False)
    telegram_message_id: Mapped[int] = mapped_column(BigInteger, index=True, nullable=False)
    items_json: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class WeeklyCheckinNotification(Base):
    """Deduplication log for Saturday 08:00 AM weekly check-in opening notifications."""

    __tablename__ = "weekly_checkin_notifications"
    __table_args__ = (
        UniqueConstraint("couple_id", "week_start", name="uq_checkin_notif_couple_week"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    week_start: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    sent_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class PlaceItem(Base):
    __tablename__ = "place_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    created_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    section: Mapped[str] = mapped_column(String(16), default="date", index=True, nullable=False)  # date | trip
    place_kind: Mapped[str] = mapped_column(
        String(24), default="planned", nullable=False
    )  # date: planned | spontaneous ; trip: city | trip
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    location: Mapped[str | None] = mapped_column(String(220), nullable=True)
    event_date: Mapped[date | None] = mapped_column(Date, index=True, nullable=True)
    event_time: Mapped[str | None] = mapped_column(String(5), nullable=True)  # HH:MM
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    budget_tier: Mapped[str | None] = mapped_column(String(16), nullable=True)  # cheap | medium | expensive
    budget_amount: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    budget_currency: Mapped[str | None] = mapped_column(String(8), nullable=True)
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    image_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    is_surprise: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    surprise_revealed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_visited: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    visited_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    remind_day_before: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    remind_2h_before: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    reminded_day_before: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    reminded_2h_before: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class SpaceTag(Base):
    __tablename__ = "space_tags"
    __table_args__ = (UniqueConstraint("couple_id", "scope", "name", name="uq_space_tag_couple_scope_name"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    scope: Mapped[str] = mapped_column(
        String(24), index=True, nullable=False
    )  # shopping | todos | places | wishlist | dates
    name: Mapped[str] = mapped_column(String(48), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class QuestProgressEvent(Base):
    """Anti-farm deduplicated action log for daily/weekly quests."""

    __tablename__ = "quest_progress_events"
    __table_args__ = (
        UniqueConstraint(
            "couple_id",
            "event_type",
            "period_key",
            "entity_id",
            name="uq_quest_event_dedup",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    event_type: Mapped[str] = mapped_column(String(32), index=True, nullable=False)
    period_key: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    entity_id: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class QuestClaim(Base):
    """Persisted manual reward claims for daily, weekly, and streak milestone quests."""

    __tablename__ = "quest_claims"
    __table_args__ = (
        UniqueConstraint("couple_id", "quest_key", "period_key", name="uq_quest_claim"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    quest_key: Mapped[str] = mapped_column(String(40), index=True, nullable=False)
    period_key: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    claimed_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    xp_awarded: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    species_awarded: Mapped[str] = mapped_column(String(16), default="hedgehog", nullable=False)
    freeze_awarded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    claimed_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class Match3UserProgress(Base):
    """Per-user looping 100-level Match-3 progress within a space."""

    __tablename__ = "match3_user_progress"
    __table_args__ = (UniqueConstraint("couple_id", "user_id", name="uq_match3_couple_user"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    current_level: Mapped[int] = mapped_column(Integer, default=1, nullable=False)  # 1..100
    cycle: Mapped[int] = mapped_column(Integer, default=1, nullable=False)  # 1, 2, ...
    total_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    best_score: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class Match3DailyPlay(Base):
    """Daily Match-3 completion counts per user inside a space for XP cap & Duet Bonus."""

    __tablename__ = "match3_daily_plays"
    __table_args__ = (
        UniqueConstraint("couple_id", "user_id", "play_date", name="uq_match3_daily_play"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    play_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    levels_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    xp_awarded_levels: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    mallet_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    shuffle_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    hint_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


class Match3DailyDuet(Base):
    """Tracks whether the +15 XP Match-3 Duet Bonus was awarded for a space on a given day."""

    __tablename__ = "match3_daily_duets"
    __table_args__ = (UniqueConstraint("couple_id", "play_date", name="uq_match3_daily_duet"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    play_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    bonus_awarded: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    awarded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class LoveCoupon(Base):
    """Giftable love/wish coupon cards between partners inside a couple space."""

    __tablename__ = "love_coupons"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    created_by_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    recipient_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    description: Mapped[str | None] = mapped_column(String(400), nullable=True)
    icon_key: Mapped[str] = mapped_column(String(32), default="heart", nullable=False)
    color_theme: Mapped[str] = mapped_column(String(24), default="rose", nullable=False)
    expires_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    is_used: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    used_by_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class TimeCapsuleLetter(Base):
    """Sealed time-capsule letter to partner that unlocks only on open_date."""

    __tablename__ = "time_capsule_letters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    sender_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    recipient_user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    envelope_theme: Mapped[str] = mapped_column(String(24), default="cream", nullable=False)
    open_date: Mapped[date] = mapped_column(Date, index=True, nullable=False)
    is_opened: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    opened_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    unlock_notified: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class PiggyBank(Base):
    """Dream savings piggy bank (shared or personal; partner sees progress, personal edits are owner-only)."""

    __tablename__ = "piggy_banks"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    scope: Mapped[str] = mapped_column(String(16), default="shared", index=True, nullable=False)  # shared | personal
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    note: Mapped[str | None] = mapped_column(String(400), nullable=True)
    icon_key: Mapped[str] = mapped_column(String(32), default="piggy", nullable=False)
    color_theme: Mapped[str] = mapped_column(String(24), default="rose", nullable=False)
    target_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    current_amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"), nullable=False)
    currency: Mapped[str] = mapped_column(String(8), default="BYN", nullable=False)
    is_broken: Mapped[bool] = mapped_column(Boolean, default=False, index=True, nullable=False)
    broken_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class PiggyBankEntry(Base):
    """Transaction log (deposits and withdrawals) for a PiggyBank."""

    __tablename__ = "piggy_bank_entries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    piggy_bank_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("piggy_banks.id", ondelete="CASCADE"), index=True, nullable=False
    )
    user_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    note: Mapped[str | None] = mapped_column(String(200), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


class PetInteractionLog(Base):
    """Mini-actions and cute pet notes sent to partner (powers 10-min cooldown & stage speech bubble)."""

    __tablename__ = "pet_interaction_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    couple_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("couples.id", ondelete="CASCADE"), index=True, nullable=False
    )
    pet_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("pets.id", ondelete="CASCADE"), index=True, nullable=False
    )
    actor_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    action_type: Mapped[str] = mapped_column(String(24), nullable=False)  # pet | play | hug | kiss | wave | highfive
    message_text: Mapped[str | None] = mapped_column(String(200), nullable=True)
    notified_partner: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True, nullable=False)

