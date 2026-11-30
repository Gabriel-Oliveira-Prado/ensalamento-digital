"""Expansão sem excluir campos antigos; permite completar os dados antes da conversão."""

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models
from ensalamento.migration_operations import SchemaAwareOperation


def fk(to, **kwargs):
    return models.ForeignKey(
        to, on_delete=django.db.models.deletion.PROTECT, null=True, blank=True, **kwargs
    )


class Migration(migrations.Migration):
    dependencies = [
        ("ensalamento", "0003_alter_coordenador_usuario_alter_professor_usuario"),
        ("contas", "0003_usuario_schema"),
    ]
    operations = [
        migrations.CreateModel(
            name="Curso",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("nome", models.CharField(max_length=120, unique=True)),
                (
                    "sigla",
                    models.CharField(max_length=15, unique=True, null=True, blank=True),
                ),
                ("area", models.CharField(max_length=40)),
            ],
            options={"db_table": "curso"},
        ),
        migrations.CreateModel(
            name="SalaCurso",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "sala",
                    models.ForeignKey(
                        "ensalamento.sala", on_delete=django.db.models.deletion.CASCADE
                    ),
                ),
                (
                    "curso",
                    models.ForeignKey(
                        "ensalamento.curso", on_delete=django.db.models.deletion.CASCADE
                    ),
                ),
            ],
            options={
                "db_table": "sala_curso",
                "constraints": [
                    models.UniqueConstraint(
                        fields=["sala", "curso"], name="uq_sala_curso"
                    )
                ],
            },
        ),
        migrations.AddField(
            model_name="sala",
            name="bloco",
            field=models.CharField(max_length=10, null=True, blank=True),
        ),
        migrations.AddField(
            model_name="sala",
            name="andar",
            field=models.CharField(max_length=20, null=True, blank=True),
        ),
        migrations.AddField(
            model_name="sala", name="ativa", field=models.BooleanField(default=True)
        ),
        migrations.AddField(
            model_name="disciplina", name="curso", field=fk("ensalamento.curso")
        ),
        migrations.AddField(
            model_name="disciplina",
            name="codigo",
            field=models.CharField(max_length=20, null=True, blank=True, unique=True),
        ),
        migrations.AddField(
            model_name="disciplina",
            name="carga_horaria",
            field=models.IntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name="turma", name="curso", field=fk("ensalamento.curso")
        ),
        migrations.AddField(
            model_name="turma",
            name="periodo",
            field=models.SmallIntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name="turma",
            name="turno",
            field=models.CharField(max_length=5, null=True, blank=True),
        ),
        migrations.AddField(
            model_name="turma", name="grupo", field=models.SmallIntegerField(default=1)
        ),
        migrations.AddField(
            model_name="horario",
            name="dia_semana",
            field=models.SmallIntegerField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name="horario",
            name="turno",
            field=models.CharField(max_length=5, null=True, blank=True),
        ),
        migrations.AddField(
            model_name="professor",
            name="email",
            field=models.EmailField(null=True, blank=True, unique=True),
        ),
        migrations.AddField(
            model_name="alocacao", name="semestre", field=fk("ensalamento.semestre")
        ),
        migrations.AddField(
            model_name="alocacao",
            name="coordenador_usuario",
            field=fk(settings.AUTH_USER_MODEL, related_name="+"),
        ),
        migrations.AddField(
            model_name="historico", name="usuario", field=fk(settings.AUTH_USER_MODEL)
        ),
        migrations.AddField(
            model_name="historico",
            name="sala_anterior",
            field=fk("ensalamento.sala", related_name="historicos_saida"),
        ),
        migrations.AddField(
            model_name="historico",
            name="sala_nova",
            field=fk("ensalamento.sala", related_name="historicos_entrada"),
        ),
        migrations.AddField(
            model_name="solicitacaotroca",
            name="data_solicitacao",
            field=models.DateField(null=True, blank=True),
        ),
        migrations.AddField(
            model_name="solicitacaotroca",
            name="sala_desejada",
            field=fk("ensalamento.sala"),
        ),
    ]

    operations = [SchemaAwareOperation(operation) for operation in operations]
