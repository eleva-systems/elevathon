"""Exportação filtrada de coletas em .xlsx e .csv compatível com o modelo de importação."""

import csv
import io
from datetime import date, datetime
from typing import Any

import openpyxl
from django.db.models import QuerySet
from django.utils import timezone
from openpyxl.styles import Font

from apps.coletas.models import PARAMETROS_BOOLEANOS, PARAMETROS_NUMERICOS, Coleta
from apps.planilhas.services.leitura import COLUNAS_MODELO

_PREFIXOS_FORMULA = ("=", "+", "-", "@")


def neutralizar_celula_texto(valor: Any) -> Any:
    """Neutraliza texto livre iniciado por caracteres de fórmula (=, +, -, @) em planilhas."""
    if isinstance(valor, str) and valor and valor[0] in _PREFIXOS_FORMULA:
        return f"'{valor}"
    return valor


def _normalizar_limite_data(valor: date | datetime, *, fim: bool) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if isinstance(valor, datetime):
        return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor
    hora = (23, 59, 59, 999999) if fim else (0, 0, 0, 0)
    return timezone.make_aware(datetime(valor.year, valor.month, valor.day, *hora), tz_projeto)


def filtrar_coletas_exportacao(
    *,
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    zona_id: int | None = None,
    municipio_id: int | None = None,
    status_qualidade: str | None = None,
) -> QuerySet[Coleta]:
    """Retorna QuerySet de coletas ativas aplicando os filtros solicitados."""
    qs = Coleta.objects.select_related("zona_coleta", "zona_coleta__municipio").order_by(
        "-data_hora", "-id"
    )
    if data_inicio is not None:
        qs = qs.filter(data_hora__gte=_normalizar_limite_data(data_inicio, fim=False))
    if data_fim is not None:
        qs = qs.filter(data_hora__lte=_normalizar_limite_data(data_fim, fim=True))
    if zona_id is not None:
        qs = qs.filter(zona_coleta_id=zona_id)
    if municipio_id is not None:
        qs = qs.filter(zona_coleta__municipio_id=municipio_id)
    if status_qualidade:
        qs = qs.filter(status_qualidade=status_qualidade)
    return qs


def _formatar_data_hora_local(dt: datetime) -> str:
    local = timezone.localtime(dt)
    if local.second:
        return local.strftime("%d/%m/%Y %H:%M:%S")
    return local.strftime("%d/%m/%Y %H:%M")


def _formatar_numero_csv(valor: int | float) -> str:
    if isinstance(valor, int):
        return str(valor)
    return str(valor).replace(".", ",")


def _valor_celula_parametro(coleta: Coleta, campo: str, *, para_csv: bool) -> Any:
    abaixo_lq = coleta.parametros_abaixo_lq or {}
    if campo in abaixo_lq:
        return abaixo_lq[campo]

    valor = getattr(coleta, campo)
    if valor is None:
        return "" if para_csv else None

    if campo in PARAMETROS_BOOLEANOS:
        return "Sim" if valor else "Não"

    if para_csv:
        return _formatar_numero_csv(valor)
    return valor


def _linha_exportacao(coleta: Coleta, *, para_csv: bool) -> list[Any]:
    lat = coleta.latitude
    lng = coleta.longitude
    if para_csv:
        lat_celula: Any = "" if lat is None else _formatar_numero_csv(lat)
        lng_celula: Any = "" if lng is None else _formatar_numero_csv(lng)
    else:
        lat_celula = lat
        lng_celula = lng

    linha: list[Any] = [
        neutralizar_celula_texto(coleta.protocolo),
        neutralizar_celula_texto(coleta.zona_coleta.municipio.nome),
        neutralizar_celula_texto(coleta.zona_coleta.nome),
        _formatar_data_hora_local(coleta.data_hora),
        lat_celula,
        lng_celula,
    ]

    for campo in PARAMETROS_NUMERICOS + PARAMETROS_BOOLEANOS:
        linha.append(_valor_celula_parametro(coleta, campo, para_csv=para_csv))

    return linha


def exportar_coletas_xlsx(
    *,
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    zona_id: int | None = None,
    municipio_id: int | None = None,
    status_qualidade: str | None = None,
) -> bytes:
    """Exporta coletas ativas filtradas em formato .xlsx compatível com a reimportação."""
    coletas = filtrar_coletas_exportacao(
        data_inicio=data_inicio,
        data_fim=data_fim,
        zona_id=zona_id,
        municipio_id=municipio_id,
        status_qualidade=status_qualidade,
    )

    workbook = openpyxl.Workbook()
    aba = workbook.active
    aba.title = "Coletas"
    aba.append(list(COLUNAS_MODELO))
    negrito = Font(bold=True)
    for celula in aba[1]:
        celula.font = negrito

    for coleta in coletas:
        aba.append(_linha_exportacao(coleta, para_csv=False))

    buffer = io.BytesIO()
    workbook.save(buffer)
    workbook.close()
    return buffer.getvalue()


def exportar_coletas_csv(
    *,
    data_inicio: date | datetime | None = None,
    data_fim: date | datetime | None = None,
    zona_id: int | None = None,
    municipio_id: int | None = None,
    status_qualidade: str | None = None,
) -> bytes:
    """Exporta coletas ativas filtradas em CSV (separador `;`, UTF-8 com BOM)."""
    coletas = filtrar_coletas_exportacao(
        data_inicio=data_inicio,
        data_fim=data_fim,
        zona_id=zona_id,
        municipio_id=municipio_id,
        status_qualidade=status_qualidade,
    )

    buffer = io.StringIO()
    escritor = csv.writer(buffer, delimiter=";", lineterminator="\r\n")
    escritor.writerow(list(COLUNAS_MODELO))

    for coleta in coletas:
        escritor.writerow(_linha_exportacao(coleta, para_csv=True))

    return buffer.getvalue().encode("utf-8-sig")
