"""View pública do mapa agregado por zona (CDU-010)."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.painel.serializers import MapaQuerySerializer
from apps.painel.services import obter_dados_mapa


class MapaPublicoView(APIView):
    """Retorna zonas com centroide, última coleta e contagem pública de denúncias (CDU-010).

    Método: GET | URL: /api/v1/painel/mapa/ | Permissão: AllowAny
    Entrada (query): municipio_id?, modo (agua|denuncias|combinado), data_inicio?, data_fim?,
                     categoria_denuncia?, status_denuncia?, status_qualidade?, parametro?, uso?
    Saída (200): dados agregados por zona usando apenas centroides (nunca coordenadas de denúncia).
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        query = MapaQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        filtros = query.validated_data

        dados = obter_dados_mapa(
            municipio_id=filtros.get("municipio_id"),
            modo=filtros["modo"],
            data_inicio=filtros.get("data_inicio"),
            data_fim=filtros.get("data_fim"),
            categoria_denuncia=filtros.get("categoria_denuncia"),
            status_denuncia=filtros.get("status_denuncia"),
            status_qualidade=filtros.get("status_qualidade"),
            parametro=filtros.get("parametro"),
            uso=filtros.get("uso"),
        )
        return Response(dados, status=status.HTTP_200_OK)
