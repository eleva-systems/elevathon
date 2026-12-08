"""Webhook do Telegram: valida o segredo e repassa o update para a Application."""

import hashlib
import json
from io import StringIO
from unittest.mock import AsyncMock, patch

from django.core.management import call_command
from django.test import TestCase, override_settings

URL = "/api/v1/bot/webhook/"
SEGREDO = hashlib.sha256(b"segredo-de-teste").hexdigest()
CABECALHO = "HTTP_X_TELEGRAM_BOT_API_SECRET_TOKEN"
UPDATE = {
    "update_id": 1,
    "message": {"message_id": 1, "date": 0, "chat": {"id": 1, "type": "private"}},
}


@override_settings(TELEGRAM_BOT_TOKEN="123:abc", TELEGRAM_WEBHOOK_SECRET=SEGREDO)
class WebhookTelegramTestCase(TestCase):
    def _post(self, corpo: str, segredo: str | None = SEGREDO):
        extra = {CABECALHO: segredo} if segredo is not None else {}
        return self.client.post(URL, data=corpo, content_type="application/json", **extra)

    @patch("apps.bot.views.processar_update", new_callable=AsyncMock)
    def test_update_valido_e_processado(self, processar: AsyncMock) -> None:
        resposta = self._post(json.dumps(UPDATE))
        self.assertEqual(resposta.status_code, 200)
        processar.assert_awaited_once_with(UPDATE)

    @patch("apps.bot.views.processar_update", new_callable=AsyncMock)
    def test_segredo_errado_e_recusado(self, processar: AsyncMock) -> None:
        self.assertEqual(self._post(json.dumps(UPDATE), segredo="outro").status_code, 403)
        self.assertEqual(self._post(json.dumps(UPDATE), segredo=None).status_code, 403)
        processar.assert_not_awaited()

    @patch("apps.bot.views.processar_update", new_callable=AsyncMock)
    def test_json_invalido_e_400(self, processar: AsyncMock) -> None:
        self.assertEqual(self._post("{nao e json").status_code, 400)
        self.assertEqual(self._post("[1, 2]").status_code, 400)
        processar.assert_not_awaited()

    def test_get_nao_e_permitido(self) -> None:
        self.assertEqual(self.client.get(URL).status_code, 405)

    @patch("apps.bot.views.processar_update", new_callable=AsyncMock)
    def test_falha_no_processamento_responde_200(self, processar: AsyncMock) -> None:
        # Evita que o Telegram reenvie o mesmo update em loop.
        processar.side_effect = RuntimeError("falhou")
        with self.assertLogs("apps.bot.views", level="ERROR"):
            self.assertEqual(self._post(json.dumps(UPDATE)).status_code, 200)

    @override_settings(TELEGRAM_BOT_TOKEN="")
    def test_sem_token_o_endpoint_nao_existe(self) -> None:
        self.assertEqual(self._post(json.dumps(UPDATE)).status_code, 404)

    @override_settings(TELEGRAM_WEBHOOK_SECRET="")
    def test_sem_segredo_o_endpoint_nao_existe(self) -> None:
        self.assertEqual(self._post(json.dumps(UPDATE)).status_code, 404)


class SegredoWebhookTestCase(TestCase):
    def test_segredo_derivado_so_tem_caracteres_aceitos_pelo_telegram(self) -> None:
        from django.conf import settings

        if settings.TELEGRAM_WEBHOOK_SECRET:
            self.assertRegex(settings.TELEGRAM_WEBHOOK_SECRET, r"^[A-Za-z0-9_-]{1,256}$")


class ComandoBotWebhookTestCase(TestCase):
    @override_settings(TELEGRAM_BOT_TOKEN="", TELEGRAM_WEBHOOK_SECRET="")
    def test_sem_configuracao_so_avisa(self) -> None:
        saida = StringIO()
        call_command("bot_webhook", stdout=saida, stderr=saida)
        self.assertIn("ignorado", saida.getvalue())

    @override_settings(TELEGRAM_BOT_TOKEN="123:abc", TELEGRAM_WEBHOOK_SECRET=SEGREDO)
    @patch("apps.bot.management.commands.bot_webhook.registrar_webhook", new_callable=AsyncMock)
    def test_registra_com_url_publica_e_segredo(self, registrar: AsyncMock) -> None:
        saida = StringIO()
        call_command("bot_webhook", "--url", "https://exemplo.onrender.com", stdout=saida)
        registrar.assert_awaited_once_with(
            "123:abc", "https://exemplo.onrender.com/api/v1/bot/webhook/", SEGREDO
        )
        self.assertNotIn("123:abc", saida.getvalue())

    @override_settings(TELEGRAM_BOT_TOKEN="123:abc", TELEGRAM_WEBHOOK_SECRET=SEGREDO)
    @patch("apps.bot.management.commands.bot_webhook.registrar_webhook", new_callable=AsyncMock)
    def test_falha_de_rede_nao_derruba_o_deploy(self, registrar: AsyncMock) -> None:
        registrar.side_effect = OSError("sem rede")
        saida = StringIO()
        call_command(
            "bot_webhook", "--url", "https://exemplo.onrender.com", stdout=saida, stderr=saida
        )
        self.assertIn("não foi possível", saida.getvalue().lower())
