import json
import logging
import os
from urllib.parse import urlsplit

from py_vapid import Vapid
from pywebpush import WebPushException, webpush
from requests import RequestException, Session

from ..models import InscricaoWebPush

logger = logging.getLogger(__name__)


def endpoint_web_push_valido(endpoint):
    url = urlsplit(endpoint)
    host = url.hostname or ""
    return (
        url.scheme == "https"
        and url.netloc == host
        and url.path.startswith("/")
        and not url.fragment
        and (
            host in {"fcm.googleapis.com", "updates.push.services.mozilla.com"}
            or host.endswith(".push.apple.com")
        )
    )


class SessaoWebPush(Session):
    def post(self, url, *args, **kwargs):
        return super().post(url, *args, **kwargs, allow_redirects=False)


def enviar_notificacao_push(notificacao):
    chave = os.environ.get("WEB_PUSH_VAPID_PRIVATE_KEY", "").strip()
    contato = os.environ.get("WEB_PUSH_VAPID_SUBJECT", "").strip()
    if not chave or not contato:
        return

    try:
        vapid = Vapid.from_pem(chave.encode("utf-8"))
    except (TypeError, ValueError):
        logger.error("Chave privada VAPID invalida.")
        return

    mensagem = json.dumps({
        "titulo": notificacao.titulo,
        "mensagem": notificacao.mensagem,
    })
    with SessaoWebPush() as sessao:
        for inscricao in notificacao.destinatario.inscricoes_web_push.all():
            if not endpoint_web_push_valido(inscricao.endpoint):
                continue
            try:
                webpush(
                    subscription_info={
                        "endpoint": inscricao.endpoint,
                        "keys": {"p256dh": inscricao.p256dh, "auth": inscricao.auth},
                    },
                    data=mensagem,
                    vapid_private_key=vapid,
                    vapid_claims={"sub": contato},
                    ttl=3600,
                    timeout=3,
                    requests_session=sessao,
                )
            except WebPushException as erro:
                if erro.response is not None and erro.response.status_code in (404, 410):
                    InscricaoWebPush.objects.filter(
                        pk=inscricao.pk,
                        usuario_id=inscricao.usuario_id,
                        p256dh=inscricao.p256dh,
                        auth=inscricao.auth,
                    ).delete()
                else:
                    logger.warning("Falha no Web Push do aviso %s.", notificacao.pk)
            except (RequestException, ValueError):
                logger.warning("Falha no Web Push do aviso %s.", notificacao.pk)
