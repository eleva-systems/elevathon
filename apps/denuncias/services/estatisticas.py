"""Estatísticas públicas de denúncias e comparativo antes/depois."""

from datetime import datetime
from typing import Any

from django.db.models import Count, Min
from django.utils import timezone

from apps.coletas.models import PARAMETROS_COLETA, Coleta
from apps.denuncias.constants import STATUS_PUBLICOS_FEED
from apps.denuncias.models import Denuncia, HistoricoStatus, StatusDenuncia

CHAVES_ESTATISTICAS_PUBLICAS = frozenset(
    {
        "totais_por_status",
        "total_publico",
        "tempo_medio_primeiro_retorno_horas",
        "casos_resolvidos_antes_depois",
        "referencia_em",
    }
)

CHAVES_CASO_ANTES_DEPOIS = frozenset(
    {
        "protocolo",
        "categoria",
        "local_descritivo",
        "zona",
        "coleta_referencia",
        "coleta_verificacao",
        "comparacao_parametros",
    }
)

_ORDEM_STATUS_PUBLICOS = (
    StatusDenuncia.EM_ANALISE,
    StatusDenuncia.ENCAMINHADA,
    StatusDenuncia.RESOLVIDA,
    StatusDenuncia.SEM_MELHORA,
)


def _resumo_coleta_publica(coleta: Coleta) -> dict[str, Any]:
    return {
        "protocolo": coleta.protocolo,
        "data_hora": coleta.data_hora,
        "status_qualidade": coleta.status_qualidade,
    }


def _comparar_parametros(antes: Coleta, depois: Coleta) -> dict[str, dict[str, Any]]:
    lq_antes = antes.parametros_abaixo_lq or {}
    lq_depois = depois.parametros_abaixo_lq or {}
    comparacao: dict[str, dict[str, Any]] = {}

    for campo in PARAMETROS_COLETA:
        val_antes = getattr(antes, campo)
        val_depois = getattr(depois, campo)
        marc_antes = lq_antes.get(campo)
        marc_depois = lq_depois.get(campo)

        if val_antes is None and val_depois is None and marc_antes is None and marc_depois is None:
            continue

        comparacao[campo] = {
            "antes": val_antes,
            "depois": val_depois,
            "antes_abaixo_lq": marc_antes,
            "depois_abaixo_lq": marc_depois,
        }

    return comparacao


def obter_estatisticas_publicas(*, agora: datetime | None = None) -> dict[str, Any]:
    """Calcula estatísticas públicas agregadas de denúncias com whitelist de campos.

    - `totais_por_status` contabiliza apenas `STATUS_PUBLICOS_FEED` (exclui RECEBIDA e ARQUIVADA).
    - `tempo_medio_primeiro_retorno_horas` mede de `denuncia.criado_em` até a primeira saída
      de RECEBIDA em `HistoricoStatus` (None se ainda não houver retornos).
    - `casos_resolvidos_antes_depois` considera apenas denúncias em RESOLVIDA com ambas as
      coletas (referência e verificação) preenchidas e ativas (`is_excluido=False`).
    """
    tz_projeto = timezone.get_default_timezone()
    if agora is None:
        referencia_em = timezone.now()
    else:
        referencia_em = (
            timezone.make_aware(agora, tz_projeto) if timezone.is_naive(agora) else agora
        )

    totais_por_status: dict[str, int] = {status: 0 for status in _ORDEM_STATUS_PUBLICOS}
    contagens = (
        Denuncia.objects.filter(status__in=STATUS_PUBLICOS_FEED)
        .values("status")
        .annotate(total=Count("id"))
    )
    for linha in contagens:
        status_item = linha["status"]
        if status_item in totais_por_status:
            totais_por_status[status_item] = linha["total"]

    # Tempo médio até o primeiro retorno (saída de RECEBIDA) entre denúncias ativas
    primeiros_retornos = (
        HistoricoStatus.objects.filter(
            denuncia__is_excluido=False,
            status_anterior=StatusDenuncia.RECEBIDA,
        )
        .exclude(status_novo=StatusDenuncia.RECEBIDA)
        .values("denuncia_id", "denuncia__criado_em")
        .annotate(primeiro_retorno=Min("criado_em"))
    )

    deltas_horas: list[float] = []
    for item in primeiros_retornos:
        criado_em = item["denuncia__criado_em"]
        retorno = item["primeiro_retorno"]
        if criado_em is not None and retorno is not None:
            segundos = max((retorno - criado_em).total_seconds(), 0.0)
            deltas_horas.append(segundos / 3600.0)

    tempo_medio_horas: float | None = (
        round(sum(deltas_horas) / len(deltas_horas), 2) if deltas_horas else None
    )

    # Casos resolvidos com antes/depois (ambas coletas ativas)
    resolvidas = (
        Denuncia.objects.select_related(
            "zona_coleta",
            "coleta_referencia",
            "coleta_verificacao",
        )
        .filter(
            status=StatusDenuncia.RESOLVIDA,
            coleta_referencia__isnull=False,
            coleta_verificacao__isnull=False,
            coleta_referencia__is_excluido=False,
            coleta_verificacao__is_excluido=False,
        )
        .order_by("-atualizado_em", "-id")
    )

    casos_antes_depois: list[dict[str, Any]] = []
    for denuncia in resolvidas:
        ref = denuncia.coleta_referencia
        ver = denuncia.coleta_verificacao
        if ref is None or ver is None or ref.is_excluido or ver.is_excluido:
            continue
        casos_antes_depois.append(
            {
                "protocolo": denuncia.protocolo,
                "categoria": denuncia.categoria,
                "local_descritivo": denuncia.local_descritivo,
                "zona": denuncia.zona_coleta.nome if denuncia.zona_coleta else None,
                "coleta_referencia": _resumo_coleta_publica(ref),
                "coleta_verificacao": _resumo_coleta_publica(ver),
                "comparacao_parametros": _comparar_parametros(ref, ver),
            }
        )

    return {
        "totais_por_status": totais_por_status,
        "total_publico": sum(totais_por_status.values()),
        "tempo_medio_primeiro_retorno_horas": tempo_medio_horas,
        "casos_resolvidos_antes_depois": casos_antes_depois,
        "referencia_em": referencia_em,
    }
