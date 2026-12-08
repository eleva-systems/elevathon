"""Views técnicas de análise e gestão de denúncias (CDU-008)."""

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.exceptions import ErroNaoEncontrado
from apps.core.pagination import PaginacaoPadrao
from apps.core.permissions import IsTecnico
from apps.denuncias.serializers import (
    AlterarStatusSerializer,
    AssociarColetasSerializer,
    CorrigirZonaSerializer,
    DenunciaTecnicaDetailSerializer,
    DenunciaTecnicaListSerializer,
    DenunciaTecnicaQuerySerializer,
)
from apps.denuncias.services import (
    alterar_status,
    associar_coletas,
    corrigir_zona_denuncia,
    excluir_denuncia,
    listar_denuncias_tecnicas,
    obter_detalhe_tecnico_denuncia,
)


def _obter_denuncia_tecnica_ou_404(protocolo: str):
    denuncia = obter_detalhe_tecnico_denuncia(protocolo)
    if denuncia is None:
        raise ErroNaoEncontrado("Denúncia não encontrada.")
    return denuncia


class DenunciaTecnicaListView(APIView):
    """Lista a fila técnica paginada de denúncias ativas com filtros (CDU-008).

    Método: GET | URL: /api/v1/denuncias/tecnico/ | Permissão: IsTecnico
    Entrada (query): status?, categoria?, zona_id?, data_inicio?, data_fim?, protocolo?
    Saída (200): lista paginada de denúncias ativas (incluindo RECEBIDA e ARQUIVADA).
    """

    permission_classes = [IsTecnico]

    def get(self, request) -> Response:
        query = DenunciaTecnicaQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        filtros = query.validated_data

        qs = listar_denuncias_tecnicas(
            status=filtros.get("status"),
            categoria=filtros.get("categoria"),
            zona_id=filtros.get("zona_id"),
            data_inicio=filtros.get("data_inicio"),
            data_fim=filtros.get("data_fim"),
            protocolo=filtros.get("protocolo"),
        )
        paginador = PaginacaoPadrao()
        pagina = paginador.paginate_queryset(qs, request, view=self)
        return paginador.get_paginated_response(
            DenunciaTecnicaListSerializer(pagina, many=True).data
        )


class DenunciaTecnicaDetailView(APIView):
    """Consulta detalhe completo ou exclui logicamente uma denúncia (CDU-008).

    GET    | URL: /api/v1/denuncias/tecnico/<protocolo>/ | Permissão: IsTecnico
      Saída (200): detalhe completo com endereço, coordenadas exatas, antes/depois e histórico.
    DELETE | URL: /api/v1/denuncias/tecnico/<protocolo>/ | Permissão: IsTecnico
      Saída (204): sem conteúdo (soft delete).
    """

    permission_classes = [IsTecnico]

    def get(self, request, protocolo: str) -> Response:
        denuncia = _obter_denuncia_tecnica_ou_404(protocolo)
        return Response(DenunciaTecnicaDetailSerializer(denuncia).data, status=status.HTTP_200_OK)

    def delete(self, request, protocolo: str) -> Response:
        denuncia = _obter_denuncia_tecnica_ou_404(protocolo)
        excluir_denuncia(denuncia=denuncia)
        return Response(status=status.HTTP_204_NO_CONTENT)


class DenunciaAlterarStatusView(APIView):
    """Altera o status de uma denúncia registrando parecer e HistoricoStatus (CDU-008).

    Método: POST | URL: /api/v1/denuncias/tecnico/<protocolo>/status/ | Permissão: IsTecnico
    Entrada: {"status": str, "parecer"?: str, "zona_coleta_id"?: int|null}
    Saída (200): detalhe técnico atualizado da denúncia.
    """

    permission_classes = [IsTecnico]

    def post(self, request, protocolo: str) -> Response:
        denuncia = _obter_denuncia_tecnica_ou_404(protocolo)
        serializer = AlterarStatusSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data

        kwargs: dict = {
            "denuncia": denuncia,
            "novo_status": dados["status"],
            "autor": request.user,
            "parecer": dados.get("parecer", ""),
        }
        if "zona_coleta" in dados:
            kwargs["zona_coleta"] = dados["zona_coleta"]

        alterar_status(**kwargs)
        atualizada = _obter_denuncia_tecnica_ou_404(protocolo)
        return Response(DenunciaTecnicaDetailSerializer(atualizada).data, status=status.HTTP_200_OK)


class DenunciaCorrigirZonaView(APIView):
    """Corrige manualmente a zona de coleta atribuída a uma denúncia (CDU-008).

    Método: PATCH | URL: /api/v1/denuncias/tecnico/<protocolo>/zona/ | Permissão: IsTecnico
    Entrada: {"zona_coleta_id": int | null}
    Saída (200): detalhe técnico atualizado da denúncia.
    """

    permission_classes = [IsTecnico]

    def patch(self, request, protocolo: str) -> Response:
        denuncia = _obter_denuncia_tecnica_ou_404(protocolo)
        serializer = CorrigirZonaSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        corrigir_zona_denuncia(
            denuncia=denuncia,
            zona_coleta=serializer.validated_data["zona_coleta"],
        )
        atualizada = _obter_denuncia_tecnica_ou_404(protocolo)
        return Response(DenunciaTecnicaDetailSerializer(atualizada).data, status=status.HTTP_200_OK)


class DenunciaAssociarColetasView(APIView):
    """Associa coletas de referência (antes) e verificação (depois) à denúncia (CDU-008).

    Método: PATCH | URL: /api/v1/denuncias/tecnico/<protocolo>/coletas/ | Permissão: IsTecnico
    Entrada: {"coleta_referencia"?: protocolo|null, "coleta_verificacao"?: protocolo|null}
    Saída (200): detalhe técnico atualizado da denúncia.
    """

    permission_classes = [IsTecnico]

    def patch(self, request, protocolo: str) -> Response:
        denuncia = _obter_denuncia_tecnica_ou_404(protocolo)
        serializer = AssociarColetasSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = serializer.validated_data

        kwargs: dict = {"denuncia": denuncia}
        if "coleta_referencia" in dados:
            kwargs["referencia"] = dados["coleta_referencia"]
        if "coleta_verificacao" in dados:
            kwargs["verificacao"] = dados["coleta_verificacao"]

        associar_coletas(**kwargs)
        atualizada = _obter_denuncia_tecnica_ou_404(protocolo)
        return Response(DenunciaTecnicaDetailSerializer(atualizada).data, status=status.HTTP_200_OK)
