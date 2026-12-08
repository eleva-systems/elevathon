"""Rotas públicas do app território."""

from django.urls import path

from apps.territorio.views import MunicipioListView, ZonaColetaListView

urlpatterns = [
    path("territorio/municipios/", MunicipioListView.as_view(), name="territorio-municipios"),
    path("territorio/zonas/", ZonaColetaListView.as_view(), name="territorio-zonas"),
]
