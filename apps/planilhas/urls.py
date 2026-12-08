"""Rotas técnicas de importação, modelo e exportação de planilhas."""

from django.urls import path

from apps.planilhas.views import (
    ExportarPlanilhaView,
    ImportacaoConfirmarView,
    ImportacaoPreviaView,
    ModeloPlanilhaView,
)

urlpatterns = [
    path(
        "planilhas/importar/previa/",
        ImportacaoPreviaView.as_view(),
        name="planilhas-importar-previa",
    ),
    path(
        "planilhas/importar/confirmar/",
        ImportacaoConfirmarView.as_view(),
        name="planilhas-importar-confirmar",
    ),
    path("planilhas/modelo/", ModeloPlanilhaView.as_view(), name="planilhas-modelo"),
    path("planilhas/exportar/", ExportarPlanilhaView.as_view(), name="planilhas-exportar"),
]
