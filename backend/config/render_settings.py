"""Configuração de produção do Render; use DJANGO_SETTINGS_MODULE=config.render_settings."""

import os
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured

from .settings import *  # noqa: F403


if len(SECRET_KEY) < 50 or SECRET_KEY.startswith("django-insecure-"):  # noqa: F405
    raise ImproperlyConfigured("Defina DJANGO_SECRET_KEY com uma chave aleatória de pelo menos 50 caracteres.")

if DATABASES["default"]["ENGINE"] != "django.db.backends.postgresql":  # noqa: F405
    raise ImproperlyConfigured("O ambiente Render requer PostgreSQL.")
database_options = DATABASES["default"].setdefault("OPTIONS", {})  # noqa: F405
if database_options.get("sslmode") not in {"require", "verify-ca", "verify-full"}:
    database_options["sslmode"] = "require"

CORS_ALLOWED_ORIGINS = csv_env(  # noqa: F405
    "CORS_ALLOWED_ORIGINS", "https://ensalamento-digital.vercel.app"
)
for variable, origins in (
    ("CORS_ALLOWED_ORIGINS", CORS_ALLOWED_ORIGINS),
    ("CSRF_TRUSTED_ORIGINS", CSRF_TRUSTED_ORIGINS),  # noqa: F405
):
    for origin in origins:
        try:
            parts = urlsplit(origin)
            if (
                parts.scheme == "https"
                and parts.hostname
                and (parts.port is None or parts.port > 0)
                and "*" not in parts.netloc
                and parts.username is None
                and not parts.path
                and "?" not in origin
                and "#" not in origin
                and not any(character.isspace() for character in origin)
            ):
                continue
        except ValueError:
            pass
        raise ImproperlyConfigured(f"{variable} deve conter origens HTTPS exatas, sem caminho.")

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
# O Render consulta a porta interna por HTTP. A borda redireciona o tráfego público.
SECURE_REDIRECT_EXEMPT = [r"^healthz/$"]
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
SECURE_CROSS_ORIGIN_OPENER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"
SECURE_HSTS_SECONDS = int(os.environ.get("DJANGO_SECURE_HSTS_SECONDS", "3600"))
SECURE_HSTS_INCLUDE_SUBDOMAINS = False

# E-mail só poderá ser enviado após configurar um servidor SMTP no ambiente.
MAILERS = {
    "default": {
        "BACKEND": "django.core.mail.backends.smtp.EmailBackend",
        "OPTIONS": {
            "host": os.environ.get("SMTP_HOST", "localhost"),
            "port": int(os.environ.get("SMTP_PORT", "587")),
            "username": os.environ.get("SMTP_USER", ""),
            "password": os.environ.get("SMTP_PASSWORD", ""),
            "use_tls": True,
            "timeout": 10,
        },
    }
}

MIDDLEWARE = list(MIDDLEWARE)  # noqa: F405
MIDDLEWARE.insert(1, "whitenoise.middleware.WhiteNoiseMiddleware")
STATIC_ROOT = BASE_DIR / "staticfiles"  # noqa: F405
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
ROOT_URLCONF = "config.render_urls"
