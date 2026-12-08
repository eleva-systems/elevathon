"""Testes dos services de planilhas (leitura, prévia, confirmação, modelo e exportação)."""

import io
from datetime import datetime
from unittest.mock import patch

import openpyxl
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase
from django.utils import timezone

from apps.coletas.models import Coleta, StatusQualidade
from apps.coletas.services import cadastrar_coleta, excluir_coleta
from apps.core.constants import TAMANHO_MAX_PLANILHA_BYTES
from apps.planilhas.services import (
    COLUNAS_MODELO,
    confirmar_importacao,
    exportar_coletas_csv,
    exportar_coletas_xlsx,
    gerar_modelo_xlsx,
    neutralizar_celula_texto,
    prever_importacao,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


def _criar_xlsx_em_memoria(linhas: list[list], nome: str = "coletas.xlsx") -> SimpleUploadedFile:
    wb = openpyxl.Workbook()
    aba = wb.active
    aba.title = "Coletas"
    for linha in linhas:
        aba.append(linha)
    buf = io.BytesIO()
    wb.save(buf)
    wb.close()
    return SimpleUploadedFile(
        nome,
        buf.getvalue(),
        content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )


class PlanilhasImportacaoTestCase(TestCase):
    def setUp(self):
        self.tecnico = Operador.objects.create_user(
            email="tec.planilha@aguaclara.test",
            nome="Técnico Planilhas",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona_centro = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="São José Centro",
            ordem=1,
            latitude=-5.6345,
            longitude=-35.4255,
        )
        self.zona_jusante = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )

    def test_csv_ponto_virgula_cp1252_virgula_decimal_milhar_e_abaixo_lq(self):
        conteudo_csv = (
            "Município;Zona de Coleta;Data e Hora;pH;Turbidez;Coliformes;"
            "Cianobactérias;Chumbo;Cádmio;Mercúrio;Óleos e Graxas;Coluna Extra\r\n"
            ";;;;;;;;;;;\r\n"
            "ceara-mirim;sao jose centro;08/12/2026 09:30;7,25;1.250;1.200;"
            "50.000;<0,05;<LD;<LQ;Não;ignorar-me\r\n"
        ).encode("cp1252")
        arquivo = SimpleUploadedFile("importacao.csv", conteudo_csv, content_type="text/csv")

        previa = prever_importacao(arquivo, self.tecnico)
        self.assertEqual(previa["totais"]["lidas"], 1)
        self.assertEqual(previa["totais"]["validas"], 1)
        self.assertEqual(previa["totais"]["com_erro"], 0)
        self.assertEqual(previa["totais"]["com_aviso"], 1)
        self.assertEqual(previa["colunas_ignoradas"], ["Coluna Extra"])
        self.assertTrue(any(a["coluna"] == "turbidez" for a in previa["avisos"]))
        # Prévia não grava nada
        self.assertEqual(Coleta.objects.count(), 0)

        resultado = confirmar_importacao(arquivo, self.tecnico)
        self.assertEqual(resultado["importadas"], 1)
        self.assertEqual(resultado["ignoradas"], 0)

        coleta = Coleta.objects.get()
        self.assertEqual(coleta.responsavel, self.tecnico)
        self.assertEqual(coleta.zona_coleta, self.zona_centro)
        # Coordenadas ausentes não copiam centroide da zona
        self.assertIsNone(coleta.latitude)
        self.assertIsNone(coleta.longitude)
        # Fuso horário de Fortaleza
        local = timezone.localtime(coleta.data_hora)
        self.assertEqual(
            (local.year, local.month, local.day, local.hour, local.minute), (2026, 12, 8, 9, 30)
        )
        # Valores numéricos e <LQ/<LD
        self.assertAlmostEqual(coleta.ph, 7.25)
        self.assertAlmostEqual(coleta.turbidez, 1.25)
        self.assertEqual(coleta.coliformes_termotolerantes, 1200)
        self.assertEqual(coleta.cianobacterias, 50000)
        self.assertAlmostEqual(coleta.chumbo_total, 0.05)
        self.assertEqual(coleta.parametros_abaixo_lq["chumbo_total"], "<0,05")
        self.assertIsNone(coleta.cadmio_total)
        self.assertEqual(coleta.parametros_abaixo_lq["cadmio_total"], "<LD")
        self.assertIsNone(coleta.mercurio_total)
        self.assertEqual(coleta.parametros_abaixo_lq["mercurio_total"], "<LQ")
        self.assertFalse(coleta.teor_oleos_graxas)

    def test_protocolo_duplicado_no_banco_inclusive_excluido_e_no_arquivo(self):
        coleta_excluida = cadastrar_coleta(
            zona_coleta=self.zona_centro,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 10, 1, 8, 0)),
            protocolo="COL-0050",
        )
        excluir_coleta(coleta=coleta_excluida)

        arquivo = _criar_xlsx_em_memoria(
            [
                ["protocolo", "municipio", "zona_coleta", "data_hora", "ph"],
                ["COL-0050", "Ceará-Mirim", "Jusante", "01/11/2026 08:00", "7,0"],
                ["COL-0090", "Ceará-Mirim", "Jusante", "02/11/2026 08:00", "7,1"],
                ["COL-0090", "Ceará-Mirim", "Jusante", "03/11/2026 08:00", "7,2"],
            ]
        )

        previa = prever_importacao(arquivo, self.tecnico)
        self.assertEqual(previa["totais"]["lidas"], 3)
        self.assertEqual(previa["totais"]["validas"], 1)
        self.assertEqual(previa["totais"]["com_erro"], 2)
        linhas_erro = {e["linha"] for e in previa["erros"]}
        self.assertEqual(linhas_erro, {2, 4})

        confirmacao = confirmar_importacao(arquivo, self.tecnico)
        self.assertEqual(confirmacao["importadas"], 1)
        self.assertEqual(confirmacao["ignoradas"], 2)
        self.assertEqual(confirmacao["protocolos"], ["COL-0090"])

    def test_duplicata_natural_zona_e_data_hora_no_banco_e_no_arquivo(self):
        dt = timezone.make_aware(datetime(2026, 11, 15, 10, 0))
        cadastrar_coleta(
            zona_coleta=self.zona_centro,
            responsavel=self.tecnico,
            data_hora=dt,
        )

        arquivo = _criar_xlsx_em_memoria(
            [
                ["municipio", "zona_coleta", "data_hora", "ph"],
                ["Ceará-Mirim", "São José Centro", "15/11/2026 10:00", "7,0"],
                ["Ceará-Mirim", "Jusante", datetime(2026, 11, 16, 11, 0), 7.1],
                ["Ceará-Mirim", "Jusante", "16/11/2026 11:00", "7,2"],
            ]
        )

        previa = prever_importacao(arquivo, self.tecnico)
        self.assertEqual(previa["totais"]["validas"], 1)
        self.assertEqual(previa["totais"]["com_erro"], 2)
        self.assertEqual({e["linha"] for e in previa["erros"]}, {2, 4})
        self.assertTrue(all("duplicata" in e["mensagem"].lower() for e in previa["erros"]))

    def test_erros_fatais_de_arquivo_nao_gravam_nada_na_confirmacao(self):
        # 1. Extensão inválida
        invalido = SimpleUploadedFile("dados.txt", b"a;b;c", content_type="text/plain")
        with self.assertRaises(ValidationError):
            prever_importacao(invalido, self.tecnico)
        with self.assertRaises(ValidationError):
            confirmar_importacao(invalido, self.tecnico)

        # 2. Coluna obrigatória ausente
        sem_data = _criar_xlsx_em_memoria(
            [
                ["municipio", "zona_coleta", "ph"],
                ["Ceará-Mirim", "Jusante", "7,0"],
            ]
        )
        with self.assertRaises(ValidationError):
            prever_importacao(sem_data, self.tecnico)
        with self.assertRaises(ValidationError):
            confirmar_importacao(sem_data, self.tecnico)

        # 3. Arquivo maior que o limite
        grande = SimpleUploadedFile(
            "grande.csv",
            b"a" * (TAMANHO_MAX_PLANILHA_BYTES + 1),
            content_type="text/csv",
        )
        with self.assertRaises(ValidationError):
            confirmar_importacao(grande, self.tecnico)

        self.assertEqual(Coleta.objects.count(), 0)

    def test_data_invalida_formato_americano_e_coordenadas_invalidas(self):
        arquivo = _criar_xlsx_em_memoria(
            [
                ["municipio", "zona_coleta", "data_hora", "latitude", "longitude"],
                ["Ceará-Mirim", "Jusante", "01/25/2026 09:00", "-5,65", "-35,36"],
                ["Ceará-Mirim", "Jusante", "25/01/2026 09:00", "-23,55", "-46,63"],
                ["Ceará-Mirim", "Zona Inexistente", "25/01/2026 09:00", "", ""],
            ]
        )

        previa = prever_importacao(arquivo, self.tecnico)
        self.assertEqual(previa["totais"]["validas"], 0)
        self.assertEqual(previa["totais"]["com_erro"], 3)
        colunas_erro = {e["coluna"] for e in previa["erros"]}
        self.assertEqual(colunas_erro, {"data_hora", "coordenadas", "zona_coleta"})

    def test_rollback_atomico_com_falha_forcada_na_segunda_linha(self):
        arquivo = _criar_xlsx_em_memoria(
            [
                ["municipio", "zona_coleta", "data_hora", "ph"],
                ["Ceará-Mirim", "Jusante", "01/12/2026 08:00", "7,0"],
                ["Ceará-Mirim", "Jusante", "02/12/2026 08:00", "7,1"],
            ]
        )

        chamadas = 0
        original = cadastrar_coleta

        def falhar_na_segunda(*args, **kwargs):
            nonlocal chamadas
            chamadas += 1
            if chamadas == 2:
                raise RuntimeError("Falha simulada na segunda gravação")
            return original(*args, **kwargs)

        with patch(
            "apps.planilhas.services.confirmacao.cadastrar_coleta",
            side_effect=falhar_na_segunda,
        ):
            with self.assertRaises(RuntimeError):
                confirmar_importacao(arquivo, self.tecnico)

        # Transação atômica desfez inclusive a primeira linha
        self.assertEqual(Coleta.objects.count(), 0)


class PlanilhasModeloEExportacaoTestCase(TestCase):
    def setUp(self):
        self.tecnico = Operador.objects.create_user(
            email="tec.export@aguaclara.test",
            nome="Técnico Export",
            cpf="52998224725",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            descricao="Trecho inicial",
            latitude=-5.6210,
            longitude=-35.4820,
        )

    def test_gerar_modelo_xlsx_possui_tres_abas_e_cabecalhos_canonicos(self):
        conteudo = gerar_modelo_xlsx()
        wb = openpyxl.load_workbook(io.BytesIO(conteudo), data_only=True)
        try:
            self.assertEqual(wb.sheetnames, ["Coletas", "Instruções", "Zonas"])
            cabecalho = [c.value for c in wb["Coletas"][1]]
            self.assertEqual(cabecalho, list(COLUNAS_MODELO))
            self.assertEqual(wb["Coletas"].max_row, 1)
            self.assertGreater(wb["Instruções"].max_row, 10)
            self.assertEqual(wb["Zonas"][2][0].value, "Ceará-Mirim")
            self.assertEqual(wb["Zonas"][2][2].value, "Montante")
        finally:
            wb.close()

    def test_neutralizar_celula_texto_protege_contra_formula_injection(self):
        self.assertEqual(neutralizar_celula_texto("=SUM(A1:A2)"), "'=SUM(A1:A2)")
        self.assertEqual(neutralizar_celula_texto("+1+1"), "'+1+1")
        self.assertEqual(neutralizar_celula_texto("-cmd"), "'-cmd")
        self.assertEqual(neutralizar_celula_texto("@A1"), "'@A1")
        self.assertEqual(neutralizar_celula_texto("Ceará-Mirim"), "Ceará-Mirim")

    def test_exportacao_xlsx_csv_filtros_e_ida_e_volta_exportar_importar(self):
        from django.core.management import call_command

        call_command("loaddata", "conama_357_2005_classe2", verbosity=0)

        coleta_ativa = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 12, 1, 10, 15)),
            latitude=-5.621,
            longitude=-35.482,
            parametros={
                "ph": 7.4,
                "od": 6.9,
                "dbo": 1.8,
                "coliformes_termotolerantes": 350,
                "chumbo_total": 0.01,
                "mercurio_total": None,
                "teor_oleos_graxas": False,
            },
            parametros_abaixo_lq={"chumbo_total": "<0,01", "mercurio_total": "<LD"},
        )
        coleta_excluida = cadastrar_coleta(
            zona_coleta=self.zona,
            responsavel=self.tecnico,
            data_hora=timezone.make_aware(datetime(2026, 12, 2, 10, 15)),
            parametros={"ph": 5.0},
        )
        excluir_coleta(coleta=coleta_excluida)

        # Exportação XLSX: células numéricas como número, <LQ/<LD formatados, ignora excluída
        xlsx_bytes = exportar_coletas_xlsx(
            zona_id=self.zona.pk,
            municipio_id=self.municipio.pk,
            status_qualidade=StatusQualidade.BOM,
        )
        wb = openpyxl.load_workbook(io.BytesIO(xlsx_bytes), data_only=True)
        try:
            aba = wb["Coletas"]
            self.assertEqual(aba.max_row, 2)
            cabecalhos = [c.value for c in aba[1]]
            self.assertEqual(cabecalhos, list(COLUNAS_MODELO))
            valores = dict(zip(cabecalhos, [c.value for c in aba[2]], strict=True))
            self.assertIsInstance(valores["ph"], float)
            self.assertIsInstance(valores["coliformes_termotolerantes"], int)
            self.assertEqual(valores["chumbo_total"], "<0,01")
            self.assertEqual(valores["mercurio_total"], "<LD")
        finally:
            wb.close()

        # Exportação CSV: UTF-8 com BOM e separador ';'
        csv_bytes = exportar_coletas_csv(zona_id=self.zona.pk)
        self.assertTrue(csv_bytes.startswith(b"\xef\xbb\xbf"))
        texto_csv = csv_bytes.decode("utf-8-sig")
        self.assertIn(";", texto_csv.splitlines()[0])
        self.assertNotIn(coleta_excluida.protocolo, texto_csv)

        # Ida e volta (exportar → limpar banco → reimportar XLSX e CSV)
        protocolo_orig = coleta_ativa.protocolo
        Coleta.todos_objetos.all().delete()

        res_xlsx = confirmar_importacao(
            SimpleUploadedFile("roundtrip.xlsx", xlsx_bytes),
            self.tecnico,
        )
        self.assertEqual(res_xlsx["importadas"], 1)
        reimportada_xlsx = Coleta.objects.get()
        self.assertEqual(reimportada_xlsx.protocolo, protocolo_orig)
        self.assertAlmostEqual(reimportada_xlsx.ph, 7.4)
        self.assertAlmostEqual(reimportada_xlsx.chumbo_total, 0.01)
        self.assertEqual(reimportada_xlsx.parametros_abaixo_lq["chumbo_total"], "<0,01")
        self.assertIsNone(reimportada_xlsx.mercurio_total)
        self.assertEqual(reimportada_xlsx.parametros_abaixo_lq["mercurio_total"], "<LD")
        self.assertFalse(reimportada_xlsx.teor_oleos_graxas)

        Coleta.todos_objetos.all().delete()
        res_csv = confirmar_importacao(
            SimpleUploadedFile("roundtrip.csv", csv_bytes),
            self.tecnico,
        )
        self.assertEqual(res_csv["importadas"], 1)
        reimportada_csv = Coleta.objects.get()
        self.assertEqual(reimportada_csv.protocolo, protocolo_orig)
        self.assertAlmostEqual(reimportada_csv.ph, 7.4)
        self.assertAlmostEqual(reimportada_csv.chumbo_total, 0.01)
        self.assertIsNone(reimportada_csv.mercurio_total)
        self.assertEqual(reimportada_csv.parametros_abaixo_lq["mercurio_total"], "<LD")
