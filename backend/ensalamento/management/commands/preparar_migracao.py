import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.core.management.color import no_style
from django.db import connections, transaction
from django.db.migrations.executor import MigrationExecutor


class Command(BaseCommand):
    help = "Completa explicitamente os dados legados antes das migrations 0003 ou 0005."
    requires_system_checks = []

    def add_arguments(self, parser):
        parser.add_argument("--fase", choices=["vinculos", "schema"], required=True)
        parser.add_argument("--arquivo", type=Path, required=True)
        parser.add_argument("--database", default="default")

    def handle(self, *args, **options):
        alias = options["database"]
        connection = connections[alias]
        executor = MigrationExecutor(connection)
        aplicadas = executor.loader.applied_migrations
        fase = options["fase"]
        anterior, posterior = (
            (
                "0002_remove_coordenador_email_remove_coordenador_senha_and_more",
                "0003_alter_coordenador_usuario_alter_professor_usuario",
            )
            if fase == "vinculos"
            else ("0004_expandir_schema", "0005_alinhar_schema")
        )
        if ("ensalamento", anterior) not in aplicadas or (
            "ensalamento",
            posterior,
        ) in aplicadas:
            raise CommandError(
                f"A fase {fase} só pode ser executada depois de {anterior} e antes de {posterior}."
            )
        try:
            dados = json.loads(options["arquivo"].read_text(encoding="utf-8-sig"))
        except (OSError, ValueError) as exc:
            raise CommandError(f"Não foi possível ler o mapa: {exc}") from exc
        permitidos = (
            {
                "Professor": {"usuario_id"},
                "Coordenador": {"usuario_id"},
                "Turma": {"semestre_id"},
            }
            if fase == "vinculos"
            else {
                "Sala": {"andar", "bloco", "tipo", "nome", "capacidade"},
                "Disciplina": {"curso_id", "codigo", "carga_horaria"},
                "Turma": {"curso_id", "periodo", "turno", "grupo"},
                "Horario": {"turno", "dia_semana"},
                "Historico": {"usuario_id", "sala_anterior_id", "sala_nova_id"},
                "SolicitacaoTroca": {"data_solicitacao", "sala_desejada_id"},
            }
        )
        apps = executor.loader.project_state(list(aplicadas)).apps
        if not isinstance(dados, dict) or set(dados) - (
            set(permitidos) | ({"Curso"} if fase == "schema" else set())
        ):
            raise CommandError("O mapa contém modelos inválidos para esta fase.")
        try:
            with transaction.atomic(using=alias):
                Curso = (
                    apps.get_model("ensalamento", "Curso") if fase == "schema" else None
                )
                for valores in dados.get("Curso", []):
                    if set(valores) - {"id", "nome", "sigla", "area"}:
                        raise CommandError("Campos inválidos no Curso.")
                    Curso.objects.using(alias).create(**valores)
                for nome, campos in permitidos.items():
                    Model = apps.get_model("ensalamento", nome)
                    for pk, valores in dados.get(nome, {}).items():
                        if not valores or set(valores) - campos:
                            raise CommandError(f"Campos inválidos em {nome} id={pk}.")
                        if (
                            Model.objects.using(alias).filter(pk=pk).update(**valores)
                            != 1
                        ):
                            raise CommandError(f"{nome} id={pk} não encontrado.")
                if Curso:
                    with connection.cursor() as cursor:
                        for sql in connection.ops.sequence_reset_sql(
                            no_style(), [Curso]
                        ):
                            cursor.execute(sql)
        except CommandError:
            raise
        except Exception as exc:
            raise CommandError(
                f"Mapa não aplicado; transação revertida: {exc}"
            ) from exc
        self.stdout.write(
            self.style.SUCCESS(
                "Mapa aplicado. Execute migrate para validar e finalizar a conversão."
            )
        )
