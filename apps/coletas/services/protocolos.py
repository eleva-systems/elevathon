"""Geração de protocolo sequencial único para coletas (ex.: COL-0001)."""

import re

from apps.coletas.models import Coleta

PREFIXO_PROTOCOLO_COLETA = "COL-"
_REGEX_PROTOCOLO = re.compile(r"^COL-(\d+)$")


def gerar_protocolo_coleta() -> str:
    """Gera o próximo protocolo sequencial no formato `COL-0001`.

    Considera inclusive coletas excluídas logicamente (`todos_objetos`) para
    nunca reutilizar protocolos já emitidos.
    """
    maior_numero = 0
    protocolos = Coleta.todos_objetos.filter(
        protocolo__startswith=PREFIXO_PROTOCOLO_COLETA
    ).values_list("protocolo", flat=True)

    for protocolo in protocolos:
        match = _REGEX_PROTOCOLO.match(protocolo)
        if match:
            numero = int(match.group(1))
            if numero > maior_numero:
                maior_numero = numero

    return f"{PREFIXO_PROTOCOLO_COLETA}{maior_numero + 1:04d}"
