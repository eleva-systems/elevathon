"""Leitura, normalização de cabeçalhos e parse de células de planilhas (.csv e .xlsx)."""

import csv
import io
import math
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import Any

import openpyxl
from django.core.exceptions import ValidationError
from django.utils import timezone

from apps.coletas.models import PARAMETROS_BOOLEANOS, PARAMETROS_COLETA
from apps.core.constants import (
    EXTENSOES_PLANILHA_PERMITIDAS,
    MAX_LINHAS_IMPORTACAO,
    TAMANHO_MAX_PLANILHA_BYTES,
)

COLUNAS_OBRIGATORIAS = ("municipio", "zona_coleta", "data_hora")

COLUNAS_MODELO = (
    "protocolo",
    "municipio",
    "zona_coleta",
    "data_hora",
    "latitude",
    "longitude",
    *PARAMETROS_COLETA,
)

COLUNAS_RECONHECIDAS = set(COLUNAS_MODELO)
CAMPOS_INTEIROS = {"coliformes_termotolerantes", "cianobacterias"}
CAMPOS_BOOLEANOS = set(PARAMETROS_BOOLEANOS)

ALIASES_CABECALHO: dict[str, str] = {
    "id": "protocolo",
    "codigo": "protocolo",
    "cidade": "municipio",
    "zona": "zona_coleta",
    "zona_de_coleta": "zona_coleta",
    "trecho": "zona_coleta",
    "ponto": "zona_coleta",
    "data": "data_hora",
    "data_coleta": "data_hora",
    "data_e_hora": "data_hora",
    "lat": "latitude",
    "lng": "longitude",
    "lon": "longitude",
    "long": "longitude",
    "temperatura": "temperatura_amostra",
    "oxigenio_dissolvido": "od",
    "solidos": "solidos_totais",
    "solidot_totais": "solidos_totais",
    "oleos_graxas": "teor_oleos_graxas",
    "oleos_e_graxas": "teor_oleos_graxas",
    "nitrogenio": "nitrogenio_total",
    "fosforo": "fosforo_total",
    "coliformes": "coliformes_termotolerantes",
    "cobre": "cobre_dissolvido",
    "chumbo": "chumbo_total",
    "zinco": "zinco_total",
    "niquel": "niquel_total",
    "mercurio": "mercurio_total",
    "cadmio": "cadmio_total",
    "cromo": "cromo_total",
}

_RE_SEM_NUMERO_LQ = re.compile(r"^<\s*(ld|lq)\s*$", re.IGNORECASE)
_RE_COM_NUMERO_LQ = re.compile(r"^<\s*(.+)$")
_RE_MILHAR_INTEIRO = re.compile(r"^\d{1,3}(\.\d{3})+$")
_RE_DECIMAL_PONTO_TRES = re.compile(r"^\d{1,3}\.\d{3}$")
_RE_MILHAR_BR_DECIMAL = re.compile(r"^-?\d{1,3}(\.\d{3})+,\d+$")

_FORMATOS_DATA_BR = (
    "%d/%m/%Y %H:%M:%S",
    "%d/%m/%Y %H:%M",
    "%d/%m/%Y",
)

_VALORES_TRUE = {"sim", "s", "presente", "1", "true", "verdadeiro"}
_VALORES_FALSE = {
    "nao",
    "n",
    "ausente",
    "virtualmente ausente",
    "virtualmente ausentes",
    "0",
    "false",
    "falso",
}


@dataclass(frozen=True)
class LinhaPlanilha:
    """Representa uma linha não vazia da planilha com seu número original (base 1)."""

    numero_linha: int
    valores: dict[str, Any]


@dataclass(frozen=True)
class ResultadoLeitura:
    """Resultado estruturado da leitura de um arquivo .csv ou .xlsx."""

    linhas: list[LinhaPlanilha]
    colunas_ignoradas: list[str]


def remover_acentos(texto: str) -> str:
    """Remove acentos mantendo apenas caracteres ASCII equivalentes."""
    decomposto = unicodedata.normalize("NFKD", texto)
    return "".join(ch for ch in decomposto if not unicodedata.combining(ch))


def normalizar_chave_texto(valor: Any) -> str:
    """Normaliza texto livre para comparação (minúsculas, sem acento e espaços colapsados)."""
    if valor is None:
        return ""
    texto = remover_acentos(str(valor)).strip().lower()
    return re.sub(r"\s+", " ", texto)


def normalizar_cabecalho(nome: Any) -> str:
    """Normaliza nome de coluna para snake_case ASCII sem acentos e aplica aliases."""
    if nome is None:
        return ""
    texto = remover_acentos(str(nome)).strip().lower()
    # Remove unidades entre parênteses no final, ex.: "Turbidez (UNT)" -> "Turbidez"
    texto = re.sub(r"\([^)]*\)", "", texto).strip()
    texto = re.sub(r"[^a-z0-9]+", "_", texto).strip("_")
    return ALIASES_CABECALHO.get(texto, texto)


def _celula_vazia(valor: Any) -> bool:
    if valor is None:
        return True
    if isinstance(valor, float) and math.isnan(valor):
        return True
    if isinstance(valor, str) and not valor.strip():
        return True
    return False


def _ler_bytes_arquivo(arquivo) -> tuple[str, bytes]:
    nome = getattr(arquivo, "name", "") or ""
    extensao = Path(nome).suffix.lower()
    if extensao not in EXTENSOES_PLANILHA_PERMITIDAS:
        permitidas = ", ".join(EXTENSOES_PLANILHA_PERMITIDAS)
        raise ValidationError(f"Formato de arquivo não suportado. Envie: {permitidas}.")

    tamanho_declarado = getattr(arquivo, "size", None)
    if tamanho_declarado is not None and tamanho_declarado > TAMANHO_MAX_PLANILHA_BYTES:
        max_mb = TAMANHO_MAX_PLANILHA_BYTES // (1024 * 1024)
        raise ValidationError(f"O arquivo excede o tamanho máximo permitido de {max_mb} MB.")

    posicao = arquivo.tell() if hasattr(arquivo, "tell") else None
    try:
        if hasattr(arquivo, "seek"):
            arquivo.seek(0)
        conteudo = arquivo.read()
    finally:
        if posicao is not None and hasattr(arquivo, "seek"):
            arquivo.seek(posicao)

    if isinstance(conteudo, str):
        conteudo = conteudo.encode("utf-8")

    if len(conteudo) > TAMANHO_MAX_PLANILHA_BYTES:
        max_mb = TAMANHO_MAX_PLANILHA_BYTES // (1024 * 1024)
        raise ValidationError(f"O arquivo excede o tamanho máximo permitido de {max_mb} MB.")

    if not conteudo:
        raise ValidationError("O arquivo enviado está vazio.")

    return extensao, conteudo


def _detectar_separador_csv(primeira_linha: str) -> str:
    cont_ponto_virgula = primeira_linha.count(";")
    cont_virgula = primeira_linha.count(",")
    return ";" if cont_ponto_virgula >= cont_virgula else ","


def _ler_linhas_csv(conteudo: bytes) -> list[list[Any]]:
    try:
        texto = conteudo.decode("utf-8-sig")
    except UnicodeDecodeError:
        try:
            texto = conteudo.decode("cp1252")
        except UnicodeDecodeError as exc:
            raise ValidationError(
                "Não foi possível decodificar o CSV em UTF-8 nem em Windows-1252."
            ) from exc

    linhas_nao_vazias = [linha for linha in texto.splitlines() if linha.strip()]
    if not linhas_nao_vazias:
        raise ValidationError("O arquivo CSV está vazio.")

    separador = _detectar_separador_csv(linhas_nao_vazias[0])
    leitor = csv.reader(io.StringIO(texto), delimiter=separador)
    return list(leitor)


def _ler_linhas_xlsx(conteudo: bytes) -> list[list[Any]]:
    try:
        workbook = openpyxl.load_workbook(
            io.BytesIO(conteudo),
            read_only=True,
            data_only=True,
        )
    except Exception as exc:
        raise ValidationError("Não foi possível abrir o arquivo XLSX.") from exc

    try:
        aba = workbook["Coletas"] if "Coletas" in workbook.sheetnames else workbook.active
        return [list(linha) for linha in aba.iter_rows(values_only=True)]
    finally:
        workbook.close()


def ler_planilha(arquivo) -> ResultadoLeitura:
    """Lê e valida a estrutura de cabeçalhos de um arquivo .csv ou .xlsx."""
    extensao, conteudo = _ler_bytes_arquivo(arquivo)
    linhas_brutas = _ler_linhas_csv(conteudo) if extensao == ".csv" else _ler_linhas_xlsx(conteudo)

    if not linhas_brutas:
        raise ValidationError("A planilha não possui cabeçalho.")

    cabecalho_bruto = linhas_brutas[0]
    mapa_colunas: dict[int, str] = {}
    colunas_ignoradas: list[str] = []
    vistas: set[str] = set()

    for idx, celula in enumerate(cabecalho_bruto):
        if _celula_vazia(celula):
            continue
        nome_original = str(celula).strip()
        canonico = normalizar_cabecalho(nome_original)
        if canonico in COLUNAS_RECONHECIDAS:
            if canonico in vistas:
                raise ValidationError(f"Coluna duplicada no cabeçalho: '{canonico}'.")
            vistas.add(canonico)
            mapa_colunas[idx] = canonico
        else:
            colunas_ignoradas.append(nome_original)

    faltantes = [col for col in COLUNAS_OBRIGATORIAS if col not in vistas]
    if faltantes:
        raise ValidationError(f"Coluna(s) obrigatória(s) ausente(s): {', '.join(faltantes)}.")

    linhas_validas: list[LinhaPlanilha] = []
    for numero_linha, linha_bruta in enumerate(linhas_brutas[1:], start=2):
        if all(_celula_vazia(c) for c in linha_bruta):
            continue

        valores: dict[str, Any] = {}
        for idx, canonico in mapa_colunas.items():
            valores[canonico] = linha_bruta[idx] if idx < len(linha_bruta) else None

        if all(_celula_vazia(v) for v in valores.values()):
            continue

        linhas_validas.append(LinhaPlanilha(numero_linha=numero_linha, valores=valores))
        if len(linhas_validas) > MAX_LINHAS_IMPORTACAO:
            raise ValidationError(
                f"A planilha excede o limite máximo de {MAX_LINHAS_IMPORTACAO} linhas."
            )

    return ResultadoLeitura(linhas=linhas_validas, colunas_ignoradas=colunas_ignoradas)


def parse_data_hora(valor: Any) -> datetime:
    """Converte data do Excel, ISO 8601 ou dd/mm/aaaa [HH:MM] para datetime com fuso do projeto.

    Nunca interpreta formato americano mm/dd.
    """
    tz_projeto = timezone.get_default_timezone()

    if _celula_vazia(valor):
        raise ValidationError("Data e hora da coleta são obrigatórias.")

    if isinstance(valor, datetime):
        return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor

    if isinstance(valor, date):
        return timezone.make_aware(datetime(valor.year, valor.month, valor.day), tz_projeto)

    texto = str(valor).strip()

    # Tenta primeiro formato brasileiro dd/mm/aaaa [HH:MM[:SS]]
    for formato in _FORMATOS_DATA_BR:
        try:
            dt = datetime.strptime(texto, formato)
            return timezone.make_aware(dt, tz_projeto)
        except ValueError:
            continue

    # Em seguida, tenta ISO 8601 (YYYY-MM-DD...)
    if re.match(r"^\d{4}-\d{2}-\d{2}", texto):
        try:
            dt_iso = datetime.fromisoformat(texto.replace("Z", "+00:00"))
            if timezone.is_naive(dt_iso):
                return timezone.make_aware(dt_iso, tz_projeto)
            return dt_iso
        except ValueError:
            pass

    raise ValidationError(
        f"Data/hora inválida: '{texto}'. Use dd/mm/aaaa [HH:MM] ou formato ISO (AAAA-MM-DD)."
    )


def _parse_numero_puro(
    valor: Any,
    *,
    inteiro: bool,
) -> tuple[int | float, str | None]:
    """Converte número puro retornando (valor_numerico, aviso_opcional)."""
    if isinstance(valor, bool):
        raise ValidationError("Valor numérico inválido (booleano recebido).")

    if isinstance(valor, int):
        return (valor if inteiro else float(valor)), None

    if isinstance(valor, float):
        if math.isnan(valor) or math.isinf(valor):
            raise ValidationError("Valor numérico inválido.")
        if inteiro:
            if not valor.is_integer():
                raise ValidationError(f"Valor inteiro esperado, recebido '{valor}'.")
            return int(valor), None
        return float(valor), None

    texto = str(valor).strip()
    if inteiro:
        if _RE_MILHAR_INTEIRO.match(texto):
            return int(texto.replace(".", "")), None
        if re.fullmatch(r"-?\d+", texto):
            return int(texto), None
        raise ValidationError(
            f"Valor inteiro inválido: '{texto}'. Use apenas dígitos ou ponto como milhar."
        )

    # Campo decimal
    aviso: str | None = None
    if _RE_MILHAR_BR_DECIMAL.match(texto):
        texto_norm = texto.replace(".", "").replace(",", ".")
    elif "," in texto and "." not in texto:
        texto_norm = texto.replace(",", ".")
    elif _RE_DECIMAL_PONTO_TRES.match(texto):
        aviso = (
            f"Valor '{texto}' usa ponto com três dígitos em campo decimal; "
            "interpretado como decimal (prefira vírgula decimal)."
        )
        texto_norm = texto
    elif "." in texto and "," not in texto:
        texto_norm = texto
    else:
        texto_norm = texto

    try:
        numero = float(texto_norm)
    except ValueError as exc:
        raise ValidationError(f"Valor numérico inválido: '{texto}'.") from exc

    if math.isnan(numero) or math.isinf(numero):
        raise ValidationError(f"Valor numérico inválido: '{texto}'.")

    return numero, aviso


def parse_numero_ou_lq(
    valor: Any,
    *,
    inteiro: bool = False,
) -> tuple[int | float | None, str | None, str | None]:
    """Interpreta célula numérica ou abaixo do limite de detecção/quantificação.

    Retorna `(valor_numerico, marcador_lq, aviso)`:
    - Vazio → `(None, None, None)`
    - `<LD` ou `<LQ` sem número → `(None, '<LD'|'<LQ', None)`
    - `<0,05` → `(0.05, '<0,05', aviso)`
    - Número comum → `(numero, None, aviso)`
    """
    if _celula_vazia(valor):
        return None, None, None

    if isinstance(valor, str):
        texto = valor.strip()
        match_sem_num = _RE_SEM_NUMERO_LQ.match(texto)
        if match_sem_num:
            sigla = match_sem_num.group(1).upper()
            return None, f"<{sigla}", None

        match_com_num = _RE_COM_NUMERO_LQ.match(texto)
        if match_com_num:
            parte_num = match_com_num.group(1).strip()
            numero, aviso = _parse_numero_puro(parte_num, inteiro=inteiro)
            marcador = f"<{parte_num}"
            return numero, marcador, aviso

    numero, aviso = _parse_numero_puro(valor, inteiro=inteiro)
    return numero, None, aviso


def parse_booleano(valor: Any) -> bool | None:
    """Interpreta campo booleano (`teor_oleos_graxas`) aceitando Sim/Não e Presente/Ausente."""
    if _celula_vazia(valor):
        return None
    if isinstance(valor, bool):
        return valor
    if isinstance(valor, (int, float)) and valor in (0, 1):
        return bool(valor)

    normalizado = normalizar_chave_texto(valor)
    if normalizado in _VALORES_TRUE:
        return True
    if normalizado in _VALORES_FALSE:
        return False

    raise ValidationError(f"Valor booleano inválido: '{valor}'. Use Sim/Não ou Presente/Ausente.")
