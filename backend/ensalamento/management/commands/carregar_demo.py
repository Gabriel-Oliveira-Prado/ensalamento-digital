from django.core.management.base import BaseCommand, CommandError
from django.core.management import call_command
from django.db import transaction
from ensalamento.models import (
    Alocacao,
    Curso,
    Disciplina,
    Horario,
    NecessitaDe,
    Possui,
    Professor,
    Recurso,
    Sala,
    SalaCurso,
    Semestre,
    Turma,
)


class Command(BaseCommand):
    help = "Cria um semestre fictício reproduzível, sem apagar dados e sem executar DDL SQL."

    def handle(self, *args, **options):
        with transaction.atomic():
            for model in [
                Alocacao,
                Curso,
                Disciplina,
                Horario,
                Professor,
                Sala,
                Semestre,
                Turma,
                Recurso,
            ]:
                if model.objects.exists():
                    raise CommandError(
                        "Os cadastros de domínio devem estar vazios. Nenhum dado foi apagado."
                    )
            curso = Curso.objects.create(
                nome="Curso de Demonstração", sigla="DEMO", area="Tecnologia"
            )
            disciplina = Disciplina.objects.create(
                nome="Disciplina de Demonstração",
                curso=curso,
                codigo="DEMO01",
                carga_horaria=60,
            )
            semestre = Semestre.objects.create(
                ano=2026, periodo=2, data_inicio="2026-07-01", data_fim="2026-12-31"
            )
            recurso = Recurso.objects.create(nome="Projetor Demo")
            NecessitaDe.objects.create(disciplina=disciplina, recurso=recurso)
            for grupo in [1, 2]:
                sala = Sala.objects.create(
                    nome=f"DEMO{grupo}",
                    andar="Térreo",
                    bloco="A",
                    capacidade=40,
                    tipo="Sala de aula",
                )
                SalaCurso.objects.create(sala=sala, curso=curso)
                Possui.objects.create(sala=sala, recurso=recurso)
                turma = Turma.objects.create(
                    curso=curso, periodo=2, turno="Manhã", grupo=grupo, qtd_aluno=30
                )
                professor = Professor.objects.create(nome=f"Professor Demo {grupo}")
                for dia in [1, 3, 5]:
                    horario, _ = Horario.objects.get_or_create(
                        dia_semana=dia,
                        hora_inicio="08:00",
                        hora_fim="10:00",
                        turno="Manhã",
                    )
                    Alocacao.objects.create(
                        professor=professor,
                        turma=turma,
                        sala=sala,
                        disciplina=disciplina,
                        horario=horario,
                        semestre=semestre,
                    )
                if grupo == 1:
                    professor_demo_id = professor.pk
            call_command(
                "criar_usuarios_teste",
                professor_id=professor_demo_id,
                stdout=self.stdout,
            )
        self.stdout.write(
            self.style.SUCCESS(
                "Demo carregada: 6 aulas, 2 salas, 2 professores fictícios e contas de professor/coordenação. Consulte as credenciais no README."
            )
        )
