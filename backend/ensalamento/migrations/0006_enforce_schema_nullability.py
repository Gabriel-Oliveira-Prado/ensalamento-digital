from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion
from ensalamento.migration_operations import SchemaAwareOperation


_REQUIRED_COLUMNS = {
    "disciplina": ("curso_id",),
    "turma": ("curso_id", "periodo", "turno"),
    "horario": ("dia_semana", "turno"),
    "sala": ("andar",),
    "alocacao": ("semestre_id",),
    "solicitacao_troca": ("professor_id", "sala_desejada_id"),
    "historico": ("usuario_id",),
}


def migrate_legacy_weekdays(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    tables = set(connection.introspection.table_names())
    if "horario" not in tables:
        return
    with connection.cursor() as cursor:
        columns = {
            column.name
            for column in connection.introspection.get_table_description(
                cursor,
                "horario",
            )
        }
        if not {"dia", "dia_semana"}.issubset(columns):
            return

        cursor.execute(
            "SELECT id FROM horario "
            "WHERE dia IS NOT NULL AND EXTRACT(ISODOW FROM dia) = 7 "
            "LIMIT 1"
        )
        sunday = cursor.fetchone()
        if sunday:
            raise RuntimeError(
                f"Cannot migrate horario row {sunday[0]}: "
                "Sunday is outside the documented Monday-Saturday schema."
            )

        cursor.execute(
            "UPDATE horario "
            "SET dia_semana = EXTRACT(ISODOW FROM dia)::smallint "
            "WHERE dia_semana IS NULL AND dia IS NOT NULL"
        )
        quote = connection.ops.quote_name
        cursor.execute(
            f"ALTER TABLE {quote('horario')} "
            f"ALTER COLUMN {quote('dia')} DROP NOT NULL"
        )


def migrate_legacy_allocation_semesters(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    tables = set(connection.introspection.table_names())
    if not {"alocacao", "turma"}.issubset(tables):
        return
    with connection.cursor() as cursor:
        allocation_columns = {
            column.name
            for column in connection.introspection.get_table_description(
                cursor,
                "alocacao",
            )
        }
        turma_columns = {
            column.name
            for column in connection.introspection.get_table_description(
                cursor,
                "turma",
            )
        }
        if not {
            "semestre_id",
            "turma_id",
        }.issubset(allocation_columns) or "semestre_id" not in turma_columns:
            return

        cursor.execute(
            "UPDATE alocacao AS alocacao "
            "SET semestre_id = turma.semestre_id "
            "FROM turma "
            "WHERE alocacao.semestre_id IS NULL "
            "AND alocacao.turma_id = turma.id "
            "AND turma.semestre_id IS NOT NULL"
        )


def relax_retained_legacy_columns(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    legacy_columns = {
        "usuario": (
            {"is_superuser"},
            {
                "is_superuser",
                "first_name",
                "last_name",
                "is_staff",
                "is_active",
                "date_joined",
            },
        ),
        "professor": (
            {"matricula", "senha"},
            {"email", "matricula", "senha"},
        ),
        "turma": ({"ano"}, {"ano", "semestre_id"}),
        "solicitacao_troca": (
            {"professor_solicitante_id"},
            {"professor_solicitante_id"},
        ),
    }
    tables = set(connection.introspection.table_names())
    quote = connection.ops.quote_name

    for table, (markers, columns_to_relax) in legacy_columns.items():
        if table not in tables:
            continue
        with connection.cursor() as cursor:
            columns = {
                column.name
                for column in connection.introspection.get_table_description(
                    cursor,
                    table,
                )
            }
        if not markers.intersection(columns):
            continue

        for column in columns_to_relax.intersection(columns):
            schema_editor.execute(
                f"ALTER TABLE {quote(table)} "
                f"ALTER COLUMN {quote(column)} DROP NOT NULL"
            )


def validate_required_values(apps, schema_editor):
    connection = schema_editor.connection
    quote = connection.ops.quote_name

    with connection.cursor() as cursor:
        tables = set(connection.introspection.table_names(cursor))

    for table, columns in _REQUIRED_COLUMNS.items():
        if table not in tables:
            continue
        for column in columns:
            with connection.cursor() as cursor:
                cursor.execute(
                    f"SELECT {quote('id')} FROM {quote(table)} "
                    f"WHERE {quote(column)} IS NULL LIMIT 1"
                )
                row = cursor.fetchone()
            if row:
                raise RuntimeError(
                    f"Cannot enforce {table}.{column} NOT NULL: "
                    f"existing row {row[0]} has no value. "
                    "Backfill it from authoritative project data before migrating."
                )


def align_turma_period_type(apps, schema_editor):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    tables = set(connection.introspection.table_names())
    if "turma" not in tables:
        return
    columns = set()
    with connection.cursor() as cursor:
        columns = {
            column.name
            for column in connection.introspection.get_table_description(
                cursor,
                "turma",
            )
        }
    if "periodo" not in columns:
        return

    quote = connection.ops.quote_name
    schema_editor.execute(
        f"ALTER TABLE {quote('turma')} "
        f"ALTER COLUMN {quote('periodo')} TYPE smallint "
        f"USING {quote('periodo')}::smallint"
    )


class Migration(migrations.Migration):
    dependencies = [
        ("ensalamento", "0005_curso_salacurso_remove_coordenador_usuario_and_more"),
    ]

    operations = [
        migrations.RunPython(
            migrate_legacy_weekdays,
            migrations.RunPython.noop,
        ),
        migrations.RunPython(
            migrate_legacy_allocation_semesters,
            migrations.RunPython.noop,
        ),
        migrations.RunPython(
            relax_retained_legacy_columns,
            migrations.RunPython.noop,
        ),
        migrations.RunPython(validate_required_values, migrations.RunPython.noop),
        migrations.RunPython(
            align_turma_period_type,
            migrations.RunPython.noop,
        ),
        migrations.AlterField(
            model_name="disciplina",
            name="curso",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="disciplinas",
                to="ensalamento.curso",
            ),
        ),
        migrations.AlterField(
            model_name="turma",
            name="curso",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="turmas",
                to="ensalamento.curso",
            ),
        ),
        migrations.AlterField(
            model_name="turma",
            name="periodo",
            field=models.SmallIntegerField(),
        ),
        migrations.AlterField(
            model_name="turma",
            name="turno",
            field=models.CharField(
                choices=[("Manhã", "Manhã"), ("Tarde", "Tarde"), ("Noite", "Noite")],
                max_length=5,
            ),
        ),
        migrations.AlterField(
            model_name="horario",
            name="dia_semana",
            field=models.SmallIntegerField(),
        ),
        migrations.AlterField(
            model_name="horario",
            name="turno",
            field=models.CharField(
                choices=[("Manhã", "Manhã"), ("Tarde", "Tarde"), ("Noite", "Noite")],
                max_length=5,
            ),
        ),
        migrations.AlterField(
            model_name="sala",
            name="andar",
            field=models.CharField(max_length=20),
        ),
        migrations.AlterField(
            model_name="alocacao",
            name="semestre",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                to="ensalamento.semestre",
            ),
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RenameField(
                    model_name="historico",
                    old_name="usuario",
                    new_name="realizado_por",
                ),
            ],
        ),
        SchemaAwareOperation(
            migrations.AlterField(
                model_name="historico",
                name="realizado_por",
                field=models.ForeignKey(
                    db_column="usuario_id",
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="historicos_ensalamento",
                    to=settings.AUTH_USER_MODEL,
                ),
            )
        ),
        migrations.SeparateDatabaseAndState(
            state_operations=[
                migrations.RenameField(
                    model_name="solicitacaotroca",
                    old_name="professor_solicitante",
                    new_name="professor",
                ),
            ],
        ),
        SchemaAwareOperation(
            migrations.AlterField(
                model_name="solicitacaotroca",
                name="professor",
                field=models.ForeignKey(
                    db_column="professor_id",
                    on_delete=django.db.models.deletion.PROTECT,
                    related_name="solicitacoes_troca",
                    to="ensalamento.professor",
                ),
            )
        ),
        migrations.AlterField(
            model_name="solicitacaotroca",
            name="sala_desejada",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="solicitacoes_troca",
                to="ensalamento.sala",
            ),
        ),
    ]
