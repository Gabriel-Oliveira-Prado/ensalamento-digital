from django.db import models
from django.conf import settings
from django.utils import timezone

from .alocacao import Alocacao
from .solicitacao_troca import SolicitacaoTroca


class Historico(models.Model):
    data_alteracao = models.DateTimeField(default=timezone.now)
    motivo = models.TextField(null=True, blank=True)
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    sala_anterior = models.ForeignKey(
        "ensalamento.Sala",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="historicos_saida",
    )
    sala_nova = models.ForeignKey(
        "ensalamento.Sala",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="historicos_entrada",
    )
    alocacao = models.ForeignKey(
        Alocacao,
        on_delete=models.PROTECT,
        related_name="historico",
    )
    solicitacao_troca = models.ForeignKey(
        SolicitacaoTroca,
        on_delete=models.PROTECT,
        related_name="historicos",
        null=True,
        blank=True,
    )

    class Meta:
        db_table = "historico"
