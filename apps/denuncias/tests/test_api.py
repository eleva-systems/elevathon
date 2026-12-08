"""Testes de API, permissões, privacidade, upload sem EXIF e throttling de denúncias."""

import io
import shutil
import tempfile
from datetime import datetime, timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.coletas.services import cadastrar_coleta
from apps.core.constants import GRUPO_TECNICO
from apps.denuncias.models import CategoriaDenuncia, Denuncia, StatusDenuncia
from apps.denuncias.services import (
    CHAVES_FEED_PUBLICO,
    CHAVES_PROTOCOLO_MINIMO,
    CHAVES_PROTOCOLO_TRIADO,
)
from apps.territorio.models import Municipio, ZonaColeta
from apps.usuarios.services import cadastrar_operador


def _foto_jpeg_exif() -> SimpleUploadedFile:
    img = Image.new("RGB", (20, 20), color="green")
    exif = img.getexif()
    exif[271] = "CameraPrivada"
    buf = io.BytesIO()
    img.save(buf, format="JPEG", exif=exif.tobytes())
    return SimpleUploadedFile("meu_nome_real.jpg", buf.getvalue(), content_type="image/jpeg")


class DenunciasApiTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.media_dir = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.media_dir, True)
        self.override_media = override_settings(MEDIA_ROOT=self.media_dir)
        self.override_media.enable()
        self.addCleanup(self.override_media.disable)

        self.client = APIClient()
        self.tecnico = cadastrar_operador(
            email="tec.den.api@aguaclara.test",
            nome="Técnico Denúncias API",
            cpf="11144477735",
            senha="SenhaTecnico@2026!",
            perfil=GRUPO_TECNICO,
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

    def test_fluxo_completo_publico_privacidade_e_analise_tecnica(self):
        # 1. Criação pública anônima com upload multipart de foto
        resp_criar = self.client.post(
            "/api/v1/denuncias/",
            {
                "categoria": CategoriaDenuncia.ESGOTO_CLANDESTINO,
                "descricao": "Despejo irregular visível",
                "local_descritivo": "Margem do trecho Montante",
                "endereco": "Rua Privada 42",
                "referencia": "Perto do muro branco",
                "latitude": -5.6215,
                "longitude": -35.4815,
                "foto": _foto_jpeg_exif(),
            },
            format="multipart",
        )
        self.assertEqual(resp_criar.status_code, 201)
        protocolo = resp_criar.json()["protocolo"]
        self.assertEqual(resp_criar.json()["status"], StatusDenuncia.RECEBIDA)

        # Foto sem EXIF e nome aleatório
        denuncia = Denuncia.objects.get(protocolo=protocolo)
        self.assertNotIn("meu_nome_real", denuncia.foto.name)
        with Image.open(denuncia.foto.path) as salva:
            self.assertEqual(len(salva.getexif()), 0)

        # 2. Antes da triagem: não entra no feed e consulta por protocolo devolve só campos mínimos
        feed_antes = self.client.get("/api/v1/denuncias/feed/")
        self.assertEqual(feed_antes.status_code, 200)
        self.assertEqual(feed_antes.json()["count"], 0)

        prot_antes = self.client.get(f"/api/v1/denuncias/protocolo/{protocolo}/")
        self.assertEqual(prot_antes.status_code, 200)
        self.assertEqual(set(prot_antes.json().keys()), CHAVES_PROTOCOLO_MINIMO)

        # 3. Área técnica bloqueada para anônimo
        self.assertEqual(self.client.get("/api/v1/denuncias/tecnico/").status_code, 403)
        self.assertEqual(
            self.client.post(
                f"/api/v1/denuncias/tecnico/{protocolo}/status/",
                {"status": StatusDenuncia.EM_ANALISE},
                format="json",
            ).status_code,
            403,
        )

        # 4. Técnico analisa, associa coletas antes/depois e resolve
        self.client.force_authenticate(user=self.tecnico)
        fila = self.client.get("/api/v1/denuncias/tecnico/")
        self.assertEqual(fila.status_code, 200)
        self.assertEqual(fila.json()["count"], 1)

        triada = self.client.post(
            f"/api/v1/denuncias/tecnico/{protocolo}/status/",
            {"status": StatusDenuncia.EM_ANALISE, "parecer": "Vistoria agendada"},
            format="json",
        )
        self.assertEqual(triada.status_code, 200)
        self.assertEqual(triada.json()["status"], StatusDenuncia.EM_ANALISE)

        # Associar coletas antes/depois na mesma zona
        t1 = timezone.make_aware(datetime(2026, 11, 1, 9, 0))
        c1 = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=t1,
            parametros={"od": 3.5},
        )
        c2 = cadastrar_coleta(
            zona_coleta=self.zona_a,
            responsavel=self.tecnico,
            data_hora=t1 + timedelta(days=5),
            parametros={"od": 6.8},
        )
        assoc = self.client.patch(
            f"/api/v1/denuncias/tecnico/{protocolo}/coletas/",
            {"coleta_referencia": c1.protocolo, "coleta_verificacao": c2.protocolo},
            format="json",
        )
        self.assertEqual(assoc.status_code, 200)
        self.assertEqual(assoc.json()["coleta_referencia_protocolo"], c1.protocolo)
        self.assertEqual(assoc.json()["coleta_verificacao_protocolo"], c2.protocolo)

        # Resolver sem parecer -> 400
        sem_parecer = self.client.post(
            f"/api/v1/denuncias/tecnico/{protocolo}/status/",
            {"status": StatusDenuncia.RESOLVIDA, "parecer": "   "},
            format="json",
        )
        self.assertEqual(sem_parecer.status_code, 400)

        resolvida = self.client.post(
            f"/api/v1/denuncias/tecnico/{protocolo}/status/",
            {"status": StatusDenuncia.RESOLVIDA, "parecer": "Esgoto tamponado."},
            format="json",
        )
        self.assertEqual(resolvida.status_code, 200)

        # 5. Público agora vê no feed e na consulta por protocolo com whitelist estrita
        self.client.force_authenticate(user=None)
        feed_depois = self.client.get("/api/v1/denuncias/feed/")
        self.assertEqual(feed_depois.status_code, 200)
        self.assertEqual(feed_depois.json()["count"], 1)
        item = feed_depois.json()["results"][0]
        self.assertEqual(set(item.keys()), CHAVES_FEED_PUBLICO)
        self.assertNotIn("Rua Privada 42", str(item))

        prot_depois = self.client.get(f"/api/v1/denuncias/protocolo/{protocolo}/")
        self.assertEqual(prot_depois.status_code, 200)
        self.assertEqual(set(prot_depois.json().keys()), CHAVES_PROTOCOLO_TRIADO)

        est = self.client.get("/api/v1/denuncias/estatisticas/")
        self.assertEqual(est.status_code, 200)
        self.assertEqual(est.json()["total_publico"], 1)
        self.assertEqual(len(est.json()["casos_resolvidos_antes_depois"]), 1)

        # 6. Soft delete torna protocolo 404 indistinguível de inexistente
        self.client.force_authenticate(user=self.tecnico)
        self.assertEqual(
            self.client.delete(f"/api/v1/denuncias/tecnico/{protocolo}/").status_code,
            204,
        )
        self.client.force_authenticate(user=None)
        r_exc = self.client.get(f"/api/v1/denuncias/protocolo/{protocolo}/")
        r_inex = self.client.get("/api/v1/denuncias/protocolo/DEN-2099-9999/")
        self.assertEqual(r_exc.status_code, 404)
        self.assertEqual(r_inex.status_code, 404)
        self.assertEqual(r_exc.json(), r_inex.json())

    def test_criacao_publica_de_denuncia_aplica_throttling_429(self):
        payload = {
            "categoria": CategoriaDenuncia.OUTRO,
            "descricao": "Teste limite",
            "local_descritivo": "Trecho Montante",
        }
        with patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"denuncia_publica": "2/hour"}):
            self.assertEqual(
                self.client.post("/api/v1/denuncias/", payload, format="json").status_code,
                201,
            )
            self.assertEqual(
                self.client.post("/api/v1/denuncias/", payload, format="json").status_code,
                201,
            )
            self.assertEqual(
                self.client.post("/api/v1/denuncias/", payload, format="json").status_code,
                429,
            )
