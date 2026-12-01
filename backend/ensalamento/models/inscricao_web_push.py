from django.conf import settings
from django.db import models


class InscricaoWebPush(models.Model):
    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="inscricoes_web_push",
    )
    endpoint = models.URLField(max_length=1024, unique=True)
    p256dh = models.CharField(max_length=87)
    auth = models.CharField(max_length=22)
