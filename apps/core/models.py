"""Managers e classes abstratas compartilhadas para exclusão lógica (soft delete).

Este módulo não importa apps de domínio.
"""

from django.db import models


class SoftDeleteQuerySet(models.QuerySet):
    """QuerySet com filtros explícitos para registros ativos e excluídos."""

    def ativos(self):
        return self.filter(is_excluido=False)

    def excluidos(self):
        return self.filter(is_excluido=True)


class SoftDeleteManager(models.Manager):
    """Manager padrão que oculta registros marcados com is_excluido=True."""

    def get_queryset(self):
        return SoftDeleteQuerySet(self.model, using=self._db).ativos()


class BaseSoftDeleteModel(models.Model):
    """Classe base abstrata para entidades com exclusão lógica."""

    is_excluido = models.BooleanField("excluído", default=False, db_index=True)

    objects = SoftDeleteManager()
    todos_objetos = models.Manager()

    class Meta:
        abstract = True
