"""Testes dos services do bot do Telegram (sem rede: chamam os services de denúncia direto)."""

import io
import re
from datetime import datetime, timedelta

import pytest
from django.core.exceptions import ValidationError
from PIL import Image

from apps.bot.services import (
    LOCAL_PADRAO_COM_GPS,
    LimitadorPorChat,
    formatar_status,
    registrar_denuncia_bot,
)
from apps.denuncias.models import CanalDenuncia, Denuncia


def _png_bytes() -> bytes:
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10), color=(0, 137, 122)).save(buffer, format="PNG")
    return buffer.getvalue()


def _registrar(**extra) -> str:
    dados = {
        "categoria": "ESGOTO_CLANDESTINO",
        "descricao": "Cano despejando esgoto no rio",
        "local_descritivo": "Ponte do centro",
        "latitude": None,
        "longitude": None,
        "foto_bytes": None,
    }
    dados.update(extra)
    return registrar_denuncia_bot(**dados)


@pytest.mark.django_db
def test_registrar_denuncia_bot_gera_protocolo_e_canal_telegram():
    protocolo = _registrar()
    assert re.fullmatch(r"DEN-\d{4}-\d{4}", protocolo)
    denuncia = Denuncia.objects.get(protocolo=protocolo)
    assert denuncia.canal == CanalDenuncia.TELEGRAM
    assert denuncia.local_descritivo == "Ponte do centro"


@pytest.mark.django_db
def test_registrar_denuncia_bot_com_gps_usa_local_padrao():
    protocolo = _registrar(local_descritivo="", latitude=-5.6345, longitude=-35.4255)
    denuncia = Denuncia.objects.get(protocolo=protocolo)
    assert denuncia.local_descritivo == LOCAL_PADRAO_COM_GPS
    assert denuncia.latitude == pytest.approx(-5.6345)


@pytest.mark.django_db
def test_registrar_denuncia_bot_com_foto_png_salva_foto(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    protocolo = _registrar(foto_bytes=_png_bytes())
    assert Denuncia.objects.get(protocolo=protocolo).foto


@pytest.mark.django_db
def test_registrar_denuncia_bot_fora_da_bacia_levanta_erro_coordenadas():
    with pytest.raises(ValidationError) as exc:
        _registrar(latitude=-3.7, longitude=-38.5)
    assert "coordenadas" in exc.value.message_dict


@pytest.mark.django_db
def test_registrar_denuncia_bot_categoria_invalida_levanta_erro():
    with pytest.raises(ValidationError) as exc:
        _registrar(categoria="INVALIDA")
    assert "categoria" in exc.value.message_dict


@pytest.mark.django_db
def test_formatar_status_protocolo_existente_contem_status_legivel():
    protocolo = _registrar()
    texto = formatar_status(protocolo)
    assert protocolo in texto
    assert "Situação: Recebido" in texto
    assert "Esgoto clandestino" in texto


@pytest.mark.django_db
def test_formatar_status_protocolo_inexistente():
    assert formatar_status("DEN-1999-9999") == "Protocolo não encontrado."


def test_limitador_bloqueia_sexta_denuncia_na_mesma_hora_e_libera_depois():
    limitador = LimitadorPorChat(maximo=5)
    inicio = datetime(2026, 12, 8, 10, 0)
    assert all(limitador.permitir(42, inicio + timedelta(minutes=i)) for i in range(5))
    assert not limitador.permitir(42, inicio + timedelta(minutes=10))
    assert limitador.permitir(7, inicio + timedelta(minutes=10))
    assert limitador.permitir(42, inicio + timedelta(hours=1, minutes=1))


def test_comando_bot_sem_token_falha(monkeypatch):
    from django.core.management import call_command
    from django.core.management.base import CommandError

    monkeypatch.delenv("TELEGRAM_BOT_TOKEN", raising=False)
    with pytest.raises(CommandError):
        call_command("bot_telegram")


def test_aplicacao_monta_handlers_sem_rede():
    from telegram.ext import ConversationHandler

    from apps.bot.handlers import montar_aplicacao

    aplicacao = montar_aplicacao("123456:TESTE")
    assert len(aplicacao.handlers[0]) == 2
    conversa = next(h for h in aplicacao.handlers[0] if isinstance(h, ConversationHandler))
    # /start no meio da conversa recomeça em vez de ficar sem resposta
    assert conversa.allow_reentry
    comandos = {c for h in conversa.entry_points for c in h.commands}
    # /relatar é o comando novo; /denunciar continua funcionando para quem já conhece
    assert {"start", "relatar", "denunciar"} <= comandos
    assert conversa.conversation_timeout is not None
    assert aplicacao.error_handlers


def test_handlers_ignoram_mensagens_editadas():
    from datetime import UTC

    from telegram import Chat, Message, Update
    from telegram.ext import ConversationHandler

    from apps.bot.handlers import DESCRICAO, montar_aplicacao

    conversa = next(
        h
        for h in montar_aplicacao("123456:TESTE").handlers[0]
        if isinstance(h, ConversationHandler)
    )
    handler = conversa.states[DESCRICAO][0]
    mensagem = Message(
        message_id=1, date=datetime(2026, 12, 8, tzinfo=UTC), chat=Chat(1, "private"), text="oi"
    )
    assert handler.check_update(Update(update_id=1, message=mensagem))
    assert not handler.check_update(Update(update_id=2, edited_message=mensagem))
