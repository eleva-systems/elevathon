"""Validadores reutilizáveis de entrada (CPF, coordenadas e imagem).

Este módulo não importa apps de domínio.
"""

import re

from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

from apps.core.constants import (
    BACIA_LAT_MAX,
    BACIA_LAT_MIN,
    BACIA_LNG_MAX,
    BACIA_LNG_MIN,
    FORMATOS_FOTO_PERMITIDOS,
    TAMANHO_MAX_FOTO_BYTES,
)


def limpar_cpf(valor: str) -> str:
    """Remove caracteres não numéricos de um CPF."""
    return re.sub(r"\D", "", str(valor or ""))


def validar_cpf(valor: str) -> None:
    """Valida um CPF brasileiro (11 dígitos e dígitos verificadores)."""
    digitos = limpar_cpf(valor)
    if len(digitos) != 11 or digitos == digitos[0] * 11:
        raise ValidationError("CPF inválido.")

    for tamanho in (9, 10):
        soma = sum(int(digitos[i]) * (tamanho + 1 - i) for i in range(tamanho))
        esperado = (soma * 10) % 11
        esperado = 0 if esperado == 10 else esperado
        if int(digitos[tamanho]) != esperado:
            raise ValidationError("CPF inválido.")


def validar_coordenadas_bacia(latitude: float, longitude: float) -> None:
    """Checagem de sanidade para coordenadas dentro da caixa envolvente provisória da bacia."""
    if not (-90.0 <= latitude <= 90.0) or not (-180.0 <= longitude <= 180.0):
        raise ValidationError("Coordenadas geográficas inválidas.")

    if not (BACIA_LAT_MIN <= latitude <= BACIA_LAT_MAX) or not (
        BACIA_LNG_MIN <= longitude <= BACIA_LNG_MAX
    ):
        raise ValidationError(
            "Coordenadas fora da área esperada para a Bacia Hidrográfica do Rio Ceará-Mirim."
        )


def validar_imagem_upload(arquivo) -> None:
    """Valida tamanho e integridade/formato real da imagem enviada usando Pillow."""
    if arquivo is None:
        return

    if arquivo.size > TAMANHO_MAX_FOTO_BYTES:
        max_mb = TAMANHO_MAX_FOTO_BYTES // (1024 * 1024)
        raise ValidationError(f"A imagem excede o tamanho máximo permitido de {max_mb} MB.")

    posicao_inicial = arquivo.tell() if hasattr(arquivo, "tell") else 0
    try:
        imagem = Image.open(arquivo)
        formato = imagem.format
        imagem.verify()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValidationError("Arquivo enviado não é uma imagem válida.") from exc
    finally:
        if hasattr(arquivo, "seek"):
            arquivo.seek(posicao_inicial)

    if formato not in FORMATOS_FOTO_PERMITIDOS:
        formatos = ", ".join(FORMATOS_FOTO_PERMITIDOS)
        raise ValidationError(f"Formato de imagem não permitido. Use: {formatos}.")
