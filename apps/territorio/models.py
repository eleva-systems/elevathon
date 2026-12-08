"""Models territoriais da Bacia Hidrográfica do Rio Ceará-Mirim."""

from django.db import models


class Municipio(models.Model):
    """Município pertencente à área monitorada pela plataforma."""

    nome = models.CharField("nome", max_length=120)
    uf = models.CharField("UF", max_length=2, default="RN")
    codigo_ibge = models.CharField(
        "código IBGE",
        max_length=7,
        unique=True,
        null=True,
        blank=True,
    )
    is_demonstrativo = models.BooleanField("dado demonstrativo", default=False)

    class Meta:
        verbose_name = "município"
        verbose_name_plural = "municípios"
        ordering = ["nome", "uf"]
        constraints = [
            models.UniqueConstraint(
                fields=["nome", "uf"],
                name="uniq_municipio_nome_uf",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.nome}/{self.uf}"


class ZonaColeta(models.Model):
    """Trecho ou zona de monitoramento vinculada a um município (1:N)."""

    municipio = models.ForeignKey(
        Municipio,
        on_delete=models.PROTECT,
        related_name="zonas",
        verbose_name="município",
    )
    nome = models.CharField("nome", max_length=120)
    ordem = models.PositiveSmallIntegerField("ordem")
    descricao = models.TextField("descrição", blank=True)
    latitude = models.FloatField("latitude do centroide", null=True, blank=True)
    longitude = models.FloatField("longitude do centroide", null=True, blank=True)
    is_demonstrativo = models.BooleanField("dado demonstrativo", default=False)

    class Meta:
        verbose_name = "zona de coleta"
        verbose_name_plural = "zonas de coleta"
        ordering = ["ordem", "nome"]
        constraints = [
            models.UniqueConstraint(
                fields=["municipio", "nome"],
                name="uniq_zona_municipio_nome",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.nome} ({self.municipio.nome})"
