"""Confirmação atômica e sem estado para importação de planilhas (CDU-007)."""

from typing import Any

from django.db import transaction

from apps.coletas.services import cadastrar_coleta
from apps.planilhas.services.previa import analisar_planilha
from apps.usuarios.models import Operador


@transaction.atomic
def confirmar_importacao(arquivo, responsavel: Operador) -> dict[str, Any]:
    """Revalida o arquivo completo e grava as linhas válidas em uma única transação atômica.

    Erros fatais de arquivo (extensão inválida, colunas obrigatórias ausentes, tamanho/linhas
    acima do limite) propagam ValidationError sem gravar nenhum registro.
    """
    analise = analisar_planilha(arquivo, responsavel)

    protocolos_importados: list[str] = []
    for registro in analise.linhas_validas:
        coleta = cadastrar_coleta(
            zona_coleta=registro.zona_coleta,
            responsavel=responsavel,
            data_hora=registro.data_hora,
            parametros=registro.parametros,
            parametros_abaixo_lq=registro.parametros_abaixo_lq,
            latitude=registro.latitude,
            longitude=registro.longitude,
            protocolo=registro.protocolo,
            exigir_coordenadas=False,
        )
        protocolos_importados.append(coleta.protocolo)

    return {
        "importadas": len(protocolos_importados),
        "ignoradas": analise.totais["com_erro"],
        "protocolos": protocolos_importados,
        "totais": analise.totais,
        "colunas_ignoradas": analise.colunas_ignoradas,
        "erros": analise.erros,
        "avisos": analise.avisos,
    }
