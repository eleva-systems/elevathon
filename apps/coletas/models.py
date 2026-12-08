"""Models de coletas laboratoriais, limites CONAMA 357/2005 e regras de uso da água.

Este app não importa `denuncias` nem `painel`.
"""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import BaseSoftDeleteModel


class StatusQualidade(models.TextChoices):
    BOM = "BOM", "Bom"
    ATENCAO = "ATENCAO", "Atenção"
    CRITICO = "CRITICO", "Crítico"
    SEM_DADOS = "SEM_DADOS", "Sem dados"


class ClasseConama(models.IntegerChoices):
    CLASSE_1 = 1, "Classe 1"
    CLASSE_2 = 2, "Classe 2"
    CLASSE_3 = 3, "Classe 3"


PARAMETROS_NUMERICOS = (
    "temperatura_amostra",
    "ph",
    "od",
    "dbo",
    "salinidade",
    "turbidez",
    "solidos_totais",
    "clorofila",
    "cot",
    "nitrogenio_total",
    "fosforo_total",
    "nitrogenio_amoniacal",
    "coliformes_termotolerantes",
    "cianobacterias",
    "cobre_dissolvido",
    "chumbo_total",
    "zinco_total",
    "niquel_total",
    "mercurio_total",
    "cadmio_total",
    "cromo_total",
)

PARAMETROS_BOOLEANOS = ("teor_oleos_graxas",)

PARAMETROS_COLETA = PARAMETROS_NUMERICOS + PARAMETROS_BOOLEANOS

PARAMETRO_CHOICES = [
    ("temperatura_amostra", "Temperatura da amostra"),
    ("ph", "pH"),
    ("od", "Oxigênio dissolvido (OD)"),
    ("dbo", "Demanda bioquímica de oxigênio (DBO)"),
    ("salinidade", "Salinidade"),
    ("turbidez", "Turbidez"),
    ("solidos_totais", "Sólidos totais"),
    ("clorofila", "Clorofila"),
    ("cot", "Carbono orgânico total (COT)"),
    ("teor_oleos_graxas", "Teor de óleos e graxas"),
    ("nitrogenio_total", "Nitrogênio total"),
    ("fosforo_total", "Fósforo total"),
    ("nitrogenio_amoniacal", "Nitrogênio amoniacal"),
    ("coliformes_termotolerantes", "Coliformes termotolerantes"),
    ("cianobacterias", "Cianobactérias"),
    ("cobre_dissolvido", "Cobre dissolvido"),
    ("chumbo_total", "Chumbo total"),
    ("zinco_total", "Zinco total"),
    ("niquel_total", "Níquel total"),
    ("mercurio_total", "Mercúrio total"),
    ("cadmio_total", "Cádmio total"),
    ("cromo_total", "Cromo total"),
]


class Coleta(BaseSoftDeleteModel):
    """Registro de coleta laboratorial da qualidade da água.

    Todos os parâmetros laboratoriais são opcionais (null): ausência de dado
    nunca é interpretada como conformidade.
    """

    protocolo = models.CharField("protocolo", max_length=20, unique=True)
    zona_coleta = models.ForeignKey(
        "territorio.ZonaColeta",
        on_delete=models.PROTECT,
        related_name="coletas",
        verbose_name="zona de coleta",
    )
    responsavel = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="coletas_registradas",
        verbose_name="responsável",
    )
    editada_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="coletas_editadas",
        verbose_name="editada por",
    )
    data_hora = models.DateTimeField("data e hora da coleta")
    criado_em = models.DateTimeField("criado em", auto_now_add=True)
    atualizado_em = models.DateTimeField("atualizado em", auto_now=True)
    is_demonstrativo = models.BooleanField("dado demonstrativo", default=False)
    latitude = models.FloatField("latitude", null=True, blank=True)
    longitude = models.FloatField("longitude", null=True, blank=True)
    status_qualidade = models.CharField(
        "status de qualidade",
        max_length=15,
        choices=StatusQualidade.choices,
        default=StatusQualidade.SEM_DADOS,
    )

    # Parâmetros físico-químicos
    temperatura_amostra = models.FloatField("temperatura da amostra (°C)", null=True, blank=True)
    ph = models.FloatField(
        "pH",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0), MaxValueValidator(14.0)],
    )
    od = models.FloatField(
        "oxigênio dissolvido (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    dbo = models.FloatField(
        "DBO (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    salinidade = models.FloatField(
        "salinidade (‰)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    turbidez = models.FloatField(
        "turbidez (UNT)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    solidos_totais = models.FloatField(
        "sólidos totais (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    clorofila = models.FloatField(
        "clorofila (µg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    cot = models.FloatField(
        "carbono orgânico total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    teor_oleos_graxas = models.BooleanField(
        "presença de óleos e graxas",
        null=True,
        blank=True,
    )

    # Nutrientes
    nitrogenio_total = models.FloatField(
        "nitrogênio total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    fosforo_total = models.FloatField(
        "fósforo total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    nitrogenio_amoniacal = models.FloatField(
        "nitrogênio amoniacal (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )

    # Microbiologia
    coliformes_termotolerantes = models.IntegerField(
        "coliformes termotolerantes (NMP/100mL)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
    )
    cianobacterias = models.IntegerField(
        "cianobactérias (cél/mL)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0)],
    )

    # Metais
    cobre_dissolvido = models.FloatField(
        "cobre dissolvido (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    chumbo_total = models.FloatField(
        "chumbo total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    zinco_total = models.FloatField(
        "zinco total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    niquel_total = models.FloatField(
        "níquel total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    mercurio_total = models.FloatField(
        "mercúrio total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    cadmio_total = models.FloatField(
        "cádmio total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )
    cromo_total = models.FloatField(
        "cromo total (mg/L)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0)],
    )

    # Marcações de valores abaixo do limite de detecção/quantificação (<LD / <LQ),
    # ex.: {"chumbo_total": "<0,05"} ou {"mercurio_total": "<LD"}
    parametros_abaixo_lq = models.JSONField(
        "parâmetros abaixo do LD/LQ",
        default=dict,
        blank=True,
    )

    class Meta:
        verbose_name = "coleta"
        verbose_name_plural = "coletas"
        ordering = ["-data_hora", "-id"]
        default_manager_name = "objects"
        base_manager_name = "todos_objetos"
        indexes = [
            models.Index(fields=["zona_coleta", "-data_hora"], name="idx_coleta_zona_data"),
            models.Index(fields=["status_qualidade", "-data_hora"], name="idx_coleta_status_data"),
            models.Index(fields=["is_excluido", "-data_hora"], name="idx_coleta_ativa_data"),
        ]

    def __str__(self) -> str:
        return f"{self.protocolo} — {self.zona_coleta.nome}"


class LimiteReferencia(models.Model):
    """Limite de referência por parâmetro e classe CONAMA 357/2005 (carregado via fixture)."""

    parametro = models.CharField("parâmetro", max_length=50, choices=PARAMETRO_CHOICES)
    classe_conama = models.PositiveSmallIntegerField(
        "classe CONAMA",
        choices=ClasseConama.choices,
    )
    unidade = models.CharField("unidade", max_length=30, blank=True)
    valor_minimo = models.FloatField("valor mínimo", null=True, blank=True)
    valor_maximo = models.FloatField("valor máximo", null=True, blank=True)
    maximo_exclusivo = models.BooleanField(
        "máximo exclusivo (<)",
        default=False,
        help_text="Quando verdadeiro, aplica desigualdade estrita (< valor_maximo).",
    )
    valor_booleano_permitido = models.BooleanField(
        "valor booleano permitido",
        null=True,
        blank=True,
        help_text="Usado para parâmetros booleanos (ex.: False para ausência de óleos e graxas).",
    )
    condicao_parametro = models.CharField(
        "parâmetro condicional",
        max_length=50,
        choices=PARAMETRO_CHOICES,
        blank=True,
        default="",
        help_text=(
            "Parâmetro que seleciona a faixa aplicável (ex.: 'ph' para nitrogênio amoniacal)."
        ),
    )
    condicao_min = models.FloatField(
        "condição mínima (exclusiva)",
        null=True,
        blank=True,
        help_text="Limite inferior exclusivo (>) da faixa do parâmetro condicional.",
    )
    condicao_max = models.FloatField(
        "condição máxima (inclusiva)",
        null=True,
        blank=True,
        help_text="Limite superior inclusivo (<=) da faixa do parâmetro condicional.",
    )
    margem_atencao_percentual = models.FloatField(
        "margem de atenção (%)",
        null=True,
        blank=True,
        validators=[MinValueValidator(0.0), MaxValueValidator(100.0)],
        help_text="Quando nulo, utiliza MARGEM_ATENCAO_PADRAO_PERCENTUAL de core/constants.py.",
    )
    norma = models.CharField("norma", max_length=100, default="CONAMA 357/2005")

    class Meta:
        verbose_name = "limite de referência"
        verbose_name_plural = "limites de referência"
        ordering = ["classe_conama", "parametro", "condicao_min"]
        constraints = [
            models.UniqueConstraint(
                fields=["parametro", "classe_conama", "norma"],
                condition=models.Q(condicao_parametro=""),
                name="uniq_limite_incondicional_parametro_classe_norma",
            ),
        ]

    def __str__(self) -> str:
        sufixo = f" [{self.condicao_parametro}]" if self.condicao_parametro else ""
        return f"{self.parametro}{sufixo} (Classe {self.classe_conama} — {self.norma})"


class RegraUsoAgua(models.Model):
    """Mapeamento de uso pretendido da água para classe mínima CONAMA e parâmetros exigidos."""

    codigo = models.CharField("código", max_length=40, unique=True)
    nome = models.CharField("nome do uso", max_length=100)
    classe_minima = models.PositiveSmallIntegerField(
        "classe mínima CONAMA",
        choices=ClasseConama.choices,
    )
    parametros_obrigatorios = models.JSONField(
        "parâmetros obrigatórios",
        default=list,
        blank=True,
    )
    descricao = models.TextField("descrição", blank=True)

    class Meta:
        verbose_name = "regra de uso da água"
        verbose_name_plural = "regras de uso da água"
        ordering = ["classe_minima", "nome"]

    def __str__(self) -> str:
        return f"{self.nome} (Classe {self.classe_minima})"
