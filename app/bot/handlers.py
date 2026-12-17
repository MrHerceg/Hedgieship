"""aiogram 3 handlers for Hedgieship Telegram Bot (strictly no emojis)."""

from __future__ import annotations

import logging

from aiogram import Bot, F, Router
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    MenuButtonWebApp,
    Message,
    WebAppInfo,
)
from sqlalchemy import select

from app.auth import upsert_telegram_user
from app.config import settings
from app.database import async_session_factory
from app.models import Couple, User
from app.services.couple_service import create_couple_for_user, join_couple_by_code
from app.services.pet_logic import serialize_pet_state

logger = logging.getLogger("hedgieship.bot")
bot_router = Router(name="hedgieship_main")


class PairStates(StatesGroup):
    waiting_for_code = State()


def build_main_keyboard(has_couple: bool, is_complete: bool) -> InlineKeyboardMarkup:
    rows: list[list[InlineKeyboardButton]] = []
    if settings.webapp_url.startswith("https://"):
        rows.append(
            [
                InlineKeyboardButton(
                    text="Открыть Hedgieship",
                    web_app=WebAppInfo(url=settings.webapp_url),
                )
            ]
        )

    if not has_couple:
        rows.append(
            [
                InlineKeyboardButton(text="Создать пару", callback_data="pair:create"),
                InlineKeyboardButton(text="Ввести код", callback_data="pair:enter_code"),
            ]
        )
    elif not is_complete:
        rows.append([InlineKeyboardButton(text="Показать код приглашения", callback_data="pair:show_code")])

    return InlineKeyboardMarkup(inline_keyboard=rows)


async def configure_bot_ui(bot: Bot) -> None:
    """Register slash commands and set Telegram WebApp menu button if HTTPS URL is ready."""
    try:
        await bot.set_my_commands(
            [
                BotCommand(command="start", description="Открыть Hedgieship и статус пары"),
                BotCommand(command="code", description="Код приглашения для партнёра"),
                BotCommand(command="help", description="Как пользоваться приложением"),
            ]
        )
    except Exception as exc:
        logger.warning("Could not set bot commands: %s", exc)

    if settings.webapp_url.startswith("https://"):
        menu_btn = MenuButtonWebApp(
            text="Hedgieship",
            web_app=WebAppInfo(url=settings.webapp_url),
        )
        try:
            await bot.set_chat_menu_button(menu_button=menu_btn)
            logger.info("Default Telegram WebApp menu button updated: %s", settings.webapp_url)
        except Exception as exc:
            logger.warning("Could not set default WebApp menu button: %s", exc)

        # Also update per-chat menu buttons for all existing users so Telegram never serves a stale cached tunnel URL
        try:
            async with async_session_factory() as db:
                res = await db.execute(select(User.telegram_id).where(User.telegram_id >= 10000))
                tg_ids = [row[0] for row in res.all()]
            for tg_id in tg_ids:
                try:
                    await bot.set_chat_menu_button(chat_id=tg_id, menu_button=menu_btn)
                except Exception as exc:
                    logger.debug("Could not set per-chat menu button for %s: %s", tg_id, exc)
            if tg_ids:
                logger.info("Per-chat WebApp menu buttons updated for %d user(s)", len(tg_ids))
        except Exception as exc:
            logger.warning("Could not refresh per-chat menu buttons: %s", exc)


@bot_router.message(CommandStart())
async def cmd_start(message: Message, command: CommandObject, state: FSMContext) -> None:
    await state.clear()
    tg_user = message.from_user
    if tg_user is None:
        return

    if settings.webapp_url.startswith("https://") and message.bot is not None:
        try:
            await message.bot.set_chat_menu_button(
                chat_id=message.chat.id,
                menu_button=MenuButtonWebApp(
                    text="Hedgieship",
                    web_app=WebAppInfo(url=settings.webapp_url),
                ),
            )
        except Exception:
            pass

    async with async_session_factory() as db:
        user = await upsert_telegram_user(
            db=db,
            telegram_id=tg_user.id,
            first_name=tg_user.first_name or "Пользователь",
            last_name=tg_user.last_name,
            username=tg_user.username,
        )

        # Handle deep-link invitation: /start invite_<CODE>
        args = (command.args or "").strip()
        if args.lower().startswith("invite_"):
            invite_code = args[7:].strip()
            if user.couple_id is None and invite_code:
                try:
                    couple, partner = await join_couple_by_code(db, user, invite_code)
                    partner_label = partner.display_name if partner else "партнёру"
                    await message.answer(
                        f"Вы успешно присоединились к паре «{couple.name}» вместе с {partner_label}.\n\n"
                        "Откройте мини-приложение Hedgieship, чтобы заботиться об общем питомце, "
                        "вести вишлист, важные даты и списки покупок и дел.",
                        reply_markup=build_main_keyboard(has_couple=True, is_complete=True),
                    )
                    return
                except ValueError as exc:
                    await message.answer(
                        f"Не удалось присоединиться по ссылке: {exc}",
                        reply_markup=build_main_keyboard(has_couple=False, is_complete=False),
                    )
                    return

        if user.couple_id is not None:
            couple_res = await db.execute(select(Couple).where(Couple.id == user.couple_id))
            couple = couple_res.scalar_one_or_none()
            if couple is not None:
                members_res = await db.execute(select(User).where(User.couple_id == couple.id))
                members = list(members_res.scalars().all())
                is_complete = len(members) >= 2
                pet = await serialize_pet_state(db, couple, user)
                await db.commit()

                lines = [
                    f"С возвращением в Hedgieship, {user.display_name}.",
                    f"Пара: {couple.name}",
                    f"Питомец: {pet['name']} ({pet['species_label']}, {pet['stage_label']}, уровень {pet['level']})",
                    f"Огонёк активности: {pet['streak_days']} дн.",
                    f"Кормление сегодня: твои тапы {pet['my_taps']}/30",
                ]
                if not is_complete:
                    invite_link = f"https://t.me/{settings.bot_username}?start=invite_{couple.invite_code}"
                    lines.append("")
                    lines.append("Партнёр пока не подключился.")
                    lines.append(f"Код приглашения: {couple.invite_code}")
                    lines.append(f"Ссылка для партнёра: {invite_link}")

                await message.answer(
                    "\n".join(lines),
                    reply_markup=build_main_keyboard(has_couple=True, is_complete=is_complete),
                )
                return

    welcome_text = (
        f"Добро пожаловать в Hedgieship, {tg_user.first_name or 'друг'}.\n\n"
        "Это уютное пространство для вашей пары: общий питомец (ёжик или медвежонок), "
        "ежедневное кормление от обоих партнёров и огонёк активности, вишлист подарков, "
        "важные даты, а также общие списки покупок и дел.\n\n"
        "Создайте пару и отправьте код своей половинке — либо введите уже полученный код."
    )
    await message.answer(
        welcome_text,
        reply_markup=build_main_keyboard(has_couple=False, is_complete=False),
    )


@bot_router.message(Command("code", "pair"))
async def cmd_code(message: Message) -> None:
    tg_user = message.from_user
    if tg_user is None:
        return

    async with async_session_factory() as db:
        user = await upsert_telegram_user(
            db=db,
            telegram_id=tg_user.id,
            first_name=tg_user.first_name or "Пользователь",
            last_name=tg_user.last_name,
            username=tg_user.username,
            refresh_avatar=False,
        )
        if user.couple_id is None:
            await message.answer(
                "Вы пока не состоите в паре. Создайте пару или введите код партнёра.",
                reply_markup=build_main_keyboard(has_couple=False, is_complete=False),
            )
            return

        couple_res = await db.execute(select(Couple).where(Couple.id == user.couple_id))
        couple = couple_res.scalar_one_or_none()
        if couple is None:
            return
        members_res = await db.execute(select(User).where(User.couple_id == couple.id))
        members = list(members_res.scalars().all())
        invite_link = f"https://t.me/{settings.bot_username}?start=invite_{couple.invite_code}"

        if len(members) >= 2:
            await message.answer(
                f"Ваша пара «{couple.name}» уже в сборе.\n"
                f"Код пространства: {couple.invite_code}",
                reply_markup=build_main_keyboard(has_couple=True, is_complete=True),
            )
        else:
            await message.answer(
                f"Код приглашения для вашей половинки: {couple.invite_code}\n\n"
                f"Или просто перешлите эту ссылку:\n{invite_link}",
                reply_markup=build_main_keyboard(has_couple=True, is_complete=False),
            )


@bot_router.message(Command("help"))
async def cmd_help(message: Message) -> None:
    await message.answer(
        "Как устроен Hedgieship:\n\n"
        "1. Создайте пару и пригласите партнёра по 6-значному коду или ссылке.\n"
        "2. Выберите общего питомца — ёжика или медвежонка. Вид можно менять в любой момент.\n"
        "3. Каждый день оба партнёра делают по 30 тапов по питомцу. Когда оба завершили норму, "
        "питомец получает бонус опыта, взрослеет и продлевает огонёк активности.\n"
        "4. Ведите общий вишлист (бронь подарка скрыта от получателя), важные даты, "
        "список покупок и список дел."
    )


@bot_router.callback_query(F.data == "pair:create")
async def cb_create_couple(callback: CallbackQuery) -> None:
    tg_user = callback.from_user
    async with async_session_factory() as db:
        user = await upsert_telegram_user(
            db=db,
            telegram_id=tg_user.id,
            first_name=tg_user.first_name or "Пользователь",
            last_name=tg_user.last_name,
            username=tg_user.username,
            refresh_avatar=False,
        )
        try:
            couple = await create_couple_for_user(db, user)
        except ValueError as exc:
            await callback.answer(str(exc), show_alert=True)
            return

    invite_link = f"https://t.me/{settings.bot_username}?start=invite_{couple.invite_code}"
    await callback.answer("Пара создана")
    if callback.message:
        await callback.message.answer(
            "Пространство вашей пары создано.\n\n"
            f"Код приглашения: {couple.invite_code}\n"
            f"Ссылка для партнёра:\n{invite_link}\n\n"
            "Отправьте код или ссылку партнёру и открывайте приложение Hedgieship.",
            reply_markup=build_main_keyboard(has_couple=True, is_complete=False),
        )


@bot_router.callback_query(F.data == "pair:show_code")
async def cb_show_code(callback: CallbackQuery) -> None:
    tg_user = callback.from_user
    async with async_session_factory() as db:
        res = await db.execute(select(User).where(User.telegram_id == tg_user.id))
        user = res.scalar_one_or_none()
        if user is None or user.couple_id is None:
            await callback.answer("Сначала создайте пару", show_alert=True)
            return
        c_res = await db.execute(select(Couple).where(Couple.id == user.couple_id))
        couple = c_res.scalar_one_or_none()
        if couple is None:
            await callback.answer("Пара не найдена", show_alert=True)
            return
        invite_link = f"https://t.me/{settings.bot_username}?start=invite_{couple.invite_code}"

    await callback.answer()
    if callback.message:
        await callback.message.answer(
            f"Код приглашения: {couple.invite_code}\nСсылка для партнёра:\n{invite_link}"
        )


@bot_router.callback_query(F.data == "pair:enter_code")
async def cb_enter_code(callback: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(PairStates.waiting_for_code)
    await callback.answer()
    if callback.message:
        await callback.message.answer(
            "Отправьте сюда 6-значный код приглашения, который прислал ваш партнёр.",
            reply_markup=InlineKeyboardMarkup(
                inline_keyboard=[[InlineKeyboardButton(text="Отмена", callback_data="pair:cancel")]]
            ),
        )


@bot_router.callback_query(F.data == "pair:cancel")
async def cb_cancel(callback: CallbackQuery, state: FSMContext) -> None:
    await state.clear()
    await callback.answer("Отменено")
    if callback.message:
        await callback.message.answer("Ввод кода отменён.")


@bot_router.message(PairStates.waiting_for_code, F.text)
async def handle_invite_code_message(message: Message, state: FSMContext) -> None:
    tg_user = message.from_user
    if tg_user is None or not message.text:
        return

    async with async_session_factory() as db:
        user = await upsert_telegram_user(
            db=db,
            telegram_id=tg_user.id,
            first_name=tg_user.first_name or "Пользователь",
            last_name=tg_user.last_name,
            username=tg_user.username,
            refresh_avatar=False,
        )
        try:
            couple, partner = await join_couple_by_code(db, user, message.text)
        except ValueError as exc:
            await message.answer(
                f"{exc}. Попробуйте ввести код ещё раз или нажмите «Отмена».",
                reply_markup=InlineKeyboardMarkup(
                    inline_keyboard=[[InlineKeyboardButton(text="Отмена", callback_data="pair:cancel")]]
                ),
            )
            return

    await state.clear()
    partner_label = partner.display_name if partner else "партнёру"
    await message.answer(
        f"Готово! Вы объединились в пару «{couple.name}» вместе с {partner_label}.\n"
        "Открывайте Hedgieship и знакомьтесь с вашим общим питомцем.",
        reply_markup=build_main_keyboard(has_couple=True, is_complete=True),
    )

