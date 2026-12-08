"""Rotas públicas somente leitura do app painel."""

from django.urls import path

from apps.painel.views import DashboardView, MapaPublicoView

urlpatterns = [
    path("painel/dashboard/", DashboardView.as_view(), name="painel-dashboard"),
    path("painel/mapa/", MapaPublicoView.as_view(), name="painel-mapa"),
]
