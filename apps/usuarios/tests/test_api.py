"""Testes de API, permissões, CSRF e throttling do app usuarios."""

from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO
from apps.usuarios.services import cadastrar_operador, excluir_operador


class UsuariosApiTestCase(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)
        self.client = APIClient()

        self.admin = cadastrar_operador(
            email="admin.api@aguaclara.test",
            nome="Admin API",
            cpf="11144477735",
            senha="SenhaAdmin@2026!",
            perfil=GRUPO_ADMINISTRADOR,
        )
        self.admin.is_root = True
        self.admin.save(update_fields=["is_root"])

        self.tecnico = cadastrar_operador(
            email="tecnico.api@aguaclara.test",
            nome="Técnico API",
            cpf="52998224725",
            senha="SenhaTecnico@2026!",
            perfil=GRUPO_TECNICO,
            criado_por=self.admin,
        )

    def test_fluxo_csrf_login_me_e_logout(self):
        # Cookie CSRF emitido publicamente
        resp_csrf = self.client.get("/api/v1/auth/csrf/")
        self.assertEqual(resp_csrf.status_code, 200)
        self.assertIn("csrftoken", resp_csrf.cookies)

        # /me/ sem login -> 403 (default deny com SessionAuthentication)
        self.assertEqual(self.client.get("/api/v1/auth/me/").status_code, 403)

        # Login inválido -> 401 padronizado
        resp_err = self.client.post(
            "/api/v1/auth/login/",
            {"email": "tecnico.api@aguaclara.test", "senha": "errada"},
            format="json",
        )
        self.assertEqual(resp_err.status_code, 401)
        self.assertIn("erro", resp_err.json())

        # Login válido -> 200 + sessão ativa
        resp_ok = self.client.post(
            "/api/v1/auth/login/",
            {"email": "tecnico.api@aguaclara.test", "senha": "SenhaTecnico@2026!"},
            format="json",
        )
        self.assertEqual(resp_ok.status_code, 200)
        self.assertEqual(resp_ok.json()["perfil"], GRUPO_TECNICO)
        self.assertEqual(resp_ok.json()["grupos"], [GRUPO_TECNICO])

        resp_me = self.client.get("/api/v1/auth/me/")
        self.assertEqual(resp_me.status_code, 200)
        self.assertEqual(resp_me.json()["email"], "tecnico.api@aguaclara.test")

        # Logout encerra sessão
        resp_out = self.client.post("/api/v1/auth/logout/")
        self.assertEqual(resp_out.status_code, 204)
        self.assertEqual(self.client.get("/api/v1/auth/me/").status_code, 403)

    def test_login_conta_inativa_retorna_403(self):
        excluir_operador(operador=self.tecnico, solicitado_por=self.admin)
        resp = self.client.post(
            "/api/v1/auth/login/",
            {"email": "tecnico.api@aguaclara.test", "senha": "SenhaTecnico@2026!"},
            format="json",
        )
        self.assertEqual(resp.status_code, 403)
        self.assertIn("erro", resp.json())

    def test_login_aplica_throttling_429(self):
        with patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"login": "2/minute"}):
            for _ in range(2):
                r = self.client.post(
                    "/api/v1/auth/login/",
                    {"email": "tecnico.api@aguaclara.test", "senha": "errada"},
                    format="json",
                )
                self.assertEqual(r.status_code, 401)

            bloqueada = self.client.post(
                "/api/v1/auth/login/",
                {"email": "tecnico.api@aguaclara.test", "senha": "errada"},
                format="json",
            )
            self.assertEqual(bloqueada.status_code, 429)

    def test_gestao_operadores_restrita_a_administrador(self):
        # Anônimo -> 403
        self.assertEqual(self.client.get("/api/v1/operadores/").status_code, 403)

        # Técnico -> 403
        self.client.force_authenticate(user=self.tecnico)
        self.assertEqual(self.client.get("/api/v1/operadores/").status_code, 403)
        self.assertEqual(
            self.client.delete(f"/api/v1/operadores/{self.admin.pk}/").status_code,
            403,
        )

        # Administrador -> 200, 201 e 204
        self.client.force_authenticate(user=self.admin)
        lista = self.client.get("/api/v1/operadores/")
        self.assertEqual(lista.status_code, 200)
        self.assertEqual(lista.json()["count"], 2)

        # Autoexclusão -> 400
        auto = self.client.delete(f"/api/v1/operadores/{self.admin.pk}/")
        self.assertEqual(auto.status_code, 400)

        # Exclusão válida de técnico -> 204
        rem = self.client.delete(f"/api/v1/operadores/{self.tecnico.pk}/")
        self.assertEqual(rem.status_code, 204)
