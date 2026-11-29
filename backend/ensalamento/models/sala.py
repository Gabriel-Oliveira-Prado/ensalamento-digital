from django.db import models


class Sala(models.Model):
    capacidade = models.IntegerField()
    nome = models.CharField(max_length=80, unique=True)
    tipo = models.CharField(
        max_length=15,
        choices=[("Laboratório", "Laboratório"), ("Sala de aula", "Sala de aula")],
    )
    bloco = models.CharField(max_length=10, null=True, blank=True)
    andar = models.CharField(max_length=20)
    ativa = models.BooleanField(default=True)

    class Meta:
        db_table = "sala"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(capacidade__gt=0), name="ck_capacidade"
            ),
            models.CheckConstraint(
                condition=models.Q(tipo__in=["Laboratório", "Sala de aula"]),
                name="ck_sala_tipo",
            ),
        ]

    def __str__(self):
        return self.nome
