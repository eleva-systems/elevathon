"""Rotas públicas e técnicas do app denúncias."""

from django.urls import path

from apps.denuncias.views import (
    ConsultaProtocoloDenunciaView,
    DenunciaAlterarStatusView,
    DenunciaAssociarColetasView,
    DenunciaCorrigirZonaView,
    DenunciaPublicaCreateView,
    DenunciaTecnicaDetailView,
    DenunciaTecnicaListView,
    EstatisticasPublicasDenunciasView,
    FeedPublicoDenunciasView,
)

urlpatterns = [
    # Endpoints públicos (AllowAny explícito)
    path("denuncias/", DenunciaPublicaCreateView.as_view(), name="denuncias-criar"),
    path("denuncias/feed/", FeedPublicoDenunciasView.as_view(), name="denuncias-feed"),
    path(
        "denuncias/protocolo/<str:protocolo>/",
        ConsultaProtocoloDenunciaView.as_view(),
        name="denuncias-protocolo",
    ),
    path(
        "denuncias/estatisticas/",
        EstatisticasPublicasDenunciasView.as_view(),
        name="denuncias-estatisticas",
    ),
    # Endpoints técnicos (IsTecnico)
    path("denuncias/tecnico/", DenunciaTecnicaListView.as_view(), name="denuncias-tecnico-list"),
    path(
        "denuncias/tecnico/<str:protocolo>/",
        DenunciaTecnicaDetailView.as_view(),
        name="denuncias-tecnico-detail",
    ),
    path(
        "denuncias/tecnico/<str:protocolo>/status/",
        DenunciaAlterarStatusView.as_view(),
        name="denuncias-tecnico-status",
    ),
    path(
        "denuncias/tecnico/<str:protocolo>/zona/",
        DenunciaCorrigirZonaView.as_view(),
        name="denuncias-tecnico-zona",
    ),
    path(
        "denuncias/tecnico/<str:protocolo>/coletas/",
        DenunciaAssociarColetasView.as_view(),
        name="denuncias-tecnico-coletas",
    ),
]
