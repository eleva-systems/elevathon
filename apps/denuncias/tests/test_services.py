"""Testes completos dos services de denúncias (CDU-008, CDU-009, CDU-012 e CDU-013)."""

import io
import shutil
import tempfile
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image

from apps.coletas.services import cadastrar_coleta, excluir_coleta
from apps.core.constants import MAX_LEN_DESCRICAO_DENUNCIA
from apps.denuncias.constants import STATUS_PUBLICOS_FEED
from apps.denuncias.models import (
    CanalDenuncia,
    CategoriaDenuncia,
    Denuncia,
    HistoricoStatus,
    StatusDenuncia,
)
from apps.denuncias.services import (
    CHAVES_CASO_ANTES_DEPOIS,
    CHAVES_ESTATISTICAS_PUBLICAS,
    CHAVES_FEED_PUBLICO,
    CHAVES_PROTOCOLO_MINIMO,
    CHAVES_PROTOCOLO_TRIADO,
    alterar_status,
    associar_coletas,
    consultar_denuncia_por_protocolo,
    corrigir_zona_denuncia,
    excluir_denuncia,
    listar_denuncias_tecnicas,
    listar_feed_publico,
    obter_detalhe_tecnico_denuncia,
    obter_estatisticas_publicas,
    registrar_denuncia,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.models import Operador


def _criar_jpeg_com_exif(nome: str = "minha_foto_secreta.jpg") -> SimpleUploadedFile:
    imagem = Image.new("RGB", (32, 32), color=(40, 120, 200))
    exif = imagem.getexif()
    exif[271] = "CameraSecreta"  # Make
    exif[272] = "ModeloPrivado"  # Model
    exif[305] = "SoftwareTeste"  # Software
    buf = io.BytesIO()
    imagem.save(buf, format="JPEG", exif=exif.tobytes())
    return SimpleUploadedFile(nome, buf.getvalue(), content_type="image/jpeg")


class DenunciasRegistroEAnaliseTestCase(TestCase):
    def setUp(self):
        self.media_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media_dir, True)
        self.override_media = override_settings(MEDIA_ROOT=self.media_dir)
        self.override_media.enable()
        self.addCleanup(self.override_media.disable)

        self.tecnico = Operador.objects.create_user(
            email="tec.den@aguaclara.test",
            nome="Técnico Denúncias",
            cpf="11144477735",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona_montante = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )
        self.zona_jusante = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )

    def _dados_base(self, **extras):
        dados = {
            "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
            "descricao": "Despejo irregular próximo à margem.",
            "local_descritivo": "Trecho próximo à ponte velha",
            "endereco": "Rua Privada, 42",
            "referencia": "Ao lado do galpão azul",
            "latitude": -5.6215,
            "longitude": -35.4810,
        }
        dados.update(extras)
        return dados

    def test_registro_protocolo_por_ano_zona_automatica_foto_sem_exif_e_uuid(self):
        agora_2026 = timezone.make_aware(datetime(2026, 12, 31, 23, 30))
        agora_2027 = timezone.make_aware(datetime(2027, 1, 1, 0, 10))

        foto = _criar_jpeg_com_exif("foto_com_gps_privado.jpg")
        d1 = registrar_denuncia(
            self._dados_base(data_ocorrencia=agora_2026 - timedelta(hours=1)),
            foto=foto,
            canal=CanalDenuncia.WHATSAPP,
            agora=agora_2026,
        )

        self.assertEqual(d1.protocolo, "DEN-2026-0001")
        self.assertEqual(d1.canal, CanalDenuncia.WHATSAPP)
        self.assertEqual(d1.status, StatusDenuncia.RECEBIDA)
        self.assertEqual(d1.zona_coleta, self.zona_montante)

        # Histórico inicial criado na mesma transação com autor nulo
        historicos = list(d1.historico_status.all())
        self.assertEqual(len(historicos), 1)
        self.assertEqual(historicos[0].status_novo, StatusDenuncia.RECEBIDA)
        self.assertIsNone(historicos[0].autor)

        # Foto gravada com nome aleatório UUID (nunca o nome original) e sem EXIF
        nome_arquivo = Path(d1.foto.name).name
        self.assertNotIn("foto_com_gps_privado", nome_arquivo)
        self.assertTrue(nome_arquivo.endswith(".jpg"))
        self.assertEqual(len(Path(nome_arquivo).stem), 32)
        with Image.open(d1.foto.path) as img_salva:
            self.assertEqual(len(img_salva.getexif()), 0)

        # Novo ano reinicia sequência; exclusão não reutiliza protocolo
        excluir_denuncia(denuncia=d1)
        d2 = registrar_denuncia(self._dados_base(), agora=agora_2026)
        self.assertEqual(d2.protocolo, "DEN-2026-0002")

        d3 = registrar_denuncia(
            self._dados_base(latitude=None, longitude=None),
            agora=agora_2027,
        )
        self.assertEqual(d3.protocolo, "DEN-2027-0001")
        self.assertIsNone(d3.zona_coleta)

    def test_registro_faz_retry_quando_ocorre_colisao_de_protocolo(self):
        agora = timezone.make_aware(datetime(2026, 6, 15, 10, 0))
        registrar_denuncia(self._dados_base(), agora=agora)

        with patch(
            "apps.denuncias.services.registro.gerar_protocolo_denuncia",
            side_effect=["DEN-2026-0001", "DEN-2026-0002"],
        ):
            nova = registrar_denuncia(self._dados_base(), agora=agora)
        self.assertEqual(nova.protocolo, "DEN-2026-0002")

    def test_registro_valida_bbox_data_futura_tamanhos_categoria_e_canal(self):
        agora = timezone.make_aware(datetime(2026, 6, 15, 10, 0))

        with self.assertRaises(ValidationError) as ctx:
            registrar_denuncia(
                self._dados_base(
                    categoria="INEXISTENTE",
                    descricao="x" * (MAX_LEN_DESCRICAO_DENUNCIA + 1),
                    data_ocorrencia=agora + timedelta(minutes=5),
                    latitude=-23.55,
                    longitude=-46.63,
                ),
                canal="POMBO_CORREIO",
                agora=agora,
            )

        erros = ctx.exception.message_dict
        self.assertIn("categoria", erros)
        self.assertIn("canal", erros)
        self.assertIn("descricao", erros)
        self.assertIn("data_ocorrencia", erros)
        self.assertIn("coordenadas", erros)

    def test_maquina_de_estados_transicoes_validas_invalidas_e_parecer_obrigatorio(self):
        denuncia = registrar_denuncia(self._dados_base())

        # Transição para o mesmo status é rejeitada
        with self.assertRaises(ValidationError):
            alterar_status(denuncia, StatusDenuncia.RECEBIDA, self.tecnico)

        # Salto inválido RECEBIDA -> RESOLVIDA
        with self.assertRaises(ValidationError):
            alterar_status(denuncia, StatusDenuncia.RESOLVIDA, self.tecnico, parecer="Direto")

        # Transição válida RECEBIDA -> EM_ANALISE (parecer opcional)
        alterar_status(denuncia, StatusDenuncia.EM_ANALISE, self.tecnico, parecer="Triada")
        self.assertEqual(denuncia.status, StatusDenuncia.EM_ANALISE)

        # Desfecho final exige parecer não vazio (rejeita espaços)
        for final in (
            StatusDenuncia.RESOLVIDA,
            StatusDenuncia.ARQUIVADA,
            StatusDenuncia.SEM_MELHORA,
        ):
            with self.assertRaises(ValidationError) as ctx:
                alterar_status(denuncia, final, self.tecnico, parecer="   ")
            self.assertIn("parecer", ctx.exception.message_dict)

        # Fluxo completo até terminal RESOLVIDA
        alterar_status(denuncia, StatusDenuncia.ENCAMINHADA, self.tecnico, parecer="Enviada")
        alterar_status(denuncia, StatusDenuncia.RESOLVIDA, self.tecnico, parecer="Resolvida")
        self.assertEqual(denuncia.historico_status.count(), 4)

        # Estado terminal não aceita mais transições
        with self.assertRaises(ValidationError):
            alterar_status(denuncia, StatusDenuncia.EM_ANALISE, self.tecnico, parecer="Reabrir")

        # SEM_MELHORA também é terminal
        d_sem = registrar_denuncia(self._dados_base())
        alterar_status(d_sem, StatusDenuncia.EM_ANALISE, self.tecnico)
        alterar_status(d_sem, StatusDenuncia.SEM_MELHORA, self.tecnico, parecer="Persistiu")
        with self.assertRaises(ValidationError):
            alterar_status(d_sem, StatusDenuncia.ENCAMINHADA, self.tecnico, parecer="Reenviar")

        # Técnico pode corrigir zona e soft delete bloqueia reexclusão
        corrigir_zona_denuncia(denuncia=d_sem, zona_coleta=self.zona_jusante)
        d_sem.refresh_from_db()
        self.assertEqual(d_sem.zona_coleta, self.zona_jusante)
        excluir_denuncia(denuncia=d_sem)
        with self.assertRaises(ValidationError):
            excluir_denuncia(denuncia=d_sem)

    def test_alterar_status_faz_rollback_atomico_se_historico_falhar(self):
        denuncia = registrar_denuncia(self._dados_base())

        with patch(
            "apps.denuncias.services.analise.HistoricoStatus.objects.create",
            side_effect=RuntimeError("Erro simulado ao gravar histórico"),
        ):
            with self.assertRaises(RuntimeError):
                alterar_status(denuncia, StatusDenuncia.EM_ANALISE, self.tecnico)

        denuncia.refresh_from_db()
        self.assertEqual(denuncia.status, StatusDenuncia.RECEBIDA)
        self.assertEqual(denuncia.historico_status.count(), 1)


class DenunciasAntesDepoisConsultasEEstatisticasTestCase(TestCase):
    def setUp(self):
        self.tecnico = Operador.objects.create_user(
            email="tec.est@aguaclara.test",
            nome="Técnico Estatísticas",
            cpf="52998224725",
            password="SenhaSegura@2026!",
        )
        self.municipio = Municipio.objects.create(nome="Ceará-Mirim", uf="RN")
        self.zona_a = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Montante",
            ordem=1,
            latitude=-5.6210,
            longitude=-35.4820,
        )
        self.zona_b = ZonaColeta.objects.create(
            municipio=self.municipio,
            nome="Jusante",
            ordem=2,
            latitude=-5.6520,
            longitude=-35.3610,
        )

    def test_antes_depois_regras_e_coleta_excluida_ignorada_nas_leituras(self):
        d = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.MAU_CHEIRO_ESPUMA,
                "descricao": "Espuma na água",
                "local_descritivo": "Trecho Montante",
                "latitude": -5.6210,
                "longitude": -35.4820,
            }
        )
        t1 = timezone.make_aware(datetime(2026, 8, 1, 9, 0))
        t2 = timezone.make_aware(datetime(2026, 8, 10, 9, 0))

        c_antes = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=t1,
            parametros={"od": 3.2, "turbidez": 120.0},
        )
        c_depois = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=t2,
            parametros={"od": 6.8, "turbidez": 18.0},
        )
        c_outra_zona = cadastrar_coleta(
            zona_coleta=self.zona_b,
            responsavel=self.tecnico,
            data_hora=t2,
        )
        c_excluida = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=t2 + timedelta(days=1),
        )
        excluir_coleta(coleta=c_excluida)

        # Rejeita outra zona, coleta excluída e data não posterior
        with self.assertRaises(ValidationError):
            associar_coletas(d, referencia=c_outra_zona)
        with self.assertRaises(ValidationError):
            associar_coletas(d, referencia=c_excluida)
        with self.assertRaises(ValidationError):
            associar_coletas(d, referencia=c_depois, verificacao=c_antes)

        # Permite associar só referência inicialmente e depois a verificação
        associar_coletas(d, referencia=c_antes)
        self.assertEqual(d.coleta_referencia, c_antes)
        self.assertIsNone(d.coleta_verificacao)

        associar_coletas(d, verificacao=c_depois)
        self.assertEqual(d.coleta_verificacao, c_depois)

        # Excluir c_depois faz leitura técnica ignorá-la explicitamente
        excluir_coleta(coleta=c_depois)
        detalhe = obter_detalhe_tecnico_denuncia(d.protocolo)
        self.assertIsNotNone(detalhe)
        self.assertEqual(detalhe.coleta_referencia, c_antes)
        self.assertIsNone(detalhe.coleta_verificacao)

    def test_feed_publico_consulta_protocolo_whitelist_e_estatisticas(self):
        base = timezone.make_aware(datetime(2026, 9, 1, 10, 0))

        # 1. Denúncia RECEBIDA (não entra no feed nem nos totais públicos)
        d_recebida = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.DESCARTE_IRREGULAR_LIXO,
                "descricao": "Descrição sensível ainda não triada",
                "local_descritivo": "Trecho Montante",
                "endereco": "Rua Secreta 1",
                "referencia": "Casa do vizinho",
                "latitude": -5.6210,
                "longitude": -35.4820,
            },
            agora=base,
        )

        # 2. Denúncia ARQUIVADA (não entra no feed nem nos totais públicos)
        d_arquivada = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.OUTRO,
                "descricao": "Relato duplicado",
                "local_descritivo": "Trecho Montante",
                "latitude": -5.6210,
                "longitude": -35.4820,
            },
            agora=base,
        )
        alterar_status(d_arquivada, StatusDenuncia.ARQUIVADA, self.tecnico, parecer="Duplicada")

        # 3. Denúncia EM_ANALISE (triada após 24h)
        d_analise = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": "Efluente escuro no rio",
                "local_descritivo": "Trecho Montante",
                "endereco": "Rua Privada 99",
                "referencia": "Fundo da escola",
                "latitude": -5.6210,
                "longitude": -35.4820,
            },
            agora=base,
        )
        alterar_status(d_analise, StatusDenuncia.EM_ANALISE, self.tecnico, parecer="Em vistoria")

        # 4. Denúncia RESOLVIDA com antes/depois (triada após 48h)
        d_resolvida = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.MORTANDADE_PEIXES,
                "descricao": "Peixes mortos",
                "local_descritivo": "Trecho Montante",
                "endereco": "Rua Privada 100",
                "latitude": -5.6210,
                "longitude": -35.4820,
            },
            agora=base,
        )
        c_ref = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=base + timedelta(days=1),
            parametros={"od": 2.9, "fosforo_total": 0.35, "chumbo_total": None},
            parametros_abaixo_lq={"chumbo_total": "<LD"},
        )
        c_ver = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=base + timedelta(days=10),
            parametros={"od": 6.5, "fosforo_total": 0.06, "chumbo_total": 0.01},
            parametros_abaixo_lq={"chumbo_total": "<0,01"},
        )
        associar_coletas(d_resolvida, referencia=c_ref, verificacao=c_ver)
        alterar_status(d_resolvida, StatusDenuncia.EM_ANALISE, self.tecnico)
        alterar_status(d_resolvida, StatusDenuncia.RESOLVIDA, self.tecnico, parecer="Resolvido")

        # 5. Denúncia excluída logicamente
        d_excluida = registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.OUTRO,
                "descricao": "Será excluída",
                "local_descritivo": "Trecho Montante",
            },
            agora=base,
        )
        alterar_status(d_excluida, StatusDenuncia.EM_ANALISE, self.tecnico)
        excluir_denuncia(denuncia=d_excluida)

        # Ajusta timestamps fixos via queryset.update para testar tempo médio determinístico
        # d_arquivada: +12h | d_analise: +24h | d_resolvida: +48h -> média = (12+24+48)/3 = 28.0h
        for den, horas in ((d_arquivada, 12), (d_analise, 24), (d_resolvida, 48)):
            Denuncia.todos_objetos.filter(pk=den.pk).update(criado_em=base)
            HistoricoStatus.objects.filter(
                denuncia=den,
                status_anterior="",
                status_novo=StatusDenuncia.RECEBIDA,
            ).update(criado_em=base)
            HistoricoStatus.objects.filter(
                denuncia=den,
                status_anterior=StatusDenuncia.RECEBIDA,
            ).update(criado_em=base + timedelta(hours=horas))

        # Feed público: só EM_ANALISE e RESOLVIDA (sem RECEBIDA, ARQUIVADA nem excluída)
        feed = listar_feed_publico()
        self.assertEqual(
            {item["protocolo"] for item in feed}, {d_analise.protocolo, d_resolvida.protocolo}
        )
        for item in feed:
            self.assertEqual(set(item.keys()), CHAVES_FEED_PUBLICO)
            self.assertIn(item["status"], STATUS_PUBLICOS_FEED)

        # Filtro público por RECEBIDA ou ARQUIVADA devolve vazio
        self.assertEqual(listar_feed_publico(status=StatusDenuncia.RECEBIDA), [])
        self.assertEqual(listar_feed_publico(status=StatusDenuncia.ARQUIVADA), [])

        # Consulta por protocolo: mínima em RECEBIDA/ARQUIVADA; triada em EM_ANALISE
        prot_rec = consultar_denuncia_por_protocolo(d_recebida.protocolo)
        self.assertEqual(set(prot_rec.keys()), CHAVES_PROTOCOLO_MINIMO)
        self.assertNotIn("descricao", prot_rec)
        self.assertNotIn("foto", prot_rec)
        self.assertNotIn("local_descritivo", prot_rec)

        prot_arq = consultar_denuncia_por_protocolo(d_arquivada.protocolo)
        self.assertEqual(set(prot_arq.keys()), CHAVES_PROTOCOLO_MINIMO)

        prot_triada = consultar_denuncia_por_protocolo(d_analise.protocolo)
        self.assertEqual(set(prot_triada.keys()), CHAVES_PROTOCOLO_TRIADO)
        self.assertNotIn("endereco", prot_triada)
        self.assertNotIn("parecer", prot_triada)
        for trans in prot_triada["datas_transicoes"]:
            self.assertEqual(set(trans.keys()), {"status", "data"})

        # Excluída e inexistente são indistinguíveis (ambas None)
        self.assertIsNone(consultar_denuncia_por_protocolo(d_excluida.protocolo))
        self.assertIsNone(consultar_denuncia_por_protocolo("DEN-2026-9999"))

        # Listagem técnica enxerga todas as ativas (incluindo RECEBIDA e ARQUIVADA)
        self.assertEqual(listar_denuncias_tecnicas().count(), 4)
        self.assertEqual(
            listar_denuncias_tecnicas(protocolo=d_resolvida.protocolo).count(),
            1,
        )

        # Estatísticas públicas
        agora_consulta = base + timedelta(days=20)
        est = obter_estatisticas_publicas(agora=agora_consulta)
        self.assertEqual(set(est.keys()), CHAVES_ESTATISTICAS_PUBLICAS)
        self.assertEqual(est["referencia_em"], agora_consulta)
        self.assertEqual(
            est["totais_por_status"],
            {
                StatusDenuncia.EM_ANALISE: 1,
                StatusDenuncia.ENCAMINHADA: 0,
                StatusDenuncia.RESOLVIDA: 1,
                StatusDenuncia.SEM_MELHORA: 0,
            },
        )
        self.assertEqual(est["total_publico"], 2)
        self.assertEqual(est["tempo_medio_primeiro_retorno_horas"], 28.0)
        self.assertEqual(len(est["casos_resolvidos_antes_depois"]), 1)

        caso = est["casos_resolvidos_antes_depois"][0]
        self.assertEqual(set(caso.keys()), CHAVES_CASO_ANTES_DEPOIS)
        self.assertEqual(caso["comparacao_parametros"]["od"]["antes"], 2.9)
        self.assertEqual(caso["comparacao_parametros"]["od"]["depois"], 6.5)
        self.assertEqual(caso["comparacao_parametros"]["chumbo_total"]["antes_abaixo_lq"], "<LD")
        self.assertEqual(caso["comparacao_parametros"]["chumbo_total"]["depois_abaixo_lq"], "<0,01")

        # Se uma coleta associada for excluída, o caso sai do comparativo antes/depois
        excluir_coleta(coleta=c_ver)
        est_pos_exclusao = obter_estatisticas_publicas(agora=agora_consulta)
        self.assertEqual(est_pos_exclusao["casos_resolvidos_antes_depois"], [])

    def test_estatisticas_tempo_medio_nulo_quando_nenhuma_saiu_de_recebida(self):
        registrar_denuncia(
            {
                "categoria": CategoriaDenuncia.OUTRO,
                "descricao": "Apenas recebida",
                "local_descritivo": "Trecho",
            }
        )
        est = obter_estatisticas_publicas()
        self.assertIsNone(est["tempo_medio_primeiro_retorno_horas"])
        self.assertEqual(est["total_publico"], 0)
