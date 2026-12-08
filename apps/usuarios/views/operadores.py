"""Views administrativas de gestão de operadores (CDU-001 e CDU-002)."""

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import PaginacaoPadrao
from apps.core.permissions import IsAdministrador
from apps.usuarios.models import Operador
from apps.usuarios.serializers import OperadorCreateSerializer, OperadorSerializer
from apps.usuarios.services import cadastrar_operador, excluir_operador


class OperadorListCreateView(APIView):
    """Lista operadores ativos ou cadastra um novo operador (CDU-001).

    Métodos: GET, POST | URL: /api/v1/operadores/ | Permissão: IsAdministrador
    GET Saída (200): lista paginada de operadores ativos.
    POST Entrada: {"email", "nome", "cpf", "senha", "perfil"?}
    POST Saída (201): dados do operador criado.
    """

    permission_classes = [IsAdministrador]

    def get(self, request) -> Response:
        queryset = Operador.objects.prefetch_related("groups").order_by("nome", "email")
        paginador = PaginacaoPadrao()
        pagina = paginador.paginate_queryset(queryset, request, view=self)
        serializer = OperadorSerializer(pagina, many=True)
        return paginador.get_paginated_response(serializer.data)

    def post(self, request) -> Response:
        serializer = OperadorCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        operador = cadastrar_operador(
            email=serializer.validated_data["email"],
            nome=serializer.validated_data["nome"],
            cpf=serializer.validated_data["cpf"],
            senha=serializer.validated_data["senha"],
            perfil=serializer.validated_data["perfil"],
            criado_por=request.user,
        )
        return Response(OperadorSerializer(operador).data, status=status.HTTP_201_CREATED)


class OperadorDeleteView(APIView):
    """Realiza a exclusão lógica e inativação de um operador (CDU-002).

    Método: DELETE | URL: /api/v1/operadores/<id>/ | Permissão: IsAdministrador
    Entrada: id na URL
    Saída (204): sem conteúdo. Erros: 400 (autoexclusão ou root), 404 (não encontrado).
    """

    permission_classes = [IsAdministrador]

    def delete(self, request, pk: int) -> Response:
        operador = get_object_or_404(Operador, pk=pk)
        excluir_operador(operador=operador, solicitado_por=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)
