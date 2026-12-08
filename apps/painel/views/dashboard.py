"""View pública do dashboard consolidado (CDU-011)."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.painel.serializers import DashboardQuerySerializer
from apps.painel.services import obter_dashboard


class DashboardView(APIView):
    """Retorna cards de qualidade, médias, série temporal e comparação com período anterior.

    Método: GET | URL: /api/v1/painel/dashboard/ | Permissão: AllowAny
    Entrada (query): data_inicio?, data_fim?, municipio_id?, zona_id?, parametro?
    Saída (200): qualidade_geral, comparacao_periodo_anterior, medias_parametros,
                 agrupamento_serie (dia|semana), serie_evolucao, parametro_serie, serie_parametro,
                 top_parametros_criticos e possui_dados_demonstrativos.
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        query = DashboardQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        filtros = query.validated_data

        dados = obter_dashboard(
            data_inicio=filtros.get("data_inicio"),
            data_fim=filtros.get("data_fim"),
            municipio_id=filtros.get("municipio_id"),
            zona_id=filtros.get("zona_id"),
            parametro=filtros.get("parametro"),
        )
        return Response(dados, status=status.HTTP_200_OK)
