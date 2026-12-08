"""Validação compartilhada de parâmetros laboratoriais, <LD/<LQ e coordenadas de coletas."""

from typing import Any

from django.core.exceptions import ValidationError

from apps.coletas.models import PARAMETROS_COLETA, PARAMETROS_NUMERICOS, Coleta
from apps.core.validators import validar_coordenadas_bacia

SET_PARAMETROS_COLETA = set(PARAMETROS_COLETA)
SET_PARAMETROS_NUMERICOS = set(PARAMETROS_NUMERICOS)


def validar_parametros_e_coordenadas(
    *,
    coleta: Coleta,
    parametros: dict[str, Any] | None,
    parametros_abaixo_lq: dict[str, str] | None,
    exigir_coordenadas: bool,
) -> None:
    """Valida parâmetros conhecidos, marcações <LD/<LQ, pares/bbox de coordenadas e faixas."""
    erros: dict[str, list[str]] = {}

    if parametros is not None:
        chaves_desconhecidas = sorted(set(parametros.keys()) - SET_PARAMETROS_COLETA)
        if chaves_desconhecidas:
            erros["parametros"] = [
                f"Parâmetro(s) desconhecido(s): {', '.join(chaves_desconhecidas)}."
            ]

    if parametros_abaixo_lq is not None:
        if not isinstance(parametros_abaixo_lq, dict):
            erros["parametros_abaixo_lq"] = ["Deve ser um mapeamento de parâmetro para texto."]
        else:
            invalidas = sorted(set(parametros_abaixo_lq.keys()) - SET_PARAMETROS_NUMERICOS)
            if invalidas:
                erros["parametros_abaixo_lq"] = [
                    f"Marcação <LD/<LQ inválida para: {', '.join(invalidas)}."
                ]
            else:
                for chave, texto in parametros_abaixo_lq.items():
                    if not isinstance(texto, str) or not texto.strip():
                        erros.setdefault("parametros_abaixo_lq", []).append(
                            f"Texto de <LD/<LQ inválido para '{chave}'."
                        )

    lat = coleta.latitude
    lng = coleta.longitude
    if (lat is None) != (lng is None):
        erros["coordenadas"] = ["Informe latitude e longitude juntas ou deixe ambas vazias."]
    elif lat is None and lng is None:
        if exigir_coordenadas:
            erros["coordenadas"] = ["Latitude e longitude são obrigatórias."]
    else:
        try:
            validar_coordenadas_bacia(lat, lng)
        except ValidationError as exc:
            erros["coordenadas"] = list(exc.messages)

    try:
        coleta.clean_fields(
            exclude=[
                "protocolo",
                "zona_coleta",
                "responsavel",
                "editada_por",
                "status_qualidade",
                "parametros_abaixo_lq",
            ]
        )
    except ValidationError as exc:
        for campo, mensagens in exc.message_dict.items():
            erros.setdefault(campo, []).extend(mensagens)

    if erros:
        raise ValidationError(erros)
