"""Consultas agregadas somente leitura para o dashboard público (CDU-011 / CDU-010).

Direção de dependências: `painel` importa de `coletas` e `territorio`, nunca o contrário.
"""

from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from typing import Any

from django.core.exceptions import ValidationError
from django.db.models import QuerySet
from django.utils import timezone

from apps.coletas.models import PARAMETROS_NUMERICOS, Coleta, StatusQualidade
from apps.coletas.services import avaliar_qualidade_coleta
from apps.core.constants import (
    CLASSE_REFERENCIA_PADRAO,
    LIMIAR_DIAS_AGRUPAMENTO_SEMANAL,
    SALINIDADE_MAX_AGUA_DOCE,
)

AGRUPAMENTO_DIA = "dia"
AGRUPAMENTO_SEMANA = "semana"


def _normalizar_limite_data(valor: date | datetime, *, fim: bool) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if isinstance(valor, datetime):
        return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor
    hora = (23, 59, 59, 999999) if fim else (0, 0, 0, 0)
    return timezone.make_aware(datetime(valor.year, valor.month, valor.day, *hora), tz_projeto)


def _filtrar_coletas(
    *,
    data_inicio: datetime | None = None,
    data_fim: datetime | None = None,
    municipio_id: int | None = None,
    zona_id: int | None = None,
) -> QuerySet[Coleta]:
    qs = Coleta.objects.select_related("zona_coleta", "zona_coleta__municipio").order_by(
        "data_hora", "id"
    )
    if data_inicio is not None:
        qs = qs.filter(data_hora__gte=data_inicio)
    if data_fim is not None:
        qs = qs.filter(data_hora__lte=data_fim)
    if municipio_id is not None:
        qs = qs.filter(zona_coleta__municipio_id=municipio_id)
    if zona_id is not None:
        qs = qs.filter(zona_coleta_id=zona_id)
    return qs


def _calcular_resumo_status(coletas: list[Coleta]) -> dict[str, Any]:
    contagem = Counter(coleta.status_qualidade for coleta in coletas)
    total_bom = contagem[StatusQualidade.BOM]
    total_atencao = contagem[StatusQualidade.ATENCAO]
    total_critico = contagem[StatusQualidade.CRITICO]
    total_sem_dados = contagem[StatusQualidade.SEM_DADOS]
    total_avaliadas = total_bom + total_atencao + total_critico

    if total_avaliadas > 0:
        taxa_conformidade: float | None = round(
            ((total_bom + total_atencao) / total_avaliadas) * 100.0, 2
        )
        taxa_apenas_bom: float | None = round((total_bom / total_avaliadas) * 100.0, 2)
    else:
        taxa_conformidade = None
        taxa_apenas_bom = None

    return {
        "total_coletas": len(coletas),
        "total_avaliadas": total_avaliadas,
        "total_bom": total_bom,
        "total_atencao": total_atencao,
        "total_critico": total_critico,
        "total_sem_dados": total_sem_dados,
        "taxa_conformidade": taxa_conformidade,
        "taxa_apenas_bom": taxa_apenas_bom,
    }


def _calcular_medias_parametros(coletas: list[Coleta]) -> dict[str, dict[str, Any]]:
    """Calcula médias por parâmetro excluindo valores marcados em `parametros_abaixo_lq`."""
    resultado: dict[str, dict[str, Any]] = {}

    for campo in PARAMETROS_NUMERICOS:
        valores_exatos: list[float] = []
        qtd_abaixo_lq = 0

        for coleta in coletas:
            abaixo_lq = coleta.parametros_abaixo_lq or {}
            if campo in abaixo_lq:
                qtd_abaixo_lq += 1
                continue
            valor = getattr(coleta, campo)
            if valor is not None:
                valores_exatos.append(float(valor))

        if not valores_exatos and qtd_abaixo_lq == 0:
            continue

        resultado[campo] = {
            "media": round(sum(valores_exatos) / len(valores_exatos), 4)
            if valores_exatos
            else None,
            "minimo": min(valores_exatos) if valores_exatos else None,
            "maximo": max(valores_exatos) if valores_exatos else None,
            "qtd_exatos": len(valores_exatos),
            "qtd_abaixo_lq": qtd_abaixo_lq,
            "tem_valores_abaixo_lq": qtd_abaixo_lq > 0,
        }

    return resultado


def _definir_agrupamento(
    inicio_dt: datetime | None,
    fim_dt: datetime | None,
    coletas: list[Coleta],
) -> str:
    """Agrupa por semana quando o período (ou a amplitude das coletas) passa do limiar."""
    if inicio_dt is not None and fim_dt is not None:
        amplitude = fim_dt - inicio_dt
    elif len(coletas) >= 2:
        datas = [c.data_hora for c in coletas]
        amplitude = max(datas) - min(datas)
    else:
        return AGRUPAMENTO_DIA
    if amplitude.days > LIMIAR_DIAS_AGRUPAMENTO_SEMANAL:
        return AGRUPAMENTO_SEMANA
    return AGRUPAMENTO_DIA


def _chave_periodo(data_hora: datetime, agrupamento: str) -> str:
    """Data local (fuso do projeto) do dia ou da segunda-feira da semana da coleta."""
    dia_local = timezone.localtime(data_hora).date()
    if agrupamento == AGRUPAMENTO_SEMANA:
        dia_local -= timedelta(days=dia_local.weekday())
    return dia_local.isoformat()


def _construir_serie_evolucao(coletas: list[Coleta], agrupamento: str) -> list[dict[str, Any]]:
    agrupado: dict[str, list[Coleta]] = defaultdict(list)
    for coleta in coletas:
        agrupado[_chave_periodo(coleta.data_hora, agrupamento)].append(coleta)

    serie: list[dict[str, Any]] = []
    for dia in sorted(agrupado.keys()):
        resumo_dia = _calcular_resumo_status(agrupado[dia])
        serie.append(
            {
                "data": dia,
                "total": resumo_dia["total_coletas"],
                "bom": resumo_dia["total_bom"],
                "atencao": resumo_dia["total_atencao"],
                "critico": resumo_dia["total_critico"],
                "sem_dados": resumo_dia["total_sem_dados"],
                "taxa_conformidade": resumo_dia["taxa_conformidade"],
            }
        )
    return serie


def _construir_serie_parametro(
    coletas: list[Coleta],
    parametro: str,
    agrupamento: str,
) -> list[dict[str, Any]]:
    """Agrega a média diária ou semanal de um parâmetro numérico, excluindo `<LQ`."""
    agrupado: dict[str, list[Coleta]] = defaultdict(list)
    for coleta in coletas:
        agrupado[_chave_periodo(coleta.data_hora, agrupamento)].append(coleta)

    serie: list[dict[str, Any]] = []
    for dia in sorted(agrupado.keys()):
        valores_exatos: list[float] = []
        qtd_abaixo_lq = 0

        for coleta in agrupado[dia]:
            abaixo_lq = coleta.parametros_abaixo_lq or {}
            if parametro in abaixo_lq:
                qtd_abaixo_lq += 1
                continue
            valor = getattr(coleta, parametro)
            if valor is not None:
                valores_exatos.append(float(valor))

        if not valores_exatos and qtd_abaixo_lq == 0:
            continue

        serie.append(
            {
                "data": dia,
                "media": round(sum(valores_exatos) / len(valores_exatos), 4)
                if valores_exatos
                else None,
                "qtd_exatos": len(valores_exatos),
                "qtd_abaixo_lq": qtd_abaixo_lq,
            }
        )
    return serie


def _calcular_top_parametros_criticos(
    coletas: list[Coleta],
    *,
    classe_conama: int,
) -> list[dict[str, Any]]:
    ocorrencias: Counter[str] = Counter()
    for coleta in coletas:
        avaliacao = avaliar_qualidade_coleta(coleta, classe_conama=classe_conama)
        for param in avaliacao["parametros_fora_do_limite"]:
            ocorrencias[param] += 1

    ordenado = sorted(ocorrencias.items(), key=lambda par: (-par[1], par[0]))
    return [{"parametro": param, "ocorrencias": total} for param, total in ordenado]


def obter_dashboard(
    *,
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    municipio_id: int | None = None,
    zona_id: int | None = None,
    parametro: str | None = None,
    classe_conama: int = CLASSE_REFERENCIA_PADRAO,
    agora: datetime | None = None,
) -> dict[str, Any]:
    """Retorna indicadores consolidados, médias, série temporal e comparação do dashboard.

    - Taxa de conformidade: `(BOM + ATENCAO) / total_avaliadas` (`SEM_DADOS` fora do denominador).
    - Comparação com período anterior calculada apenas quando `data_inicio` e `data_fim`
      formam um intervalo fechado; se o período anterior não tiver avaliadas, variações = `None`.
    - Médias por parâmetro excluem entradas em `parametros_abaixo_lq`, sinalizando sua presença.
    - Quando `parametro` é informado (parâmetro numérico), devolve também `serie_parametro`.
    - Séries agrupadas por semana (segunda-feira, fuso do projeto) quando o período passa de
      `LIMIAR_DIAS_AGRUPAMENTO_SEMANAL` dias; o critério usado sai em `agrupamento_serie`.
    - `possui_dados_demonstrativos` indica se alguma coleta do período veio do `seed_demo`.
    """
    if parametro is not None and parametro not in PARAMETROS_NUMERICOS:
        raise ValidationError(
            {"parametro": "Parâmetro numérico inválido para série temporal do dashboard."}
        )

    tz_projeto = timezone.get_default_timezone()
    if agora is None:
        referencia_em = timezone.now()
    else:
        referencia_em = (
            timezone.make_aware(agora, tz_projeto) if timezone.is_naive(agora) else agora
        )

    inicio_dt = _normalizar_limite_data(data_inicio, fim=False) if data_inicio is not None else None
    fim_dt = _normalizar_limite_data(data_fim, fim=True) if data_fim is not None else None

    coletas = list(
        _filtrar_coletas(
            data_inicio=inicio_dt,
            data_fim=fim_dt,
            municipio_id=municipio_id,
            zona_id=zona_id,
        )
    )

    resumo = _calcular_resumo_status(coletas)
    agrupamento = _definir_agrupamento(inicio_dt, fim_dt, coletas)
    ultima_coleta_em = max((c.data_hora for c in coletas), default=None)
    coletas_com_abaixo_lq = sum(1 for c in coletas if bool(c.parametros_abaixo_lq))
    coletas_salinidade_fora_escopo = sum(
        1 for c in coletas if c.salinidade is not None and c.salinidade > SALINIDADE_MAX_AGUA_DOCE
    )

    # Comparação com a janela imediatamente anterior de mesma duração
    comparacao_periodo_anterior: dict[str, Any] = {
        "disponivel": False,
        "inicio": None,
        "fim": None,
        "total_coletas": None,
        "total_avaliadas": None,
        "taxa_conformidade": None,
        "taxa_apenas_bom": None,
        "variacao_taxa_conformidade": None,
        "variacao_taxa_apenas_bom": None,
        "medias_parametros": {},
    }
    if inicio_dt is not None and fim_dt is not None and fim_dt >= inicio_dt:
        duracao = fim_dt - inicio_dt
        fim_anterior = inicio_dt - timedelta(microseconds=1)
        inicio_anterior = fim_anterior - duracao

        coletas_anteriores = list(
            _filtrar_coletas(
                data_inicio=inicio_anterior,
                data_fim=fim_anterior,
                municipio_id=municipio_id,
                zona_id=zona_id,
            )
        )
        resumo_ant = _calcular_resumo_status(coletas_anteriores)

        variacao_conf: float | None = None
        variacao_bom: float | None = None
        if resumo["taxa_conformidade"] is not None and resumo_ant["taxa_conformidade"] is not None:
            variacao_conf = round(resumo["taxa_conformidade"] - resumo_ant["taxa_conformidade"], 2)
        if resumo["taxa_apenas_bom"] is not None and resumo_ant["taxa_apenas_bom"] is not None:
            variacao_bom = round(resumo["taxa_apenas_bom"] - resumo_ant["taxa_apenas_bom"], 2)

        comparacao_periodo_anterior = {
            "disponivel": resumo_ant["total_avaliadas"] > 0,
            "inicio": inicio_anterior,
            "fim": fim_anterior,
            "total_coletas": resumo_ant["total_coletas"],
            "total_avaliadas": resumo_ant["total_avaliadas"],
            "taxa_conformidade": resumo_ant["taxa_conformidade"],
            "taxa_apenas_bom": resumo_ant["taxa_apenas_bom"],
            "variacao_taxa_conformidade": variacao_conf,
            "variacao_taxa_apenas_bom": variacao_bom,
            "medias_parametros": _calcular_medias_parametros(coletas_anteriores),
        }

    return {
        "referencia_em": referencia_em,
        "classe_referencia": classe_conama,
        "periodo": {
            "inicio": inicio_dt,
            "fim": fim_dt,
        },
        "qualidade_geral": {
            **resumo,
            "ultima_coleta_em": ultima_coleta_em,
            "coletas_com_abaixo_lq": coletas_com_abaixo_lq,
            "coletas_salinidade_fora_escopo": coletas_salinidade_fora_escopo,
        },
        "comparacao_periodo_anterior": comparacao_periodo_anterior,
        "medias_parametros": _calcular_medias_parametros(coletas),
        "agrupamento_serie": agrupamento,
        "serie_evolucao": _construir_serie_evolucao(coletas, agrupamento),
        "parametro_serie": parametro,
        "serie_parametro": (
            _construir_serie_parametro(coletas, parametro, agrupamento) if parametro else None
        ),
        "possui_dados_demonstrativos": any(c.is_demonstrativo for c in coletas),
        "top_parametros_criticos": _calcular_top_parametros_criticos(
            coletas, classe_conama=classe_conama
        ),
    }
