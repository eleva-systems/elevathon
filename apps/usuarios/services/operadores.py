"""Services de gestão de operadores (CDU-001 e CDU-002), independentes de HTTP."""

from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction

from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO
from apps.core.validators import limpar_cpf, validar_cpf
from apps.usuarios.models import Operador

PERFIS_PERMITIDOS = {GRUPO_TECNICO, GRUPO_ADMINISTRADOR}


@transaction.atomic
def cadastrar_operador(
    *,
    email: str,
    nome: str,
    cpf: str,
    senha: str,
    perfil: str = GRUPO_TECNICO,
    criado_por: Operador | None = None,
) -> Operador:
    """Cadastra um novo operador ativo validando e-mail, CPF, senha e unicidade global.

    E-mail e CPF permanecem únicos inclusive frente a contas excluídas logicamente.
    """
    erros: dict[str, list[str]] = {}

    nome_limpo = (nome or "").strip()
    if not nome_limpo:
        erros["nome"] = ["O nome é obrigatório."]

    email_normalizado = (email or "").strip().lower()
    if not email_normalizado:
        erros["email"] = ["O e-mail é obrigatório."]
    else:
        try:
            validate_email(email_normalizado)
        except ValidationError as exc:
            erros["email"] = list(exc.messages)

    cpf_limpo = limpar_cpf(cpf)
    try:
        validar_cpf(cpf_limpo)
    except ValidationError as exc:
        erros["cpf"] = list(exc.messages)

    if perfil not in PERFIS_PERMITIDOS:
        erros["perfil"] = [f"Perfil inválido. Use: {', '.join(sorted(PERFIS_PERMITIDOS))}."]

    if not senha:
        erros["senha"] = ["A senha é obrigatória."]
    else:
        candidato = Operador(email=email_normalizado, nome=nome_limpo, cpf=cpf_limpo)
        try:
            validate_password(senha, user=candidato)
        except ValidationError as exc:
            erros["senha"] = list(exc.messages)

    if "email" not in erros and Operador.todos_objetos.filter(email=email_normalizado).exists():
        erros["email"] = ["Já existe um operador cadastrado com este e-mail."]

    if "cpf" not in erros and Operador.todos_objetos.filter(cpf=cpf_limpo).exists():
        erros["cpf"] = ["Já existe um operador cadastrado com este CPF."]

    if erros:
        raise ValidationError(erros)

    operador = Operador.objects.create_user(
        email=email_normalizado,
        nome=nome_limpo,
        cpf=cpf_limpo,
        password=senha,
        criado_por=criado_por,
    )
    grupo, _ = Group.objects.get_or_create(name=perfil)
    operador.groups.add(grupo)
    return operador


@transaction.atomic
def excluir_operador(*, operador: Operador, solicitado_por: Operador) -> Operador:
    """Inativa e exclui logicamente um operador preservando seu histórico de coletas e pareceres.

    Bloqueia autoexclusão (CDU-002) e exclusão de conta administrador raiz (`is_root=True`).
    """
    if operador.pk == solicitado_por.pk:
        raise ValidationError("Não é possível excluir a própria conta.")

    if operador.is_root:
        raise ValidationError("Não é possível excluir o administrador raiz.")

    if operador.is_excluido:
        raise ValidationError("Este operador já está excluído.")

    operador.is_excluido = True
    operador.is_active = False
    operador.save(update_fields=["is_excluido", "is_active", "atualizado_em"])
    return operador
