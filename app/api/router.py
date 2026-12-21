"""Combined FastAPI API router."""

from fastapi import APIRouter

from app.api import (
    checkins,
    couple,
    coupons,
    dates,
    game,
    home,
    letters,
    me,
    mood,
    pet,
    piggy,
    places,
    quests,
    tags,
    wishlist,
)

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
api_router.include_router(quests.router)
api_router.include_router(game.router)
api_router.include_router(coupons.router)
api_router.include_router(letters.router)
api_router.include_router(piggy.router)

