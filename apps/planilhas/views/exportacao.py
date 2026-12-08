"""Views de download do modelo .xlsx e exportação filtrada .xlsx/.csv (CDU-007)."""

from django.http import HttpResponse
from rest_framework.views import APIView

from apps.core.permissions import IsTecnico
from apps.planilhas.serializers import ExportacaoQuerySerializer
from apps.planilhas.services import (
    exportar_coletas_csv,
    exportar_coletas_xlsx,
    gerar_modelo_xlsx,
)

_MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
_MIME_CSV = "text/csv; charset=utf-8"


class ModeloPlanilhaView(APIView):
    """Gera e disponibiliza para download a planilha modelo .xlsx padrão (CDU-007).

    Método: GET | URL: /api/v1/planilhas/modelo/ | Permissão: IsTecnico
    Entrada: nenhuma
    Saída (200): arquivo binário .xlsx com abas Coletas, Instruções e Zonas.
    """

    permission_classes = [IsTecnico]

    def get(self, request) -> HttpResponse:
        conteudo = gerar_modelo_xlsx()
        response = HttpResponse(conteudo, content_type=_MIME_XLSX)
        response["Content-Disposition"] = 'attachment; filename="modelo_coletas.xlsx"'
        return response


class ExportarPlanilhaView(APIView):
    """Exporta coletas ativas filtradas em .xlsx ou .csv (CDU-007).

    Método: GET | URL: /api/v1/planilhas/exportar/ | Permissão: IsTecnico
    Entrada (query): formato (xlsx|csv), data_inicio, data_fim, zona_id,
                     municipio_id, status_qualidade
    Saída (200): download do arquivo .xlsx ou .csv (UTF-8 com BOM, separador ';').
    """

    permission_classes = [IsTecnico]

    def get(self, request) -> HttpResponse:
        query = ExportacaoQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        filtros = query.validated_data

        formato = filtros["formato"]
        params = {
            "data_inicio": filtros.get("data_inicio"),
            "data_fim": filtros.get("data_fim"),
            "zona_id": filtros.get("zona_id"),
            "municipio_id": filtros.get("municipio_id"),
            "status_qualidade": filtros.get("status_qualidade"),
        }

        if formato == "csv":
            conteudo = exportar_coletas_csv(**params)
            response = HttpResponse(conteudo, content_type=_MIME_CSV)
            response["Content-Disposition"] = 'attachment; filename="coletas.csv"'
            return response

        conteudo = exportar_coletas_xlsx(**params)
        response = HttpResponse(conteudo, content_type=_MIME_XLSX)
        response["Content-Disposition"] = 'attachment; filename="coletas.xlsx"'
        return response
