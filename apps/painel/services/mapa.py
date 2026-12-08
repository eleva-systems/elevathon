"""Consultas agregadas públicas para o mapa por zona usando centroides (CDU-010 / CDU-011).

Escopo estritamente público:
- Nunca expõe coordenadas exatas de denúncias.
- Nunca contabiliza denúncias em RECEBIDA, ARQUIVADA ou excluídas.
- Direção de dependências: `painel` → `coletas`, `denuncias`, `territorio`.
"""

from collections import defaultdict
from datetime import date, datetime
from typing import Any

from django.core.exceptions import ValidationError
from django.db.models import Count
from django.utils import timezone

from apps.coletas.models import PARAMETROS_COLETA, Coleta, RegraUsoAgua, StatusQualidade
from apps.coletas.services import avaliar_qualidade_coleta, avaliar_semaforo_zona
from apps.core.constants import CLASSE_REFERENCIA_PADRAO, DIAS_MAX_COLETA_RECENTE
from apps.denuncias.constants import STATUS_PUBLICOS_FEED
from apps.denuncias.models import Denuncia, StatusDenuncia
from apps.territorio.models import ZonaColeta

MODOS_MAPA_PERMITIDOS = frozenset({"agua", "denuncias", "combinado"})

_SET_PARAMETROS_COLETA = set(PARAMETROS_COLETA)
_ORDEM_STATUS_PUBLICOS = (
    StatusDenuncia.EM_ANALISE,
    StatusDenuncia.ENCAMINHADA,
    StatusDenuncia.RESOLVIDA,
    StatusDenuncia.SEM_MELHORA,
)

CHAVES_ZONA_MAPA = frozenset(
    {
        "zona_id",
        "nome",
        "ordem",
        "municipio_id",
        "municipio",
        "uf",
        "tem_centroide",
        "centroide",
        "coletas",
        "denuncias",
        "uso_agua",
    }
)


def _normalizar_limite_data(valor: date | datetime, *, fim: bool) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if isinstance(valor, datetime):
        return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor
    hora = (23, 59, 59, 999999) if fim else (0, 0, 0, 0)
    return timezone.make_aware(datetime(valor.year, valor.month, valor.day, *hora), tz_projeto)


def obter_dados_mapa(
    *,
    municipio_id: int | None = None,
    modo: str = "combinado",
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    categoria_denuncia: str | None = None,
    status_denuncia: str | None = None,
    status_qualidade: str | None = None,
    parametro: str | None = None,
    uso: str | None = None,
    classe_conama: int = CLASSE_REFERENCIA_PADRAO,
    agora: datetime | None = None,
) -> dict[str, Any]:
    """Retorna agregação pública por zona usando apenas o centroide da zona.

    - `modo`: `'agua'`, `'denuncias'` ou `'combinado'`.
    - Zonas sem centroide cadastrado permanecem no retorno com `tem_centroide=False` e
      `centroide=None`, sendo contabilizadas em `zonas_sem_centroide`.
    - Coordenadas exatas de denúncias nunca são lidas nem devolvidas.
    - `uso` (código de `RegraUsoAgua`, ex.: `pesca`): cada zona recebe `uso_agua` com o
      semáforo daquele uso, calculado sobre a coleta mais recente da zona (ignora o período,
      como `/coletas/zonas/<id>/semaforo/`). Só é preenchido nos modos com camada de água.
    """
    if modo not in MODOS_MAPA_PERMITIDOS:
        opcoes = ", ".join(sorted(MODOS_MAPA_PERMITIDOS))
        raise ValidationError({"modo": [f"Modo inválido. Use: {opcoes}."]})

    if parametro is not None and parametro not in _SET_PARAMETROS_COLETA:
        raise ValidationError({"parametro": [f"Parâmetro desconhecido: '{parametro}'."]})

    if uso is not None and not RegraUsoAgua.objects.filter(codigo=uso).exists():
        disponiveis = ", ".join(sorted(RegraUsoAgua.objects.values_list("codigo", flat=True)))
        raise ValidationError({"uso": [f"Uso '{uso}' inválido. Opções: {disponiveis}."]})

    tz_projeto = timezone.get_default_timezone()
    if agora is None:
        referencia_em = timezone.now()
    else:
        referencia_em = (
            timezone.make_aware(agora, tz_projeto) if timezone.is_naive(agora) else agora
        )

    inicio_dt = _normalizar_limite_data(data_inicio, fim=False) if data_inicio is not None else None
    fim_dt = _normalizar_limite_data(data_fim, fim=True) if data_fim is not None else None

    zonas_qs = ZonaColeta.objects.select_related("municipio").order_by(
        "municipio__nome", "ordem", "nome"
    )
    if municipio_id is not None:
        zonas_qs = zonas_qs.filter(municipio_id=municipio_id)
    zonas = list(zonas_qs)
    zona_ids = [z.pk for z in zonas]

    incluir_agua = modo in {"agua", "combinado"}
    incluir_denuncias = modo in {"denuncias", "combinado"}

    # 1. Coletas ativas por zona (selecionando a mais recente e contando total)
    total_coletas_por_zona: dict[int, int] = defaultdict(int)
    ultima_coleta_por_zona: dict[int, Coleta] = {}
    total_coletas_geral = 0

    if incluir_agua and zona_ids:
        coletas_qs = Coleta.objects.filter(zona_coleta_id__in=zona_ids).order_by(
            "zona_coleta_id", "-data_hora", "-id"
        )
        if inicio_dt is not None:
            coletas_qs = coletas_qs.filter(data_hora__gte=inicio_dt)
        if fim_dt is not None:
            coletas_qs = coletas_qs.filter(data_hora__lte=fim_dt)
        if status_qualidade:
            coletas_qs = coletas_qs.filter(status_qualidade=status_qualidade)

        for coleta in coletas_qs:
            zid = coleta.zona_coleta_id
            total_coletas_por_zona[zid] += 1
            total_coletas_geral += 1
            if zid not in ultima_coleta_por_zona:
                ultima_coleta_por_zona[zid] = coleta

    # 2. Denúncias públicas (somente STATUS_PUBLICOS_FEED e não excluídas) agregadas por zona
    denuncias_por_zona: dict[int, dict[str, int]] = {
        zid: {st: 0 for st in _ORDEM_STATUS_PUBLICOS} for zid in zona_ids
    }
    denuncias_sem_zona = 0
    total_denuncias_geral = 0

    if incluir_denuncias:
        filtro_status_publico_valido = (
            status_denuncia is None or status_denuncia in STATUS_PUBLICOS_FEED
        )
        if filtro_status_publico_valido:
            den_qs = Denuncia.objects.filter(status__in=STATUS_PUBLICOS_FEED)
            if inicio_dt is not None:
                den_qs = den_qs.filter(criado_em__gte=inicio_dt)
            if fim_dt is not None:
                den_qs = den_qs.filter(criado_em__lte=fim_dt)
            if categoria_denuncia:
                den_qs = den_qs.filter(categoria=categoria_denuncia)
            if status_denuncia:
                den_qs = den_qs.filter(status=status_denuncia)

            if municipio_id is not None:
                den_qs = den_qs.filter(zona_coleta_id__in=zona_ids)

            agregadas = den_qs.values("zona_coleta_id", "status").annotate(total=Count("id"))
            for row in agregadas:
                zid = row["zona_coleta_id"]
                st = row["status"]
                qtd = row["total"]
                total_denuncias_geral += qtd
                if zid is None:
                    denuncias_sem_zona += qtd
                elif zid in denuncias_por_zona and st in denuncias_por_zona[zid]:
                    denuncias_por_zona[zid][st] = qtd

    # 3. Monta payload estruturado por zona usando apenas o centroide da zona
    zonas_payload: list[dict[str, Any]] = []
    zonas_sem_centroide = 0

    for zona in zonas:
        tem_centroide = zona.latitude is not None and zona.longitude is not None
        if not tem_centroide:
            zonas_sem_centroide += 1

        bloco_coletas: dict[str, Any] | None = None
        if incluir_agua:
            ultima = ultima_coleta_por_zona.get(zona.pk)
            if ultima is not None:
                idade_dias = max((referencia_em - ultima.data_hora).days, 0)
                desatualizada: bool | None = idade_dias > DIAS_MAX_COLETA_RECENTE
                avaliacao = avaliar_qualidade_coleta(ultima, classe_conama=classe_conama)
                fora_limite = avaliacao["parametros_fora_do_limite"]
                param_sel: dict[str, Any] | None = None
                if parametro is not None:
                    param_sel = {
                        "parametro": parametro,
                        "valor": getattr(ultima, parametro),
                        "abaixo_lq": (ultima.parametros_abaixo_lq or {}).get(parametro),
                    }
            else:
                idade_dias = None
                desatualizada = None
                fora_limite = []
                param_sel = None

            bloco_coletas = {
                "total_coletas": total_coletas_por_zona[zona.pk],
                "ultima_coleta_protocolo": ultima.protocolo if ultima else None,
                "ultima_coleta_em": ultima.data_hora if ultima else None,
                "status_ultima_coleta": (
                    ultima.status_qualidade if ultima else StatusQualidade.SEM_DADOS
                ),
                "idade_ultima_coleta_dias": idade_dias,
                "coleta_desatualizada": desatualizada,
                "parametros_fora_do_limite": fora_limite,
                "parametro_selecionado": param_sel,
            }

        bloco_denuncias: dict[str, Any] | None = None
        if incluir_denuncias:
            por_status = denuncias_por_zona[zona.pk]
            bloco_denuncias = {
                "total_denuncias": sum(por_status.values()),
                "por_status": por_status,
            }

        uso_agua: dict[str, Any] | None = None
        if uso is not None and incluir_agua:
            semaforo = avaliar_semaforo_zona(zona, uso=uso, agora=referencia_em)
            # Data e protocolo da coleta avaliada: pode estar fora do período filtrado.
            uso_agua = {
                **semaforo["usos"][0],
                "coleta_protocolo": semaforo["coleta_protocolo"],
                "coleta_data_hora": semaforo["coleta_data_hora"],
            }

        zonas_payload.append(
            {
                "zona_id": zona.pk,
                "nome": zona.nome,
                "ordem": zona.ordem,
                "municipio_id": zona.municipio_id,
                "municipio": zona.municipio.nome,
                "uf": zona.municipio.uf,
                "tem_centroide": tem_centroide,
                "centroide": (
                    {"latitude": zona.latitude, "longitude": zona.longitude}
                    if tem_centroide
                    else None
                ),
                "coletas": bloco_coletas,
                "denuncias": bloco_denuncias,
                "uso_agua": uso_agua,
            }
        )

    return {
        "referencia_em": referencia_em,
        "modo": modo,
        "uso": uso,
        "possui_dados_demonstrativos": any(
            c.is_demonstrativo for c in ultima_coleta_por_zona.values()
        ),
        "dias_max_coleta_recente": DIAS_MAX_COLETA_RECENTE,
        "total_coletas": total_coletas_geral,
        "total_denuncias_publicas": total_denuncias_geral,
        "denuncias_sem_zona": denuncias_sem_zona,
        "zonas_sem_centroide": zonas_sem_centroide,
        "zonas": zonas_payload,
    }
