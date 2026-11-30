from django.db import models

from contas.models import Usuario


class CoordenadorManager(models.Manager):
    def get_queryset(self):
        return super().get_queryset().filter(
            tipo=Usuario.TipoUsuario.COORDENADOR,
        )


class Coordenador(Usuario):
    objects = CoordenadorManager()

    class Meta:
        proxy = True

    @property
    def usuario(self):
        return self
