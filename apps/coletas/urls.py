"""Rotas de consulta pública, semáforo de uso da água e CRUD técnico de coletas."""

from django.urls import path

from apps.coletas.views import (
    ColetaDetailView,
    ColetaListCreateView,
    SemaforoColetaView,
    SemaforoZonaView,
)

urlpatterns = [
    path("coletas/", ColetaListCreateView.as_view(), name="coletas-list-create"),
    path(
        "coletas/zonas/<int:zona_id>/semaforo/",
        SemaforoZonaView.as_view(),
        name="coletas-semaforo-zona",
    ),
    path(
        "coletas/<str:protocolo>/semaforo/",
        SemaforoColetaView.as_view(),
        name="coletas-semaforo-coleta",
    ),
    path("coletas/<str:protocolo>/", ColetaDetailView.as_view(), name="coletas-detail"),
]
