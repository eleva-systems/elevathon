"""Rotas de consulta pública e CRUD técnico de coletas."""

from django.urls import path

from apps.coletas.views import ColetaDetailView, ColetaListCreateView

urlpatterns = [
    path("coletas/", ColetaListCreateView.as_view(), name="coletas-list-create"),
    path("coletas/<str:protocolo>/", ColetaDetailView.as_view(), name="coletas-detail"),
]
