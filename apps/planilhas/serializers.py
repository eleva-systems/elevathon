"""Serializers de validação de entrada para importação e exportação de planilhas."""

from rest_framework import serializers

from apps.coletas.models import StatusQualidade


class UploadPlanilhaSerializer(serializers.Serializer):
    """Valida upload de arquivo .csv ou .xlsx para prévia/confirmação."""

    arquivo = serializers.FileField()


class ExportacaoQuerySerializer(serializers.Serializer):
    """Valida parâmetros de filtro e formato da exportação de coletas."""

    formato = serializers.ChoiceField(choices=("xlsx", "csv"), required=False, default="xlsx")
    data_inicio = serializers.DateField(required=False)
    data_fim = serializers.DateField(required=False)
    zona_id = serializers.IntegerField(required=False, min_value=1)
    municipio_id = serializers.IntegerField(required=False, min_value=1)
    status_qualidade = serializers.ChoiceField(choices=StatusQualidade.choices, required=False)
