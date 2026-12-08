"""Constantes de domínio e máquina de estados das denúncias."""

TRANSICOES_STATUS_DENUNCIA: dict[str, frozenset[str]] = {
    "RECEBIDA": frozenset({"EM_ANALISE", "ARQUIVADA"}),
    "EM_ANALISE": frozenset({"ENCAMINHADA", "RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"}),
    "ENCAMINHADA": frozenset({"RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"}),
    "RESOLVIDA": frozenset(),
    "ARQUIVADA": frozenset(),
    "SEM_MELHORA": frozenset(),
}

STATUS_TERMINAIS_DENUNCIA: frozenset[str] = frozenset({"RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"})

STATUS_EXIGEM_PARECER: frozenset[str] = frozenset({"RESOLVIDA", "ARQUIVADA", "SEM_MELHORA"})

STATUS_PUBLICOS_FEED: frozenset[str] = frozenset(
    {"EM_ANALISE", "ENCAMINHADA", "RESOLVIDA", "SEM_MELHORA"}
)
