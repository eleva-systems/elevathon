"""Testes da fixture CONAMA 357/2005 Classe 2, do service qualidade.py e do caso BOQ01."""

from datetime import datetime

from django.core.management import call_command
from django.test import TestCase
from django.utils import timezone

from apps.coletas.models import ClasseConama, LimiteReferencia, StatusQualidade
from apps.coletas.services import (
    STATUS_NAO_CONCLUSIVO,
    avaliar_qualidade_coleta,
    cadastrar_coleta,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


class FixtureConamaClasse2TestCase(TestCase):
    def test_fixture_idempotente_e_faixas_nitrogenio_amoniacal_sem_sobreposicao_nem_lacunas(self):
        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)
        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)

        self.assertEqual(LimiteReferencia.objects.count(), 20)
        self.assertEqual(
            LimiteReferencia.objects.exclude(classe_conama=ClasseConama.CLASSE_2).count(),
            0,
        )

        # Parâmetros sem limite em água doce não entram na fixture
        for sem_limite in (
            "temperatura_amostra",
            "nitrogenio_total",
            "solidos_totais",
            "cot",
            "salinidade",
        ):
            self.assertFalse(LimiteReferencia.objects.filter(parametro=sem_limite).exists())

        # Valida partição contínua e disjunta das faixas de pH do nitrogênio amoniacal
        faixas = list(
            LimiteReferencia.objects.filter(
                parametro="nitrogenio_amoniacal",
                classe_conama=ClasseConama.CLASSE_2,
            )
        )
        self.assertEqual(len(faixas), 4)

        # Ordena garantindo faixa aberta inferior primeiro e aberta superior por último
        faixas.sort(key=lambda f: float("-inf") if f.condicao_min is None else f.condicao_min)
        self.assertIsNone(faixas[0].condicao_min)
        self.assertIsNone(faixas[-1].condicao_max)

        for atual, proxima in zip(faixas, faixas[1:], strict=False):
            self.assertIsNotNone(atual.condicao_max)
            self.assertIsNotNone(proxima.condicao_min)
            # Sem lacunas e sem sobreposição: (<= atual.max) casa exatamente com (> proxima.min)
            self.assertEqual(atual.condicao_max, proxima.condicao_min)

        # Varredura de pontos críticos de pH: cada valor cai em EXATAMENTE UMA faixa
        for ph_teste in (0.0, 5.5, 7.49, 7.5, 7.5001, 8.0, 8.0001, 8.5, 8.5001, 14.0):
            correspondentes = [
                f
                for f in faixas
                if (f.condicao_min is None or ph_teste > f.condicao_min)
                and (f.condicao_max is None or ph_teste <= f.condicao_max)
            ]
            self.assertEqual(
                len(correspondentes),
                1,
                f"pH {ph_teste} deveria corresponder a exatamente 1 faixa, achou {correspondentes}",
            )


class QualidadeServiceTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.operador = Operador.objects.create_user(
            email="tec.qual@aguaclara.test",
            nome="Técnico Qualidade",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Centro",
            ordem=1,
            latitude=-5.6345,
            longitude=-35.4255,
        )
        self.agora = timezone.make_aware(datetime(2026, 10, 10, 9, 0))

    def _coleta(self, parametros=None, abaixo_lq=None):
        return cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.operador,
            data_hora=self.agora,
            parametros=parametros,
            parametros_abaixo_lq=abaixo_lq,
        )

    def test_margens_de_atencao_unilateral_superior_inferior_bilateral_e_estrita(self):
        # 1. Unilateral superior: turbidez <= 100 (margem 20% -> atenção > 80)
        self.assertEqual(self._coleta({"turbidez": 80.0}).status_qualidade, StatusQualidade.BOM)
        self.assertEqual(self._coleta({"turbidez": 80.1}).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(
            self._coleta({"turbidez": 100.0}).status_qualidade, StatusQualidade.ATENCAO
        )
        self.assertEqual(
            self._coleta({"turbidez": 100.1}).status_qualidade, StatusQualidade.CRITICO
        )

        # 2. Unilateral inferior: OD >= 5,0 (margem 20% -> atenção < 6,0)
        self.assertEqual(self._coleta({"od": 6.0}).status_qualidade, StatusQualidade.BOM)
        self.assertEqual(self._coleta({"od": 5.99}).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(self._coleta({"od": 5.0}).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(self._coleta({"od": 4.99}).status_qualidade, StatusQualidade.CRITICO)

        # 3. Faixa bilateral: pH 6,0 a 9,0 (amplitude 3,0 * 20% = 0,6 -> BOM em [6,6; 8,4])
        self.assertEqual(self._coleta({"ph": 6.6}).status_qualidade, StatusQualidade.BOM)
        self.assertEqual(self._coleta({"ph": 8.4}).status_qualidade, StatusQualidade.BOM)
        self.assertEqual(self._coleta({"ph": 6.59}).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(self._coleta({"ph": 8.41}).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(self._coleta({"ph": 5.99}).status_qualidade, StatusQualidade.CRITICO)
        self.assertEqual(self._coleta({"ph": 9.01}).status_qualidade, StatusQualidade.CRITICO)

        # 4. Desigualdade estrita: coliformes < 1000 (1000 já é CRITICO)
        self.assertEqual(
            self._coleta({"coliformes_termotolerantes": 800}).status_qualidade,
            StatusQualidade.BOM,
        )
        self.assertEqual(
            self._coleta({"coliformes_termotolerantes": 999}).status_qualidade,
            StatusQualidade.ATENCAO,
        )
        self.assertEqual(
            self._coleta({"coliformes_termotolerantes": 1000}).status_qualidade,
            StatusQualidade.CRITICO,
        )

        # 5. Booleano: óleos e graxas
        self.assertEqual(
            self._coleta({"teor_oleos_graxas": False}).status_qualidade,
            StatusQualidade.BOM,
        )
        self.assertEqual(
            self._coleta({"teor_oleos_graxas": True}).status_qualidade,
            StatusQualidade.CRITICO,
        )

    def test_nitrogenio_amoniacal_sem_ph_avaliavel_fica_nao_conclusivo(self):
        # Sem pH
        c_sem_ph = self._coleta({"nitrogenio_amoniacal": 0.10})
        res = avaliar_qualidade_coleta(c_sem_ph)
        self.assertEqual(res["status"], StatusQualidade.SEM_DADOS)
        self.assertEqual(res["parametros_avaliados"], 0)
        self.assertEqual(res["parametros_nao_conclusivos"], ["nitrogenio_amoniacal"])
        self.assertEqual(
            res["detalhes"]["nitrogenio_amoniacal"]["status"],
            STATUS_NAO_CONCLUSIVO,
        )

        # Com pH marcado em parametros_abaixo_lq (não avaliável)
        c_ph_lq = self._coleta(
            {"ph": 7.0, "nitrogenio_amoniacal": 0.10},
            abaixo_lq={"ph": "<7,0"},
        )
        res_lq = avaliar_qualidade_coleta(c_ph_lq)
        self.assertIn("nitrogenio_amoniacal", res_lq["parametros_nao_conclusivos"])

        # Com pH avaliável em faixa alta (> 8,5 -> limite 0,5 mg N/L)
        c_ph_alto = self._coleta({"ph": 8.6, "nitrogenio_amoniacal": 0.6})
        res_alto = avaliar_qualidade_coleta(c_ph_alto)
        self.assertEqual(res_alto["status"], StatusQualidade.CRITICO)
        self.assertEqual(res_alto["detalhes"]["nitrogenio_amoniacal"]["limite"]["maximo"], 0.5)

    def test_valores_ld_e_lq_abaixo_e_acima_do_limite(self):
        # chumbo_total limite = 0,01 | cobre_dissolvido limite = 0,009 | mercurio_total = 0,0002
        coleta = self._coleta(
            {
                "chumbo_total": 0.01,  # <0,01 -> LQ <= limite -> BOM (não ATENCAO)
                "cobre_dissolvido": 0.05,  # <0,05 -> LQ > limite -> NAO_CONCLUSIVO
                "mercurio_total": None,  # <LD sem número -> NAO_CONCLUSIVO
            },
            abaixo_lq={
                "chumbo_total": "<0,01",
                "cobre_dissolvido": "<0,05",
                "mercurio_total": "<LD",
            },
        )
        res = avaliar_qualidade_coleta(coleta)
        self.assertEqual(res["status"], StatusQualidade.BOM)
        self.assertEqual(res["parametros_avaliados"], 1)
        self.assertEqual(res["detalhes"]["chumbo_total"]["status"], StatusQualidade.BOM)
        self.assertEqual(
            res["detalhes"]["cobre_dissolvido"]["status"],
            STATUS_NAO_CONCLUSIVO,
        )
        self.assertEqual(
            res["detalhes"]["mercurio_total"]["status"],
            STATUS_NAO_CONCLUSIVO,
        )
        self.assertEqual(
            set(res["parametros_nao_conclusivos"]),
            {"cobre_dissolvido", "mercurio_total"},
        )

    def test_salinidade_acima_de_05_nao_avaliada_e_parametros_sem_limite_nao_entram(self):
        # Salinidade > 0,5‰: água salobra/salina fora do escopo v1
        c_salobra = self._coleta({"salinidade": 0.51, "ph": 7.2, "od": 8.0})
        res_salobra = avaliar_qualidade_coleta(c_salobra)
        self.assertEqual(res_salobra["status"], StatusQualidade.SEM_DADOS)
        self.assertTrue(res_salobra["salinidade_fora_escopo"])
        self.assertEqual(res_salobra["parametros_avaliados"], 0)
        self.assertIn("salobra", res_salobra["motivo"])
        self.assertIn("0.5", res_salobra["motivo"])

        # Salinidade = 0,5‰ (borda) e nula são avaliadas normalmente como água doce
        self.assertEqual(
            self._coleta({"salinidade": 0.5, "ph": 7.2}).status_qualidade,
            StatusQualidade.BOM,
        )

        # Somente parâmetros sem limite em água doce -> SEM_DADOS
        c_sem_limite = self._coleta(
            {
                "temperatura_amostra": 27.0,
                "nitrogenio_total": 4.0,
                "solidos_totais": 348.0,
                "cot": 2.5,
            }
        )
        res_sem = avaliar_qualidade_coleta(c_sem_limite)
        self.assertEqual(res_sem["status"], StatusQualidade.SEM_DADOS)
        self.assertEqual(res_sem["parametros_avaliados"], 0)

    def test_caso_referencia_boq01_lagoa_do_boqueirao(self):
        """Caso de referência real BOQ01 (Lagoa do Boqueirão, set/2016).

        Diferença em relação ao relatório original:
        - O relatório classifica a amostra BOQ01 com IQA = 84 ("Bom"), porque o IQA é um
          índice composto ponderado que dilui a excedência isolada de fósforo total.
        - Nosso `status_qualidade` verifica conformidade normativa por pior parâmetro contra
          a CONAMA 357/2005 (Classe 2, ambiente lótico para fósforo <= 0,1 mg P/L): como
          `fosforo_total = 0,30 > 0,1`, o status resultante é `CRITICO`, com todos os demais
          7 parâmetros avaliáveis dentro do limite e os 7 metais (<LD) marcados como não
          conclusivos.
        """
        metais_ld = {
            "cobre_dissolvido": "<LD",
            "chumbo_total": "<LD",
            "zinco_total": "<LD",
            "niquel_total": "<LD",
            "mercurio_total": "<LD",
            "cadmio_total": "<LD",
            "cromo_total": "<LD",
        }
        boq01 = self._coleta(
            parametros={
                "temperatura_amostra": 27.0,
                "ph": 8.1,
                "od": 7.7,
                "dbo": 1.4,
                "coliformes_termotolerantes": 2,
                "nitrogenio_total": 4.0,
                "fosforo_total": 0.30,
                "solidos_totais": 348.0,
                "turbidez": 3.8,
                "clorofila": 0.48,
                "salinidade": 0.234,
                "nitrogenio_amoniacal": 0.10,
            },
            abaixo_lq=metais_ld,
        )

        res = avaliar_qualidade_coleta(boq01)
        self.assertEqual(boq01.status_qualidade, StatusQualidade.CRITICO)
        self.assertEqual(res["status"], StatusQualidade.CRITICO)
        self.assertFalse(res["salinidade_fora_escopo"])
        self.assertEqual(res["parametros_avaliados"], 8)
        self.assertEqual(res["parametros_fora_do_limite"], ["fosforo_total"])
        self.assertEqual(res["parametros_em_atencao"], [])
        self.assertEqual(set(res["parametros_nao_conclusivos"]), set(metais_ld.keys()))

        # Fósforo total: 0,30 / 0,10 = 3,0
        det_fosforo = res["detalhes"]["fosforo_total"]
        self.assertEqual(det_fosforo["status"], StatusQualidade.CRITICO)
        self.assertAlmostEqual(det_fosforo["razao"], 3.0)

        # Nitrogênio amoniacal com pH 8,1 cai na faixa (8,0 < pH <= 8,5 -> limite 1,0)
        det_amonia = res["detalhes"]["nitrogenio_amoniacal"]
        self.assertEqual(det_amonia["status"], StatusQualidade.BOM)
        self.assertEqual(det_amonia["limite"]["maximo"], 1.0)
        self.assertAlmostEqual(det_amonia["razao"], 0.1)

        # Parâmetros sem limite em água doce não aparecem em detalhes
        for ignorado in ("temperatura_amostra", "nitrogenio_total", "solidos_totais"):
            self.assertNotIn(ignorado, res["detalhes"])
