"""Registro anônimo e canal-agnóstico de denúncias (CDU-012 e CDU-013)."""

import io
import re
import uuid
from datetime import datetime
from typing import Any

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.utils import timezone
from PIL import Image, ImageOps

from apps.core.constants import (
    MAX_LEN_DESCRICAO_DENUNCIA,
    MAX_LEN_ENDERECO,
    MAX_LEN_LOCAL_DESCRITIVO,
    MAX_LEN_REFERENCIA,
)
from apps.core.validators import validar_coordenadas_bacia, validar_imagem_upload
from apps.denuncias.models import (
    CanalDenuncia,
    CategoriaDenuncia,
    Denuncia,
    HistoricoStatus,
    StatusDenuncia,
)
from apps.territorio.services import encontrar_zona_mais_proxima

_MAX_TENTATIVAS_PROTOCOLO = 5
_EXTENSOES_FORMATO = {
    "JPEG": "jpg",
    "PNG": "png",
    "WEBP": "webp",
}


def gerar_protocolo_denuncia(ano: int) -> str:
    """Gera o próximo protocolo sequencial por ano no formato `DEN-AAAA-0001`.

    Consulta `todos_objetos` (inclusive excluídas) para nunca reutilizar protocolos.
    """
    prefixo = f"DEN-{ano}-"
    padrao = re.compile(rf"^DEN-{ano}-(\d+)$")
    maior = 0

    protocolos = Denuncia.todos_objetos.filter(protocolo__startswith=prefixo).values_list(
        "protocolo", flat=True
    )
    for protocolo in protocolos:
        match = padrao.match(protocolo)
        if match:
            numero = int(match.group(1))
            if numero > maior:
                maior = numero

    return f"{prefixo}{maior + 1:04d}"


def processar_foto_sem_exif(arquivo) -> ContentFile:
    """Valida a imagem com Pillow, reencoda removendo EXIF/metadados e gera nome UUID."""
    validar_imagem_upload(arquivo)

    posicao = arquivo.tell() if hasattr(arquivo, "tell") else None
    try:
        if hasattr(arquivo, "seek"):
            arquivo.seek(0)
        with Image.open(arquivo) as imagem_aberta:
            formato = imagem_aberta.format
            transposta = ImageOps.exif_transpose(imagem_aberta)
            if formato == "JPEG" and transposta.mode not in ("RGB", "L"):
                transposta = transposta.convert("RGB")
            # Reconstrói apenas a partir dos bytes de pixel para eliminar EXIF, GPS, XMP e IPTC.
            imagem_limpa = Image.frombytes(
                transposta.mode,
                transposta.size,
                transposta.tobytes(),
            )
            buffer = io.BytesIO()
            imagem_limpa.save(buffer, format=formato)
    finally:
        if posicao is not None and hasattr(arquivo, "seek"):
            arquivo.seek(posicao)

    extensao = _EXTENSOES_FORMATO[formato]
    nome_aleatorio = f"{uuid.uuid4().hex}.{extensao}"
    return ContentFile(buffer.getvalue(), name=nome_aleatorio)


def _normalizar_momento(valor: datetime | None) -> datetime:
    tz_projeto = timezone.get_default_timezone()
    if valor is None:
        return timezone.now()
    return timezone.make_aware(valor, tz_projeto) if timezone.is_naive(valor) else valor


@transaction.atomic
def registrar_denuncia(
    dados: dict[str, Any],
    foto=None,
    canal: str = CanalDenuncia.SITE,
    *,
    agora: datetime | None = None,
) -> Denuncia:
    """Registra uma denúncia anônima independente de canal, com protocolo e histórico inicial.

    Não recebe `request` e não armazena nenhum dado pessoal ou metadado de rede do denunciante.
    """
    if not isinstance(dados, dict):
        raise ValidationError("Dados da denúncia devem ser um dicionário.")

    momento_atual = _normalizar_momento(agora)
    erros: dict[str, list[str]] = {}

    categoria = dados.get("categoria")
    if categoria not in CategoriaDenuncia.values:
        erros["categoria"] = ["Categoria de denúncia inválida."]

    if canal not in CanalDenuncia.values:
        erros["canal"] = ["Canal de entrada inválido."]

    descricao = str(dados.get("descricao") or "").strip()
    if not descricao:
        erros["descricao"] = ["A descrição da denúncia é obrigatória."]
    elif len(descricao) > MAX_LEN_DESCRICAO_DENUNCIA:
        erros["descricao"] = [
            f"A descrição excede o limite de {MAX_LEN_DESCRICAO_DENUNCIA} caracteres."
        ]

    local_descritivo = str(dados.get("local_descritivo") or "").strip()
    if not local_descritivo:
        erros["local_descritivo"] = ["O local aproximado/trecho é obrigatório."]
    elif len(local_descritivo) > MAX_LEN_LOCAL_DESCRITIVO:
        erros["local_descritivo"] = [
            f"O local aproximado excede o limite de {MAX_LEN_LOCAL_DESCRITIVO} caracteres."
        ]

    endereco = str(dados.get("endereco") or "").strip()
    if len(endereco) > MAX_LEN_ENDERECO:
        erros["endereco"] = [f"O endereço excede o limite de {MAX_LEN_ENDERECO} caracteres."]

    referencia = str(dados.get("referencia") or "").strip()
    if len(referencia) > MAX_LEN_REFERENCIA:
        erros["referencia"] = [
            f"O ponto de referência excede o limite de {MAX_LEN_REFERENCIA} caracteres."
        ]

    data_ocorrencia_raw = dados.get("data_ocorrencia")
    data_ocorrencia: datetime | None = None
    if data_ocorrencia_raw is not None:
        if not isinstance(data_ocorrencia_raw, datetime):
            erros["data_ocorrencia"] = ["Data e hora da ocorrência inválidas."]
        else:
            data_ocorrencia = _normalizar_momento(data_ocorrencia_raw)
            if data_ocorrencia > momento_atual:
                erros["data_ocorrencia"] = ["A data da ocorrência não pode estar no futuro."]

    latitude = dados.get("latitude")
    longitude = dados.get("longitude")
    if (latitude is None) != (longitude is None):
        erros["coordenadas"] = ["Informe latitude e longitude juntas ou deixe ambas vazias."]
    elif latitude is not None and longitude is not None:
        try:
            latitude = float(latitude)
            longitude = float(longitude)
        except (TypeError, ValueError):
            erros["coordenadas"] = ["Coordenadas geográficas inválidas."]
        else:
            try:
                validar_coordenadas_bacia(latitude, longitude)
            except ValidationError as exc:
                erros["coordenadas"] = list(exc.messages)

    foto_limpa: ContentFile | None = None
    if foto is not None:
        try:
            foto_limpa = processar_foto_sem_exif(foto)
        except ValidationError as exc:
            erros["foto"] = list(exc.messages)

    if erros:
        raise ValidationError(erros)

    zona_coleta = encontrar_zona_mais_proxima(latitude, longitude)
    ano = timezone.localtime(momento_atual).year

    denuncia = Denuncia(
        protocolo=gerar_protocolo_denuncia(ano),
        categoria=categoria,
        descricao=descricao,
        local_descritivo=local_descritivo,
        endereco=endereco,
        referencia=referencia,
        zona_coleta=zona_coleta,
        latitude=latitude,
        longitude=longitude,
        canal=canal,
        status=StatusDenuncia.RECEBIDA,
        data_ocorrencia=data_ocorrencia,
        is_demonstrativo=bool(dados.get("is_demonstrativo", False)),
    )

    for tentativa in range(_MAX_TENTATIVAS_PROTOCOLO):
        try:
            with transaction.atomic():
                denuncia.save()
            break
        except IntegrityError:
            if tentativa == _MAX_TENTATIVAS_PROTOCOLO - 1:
                raise
            denuncia.pk = None
            denuncia.protocolo = gerar_protocolo_denuncia(ano)

    if foto_limpa is not None:
        denuncia.foto.save(foto_limpa.name, foto_limpa, save=True)

    HistoricoStatus.objects.create(
        denuncia=denuncia,
        status_anterior="",
        status_novo=StatusDenuncia.RECEBIDA,
        parecer="",
        autor=None,
    )

    return denuncia
