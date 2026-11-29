from django.db import models

from .disciplina import Disciplina
from .recurso import Recurso


class NecessitaDe(models.Model):
    pk = models.CompositePrimaryKey("disciplina", "recurso")
    disciplina = models.ForeignKey(
        Disciplina,
        on_delete=models.CASCADE,
        related_name="recursos_necessarios",
    )
    recurso = models.ForeignKey(
        Recurso,
        on_delete=models.CASCADE,
        related_name="disciplinas_necessitantes",
    )

    class Meta:
        db_table = "disciplina_recurso"
