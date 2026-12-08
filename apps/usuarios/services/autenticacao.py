"""Services de autenticação de operadores (CDU-006), independentes de HTTP."""

from django.core.exceptions import ValidationError

from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO
from apps.usuarios.models import Operador


class CredenciaisInvalidasError(ValidationError):
    """Lançada quando e-mail ou senha não conferem (mensagem genérica)."""

    status_code = 401


class ContaInativaError(ValidationError):
    """Lançada quando a senha confere, mas a conta está inativa ou excluída."""

    status_code = 403


def autenticar_operador(*, email: str, senha: str) -> Operador:
    """Valida credenciais de um operador sem depender de request HTTP.

    A verificação de conta inativa só ocorre após validar a senha para evitar
    enumeração de e-mails válidos.
    """
    email_normalizado = (email or "").strip().lower()
    if not email_normalizado or not senha:
        raise CredenciaisInvalidasError("E-mail ou senha inválidos.")

    operador = (
        Operador.todos_objetos.prefetch_related("groups").filter(email=email_normalizado).first()
    )
    if operador is None:
        # Executa hash dummy para reduzir diferença de tempo entre e-mail existente e inexistente.
        Operador().set_password(senha)
        raise CredenciaisInvalidasError("E-mail ou senha inválidos.")

    if not operador.check_password(senha):
        raise CredenciaisInvalidasError("E-mail ou senha inválidos.")

    if not operador.is_active or operador.is_excluido:
        raise ContaInativaError("Esta conta está inativa.")

    return operador


def obter_perfil_operador(operador: Operador) -> str | None:
    """Retorna o perfil efetivo do operador ('Administrador', 'Técnico' ou None)."""
    if operador.is_superuser or operador.groups.filter(name=GRUPO_ADMINISTRADOR).exists():
        return GRUPO_ADMINISTRADOR
    if operador.groups.filter(name=GRUPO_TECNICO).exists():
        return GRUPO_TECNICO
    return None
