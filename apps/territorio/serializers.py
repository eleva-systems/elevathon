"""Serializers públicos de municípios e zonas de coleta."""

from rest_framework import serializers

from apps.territorio.models import Municipio, ZonaColeta


class MunicipioSerializer(serializers.ModelSerializer):
    """Representação pública de município monitorado."""

    class Meta:
        model = Municipio
        fields = ["id", "nome", "uf", "codigo_ibge", "is_demonstrativo"]
        read_only_fields = fields


class ZonaColetaSerializer(serializers.ModelSerializer):
    """Representação pública de zona de coleta com dados do município e centroide."""

    municipio_nome = serializers.CharField(source="municipio.nome", read_only=True)
    uf = serializers.CharField(source="municipio.uf", read_only=True)

    class Meta:
        model = ZonaColeta
        fields = [
            "id",
            "nome",
            "ordem",
            "descricao",
            "municipio_id",
            "municipio_nome",
            "uf",
            "latitude",
            "longitude",
            "is_demonstrativo",
        ]
        read_only_fields = fields


class ZonaQuerySerializer(serializers.Serializer):
    """Valida filtros opcionais da listagem de zonas."""

    municipio_id = serializers.IntegerField(required=False, min_value=1)
