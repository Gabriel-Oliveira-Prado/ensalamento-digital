
from django.conf import settings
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
    help = (
        "Cria uma base fictícia de demonstração para um semestre letivo, "
        "sem apagar dados existentes."
    )

    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError(
                "carregar_demo é exclusivo para desenvolvimento e não pode "
                "ser executado quando DEBUG está desativado."
            )

        modelos = [
            Alocacao, Curso, Disciplina, Horario, Professor,
            Sala, Semestre, Turma, Recurso,
            NecessitaDe, Possui, SalaCurso,
        ]

        with transaction.atomic():
            for model in modelos:
                if model.objects.exists():
                    raise CommandError(
                        f"A tabela {model._meta.db_table} já possui dados. "
                        "Nenhum dado foi apagado. Use um banco vazio."
                    )

            cursos_dados = [
                ("Sistemas de Informação", "SI", "Tecnologia"),
                ("Análise e Desenvolvimento de Sistemas", "ADS", "Tecnologia"),
                ("Redes de Computadores", "RC", "Tecnologia"),
            ]

            cursos = [
                Curso.objects.create(nome=nome, sigla=sigla, area=area)
                for nome, sigla, area in cursos_dados
            ]

            disciplinas_por_curso = [
                [
                    ("Programação Web", "PW", 60),
                    ("Banco de Dados", "BD", 60),
                    ("Engenharia de Software", "ES", 60),
                ],
                [
                    ("Lógica de Programação", "LP", 60),
                    ("Desenvolvimento Mobile", "DM", 60),
                    ("Estrutura de Dados", "ED", 60),
                ],
                [
                    ("Fundamentos de Redes", "FR", 60),
                    ("Segurança da Informação", "SI2", 60),
                    ("Administração de Sistemas", "AS", 60),
                ],
            ]

            disciplinas = []
            for curso, dados in zip(cursos, disciplinas_por_curso):
                disciplinas_curso = []
                for nome, codigo, carga in dados:
                    disciplina = Disciplina.objects.create(
                        curso=curso,
                        nome=nome,
                        codigo=codigo,
                        carga_horaria=carga,
                    )
                    disciplinas_curso.append(disciplina)
                disciplinas.append(disciplinas_curso)

            semestre = Semestre.objects.create(
                ano=2026,
                periodo=2,
                data_inicio="2026-07-01",
                data_fim="2026-12-31",
            )

            recursos = [
                Recurso.objects.create(nome="Projetor"),
                Recurso.objects.create(nome="Computadores"),
                Recurso.objects.create(nome="Quadro"),
                Recurso.objects.create(nome="Equipamento de rede"),
            ]

            salas = []
            for i in range(6):
                sala = Sala.objects.create(
                    nome=f"Sala {101 + i}",
                    bloco=["A", "B", "C"][i // 2],
                    andar="Térreo" if i < 3 else "Primeiro andar",
                    capacidade=40,
                    tipo="Laboratório" if i in (1, 3, 5) else "Sala de aula",
                )
                salas.append(sala)

                for curso in cursos:
                    SalaCurso.objects.create(sala=sala, curso=curso)

                Possui.objects.create(sala=sala, recurso=recursos[0])
                Possui.objects.create(sala=sala, recurso=recursos[2])

                if sala.tipo == "Laboratório":
                    Possui.objects.create(sala=sala, recurso=recursos[1])
                    Possui.objects.create(sala=sala, recurso=recursos[3])

            for curso_disciplinas in disciplinas:
                NecessitaDe.objects.create(
                    disciplina=curso_disciplinas[0],
                    recurso=recursos[0],
                )
                NecessitaDe.objects.create(
                    disciplina=curso_disciplinas[1],
                    recurso=recursos[1],
                )

            recursos_necessarios = {
                disciplina.pk: set(
                    NecessitaDe.objects.filter(
                        disciplina=disciplina,
                    ).values_list("recurso_id", flat=True)
                )
                for curso_disciplinas in disciplinas
                for disciplina in curso_disciplinas
            }
            recursos_por_sala = {
                sala.pk: set(
                    Possui.objects.filter(
                        sala=sala,
                    ).values_list("recurso_id", flat=True)
                )
                for sala in salas
            }

            turmas = []
            for curso in cursos:
                for grupo in (1, 2):
                    turmas.append(
                        Turma.objects.create(
                            curso=curso,
                            periodo=2,
                            turno="Manhã",
                            grupo=grupo,
                            qtd_aluno=30 + grupo * 5,
                        )
                    )

            professores = []
            for curso_index, curso_disciplinas in enumerate(disciplinas):
                for disciplina_index, disciplina in enumerate(curso_disciplinas):
                    professores.append(
                        Professor.objects.create(
                            nome=(
                                f"Professor {curso_index + 1}."
                                f"{disciplina_index + 1} - "
                                f"{disciplina.nome}"
                            )
                        )
                    )

            faixas = [
                ("08:00", "10:00", "Manhã"),
                ("10:00", "12:00", "Manhã"),
                ("14:00", "16:00", "Tarde"),
            ]

            horarios = []
            for dia in range(1, 7):
                for inicio, fim, turno in faixas:
                    horario, _ = Horario.objects.get_or_create(
                        dia_semana=dia,
                        hora_inicio=inicio,
                        hora_fim=fim,
                        turno=turno,
                    )
                    horarios.append(horario)

            # Cada disciplina é ministrada às duas turmas do curso.
            # Os horários são exclusivos para evitar conflitos de sala,
            # turma e professor.
            total = 0
            for curso_index, curso_disciplinas in enumerate(disciplinas):
                for disciplina_index, disciplina in enumerate(curso_disciplinas):
                    professor = professores[curso_index * 3 + disciplina_index]

                    for grupo_index in range(2):
                        turma = turmas[curso_index * 2 + grupo_index]
                        horario_index = (
                            curso_index * 3 + disciplina_index
                            + (9 if grupo_index == 1 else 0)
                        )
                        salas_compativeis = [
                            sala
                            for sala in salas
                            if recursos_necessarios[disciplina.pk]
                            <= recursos_por_sala[sala.pk]
                        ]
                        if not salas_compativeis:
                            raise CommandError(
                                f"Nenhuma sala possui os recursos necessários "
                                f"para {disciplina.nome}."
                            )

                        Alocacao.objects.create(
                            professor=professor,
                            turma=turma,
                            sala=salas_compativeis[
                                horario_index % len(salas_compativeis)
                            ],
                            disciplina=disciplina,
                            horario=horarios[horario_index],
                            semestre=semestre,
                        )
                        total += 1

            call_command(
                "criar_usuarios_teste",
                professor_id=professores[0].pk,
                stdout=self.stdout,
            )

        self.stdout.write(
            self.style.SUCCESS(
                f"Demo carregada: {len(cursos)} cursos, "
                f"{len(disciplinas) * 3} disciplinas, "
                f"{len(turmas)} turmas, {len(professores)} professores, "
                f"{len(salas)} salas, {len(recursos)} recursos "
                f"e {total} alocações no semestre 2026.2."
            )
        )
