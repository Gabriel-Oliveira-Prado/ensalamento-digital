from django.db import models

from .curso import Curso
from .sala import Sala


class SalaCurso(models.Model):
    pk = models.CompositePrimaryKey("sala", "curso")
    sala = models.ForeignKey(Sala, on_delete=models.CASCADE)
    curso = models.ForeignKey(Curso, on_delete=models.CASCADE)

    class Meta:
        db_table = "sala_curso"
