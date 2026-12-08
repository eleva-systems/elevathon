"""Views públicas de denúncias (CDU-009, CDU-012 e CDU-013)."""

from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.core.exceptions import ErroNaoEncontrado
from apps.core.pagination import PaginacaoPadrao
from apps.denuncias.models import CanalDenuncia
from apps.denuncias.serializers import DenunciaCreateSerializer, FeedPublicoQuerySerializer
from apps.denuncias.services import (
    consultar_denuncia_por_protocolo,
    listar_feed_publico,
    obter_estatisticas_publicas,
    registrar_denuncia,
)


class DenunciaPublicaCreateView(APIView):
    """Registra uma denúncia ambiental anônima via site (CDU-013).

    Método: POST | URL: /api/v1/denuncias/ | Permissão: AllowAny | Throttle: denuncia_publica
    Entrada (multipart/form-data ou JSON): categoria, descricao, local_descritivo,
        endereco?, referencia?, latitude?, longitude?, data_ocorrencia?, foto?
    Saída (201): {"protocolo", "status", "criado_em"}.
    """

    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "denuncia_publica"

    def post(self, request) -> Response:
        serializer = DenunciaCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        dados = dict(serializer.validated_data)
        foto = dados.pop("foto", None)

        denuncia = registrar_denuncia(dados, foto=foto, canal=CanalDenuncia.SITE)
        return Response(
            {
                "protocolo": denuncia.protocolo,
                "status": denuncia.status,
                "criado_em": denuncia.criado_em,
            },
            status=status.HTTP_201_CREATED,
        )


class FeedPublicoDenunciasView(APIView):
    """Lista o feed público paginado de denúncias já triadas (CDU-009).

    Método: GET | URL: /api/v1/denuncias/feed/ | Permissão: AllowAny
    Entrada (query): categoria?, status?, page?, page_size?
    Saída (200): lista paginada de dicts com whitelist pública (sem RECEBIDA/ARQUIVADA,
                 sem endereço, referência, coordenadas exatas nem parecer).
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        query = FeedPublicoQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)

        itens = listar_feed_publico(
            categoria=query.validated_data.get("categoria"),
            status=query.validated_data.get("status"),
        )
        paginador = PaginacaoPadrao()
        pagina = paginador.paginate_queryset(itens, request, view=self)
        return paginador.get_paginated_response(pagina)


class ConsultaProtocoloDenunciaView(APIView):
    """Consulta pública do andamento de uma denúncia pelo protocolo.

    Método: GET | URL: /api/v1/denuncias/protocolo/<protocolo>/ | Permissão: AllowAny
    Saída (200): dict com whitelist estrita (campos mínimos antes da triagem).
    Erros: 404 para protocolo inexistente ou excluído (indistinguíveis).
    """

    permission_classes = [AllowAny]

    def get(self, request, protocolo: str) -> Response:
        resultado = consultar_denuncia_por_protocolo(protocolo)
        if resultado is None:
            raise ErroNaoEncontrado("Denúncia não encontrada.")
        return Response(resultado, status=status.HTTP_200_OK)


class EstatisticasPublicasDenunciasView(APIView):
    """Retorna estatísticas públicas agregadas e comparativos antes/depois.

    Método: GET | URL: /api/v1/denuncias/estatisticas/ | Permissão: AllowAny
    Saída (200): totais_por_status (apenas STATUS_PUBLICOS_FEED), total_publico,
                 tempo_medio_primeiro_retorno_horas e casos_resolvidos_antes_depois.
    """

    permission_classes = [AllowAny]

    def get(self, request) -> Response:
        return Response(obter_estatisticas_publicas(), status=status.HTTP_200_OK)
