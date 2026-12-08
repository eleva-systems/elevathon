"""Associação de coletas de referência (antes) e verificação (depois) em denúncias."""

from typing import Any

from django.core.exceptions import ValidationError
from django.db import transaction

from apps.coletas.models import Coleta
from apps.denuncias.models import Denuncia

_NAO_INFORMADO = object()


def obter_coletas_antes_depois_ativas(
    denuncia: Denuncia,
) -> tuple[Coleta | None, Coleta | None]:
    """Retorna `(coleta_referencia, coleta_verificacao)` ignorando explicitamente excluídas.

    Como FKs utilizam o `base_manager`, checamos `is_excluido` explicitamente.
    """
    ref = denuncia.coleta_referencia
    if ref is not None and ref.is_excluido:
        ref = None

    ver = denuncia.coleta_verificacao
    if ver is not None and ver.is_excluido:
        ver = None

    return ref, ver


@transaction.atomic
def associar_coletas(
    denuncia: Denuncia,
    referencia: Any = _NAO_INFORMADO,
    verificacao: Any = _NAO_INFORMADO,
) -> Denuncia:
    """Associa coleta de referência (antes) e/ou verificação (depois) a uma denúncia.

    Regras:
    - Ambas as coletas informadas devem estar ativas (`is_excluido=False`).
    - Quando a denúncia possuir zona, ambas devem pertencer à mesma zona.
    - Permite informar só `referencia` inicialmente ou ambas juntas.
    - Sempre que ambas estiverem definidas, exige `verificacao.data_hora > referencia.data_hora`.
    """
    if denuncia.is_excluido:
        raise ValidationError("Não é possível associar coletas a uma denúncia excluída.")

    ref_atual, ver_atual = obter_coletas_antes_depois_ativas(denuncia)
    ref_final: Coleta | None = ref_atual if referencia is _NAO_INFORMADO else referencia
    ver_final: Coleta | None = ver_atual if verificacao is _NAO_INFORMADO else verificacao

    erros: dict[str, list[str]] = {}

    if ref_final is not None:
        if ref_final.is_excluido:
            erros["coleta_referencia"] = [
                "Não é possível associar uma coleta excluída como referência."
            ]
        elif (
            denuncia.zona_coleta_id is not None
            and ref_final.zona_coleta_id != denuncia.zona_coleta_id
        ):
            erros["coleta_referencia"] = [
                "A coleta de referência deve pertencer à mesma zona da denúncia."
            ]

    if ver_final is not None:
        if ver_final.is_excluido:
            erros["coleta_verificacao"] = [
                "Não é possível associar uma coleta excluída como verificação."
            ]
        elif (
            denuncia.zona_coleta_id is not None
            and ver_final.zona_coleta_id != denuncia.zona_coleta_id
        ):
            erros["coleta_verificacao"] = [
                "A coleta de verificação deve pertencer à mesma zona da denúncia."
            ]

    if not erros:
        if ver_final is not None and ref_final is None:
            erros["coleta_verificacao"] = [
                "Informe uma coleta de referência antes de associar a coleta de verificação."
            ]
        elif ref_final is not None and ver_final is not None:
            if ref_final.pk == ver_final.pk:
                erros["coleta_verificacao"] = [
                    "A coleta de verificação deve ser diferente da coleta de referência."
                ]
            elif ver_final.data_hora <= ref_final.data_hora:
                erros["coleta_verificacao"] = [
                    "A coleta de verificação deve ser posterior à coleta de referência."
                ]

    if erros:
        raise ValidationError(erros)

    denuncia.coleta_referencia = ref_final
    denuncia.coleta_verificacao = ver_final
    denuncia.save(update_fields=["coleta_referencia", "coleta_verificacao", "atualizado_em"])
    return denuncia
