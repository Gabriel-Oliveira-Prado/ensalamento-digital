from django.db import models
from django.db.models import F, Q


class Semestre(models.Model):
    ano = models.SmallIntegerField()
    periodo = models.SmallIntegerField(choices=[(1, "1"), (2, "2")])
    data_inicio = models.DateField(null=True, blank=True)
    data_fim = models.DateField(null=True, blank=True)

    class Meta:
        db_table = "semestre"
        constraints = [
            models.CheckConstraint(
                condition=Q(data_inicio__isnull=True)
                | Q(data_fim__isnull=True)
                | Q(data_fim__gte=F("data_inicio")),
                name="ck_semestre_datas",
            ),
            models.UniqueConstraint(
                fields=["ano", "periodo"],
                name="uq_semestre",
            ),
            models.CheckConstraint(
                condition=Q(periodo__in=[1, 2]), name="ck_semestre_per"
            ),
        ]

    def __str__(self):
        return f"{self.ano}.{self.periodo}"
