"""Application do bot no modo webhook, compartilhada pelo processo web.

O estado das conversas (ConversationHandler) vive na memória desta Application, por isso o
serviço web roda com um único worker (WEB_CONCURRENCY=1) e sob ASGI: o cliente HTTP do bot
fica preso ao event loop em que foi inicializado.
"""

import asyncio

from django.conf import settings
from telegram import Update
from telegram.ext import Application

_aplicacao: Application | None = None
_trava = asyncio.Lock()


async def obter_aplicacao() -> Application:
    """Cria e inicializa a Application uma única vez por processo."""
    global _aplicacao
    async with _trava:
        if _aplicacao is None:
            from apps.bot.handlers import montar_aplicacao

            aplicacao = montar_aplicacao(settings.TELEGRAM_BOT_TOKEN, webhook=True)
            await aplicacao.initialize()
            _aplicacao = aplicacao
    return _aplicacao


async def processar_update(dados: dict) -> None:
    """Converte o JSON recebido do Telegram e roda os handlers do bot."""
    aplicacao = await obter_aplicacao()
    update = Update.de_json(dados, aplicacao.bot)
    await aplicacao.process_update(update)


async def registrar_webhook(token: str, url: str, segredo: str) -> None:
    """Aponta o bot para a URL pública do serviço (chamado no start do Render)."""
    from telegram import Bot

    async with Bot(token) as bot:
        await bot.set_webhook(
            url=url,
            secret_token=segredo,
            allowed_updates=["message", "callback_query"],
        )


async def remover_webhook(token: str) -> None:
    from telegram import Bot

    async with Bot(token) as bot:
        await bot.delete_webhook()
