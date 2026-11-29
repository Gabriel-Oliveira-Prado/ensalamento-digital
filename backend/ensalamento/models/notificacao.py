from django.conf import settings
from django.db import models

from .alocacao import Alocacao


class Notificacao(models.Model):
    class Tipo(models.TextChoices):
        ALOCACAO_CRIADA = "ALOCACAO_CRIADA", "Alocação criada"
        ALOCACAO_ATUALIZADA = "ALOCACAO_ATUALIZADA", "Alocação atualizada"
        ALOCACAO_REMOVIDA = "ALOCACAO_REMOVIDA", "Alocação removida"
        ALOCACAO_TROCADA = "ALOCACAO_TROCADA", "Sala/horário trocados"

    destinatario = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="notificacoes",
    )
    tipo = models.CharField(max_length=30, choices=Tipo.choices)
    titulo = models.CharField(max_length=120)
    mensagem = models.CharField(max_length=255)
    # SET_NULL: a notificação continua existindo mesmo se a alocação for apagada.
    alocacao = models.ForeignKey(
        Alocacao,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="notificacoes",
    )
    lida = models.BooleanField(default=False)
    criada_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "notificacao"
        ordering = ["-id"]
        indexes = [
            models.Index(
                fields=["destinatario", "-id"],
                name="ix_notificacao_dest_id",
            ),
        ]

    def __str__(self):
        return f"Notificação #{self.id} para {self.destinatario_id}"
