"""Roteamento raiz da aplicação.

`/admin/` não é roteado em produção para evitar edições diretas fora da camada de Services.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("apps.usuarios.urls")),
    path("api/v1/", include("apps.territorio.urls")),
    path("api/v1/", include("apps.coletas.urls")),
    path("api/v1/", include("apps.planilhas.urls")),
    path("api/v1/", include("apps.denuncias.urls")),
    path("api/v1/", include("apps.painel.urls")),
]

if settings.DEBUG:
    urlpatterns += [
        path("admin/", admin.site.urls),
        *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
    ]
