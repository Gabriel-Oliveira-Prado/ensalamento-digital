from django.db import models
from django.utils import timezone
from .sala import Sala

from .alocacao import Alocacao
from .professor import Professor


class SolicitacaoTroca(models.Model):
    class Status(models.TextChoices):
        PENDENTE = "Pendente", "Pendente"
        APROVADA = "Aprovada", "Aprovada"
        RECUSADA = "Recusada", "Recusada"

    class TipoTroca(models.TextChoices):
        SALA = "SALA", "Sala"
        HORARIO = "HORARIO", "Horário"
        AMBOS = "AMBOS", "Sala e Horário"

    data_solicitacao = models.DateField(default=timezone.localdate)
    motivo = models.TextField()
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.PENDENTE,
    )
    tipo_troca = models.CharField(
        max_length=30,
        choices=TipoTroca.choices,
    )
    alocacao_origem = models.ForeignKey(
        Alocacao,
        on_delete=models.PROTECT,
        related_name="solicitacoes_origem",
    )
    alocacao_destino = models.ForeignKey(
        Alocacao,
        on_delete=models.PROTECT,
        related_name="solicitacoes_destino",
        null=True,
        blank=True,
    )
    professor = models.ForeignKey(
        Professor,
        on_delete=models.PROTECT,
        related_name="solicitacoes_troca",
        db_column="professor_id",
    )
    sala_desejada = models.ForeignKey(
        Sala,
        on_delete=models.PROTECT,
        related_name="solicitacoes_troca",
    )

    class Meta:
        db_table = "solicitacao_troca"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(alocacao_destino__isnull=True)
                | ~models.Q(alocacao_destino=models.F("alocacao_origem")),
                name="ck_troca_destino",
            ),
        ]

    def __str__(self):
        return f"Solicitação #{self.id} ({self.status})"
