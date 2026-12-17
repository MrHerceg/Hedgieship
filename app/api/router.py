"""Combined FastAPI API router."""

from fastapi import APIRouter

from app.api import checkins, couple, dates, home, me, mood, pet, places, tags, wishlist

api_router = APIRouter(prefix="/api")
api_router.include_router(me.router)
api_router.include_router(couple.router)
api_router.include_router(pet.router)
api_router.include_router(mood.router)
api_router.include_router(dates.router)
api_router.include_router(home.router)
api_router.include_router(wishlist.router)
api_router.include_router(checkins.router)
api_router.include_router(places.router)
api_router.include_router(tags.router)

