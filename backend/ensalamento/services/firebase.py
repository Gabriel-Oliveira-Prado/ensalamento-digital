
import os
from pathlib import Path

import firebase_admin
from firebase_admin import credentials, messaging
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def obter_app_firebase():
    """
    Inicializa o Firebase apenas quando necessário.
    """

    try:
        return firebase_admin.get_app()
    except ValueError:
        pass

    caminho_credenciais = os.environ.get("FIREBASE_CREDENTIALS_PATH")

    if not caminho_credenciais:
        raise ImproperlyConfigured(
            "Configure FIREBASE_CREDENTIALS_PATH no arquivo .env."
        )

    caminho = Path(caminho_credenciais)

    if not caminho.is_absolute():
        caminho = settings.BASE_DIR / caminho

    if not caminho.exists():
        raise ImproperlyConfigured(
            f"Arquivo de credenciais Firebase não encontrado: {caminho}"
        )

    credencial = credentials.Certificate(str(caminho))

    return firebase_admin.initialize_app(credencial)


def enviar_notificacao_push(token, titulo, mensagem, dados=None):
    """
    Envia uma notificação push para um dispositivo.
    """

    app = obter_app_firebase()

    notificacao = messaging.Message(
        notification=messaging.Notification(
            title=titulo,
            body=mensagem,
        ),
        data={
            str(chave): str(valor)
            for chave, valor in (dados or {}).items()
        },
        token=token,
    )

    return messaging.send(notificacao, app=app)
