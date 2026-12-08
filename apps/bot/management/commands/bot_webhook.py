"""Registra o webhook do bot no Telegram: `python manage.py bot_webhook`.

Roda no start do serviço no Render. Sem configuração ou sem rede, só avisa: o site sobe
mesmo que o bot fique fora.
"""

import asyncio
import logging
import os

from django.conf import settings
from django.core.management.base import BaseCommand

from apps.bot.webhook import registrar_webhook, remover_webhook

CAMINHO_WEBHOOK = "/api/v1/bot/webhook/"


class Command(BaseCommand):
    help = "Aponta o bot do Telegram para o webhook deste serviço (ou remove com --remover)."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--url",
            default=os.environ.get("RENDER_EXTERNAL_URL", ""),
            help="URL pública do serviço (padrão: RENDER_EXTERNAL_URL).",
        )
        parser.add_argument("--remover", action="store_true", help="Remove o webhook.")

    def handle(self, *args, **options) -> None:
        # O httpx registra em INFO a URL da API, que contém o token: nunca deixar vazar.
        logging.getLogger("httpx").setLevel(logging.WARNING)

        token = settings.TELEGRAM_BOT_TOKEN
        segredo = settings.TELEGRAM_WEBHOOK_SECRET
        if not token:
            self.stderr.write("TELEGRAM_BOT_TOKEN ausente: registro do webhook ignorado.")
            return

        try:
            if options["remover"]:
                asyncio.run(remover_webhook(token))
                self.stdout.write(self.style.SUCCESS("Webhook removido."))
                return

            base = options["url"].rstrip("/")
            if not base or not segredo:
                self.stderr.write(
                    "Defina TELEGRAM_WEBHOOK_SECRET e a URL pública (--url ou "
                    "RENDER_EXTERNAL_URL): registro do webhook ignorado."
                )
                return
            url = f"{base}{CAMINHO_WEBHOOK}"
            asyncio.run(registrar_webhook(token, url, segredo))
        except Exception as erro:  # noqa: BLE001 - o deploy não pode cair por causa do bot
            self.stderr.write(f"Não foi possível falar com o Telegram ({type(erro).__name__}).")
            return
        self.stdout.write(self.style.SUCCESS(f"Webhook do bot registrado em {url}"))
