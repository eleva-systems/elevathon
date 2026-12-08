"""Views de importação em dois passos sem estado (CDU-007)."""

from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsTecnico
from apps.planilhas.serializers import UploadPlanilhaSerializer
from apps.planilhas.services import confirmar_importacao, prever_importacao


class ImportacaoPreviaView(APIView):
    """Valida uma planilha (.xlsx/.csv) em dry-run sem gravar no banco (CDU-007).

    Método: POST | URL: /api/v1/planilhas/importar/previa/ | Permissão: IsTecnico
    Entrada (multipart/form-data): arquivo (.csv ou .xlsx)
    Saída (200): totais, colunas_ignoradas, erros e avisos por linha.
    """

    permission_classes = [IsTecnico]
    parser_classes = [MultiPartParser]

    def post(self, request) -> Response:
        serializer = UploadPlanilhaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        relatorio = prever_importacao(serializer.validated_data["arquivo"], request.user)
        return Response(relatorio, status=status.HTTP_200_OK)


class ImportacaoConfirmarView(APIView):
    """Revalida e importa as linhas válidas da planilha em transação atômica (CDU-007).

    Método: POST | URL: /api/v1/planilhas/importar/confirmar/ | Permissão: IsTecnico
    Entrada (multipart/form-data): arquivo (.csv ou .xlsx)
    Saída (201): importadas, ignoradas, protocolos, totais, erros e avisos.
    """

    permission_classes = [IsTecnico]
    parser_classes = [MultiPartParser]

    def post(self, request) -> Response:
        serializer = UploadPlanilhaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        resultado = confirmar_importacao(serializer.validated_data["arquivo"], request.user)
        return Response(resultado, status=status.HTTP_201_CREATED)
