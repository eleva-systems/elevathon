"""Consultas técnicas (CDU-008) e consultas públicas com whitelist (CDU-009)."""

from datetime import date, datetime
from typing import Any

from django.db.models import Prefetch, QuerySet
from django.utils import timezone

from apps.denuncias.constants import STATUS_PUBLICOS_FEED
from apps.denuncias.models import Denuncia, HistoricoStatus
from apps.denuncias.services.antes_depois import obter_coletas_antes_depois_ativas

CHAVES_FEED_PUBLICO = frozenset(
    {
        "protocolo",
        "categoria",
        "descricao",
        "foto",
        "local_descritivo",
        "status",
        "data_ocorrencia",
        "criado_em",
        "atualizado_em",
        "zona",
    }
)

CHAVES_PROTOCOLO_MINIMO = frozenset(
    {
        "protocolo",
        "categoria",
        "status",
        "criado_em",
        "atualizado_em",
        "datas_transicoes",
    }
)

CHAVES_PROTOCOLO_TRIADO = CHAVES_PROTOCOLO_MINIMO | frozenset(
    {
        "descricao",
        "foto",
        "local_descritivo",
        "data_ocorrencia",
        "zona",
    }
)


def _normalizar_limite_data(valor: date | datetime, *, fim: bool) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if isinstance(valor, datetime):
        return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor
    hora = (23, 59, 59, 999999) if fim else (0, 0, 0, 0)
    return timezone.make_aware(datetime(valor.year, valor.month, valor.day, *hora), tz_projeto)


def _url_foto(denuncia: Denuncia) -> str | None:
    return denuncia.foto.url if denuncia.foto else None


def listar_denuncias_tecnicas(
    *,
    status: str | None = None,
    categoria: str | None = None,
    zona_id: int | None = None,
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    protocolo: str | None = None,
) -> QuerySet[Denuncia]:
    """Retorna QuerySet filtrável de denúncias ativas para a área técnica (paginação na view)."""
    qs = Denuncia.objects.select_related(
        "zona_coleta",
        "zona_coleta__municipio",
        "coleta_referencia",
        "coleta_verificacao",
    ).order_by("-criado_em", "-id")

    if status:
        qs = qs.filter(status=status)
    if categoria:
        qs = qs.filter(categoria=categoria)
    if zona_id is not None:
        qs = qs.filter(zona_coleta_id=zona_id)
    if data_inicio is not None:
        qs = qs.filter(criado_em__gte=_normalizar_limite_data(data_inicio, fim=False))
    if data_fim is not None:
        qs = qs.filter(criado_em__lte=_normalizar_limite_data(data_fim, fim=True))
    if protocolo and protocolo.strip():
        qs = qs.filter(protocolo__icontains=protocolo.strip())

    return qs


def obter_detalhe_tecnico_denuncia(protocolo: str) -> Denuncia | None:
    """Retorna o detalhe completo de uma denúncia ativa para análise técnica (CDU-008).

    Ignora explicitamente coletas excluídas associadas em `coleta_referencia`/`coleta_verificacao`.
    """
    protocolo_limpo = (protocolo or "").strip()
    if not protocolo_limpo:
        return None

    denuncia = (
        Denuncia.objects.select_related(
            "zona_coleta",
            "zona_coleta__municipio",
            "coleta_referencia",
            "coleta_verificacao",
        )
        .prefetch_related(
            Prefetch(
                "historico_status",
                queryset=HistoricoStatus.objects.select_related("autor").order_by(
                    "criado_em", "id"
                ),
            )
        )
        .filter(protocolo=protocolo_limpo)
        .first()
    )
    if denuncia is None:
        return None

    ref_ativa, ver_ativa = obter_coletas_antes_depois_ativas(denuncia)
    denuncia.coleta_referencia = ref_ativa
    denuncia.coleta_verificacao = ver_ativa
    return denuncia


def listar_feed_publico(
    *,
    categoria: str | None = None,
    status: str | None = None,
) -> list[dict[str, Any]]:
    """Retorna lista de dicts com whitelist de campos públicos do feed (CDU-009).

    Inclui apenas status em `STATUS_PUBLICOS_FEED` e denúncias não excluídas.
    Nunca retorna endereço, referência, coordenadas exatas nem pareceres.
    """
    if status and status not in STATUS_PUBLICOS_FEED:
        return []

    qs = (
        Denuncia.objects.select_related("zona_coleta")
        .filter(status__in=STATUS_PUBLICOS_FEED)
        .order_by("-criado_em", "-id")
    )
    if categoria:
        qs = qs.filter(categoria=categoria)
    if status:
        qs = qs.filter(status=status)

    resultado: list[dict[str, Any]] = []
    for denuncia in qs:
        resultado.append(
            {
                "protocolo": denuncia.protocolo,
                "categoria": denuncia.categoria,
                "descricao": denuncia.descricao,
                "foto": _url_foto(denuncia),
                "local_descritivo": denuncia.local_descritivo,
                "status": denuncia.status,
                "data_ocorrencia": denuncia.data_ocorrencia,
                "criado_em": denuncia.criado_em,
                "atualizado_em": denuncia.atualizado_em,
                "zona": denuncia.zona_coleta.nome if denuncia.zona_coleta else None,
            }
        )
    return resultado


def consultar_denuncia_por_protocolo(protocolo: str) -> dict[str, Any] | None:
    """Consulta pública por protocolo devolvendo dict com whitelist estrita de campos.

    Protocolos inexistentes ou excluídos retornam `None` indistinguivelmente.
    Descrição, foto e local só são incluídos após a triagem (`STATUS_PUBLICOS_FEED`).
    """
    protocolo_limpo = (protocolo or "").strip()
    if not protocolo_limpo:
        return None

    denuncia = (
        Denuncia.objects.select_related("zona_coleta")
        .prefetch_related(
            Prefetch(
                "historico_status",
                queryset=HistoricoStatus.objects.order_by("criado_em", "id"),
            )
        )
        .filter(protocolo=protocolo_limpo)
        .first()
    )
    if denuncia is None:
        return None

    dados: dict[str, Any] = {
        "protocolo": denuncia.protocolo,
        "categoria": denuncia.categoria,
        "status": denuncia.status,
        "criado_em": denuncia.criado_em,
        "atualizado_em": denuncia.atualizado_em,
        "datas_transicoes": [
            {
                "status": item.status_novo,
                "data": item.criado_em,
            }
            for item in denuncia.historico_status.all()
        ],
    }

    if denuncia.status in STATUS_PUBLICOS_FEED:
        dados.update(
            {
                "descricao": denuncia.descricao,
                "foto": _url_foto(denuncia),
                "local_descritivo": denuncia.local_descritivo,
                "data_ocorrencia": denuncia.data_ocorrencia,
                "zona": denuncia.zona_coleta.nome if denuncia.zona_coleta else None,
            }
        )

    return dados
