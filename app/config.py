"""Application configuration and timezone utilities."""

from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import quote_plus
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")


def _load_timezone(tz_name: str):
    try:
        return ZoneInfo(tz_name)
    except (ZoneInfoNotFoundError, KeyError):
        # Fallback to UTC+3 (Moscow) if Windows lacks tzdata package
        return timezone(timedelta(hours=3))


@dataclass
class Settings:
    bot_token: str = os.getenv("BOT_TOKEN", "").strip()
    bot_username: str = os.getenv("BOT_USERNAME", "Hedgieship_bot").strip().lstrip("@")

    mysql_host: str = os.getenv("MYSQL_HOST", "127.0.0.1").strip()
    mysql_port: int = int(os.getenv("MYSQL_PORT", "3306"))
    mysql_user: str = os.getenv("MYSQL_USER", "root").strip()
    mysql_password: str = os.getenv("MYSQL_PASSWORD", "root")
    mysql_database: str = os.getenv("MYSQL_DATABASE", "hedgieship").strip()

    app_host: str = os.getenv("APP_HOST", "127.0.0.1").strip()
    app_port: int = int(os.getenv("APP_PORT", "8000"))
    app_timezone: str = os.getenv("APP_TIMEZONE", "Europe/Moscow").strip()
    webapp_url: str = os.getenv("WEBAPP_URL", "").strip().rstrip("/")
    allow_dev_auth: bool = os.getenv("ALLOW_DEV_AUTH", "false").lower() in {"1", "true", "yes"}

    uploads_dir: Path = PROJECT_ROOT / "uploads"
    static_dir: Path = PROJECT_ROOT / "app" / "static"

    @property
    def database_url(self) -> str:
        user = quote_plus(self.mysql_user)
        password = quote_plus(self.mysql_password)
        return (
            f"mysql+aiomysql://{user}:{password}"
            f"@{self.mysql_host}:{self.mysql_port}/{self.mysql_database}?charset=utf8mb4"
        )

    @property
    def tz(self):
        return _load_timezone(self.app_timezone)

    def now_local(self) -> datetime:
        return datetime.now(self.tz)

    def today_local(self) -> date:
        return self.now_local().date()


settings = Settings()
settings.uploads_dir.mkdir(parents=True, exist_ok=True)

