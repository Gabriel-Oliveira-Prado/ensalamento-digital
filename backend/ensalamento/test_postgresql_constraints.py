from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from unittest import skipUnless
from uuid import uuid4

from django.db import IntegrityError, close_old_connections, connection
from django.test import TransactionTestCase

from contas.models import Usuario
from .models import Alocacao, Curso, Disciplina, Horario, Professor, Sala, Semestre


@skipUnless(
    connection.vendor == "postgresql",
    "PostgreSQL concurrency guard requires PostgreSQL.",
)
class AllocationConcurrencyTests(TransactionTestCase):
    def setUp(self):
        suffix = uuid4().hex[:8]
        suffix_number = int(suffix[:4], 16)
        self.test_email_prefix = f"concorrencia-{suffix}-"
        self.curso = Curso.objects.create(
            nome=f"Concorrência {suffix}",
            area="Tecnologia",
        )
        ano = 2000 + suffix_number % 20000
        while Semestre.objects.filter(ano=ano, periodo=1).exists():
            ano = 2000 + (ano - 1999) % 20000
        self.semestre = Semestre.objects.create(
            ano=ano,
            periodo=1,
        )
        self.disciplina = Disciplina.objects.create(
            curso=self.curso,
            nome="Teste de concorrência",
        )
        self.sala = Sala.objects.create(
            nome=f"Sala concorrência {suffix}",
            tipo=Sala.Tipo.SALA_AULA,
            andar="1",
            capacidade=30,
        )
        base_hour = 1 + suffix_number % 18
        while (
            Horario.objects.filter(
                dia_semana=1,
                hora_inicio=f"{base_hour:02d}:00",
                hora_fim=f"{base_hour + 2:02d}:00",
                turno="Manhã",
            ).exists()
            or Horario.objects.filter(
                dia_semana=1,
                hora_inicio=f"{base_hour + 1:02d}:00",
                hora_fim=f"{base_hour + 3:02d}:00",
                turno="Manhã",
            ).exists()
        ):
            base_hour = 1 + base_hour % 18
        self.horarios = [
            Horario.objects.create(
                dia_semana=1,
                hora_inicio=f"{base_hour:02d}:00:00",
                hora_fim=f"{base_hour + 2:02d}:00:00",
                turno="Manhã",
            ),
            Horario.objects.create(
                dia_semana=1,
                hora_inicio=f"{base_hour + 1:02d}:00:00",
                hora_fim=f"{base_hour + 3:02d}:00:00",
                turno="Manhã",
            ),
        ]
        self.professores = []
        for index in (1, 2):
            usuario = Usuario.objects.create_user(
                email=f"{self.test_email_prefix}{index}@teste.com",
                password="SenhaForte@123",
                tipo=Usuario.TipoUsuario.PROFESSOR,
            )
            self.professores.append(
                Professor.objects.create(
                    nome=f"Professor {index}",
                    email=f"{self.test_email_prefix}{index}@teste.com",
                    usuario=usuario,
                )
            )

    def _fixture_teardown(self):
        # Retained auth join tables make PostgreSQL's generic flush fail.
        if not hasattr(self, "semestre"):
            return
        Alocacao.objects.filter(semestre=self.semestre).delete()
        Horario.objects.filter(pk__in=[horario.pk for horario in self.horarios]).delete()
        Professor.objects.filter(pk__in=[professor.pk for professor in self.professores]).delete()
        Usuario.objects.filter(email__startswith=self.test_email_prefix).delete()
        self.disciplina.delete()
        self.sala.delete()
        self.semestre.delete()
        self.curso.delete()

    def test_concurrent_overlapping_inserts_allow_only_one_allocation(self):
        barrier = Barrier(2)

        def create_allocation(index):
            close_old_connections()
            try:
                barrier.wait(timeout=10)
                Alocacao.objects.create(
                    horario=self.horarios[index],
                    professor=self.professores[index],
                    sala=self.sala,
                    disciplina=self.disciplina,
                    semestre=self.semestre,
                )
                return "created"
            except IntegrityError as exc:
                cause = exc.__cause__
                if getattr(cause, "sqlstate", None) != "23P01":
                    raise
                return "conflict"
            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            outcomes = list(executor.map(create_allocation, (0, 1)))

        self.assertCountEqual(outcomes, ["created", "conflict"])
        self.assertEqual(
            Alocacao.objects.filter(
                semestre=self.semestre,
                sala=self.sala,
            ).count(),
            1,
        )
