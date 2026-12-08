"""Prévia e validação sem estado (dry-run) para importação de planilhas (CDU-007)."""

from dataclasses import dataclass
from datetime import datetime
from typing import Any

from django.core.exceptions import ValidationError

from apps.coletas.models import PARAMETROS_BOOLEANOS, PARAMETROS_NUMERICOS, Coleta
from apps.coletas.services.validacao import validar_parametros_e_coordenadas
from apps.planilhas.services.leitura import (
    CAMPOS_INTEIROS,
    ler_planilha,
    normalizar_chave_texto,
    parse_booleano,
    parse_data_hora,
    parse_numero_ou_lq,
)
from apps.territorio.models import ZonaColeta
from apps.usuarios.models import Operador


@dataclass(frozen=True)
class RegistroValidoImportacao:
    """Payload validado de uma linha pronta para ser gravada por `cadastrar_coleta`."""

    numero_linha: int
    protocolo: str | None
    zona_coleta: ZonaColeta
    data_hora: datetime
    latitude: float | None
    longitude: float | None
    parametros: dict[str, Any]
    parametros_abaixo_lq: dict[str, str]


@dataclass(frozen=True)
class AnalisePlanilha:
    """Resultado completo da análise de uma planilha (relatório + linhas válidas)."""

    totais: dict[str, int]
    colunas_ignoradas: list[str]
    erros: list[dict[str, Any]]
    avisos: list[dict[str, Any]]
    linhas_validas: list[RegistroValidoImportacao]

    def como_relatorio_previa(self) -> dict[str, Any]:
        return {
            "totais": self.totais,
            "colunas_ignoradas": self.colunas_ignoradas,
            "erros": self.erros,
            "avisos": self.avisos,
        }


def _carregar_mapa_zonas() -> dict[tuple[str, str], ZonaColeta]:
    mapa: dict[tuple[str, str], ZonaColeta] = {}
    for zona in ZonaColeta.objects.select_related("municipio").all():
        chave = (
            normalizar_chave_texto(zona.municipio.nome),
            normalizar_chave_texto(zona.nome),
        )
        mapa[chave] = zona
    return mapa


def _parse_coordenada(valor: Any, nome_coluna: str) -> float | None:
    if valor is None or (isinstance(valor, str) and not valor.strip()):
        return None
    if isinstance(valor, bool):
        raise ValidationError(f"{nome_coluna} inválida.")
    if isinstance(valor, (int, float)):
        return float(valor)
    texto = str(valor).strip().replace(",", ".")
    try:
        return float(texto)
    except ValueError as exc:
        raise ValidationError(f"{nome_coluna} inválida: '{valor}'.") from exc


def _adicionar_ocorrencia(
    destino: list[dict[str, Any]],
    linha: int,
    coluna: str,
    mensagem: str,
) -> None:
    destino.append({"linha": linha, "coluna": coluna, "mensagem": mensagem})


def analisar_planilha(arquivo, responsavel: Operador) -> AnalisePlanilha:
    """Executa toda a validação de arquivo e linhas sem gravar nada no banco."""
    if responsavel is None:
        raise ValidationError("O operador responsável é obrigatório.")

    leitura = ler_planilha(arquivo)
    mapa_zonas = _carregar_mapa_zonas()
    protocolos_no_banco = set(Coleta.todos_objetos.values_list("protocolo", flat=True))
    chaves_naturais_no_banco = set(Coleta.objects.values_list("zona_coleta_id", "data_hora"))

    protocolos_no_arquivo: dict[str, int] = {}
    chaves_naturais_no_arquivo: dict[tuple[int, datetime], int] = {}

    erros: list[dict[str, Any]] = []
    avisos: list[dict[str, Any]] = []
    linhas_validas: list[RegistroValidoImportacao] = []
    linhas_com_erro: set[int] = set()
    linhas_com_aviso: set[int] = set()

    for coluna_extra in leitura.colunas_ignoradas:
        avisos.append(
            {
                "linha": 1,
                "coluna": coluna_extra,
                "mensagem": "Coluna extra ignorada na importação.",
            }
        )

    for linha in leitura.linhas:
        num = linha.numero_linha
        vals = linha.valores
        erros_linha: list[dict[str, Any]] = []
        avisos_linha: list[dict[str, Any]] = []

        # 1. Município e ZonaColeta
        mun_norm = normalizar_chave_texto(vals.get("municipio"))
        zona_norm = normalizar_chave_texto(vals.get("zona_coleta"))
        zona_obj: ZonaColeta | None = None
        if not mun_norm:
            _adicionar_ocorrencia(erros_linha, num, "municipio", "Município é obrigatório.")
        if not zona_norm:
            _adicionar_ocorrencia(erros_linha, num, "zona_coleta", "Zona de coleta é obrigatória.")
        if mun_norm and zona_norm:
            zona_obj = mapa_zonas.get((mun_norm, zona_norm))
            if zona_obj is None:
                _adicionar_ocorrencia(
                    erros_linha,
                    num,
                    "zona_coleta",
                    f"Zona '{vals.get('zona_coleta')}' no município "
                    f"'{vals.get('municipio')}' não encontrada.",
                )

        # 2. Data e hora
        data_hora_obj: datetime | None = None
        try:
            data_hora_obj = parse_data_hora(vals.get("data_hora"))
        except ValidationError as exc:
            for msg in exc.messages:
                _adicionar_ocorrencia(erros_linha, num, "data_hora", msg)

        # 3. Protocolo opcional (duplicado no banco ou no próprio arquivo = erro da linha)
        prot_bruto = vals.get("protocolo")
        protocolo_val: str | None = None
        if prot_bruto is not None and str(prot_bruto).strip():
            protocolo_val = str(prot_bruto).strip()
            if protocolo_val in protocolos_no_banco:
                _adicionar_ocorrencia(
                    erros_linha,
                    num,
                    "protocolo",
                    f"Protocolo '{protocolo_val}' já está cadastrado no sistema.",
                )
            elif protocolo_val in protocolos_no_arquivo:
                linha_ant = protocolos_no_arquivo[protocolo_val]
                _adicionar_ocorrencia(
                    erros_linha,
                    num,
                    "protocolo",
                    f"Protocolo '{protocolo_val}' duplicado na planilha (já aparece na linha "
                    f"{linha_ant}).",
                )
            else:
                protocolos_no_arquivo[protocolo_val] = num

        # 4. Duplicata natural: mesma zona + mesma data/hora (coleta ativa ou na planilha)
        if zona_obj is not None and data_hora_obj is not None:
            chave_natural = (zona_obj.pk, data_hora_obj)
            if chave_natural in chaves_naturais_no_banco:
                _adicionar_ocorrencia(
                    erros_linha,
                    num,
                    "data_hora",
                    "Possível duplicata: já existe coleta ativa nesta zona e data/hora.",
                )
            elif chave_natural in chaves_naturais_no_arquivo:
                linha_ant = chaves_naturais_no_arquivo[chave_natural]
                _adicionar_ocorrencia(
                    erros_linha,
                    num,
                    "data_hora",
                    f"Possível duplicata na planilha: mesma zona e data/hora da linha {linha_ant}.",
                )

        # 5. Coordenadas opcionais (nunca copia centroide da zona)
        lat_val: float | None = None
        lng_val: float | None = None
        if "latitude" in vals:
            try:
                lat_val = _parse_coordenada(vals.get("latitude"), "latitude")
            except ValidationError as exc:
                for msg in exc.messages:
                    _adicionar_ocorrencia(erros_linha, num, "latitude", msg)
        if "longitude" in vals:
            try:
                lng_val = _parse_coordenada(vals.get("longitude"), "longitude")
            except ValidationError as exc:
                for msg in exc.messages:
                    _adicionar_ocorrencia(erros_linha, num, "longitude", msg)

        # 6. Parâmetros laboratoriais
        parametros: dict[str, Any] = {}
        parametros_abaixo_lq: dict[str, str] = {}

        for campo in PARAMETROS_NUMERICOS:
            if campo not in vals:
                continue
            try:
                numero, marcador_lq, aviso_num = parse_numero_ou_lq(
                    vals.get(campo),
                    inteiro=(campo in CAMPOS_INTEIROS),
                )
            except ValidationError as exc:
                for msg in exc.messages:
                    _adicionar_ocorrencia(erros_linha, num, campo, msg)
                continue

            if aviso_num:
                _adicionar_ocorrencia(avisos_linha, num, campo, aviso_num)
            if numero is not None:
                parametros[campo] = numero
            if marcador_lq is not None:
                parametros_abaixo_lq[campo] = marcador_lq

        for campo in PARAMETROS_BOOLEANOS:
            if campo not in vals:
                continue
            try:
                valor_bool = parse_booleano(vals.get(campo))
            except ValidationError as exc:
                for msg in exc.messages:
                    _adicionar_ocorrencia(erros_linha, num, campo, msg)
                continue
            if valor_bool is not None:
                parametros[campo] = valor_bool

        # 7. Reutiliza as mesmas validações de domínio do CRUD (faixas do model e bbox)
        if not erros_linha and zona_obj is not None and data_hora_obj is not None:
            candidata = Coleta(
                protocolo=protocolo_val or "PREV",
                zona_coleta=zona_obj,
                responsavel=responsavel,
                data_hora=data_hora_obj,
                latitude=lat_val,
                longitude=lng_val,
                parametros_abaixo_lq=parametros_abaixo_lq,
            )
            for chave, valor in parametros.items():
                setattr(candidata, chave, valor)
            try:
                validar_parametros_e_coordenadas(
                    coleta=candidata,
                    parametros=parametros,
                    parametros_abaixo_lq=parametros_abaixo_lq,
                    exigir_coordenadas=False,
                )
            except ValidationError as exc:
                for campo_err, mensagens in exc.message_dict.items():
                    for msg in mensagens:
                        _adicionar_ocorrencia(erros_linha, num, campo_err, msg)

        if avisos_linha:
            avisos.extend(avisos_linha)
            linhas_com_aviso.add(num)

        if erros_linha:
            erros.extend(erros_linha)
            linhas_com_erro.add(num)
            continue

        assert zona_obj is not None and data_hora_obj is not None
        chaves_naturais_no_arquivo[(zona_obj.pk, data_hora_obj)] = num
        linhas_validas.append(
            RegistroValidoImportacao(
                numero_linha=num,
                protocolo=protocolo_val,
                zona_coleta=zona_obj,
                data_hora=data_hora_obj,
                latitude=lat_val,
                longitude=lng_val,
                parametros=parametros,
                parametros_abaixo_lq=parametros_abaixo_lq,
            )
        )

    totais = {
        "lidas": len(leitura.linhas),
        "validas": len(linhas_validas),
        "com_erro": len(linhas_com_erro),
        "com_aviso": len(linhas_com_aviso),
    }

    return AnalisePlanilha(
        totais=totais,
        colunas_ignoradas=leitura.colunas_ignoradas,
        erros=erros,
        avisos=avisos,
        linhas_validas=linhas_validas,
    )


def prever_importacao(arquivo, responsavel: Operador) -> dict[str, Any]:
    """Executa a prévia (dry-run) da importação sem gravar registros no banco."""
    return analisar_planilha(arquivo, responsavel).como_relatorio_previa()
