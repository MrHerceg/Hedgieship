"""Unified single-process runner for Hedgieship: FastAPI web app + Telegram bot + reminder loop."""

from __future__ import annotations

import argparse
import asyncio
import logging
import sys

import uvicorn
from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.memory import MemoryStorage

from app.bot.handlers import bot_router, configure_bot_ui
from app.config import settings
from app.database import engine, init_db
from app.main import app
from app.services.place_reminders import run_place_reminders_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("hedgieship.runner")


async def run_all(skip_bot: bool) -> None:
    await init_db()
    logger.info(
        "MySQL schema initialized on %s:%s/%s",
        settings.mysql_host,
        settings.mysql_port,
        settings.mysql_database,
    )

    uv_config = uvicorn.Config(
        app=app,
        host=settings.app_host,
        port=settings.app_port,
        log_level="info",
    )
    server = uvicorn.Server(uv_config)
    tasks: list[asyncio.Task] = [asyncio.create_task(server.serve(), name="fastapi")]

    bot: Bot | None = None
    dp: Dispatcher | None = None
    if not skip_bot and settings.bot_token:
        bot = Bot(token=settings.bot_token)
        dp = Dispatcher(storage=MemoryStorage())
        dp.include_router(bot_router)
        await configure_bot_ui(bot)

        async def _run_bot() -> None:
            logger.info("Starting Telegram bot polling (@%s)...", settings.bot_username)
            await dp.start_polling(bot, handle_signals=False)

        tasks.append(asyncio.create_task(_run_bot(), name="telegram_bot"))
        tasks.append(asyncio.create_task(run_place_reminders_loop(60), name="place_reminders"))
    elif not skip_bot:
        logger.warning("BOT_TOKEN is empty; Telegram bot polling disabled.")

    try:
        done, pending = await asyncio.wait(tasks, return_when=asyncio.FIRST_COMPLETED)
        for task in done:
            if task.exception():
                logger.error("Task %s crashed: %s", task.get_name(), task.exception())
        for task in pending:
            task.cancel()
    finally:
        if bot is not None:
            await bot.session.close()
        await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Hedgieship FastAPI server and Telegram bot.")
    parser.add_argument(
        "--no-bot",
        action="store_true",
        help="Run only the FastAPI web application without Telegram bot polling.",
    )
    args = parser.parse_args()

    try:
        asyncio.run(run_all(skip_bot=args.no_bot))
    except KeyboardInterrupt:
        logger.info("Shutting down Hedgieship cleanly.")
        sys.exit(0)


if __name__ == "__main__":
    main()
