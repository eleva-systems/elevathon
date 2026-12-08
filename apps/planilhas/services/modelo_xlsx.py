"""Geração do arquivo modelo .xlsx padrão para importação de coletas (CDU-007)."""

import io

import openpyxl
from openpyxl.styles import Font

from apps.planilhas.services.leitura import COLUNAS_MODELO
from apps.territorio.models import ZonaColeta

_DOCUMENTACAO_COLUNAS: list[tuple[str, str, str, str, str]] = [
    ("protocolo", "Não", "-", "Texto único (vazio gera novo)", "COL-0084"),
    ("municipio", "Sim", "-", "Nome do município (ver aba Zonas)", "Ceará-Mirim"),
    ("zona_coleta", "Sim", "-", "Nome da zona (ver aba Zonas)", "Centro"),
    (
        "data_hora",
        "Sim",
        "-",
        "dd/mm/aaaa HH:MM, ISO (AAAA-MM-DD HH:MM) ou data Excel (fuso Fortaleza)",
        "08/12/2026 09:30",
    ),
    ("latitude", "Não", "graus", "Decimal com vírgula ou ponto (par com longitude)", "-5,6345"),
    ("longitude", "Não", "graus", "Decimal com vírgula ou ponto (par com latitude)", "-35,4255"),
    ("temperatura_amostra", "Não", "°C", "Decimal (vírgula decimal)", "27,0"),
    ("ph", "Não", "-", "Decimal de 0 a 14", "7,2"),
    ("od", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "6,8"),
    ("dbo", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "2,1"),
    ("salinidade", "Não", "‰", "Decimal >= 0 (água doce <= 0,5)", "0,23"),
    ("turbidez", "Não", "UNT", "Decimal >= 0 ou <valor / <LD / <LQ", "14,5"),
    ("solidos_totais", "Não", "mg/L", "Decimal >= 0", "348,0"),
    ("clorofila", "Não", "µg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "0,48"),
    ("cot", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "2,5"),
    ("nitrogenio_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "4,0"),
    ("fosforo_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "0,08"),
    ("nitrogenio_amoniacal", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD / <LQ", "0,10"),
    ("coliformes_termotolerantes", "Não", "NMP/100mL", "Inteiro >= 0 (ponto como milhar)", "1.200"),
    ("cianobacterias", "Não", "cél/mL", "Inteiro >= 0 (ponto como milhar)", "5.000"),
    ("cobre_dissolvido", "Não", "mg/L", "Decimal >= 0 ou <0,005 / <LD", "<0,005"),
    ("chumbo_total", "Não", "mg/L", "Decimal >= 0 ou <0,01 / <LD", "<0,01"),
    ("zinco_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD", "<LD"),
    ("niquel_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD", "<LD"),
    ("mercurio_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD", "<LD"),
    ("cadmio_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD", "<LD"),
    ("cromo_total", "Não", "mg/L", "Decimal >= 0 ou <valor / <LD", "<LD"),
    ("teor_oleos_graxas", "Não", "-", "Sim/Não ou Presente/Ausente", "Não"),
]


def gerar_modelo_xlsx() -> bytes:
    """Gera o arquivo modelo .xlsx com abas Coletas, Instruções e Zonas."""
    workbook = openpyxl.Workbook()
    negrito = Font(bold=True)

    # 1. Aba Coletas (apenas cabeçalhos legíveis por máquina)
    aba_coletas = workbook.active
    aba_coletas.title = "Coletas"
    aba_coletas.append(list(COLUNAS_MODELO))
    for celula in aba_coletas[1]:
        celula.font = negrito

    # 2. Aba Instruções
    aba_instrucoes = workbook.create_sheet(title="Instruções")
    aba_instrucoes.append(["Coluna", "Obrigatório", "Unidade", "Formato aceito", "Exemplo"])
    for celula in aba_instrucoes[1]:
        celula.font = negrito

    for linha in _DOCUMENTACAO_COLUNAS:
        aba_instrucoes.append(list(linha))

    aba_instrucoes.append([])
    aba_instrucoes.append(
        [
            "Observação",
            "-",
            "-",
            "O responsável pela coleta é sempre o operador autenticado na importação.",
            "-",
        ]
    )

    # 3. Aba Zonas (valores válidos de município + zona)
    aba_zonas = workbook.create_sheet(title="Zonas")
    aba_zonas.append(["Município", "UF", "Zona de Coleta", "Ordem", "Descrição"])
    for celula in aba_zonas[1]:
        celula.font = negrito

    zonas = ZonaColeta.objects.select_related("municipio").order_by(
        "municipio__nome", "ordem", "nome"
    )
    for zona in zonas:
        aba_zonas.append(
            [
                zona.municipio.nome,
                zona.municipio.uf,
                zona.nome,
                zona.ordem,
                zona.descricao,
            ]
        )

    buffer = io.BytesIO()
    workbook.save(buffer)
    workbook.close()
    return buffer.getvalue()
