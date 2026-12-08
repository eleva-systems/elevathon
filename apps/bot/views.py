"""Endpoint que recebe os updates do Telegram (modo webhook, usado em produção)."""

import hmac
import json
import logging

from django.conf import settings
from django.http import (
    Http404,
    HttpRequest,
    HttpResponse,
    HttpResponseBadRequest,
    HttpResponseForbidden,
    HttpResponseNotAllowed,
)
from django.views.decorators.csrf import csrf_exempt

from apps.bot.webhook import processar_update

logger = logging.getLogger(__name__)

CABECALHO_SEGREDO = "X-Telegram-Bot-Api-Secret-Token"


@csrf_exempt
async def webhook_telegram(request: HttpRequest) -> HttpResponse:
    """Só aceita POST do Telegram com o segredo combinado no `set_webhook`.

    Nada do update (chat, usuário) é registrado em log.
    """
    if not settings.TELEGRAM_BOT_TOKEN or not settings.TELEGRAM_WEBHOOK_SECRET:
        raise Http404
    if request.method != "POST":
        return HttpResponseNotAllowed(["POST"])

    recebido = request.headers.get(CABECALHO_SEGREDO, "")
    if not hmac.compare_digest(recebido.encode(), settings.TELEGRAM_WEBHOOK_SECRET.encode()):
        return HttpResponseForbidden()

    try:
        dados = json.loads(request.body)
    except ValueError:
        return HttpResponseBadRequest()
    if not isinstance(dados, dict):
        return HttpResponseBadRequest()

    try:
        await processar_update(dados)
    except Exception:
        # 200 mesmo assim: um erro aqui não se resolve com o Telegram reenviando o update.
        logger.error("Falha ao processar update do Telegram.", exc_info=False)
    return HttpResponse()
