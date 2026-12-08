"""Testes dos services somente leitura do app painel (dashboard.py e mapa.py)."""

from datetime import UTC, date, datetime, timedelta

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from apps.coletas.models import StatusQualidade
from apps.coletas.services import cadastrar_coleta, excluir_coleta
from apps.core.constants import DIAS_MAX_COLETA_RECENTE
from apps.denuncias.models import CategoriaDenuncia, StatusDenuncia
from apps.denuncias.services import alterar_status, excluir_denuncia, registrar_denuncia
from apps.painel.services import (
    CHAVES_ZONA_MAPA,
    obter_dados_mapa,
    obter_dashboard,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


class DashboardServiceTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.tecnico = Operador.objects.create_user(
            email="tec.dash@aguaclara.test",
            nome="Técnico Dashboard",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.mun_cm = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.mun_ext = Municipio.objects.create(nome="Extremoz", uf="RN")
        self.zona_montante = ZonaColeta.objects.create(
            municipio=self.mun_cm,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )
        self.zona_jusante = ZonaColeta.objects.create(
            municipio=self.mun_cm,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )
        self.zona_ext = ZonaColeta.objects.create(
            municipio=self.mun_ext,
            nome="Foz",
            ordem=1,
            latitude=-5.6800,
            longitude=-35.2200,
        )

    def test_divisao_por_zero_sem_coletas_ou_apenas_sem_dados(self):
        # Banco vazio
        vazio = obter_dashboard()
        qg = vazio["qualidade_geral"]
        self.assertEqual(qg["total_coletas"], 0)
        self.assertEqual(qg["total_avaliadas"], 0)
        self.assertIsNone(qg["taxa_conformidade"])
        self.assertIsNone(qg["taxa_apenas_bom"])
        self.assertIsNone(vazio["comparacao_periodo_anterior"]["variacao_taxa_conformidade"])

        # Apenas coleta SEM_DADOS (fora do denominador)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 5, 10, 0)),
        )
        so_sem_dados = obter_dashboard()
        self.assertEqual(so_sem_dados["qualidade_geral"]["total_coletas"], 1)
        self.assertEqual(so_sem_dados["qualidade_geral"]["total_sem_dados"], 1)
        self.assertEqual(so_sem_dados["qualidade_geral"]["total_avaliadas"], 0)
        self.assertIsNone(so_sem_dados["qualidade_geral"]["taxa_conformidade"])
        self.assertIsNone(so_sem_dados["qualidade_geral"]["taxa_apenas_bom"])

    def test_conformidade_filtros_exclusao_lq_nas_medias_serie_e_comparacao_periodo(self):
        # Período anterior: 01/09/2026 a 30/09/2026 -> 1 BOM e 1 CRITICO (conformidade = 50%)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 9, 10, 9, 0)),
            parametros={"ph": 7.2, "od": 7.5},
        )
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 9, 20, 9, 0)),
            parametros={"ph": 5.0, "od": 3.0},
        )

        # Período atual: 01/10/2026 a 30/10/2026 em Ceará-Mirim
        # 1) BOM (pH 7.2, chumbo <0,01 marcado em abaixo_lq -> excluído da média!)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 5, 9, 0)),
            parametros={"ph": 7.2, "turbidez": 20.0, "chumbo_total": 0.01},
            parametros_abaixo_lq={"chumbo_total": "<0,01"},
        )
        # 2) ATENCAO (turbidez 90; chumbo exato 0.004; 01:00 UTC = 22:00 dia 09/10 Fortaleza)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=datetime(2026, 10, 10, 1, 0, tzinfo=UTC),
            parametros={"ph": 7.4, "turbidez": 90.0, "chumbo_total": 0.004},
        )
        # 3) CRITICO (fosforo 0.30 > 0.1; turbidez 130 > 100; mercurio <LD)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 15, 11, 0)),
            parametros={"fosforo_total": 0.30, "turbidez": 130.0},
            parametros_abaixo_lq={"mercurio_total": "<LD"},
        )
        # 4) SEM_DADOS (fora do denominador!)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 20, 11, 0)),
        )
        # 5) Coleta excluída (deve ser ignorada)
        c_exc = cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 22, 11, 0)),
            parametros={"ph": 4.0},
        )
        excluir_coleta(coleta=c_exc)
        # 6) Coleta em outro município (deve sair ao filtrar por município/zona)
        cadastrar_coleta(
            zona_coleta=self.zona_ext,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 12, 11, 0)),
            parametros={"ph": 4.5},
        )

        dash = obter_dashboard(
            data_inicio=date(2026, 10, 1),
            data_fim=date(2026, 10, 30),
            municipio_id=self.mun_cm.pk,
            zona_id=self.zona_montante.pk,
        )

        qg = dash["qualidade_geral"]
        self.assertEqual(qg["total_coletas"], 4)
        self.assertEqual(qg["total_avaliadas"], 3)
        self.assertEqual(qg["total_bom"], 1)
        self.assertEqual(qg["total_atencao"], 1)
        self.assertEqual(qg["total_critico"], 1)
        self.assertEqual(qg["total_sem_dados"], 1)
        # (1 BOM + 1 ATENCAO) / 3 avaliadas = 66.67% | apenas BOM = 33.33%
        self.assertAlmostEqual(qg["taxa_conformidade"], 66.67)
        self.assertAlmostEqual(qg["taxa_apenas_bom"], 33.33)
        self.assertEqual(qg["coletas_com_abaixo_lq"], 2)

        # Comparação com período anterior (50% -> 66.67% = +16.67 pp; BOM 50% -> 33.33%)
        comp = dash["comparacao_periodo_anterior"]
        self.assertTrue(comp["disponivel"])
        self.assertEqual(comp["total_avaliadas"], 2)
        self.assertAlmostEqual(comp["taxa_conformidade"], 50.0)
        self.assertAlmostEqual(comp["variacao_taxa_conformidade"], 16.67)
        self.assertAlmostEqual(comp["variacao_taxa_apenas_bom"], -16.67)

        # Médias: chumbo exclui <0,01 (média usa só o exato 0.004) e sinaliza abaixo_lq
        medias = dash["medias_parametros"]
        self.assertAlmostEqual(medias["chumbo_total"]["media"], 0.004)
        self.assertEqual(medias["chumbo_total"]["qtd_exatos"], 1)
        self.assertEqual(medias["chumbo_total"]["qtd_abaixo_lq"], 1)
        self.assertTrue(medias["chumbo_total"]["tem_valores_abaixo_lq"])

        # Mercúrio só tinha <LD -> media None, tem_valores_abaixo_lq True
        self.assertIsNone(medias["mercurio_total"]["media"])
        self.assertEqual(medias["mercurio_total"]["qtd_exatos"], 0)
        self.assertEqual(medias["mercurio_total"]["qtd_abaixo_lq"], 1)
        self.assertTrue(medias["mercurio_total"]["tem_valores_abaixo_lq"])

        # Turbidez média exata: (20 + 90 + 130) / 3 = 80.0
        self.assertAlmostEqual(medias["turbidez"]["media"], 80.0)
        self.assertFalse(medias["turbidez"]["tem_valores_abaixo_lq"])

        # Série temporal em fuso Fortaleza (01:00 UTC de 10/10 cai em 2026-10-09!)
        datas_serie = [p["data"] for p in dash["serie_evolucao"]]
        self.assertEqual(datas_serie, ["2026-10-05", "2026-10-09", "2026-10-15", "2026-10-20"])

        # Top parâmetros fora do limite
        self.assertEqual(
            dash["top_parametros_criticos"],
            [
                {"parametro": "fosforo_total", "ocorrencias": 1},
                {"parametro": "turbidez", "ocorrencias": 1},
            ],
        )

        # Sem dados no período anterior -> variações = None e medias_parametros = {}
        dash_sem_anterior = obter_dashboard(
            data_inicio=date(2026, 7, 1),
            data_fim=date(2026, 7, 30),
            zona_id=self.zona_montante.pk,
        )
        self.assertFalse(dash_sem_anterior["comparacao_periodo_anterior"]["disponivel"])
        self.assertIsNone(
            dash_sem_anterior["comparacao_periodo_anterior"]["variacao_taxa_conformidade"]
        )
        self.assertEqual(dash_sem_anterior["comparacao_periodo_anterior"]["medias_parametros"], {})
        self.assertIsNone(dash_sem_anterior["parametro_serie"])
        self.assertIsNone(dash_sem_anterior["serie_parametro"])

    def test_dashboard_serie_parametro_exclui_abaixo_lq_e_traz_medias_anteriores(self):
        # Período anterior: 01/09 a 30/09
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 9, 10, 10, 0)),
            parametros={"od": 6.0, "ph": 7.0},
        )
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 9, 20, 10, 0)),
            parametros={"od": 8.0, "ph": 7.4},
        )

        # Período atual: 01/10 a 30/10 (dia 10 tem 1 exato e 1 <LQ; dia 12 tem apenas <LQ)
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 10, 9, 0)),
            parametros={"fosforo_total": 0.04, "od": 7.0},
        )
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 10, 15, 0)),
            parametros={"fosforo_total": 0.08, "od": 7.5},
        )
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 10, 17, 0)),
            parametros={"od": 7.2},
            parametros_abaixo_lq={"fosforo_total": "<0,01"},
        )
        cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 12, 9, 0)),
            parametros={"od": 6.8},
            parametros_abaixo_lq={"fosforo_total": "<LD"},
        )

        dash = obter_dashboard(
            data_inicio=date(2026, 10, 1),
            data_fim=date(2026, 10, 30),
            zona_id=self.zona_montante.pk,
            parametro="fosforo_total",
        )

        self.assertEqual(dash["parametro_serie"], "fosforo_total")
        self.assertEqual(
            dash["serie_parametro"],
            [
                {"data": "2026-10-10", "media": 0.06, "qtd_exatos": 2, "qtd_abaixo_lq": 1},
                {"data": "2026-10-12", "media": None, "qtd_exatos": 0, "qtd_abaixo_lq": 1},
            ],
        )

        medias_ant = dash["comparacao_periodo_anterior"]["medias_parametros"]
        self.assertAlmostEqual(medias_ant["od"]["media"], 7.0)
        self.assertAlmostEqual(medias_ant["ph"]["media"], 7.2)

        from django.core.exceptions import ValidationError

        with self.assertRaises(ValidationError):
            obter_dashboard(parametro="teor_oleos_graxas")

    # --- Agrupamento da série (dia x semana) e flag demonstrativa ---

    def _coleta(self, ano, mes, dia, hora=9, minuto=0, **kwargs):
        return cadastrar_coleta(
            zona_coleta=self.zona_montante,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(ano, mes, dia, hora, minuto)),
            **kwargs,
        )

    def test_serie_diaria_quando_periodo_ate_45_dias(self):
        self._coleta(2026, 9, 2, parametros={"ph": 7.0, "od": 7.0})
        dash = obter_dashboard(data_inicio=date(2026, 9, 1), data_fim=date(2026, 10, 16))
        self.assertEqual(dash["agrupamento_serie"], "dia")
        self.assertEqual(dash["serie_evolucao"][0]["data"], "2026-09-02")

    def test_serie_semanal_quando_periodo_acima_de_45_dias(self):
        self._coleta(2026, 9, 1, parametros={"ph": 7.0, "od": 7.0})  # terça
        self._coleta(2026, 9, 3, parametros={"ph": 7.0, "od": 7.0})  # quinta
        self._coleta(2026, 9, 10, parametros={"ph": 7.0, "od": 7.0})  # quinta seguinte
        dash = obter_dashboard(data_inicio=date(2026, 8, 20), data_fim=date(2026, 11, 18))
        self.assertEqual(dash["agrupamento_serie"], "semana")
        self.assertEqual([p["data"] for p in dash["serie_evolucao"]], ["2026-08-31", "2026-09-07"])
        self.assertEqual(dash["serie_evolucao"][0]["total"], 2)

    def test_serie_semanal_sem_periodo_usa_amplitude_das_coletas(self):
        self._coleta(2026, 8, 1, parametros={"ph": 7.0, "od": 7.0})
        self._coleta(2026, 9, 30, parametros={"ph": 7.0, "od": 7.0})
        dash = obter_dashboard()
        self.assertEqual(dash["agrupamento_serie"], "semana")

    def test_serie_sem_periodo_e_poucas_coletas_e_diaria(self):
        self._coleta(2026, 9, 1, parametros={"ph": 7.0, "od": 7.0})
        self.assertEqual(obter_dashboard()["agrupamento_serie"], "dia")

    def test_serie_parametro_semanal_usa_media_dos_valores_exatos_da_semana(self):
        self._coleta(2026, 9, 1, parametros={"ph": 7.0, "od": 6.0})
        self._coleta(2026, 9, 3, parametros={"ph": 7.0, "od": 8.0})
        self._coleta(
            2026, 9, 4, parametros={"ph": 7.0, "od": 0.5}, parametros_abaixo_lq={"od": "<LQ"}
        )
        dash = obter_dashboard(
            data_inicio=date(2026, 8, 20), data_fim=date(2026, 11, 18), parametro="od"
        )
        self.assertEqual(
            dash["serie_parametro"][0],
            {"data": "2026-08-31", "media": 7.0, "qtd_exatos": 2, "qtd_abaixo_lq": 1},
        )

    def test_fronteira_semana_no_fuso_do_projeto(self):
        # Domingo 23:30 em America/Fortaleza = segunda 02:30 UTC
        self._coleta(2026, 9, 6, hora=23, minuto=30, parametros={"ph": 7.0, "od": 7.0})
        dash = obter_dashboard(data_inicio=date(2026, 8, 20), data_fim=date(2026, 11, 18))
        self.assertEqual(dash["serie_evolucao"][0]["data"], "2026-08-31")

    def test_possui_dados_demonstrativos(self):
        self.assertFalse(obter_dashboard()["possui_dados_demonstrativos"])
        self._coleta(2026, 9, 1, parametros={"ph": 7.0}, is_demonstrativo=True)
        self.assertTrue(obter_dashboard()["possui_dados_demonstrativos"])


class MapaPublicoServiceTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2"]

    def setUp(self):
        self.tecnico = Operador.objects.create_user(
            email="tec.mapa@aguaclara.test",
            nome="Técnico Mapa",
            cpf="52998224725",
            password="SenhaSegura@2026!",
        )
        self.mun_cm = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.mun_outro = Municipio.objects.create(nome="Taipu", uf="RN")

        self.zona_a = ZonaColeta.objects.create(
            municipio=self.mun_cm,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )
        self.zona_b = ZonaColeta.objects.create(
            municipio=self.mun_cm,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )
        self.zona_sem_centroide = ZonaColeta.objects.create(
            municipio=self.mun_cm,
            nome="Sem Centroide",
            ordem=3,
            latitude=None,
            longitude=None,
        )
        self.zona_outro = ZonaColeta.objects.create(
            municipio=self.mun_outro,
            nome="Centro Taipu",
            ordem=1,
            latitude=-5.6200,
            longitude=-35.6000,
        )

    def test_mapa_seleciona_coleta_mais_recente_sinaliza_desatualizada_e_sem_centroide(self):
        agora = timezone.make_aware(datetime(2026, 12, 1, 12, 0))

        # Zona A: antiga (CRITICO) + recente (BOM) + excluída ainda mais recente (deve ignorar!)
        cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=agora - timedelta(days=40),
            parametros={"ph": 4.5},
        )
        c_recente = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=agora - timedelta(days=10),
            parametros={"ph": 7.2, "od": 7.0},
        )
        c_mais_nova_excluida = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=agora - timedelta(days=1),
            parametros={"ph": 3.0},
        )
        excluir_coleta(coleta=c_mais_nova_excluida)

        # Zona B: coleta com idade > DIAS_MAX_COLETA_RECENTE (desatualizada)
        cadastrar_coleta(
            zona_coleta=self.zona_b,
            responsavel=self.tecnico,
            data_hora=agora - timedelta(days=DIAS_MAX_COLETA_RECENTE + 15),
            parametros={"fosforo_total": 0.25},
        )

        mapa = obter_dados_mapa(
            municipio_id=self.mun_cm.pk,
            modo="agua",
            parametro="ph",
            agora=agora,
        )

        self.assertEqual(mapa["modo"], "agua")
        self.assertEqual(mapa["total_coletas"], 3)
        self.assertEqual(mapa["zonas_sem_centroide"], 1)
        self.assertEqual(len(mapa["zonas"]), 3)

        por_nome = {z["nome"]: z for z in mapa["zonas"]}
        for z in mapa["zonas"]:
            self.assertEqual(set(z.keys()), CHAVES_ZONA_MAPA)
            self.assertIsNone(z["denuncias"])

        za = por_nome["Montante"]
        self.assertTrue(za["tem_centroide"])
        self.assertEqual(za["centroide"], {"latitude": -5.6210, "longitude": -35.4820})
        self.assertEqual(za["coletas"]["ultima_coleta_protocolo"], c_recente.protocolo)
        self.assertEqual(za["coletas"]["status_ultima_coleta"], StatusQualidade.BOM)
        self.assertFalse(za["coletas"]["coleta_desatualizada"])
        self.assertEqual(za["coletas"]["idade_ultima_coleta_dias"], 10)
        self.assertEqual(za["coletas"]["parametro_selecionado"]["valor"], 7.2)

        zb = por_nome["Jusante"]
        self.assertEqual(zb["coletas"]["status_ultima_coleta"], StatusQualidade.CRITICO)
        self.assertTrue(zb["coletas"]["coleta_desatualizada"])
        self.assertEqual(zb["coletas"]["parametros_fora_do_limite"], ["fosforo_total"])

        z_sem = por_nome["Sem Centroide"]
        self.assertFalse(z_sem["tem_centroide"])
        self.assertIsNone(z_sem["centroide"])
        self.assertEqual(z_sem["coletas"]["status_ultima_coleta"], StatusQualidade.SEM_DADOS)
        self.assertIsNone(z_sem["coletas"]["coleta_desatualizada"])

    def test_mapa_publico_agrega_denuncias_triadas_sem_expor_coordenadas_exatas(self):
        agora = timezone.make_aware(datetime(2026, 12, 1, 12, 0))
        lat_privada = -5.624321
        lng_privada = -35.487654

        # 1. RECEBIDA (não conta no mapa público)
        registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.DESCARTE_IRREGULAR_LIXO,
                "descricao": "Não triada",
                "local_descritivo": "Trecho Montante",
                "endereco": "Rua Privada 123",
                "latitude": lat_privada,
                "longitude": lng_privada,
            },
            agora=agora,
        )
        # 2. ARQUIVADA (não conta no mapa público)
        d_arq = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.OUTRO,
                "descricao": "Duplicada",
                "local_descritivo": "Trecho Montante",
                "latitude": lat_privada,
                "longitude": lng_privada,
            },
            agora=agora,
        )
        alterar_status(d_arq, StatusDenuncia.ARQUIVADA, self.tecnico, parecer="Duplicada")

        # 3. EM_ANALISE (conta na zona_a)
        d_analise = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": "Triada em análise",
                "local_descritivo": "Trecho Montante",
                "endereco": "Rua Secreta 777",
                "latitude": lat_privada,
                "longitude": lng_privada,
            },
            agora=agora,
        )
        alterar_status(d_analise, StatusDenuncia.EM_ANALISE, self.tecnico)

        # 4. RESOLVIDA (conta na zona_a)
        d_res = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": "Resolvida",
                "local_descritivo": "Trecho Montante",
                "latitude": lat_privada,
                "longitude": lng_privada,
            },
            agora=agora,
        )
        alterar_status(d_res, StatusDenuncia.EM_ANALISE, self.tecnico)
        alterar_status(d_res, StatusDenuncia.RESOLVIDA, self.tecnico, parecer="Corrigido")

        # 5. Excluída logicamente em EM_ANALISE (não conta!)
        d_exc = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": "Excluída",
                "local_descritivo": "Trecho Montante",
                "latitude": lat_privada,
                "longitude": lng_privada,
            },
            agora=agora,
        )
        alterar_status(d_exc, StatusDenuncia.EM_ANALISE, self.tecnico)
        excluir_denuncia(denuncia=d_exc)

        mapa = obter_dados_mapa(municipio_id=self.mun_cm.pk, modo="combinado", agora=agora)
        self.assertEqual(mapa["total_denuncias_publicas"], 2)

        por_nome = {z["nome"]: z for z in mapa["zonas"]}
        za_den = por_nome["Montante"]["denuncias"]
        self.assertEqual(za_den["total_denuncias"], 2)
        self.assertEqual(
            za_den["por_status"],
            {
                StatusDenuncia.EM_ANALISE: 1,
                StatusDenuncia.ENCAMINHADA: 0,
                StatusDenuncia.RESOLVIDA: 1,
                StatusDenuncia.SEM_MELHORA: 0,
            },
        )

        # Garantia explícita: nenhuma coordenada exata nem endereço privado da denúncia vaza
        serializado = str(mapa)
        self.assertNotIn(str(lat_privada), serializado)
        self.assertNotIn(str(lng_privada), serializado)
        self.assertNotIn("Rua Privada 123", serializado)
        self.assertNotIn("Rua Secreta 777", serializado)

        # Filtrar por RECEBIDA ou modo inválido
        mapa_recebida = obter_dados_mapa(
            municipio_id=self.mun_cm.pk,
            modo="denuncias",
            status_denuncia=StatusDenuncia.RECEBIDA,
        )
        self.assertEqual(mapa_recebida["total_denuncias_publicas"], 0)
        self.assertIsNone(mapa_recebida["zonas"][0]["coletas"])

        with self.assertRaises(ValidationError):
            obter_dados_mapa(modo="invalido")
        with self.assertRaises(ValidationError):
            obter_dados_mapa(parametro="parametro_inexistente")


class MapaUsoAguaServiceTestCase(TestCase):
    fixtures = ["conama_357_2005_classe2", "conama_357_2005_classes_1_3"]

    def setUp(self):
        self.agora = timezone.make_aware(datetime(2026, 11, 20, 12, 0))
        self.tecnico = Operador.objects.create_user(
            email="tec.uso@aguaclara.test",
            nome="Técnico Uso",
            cpf="52998224725",
            password="SenhaSegura@2026!",
        )
        municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona_com_coleta = ZonaColeta.objects.create(
            municipio=municipio, nome="Montante", ordem=1, latitude=-5.62, longitude=-35.48
        )
        self.zona_sem_coleta = ZonaColeta.objects.create(
            municipio=municipio, nome="Jusante", ordem=2, latitude=-5.65, longitude=-35.36
        )

    def _coleta_conforme(self, dias_atras: int):
        cadastrar_coleta(
            zona_coleta=self.zona_com_coleta,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=dias_atras),
            parametros={"od": 7.0, "ph": 7.0, "turbidez": 10.0},
        )

    def _zona(self, dados, zona):
        return next(z for z in dados["zonas"] if z["zona_id"] == zona.pk)

    def test_mapa_uso_pesca_verde_para_coleta_recente_conforme(self):
        self._coleta_conforme(dias_atras=5)
        dados = obter_dados_mapa(uso="pesca", agora=self.agora)
        uso = self._zona(dados, self.zona_com_coleta)["uso_agua"]
        self.assertEqual(dados["uso"], "pesca")
        self.assertEqual(uso["uso"], "pesca")
        self.assertEqual(uso["status"], "VERDE")

    def test_mapa_uso_zona_sem_coleta_retorna_sem_dados(self):
        dados = obter_dados_mapa(uso="pesca", agora=self.agora)
        self.assertEqual(self._zona(dados, self.zona_sem_coleta)["uso_agua"]["status"], "SEM_DADOS")

    def test_mapa_uso_coleta_com_mais_de_90_dias_nunca_verde(self):
        self._coleta_conforme(dias_atras=DIAS_MAX_COLETA_RECENTE + 1)
        dados = obter_dados_mapa(uso="pesca", agora=self.agora)
        self.assertEqual(self._zona(dados, self.zona_com_coleta)["uso_agua"]["status"], "SEM_DADOS")

    def test_mapa_sem_uso_mantem_uso_agua_nulo(self):
        self._coleta_conforme(dias_atras=5)
        dados = obter_dados_mapa(agora=self.agora)
        self.assertIsNone(dados["uso"])
        self.assertTrue(all(z["uso_agua"] is None for z in dados["zonas"]))

    def test_mapa_modo_denuncias_ignora_uso(self):
        dados = obter_dados_mapa(modo="denuncias", uso="pesca", agora=self.agora)
        self.assertTrue(all(z["uso_agua"] is None for z in dados["zonas"]))

    def test_mapa_uso_invalido_levanta_validation_error(self):
        with self.assertRaises(ValidationError):
            obter_dados_mapa(uso="mergulho", agora=self.agora)

    def test_mapa_possui_dados_demonstrativos(self):
        self.assertFalse(obter_dados_mapa(agora=self.agora)["possui_dados_demonstrativos"])
        cadastrar_coleta(
            zona_coleta=self.zona_sem_coleta,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=2),
            parametros={"od": 7.0},
            is_demonstrativo=True,
        )
        self.assertTrue(obter_dados_mapa(agora=self.agora)["possui_dados_demonstrativos"])

    def test_mapa_uso_informa_data_e_protocolo_da_coleta_avaliada(self):
        self._coleta_conforme(dias_atras=5)
        dados = obter_dados_mapa(uso="pesca", agora=self.agora)
        uso = self._zona(dados, self.zona_com_coleta)["uso_agua"]
        self.assertEqual(uso["coleta_data_hora"], self.agora - timedelta(days=5))
        self.assertTrue(uso["coleta_protocolo"])
        self.assertIsNone(self._zona(dados, self.zona_sem_coleta)["uso_agua"]["coleta_data_hora"])

    def test_mapa_demonstrativo_segue_as_coletas_e_nao_a_zona(self):
        self.zona_com_coleta.is_demonstrativo = True
        self.zona_com_coleta.save(update_fields=["is_demonstrativo"])
        cadastrar_coleta(
            zona_coleta=self.zona_com_coleta,
            responsavel=self.tecnico,
            data_hora=self.agora - timedelta(days=3),
            parametros={"od": 7.0},
        )
        self.assertFalse(obter_dados_mapa(agora=self.agora)["possui_dados_demonstrativos"])
