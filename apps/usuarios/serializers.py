"""Serializers de autenticação e gestão de operadores."""

from rest_framework import serializers

from apps.core.constants import GRUPO_TECNICO
from apps.usuarios.models import Operador
from apps.usuarios.services import obter_perfil_operador


class LoginSerializer(serializers.Serializer):
    """Valida credenciais de entrada para autenticação por sessão (CDU-006)."""

    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True, trim_whitespace=False)


class OperadorSerializer(serializers.ModelSerializer):
    """Representação administrativa/autenticada de um operador (sem senha)."""

    perfil = serializers.SerializerMethodField()
    grupos = serializers.SerializerMethodField()

    class Meta:
        model = Operador
        fields = [
            "id",
            "nome",
            "email",
            "cpf",
            "perfil",
            "grupos",
            "is_active",
            "is_root",
            "criado_em",
        ]
        read_only_fields = fields

    def get_perfil(self, obj: Operador) -> str | None:
        return obter_perfil_operador(obj)

    def get_grupos(self, obj: Operador) -> list[str]:
        return sorted(obj.groups.values_list("name", flat=True))


class OperadorCreateSerializer(serializers.Serializer):
    """Valida entrada HTTP para cadastro de operador (CDU-001)."""

    email = serializers.EmailField()
    nome = serializers.CharField(max_length=150)
    cpf = serializers.CharField(max_length=14)
    senha = serializers.CharField(write_only=True, trim_whitespace=False)
    perfil = serializers.CharField(required=False, default=GRUPO_TECNICO)
