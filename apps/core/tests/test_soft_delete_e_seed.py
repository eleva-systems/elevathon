"""Testes de SoftDeleteManager, unicidade entre excluídos e idempotência do seed_demo."""

import json
from pathlib import Path

from django.core.management import call_command
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.utils import timezone

from apps.coletas.models import (
    ClasseConama,
    Coleta,
    LimiteReferencia,
    RegraUsoAgua,
    StatusQualidade,
)
from apps.coletas.services import avaliar_semaforo_zona, calcular_status_qualidade
from apps.core.constants import DIAS_MAX_COLETA_RECENTE
from apps.denuncias.models import CategoriaDenuncia, Denuncia, HistoricoStatus
from apps.denuncias.services import obter_estatisticas_publicas
from apps.territorio.models import Municipio, ZonaColeta
from apps.territorio.services.localizacao import distancia_haversine_km
from apps.usuarios.models import Operador


class SoftDeleteEUnicidadeTestCase(TestCase):
    def setUp(self):
        self.operador = Operador.objects.create_user(
            email="tec@exemplo.com",
            nome="Técnico Teste",
            cpf="11144477735",
            password="SenhaForte@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Zona Teste",
            ordem=1,
            latitude=-5.63,
            longitude=-35.42,
        )

    def test_soft_delete_oculta_no_manager_padrao_e_preserva_fk_historica(self):
        coleta = Coleta.objects.create(
            protocolo="COL-0001",
            zona_coleta=self.zona,
            responsavel=self.operador,
            data_hora=timezone.now(),
        )
        denuncia = Denuncia.objects.create(
            protocolo="DEN-2026-0001",
            categoria=CategoriaDenuncia.OUTRO,
            descricao="Relato teste",
            local_descritivo="Trecho teste",
            zona_coleta=self.zona,
            coleta_referencia=coleta,
        )

        self.operador.is_excluido = True
        self.operador.is_active = False
        self.operador.save()

        self.assertEqual(Operador.objects.count(), 0)
        self.assertEqual(Operador.todos_objetos.count(), 1)

        # FK histórica em Coleta continua resolvendo o responsável excluído sem erro
        coleta_recarregada = Coleta.objects.get(pk=coleta.pk)
        self.assertEqual(coleta_recarregada.responsavel.nome, "Técnico Teste")

        # Soft delete em Coleta e Denuncia
        coleta.is_excluido = True
        coleta.save()
        self.assertEqual(Coleta.objects.count(), 0)
        self.assertEqual(Coleta.todos_objetos.count(), 1)

        denuncia_recarregada = Denuncia.objects.get(pk=denuncia.pk)
        self.assertTrue(denuncia_recarregada.coleta_referencia.is_excluido)

        denuncia.is_excluido = True
        denuncia.save()
        self.assertEqual(Denuncia.objects.count(), 0)
        self.assertEqual(Denuncia.todos_objetos.count(), 1)

    def test_email_e_cpf_unicos_mesmo_entre_excluidos(self):
        self.operador.is_excluido = True
        self.operador.save()

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Operador.objects.create_user(
                    email="tec@exemplo.com",
                    nome="Duplicado Email",
                    cpf="52998224725",
                    password="SenhaForte@2026!",
                )

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Operador.objects.create_user(
                    email="outro@exemplo.com",
                    nome="Duplicado CPF",
                    cpf="11144477735",
                    password="SenhaForte@2026!",
                )


class SeedDemoTestCase(TestCase):
    def test_seed_demo_e_idempotente_e_marca_dados_demonstrativos(self):
        call_command("seed_demo", verbosity=0)

        self.assertEqual(Operador.objects.count(), 2)
        self.assertEqual(Municipio.objects.count(), 3)
        self.assertEqual(ZonaColeta.objects.count(), 3)
        self.assertEqual(Coleta.objects.count(), 39)
        self.assertEqual(Denuncia.objects.count(), 6)
        self.assertGreaterEqual(HistoricoStatus.objects.count(), 6)
        self.assertEqual(LimiteReferencia.objects.count(), 60)
        self.assertEqual(
            LimiteReferencia.objects.filter(classe_conama=ClasseConama.CLASSE_1).count(),
            20,
        )
        self.assertEqual(
            LimiteReferencia.objects.filter(classe_conama=ClasseConama.CLASSE_2).count(),
            20,
        )
        self.assertEqual(
            LimiteReferencia.objects.filter(classe_conama=ClasseConama.CLASSE_3).count(),
            20,
        )
        self.assertEqual(RegraUsoAgua.objects.count(), 4)

        # Toda coleta da seed deve refletir exatamente o cálculo do service qualidade.py
        statuses_encontrados = set()
        for coleta in Coleta.objects.all():
            self.assertEqual(coleta.status_qualidade, calcular_status_qualidade(coleta))
            statuses_encontrados.add(coleta.status_qualidade)
        self.assertEqual(
            statuses_encontrados,
            {
                StatusQualidade.BOM,
                StatusQualidade.ATENCAO,
                StatusQualidade.CRITICO,
                StatusQualidade.SEM_DADOS,
            },
        )

        municipio = Municipio.objects.get(codigo_ibge="2402600")
        self.assertEqual(municipio.nome, "Ceará-Mirim")
        self.assertTrue(municipio.is_demonstrativo)
        for zona in ZonaColeta.objects.all():
            self.assertIsNotNone(zona.latitude)
            self.assertIsNotNone(zona.longitude)
        self.assertTrue(all(c.is_demonstrativo for c in Coleta.objects.all()))
        self.assertTrue(all(d.is_demonstrativo for d in Denuncia.objects.all()))

        # Segunda execução não deve duplicar nada
        call_command("seed_demo", verbosity=0)
        self.assertEqual(Operador.objects.count(), 2)
        self.assertEqual(ZonaColeta.objects.count(), 3)
        self.assertEqual(Coleta.objects.count(), 39)
        self.assertEqual(Denuncia.objects.count(), 6)
        self.assertEqual(LimiteReferencia.objects.count(), 60)
        self.assertEqual(RegraUsoAgua.objects.count(), 4)


class SeedDemoNarrativaTestCase(TestCase):
    """Narrativa do pitch: Montante bom, Centro em atenção na pesca, Jusante crítico para banho."""

    def setUp(self):
        call_command("seed_demo", verbosity=0)
        self.zonas = {
            z.ordem: z for z in ZonaColeta.objects.all()
        }  # 1 = Montante, 2 = Centro, 3 = Jusante

    def _uso(self, ordem: int, uso: str) -> str:
        return avaliar_semaforo_zona(self.zonas[ordem], uso=uso)["usos"][0]["status"]

    def _ultima(self, ordem: int) -> Coleta:
        return Coleta.objects.filter(zona_coleta=self.zonas[ordem]).order_by("-data_hora").first()

    def test_seed_coletas_dentro_de_90_dias(self):
        agora = timezone.now()
        idades = [(agora - c.data_hora).days for c in Coleta.objects.all()]
        self.assertLessEqual(max(idades), DIAS_MAX_COLETA_RECENTE)

    def test_seed_uma_coleta_por_semana_por_zona(self):
        for zona in self.zonas.values():
            self.assertEqual(Coleta.objects.filter(zona_coleta=zona).count(), 13)

    def test_seed_narrativa_semaforo(self):
        self.assertEqual(self._uso(1, "pesca"), "VERDE")
        self.assertEqual(self._uso(1, "banho"), "VERDE")
        self.assertEqual(self._uso(1, "hortalica_crua"), "VERDE")
        self.assertEqual(self._uso(2, "pesca"), "AMARELO")
        self.assertEqual(self._uso(2, "hortalica_crua"), "VERMELHO")
        self.assertEqual(self._uso(3, "banho"), "VERMELHO")
        self.assertEqual(self._uso(3, "dessedentacao"), "VERDE")

    def test_seed_status_geral_gradiente(self):
        self.assertEqual(self._ultima(1).status_qualidade, StatusQualidade.BOM)
        self.assertEqual(self._ultima(2).status_qualidade, StatusQualidade.ATENCAO)
        self.assertEqual(self._ultima(3).status_qualidade, StatusQualidade.CRITICO)

    def test_seed_caso_resolvido_antes_depois(self):
        casos = obter_estatisticas_publicas()["casos_resolvidos_antes_depois"]
        self.assertEqual(len(casos), 1)
        caso = casos[0]
        self.assertEqual(caso["coleta_referencia"]["status_qualidade"], StatusQualidade.CRITICO)
        self.assertNotEqual(caso["coleta_verificacao"]["status_qualidade"], StatusQualidade.CRITICO)
        self.assertEqual(caso["zona"], self.zonas[2].nome)


class SeedDemoTrechosNoRioTestCase(TestCase):
    """Os trechos ficam sobre o traçado do rio, nos pontos de coleta do IGARN."""

    TRACADO = Path(__file__).resolve().parents[3] / "frontend/public/geo/rio-ceara-mirim.geojson"

    def setUp(self):
        call_command("seed_demo", verbosity=0)
        self.zonas = {z.ordem: z for z in ZonaColeta.objects.select_related("municipio")}

    def test_cada_trecho_fica_no_municipio_do_ponto_igarn(self):
        self.assertEqual(self.zonas[1].municipio.codigo_ibge, "2410108")  # Poço Branco
        self.assertEqual(self.zonas[2].municipio.codigo_ibge, "2413904")  # Taipu
        self.assertEqual(self.zonas[3].municipio.codigo_ibge, "2402600")  # Ceará-Mirim
        self.assertTrue(all(z.municipio.is_demonstrativo for z in self.zonas.values()))

    def test_trechos_ficam_sobre_o_tracado_e_em_ordem_rio_abaixo(self):
        coords = json.loads(self.TRACADO.read_text(encoding="utf-8"))["features"][0]["geometry"][
            "coordinates"
        ]
        indices = []
        for ordem in (1, 2, 3):
            zona = self.zonas[ordem]
            distancias = [
                distancia_haversine_km(zona.latitude, zona.longitude, lat, lng)
                for lng, lat in coords
            ]
            menor = min(distancias)
            self.assertLess(menor, 0.02, f"{zona.nome} está a {menor * 1000:.0f} m do rio")
            indices.append(distancias.index(menor))
        self.assertEqual(indices, sorted(indices))

    def test_denuncias_da_seed_ficam_perto_do_proprio_trecho(self):
        for denuncia in Denuncia.objects.select_related("zona_coleta"):
            zona = denuncia.zona_coleta
            self.assertLess(
                distancia_haversine_km(
                    denuncia.latitude, denuncia.longitude, zona.latitude, zona.longitude
                ),
                1.0,
                denuncia.protocolo,
            )
