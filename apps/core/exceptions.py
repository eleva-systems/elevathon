"""Handler centralizado de exceções DRF para erros de domínio dos services.

Este módulo não importa apps de domínio.
"""

from typing import Any

from django.core.exceptions import PermissionDenied
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import Http404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


class ErroNaoEncontrado(Exception):
    """Recurso de domínio não encontrado (traduzido para HTTP 404)."""

    status_code = status.HTTP_404_NOT_FOUND


class ErroConflito(Exception):
    """Conflito de estado ou unicidade (traduzido para HTTP 409)."""

    status_code = status.HTTP_409_CONFLICT


def _normalizar_validation_error(exc: DjangoValidationError) -> dict[str, Any]:
    if hasattr(exc, "message_dict"):
        return {
            "erro": "Dados inválidos.",
            "detalhes": exc.message_dict,
        }
    mensagens = list(exc.messages)
    return {
        "erro": mensagens[0] if len(mensagens) == 1 else "Dados inválidos.",
        "detalhes": mensagens,
    }


def custom_exception_handler(exc: Exception, context: dict[str, Any]) -> Response | None:
    """Traduz exceções de domínio dos services para respostas JSON padronizadas."""
    if isinstance(exc, DjangoValidationError):
        codigo = getattr(exc, "status_code", status.HTTP_400_BAD_REQUEST)
        return Response(_normalizar_validation_error(exc), status=codigo)

    if isinstance(exc, ErroConflito):
        mensagem = str(exc) or "Conflito ao processar a operação."
        return Response({"erro": mensagem}, status=status.HTTP_409_CONFLICT)

    if isinstance(exc, (ErroNaoEncontrado, Http404)):
        mensagem = str(exc) or "Recurso não encontrado."
        return Response({"erro": mensagem}, status=status.HTTP_404_NOT_FOUND)

    if isinstance(exc, PermissionDenied):
        mensagem = str(exc) or "Você não tem permissão para executar esta ação."
        return Response({"erro": mensagem}, status=status.HTTP_403_FORBIDDEN)

    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    # Padroniza respostas DRF (400, 401, 403, 404, 405, 429) mantendo detalhes úteis
    dados = response.data
    if isinstance(dados, dict) and "detail" in dados and len(dados) == 1:
        response.data = {"erro": str(dados["detail"])}
    elif isinstance(dados, dict) and "erro" not in dados:
        response.data = {"erro": "Requisição inválida.", "detalhes": dados}
    elif isinstance(dados, list):
        response.data = {
            "erro": str(dados[0]) if len(dados) == 1 else "Requisição inválida.",
            "detalhes": dados,
        }

    return response
