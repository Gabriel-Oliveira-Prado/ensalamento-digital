"""Somente para a suíte de testes; nunca utilizar em um servidor."""

from .settings import *  # noqa: F403

PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
