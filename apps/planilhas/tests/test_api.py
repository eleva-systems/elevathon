"""Testes de API e permissões do app planilhas (CDU-007)."""

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from rest_framework.test import APIClient

from apps.coletas.models import Coleta
from apps.core.constants import GRUPO_TECNICO
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.services import cadastrar_operador


class PlanilhasApiTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.client = APIClient()
        self.tecnico = cadastrar_operador(
            email="tec.plan.api@aguaclara.test",
            nome="Técnico Planilhas API",
            cpf="11144477735",
            senha="SenhaTecnico@2026!",
            perfil=GRUPO_TECNICO,
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )

    def _csv_valido(self) -> SimpleUploadedFile:
        conteudo = (
            "municipio;zona_coleta;data_hora;ph;od\r\n"
            "Ceará-Mirim;Montante;08/12/2026 09:00;7,2;7,0\r\n"
        ).encode("utf-8-sig")
        return SimpleUploadedFile("coletas.csv", conteudo, content_type="text/csv")

    def test_endpoints_planilhas_bloqueados_para_anonimo(self):
        self.assertEqual(self.client.get("/api/v1/planilhas/modelo/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/planilhas/exportar/").status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/v1/planilhas/importar/previa/",
                {"arquivo": self._csv_valido()},
                format="multipart",
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.post(
                "/api/v1/planilhas/importar/confirmar/",
                {"arquivo": self._csv_valido()},
                format="multipart",
            ).status_code,
            403,
        )

    def test_tecnico_baixa_modelo_importa_em_dois_passos_e_exporta(self):
        self.client.force_authenticate(user=self.tecnico)

        # 1. Modelo .xlsx
        modelo = self.client.get("/api/v1/planilhas/modelo/")
        self.assertEqual(modelo.status_code, 200)
        self.assertIn("modelo_coletas.xlsx", modelo["Content-Disposition"])

        # 2. Prévia (não grava)
        previa = self.client.post(
            "/api/v1/planilhas/importar/previa/",
            {"arquivo": self._csv_valido()},
            format="multipart",
        )
        self.assertEqual(previa.status_code, 200)
        self.assertEqual(previa.json()["totais"]["validas"], 1)
        self.assertEqual(Coleta.objects.count(), 0)

        # 3. Confirmação (grava)
        confirmacao = self.client.post(
            "/api/v1/planilhas/importar/confirmar/",
            {"arquivo": self._csv_valido()},
            format="multipart",
        )
        self.assertEqual(confirmacao.status_code, 201)
        self.assertEqual(confirmacao.json()["importadas"], 1)
        self.assertEqual(Coleta.objects.count(), 1)

        # 4. Exportação .xlsx e .csv
        exp_xlsx = self.client.get("/api/v1/planilhas/exportar/?formato=xlsx")
        self.assertEqual(exp_xlsx.status_code, 200)
        self.assertIn("coletas.xlsx", exp_xlsx["Content-Disposition"])

        exp_csv = self.client.get("/api/v1/planilhas/exportar/?formato=csv")
        self.assertEqual(exp_csv.status_code, 200)
        self.assertIn("coletas.csv", exp_csv["Content-Disposition"])
        self.assertTrue(exp_csv.content.startswith(b"\xef\xbb\xbf"))
