"""Constantes globais e parâmetros provisórios da plataforma.

Este módulo não deve importar apps de domínio.
"""

# Nome provisório da plataforma — ponto único para alteração.
NOME_PROJETO = "ÁguaClara CM"

# Grupos de permissão nativos do Django.
GRUPO_ADMINISTRADOR = "Administrador"
GRUPO_TECNICO = "Técnico"

# Configurações de avaliação de qualidade (CONAMA 357/2005).
CLASSE_REFERENCIA_PADRAO = 2
MARGEM_ATENCAO_PADRAO_PERCENTUAL = 20.0
SALINIDADE_MAX_AGUA_DOCE = 0.5  # ‰ (águas doces conforme CONAMA 357/2005)

# TODO: confirmar prazo definitivo com a equipe técnica do CBH-CM (provisório: 1 trimestre).
DIAS_MAX_COLETA_RECENTE = 90

# Acima deste período (em dias), as séries do painel são agrupadas por semana.
LIMIAR_DIAS_AGRUPAMENTO_SEMANAL = 45

# Bounding box oficial da Bacia Hidrográfica do Rio Ceará-Mirim (RN),
# cobrindo os 16 municípios do Decreto Estadual RN nº 21.779/2010.
BACIA_LAT_MIN = -6.05
BACIA_LAT_MAX = -5.20
BACIA_LNG_MIN = -36.60
BACIA_LNG_MAX = -35.15

# Municípios da Bacia Hidrográfica do Rio Ceará-Mirim (Decreto Estadual RN nº 21.779/2010).
MUNICIPIOS_BACIA_CEARA_MIRIM: tuple[tuple[str, str, str], ...] = (
    ("Angicos", "RN", "2400802"),
    ("Bento Fernandes", "RN", "2401602"),
    ("Caiçara do Rio do Vento", "RN", "2401909"),
    ("Ceará-Mirim", "RN", "2402600"),
    ("Extremoz", "RN", "2403608"),
    ("Fernando Pedrosa", "RN", "2403657"),
    ("Jardim de Angicos", "RN", "2405504"),
    ("João Câmara", "RN", "2405801"),
    ("Lajes", "RN", "2406700"),
    ("Pedra Preta", "RN", "2409605"),
    ("Pedro Avelino", "RN", "2409704"),
    ("Poço Branco", "RN", "2410108"),
    ("Riachuelo", "RN", "2410900"),
    ("Rui Barbosa", "RN", "2411106"),
    ("São Tomé", "RN", "2412906"),
    ("Taipu", "RN", "2413904"),
)

# Restrições de upload de imagem das denúncias.
TAMANHO_MAX_FOTO_BYTES = 5 * 1024 * 1024  # 5 MB
FORMATOS_FOTO_PERMITIDOS = ("JPEG", "PNG", "WEBP")

# Limites configuráveis para importação de planilhas (.csv e .xlsx).
TAMANHO_MAX_PLANILHA_BYTES = 10 * 1024 * 1024  # 10 MB
MAX_LINHAS_IMPORTACAO = 5000
EXTENSOES_PLANILHA_PERMITIDAS = (".csv", ".xlsx")

# Limites de tamanho de texto para denúncias e pareceres técnicos.
MAX_LEN_DESCRICAO_DENUNCIA = 2000
MAX_LEN_LOCAL_DESCRITIVO = 200
MAX_LEN_ENDERECO = 255
MAX_LEN_REFERENCIA = 255
MAX_LEN_PARECER = 2000

# Bot do Telegram: limite de denúncias por conversa a cada hora (controle apenas em memória).
MAX_DENUNCIAS_BOT_POR_HORA = 5
