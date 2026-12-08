"""Limite simples de denúncias por conversa, mantido só em memória (nada é persistido)."""

from collections import defaultdict, deque
from datetime import datetime, timedelta

from apps.core.constants import MAX_DENUNCIAS_BOT_POR_HORA

JANELA_LIMITE = timedelta(hours=1)


class LimitadorPorChat:
    def __init__(self, maximo: int = MAX_DENUNCIAS_BOT_POR_HORA) -> None:
        self.maximo = maximo
        self._envios: dict[int, deque[datetime]] = defaultdict(deque)

    def permitir(self, chave: int, agora: datetime) -> bool:
        """Registra a tentativa e diz se ela cabe no limite da última hora."""
        envios = self._envios[chave]
        while envios and agora - envios[0] >= JANELA_LIMITE:
            envios.popleft()
        if len(envios) >= self.maximo:
            return False
        envios.append(agora)
        return True
