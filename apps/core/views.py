"""Entrega do React (SPA) pelo Django em produção."""

from django.conf import settings
from django.http import FileResponse, Http404, HttpRequest


def spa_index(request: HttpRequest) -> FileResponse:
    """Devolve o index.html do build para qualquer rota do React (ex.: /mapa, /login).

    Os arquivos do build (/assets, favicons, geojson) são servidos antes, pelo WhiteNoise.
    Sem cache: um deploy novo troca os nomes com hash referenciados pelo index.
    """
    index = settings.FRONTEND_DIST / "index.html"
    if not index.is_file():
        raise Http404("Build do frontend não encontrado.")
    resposta = FileResponse(index.open("rb"), content_type="text/html; charset=utf-8")
    resposta["Cache-Control"] = "no-cache"
    return resposta
