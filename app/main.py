"""FastAPI web application serving the REST API and Telegram Mini App SPA."""

from __future__ import annotations

from contextlib import asynccontextmanager
import mimetypes

from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.api.router import api_router
from app.config import settings
from app.database import engine, init_db

# Ensure Windows Python mimetypes always serves .webp as image/webp (not text/plain)
mimetypes.add_type("image/webp", ".webp")


class CachedStaticFiles(StaticFiles):
    """Serve versioned static assets and UUID-named uploads with long-lived HTTP caching."""

    def __init__(self, *args, cache_control: str = "public, max-age=2592000, immutable", **kwargs):
        super().__init__(*args, **kwargs)
        self.cache_control = cache_control

    async def get_response(self, path: str, scope):
        response = await super().get_response(path, scope)
        if response.status_code == 200:
            response.headers["Cache-Control"] = self.cache_control
        return response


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

    application.add_middleware(GZipMiddleware, minimum_size=500, compresslevel=6)
    application.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(api_router)

    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    application.mount("/static", CachedStaticFiles(directory=str(settings.static_dir)), name="static")
    application.mount("/uploads", CachedStaticFiles(directory=str(settings.uploads_dir)), name="uploads")

    @application.api_route("/health", methods=["GET", "HEAD"])
    async def health() -> dict[str, str]:
        return {
            "status": "ok",
            "service": "hedgieship",
            "webapp_url": settings.webapp_url,
        }

    @application.api_route("/favicon.ico", methods=["GET", "HEAD"], include_in_schema=False)
    async def favicon() -> Response:
        return Response(status_code=204, headers={"Cache-Control": "public, max-age=86400"})

    @application.api_route("/", methods=["GET", "HEAD"], include_in_schema=False)
    async def serve_spa() -> FileResponse:
        return FileResponse(
            settings.static_dir / "index.html",
            headers={"Cache-Control": "no-store, max-age=0"},
        )

    return application


app = create_app()
