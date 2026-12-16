"""FastAPI web application serving the REST API and Telegram Mini App SPA."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.config import settings
from app.database import engine, init_db


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    yield
    await engine.dispose()


def create_app() -> FastAPI:
    application = FastAPI(
        title="Hedgieship API",
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(api_router)

    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    application.mount("/static", StaticFiles(directory=str(settings.static_dir)), name="static")
    application.mount("/uploads", StaticFiles(directory=str(settings.uploads_dir)), name="uploads")

    @application.get("/health")
    async def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": "hedgieship",
            "webapp_url": settings.webapp_url,
        }

    @application.get("/", include_in_schema=False)
    async def serve_spa() -> FileResponse:
        return FileResponse(
            settings.static_dir / "index.html",
            headers={"Cache-Control": "no-store, max-age=0"},
        )

    return application


app = create_app()
