
from django.conf import settings
from django.db import models


class Dispositivo(models.Model):

    usuario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="dispositivos",
    )

    token = models.CharField(max_length=255, unique=True)

    criado_em = models.DateTimeField(auto_now_add=True)

    atualizado_em = models.DateTimeField(auto_now=True)

    ativo = models.BooleanField(default=True)

    class Meta:
        db_table = "dispositivo"

    def __str__(self):
        return f"Dispositivo de {self.usuario}"
