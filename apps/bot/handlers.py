"""Conversa do bot do Telegram: só coleta respostas e chama os services.

Estado da conversa vive em `context.user_data` (memória do processo) e é descartado ao
final. Nenhum identificador do Telegram é persistido ou registrado em log.
"""

import logging
from datetime import timedelta

from asgiref.sync import sync_to_async
from django.core.exceptions import ValidationError
from django.utils import timezone
from telegram import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    ReplyKeyboardRemove,
    Update,
)
from telegram.ext import (
    Application,
    CallbackQueryHandler,
    CommandHandler,
    ContextTypes,
    ConversationHandler,
    MessageHandler,
    filters,
)

from apps.bot.services import LimitadorPorChat, formatar_status, registrar_denuncia_bot
from apps.core.constants import (
    MAX_DENUNCIAS_BOT_POR_HORA,
    MAX_LEN_DESCRICAO_DENUNCIA,
    MAX_LEN_LOCAL_DESCRITIVO,
    NOME_PROJETO,
)
from apps.core.validators import validar_coordenadas_bacia
from apps.denuncias.models import CategoriaDenuncia

logger = logging.getLogger(__name__)

CATEGORIA, DESCRICAO, LOCALIZACAO, LOCAL_TEXTO, FOTO = range(5)

TEXTO_PULAR = "Pular"
TEMPO_MAXIMO_CONVERSA = timedelta(minutes=15)
PREFIXO_CATEGORIA = "cat:"
# /denunciar continua aceito para quem já conhecia o comando antigo.
COMANDOS_INICIO = ["start", "relatar", "denunciar"]

MENSAGEM_PRIVACIDADE = (
    "Seu relato é anônimo: não guardamos seu nome, telefone nem usuário do Telegram."
)

_limitador = LimitadorPorChat()


def _teclado_pular() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup([[TEXTO_PULAR]], resize_keyboard=True, one_time_keyboard=True)


def _teclado_localizacao() -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        [[KeyboardButton("📍 Enviar localização", request_location=True)], [TEXTO_PULAR]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )


async def iniciar(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    context.user_data.clear()
    botoes = [
        [InlineKeyboardButton(rotulo, callback_data=f"{PREFIXO_CATEGORIA}{valor}")]
        for valor, rotulo in CategoriaDenuncia.choices
    ]
    await update.effective_message.reply_text(
        f"Olá! Este é o canal de relatos do {NOME_PROJETO} — Rio Ceará-Mirim.\n"
        f"{MENSAGEM_PRIVACIDADE}\n\nQual é o tipo de problema?",
        reply_markup=InlineKeyboardMarkup(botoes),
    )
    return CATEGORIA


async def receber_categoria(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    consulta = update.callback_query
    await consulta.answer()
    valor = consulta.data.removeprefix(PREFIXO_CATEGORIA)
    if valor not in CategoriaDenuncia.values:
        await consulta.edit_message_text("Categoria inválida. Envie /relatar para recomeçar.")
        return ConversationHandler.END
    context.user_data["categoria"] = valor
    await consulta.edit_message_text(f"Categoria: {CategoriaDenuncia(valor).label}")
    await consulta.message.reply_text("Descreva o que você viu (em poucas palavras).")
    return DESCRICAO


async def receber_descricao(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    texto = (update.message.text or "").strip()
    if not texto or len(texto) > MAX_LEN_DESCRICAO_DENUNCIA:
        await update.message.reply_text(
            f"A descrição precisa ter entre 1 e {MAX_LEN_DESCRICAO_DENUNCIA} caracteres."
        )
        return DESCRICAO
    context.user_data["descricao"] = texto
    await update.message.reply_text(
        "Se puder, envie a localização do problema (opcional).",
        reply_markup=_teclado_localizacao(),
    )
    return LOCALIZACAO


async def receber_localizacao(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    local = update.message.location
    try:
        validar_coordenadas_bacia(local.latitude, local.longitude)
    except ValidationError:
        await update.message.reply_text(
            "Essa localização fica fora da Bacia do Rio Ceará-Mirim. "
            "Envie outra ou toque em Pular.",
            reply_markup=_teclado_localizacao(),
        )
        return LOCALIZACAO
    context.user_data["latitude"] = local.latitude
    context.user_data["longitude"] = local.longitude
    return await _pedir_foto(update)


async def pular_localizacao(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    await update.message.reply_text(
        "Sem problema. Em que trecho ou ponto de referência isso acontece? "
        "(ex.: ponte do centro, passagem molhada)",
        reply_markup=ReplyKeyboardRemove(),
    )
    return LOCAL_TEXTO


async def receber_local_texto(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    texto = (update.message.text or "").strip()
    if not texto or len(texto) > MAX_LEN_LOCAL_DESCRITIVO:
        await update.message.reply_text(
            f"Informe o local em até {MAX_LEN_LOCAL_DESCRITIVO} caracteres."
        )
        return LOCAL_TEXTO
    context.user_data["local_descritivo"] = texto
    return await _pedir_foto(update)


async def _pedir_foto(update: Update) -> int:
    await update.message.reply_text(
        "Quer anexar uma foto? Envie agora ou toque em Pular.", reply_markup=_teclado_pular()
    )
    return FOTO


async def receber_foto(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    arquivo = await update.message.photo[-1].get_file()
    foto_bytes = bytes(await arquivo.download_as_bytearray())
    return await _finalizar(update, context, foto_bytes)


async def pular_foto(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    return await _finalizar(update, context, None)


async def _finalizar(
    update: Update, context: ContextTypes.DEFAULT_TYPE, foto_bytes: bytes | None
) -> int:
    dados = context.user_data
    if not _limitador.permitir(update.effective_chat.id, timezone.now()):
        await update.message.reply_text(
            f"Limite de {MAX_DENUNCIAS_BOT_POR_HORA} relatos por hora atingido. "
            "Tente novamente mais tarde.",
            reply_markup=ReplyKeyboardRemove(),
        )
        dados.clear()
        return ConversationHandler.END
    try:
        protocolo = await sync_to_async(registrar_denuncia_bot)(
            categoria=dados.get("categoria", ""),
            descricao=dados.get("descricao", ""),
            local_descritivo=dados.get("local_descritivo", ""),
            latitude=dados.get("latitude"),
            longitude=dados.get("longitude"),
            foto_bytes=foto_bytes,
        )
    except ValidationError as exc:
        mensagens = "; ".join(exc.messages)
        await update.message.reply_text(
            f"Não foi possível registrar: {mensagens}\nEnvie /relatar para tentar de novo.",
            reply_markup=ReplyKeyboardRemove(),
        )
        dados.clear()
        return ConversationHandler.END

    dados.clear()
    await update.message.reply_text(
        f"✅ Relato registrado!\nProtocolo: {protocolo}\n\n"
        f"Acompanhe quando quiser com: /status {protocolo}",
        reply_markup=ReplyKeyboardRemove(),
    )
    return ConversationHandler.END


async def cancelar(update: Update, context: ContextTypes.DEFAULT_TYPE) -> int:
    context.user_data.clear()
    await update.effective_message.reply_text(
        "Relato cancelado. Envie /relatar quando quiser.", reply_markup=ReplyKeyboardRemove()
    )
    return ConversationHandler.END


async def status(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not context.args:
        await update.message.reply_text("Use: /status DEN-AAAA-0000")
        return
    texto = await sync_to_async(formatar_status)(context.args[0].strip().upper())
    await update.message.reply_text(texto)


async def tratar_erro(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Avisa o usuário e registra só o tipo do erro (sem o update, que tem identificadores)."""
    logger.error("Erro no bot do Telegram: %s", type(context.error).__name__)
    if isinstance(update, Update):
        if context.user_data is not None:
            context.user_data.clear()
        if update.effective_message:
            await update.effective_message.reply_text(
                "Algo deu errado. Envie /relatar para recomeçar.",
                reply_markup=ReplyKeyboardRemove(),
            )


def montar_aplicacao(token: str, *, webhook: bool = False) -> Application:
    """Monta a Application do bot. Com `webhook=True` não há Updater (sem polling):
    os updates chegam pela view `apps.bot.views.webhook_telegram`."""
    construtor = Application.builder().token(token)
    if webhook:
        construtor = construtor.updater(None)
    aplicacao = construtor.build()
    # Só mensagens novas: edições (texto corrigido, localização ao vivo) não avançam a conversa.
    mensagem_nova = filters.UpdateType.MESSAGE
    texto_livre = mensagem_nova & filters.TEXT & ~filters.COMMAND
    pular = mensagem_nova & filters.Regex(rf"(?i)^\s*{TEXTO_PULAR}\s*$")
    conversa = ConversationHandler(
        entry_points=[CommandHandler(COMANDOS_INICIO, iniciar)],
        states={
            CATEGORIA: [CallbackQueryHandler(receber_categoria, pattern=f"^{PREFIXO_CATEGORIA}")],
            DESCRICAO: [MessageHandler(texto_livre, receber_descricao)],
            LOCALIZACAO: [
                MessageHandler(mensagem_nova & filters.LOCATION, receber_localizacao),
                MessageHandler(pular, pular_localizacao),
            ],
            LOCAL_TEXTO: [MessageHandler(texto_livre, receber_local_texto)],
            FOTO: [
                MessageHandler(mensagem_nova & filters.PHOTO, receber_foto),
                MessageHandler(pular, pular_foto),
            ],
        },
        fallbacks=[
            CommandHandler("cancelar", cancelar),
            CommandHandler(COMANDOS_INICIO, iniciar),
        ],
        allow_reentry=True,
        conversation_timeout=TEMPO_MAXIMO_CONVERSA,
    )
    aplicacao.add_handler(conversa)
    aplicacao.add_error_handler(tratar_erro)
    aplicacao.add_handler(CommandHandler("status", status))
    return aplicacao
