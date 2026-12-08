"""Testes das regras de negócio dos services de usuários (CDU-001, CDU-002 e CDU-006)."""

from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.core.constants import GRUPO_ADMINISTRADOR, GRUPO_TECNICO
from apps.usuarios.models import Operador
from apps.usuarios.services import (
    ContaInativaError,
    CredenciaisInvalidasError,
    autenticar_operador,
    cadastrar_operador,
    excluir_operador,
    obter_perfil_operador,
)


class OperadoresServiceTestCase(TestCase):
    def setUp(self):
        self.admin = cadastrar_operador(
            email="admin@aguaclara.test",
            nome="Admin Principal",
            cpf="111.444.777-35",
            senha="SenhaSegura@2026!",
            perfil=GRUPO_ADMINISTRADOR,
        )
        self.admin.is_root = True
        self.admin.save(update_fields=["is_root"])

    def test_cadastrar_operador_tecnico_com_sucesso(self):
        tecnico = cadastrar_operador(
            email="  Tecnico.Novo@AguaClara.Test ",
            nome="  Maria Técnica  ",
            cpf="529.982.247-25",
            senha="OutraSenha#2026!",
            criado_por=self.admin,
        )

        self.assertEqual(tecnico.email, "tecnico.novo@aguaclara.test")
        self.assertEqual(tecnico.nome, "Maria Técnica")
        self.assertEqual(tecnico.cpf, "52998224725")
        self.assertTrue(tecnico.is_active)
        self.assertFalse(tecnico.is_excluido)
        self.assertEqual(tecnico.criado_por, self.admin)
        self.assertEqual(obter_perfil_operador(tecnico), GRUPO_TECNICO)
        self.assertTrue(tecnico.check_password("OutraSenha#2026!"))

    def test_cadastrar_operador_rejeita_senha_fraca_e_cpf_invalido(self):
        with self.assertRaises(ValidationError) as ctx:
            cadastrar_operador(
                email="invalido@aguaclara.test",
                nome="Usuário Fraco",
                cpf="12345678900",
                senha="123",
            )

        erros = ctx.exception.message_dict
        self.assertIn("cpf", erros)
        self.assertIn("senha", erros)

    def test_cadastrar_operador_rejeita_perfil_invalido(self):
        with self.assertRaises(ValidationError) as ctx:
            cadastrar_operador(
                email="perfil@aguaclara.test",
                nome="Teste Perfil",
                cpf="52998224725",
                senha="SenhaSegura@2026!",
                perfil="Visitante",
            )
        self.assertIn("perfil", ctx.exception.message_dict)

    def test_cadastrar_operador_rejeita_email_e_cpf_duplicados_mesmo_entre_excluidos(self):
        tecnico = cadastrar_operador(
            email="dup@aguaclara.test",
            nome="Técnico Original",
            cpf="52998224725",
            senha="SenhaSegura@2026!",
            criado_por=self.admin,
        )
        excluir_operador(operador=tecnico, solicitado_por=self.admin)

        with self.assertRaises(ValidationError) as ctx:
            cadastrar_operador(
                email="DUP@aguaclara.test",
                nome="Outro Nome",
                cpf="529.982.247-25",
                senha="SenhaSegura@2026!",
            )

        erros = ctx.exception.message_dict
        self.assertIn("email", erros)
        self.assertIn("cpf", erros)

    def test_excluir_operador_faz_soft_delete_e_inativa_conta(self):
        tecnico = cadastrar_operador(
            email="remover@aguaclara.test",
            nome="Técnico Remover",
            cpf="52998224725",
            senha="SenhaSegura@2026!",
            criado_por=self.admin,
        )

        resultado = excluir_operador(operador=tecnico, solicitado_por=self.admin)
        self.assertTrue(resultado.is_excluido)
        self.assertFalse(resultado.is_active)
        self.assertFalse(Operador.objects.filter(pk=tecnico.pk).exists())
        self.assertTrue(Operador.todos_objetos.filter(pk=tecnico.pk).exists())

    def test_excluir_operador_bloqueia_autoexclusao_e_root(self):
        outro_admin = cadastrar_operador(
            email="admin2@aguaclara.test",
            nome="Segundo Admin",
            cpf="52998224725",
            senha="SenhaSegura@2026!",
            perfil=GRUPO_ADMINISTRADOR,
            criado_por=self.admin,
        )

        with self.assertRaises(ValidationError):
            excluir_operador(operador=outro_admin, solicitado_por=outro_admin)

        with self.assertRaises(ValidationError):
            excluir_operador(operador=self.admin, solicitado_por=outro_admin)


class AutenticacaoServiceTestCase(TestCase):
    def setUp(self):
        self.admin = cadastrar_operador(
            email="admin@aguaclara.test",
            nome="Admin",
            cpf="11144477735",
            senha="SenhaSegura@2026!",
            perfil=GRUPO_ADMINISTRADOR,
        )
        self.tecnico = cadastrar_operador(
            email="tec@aguaclara.test",
            nome="Técnico",
            cpf="52998224725",
            senha="SenhaTecnico@2026!",
            perfil=GRUPO_TECNICO,
        )

    def test_autenticar_operador_sucesso_case_insensitive(self):
        usuario = autenticar_operador(email="  TEC@AGUACLARA.TEST ", senha="SenhaTecnico@2026!")
        self.assertEqual(usuario.pk, self.tecnico.pk)
        self.assertEqual(obter_perfil_operador(usuario), GRUPO_TECNICO)
        self.assertEqual(obter_perfil_operador(self.admin), GRUPO_ADMINISTRADOR)

    def test_autenticar_operador_rejeita_credenciais_invalidas_com_mensagem_generica(self):
        with self.assertRaises(CredenciaisInvalidasError):
            autenticar_operador(email="tec@aguaclara.test", senha="errada")

        with self.assertRaises(CredenciaisInvalidasError):
            autenticar_operador(email="naoexiste@aguaclara.test", senha="SenhaTecnico@2026!")

    def test_autenticar_operador_rejeita_conta_inativa_sem_vazar_quando_senha_erra(self):
        excluir_operador(operador=self.tecnico, solicitado_por=self.admin)

        # Senha errada continua retornando erro genérico (evita enumeração)
        with self.assertRaises(CredenciaisInvalidasError):
            autenticar_operador(email="tec@aguaclara.test", senha="errada")

        # Senha correta informa conta inativa (CDU-006 Fluxo Alternativo II)
        with self.assertRaises(ContaInativaError):
            autenticar_operador(email="tec@aguaclara.test", senha="SenhaTecnico@2026!")
