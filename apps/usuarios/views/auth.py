"""Views de autenticação por sessão e CSRF (CDU-006)."""

from django.contrib.auth import login, logout
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.usuarios.serializers import LoginSerializer, OperadorSerializer
from apps.usuarios.services import autenticar_operador


class CsrfCookieView(APIView):
    """Emite o cookie CSRF para clientes SPA (React).

    Método: GET | URL: /api/v1/auth/csrf/ | Permissão: AllowAny
    Entrada: nenhuma
    Saída (200): {"detail": "Cookie CSRF definido."} + cabeçalho Set-Cookie csrftoken.
    """

    permission_classes = [AllowAny]

    @method_decorator(ensure_csrf_cookie)
    def get(self, request) -> Response:
        return Response({"detail": "Cookie CSRF definido."}, status=status.HTTP_200_OK)


class LoginView(APIView):
    """Autentica um operador por e-mail e senha iniciando sessão Django (CDU-006).

    Método: POST | URL: /api/v1/auth/login/ | Permissão: AllowAny | Throttle: login
    Entrada: {"email": str, "senha": str}
    Saída (200): dados do operador autenticado com perfil e grupos.
    Erros: 400 (formato), 401 (credenciais inválidas), 403 (conta inativa), 429 (limite).
    """

    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request) -> Response:
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        operador = autenticar_operador(
            email=serializer.validated_data["email"],
            senha=serializer.validated_data["senha"],
        )
        login(request, operador)
        return Response(OperadorSerializer(operador).data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Encerra a sessão autenticada do operador atual.

    Método: POST | URL: /api/v1/auth/logout/ | Permissão: IsAuthenticated (padrão)
    Entrada: nenhuma
    Saída (204): sem conteúdo.
    """

    def post(self, request) -> Response:
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    """Retorna os dados, perfil e grupos do operador autenticado ("quem sou eu").

    Método: GET | URL: /api/v1/auth/me/ | Permissão: IsAuthenticated (padrão)
    Entrada: nenhuma
    Saída (200): dados do operador logado (id, nome, email, cpf, perfil, grupos, is_root).
    """

    def get(self, request) -> Response:
        return Response(OperadorSerializer(request.user).data, status=status.HTTP_200_OK)
