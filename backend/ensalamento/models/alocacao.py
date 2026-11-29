from django.db import models
from django.conf import settings

from .disciplina import Disciplina
from .horario import Horario
from .professor import Professor
from .semestre import Semestre
from .sala import Sala
from .turma import Turma


class Alocacao(models.Model):
    horario = models.ForeignKey(Horario, on_delete=models.PROTECT)
    professor = models.ForeignKey(Professor, on_delete=models.PROTECT)
    sala = models.ForeignKey(Sala, on_delete=models.PROTECT, null=True, blank=True)
    turma = models.ForeignKey(Turma, on_delete=models.PROTECT, null=True, blank=True)
    disciplina = models.ForeignKey(Disciplina, on_delete=models.PROTECT)
    semestre = models.ForeignKey(
        Semestre,
        on_delete=models.PROTECT,
    )
    coordenador = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        limit_choices_to={"tipo": "COORDENADOR"},
        related_name="alocacoes_coordenadas",
    )

    class Meta:
        db_table = "alocacao"
        constraints = [
            models.UniqueConstraint(
                fields=["sala", "horario", "semestre"],
                name="uq_sala_horario",
                deferrable=models.Deferrable.DEFERRED,
            ),
            models.UniqueConstraint(
                fields=["turma", "horario", "semestre"],
                name="uq_turma_horario",
                deferrable=models.Deferrable.DEFERRED,
            ),
            models.UniqueConstraint(
                fields=["professor", "horario", "semestre"],
                name="uq_prof_horario",
                deferrable=models.Deferrable.DEFERRED,
            ),
        ]
