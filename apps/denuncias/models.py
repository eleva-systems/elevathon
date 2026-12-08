"""Models de denúncias anônimas e histórico de transições de status."""

from django.conf import settings
from django.db import models

from apps.core.models import BaseSoftDeleteModel
from apps.core.validators import validar_imagem_upload


class CategoriaDenuncia(models.TextChoices):
    DESCARTE_IRREGULAR_LIXO = "DESCARTE_IRREGULAR_LIXO", "Descarte irregular de lixo"
    ESGOTO_CLANDESTINO = "ESGOTO_CLANDESTINO", "Esgoto clandestino"
    DEJETOS_INDUSTRIAIS_RURAIS = "DEJETOS_INDUSTRIAIS_RURAIS", "Dejetos industriais/rurais"
    MAU_CHEIRO_ESPUMA = "MAU_CHEIRO_ESPUMA", "Mau cheiro/espuma"
    MORTANDADE_PEIXES = "MORTANDADE_PEIXES", "Mortandade de peixes"
    OUTRO = "OUTRO", "Outro"


class StatusDenuncia(models.TextChoices):
    RECEBIDA = "RECEBIDA", "Recebida"
    EM_ANALISE = "EM_ANALISE", "Em análise"
    ENCAMINHADA = "ENCAMINHADA", "Encaminhada"
    RESOLVIDA = "RESOLVIDA", "Resolvida"
    ARQUIVADA = "ARQUIVADA", "Arquivada"
    SEM_MELHORA = "SEM_MELHORA", "Sem melhora detectada"


class CanalDenuncia(models.TextChoices):
    SITE = "SITE", "Site"
    WHATSAPP = "WHATSAPP", "WhatsApp"
    TELEGRAM = "TELEGRAM", "Telegram"


class Denuncia(BaseSoftDeleteModel):
    """Denúncia ambiental anônima com acompanhamento por protocolo.

    Não armazena dados pessoais (nome, CPF, e-mail ou telefone).
    """

    protocolo = models.CharField("protocolo", max_length=25, unique=True)
    categoria = models.CharField(
        "categoria",
        max_length=40,
        choices=CategoriaDenuncia.choices,
    )
    descricao = models.TextField("descrição")
    foto = models.ImageField(
        "foto",
        upload_to="denuncias/%Y/%m/",
        null=True,
        blank=True,
        validators=[validar_imagem_upload],
    )
    local_descritivo = models.CharField("local aproximado / trecho", max_length=200)
    endereco = models.CharField("endereço", max_length=255, blank=True)
    referencia = models.CharField("ponto de referência", max_length=255, blank=True)
    zona_coleta = models.ForeignKey(
        "territorio.ZonaColeta",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="denuncias",
        verbose_name="zona de coleta",
    )
    latitude = models.FloatField("latitude", null=True, blank=True)
    longitude = models.FloatField("longitude", null=True, blank=True)
    canal = models.CharField(
        "canal de entrada",
        max_length=20,
        choices=CanalDenuncia.choices,
        default=CanalDenuncia.SITE,
    )
    status = models.CharField(
        "status",
        max_length=30,
        choices=StatusDenuncia.choices,
        default=StatusDenuncia.RECEBIDA,
    )
    data_ocorrencia = models.DateTimeField("data e hora da ocorrência", null=True, blank=True)
    criado_em = models.DateTimeField("criado em", auto_now_add=True)
    atualizado_em = models.DateTimeField("atualizado em", auto_now=True)
    coleta_referencia = models.ForeignKey(
        "coletas.Coleta",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="denuncias_referencia",
        verbose_name="coleta de referência (antes)",
    )
    coleta_verificacao = models.ForeignKey(
        "coletas.Coleta",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="denuncias_verificacao",
        verbose_name="coleta de verificação (depois)",
    )
    is_demonstrativo = models.BooleanField("dado demonstrativo", default=False)

    class Meta:
        verbose_name = "denúncia"
        verbose_name_plural = "denúncias"
        ordering = ["-criado_em", "-id"]
        default_manager_name = "objects"
        base_manager_name = "todos_objetos"
        indexes = [
            models.Index(fields=["status", "-criado_em"], name="idx_denuncia_status_data"),
            models.Index(fields=["zona_coleta", "status"], name="idx_denuncia_zona_status"),
            models.Index(fields=["is_excluido", "-criado_em"], name="idx_denuncia_ativa_data"),
        ]

    def __str__(self) -> str:
        return f"{self.protocolo} ({self.get_status_display()})"


class HistoricoStatus(models.Model):
    """Registro cronológico de mudanças de status e pareceres técnicos de uma denúncia."""

    denuncia = models.ForeignKey(
        Denuncia,
        on_delete=models.CASCADE,
        related_name="historico_status",
        verbose_name="denúncia",
    )
    status_anterior = models.CharField(
        "status anterior",
        max_length=30,
        choices=StatusDenuncia.choices,
        blank=True,
    )
    status_novo = models.CharField(
        "status novo",
        max_length=30,
        choices=StatusDenuncia.choices,
    )
    parecer = models.TextField("parecer / motivo", blank=True)
    autor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="historicos_status",
        verbose_name="autor",
    )
    criado_em = models.DateTimeField("criado em", auto_now_add=True)

    class Meta:
        verbose_name = "histórico de status"
        verbose_name_plural = "históricos de status"
        ordering = ["criado_em", "id"]
        indexes = [
            models.Index(fields=["denuncia", "criado_em"], name="idx_hist_denuncia_data"),
        ]

    def __str__(self) -> str:
        return f"{self.denuncia.protocolo}: {self.status_anterior or 'INÍCIO'} → {self.status_novo}"
