"""Serializers públicos e técnicos para coletas laboratoriais."""

from rest_framework import serializers

from apps.coletas.models import PARAMETROS_COLETA, Coleta, StatusQualidade
from apps.coletas.services import avaliar_qualidade_coleta
from apps.territorio.models import ZonaColeta

ORDENACOES_COLETA_PERMITIDAS = (
    "data_hora",
    "-data_hora",
    "protocolo",
    "-protocolo",
    "status_qualidade",
    "-status_qualidade",
)


class ColetaListSerializer(serializers.ModelSerializer):
    """Resumo público de coleta para listagem e tabela do dashboard (CDU-011).

    Do responsável expõe no máximo o nome — nunca CPF nem e-mail.
    """

    zona_coleta_nome = serializers.CharField(source="zona_coleta.nome", read_only=True)
    municipio_id = serializers.IntegerField(source="zona_coleta.municipio_id", read_only=True)
    municipio_nome = serializers.CharField(source="zona_coleta.municipio.nome", read_only=True)
    uf = serializers.CharField(source="zona_coleta.municipio.uf", read_only=True)
    responsavel_nome = serializers.CharField(source="responsavel.nome", read_only=True)

    class Meta:
        model = Coleta
        fields = [
            "protocolo",
            "zona_coleta_id",
            "zona_coleta_nome",
            "municipio_id",
            "municipio_nome",
            "uf",
            "data_hora",
            "latitude",
            "longitude",
            "status_qualidade",
            "responsavel_nome",
            "ph",
            "od",
            "turbidez",
            "fosforo_total",
            "coliformes_termotolerantes",
            "is_demonstrativo",
            "criado_em",
            "atualizado_em",
        ]
        read_only_fields = fields


class ColetaDetailSerializer(ColetaListSerializer):
    """Detalhe completo da coleta com todos os parâmetros e avaliação CONAMA (CDU-011).

    Do responsável/editor expõe apenas o nome — nunca CPF nem e-mail.
    """

    editada_por_nome = serializers.SerializerMethodField()
    avaliacao_qualidade = serializers.SerializerMethodField()

    class Meta(ColetaListSerializer.Meta):
        fields = [
            "protocolo",
            "zona_coleta_id",
            "zona_coleta_nome",
            "municipio_id",
            "municipio_nome",
            "uf",
            "data_hora",
            "latitude",
            "longitude",
            "status_qualidade",
            "responsavel_nome",
            "editada_por_nome",
            *PARAMETROS_COLETA,
            "parametros_abaixo_lq",
            "avaliacao_qualidade",
            "is_demonstrativo",
            "criado_em",
            "atualizado_em",
        ]
        read_only_fields = fields

    def get_editada_por_nome(self, obj: Coleta) -> str | None:
        return obj.editada_por.nome if obj.editada_por else None

    def get_avaliacao_qualidade(self, obj: Coleta) -> dict:
        return avaliar_qualidade_coleta(obj)


class ColetaWriteSerializer(serializers.Serializer):
    """Valida entrada HTTP para cadastro (CDU-003) e edição (CDU-005) de coleta."""

    zona_coleta_id = serializers.PrimaryKeyRelatedField(
        queryset=ZonaColeta.objects.all(),
        source="zona_coleta",
    )
    data_hora = serializers.DateTimeField()
    latitude = serializers.FloatField(required=False, allow_null=True)
    longitude = serializers.FloatField(required=False, allow_null=True)
    parametros_abaixo_lq = serializers.DictField(
        child=serializers.CharField(),
        required=False,
    )

    temperatura_amostra = serializers.FloatField(required=False, allow_null=True)
    ph = serializers.FloatField(required=False, allow_null=True)
    od = serializers.FloatField(required=False, allow_null=True)
    dbo = serializers.FloatField(required=False, allow_null=True)
    salinidade = serializers.FloatField(required=False, allow_null=True)
    turbidez = serializers.FloatField(required=False, allow_null=True)
    solidos_totais = serializers.FloatField(required=False, allow_null=True)
    clorofila = serializers.FloatField(required=False, allow_null=True)
    cot = serializers.FloatField(required=False, allow_null=True)
    teor_oleos_graxas = serializers.BooleanField(required=False, allow_null=True)
    nitrogenio_total = serializers.FloatField(required=False, allow_null=True)
    fosforo_total = serializers.FloatField(required=False, allow_null=True)
    nitrogenio_amoniacal = serializers.FloatField(required=False, allow_null=True)
    coliformes_termotolerantes = serializers.IntegerField(required=False, allow_null=True)
    cianobacterias = serializers.IntegerField(required=False, allow_null=True)
    cobre_dissolvido = serializers.FloatField(required=False, allow_null=True)
    chumbo_total = serializers.FloatField(required=False, allow_null=True)
    zinco_total = serializers.FloatField(required=False, allow_null=True)
    niquel_total = serializers.FloatField(required=False, allow_null=True)
    mercurio_total = serializers.FloatField(required=False, allow_null=True)
    cadmio_total = serializers.FloatField(required=False, allow_null=True)
    cromo_total = serializers.FloatField(required=False, allow_null=True)

    def extrair_parametros(self) -> dict:
        return {
            campo: self.validated_data[campo]
            for campo in PARAMETROS_COLETA
            if campo in self.validated_data
        }


class ColetaQuerySerializer(serializers.Serializer):
    """Valida filtros e ordenação da listagem pública de coletas."""

    zona_id = serializers.IntegerField(required=False, min_value=1)
    municipio_id = serializers.IntegerField(required=False, min_value=1)
    status_qualidade = serializers.ChoiceField(choices=StatusQualidade.choices, required=False)
    data_inicio = serializers.DateField(required=False)
    data_fim = serializers.DateField(required=False)
    busca = serializers.CharField(required=False, allow_blank=True, max_length=100)
    ordenar = serializers.ChoiceField(
        choices=ORDENACOES_COLETA_PERMITIDAS,
        required=False,
        default="-data_hora",
    )
