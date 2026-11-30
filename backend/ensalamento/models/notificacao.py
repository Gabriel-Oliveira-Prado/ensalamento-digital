
from django.conf import settings
from django.db import models


class Notificacao(models.Model):

    destinatario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notificacoes",
    )

    titulo = models.CharField(max_length=150)

    mensagem = models.TextField()

    lida = models.BooleanField(default=False)

    criada_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notificacao"
        ordering = ["-criada_em"]

    def __str__(self):
        return self.titulo
