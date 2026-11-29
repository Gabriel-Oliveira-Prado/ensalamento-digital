from django.db import models
from django.db.models import F, Q
from .choices import Turno


class Horario(models.Model):
    dia_semana = models.SmallIntegerField()
    hora_inicio = models.TimeField()
    hora_fim = models.TimeField()
    turno = models.CharField(max_length=5, choices=Turno.choices)

    class Meta:
        db_table = "horario"
        constraints = [
            models.CheckConstraint(
                condition=Q(hora_fim__gt=F("hora_inicio")), name="ck_horario"
            ),
            models.CheckConstraint(
                condition=Q(dia_semana__range=(1, 6)), name="ck_dia_semana"
            ),
            models.CheckConstraint(
                condition=Q(turno__in=Turno.values), name="ck_horario_turno"
            ),
            models.UniqueConstraint(
                fields=["dia_semana", "hora_inicio", "hora_fim", "turno"],
                name="uq_horario",
            ),
        ]
