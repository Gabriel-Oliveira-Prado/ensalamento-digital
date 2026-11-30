from django.db import models


class Turno(models.TextChoices):
    MANHA = "Manhã", "Manhã"
    TARDE = "Tarde", "Tarde"
    NOITE = "Noite", "Noite"
