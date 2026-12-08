"""Serializers de validação e representação técnica de denúncias.

Os endpoints públicos usam diretamente os dicts com whitelist devolvidos pelos services.
"""

from rest_framework import serializers

from apps.coletas.models import Coleta
from apps.denuncias.models import (
    CategoriaDenuncia,
    Denuncia,
    HistoricoStatus,
    StatusDenuncia,
)
from apps.territorio.models import ZonaColeta


class DenunciaCreateSerializer(serializers.Serializer):
    """Valida entrada HTTP para registro anônimo de denúncia via site (CDU-013)."""

    categoria = serializers.ChoiceField(choices=CategoriaDenuncia.choices)
    descricao = serializers.CharField()
    local_descritivo = serializers.CharField()
    endereco = serializers.CharField(required=False, allow_blank=True, default="")
    referencia = serializers.CharField(required=False, allow_blank=True, default="")
    latitude = serializers.FloatField(required=False, allow_null=True)
    longitude = serializers.FloatField(required=False, allow_null=True)
    data_ocorrencia = serializers.DateTimeField(required=False, allow_null=True)
    foto = serializers.FileField(required=False, allow_null=True)


class FeedPublicoQuerySerializer(serializers.Serializer):
    """Valida filtros opcionais do feed público de denúncias (CDU-009)."""

    categoria = serializers.ChoiceField(choices=CategoriaDenuncia.choices, required=False)
    status = serializers.ChoiceField(choices=StatusDenuncia.choices, required=False)


class DenunciaTecnicaQuerySerializer(serializers.Serializer):
    """Valida filtros da fila técnica de denúncias (CDU-008)."""

    status = serializers.ChoiceField(choices=StatusDenuncia.choices, required=False)
    categoria = serializers.ChoiceField(choices=CategoriaDenuncia.choices, required=False)
    zona_id = serializers.IntegerField(required=False, min_value=1)
    data_inicio = serializers.DateField(required=False)
    data_fim = serializers.DateField(required=False)
    protocolo = serializers.CharField(required=False, allow_blank=True, max_length=25)


class AlterarStatusSerializer(serializers.Serializer):
    """Valida transição de status e parecer técnico (CDU-008)."""

    status = serializers.ChoiceField(choices=StatusDenuncia.choices)
    parecer = serializers.CharField(required=False, allow_blank=True, default="")
    zona_coleta_id = serializers.PrimaryKeyRelatedField(
        queryset=ZonaColeta.objects.all(),
        source="zona_coleta",
        required=False,
        allow_null=True,
    )


class CorrigirZonaSerializer(serializers.Serializer):
    """Valida correção manual da zona de coleta de uma denúncia (CDU-008)."""

    zona_coleta_id = serializers.PrimaryKeyRelatedField(
        queryset=ZonaColeta.objects.all(),
        source="zona_coleta",
        allow_null=True,
    )


class AssociarColetasSerializer(serializers.Serializer):
    """Valida associação de coletas de referência (antes) e verificação (depois)."""

    coleta_referencia = serializers.SlugRelatedField(
        slug_field="protocolo",
        queryset=Coleta.todos_objetos.all(),
        required=False,
        allow_null=True,
    )
    coleta_verificacao = serializers.SlugRelatedField(
        slug_field="protocolo",
        queryset=Coleta.todos_objetos.all(),
        required=False,
        allow_null=True,
    )


class HistoricoStatusSerializer(serializers.ModelSerializer):
    """Representação técnica de uma entrada no histórico de status."""

    autor_nome = serializers.SerializerMethodField()

    class Meta:
        model = HistoricoStatus
        fields = [
            "id",
            "status_anterior",
            "status_novo",
            "parecer",
            "autor_nome",
            "criado_em",
        ]
        read_only_fields = fields

    def get_autor_nome(self, obj: HistoricoStatus) -> str | None:
        return obj.autor.nome if obj.autor else None


class DenunciaTecnicaListSerializer(serializers.ModelSerializer):
    """Resumo técnico de denúncia na fila administrativa (CDU-008)."""

    zona_coleta_nome = serializers.SerializerMethodField()
    foto = serializers.SerializerMethodField()

    class Meta:
        model = Denuncia
        fields = [
            "protocolo",
            "categoria",
            "status",
            "canal",
            "local_descritivo",
            "zona_coleta_id",
            "zona_coleta_nome",
            "foto",
            "data_ocorrencia",
            "criado_em",
            "atualizado_em",
            "is_demonstrativo",
        ]
        read_only_fields = fields

    def get_zona_coleta_nome(self, obj: Denuncia) -> str | None:
        return obj.zona_coleta.nome if obj.zona_coleta else None

    def get_foto(self, obj: Denuncia) -> str | None:
        return obj.foto.url if obj.foto else None


class DenunciaTecnicaDetailSerializer(DenunciaTecnicaListSerializer):
    """Detalhe completo de denúncia para análise técnica (inclui endereço, coords e histórico)."""

    coleta_referencia_protocolo = serializers.SerializerMethodField()
    coleta_verificacao_protocolo = serializers.SerializerMethodField()
    historico_status = HistoricoStatusSerializer(many=True, read_only=True)

    class Meta(DenunciaTecnicaListSerializer.Meta):
        fields = [
            *DenunciaTecnicaListSerializer.Meta.fields,
            "descricao",
            "endereco",
            "referencia",
            "latitude",
            "longitude",
            "coleta_referencia_protocolo",
            "coleta_verificacao_protocolo",
            "historico_status",
        ]
        read_only_fields = fields

    def get_coleta_referencia_protocolo(self, obj: Denuncia) -> str | None:
        ref = obj.coleta_referencia
        if ref is None or ref.is_excluido:
            return None
        return ref.protocolo

    def get_coleta_verificacao_protocolo(self, obj: Denuncia) -> str | None:
        ver = obj.coleta_verificacao
        if ver is None or ver.is_excluido:
            return None
        return ver.protocolo
