from django.contrib import admin
from django.test import SimpleTestCase

from .models import (
    Recurso,
    Sala,
    Possui,
    Disciplina,
    NecessitaDe,
    Semestre,
    Turma,
    Horario,
    Professor,
    Coordenador,
    Alocacao,
    SolicitacaoTroca,
    Historico,
    Curso,
    SalaCurso,
)


class DjangoAdminTests(SimpleTestCase):
    def test_todos_os_modelos_estao_registrados(self):
        modelos = [
            Curso,
            SalaCurso,
            Recurso,
            Sala,
            Possui,
            Disciplina,
            NecessitaDe,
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
