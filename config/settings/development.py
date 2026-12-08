"""Settings de desenvolvimento (padrão do `manage.py` e dos testes)."""

import os
import secrets

from .base import *  # noqa: F403

DEBUG = os.environ.get("DJANGO_DEBUG", "true").lower() in {"1", "true", "yes"}

# Sem segredo versionado: usa o do ambiente ou gera um por processo (sessões não sobrevivem
# a um reinício do servidor, o que é aceitável em desenvolvimento).
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY") or secrets.token_urlsafe(50)

ALLOWED_HOSTS = [
    host.strip()
    for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if host.strip()
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / os.environ.get("DJANGO_SQLITE_PATH", "db.sqlite3"),  # noqa: F405
    }
}
