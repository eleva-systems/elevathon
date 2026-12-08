"""Semáforo 'Posso usar essa água?' baseado na CONAMA 357/2005 (Classes 1, 2 e 3).

Este módulo não importa `denuncias` nem `painel`.
"""

from datetime import datetime
from typing import Any

from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.coletas.models import Coleta, RegraUsoAgua, StatusQualidade
from apps.coletas.services.qualidade import STATUS_NAO_CONCLUSIVO, avaliar_qualidade_coleta
from apps.core.constants import DIAS_MAX_COLETA_RECENTE
from apps.territorio.models import ZonaColeta

SEMAFORO_VERDE = "VERDE"
SEMAFORO_AMARELO = "AMARELO"
SEMAFORO_VERMELHO = "VERMELHO"
SEMAFORO_SEM_DADOS = "SEM_DADOS"

AVISO_INDICATIVO_SEMAFORO = (
    "Avaliação indicativa baseada na CONAMA 357/2005. "
    "Não substitui laudo oficial de potabilidade ou balneabilidade."
)


def _normalizar_agora(agora: datetime | None) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if agora is None:
        return timezone.now()
    return timezone.make_aware(agora, tz_projeto) if timezone.is_naive(agora) else agora


def _resolver_regra_uso(uso: str | RegraUsoAgua) -> RegraUsoAgua:
    if isinstance(uso, RegraUsoAgua):
        return uso
    codigo = (uso or "").strip().lower()
    regra = RegraUsoAgua.objects.filter(codigo=codigo).first()
    if regra is None:
        disponiveis = sorted(RegraUsoAgua.objects.values_list("codigo", flat=True))
        opcoes = ", ".join(disponiveis) if disponiveis else "nenhum uso cadastrado"
        raise ValidationError({"uso": [f"Uso '{uso}' inválido. Opções: {opcoes}."]})
    return regra


def avaliar_uso_agua(
    coleta: Coleta,
    uso: str | RegraUsoAgua,
    *,
    agora: datetime | None = None,
) -> dict[str, Any]:
    """Avalia a adequação de uma coleta para um uso pretendido da água (CONAMA 357/2005).

    Regras de segurança:
    - Reaproveita `avaliar_qualidade_coleta` na `classe_minima` definida pela `RegraUsoAgua`.
    - Coleta com idade > `DIAS_MAX_COLETA_RECENTE` (90 dias) retorna `SEM_DADOS`, nunca `VERDE`.
    - Parâmetro obrigatório ausente (`None`) ou `NAO_CONCLUSIVO` retorna `SEM_DADOS`, nunca `VERDE`.
    - Salinidade > 0,5‰ (fora do escopo de água doce v1) retorna `SEM_DADOS`.
    - Caso contrário, o pior resultado avaliado define `VERMELHO`, `AMARELO` ou `VERDE`.
    """
    regra = _resolver_regra_uso(uso)
    referencia_em = _normalizar_agora(agora)
    idade_dias = max((referencia_em - coleta.data_hora).days, 0)
    coleta_desatualizada = idade_dias > DIAS_MAX_COLETA_RECENTE

    avaliacao = avaliar_qualidade_coleta(coleta, classe_conama=regra.classe_minima)
    detalhes = avaliacao["detalhes"]

    faltantes: list[str] = []
    for param in regra.parametros_obrigatorios or []:
        detalhe_param = detalhes.get(param)
        if detalhe_param is None or detalhe_param["status"] == STATUS_NAO_CONCLUSIVO:
            faltantes.append(param)

    if avaliacao["salinidade_fora_escopo"]:
        status_semaforo = SEMAFORO_SEM_DADOS
        motivo = avaliacao["motivo"]
    elif coleta_desatualizada:
        status_semaforo = SEMAFORO_SEM_DADOS
        motivo = (
            f"Sem dado suficiente: coleta antiga ({idade_dias} dias; "
            f"limite de {DIAS_MAX_COLETA_RECENTE} dias)."
        )
    elif faltantes:
        status_semaforo = SEMAFORO_SEM_DADOS
        motivo = (
            "Sem dado suficiente: parâmetro(s) obrigatório(s) ausente(s) ou não conclusivo(s) "
            f"({', '.join(faltantes)})."
        )
    elif avaliacao["status"] == StatusQualidade.CRITICO:
        status_semaforo = SEMAFORO_VERMELHO
        fora = ", ".join(avaliacao["parametros_fora_do_limite"])
        motivo = f"Não recomendado para {regra.nome.lower()}: fora do limite em {fora}."
    elif avaliacao["status"] == StatusQualidade.ATENCAO:
        status_semaforo = SEMAFORO_AMARELO
        atencao = ", ".join(avaliacao["parametros_em_atencao"])
        motivo = f"Atenção para {regra.nome.lower()}: próximo do limite em {atencao}."
    elif avaliacao["status"] == StatusQualidade.BOM:
        status_semaforo = SEMAFORO_VERDE
        motivo = f"Dentro dos limites da Classe {regra.classe_minima} para {regra.nome.lower()}."
    else:
        status_semaforo = SEMAFORO_SEM_DADOS
        motivo = avaliacao["motivo"]

    return {
        "uso": regra.codigo,
        "uso_nome": regra.nome,
        "classe_minima": regra.classe_minima,
        "status": status_semaforo,
        "motivo": motivo,
        "idade_coleta_dias": idade_dias,
        "coleta_desatualizada": coleta_desatualizada,
        "parametros_obrigatorios_faltantes": faltantes,
        "parametros_fora_do_limite": avaliacao["parametros_fora_do_limite"],
        "parametros_em_atencao": avaliacao["parametros_em_atencao"],
        "aviso": AVISO_INDICATIVO_SEMAFORO,
    }


def avaliar_todos_usos_coleta(
    coleta: Coleta,
    *,
    agora: datetime | None = None,
) -> dict[str, Any]:
    """Avalia todos os usos cadastrados em `RegraUsoAgua` para uma coleta."""
    referencia_em = _normalizar_agora(agora)
    idade_dias = max((referencia_em - coleta.data_hora).days, 0)
    coleta_desatualizada = idade_dias > DIAS_MAX_COLETA_RECENTE

    regras = list(RegraUsoAgua.objects.order_by("classe_minima", "codigo"))
    usos = [avaliar_uso_agua(coleta, regra, agora=referencia_em) for regra in regras]

    return {
        "coleta_protocolo": coleta.protocolo,
        "coleta_data_hora": coleta.data_hora,
        "zona_id": coleta.zona_coleta_id,
        "zona": coleta.zona_coleta.nome,
        "idade_coleta_dias": idade_dias,
        "coleta_desatualizada": coleta_desatualizada,
        "dias_max_coleta_recente": DIAS_MAX_COLETA_RECENTE,
        "aviso": AVISO_INDICATIVO_SEMAFORO,
        "usos": usos,
    }


def avaliar_semaforo_zona(
    zona: ZonaColeta,
    *,
    uso: str | None = None,
    agora: datetime | None = None,
) -> dict[str, Any]:
    """Avalia o semáforo de uso da água para uma zona usando sua coleta ativa mais recente."""
    referencia_em = _normalizar_agora(agora)
    ultima = (
        Coleta.objects.select_related("zona_coleta")
        .filter(zona_coleta=zona)
        .order_by("-data_hora", "-id")
        .first()
    )

    if ultima is None:
        if uso is not None:
            regras = [_resolver_regra_uso(uso)]
        else:
            regras = list(RegraUsoAgua.objects.order_by("classe_minima", "codigo"))

        usos_vazios = [
            {
                "uso": regra.codigo,
                "uso_nome": regra.nome,
                "classe_minima": regra.classe_minima,
                "status": SEMAFORO_SEM_DADOS,
                "motivo": "Sem dado suficiente: nenhuma coleta ativa registrada para esta zona.",
                "idade_coleta_dias": None,
                "coleta_desatualizada": None,
                "parametros_obrigatorios_faltantes": list(regra.parametros_obrigatorios or []),
                "parametros_fora_do_limite": [],
                "parametros_em_atencao": [],
                "aviso": AVISO_INDICATIVO_SEMAFORO,
            }
            for regra in regras
        ]
        return {
            "coleta_protocolo": None,
            "coleta_data_hora": None,
            "zona_id": zona.pk,
            "zona": zona.nome,
            "idade_coleta_dias": None,
            "coleta_desatualizada": None,
            "dias_max_coleta_recente": DIAS_MAX_COLETA_RECENTE,
            "aviso": AVISO_INDICATIVO_SEMAFORO,
            "usos": usos_vazios,
        }

    if uso is not None:
        avaliacao_uso = avaliar_uso_agua(ultima, uso, agora=referencia_em)
        return {
            "coleta_protocolo": ultima.protocolo,
            "coleta_data_hora": ultima.data_hora,
            "zona_id": zona.pk,
            "zona": zona.nome,
            "idade_coleta_dias": avaliacao_uso["idade_coleta_dias"],
            "coleta_desatualizada": avaliacao_uso["coleta_desatualizada"],
            "dias_max_coleta_recente": DIAS_MAX_COLETA_RECENTE,
            "aviso": AVISO_INDICATIVO_SEMAFORO,
            "usos": [avaliacao_uso],
        }

    return avaliar_todos_usos_coleta(ultima, agora=referencia_em)
