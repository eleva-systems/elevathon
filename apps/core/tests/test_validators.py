"""Testes unitários dos validadores compartilhados de apps/core (sem dependência de domínio)."""

from io import BytesIO

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from PIL import Image

from apps.core.constants import TAMANHO_MAX_FOTO_BYTES
from apps.core.validators import (
    limpar_cpf,
    validar_coordenadas_bacia,
    validar_cpf,
    validar_imagem_upload,
)


class ValidadoresCoreTestCase(SimpleTestCase):
    def test_limpar_cpf_remove_mascara(self):
        self.assertEqual(limpar_cpf("111.444.777-35"), "11144477735")
        self.assertEqual(limpar_cpf(" 529.982.247-25 "), "52998224725")

    def test_validar_cpf_aceita_valido_e_rejeita_invalido(self):
        validar_cpf("111.444.777-35")
        validar_cpf("52998224725")

        for invalido in ("11111111111", "00000000000", "12345678900", "123", ""):
            with self.assertRaises(ValidationError):
                validar_cpf(invalido)

    def test_validar_coordenadas_bacia_aceita_ponto_valido_e_rejeita_fora(self):
        validar_coordenadas_bacia(-5.6345, -35.4255)
        validar_coordenadas_bacia(-5.70, -36.25)

        with self.assertRaises(ValidationError):
            validar_coordenadas_bacia(-35.4255, -5.6345)  # lat/lng invertidas
        with self.assertRaises(ValidationError):
            validar_coordenadas_bacia(-23.55, -46.63)  # fora da bacia
        with self.assertRaises(ValidationError):
            validar_coordenadas_bacia(-95.0, -35.42)  # latitude impossível

    def test_validar_imagem_upload_aceita_png_e_rejeita_invalido_ou_grande(self):
        validar_imagem_upload(None)

        buffer = BytesIO()
        Image.new("RGB", (10, 10), color="blue").save(buffer, format="PNG")
        arquivo_valido = SimpleUploadedFile(
            "foto.png",
            buffer.getvalue(),
            content_type="image/png",
        )
        validar_imagem_upload(arquivo_valido)

        arquivo_invalido = SimpleUploadedFile(
            "falso.png",
            b"nao-e-uma-imagem",
            content_type="image/png",
        )
        with self.assertRaises(ValidationError):
            validar_imagem_upload(arquivo_invalido)

        arquivo_grande = SimpleUploadedFile(
            "grande.png",
            b"0" * (TAMANHO_MAX_FOTO_BYTES + 1),
            content_type="image/png",
        )
        with self.assertRaises(ValidationError):
            validar_imagem_upload(arquivo_grande)
