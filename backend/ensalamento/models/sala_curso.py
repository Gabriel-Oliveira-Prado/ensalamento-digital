from django.db import models

from .curso import Curso
from .sala import Sala


class SalaCurso(models.Model):
    sala = models.ForeignKey(Sala, on_delete=models.CASCADE)
    curso = models.ForeignKey(Curso, on_delete=models.CASCADE)

    class Meta:
        db_table = "sala_curso"
        constraints = [
            models.UniqueConstraint(fields=["sala", "curso"], name="uq_sala_curso")
        ]
