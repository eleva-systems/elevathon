"""Model de usuário customizado (Operador) com login por e-mail e soft delete."""

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models

from apps.core.models import SoftDeleteQuerySet
from apps.core.validators import limpar_cpf, validar_cpf


class OperadorTodosManager(BaseUserManager):
    """Manager sem filtro de soft delete (auditoria, unicidade e chaves estrangeiras)."""

    def create_user(
        self,
        email: str,
        nome: str,
        cpf: str,
        password: str | None = None,
        **extra_fields,
    ):
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        if not nome:
            raise ValueError("O nome é obrigatório.")
        cpf_limpo = limpar_cpf(cpf)
        if not cpf_limpo:
            raise ValueError("O CPF é obrigatório.")

        email_normalizado = self.normalize_email(email).lower()
        operador = self.model(
            email=email_normalizado,
            nome=nome.strip(),
            cpf=cpf_limpo,
            **extra_fields,
        )
        operador.set_password(password)
        operador.save(using=self._db)
        return operador

    def create_superuser(
        self,
        email: str,
        nome: str,
        cpf: str,
        password: str | None = None,
        **extra_fields,
    ):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_root", True)
        extra_fields.setdefault("is_active", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superusuário precisa ter is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superusuário precisa ter is_superuser=True.")

        return self.create_user(
            email=email,
            nome=nome,
            cpf=cpf,
            password=password,
            **extra_fields,
        )


class OperadorManager(OperadorTodosManager):
    """Manager padrão que oculta operadores excluídos logicamente."""

    def get_queryset(self):
        return SoftDeleteQuerySet(self.model, using=self._db).ativos()


class Operador(AbstractBaseUser, PermissionsMixin):
    """Usuário técnico/administrativo da plataforma (login por e-mail).

    Perfis ('Técnico' e 'Administrador') são atribuídos via Django Groups.
    E-mail e CPF permanecem únicos no banco inclusive entre contas excluídas.
    """

    email = models.EmailField("e-mail", unique=True)
    nome = models.CharField("nome", max_length=150)
    cpf = models.CharField("CPF", max_length=11, unique=True, validators=[validar_cpf])
    is_active = models.BooleanField("ativo", default=True)
    is_staff = models.BooleanField("acesso ao admin", default=False)
    is_root = models.BooleanField("administrador raiz", default=False)
    is_excluido = models.BooleanField("excluído", default=False, db_index=True)
    is_demonstrativo = models.BooleanField("dado demonstrativo", default=False)
    criado_por = models.ForeignKey(
        "self",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="operadores_criados",
        verbose_name="criado por",
    )
    criado_em = models.DateTimeField("criado em", auto_now_add=True)
    atualizado_em = models.DateTimeField("atualizado em", auto_now=True)

    objects = OperadorManager()
    todos_objetos = OperadorTodosManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nome", "cpf"]

    class Meta:
        verbose_name = "operador"
        verbose_name_plural = "operadores"
        ordering = ["nome", "email"]
        default_manager_name = "objects"
        base_manager_name = "todos_objetos"

    def __str__(self) -> str:
        return f"{self.nome} ({self.email})"
