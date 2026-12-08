"""Roteamento raiz da aplicação.

`/admin/` não é roteado em produção para evitar edições diretas fora da camada de Services.
Qualquer outra rota fora de api/, admin/, static/ e media/ devolve o index.html do React.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path

from apps.core.views import spa_index

urlpatterns = [
    path("api/v1/", include("apps.usuarios.urls")),
    path("api/v1/", include("apps.territorio.urls")),
    path("api/v1/", include("apps.coletas.urls")),
    path("api/v1/", include("apps.planilhas.urls")),
    path("api/v1/", include("apps.denuncias.urls")),
    path("api/v1/", include("apps.painel.urls")),
    path("api/v1/", include("apps.bot.urls")),
]

if settings.DEBUG:
    urlpatterns += [
        path("admin/", admin.site.urls),
        *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
    ]

# Por último: rotas do React. Em desenvolvimento quem serve a SPA é o Vite (porta 5173).
urlpatterns += [re_path(r"^(?!api/|admin/|static/|media/).*$", spa_index, name="spa")]
