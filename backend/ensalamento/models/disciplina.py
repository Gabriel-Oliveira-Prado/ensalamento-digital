from django.db import models


class Disciplina(models.Model):
    curso = models.ForeignKey(
        "Curso",
        on_delete=models.PROTECT,
        related_name="disciplinas",
    )
    nome = models.CharField(max_length=150)
    codigo = models.CharField(max_length=20, unique=True, null=True, blank=True)
    carga_horaria = models.PositiveIntegerField(
        null=True,
        blank=True,
    )
    recursos = models.ManyToManyField(
        "Recurso",
        through="NecessitaDe",
        related_name="disciplinas",
        blank=True,
    )

    class Meta:
        db_table = "disciplina"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(carga_horaria__isnull=True)
                | models.Q(carga_horaria__gt=0),
                name="ck_carga_horaria",
            ),
        ]

    def __str__(self):
        return self.nome
