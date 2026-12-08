"""Views finas de consulta pública e CRUD técnico de coletas (CDU-003, 004, 005 e 011)."""

from datetime import datetime

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.coletas.models import Coleta
from apps.coletas.serializers import (
    ColetaDetailSerializer,
    ColetaListSerializer,
    ColetaQuerySerializer,
    ColetaWriteSerializer,
)
from apps.coletas.services import cadastrar_coleta, editar_coleta, excluir_coleta
from apps.core.pagination import PaginacaoPadrao
from apps.core.permissions import IsTecnico


def _inicio_do_dia(data):
    return timezone.make_aware(
        datetime(data.year, data.month, data.day, 0, 0, 0),
        timezone.get_default_timezone(),
    )


def _fim_do_dia(data):
    return timezone.make_aware(
        datetime(data.year, data.month, data.day, 23, 59, 59, 999999),
        timezone.get_default_timezone(),
    )


class ColetaListCreateView(APIView):
    """Lista coletas ativas com filtros/paginação ou cadastra nova coleta.

    GET  | URL: /api/v1/coletas/ | Permissão: AllowAny
      Query: zona_id, municipio_id, status_qualidade, data_inicio, data_fim,
             busca, ordenar, page, page_size
      Saída (200): lista paginada (do responsável expõe apenas `responsavel_nome`).
    POST | URL: /api/v1/coletas/ | Permissão: IsTecnico
      Entrada: zona_coleta_id, data_hora, latitude, longitude, parâmetros e
               parametros_abaixo_lq
      Saída (201): detalhe completo da coleta criada com protocolo e status calculado.
    """

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsTecnico()]

    def get(self, request) -> Response:
        query = ColetaQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        filtros = query.validated_data

        qs = Coleta.objects.select_related(
            "zona_coleta",
            "zona_coleta__municipio",
            "responsavel",
        )
        if filtros.get("zona_id") is not None:
            qs = qs.filter(zona_coleta_id=filtros["zona_id"])
        if filtros.get("municipio_id") is not None:
            qs = qs.filter(zona_coleta__municipio_id=filtros["municipio_id"])
        if filtros.get("status_qualidade"):
            qs = qs.filter(status_qualidade=filtros["status_qualidade"])
        if filtros.get("data_inicio") is not None:
            qs = qs.filter(data_hora__gte=_inicio_do_dia(filtros["data_inicio"]))
        if filtros.get("data_fim") is not None:
            qs = qs.filter(data_hora__lte=_fim_do_dia(filtros["data_fim"]))
        busca = (filtros.get("busca") or "").strip()
        if busca:
            qs = qs.filter(
                Q(protocolo__icontains=busca)
                | Q(zona_coleta__nome__icontains=busca)
                | Q(zona_coleta__municipio__nome__icontains=busca)
            )

        qs = qs.order_by(filtros["ordenar"], "-id")
        paginador = PaginacaoPadrao()
        pagina = paginador.paginate_queryset(qs, request, view=self)
        return paginador.get_paginated_response(ColetaListSerializer(pagina, many=True).data)

    def post(self, request) -> Response:
        serializer = ColetaWriteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data

        coleta = cadastrar_coleta(
            zona_coleta=dados["zona_coleta"],
            responsavel=request.user,
            data_hora=dados["data_hora"],
            latitude=dados.get("latitude"),
            longitude=dados.get("longitude"),
            parametros=serializer.extrair_parametros(),
            parametros_abaixo_lq=dados.get("parametros_abaixo_lq"),
            exigir_coordenadas=True,
        )
        return Response(ColetaDetailSerializer(coleta).data, status=status.HTTP_201_CREATED)


class ColetaDetailView(APIView):
    """Consulta detalhe público, edita ou exclui logicamente uma coleta por protocolo.

    GET           | URL: /api/v1/coletas/<protocolo>/ | Permissão: AllowAny
      Saída (200): detalhe completo com avaliação CONAMA (sem CPF/e-mail do responsável).
    PUT / PATCH   | URL: /api/v1/coletas/<protocolo>/ | Permissão: IsTecnico
      Saída (200): detalhe atualizado com status recalculado e `editada_por_nome`.
    DELETE        | URL: /api/v1/coletas/<protocolo>/ | Permissão: IsTecnico
      Saída (204): sem conteúdo (soft delete).
    """

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsTecnico()]

    def _buscar_coleta(self, protocolo: str) -> Coleta:
        qs = Coleta.objects.select_related(
            "zona_coleta",
            "zona_coleta__municipio",
            "responsavel",
            "editada_por",
        )
        return get_object_or_404(qs, protocolo=protocolo)

    def get(self, request, protocolo: str) -> Response:
        coleta = self._buscar_coleta(protocolo)
        return Response(ColetaDetailSerializer(coleta).data, status=status.HTTP_200_OK)

    def _atualizar(self, request, protocolo: str, *, partial: bool) -> Response:
        coleta = self._buscar_coleta(protocolo)
        serializer = ColetaWriteSerializer(data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data

        kwargs: dict = {
            "coleta": coleta,
            "editada_por": request.user,
            "parametros": serializer.extrair_parametros(),
        }
        if "zona_coleta" in dados:
            kwargs["zona_coleta"] = dados["zona_coleta"]
        if "data_hora" in dados:
            kwargs["data_hora"] = dados["data_hora"]
        if "latitude" in dados:
            kwargs["latitude"] = dados["latitude"]
        if "longitude" in dados:
            kwargs["longitude"] = dados["longitude"]
        if "parametros_abaixo_lq" in dados:
            kwargs["parametros_abaixo_lq"] = dados["parametros_abaixo_lq"]

        coleta_atualizada = editar_coleta(**kwargs)
        return Response(ColetaDetailSerializer(coleta_atualizada).data, status=status.HTTP_200_OK)

    def put(self, request, protocolo: str) -> Response:
        return self._atualizar(request, protocolo, partial=False)

    def patch(self, request, protocolo: str) -> Response:
        return self._atualizar(request, protocolo, partial=True)

    def delete(self, request, protocolo: str) -> Response:
        coleta = self._buscar_coleta(protocolo)
        excluir_coleta(coleta=coleta)
        return Response(status=status.HTTP_204_NO_CONTENT)
