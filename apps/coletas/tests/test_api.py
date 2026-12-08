"""Testes de API, permissões e privacidade de coletas e território."""

from datetime import datetime

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.coletas.models import StatusQualidade
from apps.coletas.services import cadastrar_coleta
from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.services import cadastrar_operador


class ColetasETerritorioApiTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.client = APIClient()
        self.admin = cadastrar_operador(
            email="admin.col@aguaclara.test",
            nome="Admin Coletas",
            cpf="11144477735",
            senha="SenhaAdmin@2026!",
            perfil=GRUPO_ADMINISTRADOR,
        )
        self.tecnico = cadastrar_operador(
            email="tecnico.col@aguaclara.test",
            nome="Maria Técnica",
            cpf="52998224725",
            senha="SenhaTecnico@2026!",
            perfil=GRUPO_TECNICO,
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Centro",
            ordem=1,
            latitude=-5.6345,
            longitude=-35.4255,
        )

    def test_endpoints_publicos_territorio_e_coletas_nao_vazam_cpf_nem_email(self):
        coleta = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 11, 10, 9, 0)),
            latitude=-5.6345,
            longitude=-35.4255,
            parametros={"ph": 7.2, "od": 7.0},
        )

        resp_mun = self.client.get("/api/v1/territorio/municipios/")
        self.assertEqual(resp_mun.status_code, 200)
        self.assertEqual(len(resp_mun.json()), 1)

        resp_zonas = self.client.get(f"/api/v1/territorio/zonas/?municipio_id={self.municipio.pk}")
        self.assertEqual(resp_zonas.status_code, 200)
        self.assertEqual(resp_zonas.json()[0]["nome"], "Centro")

        # Listagem pública de coletas com paginação configurável
        resp_lista = self.client.get("/api/v1/coletas/?page_size=5")
        self.assertEqual(resp_lista.status_code, 200)
        corpo_lista = resp_lista.json()
        self.assertEqual(corpo_lista["count"], 1)
        self.assertEqual(corpo_lista["results"][0]["responsavel_nome"], "Maria Técnica")
        self.assertNotIn("52998224725", str(corpo_lista))
        self.assertNotIn("tecnico.col@aguaclara.test", str(corpo_lista))

        # Detalhe público inclui avaliação CONAMA e nunca CPF/e-mail
        resp_det = self.client.get(f"/api/v1/coletas/{coleta.protocolo}/")
        self.assertEqual(resp_det.status_code, 200)
        det = resp_det.json()
        self.assertEqual(det["responsavel_nome"], "Maria Técnica")
        self.assertEqual(det["avaliacao_qualidade"]["status"], StatusQualidade.BOM)
        self.assertNotIn("52998224725", str(det))
        self.assertNotIn("tecnico.col@aguaclara.test", str(det))

    def test_escrita_de_coletas_restrita_a_tecnico_e_administrador(self):
        payload = {
            "zona_coleta_id": self.zona.pk,
            "data_hora": "2026-11-12T10:00:00-03:00",
            "latitude": -5.6345,
            "longitude": -35.4255,
            "ph": 7.1,
            "od": 6.8,
        }

        # Anônimo bloqueado
        self.assertEqual(
            self.client.post("/api/v1/coletas/", payload, format="json").status_code, 403
        )

        # Técnico cria, edita e exclui
        self.client.force_authenticate(user=self.tecnico)
        criada = self.client.post("/api/v1/coletas/", payload, format="json")
        self.assertEqual(criada.status_code, 201)
        protocolo = criada.json()["protocolo"]
        self.assertEqual(criada.json()["status_qualidade"], StatusQualidade.BOM)

        editada = self.client.patch(
            f"/api/v1/coletas/{protocolo}/",
            {"ph": 5.0},
            format="json",
        )
        self.assertEqual(editada.status_code, 200)
        self.assertEqual(editada.json()["status_qualidade"], StatusQualidade.CRITICO)
        self.assertEqual(editada.json()["editada_por_nome"], "Maria Técnica")

        # Coordenada fora da bbox -> 400 via exception_handler centralizado
        invalida = self.client.post(
            "/api/v1/coletas/",
            {**payload, "latitude": -23.55, "longitude": -46.63},
            format="json",
        )
        self.assertEqual(invalida.status_code, 400)
        self.assertIn("detalhes", invalida.json())

        # Administrador herda permissão de Técnico
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(self.client.delete(f"/api/v1/coletas/{protocolo}/").status_code, 204)
        self.assertEqual(self.client.get(f"/api/v1/coletas/{protocolo}/").status_code, 404)
