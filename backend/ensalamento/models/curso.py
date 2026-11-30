from django.db import models


class Curso(models.Model):
    nome = models.CharField(max_length=120, unique=True)
    sigla = models.CharField(max_length=15, unique=True, null=True, blank=True)
    area = models.CharField(max_length=40)

    class Meta:
        db_table = "curso"

    def __str__(self):
        return self.nome
