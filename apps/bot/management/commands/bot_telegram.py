"""Inicia o bot do Telegram em long polling: `python manage.py bot_telegram`."""

import logging
import os

from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Inicia o bot de denúncias do Telegram (requer TELEGRAM_BOT_TOKEN)."

    def handle(self, *args, **options) -> None:
        token = os.environ.get("TELEGRAM_BOT_TOKEN")
        if not token:
            raise CommandError("Defina a variável de ambiente TELEGRAM_BOT_TOKEN.")

        # O httpx registra em INFO a URL da API, que contém o token: nunca deixar vazar.
        logging.getLogger("httpx").setLevel(logging.WARNING)

        from apps.bot.handlers import montar_aplicacao

        self.stdout.write(self.style.SUCCESS("Bot do Telegram iniciado. Ctrl+C para parar."))
        montar_aplicacao(token).run_polling()
