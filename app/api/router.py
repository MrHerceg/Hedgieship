"""Combined FastAPI API router."""

from fastapi import APIRouter

from app.api import couple, dates, home, me, mood, pet, wishlist

api_router = APIRouter(prefix="/api")
api_router.include_router(me.router)
api_router.include_router(couple.router)
api_router.include_router(pet.router)
api_router.include_router(mood.router)
api_router.include_router(dates.router)
api_router.include_router(home.router)
api_router.include_router(wishlist.router)

