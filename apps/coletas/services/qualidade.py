"""Avaliação de qualidade da água segundo limites CONAMA 357/2005 (v1: água doce).

Este módulo não importa `denuncias` nem `painel`.
"""

from collections import defaultdict
from typing import Any

from django.db import transaction

from apps.coletas.models import Coleta, LimiteReferencia, StatusQualidade
from apps.core.constants import (
    CLASSE_REFERENCIA_PADRAO,
    MARGEM_ATENCAO_PADRAO_PERCENTUAL,
    SALINIDADE_MAX_AGUA_DOCE,
)

STATUS_NAO_CONCLUSIVO = "NAO_CONCLUSIVO"
_EPS = 1e-9


def _resumo_limite(limite: LimiteReferencia | None) -> dict[str, Any] | None:
    if limite is None:
        return None
    return {
        "minimo": limite.valor_minimo,
        "maximo": limite.valor_maximo,
        "maximo_exclusivo": limite.maximo_exclusivo,
        "booleano_permitido": limite.valor_booleano_permitido,
        "condicao_parametro": limite.condicao_parametro or None,
        "condicao_min": limite.condicao_min,
        "condicao_max": limite.condicao_max,
    }


def _selecionar_limite(
    coleta: Coleta,
    limites_parametro: list[LimiteReferencia],
) -> tuple[LimiteReferencia | None, str | None]:
    """Seleciona o LimiteReferencia aplicável (incondicional ou faixado por condição)."""
    incondicionais = [lim for lim in limites_parametro if not lim.condicao_parametro]
    if incondicionais:
        return incondicionais[0], None

    cond_param = limites_parametro[0].condicao_parametro
    abaixo_lq = coleta.parametros_abaixo_lq or {}
    valor_cond = getattr(coleta, cond_param, None)

    if valor_cond is None or cond_param in abaixo_lq:
        return (
            None,
            f"Não conclusivo: '{cond_param}' ausente ou abaixo de LD/LQ para selecionar a faixa.",
        )

    for limite in limites_parametro:
        acima_min = limite.condicao_min is None or valor_cond > limite.condicao_min
        abaixo_max = limite.condicao_max is None or valor_cond <= limite.condicao_max
        if acima_min and abaixo_max:
            return limite, None

    return (
        None,
        f"Não conclusivo: nenhuma faixa cadastrada para '{cond_param}' = {valor_cond}.",
    )


def _margem_fracao(limite: LimiteReferencia) -> float:
    percentual = (
        limite.margem_atencao_percentual
        if limite.margem_atencao_percentual is not None
        else MARGEM_ATENCAO_PADRAO_PERCENTUAL
    )
    return percentual / 100.0


def _excede_maximo(valor: float, limite: LimiteReferencia) -> bool:
    assert limite.valor_maximo is not None
    if limite.maximo_exclusivo:
        return valor >= limite.valor_maximo
    return valor > limite.valor_maximo


def _avaliar_parametro_com_limite(
    *,
    valor: Any,
    marcador_lq: str | None,
    limite: LimiteReferencia,
) -> dict[str, Any]:
    """Avalia um parâmetro com valor presente contra o LimiteReferencia selecionado."""
    unidade = limite.unidade
    resumo_lim = _resumo_limite(limite)

    # 1. Parâmetro booleano (ex.: teor_oleos_graxas)
    if limite.valor_booleano_permitido is not None:
        if bool(valor) == limite.valor_booleano_permitido:
            return {
                "status": StatusQualidade.BOM,
                "valor": bool(valor),
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": 0.0,
                "motivo": "Conforme com o limite (virtualmente ausente).",
            }
        return {
            "status": StatusQualidade.CRITICO,
            "valor": bool(valor),
            "abaixo_lq": None,
            "unidade": unidade,
            "limite": resumo_lim,
            "razao": 1.0,
            "motivo": "Fora do limite (presença detectada).",
        }

    # 2. Valor <LQ com limite numérico informado (ex.: <0,05 -> valor = 0.05)
    if marcador_lq is not None:
        v = float(valor)
        if limite.valor_maximo is not None and limite.valor_minimo is None:
            razao = round(v / limite.valor_maximo, 4) if limite.valor_maximo > 0 else None
            if _excede_maximo(v, limite):
                return {
                    "status": STATUS_NAO_CONCLUSIVO,
                    "valor": valor,
                    "abaixo_lq": marcador_lq,
                    "unidade": unidade,
                    "limite": resumo_lim,
                    "razao": razao,
                    "motivo": (
                        f"LQ ({marcador_lq}) acima do limite ({limite.valor_maximo}); "
                        "resultado não conclusivo."
                    ),
                }
            return {
                "status": StatusQualidade.BOM,
                "valor": valor,
                "abaixo_lq": marcador_lq,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": (
                    f"Valor abaixo do LQ ({marcador_lq}), garantidamente dentro do limite "
                    f"({limite.valor_maximo})."
                ),
            }

        if limite.valor_minimo is not None and limite.valor_maximo is None:
            razao = round(v / limite.valor_minimo, 4) if limite.valor_minimo > 0 else None
            if v <= limite.valor_minimo:
                return {
                    "status": StatusQualidade.CRITICO,
                    "valor": valor,
                    "abaixo_lq": marcador_lq,
                    "unidade": unidade,
                    "limite": resumo_lim,
                    "razao": razao,
                    "motivo": (
                        f"Valor abaixo do LQ ({marcador_lq}), inferior ao mínimo exigido "
                        f"({limite.valor_minimo})."
                    ),
                }
            return {
                "status": STATUS_NAO_CONCLUSIVO,
                "valor": valor,
                "abaixo_lq": marcador_lq,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {marcador_lq} não conclusivo para limite mínimo.",
            }

        return {
            "status": STATUS_NAO_CONCLUSIVO,
            "valor": valor,
            "abaixo_lq": marcador_lq,
            "unidade": unidade,
            "limite": resumo_lim,
            "razao": None,
            "motivo": f"Valor {marcador_lq} não conclusivo para faixa bilateral.",
        }

    # 3. Valor numérico exato
    v = float(valor)
    margem = _margem_fracao(limite)
    vmin = limite.valor_minimo
    vmax = limite.valor_maximo

    # 3a. Faixa bilateral (ex.: pH 6,0 a 9,0)
    if vmin is not None and vmax is not None:
        ponto_medio = (vmin + vmax) / 2.0
        denom = vmax if v >= ponto_medio else vmin
        razao = round(v / denom, 4) if denom else None

        if v < vmin or _excede_maximo(v, limite):
            return {
                "status": StatusQualidade.CRITICO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {valor} fora da faixa permitida ({vmin} a {vmax}).",
            }

        folga_margem = (vmax - vmin) * margem
        if (v - vmin) < (folga_margem - _EPS) or (vmax - v) < (folga_margem - _EPS):
            return {
                "status": StatusQualidade.ATENCAO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": (f"Valor {valor} próximo da borda da faixa permitida ({vmin} a {vmax})."),
            }

        return {
            "status": StatusQualidade.BOM,
            "valor": valor,
            "abaixo_lq": None,
            "unidade": unidade,
            "limite": resumo_lim,
            "razao": razao,
            "motivo": f"Dentro da faixa permitida ({vmin} a {vmax}).",
        }

    # 3b. Limite unilateral superior (valor_maximo apenas)
    if vmax is not None:
        razao = round(v / vmax, 4) if vmax > 0 else None
        operador = "<" if limite.maximo_exclusivo else "<="
        if _excede_maximo(v, limite):
            return {
                "status": StatusQualidade.CRITICO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {valor} fora do limite ({operador} {vmax}).",
            }
        if vmax > 0 and ((vmax - v) / vmax) < (margem - _EPS):
            return {
                "status": StatusQualidade.ATENCAO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {valor} próximo do limite máximo ({operador} {vmax}).",
            }
        return {
            "status": StatusQualidade.BOM,
            "valor": valor,
            "abaixo_lq": None,
            "unidade": unidade,
            "limite": resumo_lim,
            "razao": razao,
            "motivo": f"Dentro do limite ({operador} {vmax}).",
        }

    # 3c. Limite unilateral inferior (valor_minimo apenas, ex.: OD >= 5,0)
    if vmin is not None:
        razao = round(v / vmin, 4) if vmin > 0 else None
        if v < vmin:
            return {
                "status": StatusQualidade.CRITICO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {valor} abaixo do limite mínimo (>= {vmin}).",
            }
        if vmin > 0 and ((v - vmin) / vmin) < (margem - _EPS):
            return {
                "status": StatusQualidade.ATENCAO,
                "valor": valor,
                "abaixo_lq": None,
                "unidade": unidade,
                "limite": resumo_lim,
                "razao": razao,
                "motivo": f"Valor {valor} próximo do limite mínimo (>= {vmin}).",
            }
        return {
            "status": StatusQualidade.BOM,
            "valor": valor,
            "abaixo_lq": None,
            "unidade": unidade,
            "limite": resumo_lim,
            "razao": razao,
            "motivo": f"Acima do limite mínimo (>= {vmin}).",
        }

    return {
        "status": STATUS_NAO_CONCLUSIVO,
        "valor": valor,
        "abaixo_lq": None,
        "unidade": unidade,
        "limite": resumo_lim,
        "razao": None,
        "motivo": "Limite de referência sem critérios configurados.",
    }


def avaliar_qualidade_coleta(
    coleta: Coleta,
    *,
    classe_conama: int = CLASSE_REFERENCIA_PADRAO,
) -> dict[str, Any]:
    """Avalia uma coleta contra os limites CONAMA 357/2005 da classe informada (água doce v1).

    Premissas (ver DECISIONS.md):
    - Salinidade nula é tratada como água doce; salinidade > 0,5‰ não é avaliada (SEM_DADOS).
    - Parâmetros ausentes ou sem limite cadastrado para água doce não entram no status.
    - Valores <LD/<LQ sem número e nitrogênio amoniacal sem pH avaliável são não conclusivos.
    """
    # Escopo v1: somente água doce (salinidade <= 0,5‰ ou nula)
    if coleta.salinidade is not None and coleta.salinidade > SALINIDADE_MAX_AGUA_DOCE:
        return {
            "status": StatusQualidade.SEM_DADOS,
            "classe_conama": classe_conama,
            "parametros_avaliados": 0,
            "parametros_nao_conclusivos": [],
            "parametros_fora_do_limite": [],
            "parametros_em_atencao": [],
            "salinidade_fora_escopo": True,
            "motivo": (
                f"Amostra com salinidade {coleta.salinidade}‰ (> {SALINIDADE_MAX_AGUA_DOCE}‰ — "
                "água salobra/salina); limites de água doce não aplicáveis na v1."
            ),
            "detalhes": {},
        }

    limites_por_parametro: dict[str, list[LimiteReferencia]] = defaultdict(list)
    for limite in LimiteReferencia.objects.filter(classe_conama=classe_conama).order_by(
        "parametro", "condicao_min", "id"
    ):
        limites_por_parametro[limite.parametro].append(limite)

    if not limites_por_parametro:
        return {
            "status": StatusQualidade.SEM_DADOS,
            "classe_conama": classe_conama,
            "parametros_avaliados": 0,
            "parametros_nao_conclusivos": [],
            "parametros_fora_do_limite": [],
            "parametros_em_atencao": [],
            "salinidade_fora_escopo": False,
            "motivo": f"Nenhum limite de referência cadastrado para a Classe {classe_conama}.",
            "detalhes": {},
        }

    abaixo_lq_map = coleta.parametros_abaixo_lq or {}
    detalhes: dict[str, dict[str, Any]] = {}
    nao_conclusivos: list[str] = []
    fora_do_limite: list[str] = []
    em_atencao: list[str] = []
    avaliados = 0

    for parametro, limites_param in limites_por_parametro.items():
        valor = getattr(coleta, parametro, None)
        marcador_lq = abaixo_lq_map.get(parametro)

        if valor is None and marcador_lq is None:
            continue

        # <LD / <LQ sem número: não conclusivo
        if valor is None and marcador_lq is not None:
            unidade = limites_param[0].unidade
            detalhes[parametro] = {
                "status": STATUS_NAO_CONCLUSIVO,
                "valor": None,
                "abaixo_lq": marcador_lq,
                "unidade": unidade,
                "limite": _resumo_limite(limites_param[0]) if len(limites_param) == 1 else None,
                "razao": None,
                "motivo": f"Valor reportado como {marcador_lq} sem número; não conclusivo.",
            }
            nao_conclusivos.append(parametro)
            continue

        limite_aplicavel, motivo_condicao = _selecionar_limite(coleta, limites_param)
        if limite_aplicavel is None:
            detalhes[parametro] = {
                "status": STATUS_NAO_CONCLUSIVO,
                "valor": valor,
                "abaixo_lq": marcador_lq,
                "unidade": limites_param[0].unidade,
                "limite": None,
                "razao": None,
                "motivo": motivo_condicao or "Não conclusivo.",
            }
            nao_conclusivos.append(parametro)
            continue

        resultado_param = _avaliar_parametro_com_limite(
            valor=valor,
            marcador_lq=marcador_lq,
            limite=limite_aplicavel,
        )
        detalhes[parametro] = resultado_param

        status_param = resultado_param["status"]
        if status_param == STATUS_NAO_CONCLUSIVO:
            nao_conclusivos.append(parametro)
        else:
            avaliados += 1
            if status_param == StatusQualidade.CRITICO:
                fora_do_limite.append(parametro)
            elif status_param == StatusQualidade.ATENCAO:
                em_atencao.append(parametro)

    if avaliados == 0:
        status_final = StatusQualidade.SEM_DADOS
        motivo_final = "Nenhum parâmetro avaliável com limite de referência nesta coleta."
    elif fora_do_limite:
        status_final = StatusQualidade.CRITICO
        motivo_final = f"Parâmetro(s) fora do limite: {', '.join(fora_do_limite)}."
    elif em_atencao:
        status_final = StatusQualidade.ATENCAO
        motivo_final = f"Parâmetro(s) em faixa de atenção: {', '.join(em_atencao)}."
    else:
        status_final = StatusQualidade.BOM
        motivo_final = f"Todos os {avaliados} parâmetros avaliados estão dentro dos limites."

    return {
        "status": status_final,
        "classe_conama": classe_conama,
        "parametros_avaliados": avaliados,
        "parametros_nao_conclusivos": nao_conclusivos,
        "parametros_fora_do_limite": fora_do_limite,
        "parametros_em_atencao": em_atencao,
        "salinidade_fora_escopo": False,
        "motivo": motivo_final,
        "detalhes": detalhes,
    }


def calcular_status_qualidade(
    coleta: Coleta,
    *,
    classe_conama: int = CLASSE_REFERENCIA_PADRAO,
) -> str:
    """Retorna apenas o código `StatusQualidade` calculado para a coleta."""
    return avaliar_qualidade_coleta(coleta, classe_conama=classe_conama)["status"]


@transaction.atomic
def recalcular_status_coletas(*, classe_conama: int = CLASSE_REFERENCIA_PADRAO) -> int:
    """Recalcula e persiste o `status_qualidade` de todas as coletas ativas."""
    atualizadas = 0
    for coleta in Coleta.objects.all():
        novo_status = calcular_status_qualidade(coleta, classe_conama=classe_conama)
        if coleta.status_qualidade != novo_status:
            coleta.status_qualidade = novo_status
            coleta.save(update_fields=["status_qualidade", "atualizado_em"])
            atualizadas += 1
    return atualizadas
