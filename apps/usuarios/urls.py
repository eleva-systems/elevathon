"""Rotas de autenticação e gestão de operadores."""

from django.urls import path

from apps.usuarios.views import (
    CsrfCookieView,
    LoginView,
    LogoutView,
    MeView,
    OperadorDeleteView,
    OperadorListCreateView,
)

urlpatterns = [
    path("auth/csrf/", CsrfCookieView.as_view(), name="auth-csrf"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/me/", MeView.as_view(), name="auth-me"),
    path("operadores/", OperadorListCreateView.as_view(), name="operadores-list-create"),
    path("operadores/<int:pk>/", OperadorDeleteView.as_view(), name="operadores-delete"),
]
