from django.contrib import admin
from django.test import SimpleTestCase

from .models import (
    Recurso,
    Curso,
    Sala,
    Disciplina,
    Semestre,
    Turma,
    Horario,
    Professor,
    Coordenador,
    Alocacao,
    SolicitacaoTroca,
    Historico,
)


class DjangoAdminTests(SimpleTestCase):
    def test_modelos_administraveis_estao_registrados(self):
        modelos = [
            Curso,
            Recurso,
            Sala,
            Disciplina,
            Semestre,
            Turma,
            Horario,
            Professor,
            Coordenador,
            Alocacao,
            SolicitacaoTroca,
            Historico,
        ]

        for modelo in modelos:
            with self.subTest(modelo=modelo.__name__):
                self.assertTrue(
                    admin.site.is_registered(modelo),
                    f"{modelo.__name__} não está registrado no Django Admin.",
                )
