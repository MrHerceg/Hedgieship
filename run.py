"""Unified runner for Hedgieship: FastAPI web app + Telegram bot + optional Cloudflare tunnel."""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import re
import shutil
import subprocess
import sys
import threading
from pathlib import Path

import uvicorn
from aiogram import Bot, Dispatcher
from aiogram.fsm.storage.memory import MemoryStorage

from app.bot.handlers import bot_router, configure_bot_ui
from app.config import PROJECT_ROOT, settings
from app.database import engine, init_db
from app.main import app
from app.services.place_reminders import run_place_reminders_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger("hedgieship.runner")

TRYCLOUDFLARE_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com", re.IGNORECASE)


def find_cloudflared() -> str | None:
    local_bin = PROJECT_ROOT / "tools" / "cloudflared.exe"
    if local_bin.exists():
        return str(local_bin)
    found = shutil.which("cloudflared")
    return found


async def start_cloudflare_tunnel(port: int) -> tuple[subprocess.Popen | None, str | None]:
    binary = find_cloudflared()
    if not binary:
        logger.warning("cloudflared binary not found in tools/ or PATH; skipping tunnel startup.")
        return None, None

    logger.info("Starting Cloudflare Quick Tunnel for http://127.0.0.1:%s ...", port)
    # Use an isolated minimal config file + clean env so ~/.cloudflared/* from other projects is never loaded
    isolated_cfg = PROJECT_ROOT / "tools" / "quick_tunnel.yml"
    isolated_cfg.parent.mkdir(parents=True, exist_ok=True)
    isolated_cfg.write_text("no-autoupdate: true\n", encoding="utf-8")

    cf_env = os.environ.copy()
    cf_env.pop("TUNNEL_ORIGIN_CERT", None)
    cf_env.pop("TUNNEL_CRED_FILE", None)
    cf_env.pop("TUNNEL_TOKEN", None)

    proc = subprocess.Popen(
        [
            binary,
            "tunnel",
            "--config",
            str(isolated_cfg),
            "--url",
            f"http://127.0.0.1:{port}",
            "--protocol",
            "http2",
            "--edge-ip-version",
            "4",
            "--ha-connections",
            "1",
            "--no-prechecks",
            "--metrics",
            "127.0.0.1:0",
            "--no-autoupdate",
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        bufsize=1,
        env=cf_env,
    )

    loop = asyncio.get_running_loop()
    tunnel_url: str | None = None

    def _read_until_ready() -> str | None:
        assert proc.stdout is not None
        found_url: str | None = None
        for line in proc.stdout:
            if found_url is None:
                match = TRYCLOUDFLARE_RE.search(line)
                if match:
                    found_url = match.group(0)
            if found_url and "Registered tunnel connection" in line:
                return found_url
        return found_url

    try:
        tunnel_url = await asyncio.wait_for(loop.run_in_executor(None, _read_until_ready), timeout=30.0)
    except asyncio.TimeoutError:
        logger.warning("Timed out waiting for Cloudflare tunnel URL.")

    # Keep draining cloudflared output in a daemon thread so the pipe never blocks
    def _drain_pipe() -> None:
        assert proc.stdout is not None
        for _ in proc.stdout:
            pass

    threading.Thread(target=_drain_pipe, daemon=True).start()

    if tunnel_url:
        settings.webapp_url = tunnel_url
        (PROJECT_ROOT / "tunnel_url.txt").write_text(tunnel_url, encoding="utf-8")
        logger.info("Cloudflare Quick Tunnel active: %s", tunnel_url)
    return proc, tunnel_url


async def run_all(enable_tunnel: bool, skip_bot: bool) -> None:
    await init_db()
    logger.info(
        "MySQL schema initialized on %s:%s/%s",
        settings.mysql_host,
        settings.mysql_port,
        settings.mysql_database,
    )

    tunnel_proc: subprocess.Popen | None = None
    if enable_tunnel:
        tunnel_proc, _ = await start_cloudflare_tunnel(settings.app_port)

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
        if tunnel_proc is not None and tunnel_proc.poll() is None:
            tunnel_proc.terminate()


def main() -> None:
    parser = argparse.ArgumentParser(description="Run Hedgieship FastAPI server and Telegram bot.")
    parser.add_argument(
        "--tunnel",
        action="store_true",
        help="Start a temporary Cloudflare Quick Tunnel and attach it to the Telegram bot.",
    )
    parser.add_argument(
        "--no-bot",
        action="store_true",
        help="Run only the FastAPI web application without Telegram bot polling.",
    )
    args = parser.parse_args()

    try:
        asyncio.run(run_all(enable_tunnel=args.tunnel, skip_bot=args.no_bot))
    except KeyboardInterrupt:
        logger.info("Shutting down Hedgieship cleanly.")
        sys.exit(0)


if __name__ == "__main__":
    main()
