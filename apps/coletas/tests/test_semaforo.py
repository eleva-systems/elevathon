"""Testes da fixture CONAMA Classes 1/3, RegraUsoAgua, service e endpoints do semáforo."""

from datetime import datetime, timedelta

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.coletas.models import ClasseConama, LimiteReferencia, RegraUsoAgua
from apps.coletas.services import (
    AVISO_INDICATIVO_SEMAFORO,
    SEMAFORO_AMARELO,
    SEMAFORO_SEM_DADOS,
    SEMAFORO_VERDE,
    SEMAFORO_VERMELHO,
    avaliar_semaforo_zona,
    avaliar_todos_usos_coleta,
    avaliar_uso_agua,
    cadastrar_coleta,
    excluir_coleta,
)
from apps.core.constants import DIAS_MAX_COLETA_RECENTE, MUNICIPIOS_BACIA_CEARA_MIRIM
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


class FixtureClasses1E3TestCase(TestCase):
    def test_fixtures_todas_as_classes_idempotentes_e_faixas_amoniacal_continuas(self):
        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)
        call_command("loaddata", "conama_357_2005_classes_1_3", verbosity=0)
        call_command("loaddata", "conama_357_2005_classes_1_3", verbosity=0)

        self.assertEqual(len(MUNICIPIOS_BACIA_CEARA_MIRIM), 16)
        self.assertEqual(LimiteReferencia.objects.count(), 60)
        self.assertEqual(RegraUsoAgua.objects.count(), 4)
        self.assertEqual(
            set(RegraUsoAgua.objects.values_list("codigo", flat=True)),
            {"banho", "hortalica_crua", "pesca", "dessedentacao"},
        )

        # Garante partição sem lacunas e sem sobreposição em todas as 3 classes
        for classe in (
            ClasseConama.CLASSE_1,
            ClasseConama.CLASSE_2,
            ClasseConama.CLASSE_3,
        ):
            faixas = list(
                LimiteReferencia.objects.filter(
                    parametro="nitrogenio_amoniacal",
                    classe_conama=classe,
                )
            )
            self.assertEqual(len(faixas), 4)
            faixas.sort(key=lambda f: float("-inf") if f.condicao_min is None else f.condicao_min)
            self.assertIsNone(faixas[0].condicao_min)
            self.assertIsNone(faixas[-1].condicao_max)
            for atual, proxima in zip(faixas, faixas[1:], strict=False):
                self.assertEqual(atual.condicao_max, proxima.condicao_min)


class SemaforoUsoAguaTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2", "conama_357_2005_classes_1_3"]

    def setUp(self):
        self.client = APIClient()
        self.tecnico = Operador.objects.create_user(
            email="tec.sem@aguaclara.test",
            nome="Técnico Semáforo",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(
            nome="Ceará-Mirim",
            uf="RN",
            codigo_ibge="2402600",
        )
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Centro",
            ordem=1,
            latitude=-5.6345,
            longitude=-35.4255,
        )
        self.zona_vazia = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )
        self.agora = timezone.make_aware(datetime(2026, 12, 8, 10, 0))

    def test_quatro_usos_e_mesmo_trecho_vermelho_banho_verde_ou_amarelo_dessedentacao(self):
        # Coleta com coliformes=1500:
        # - hortalica_crua (Classe 1, < 200) -> VERMELHO
        # - banho (Classe 2, < 1000) -> VERMELHO
        # - pesca (Classe 3, OD >= 4, pH 6..9, turbidez <= 100) -> VERDE (coliformes < 2500)
        # - dessedentacao (Classe 3, coliformes < 2500, OD >= 4, pH 6..9) -> VERDE
        coleta_verde_c3 = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=5),
            parametros={
                "coliformes_termotolerantes": 1500,
                "ph": 7.2,
                "od": 6.5,
                "turbidez": 20.0,
            },
        )

        res_hort = avaliar_uso_agua(coleta_verde_c3, "hortalica_crua", agora=self.agora)
        res_banho = avaliar_uso_agua(coleta_verde_c3, "banho", agora=self.agora)
        res_pesca = avaliar_uso_agua(coleta_verde_c3, "pesca", agora=self.agora)
        res_dess = avaliar_uso_agua(coleta_verde_c3, "dessedentacao", agora=self.agora)

        self.assertEqual(res_hort["status"], SEMAFORO_VERMELHO)
        self.assertEqual(res_banho["status"], SEMAFORO_VERMELHO)
        self.assertEqual(res_pesca["status"], SEMAFORO_VERDE)
        self.assertEqual(res_dess["status"], SEMAFORO_VERDE)
        self.assertEqual(res_dess["aviso"], AVISO_INDICATIVO_SEMAFORO)
        self.assertEqual(res_dess["idade_coleta_dias"], 5)
        self.assertFalse(res_dess["coleta_desatualizada"])

        # Coliformes=2200 -> VERMELHO para banho (Classe 2) e AMARELO para dessedentação (Classe 3)
        coleta_amarelo_c3 = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=2),
            parametros={
                "coliformes_termotolerantes": 2200,
                "ph": 7.2,
                "od": 6.5,
                "turbidez": 20.0,
            },
        )
        self.assertEqual(
            avaliar_uso_agua(coleta_amarelo_c3, "banho", agora=self.agora)["status"],
            SEMAFORO_VERMELHO,
        )
        self.assertEqual(
            avaliar_uso_agua(coleta_amarelo_c3, "dessedentacao", agora=self.agora)["status"],
            SEMAFORO_AMARELO,
        )

        # Todos os 4 usos em lote
        todos = avaliar_todos_usos_coleta(coleta_verde_c3, agora=self.agora)
        self.assertEqual(len(todos["usos"]), 4)
        self.assertEqual(todos["coleta_protocolo"], coleta_verde_c3.protocolo)

    def test_coleta_antiga_retorna_sem_dados_nunca_verde(self):
        coleta_antiga = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=DIAS_MAX_COLETA_RECENTE + 1),
            parametros={
                "coliformes_termotolerantes": 10,
                "ph": 7.2,
                "od": 8.0,
                "turbidez": 5.0,
            },
        )

        res = avaliar_uso_agua(coleta_antiga, "banho", agora=self.agora)
        self.assertEqual(res["status"], SEMAFORO_SEM_DADOS)
        self.assertTrue(res["coleta_desatualizada"])
        self.assertEqual(res["idade_coleta_dias"], DIAS_MAX_COLETA_RECENTE + 1)
        self.assertIn("antiga", res["motivo"].lower())

    def test_parametro_obrigatorio_ausente_ou_nao_conclusivo_retorna_sem_dados(self):
        # Sem turbidez (obrigatório em banho e pesca), mas completo em hortaliça e dessedentação
        coleta_sem_turbidez = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=3),
            parametros={
                "coliformes_termotolerantes": 50,
                "ph": 7.2,
                "od": 7.5,
            },
        )
        res_banho = avaliar_uso_agua(coleta_sem_turbidez, "banho", agora=self.agora)
        self.assertEqual(res_banho["status"], SEMAFORO_SEM_DADOS)
        self.assertEqual(res_banho["parametros_obrigatorios_faltantes"], ["turbidez"])

        res_hort = avaliar_uso_agua(coleta_sem_turbidez, "hortalica_crua", agora=self.agora)
        self.assertEqual(res_hort["status"], SEMAFORO_VERDE)

        # Parâmetro obrigatório com <LD sem número -> NAO_CONCLUSIVO -> SEM_DADOS
        coleta_ld = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=3),
            parametros={"ph": 7.2, "turbidez": 10.0},
            parametros_abaixo_lq={"coliformes_termotolerantes": "<LD"},
        )
        res_ld = avaliar_uso_agua(coleta_ld, "banho", agora=self.agora)
        self.assertEqual(res_ld["status"], SEMAFORO_SEM_DADOS)
        self.assertEqual(
            res_ld["parametros_obrigatorios_faltantes"], ["coliformes_termotolerantes"]
        )

    def test_semaforo_por_zona_ignora_coleta_excluida_e_endpoints_publicos(self):
        # Zona sem coletas -> SEM_DADOS em todos os 4 usos
        sem_coleta = avaliar_semaforo_zona(self.zona_vazia, agora=self.agora)
        self.assertIsNone(sem_coleta["coleta_protocolo"])
        self.assertEqual(len(sem_coleta["usos"]), 4)
        self.assertTrue(all(u["status"] == SEMAFORO_SEM_DADOS for u in sem_coleta["usos"]))

        # Coleta ativa + coleta mais nova excluída (deve usar a ativa!)
        c_ativa = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.now() - timedelta(days=2),
            parametros={
                "coliformes_termotolerantes": 50,
                "ph": 7.2,
                "od": 7.5,
                "turbidez": 10.0,
            },
        )
        c_excluida = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.now() - timedelta(days=1),
            parametros={"ph": 3.0},
        )
        excluir_coleta(coleta=c_excluida)

        # Endpoints públicos (AllowAny, sem autenticação)
        resp_coleta = self.client.get(f"/api/v1/coletas/{c_ativa.protocolo}/semaforo/")
        self.assertEqual(resp_coleta.status_code, 200)
        self.assertEqual(len(resp_coleta.json()["usos"]), 4)
        self.assertTrue(all(u["status"] == SEMAFORO_VERDE for u in resp_coleta.json()["usos"]))

        resp_uso = self.client.get(f"/api/v1/coletas/{c_ativa.protocolo}/semaforo/?uso=banho")
        self.assertEqual(resp_uso.status_code, 200)
        self.assertEqual(resp_uso.json()["uso"], "banho")
        self.assertEqual(resp_uso.json()["status"], SEMAFORO_VERDE)

        resp_zona = self.client.get(f"/api/v1/coletas/zonas/{self.zona.pk}/semaforo/?uso=pesca")
        self.assertEqual(resp_zona.status_code, 200)
        self.assertEqual(resp_zona.json()["coleta_protocolo"], c_ativa.protocolo)
        self.assertEqual(resp_zona.json()["usos"][0]["status"], SEMAFORO_VERDE)

        # Uso inválido -> 400; zona/protocolo inexistente -> 404
        self.assertEqual(
            self.client.get(
                f"/api/v1/coletas/{c_ativa.protocolo}/semaforo/?uso=invalido"
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.get("/api/v1/coletas/COL-9999/semaforo/").status_code,
            404,
        )
        self.assertEqual(
            self.client.get("/api/v1/coletas/zonas/9999/semaforo/").status_code,
            404,
        )

        with self.assertRaises(ValidationError):
            avaliar_uso_agua(c_ativa, "uso_desconhecido")
