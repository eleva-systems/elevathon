"""Services de CRUD de coletas laboratoriais (CDU-003, CDU-004 e CDU-005).

Independentes de HTTP; não importam `denuncias` nem `painel`.
"""

from collections.abc import Callable
from datetime import datetime
from typing import Any

from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from apps.coletas.models import (
    PARAMETROS_COLETA,
    PARAMETROS_NUMERICOS,
    Coleta,
    StatusQualidade,
)
from apps.coletas.services.protocolos import gerar_protocolo_coleta
from apps.core.validators import validar_coordenadas_bacia
from apps.territorio.models import ZonaColeta
from apps.usuarios.models import Operador

_NAO_INFORMADO = object()
_MAX_TENTATIVAS_PROTOCOLO = 5
_SET_PARAMETROS_COLETA = set(PARAMETROS_COLETA)
_SET_PARAMETROS_NUMERICOS = set(PARAMETROS_NUMERICOS)


def _validar_parametros_e_coordenadas(
    *,
    coleta: Coleta,
    parametros: dict[str, Any] | None,
    parametros_abaixo_lq: dict[str, str] | None,
    exigir_coordenadas: bool,
) -> None:
    erros: dict[str, list[str]] = {}

    if parametros is not None:
        chaves_desconhecidas = sorted(set(parametros.keys()) - _SET_PARAMETROS_COLETA)
        if chaves_desconhecidas:
            erros["parametros"] = [
                f"Parâmetro(s) desconhecido(s): {', '.join(chaves_desconhecidas)}."
            ]

    if parametros_abaixo_lq is not None:
        if not isinstance(parametros_abaixo_lq, dict):
            erros["parametros_abaixo_lq"] = ["Deve ser um mapeamento de parâmetro para texto."]
        else:
            invalidas = sorted(set(parametros_abaixo_lq.keys()) - _SET_PARAMETROS_NUMERICOS)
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


@transaction.atomic
def cadastrar_coleta(
    *,
    zona_coleta: ZonaColeta,
    responsavel: Operador,
    data_hora: datetime,
    parametros: dict[str, Any] | None = None,
    parametros_abaixo_lq: dict[str, str] | None = None,
    latitude: float | None = None,
    longitude: float | None = None,
    protocolo: str | None = None,
    exigir_coordenadas: bool = False,
    is_demonstrativo: bool = False,
    calcular_status_fn: Callable[[Coleta], str] | None = None,
) -> Coleta:
    """Cadastra uma nova coleta validando faixas, coordenadas e unicidade de protocolo."""
    if zona_coleta is None:
        raise ValidationError({"zona_coleta": ["A zona de coleta é obrigatória."]})
    if responsavel is None:
        raise ValidationError({"responsavel": ["O responsável é obrigatório."]})
    if data_hora is None:
        raise ValidationError({"data_hora": ["A data e hora da coleta são obrigatórias."]})

    protocolo_automatico = not (protocolo is not None and str(protocolo).strip())
    if not protocolo_automatico:
        protocolo_final = str(protocolo).strip()
        if Coleta.todos_objetos.filter(protocolo=protocolo_final).exists():
            raise ValidationError({"protocolo": ["Já existe uma coleta com este protocolo."]})
    else:
        protocolo_final = gerar_protocolo_coleta()

    lq_normalizado = (
        {k: v.strip() if isinstance(v, str) else v for k, v in parametros_abaixo_lq.items()}
        if isinstance(parametros_abaixo_lq, dict)
        else {}
    )

    coleta = Coleta(
        protocolo=protocolo_final,
        zona_coleta=zona_coleta,
        responsavel=responsavel,
        data_hora=data_hora,
        latitude=latitude,
        longitude=longitude,
        parametros_abaixo_lq=lq_normalizado,
        status_qualidade=StatusQualidade.SEM_DADOS,
        is_demonstrativo=is_demonstrativo,
    )

    if parametros:
        for chave, valor in parametros.items():
            if chave in _SET_PARAMETROS_COLETA:
                setattr(coleta, chave, valor)

    _validar_parametros_e_coordenadas(
        coleta=coleta,
        parametros=parametros,
        parametros_abaixo_lq=parametros_abaixo_lq,
        exigir_coordenadas=exigir_coordenadas,
    )

    if calcular_status_fn is not None:
        coleta.status_qualidade = calcular_status_fn(coleta)

    if not protocolo_automatico:
        coleta.save()
        return coleta

    for tentativa in range(_MAX_TENTATIVAS_PROTOCOLO):
        try:
            with transaction.atomic():
                coleta.save()
            return coleta
        except IntegrityError:
            if tentativa == _MAX_TENTATIVAS_PROTOCOLO - 1:
                raise
            coleta.pk = None
            coleta.protocolo = gerar_protocolo_coleta()

    return coleta


@transaction.atomic
def editar_coleta(
    *,
    coleta: Coleta,
    editada_por: Operador,
    zona_coleta: Any = _NAO_INFORMADO,
    data_hora: Any = _NAO_INFORMADO,
    latitude: Any = _NAO_INFORMADO,
    longitude: Any = _NAO_INFORMADO,
    parametros: dict[str, Any] | None = None,
    parametros_abaixo_lq: Any = _NAO_INFORMADO,
    exigir_coordenadas: bool = False,
    calcular_status_fn: Callable[[Coleta], str] | None = None,
) -> Coleta:
    """Edita uma coleta existente, revalida campos, recalcula status e registra auditoria."""
    if coleta.is_excluido:
        raise ValidationError("Não é possível editar uma coleta excluída.")
    if editada_por is None:
        raise ValidationError(
            {"editada_por": ["O operador responsável pela edição é obrigatório."]}
        )

    if zona_coleta is not _NAO_INFORMADO:
        if zona_coleta is None:
            raise ValidationError({"zona_coleta": ["A zona de coleta é obrigatória."]})
        coleta.zona_coleta = zona_coleta

    if data_hora is not _NAO_INFORMADO:
        if data_hora is None:
            raise ValidationError({"data_hora": ["A data e hora da coleta são obrigatórias."]})
        coleta.data_hora = data_hora

    if latitude is not _NAO_INFORMADO:
        coleta.latitude = latitude
    if longitude is not _NAO_INFORMADO:
        coleta.longitude = longitude

    lq_para_validar = None
    if parametros_abaixo_lq is not _NAO_INFORMADO:
        lq_para_validar = parametros_abaixo_lq
        if isinstance(parametros_abaixo_lq, dict):
            coleta.parametros_abaixo_lq = {
                k: v.strip() if isinstance(v, str) else v for k, v in parametros_abaixo_lq.items()
            }

    if parametros:
        for chave, valor in parametros.items():
            if chave in _SET_PARAMETROS_COLETA:
                setattr(coleta, chave, valor)

    _validar_parametros_e_coordenadas(
        coleta=coleta,
        parametros=parametros,
        parametros_abaixo_lq=lq_para_validar,
        exigir_coordenadas=exigir_coordenadas,
    )

    coleta.editada_por = editada_por
    if calcular_status_fn is not None:
        coleta.status_qualidade = calcular_status_fn(coleta)

    coleta.save()
    return coleta


@transaction.atomic
def excluir_coleta(*, coleta: Coleta) -> Coleta:
    """Realiza a exclusão lógica (soft delete) de uma coleta (CDU-004)."""
    if coleta.is_excluido:
        raise ValidationError("Esta coleta já está excluída.")

    coleta.is_excluido = True
    coleta.save(update_fields=["is_excluido", "atualizado_em"])
    return coleta
