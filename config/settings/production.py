"""Settings de produção (Render.com).

Variáveis de ambiente: SECRET_KEY, DATABASE_URL, RENDER_EXTERNAL_HOSTNAME (fornecida pelo
Render), CLOUDINARY_CLOUD_NAME/_API_KEY/_API_SECRET, TELEGRAM_BOT_TOKEN e
TELEGRAM_WEBHOOK_SECRET. Opcionais: DEBUG, DJANGO_ALLOWED_HOSTS, SECURE_SSL_REDIRECT.
"""

import logging
import os

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403

SECRET_KEY = os.environ.get("SECRET_KEY") or os.environ.get("DJANGO_SECRET_KEY")
if not SECRET_KEY:
    raise ImproperlyConfigured("Defina SECRET_KEY no ambiente de produção.")

# Em produção o DEBUG tem que ser falso; só liga com DEBUG=true explícito.
DEBUG = os.environ.get("DEBUG", "False").lower() == "true"

RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME")
ALLOWED_HOSTS = [
    host.strip() for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",") if host.strip()
]
if RENDER_EXTERNAL_HOSTNAME:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

CSRF_TRUSTED_ORIGINS = [f"https://{host}" for host in ALLOWED_HOSTS]

# O Render fornece DATABASE_URL a partir do PostgreSQL declarado no render.yaml.
DATABASES = {
    "default": dj_database_url.config(
        default=os.environ.get("DATABASE_URL", "sqlite:///db.sqlite3"),
        conn_max_age=600,
    )
}

# WhiteNoise serve os estáticos do Django e o build do React (raiz do site).
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")  # noqa: F405
WHITENOISE_ROOT = FRONTEND_DIST  # noqa: F405


def _arquivo_com_hash(path: str, url: str) -> bool:
    """Arquivos gerados pelo Vite em /assets/ têm hash no nome e podem ficar em cache longo."""
    return url.startswith("/assets/")


WHITENOISE_IMMUTABLE_FILE_TEST = _arquivo_com_hash
WHITENOISE_MIMETYPES = {
    ".webmanifest": "application/manifest+json",
    ".geojson": "application/geo+json",
}

# Django 5.2: STATICFILES_STORAGE e DEFAULT_FILE_STORAGE foram removidos; usa-se STORAGES.
_cloudinary = {
    "CLOUD_NAME": os.environ.get("CLOUDINARY_CLOUD_NAME", ""),
    "API_KEY": os.environ.get("CLOUDINARY_API_KEY", ""),
    "API_SECRET": os.environ.get("CLOUDINARY_API_SECRET", ""),
}
if all(_cloudinary.values()):
    # Fotos das denúncias no Cloudinary: o disco do Render é apagado a cada deploy.
    CLOUDINARY_STORAGE = {**_cloudinary, "PREFIX": "aguas-claras/"}
    _armazenamento_media = "cloudinary_storage.storage.MediaCloudinaryStorage"
else:
    logging.getLogger(__name__).warning(
        "Cloudinary não configurado: fotos das denúncias ficam no disco efêmero do Render."
    )
    _armazenamento_media = "django.core.files.storage.FileSystemStorage"

STORAGES = {
    "default": {"BACKEND": _armazenamento_media},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# Segurança (o Render termina o HTTPS no proxy).
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = os.environ.get("SECURE_SSL_REDIRECT", "True").lower() == "true"
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_HSTS_SECONDS = int(os.environ.get("SECURE_HSTS_SECONDS", "31536000"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "verbose": {
            "format": "{levelname} {asctime} {module} {message}",
            "style": "{",
        },
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "verbose"},
    },
    "root": {"level": "INFO", "handlers": ["console"]},
    "loggers": {
        "django": {"handlers": ["console"], "level": "INFO", "propagate": False},
        # O httpx registra a URL da API do Telegram, que contém o token.
        "httpx": {"handlers": ["console"], "level": "WARNING", "propagate": False},
    },
}
