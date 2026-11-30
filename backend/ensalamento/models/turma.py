from django.db import models
from .choices import Turno


class Turma(models.Model):
    curso = models.ForeignKey(
        "Curso",
        on_delete=models.PROTECT,
        related_name="turmas",
    )
    periodo = models.SmallIntegerField()
    turno = models.CharField(max_length=5, choices=Turno.choices)
    qtd_aluno = models.IntegerField(null=True, blank=True)
    grupo = models.SmallIntegerField(default=1)

    class Meta:
        db_table = "turma"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(periodo__range=(1, 12)), name="ck_turma_periodo"
            ),
            models.CheckConstraint(
                condition=models.Q(turno__in=Turno.values), name="ck_turma_turno"
            ),
            models.CheckConstraint(
                condition=models.Q(grupo__gte=1), name="ck_turma_grupo"
            ),
            models.UniqueConstraint(
                fields=["curso", "periodo", "turno", "grupo"],
                name="uq_turma",
            ),
        ]

    def __str__(self):
        return f"{self.curso} · {self.periodo}º · {self.turno} · grupo {self.grupo}"
