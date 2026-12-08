"""Views públicas do semáforo 'Posso usar essa água?' por coleta e por zona."""

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.coletas.models import Coleta
from apps.coletas.services import (
    avaliar_semaforo_zona,
    avaliar_todos_usos_coleta,
    avaliar_uso_agua,
)
from apps.territorio.models import ZonaColeta


class SemaforoColetaView(APIView):
    """Retorna a avaliação do semáforo 'Posso usar essa água?' para uma coleta específica.

    Método: GET | URL: /api/v1/coletas/<protocolo>/semaforo/ | Permissão: AllowAny
    Entrada (query): uso (str, opcional: banho | hortalica_crua | pesca | dessedentacao)
    Saída (200): avaliação de todos os usos ou apenas do uso solicitado, com motivo,
                 idade da coleta e aviso indicativo.
    """

    permission_classes = [AllowAny]

    def get(self, request, protocolo: str) -> Response:
        coleta = get_object_or_404(
            Coleta.objects.select_related("zona_coleta"),
            protocolo=protocolo,
        )
        uso = request.query_params.get("uso")
        if uso:
            resultado = avaliar_uso_agua(coleta, uso)
            return Response(resultado, status=status.HTTP_200_OK)

        return Response(avaliar_todos_usos_coleta(coleta), status=status.HTTP_200_OK)


class SemaforoZonaView(APIView):
    """Retorna o semáforo 'Posso usar essa água?' para a coleta ativa mais recente de uma zona.

    Método: GET | URL: /api/v1/coletas/zonas/<zona_id>/semaforo/ | Permissão: AllowAny
    Entrada (query): uso (str, opcional: banho | hortalica_crua | pesca | dessedentacao)
    Saída (200): avaliação dos usos (ou do uso filtrado) com base na última coleta da zona;
                 retorna SEM_DADOS quando não há coleta ativa ou ela está desatualizada.
    """

    permission_classes = [AllowAny]

    def get(self, request, zona_id: int) -> Response:
        zona = get_object_or_404(ZonaColeta.objects.select_related("municipio"), pk=zona_id)
        uso = request.query_params.get("uso") or None
        resultado = avaliar_semaforo_zona(zona, uso=uso)
        return Response(resultado, status=status.HTTP_200_OK)
