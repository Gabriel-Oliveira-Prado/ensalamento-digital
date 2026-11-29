from django.db import models

from .recurso import Recurso
from .sala import Sala


class Possui(models.Model):
    pk = models.CompositePrimaryKey("sala", "recurso")
    sala = models.ForeignKey(
        Sala,
        on_delete=models.CASCADE,
        related_name="recursos_possuidos",
    )
    recurso = models.ForeignKey(
        Recurso,
        on_delete=models.CASCADE,
        related_name="salas_possuidoras",
    )

    class Meta:
        db_table = "sala_recurso"
