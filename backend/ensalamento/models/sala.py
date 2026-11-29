from django.core.validators import MinValueValidator
from django.db import models


class Sala(models.Model):
    class Tipo(models.TextChoices):
        LABORATORIO = "Laboratório", "Laboratório"
        SALA_AULA = "Sala de aula", "Sala de aula"

    nome = models.CharField(max_length=80, unique=True)
    tipo = models.CharField(max_length=15, choices=Tipo.choices)
    bloco = models.CharField(max_length=10, null=True, blank=True)
    andar = models.CharField(max_length=20)
    capacidade = models.IntegerField(validators=[MinValueValidator(1)])
    ativa = models.BooleanField(default=True)
    cursos = models.ManyToManyField(
        "Curso",
        through="SalaCurso",
        related_name="salas",
        blank=True,
    )
    recursos = models.ManyToManyField(
        "Recurso",
        through="Possui",
        related_name="salas",
        blank=True,
    )

    class Meta:
        db_table = "sala"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(capacidade__gt=0),
                name="ck_capacidade",
            ),
            models.CheckConstraint(
                condition=models.Q(tipo__in=["Laboratório", "Sala de aula"]),
                name="ck_sala_tipo",
            ),
        ]

    def __str__(self):
        return self.nome
