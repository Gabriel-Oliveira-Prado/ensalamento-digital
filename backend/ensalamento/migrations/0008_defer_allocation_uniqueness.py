from django.db import migrations, models


_CONSTRAINTS = {
    "uq_sala_horario": ("sala_id", "horario_id", "semestre_id"),
    "uq_turma_horario": ("turma_id", "horario_id", "semestre_id"),
    "uq_prof_horario": ("professor_id", "horario_id", "semestre_id"),
}


def _replace_constraints(schema_editor, deferred):
    connection = schema_editor.connection
    if connection.vendor != "postgresql":
        return

    quote = connection.ops.quote_name
    table = quote("alocacao")
    suffix = " DEFERRABLE INITIALLY DEFERRED" if deferred else ""
    with connection.cursor() as cursor:
        for name, columns in _CONSTRAINTS.items():
            column_list = ", ".join(quote(column) for column in columns)
            cursor.execute(
                f"ALTER TABLE {table} "
                f"DROP CONSTRAINT IF EXISTS {quote(name)}"
            )
            cursor.execute(
                f"ALTER TABLE {table} "
                f"ADD CONSTRAINT {quote(name)} "
                f"UNIQUE ({column_list}){suffix}"
            )


def defer_constraints(apps, schema_editor):
    _replace_constraints(schema_editor, deferred=True)


def restore_immediate_constraints(apps, schema_editor):
    _replace_constraints(schema_editor, deferred=False)


class Migration(migrations.Migration):
    dependencies = [
        ("ensalamento", "0007_prevent_overlapping_allocations"),
    ]

    operations = [
        migrations.SeparateDatabaseAndState(
            database_operations=[
                migrations.RunPython(
                    defer_constraints,
                    restore_immediate_constraints,
                ),
            ],
            state_operations=[
                migrations.AlterConstraint(
                    model_name="alocacao",
                    name="uq_sala_horario",
                    constraint=models.UniqueConstraint(
                        deferrable=models.Deferrable.DEFERRED,
                        fields=("sala", "horario", "semestre"),
                        name="uq_sala_horario",
                    ),
                ),
                migrations.AlterConstraint(
                    model_name="alocacao",
                    name="uq_turma_horario",
                    constraint=models.UniqueConstraint(
                        deferrable=models.Deferrable.DEFERRED,
                        fields=("turma", "horario", "semestre"),
                        name="uq_turma_horario",
                    ),
                ),
                migrations.AlterConstraint(
                    model_name="alocacao",
                    name="uq_prof_horario",
                    constraint=models.UniqueConstraint(
                        deferrable=models.Deferrable.DEFERRED,
                        fields=("professor", "horario", "semestre"),
                        name="uq_prof_horario",
                    ),
                ),
            ],
        ),
    ]
