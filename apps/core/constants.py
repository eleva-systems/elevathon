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

# Bounding box provisória para checagem de sanidade de coordenadas na Bacia do Rio Ceará-Mirim (RN).
# Não substitui validação por polígono; evita inversão de lat/lng ou erros grosseiros de digitação.
# TODO: substituir pelos quatro limites oficiais do GeoJSON da bacia.
# Atenção: BACIA_LNG_MIN (-36.50) pode ficar curta caso Angicos faça parte da bacia.
BACIA_LAT_MIN = -6.05
BACIA_LAT_MAX = -5.30
BACIA_LNG_MIN = -36.50
BACIA_LNG_MAX = -35.10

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
