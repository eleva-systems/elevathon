"""Testes dos services de protocolo e CRUD de coletas (CDU-003, CDU-004 e CDU-005)."""

from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone

from apps.coletas.models import Coleta, StatusQualidade
from apps.coletas.services import (
    cadastrar_coleta,
    editar_coleta,
    excluir_coleta,
    gerar_protocolo_coleta,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


class ProtocoloColetaServiceTestCase(TestCase):
    def setUp(self):
        self.operador = Operador.objects.create_user(
            email="tec@aguaclara.test",
            nome="Técnico",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.621,
            longitude=-35.482,
        )

    def test_gerar_protocolo_sequencial_e_nao_reutiliza_excluidos(self):
        self.assertEqual(gerar_protocolo_coleta(), "COL-0001")

        coleta_1 = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.operador,
            data_hora=timezone.now(),
        )
        self.assertEqual(coleta_1.protocolo, "COL-0001")

        excluir_coleta(coleta=coleta_1)
        self.assertEqual(gerar_protocolo_coleta(), "COL-0002")

    def test_gerar_protocolo_usa_comparacao_numerica_acima_de_9999(self):
        cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.operador,
            data_hora=timezone.now(),
            protocolo="COL-9999",
        )
        self.assertEqual(gerar_protocolo_coleta(), "COL-10000")

    def test_cadastrar_coleta_faz_retry_quando_ocorre_colisao_de_protocolo(self):
        cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.operador,
            data_hora=timezone.now(),
            protocolo="COL-0001",
        )
        with patch(
            "apps.coletas.services.coletas.gerar_protocolo_coleta",
            side_effect=["COL-0001", "COL-0002"],
        ):
            nova = cadastrar_coleta(
                zona_coleta=self.zona,
                responsavel=self.operador,
                data_hora=timezone.now(),
            )
        self.assertEqual(nova.protocolo, "COL-0002")


class ColetasCrudServiceTestCase(TestCase):
    def setUp(self):
        self.responsavel = Operador.objects.create_user(
            email="resp@aguaclara.test",
            nome="Responsável",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.editor = Operador.objects.create_user(
            email="editor@aguaclara.test",
            nome="Editor",
            cpf="52998224725",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona_1 = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.621,
            longitude=-35.482,
        )
        self.zona_2 = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Centro",
            ordem=2,
            latitude=-5.6345,
            longitude=-35.4255,
        )

    def test_cadastrar_coleta_com_parametros_parciais_e_abaixo_lq(self):
        coleta = cadastrar_coleta(
            zona_coleta=self.zona_1,
            responsavel=self.responsavel,
            data_hora=timezone.now(),
            latitude=-5.621,
            longitude=-35.482,
            exigir_coordenadas=True,
            parametros={
                "ph": 7.2,
                "od": 6.8,
                "dbo": 2.1,
                "salinidade": 0.2,
                "chumbo_total": 0.01,
                "cadmio_total": None,
                "teor_oleos_graxas": False,
            },
            parametros_abaixo_lq={
                "chumbo_total": "<0,01",
                "cadmio_total": "<LD",
            },
        )

        self.assertEqual(coleta.protocolo, "COL-0001")
        self.assertEqual(coleta.status_qualidade, StatusQualidade.SEM_DADOS)
        self.assertEqual(coleta.dbo, 2.1)
        self.assertEqual(coleta.salinidade, 0.2)
        self.assertIsNone(coleta.cadmio_total)
        self.assertEqual(coleta.parametros_abaixo_lq["cadmio_total"], "<LD")
        self.assertIsNone(coleta.turbidez)

    def test_cadastrar_coleta_rejeita_protocolo_duplicado_mesmo_excluido(self):
        coleta = cadastrar_coleta(
            zona_coleta=self.zona_1,
            responsavel=self.responsavel,
            data_hora=timezone.now(),
            protocolo="COL-0084",
        )
        excluir_coleta(coleta=coleta)

        with self.assertRaises(ValidationError) as ctx:
            cadastrar_coleta(
                zona_coleta=self.zona_1,
                responsavel=self.responsavel,
                data_hora=timezone.now(),
                protocolo="COL-0084",
            )
        self.assertIn("protocolo", ctx.exception.message_dict)

    def test_cadastrar_coleta_valida_coordenadas_e_faixas_de_parametros(self):
        with self.assertRaises(ValidationError) as ctx:
            cadastrar_coleta(
                zona_coleta=self.zona_1,
                responsavel=self.responsavel,
                data_hora=timezone.now(),
                exigir_coordenadas=True,
            )
        self.assertIn("coordenadas", ctx.exception.message_dict)

        with self.assertRaises(ValidationError) as ctx:
            cadastrar_coleta(
                zona_coleta=self.zona_1,
                responsavel=self.responsavel,
                data_hora=timezone.now(),
                latitude=-23.55,
                longitude=-46.63,
                parametros={"ph": 15.0, "dbo": -1.0, "cromo_total": -0.5},
            )
        erros = ctx.exception.message_dict
        self.assertIn("coordenadas", erros)
        self.assertIn("ph", erros)
        self.assertIn("dbo", erros)
        self.assertIn("cromo_total", erros)

    def test_cadastrar_coleta_rejeita_parametro_desconhecido_e_lq_invalido(self):
        with self.assertRaises(ValidationError) as ctx:
            cadastrar_coleta(
                zona_coleta=self.zona_1,
                responsavel=self.responsavel,
                data_hora=timezone.now(),
                parametros={"campo_inventado": 1.0},
                parametros_abaixo_lq={"teor_oleos_graxas": "<0,01"},
            )
        erros = ctx.exception.message_dict
        self.assertIn("parametros", erros)
        self.assertIn("parametros_abaixo_lq", erros)

    def test_editar_coleta_atualiza_campos_limpa_parametro_e_registra_editor(self):
        from django.core.management import call_command

        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)

        coleta = cadastrar_coleta(
            zona_coleta=self.zona_1,
            responsavel=self.responsavel,
            data_hora=timezone.now(),
            latitude=-5.621,
            longitude=-35.482,
            parametros={"ph": 5.0, "turbidez": 12.0},
        )
        self.assertEqual(coleta.status_qualidade, StatusQualidade.CRITICO)

        editada = editar_coleta(
            coleta=coleta,
            editada_por=self.editor,
            zona_coleta=self.zona_2,
            parametros={"ph": 7.2, "turbidez": None},
        )

        self.assertEqual(editada.zona_coleta, self.zona_2)
        self.assertEqual(editada.editada_por, self.editor)
        self.assertEqual(editada.ph, 7.2)
        self.assertIsNone(editada.turbidez)
        self.assertEqual(editada.status_qualidade, StatusQualidade.BOM)

    def test_excluir_coleta_faz_soft_delete_e_bloqueia_edicao_e_reexclusao(self):
        coleta = cadastrar_coleta(
            zona_coleta=self.zona_1,
            responsavel=self.responsavel,
            data_hora=timezone.now(),
        )

        excluir_coleta(coleta=coleta)
        self.assertFalse(Coleta.objects.filter(pk=coleta.pk).exists())
        self.assertTrue(Coleta.todos_objetos.filter(pk=coleta.pk).exists())

        with self.assertRaises(ValidationError):
            editar_coleta(coleta=coleta, editada_por=self.editor, parametros={"ph": 7.0})

        with self.assertRaises(ValidationError):
            excluir_coleta(coleta=coleta)
