"""Permissões compartilhadas baseadas em Django Groups.

Este módulo não importa apps de domínio.
"""

from rest_framework.permissions import BasePermission

from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO


def _usuario_ativo(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and not getattr(user, "is_excluido", False)
    )


class IsTecnico(BasePermission):
    """Permite acesso a Técnicos e Administradores (que herdam todas as permissões de Técnico)."""

    message = "Acesso restrito a técnicos e administradores."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not _usuario_ativo(user):
            return False
        if user.is_superuser:
            return True
        return user.groups.filter(name__in=[GRUPO_TECNICO, GRUPO_ADMINISTRADOR]).exists()


class IsAdministrador(BasePermission):
    """Permite acesso exclusivamente a Administradores."""

    message = "Acesso restrito a administradores."

    def has_permission(self, request, view) -> bool:
        user = request.user
        if not _usuario_ativo(user):
            return False
        if user.is_superuser:
            return True
        return user.groups.filter(name=GRUPO_ADMINISTRADOR).exists()
