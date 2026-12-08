"""Serializers de validação de query params do painel público (dashboard e mapa)."""

from rest_framework import serializers

from apps.coletas.models import PARAMETRO_CHOICES, PARAMETROS_NUMERICOS, StatusQualidade
from apps.denuncias.models import CategoriaDenuncia, StatusDenuncia
from apps.painel.services import MODOS_MAPA_PERMITIDOS


class DashboardQuerySerializer(serializers.Serializer):
    """Valida filtros opcionais do dashboard público (CDU-011)."""

    data_inicio = serializers.DateField(required=False)
    data_fim = serializers.DateField(required=False)
    municipio_id = serializers.IntegerField(required=False, min_value=1)
    zona_id = serializers.IntegerField(required=False, min_value=1)
    parametro = serializers.ChoiceField(
        choices=sorted(PARAMETROS_NUMERICOS),
        required=False,
    )


class MapaQuerySerializer(serializers.Serializer):
    """Valida filtros opcionais do mapa público por zona (CDU-010)."""

    municipio_id = serializers.IntegerField(required=False, min_value=1)
    modo = serializers.ChoiceField(
        choices=sorted(MODOS_MAPA_PERMITIDOS),
        required=False,
        default="combinado",
    )
    data_inicio = serializers.DateField(required=False)
    data_fim = serializers.DateField(required=False)
    categoria_denuncia = serializers.ChoiceField(
        choices=CategoriaDenuncia.choices,
        required=False,
    )
    status_denuncia = serializers.ChoiceField(
        choices=StatusDenuncia.choices,
        required=False,
    )
    status_qualidade = serializers.ChoiceField(
        choices=StatusQualidade.choices,
        required=False,
    )
    parametro = serializers.ChoiceField(choices=PARAMETRO_CHOICES, required=False)
    uso = serializers.CharField(required=False, max_length=40)
