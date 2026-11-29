from django.db import models
from django.conf import settings

from .alocacao import Alocacao
from .sala import Sala
from .solicitacao_troca import SolicitacaoTroca


class Historico(models.Model):
    data_alteracao = models.DateTimeField(auto_now_add=True)
    motivo = models.TextField(null=True, blank=True)
    alocacao = models.ForeignKey(
        Alocacao,
        on_delete=models.PROTECT,
        related_name="historico",
    )
    dados_anteriores = models.JSONField(default=dict, blank=True)
    dados_novos = models.JSONField(default=dict, blank=True)
    realizado_por = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        db_column="usuario_id",
        on_delete=models.PROTECT,
        related_name="historicos_ensalamento",
    )
    sala_anterior = models.ForeignKey(
        Sala,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="historicos_sala_anterior",
    )
    sala_nova = models.ForeignKey(
        Sala,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="historicos_sala_nova",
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

    @property
    def usuario(self):
        return self.realizado_por

    @property
    def usuario_id(self):
        return self.realizado_por_id
