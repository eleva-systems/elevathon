"""Testes de API pública do app painel (dashboard e mapa)."""

from datetime import datetime

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.coletas.services import cadastrar_coleta
from apps.core.constants import GRUPO_TECNICO
from apps.denuncias.models import CategoriaDenuncia, StatusDenuncia
from apps.denuncias.services import alterar_status, registrar_denuncia
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.services import cadastrar_operador


class PainelApiTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.client = APIClient()
        self.tecnico = cadastrar_operador(
            email="tec.painel.api@aguaclara.test",
            nome="Técnico Painel",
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

    def test_dashboard_e_mapa_publicos_sem_vazamento_de_coordenadas_de_denuncia(self):
        cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 11, 20, 10, 0)),
            parametros={"ph": 7.2, "od": 7.1},
        )
        den = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.MAU_CHEIRO_ESPUMA,
                "descricao": "Espuma densa",
                "local_descritivo": "Trecho Centro",
                "endereco": "Rua Particular 999",
                "latitude": -5.639876,
                "longitude": -35.429876,
            }
        )
        alterar_status(den, StatusDenuncia.EM_ANALISE, self.tecnico)

        # Dashboard público com série por parâmetro
        dash = self.client.get(
            f"/api/v1/painel/dashboard/?data_inicio=2026-11-01&data_fim=2026-11-30"
            f"&municipio_id={self.municipio.pk}&parametro=od"
        )
        self.assertEqual(dash.status_code, 200)
        dash_body = dash.json()
        self.assertEqual(dash_body["qualidade_geral"]["taxa_conformidade"], 100.0)
        self.assertEqual(dash_body["parametro_serie"], "od")
        self.assertEqual(
            dash_body["serie_parametro"],
            [{"data": "2026-11-20", "media": 7.1, "qtd_exatos": 1, "qtd_abaixo_lq": 0}],
        )
        self.assertIn("medias_parametros", dash_body["comparacao_periodo_anterior"])

        # Query inválida -> 400 padronizado
        self.assertEqual(
            self.client.get("/api/v1/painel/dashboard/?data_inicio=invalida").status_code,
            400,
        )
        self.assertEqual(
            self.client.get("/api/v1/painel/dashboard/?parametro=invalido").status_code,
            400,
        )

        # Mapa público usa apenas centroide e não vaza coordenadas/endereço da denúncia
        mapa = self.client.get(f"/api/v1/painel/mapa/?municipio_id={self.municipio.pk}")
        self.assertEqual(mapa.status_code, 200)
        corpo = mapa.json()
        self.assertEqual(corpo["total_coletas"], 1)
        self.assertEqual(corpo["total_denuncias_publicas"], 1)
        self.assertEqual(
            corpo["zonas"][0]["centroide"],
            {"latitude": -5.6345, "longitude": -35.4255},
        )
        self.assertNotIn("-5.639876", str(corpo))
        self.assertNotIn("-35.429876", str(corpo))
        self.assertNotIn("Rua Particular 999", str(corpo))

    def test_dashboard_informa_agrupamento_semanal_em_periodo_longo(self):
        resposta = self.client.get(
            "/api/v1/painel/dashboard/", {"data_inicio": "2026-06-01", "data_fim": "2026-09-01"}
        )
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.json()["agrupamento_serie"], "semana")
        self.assertIn("possui_dados_demonstrativos", resposta.json())

    def test_mapa_filtro_uso(self):
        from django.core.management import call_command

        call_command("loaddata", "conama_357_2005_classes_1_3", verbosity=0)
        ok = self.client.get("/api/v1/painel/mapa/", {"uso": "pesca"})
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["zonas"][0]["uso_agua"]["uso"], "pesca")
        invalido = self.client.get("/api/v1/painel/mapa/", {"uso": "mergulho"})
        self.assertEqual(invalido.status_code, 400)
