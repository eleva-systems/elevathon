"""Análise técnica, transições de status e exclusão lógica de denúncias (CDU-008)."""

from typing import Any

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.core.constants import MAX_LEN_PARECER
from apps.denuncias.constants import (
    STATUS_EXIGEM_PARECER,
    STATUS_TERMINAIS_DENUNCIA,
    TRANSICOES_STATUS_DENUNCIA,
)
from apps.denuncias.models import Denuncia, HistoricoStatus, StatusDenuncia
from apps.territorio.models import ZonaColeta
from apps.usuarios.models import Operador

_NAO_INFORMADO = object()


@transaction.atomic
def alterar_status(
    denuncia: Denuncia,
    novo_status: str,
    autor: Operador,
    parecer: str = "",
    *,
    zona_coleta: Any = _NAO_INFORMADO,
) -> Denuncia:
    """Executa uma transição de status validada e registra HistoricoStatus atomicamente."""
    if denuncia.is_excluido:
        raise ValidationError("Não é possível alterar o status de uma denúncia excluída.")

    if autor is None or autor.is_excluido or not autor.is_active:
        raise ValidationError(
            {"autor": ["Um operador ativo é obrigatório para registrar análise."]}
        )

    if novo_status not in StatusDenuncia.values:
        raise ValidationError({"status": ["Status informado é inválido."]})

    status_anterior = denuncia.status
    if novo_status == status_anterior:
        raise ValidationError({"status": ["A denúncia já se encontra neste status."]})

    destinos_validos = TRANSICOES_STATUS_DENUNCIA.get(status_anterior, frozenset())
    if novo_status not in destinos_validos:
        if status_anterior in STATUS_TERMINAIS_DENUNCIA:
            raise ValidationError(
                {
                    "status": [
                        f"Status '{status_anterior}' é terminal e não permite novas transições."
                    ]
                }
            )
        raise ValidationError(
            {"status": [f"Transição inválida de '{status_anterior}' para '{novo_status}'."]}
        )

    parecer_limpo = str(parecer or "").strip()
    if novo_status in STATUS_EXIGEM_PARECER and not parecer_limpo:
        raise ValidationError(
            {"parecer": [f"O parecer técnico é obrigatório ao alterar para '{novo_status}'."]}
        )
    if len(parecer_limpo) > MAX_LEN_PARECER:
        raise ValidationError(
            {"parecer": [f"O parecer excede o limite de {MAX_LEN_PARECER} caracteres."]}
        )

    campos_atualizar = ["status", "atualizado_em"]
    denuncia.status = novo_status

    if zona_coleta is not _NAO_INFORMADO:
        denuncia.zona_coleta = zona_coleta
        campos_atualizar.append("zona_coleta")

    denuncia.save(update_fields=campos_atualizar)

    HistoricoStatus.objects.create(
        denuncia=denuncia,
        status_anterior=status_anterior,
        status_novo=novo_status,
        parecer=parecer_limpo,
        autor=autor,
    )

    return denuncia


@transaction.atomic
def corrigir_zona_denuncia(
    *,
    denuncia: Denuncia,
    zona_coleta: ZonaColeta | None,
) -> Denuncia:
    """Permite ao técnico ajustar a zona de coleta atribuída à denúncia (CDU-008)."""
    if denuncia.is_excluido:
        raise ValidationError("Não é possível alterar a zona de uma denúncia excluída.")

    denuncia.zona_coleta = zona_coleta
    denuncia.save(update_fields=["zona_coleta", "atualizado_em"])
    return denuncia


@transaction.atomic
def excluir_denuncia(*, denuncia: Denuncia) -> Denuncia:
    """Realiza soft delete da denúncia, bloqueando reexclusão."""
    if denuncia.is_excluido:
        raise ValidationError("Esta denúncia já está excluída.")

    denuncia.is_excluido = True
    denuncia.save(update_fields=["is_excluido", "atualizado_em"])
    return denuncia
