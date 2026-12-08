"""Rotas do React servidas pelo Django em produção (index.html da SPA)."""

from django.test import TestCase, override_settings


class SpaIndexTestCase(TestCase):
    def setUp(self) -> None:
        import tempfile
        from pathlib import Path

        self._tmp = tempfile.TemporaryDirectory()
        self.dist = Path(self._tmp.name)
        (self.dist / "index.html").write_text("<!doctype html><title>Águas Claras</title>")

    def tearDown(self) -> None:
        self._tmp.cleanup()

    def test_rota_da_spa_devolve_index_sem_cache(self) -> None:
        with override_settings(FRONTEND_DIST=self.dist):
            resposta = self.client.get("/mapa")
        self.assertEqual(resposta.status_code, 200)
        self.assertIn("Águas Claras", b"".join(resposta.streaming_content).decode())
        self.assertEqual(resposta["Cache-Control"], "no-cache")

    def test_raiz_devolve_index(self) -> None:
        with override_settings(FRONTEND_DIST=self.dist):
            resposta = self.client.get("/")
        self.assertEqual(resposta.status_code, 200)

    def test_sem_build_responde_404(self) -> None:
        with override_settings(FRONTEND_DIST=self.dist / "inexistente"):
            resposta = self.client.get("/mapa")
        self.assertEqual(resposta.status_code, 404)

    def test_rota_desconhecida_da_api_continua_404_json(self) -> None:
        with override_settings(FRONTEND_DIST=self.dist):
            resposta = self.client.get("/api/v1/nao-existe/")
        self.assertEqual(resposta.status_code, 404)
        self.assertNotIn("Águas Claras", resposta.content.decode())

    def test_referrer_policy_envia_origem_para_os_tiles_do_osm(self) -> None:
        # O OpenStreetMap bloqueia tiles pedidos sem Referer ("Access blocked").
        with override_settings(FRONTEND_DIST=self.dist):
            resposta = self.client.get("/mapa")
        self.assertEqual(resposta["Referrer-Policy"], "strict-origin-when-cross-origin")
