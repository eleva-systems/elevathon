"""Views públicas de consulta de municípios e zonas de coleta."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.territorio.models import Municipio, ZonaColeta
from apps.territorio.serializers import (
    MunicipioSerializer,
    ZonaColetaSerializer,
    ZonaQuerySerializer,
)


class MunicipioListView(APIView):
    """Lista os municípios cadastrados na bacia.

    Método: GET | URL: /api/v1/territorio/municipios/ | Permissão: AllowAny
    Entrada: nenhuma
    Saída (200): lista de municípios (id, nome, uf, codigo_ibge, is_demonstrativo).
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        municipios = Municipio.objects.order_by("nome", "uf")
        return Response(MunicipioSerializer(municipios, many=True).data, status=status.HTTP_200_OK)


class ZonaColetaListView(APIView):
    """Lista as zonas de coleta com filtro opcional por município.

    Método: GET | URL: /api/v1/territorio/zonas/ | Permissão: AllowAny
    Entrada (query): municipio_id (int, opcional)
    Saída (200): lista ordenada de zonas de coleta com centroide e município.
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        query = ZonaQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)

        zonas = ZonaColeta.objects.select_related("municipio").order_by(
            "municipio__nome", "ordem", "nome"
        )
        municipio_id = query.validated_data.get("municipio_id")
        if municipio_id is not None:
            zonas = zonas.filter(municipio_id=municipio_id)

        return Response(ZonaColetaSerializer(zonas, many=True).data, status=status.HTTP_200_OK)
