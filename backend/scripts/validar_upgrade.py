
"""Ensaio da atualização com dados legados, exclusivamente em banco vazio."""

import json
import os
import sys
import tempfile
from datetime import date, datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.test_settings")
if "--sqlite-em-memoria" in sys.argv:
    os.environ["DJANGO_DEBUG"] = "True"
    os.environ["DATABASE_ENGINE"] = "sqlite"

from django.conf import settings

if "--sqlite-em-memoria" in sys.argv:
    settings.DATABASES["default"]["NAME"] = ":memory:"

import django

django.setup()

from django.core.management import call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor


def main():
    if connection.introspection.table_names():
        raise RuntimeError(
            "O ensaio exige um banco vazio. Nenhuma tabela existente será modificada."
        )

    def migrar(alvo, contas_alvo="0004_alinhar_schema"):
        executor = MigrationExecutor(connection)
        targets = [
            ("ensalamento", alvo),
            ("contas", contas_alvo),
        ]
        executor.migrate(targets)
        return executor.loader.project_state(targets).apps

    fase2 = "0002_remove_coordenador_email_remove_coordenador_senha_and_more"

    # Mantém os campos herdados de AbstractUser disponíveis nesta etapa,
    # pois os registros legados ainda serão criados.
    apps = migrar(fase2, "0003_usuario_schema")

    def modelo(nome):
        return apps.get_model("ensalamento", nome)


    def inserir_legacy(tabela, **valores):
        quote = connection.ops.quote_name
        colunas = list(valores)
        parametros = [valores[coluna] for coluna in colunas]

        with connection.cursor() as cursor:
            cursor.execute(
                f"INSERT INTO {quote(tabela)} "
                f"({', '.join(quote(coluna) for coluna in colunas)}) "
                f"VALUES ({', '.join(['%s'] * len(colunas))}) "
                f"RETURNING {quote('id')}",
                parametros,
            )
            return cursor.fetchone()[0]

    def garantir_coluna_legada(tabela, coluna, definicao):
        quote = connection.ops.quote_name

        with connection.cursor() as cursor:
            existentes = {
                item.name
                for item in connection.introspection.get_table_description(
                    cursor,
                    tabela,
                )
            }

        if coluna not in existentes:
            with connection.cursor() as cursor:
                cursor.execute(
                    f"ALTER TABLE {quote(tabela)} "
                    f"ADD COLUMN {quote(coluna)} {definicao}"
                )

    for tabela, coluna, definicao in [
        ("professor", "email", "varchar(254)"),
        ("professor", "senha", "varchar(128)"),
        ("coordenador", "email", "varchar(254)"),
        ("coordenador", "senha", "varchar(128)"),
        ("turma", "ano", "integer"),
        ("turma", "periodo", "integer"),
    ]:
        garantir_coluna_legada(tabela, coluna, definicao)

    User = apps.get_model("contas", "Usuario")

    User.objects.create(
        id=7,
        email="prof-legado@example.test",
        tipo="PROFESSOR",
        password="!inutilizavel",
    )

    User.objects.create(
        id=42,
        email="coord-legado@example.test",
        tipo="COORDENADOR",
        password="!inutilizavel",
    )

    professor = modelo("Professor").objects.get(
        pk=inserir_legacy(
            "professor",
            email="prof-legado@example.test",
            nome="Professor Legado",
            matricula=123,
            senha="!inutilizavel",
        )
    )

    coordenador = modelo("Coordenador").objects.get(
        pk=inserir_legacy(
            "coordenador",
            nome="Coordenador Legado",
            email="coord-legado@example.test",
            senha="!inutilizavel",
        )
    )

    semestre = modelo("Semestre").objects.create(
        ano=2026,
        periodo=2,
        data_inicio=date(2026, 7, 1),
        data_fim=date(2026, 12, 31),
    )

    turma = modelo("Turma").objects.get(
        pk=inserir_legacy(
            "turma",
            qtd_aluno=25,
            ano=2026,
            periodo=2,
        )
    )

    sala = modelo("Sala").objects.create(
        nome="A101",
        tipo="Sala de aula",
        capacidade=40,
    )

    disciplina = modelo("Disciplina").objects.create(
        nome="Disciplina Legada"
    )

    horario = modelo("Horario").objects.create(
        dia=date(2026, 11, 20),
        hora_inicio="08:00",
        hora_fim="10:00",
    )

    horario2 = modelo("Horario").objects.create(
        dia=date(2026, 11, 21),
        hora_inicio="08:00",
        hora_fim="10:00",
    )

    duplicado = modelo("Horario").objects.create(
        dia=date(2026, 11, 27),
        hora_inicio="08:00",
        hora_fim="10:00",
    )

    kwargs = dict(
        professor_id=professor.pk,
        coordenador_id=coordenador.pk,
        turma_id=turma.pk,
        sala_id=sala.pk,
        disciplina_id=disciplina.pk,
    )

    aula = modelo("Alocacao").objects.create(
        **kwargs,
        horario_id=horario.pk,
    )

    outra = modelo("Alocacao").objects.create(
        **kwargs,
        horario_id=horario2.pk,
    )

    historico = modelo("Historico").objects.create(
        alocacao_id=aula.pk,
        motivo="Troca anterior",
        data_alteracao=datetime(
            2026,
            11,
            20,
            tzinfo=timezone.utc,
        ),
    )

    solicitacao = modelo("SolicitacaoTroca").objects.create(
        alocacao_origem_id=aula.pk,
        alocacao_destino_id=outra.pk,
        professor_solicitante_id=professor.pk,
        motivo="Pedido anterior",
        tipo_troca="SALA",
    )

    def preparar(fase, dados):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "mapa.json"
            path.write_text(
                json.dumps(dados),
                encoding="utf-8",
            )
            call_command(
                "preparar_migracao",
                fase=fase,
                arquivo=path,
                verbosity=0,
            )

    preparar(
        "vinculos",
        {
            "Professor": {
                str(professor.pk): {"usuario_id": 7}
            },
            "Coordenador": {
                str(coordenador.pk): {"usuario_id": 42}
            },
            "Turma": {
                str(turma.pk): {"semestre_id": semestre.pk}
            },
        },
    )

    apps = migrar("0004_expandir_schema")

    try:
        migrar("0005_alinhar_schema")
    except RuntimeError as exc:
        assert "precisam de classificação" in str(exc), str(exc)
    else:
        raise AssertionError(
            "A conversão não pode inventar dados obrigatórios."
        )

    assert modelo("Professor").objects.get(
        pk=professor.pk
    ).matricula == 123

    assert modelo("Turma").objects.get(
        pk=turma.pk
    ).semestre_id == semestre.pk

    assert modelo("Curso").objects.count() == 0

    preparar(
        "schema",
        {
            "Curso": [
                {
                    "id": 5,
                    "nome": "Curso Legado",
                    "sigla": "CL",
                    "area": "Tecnologia",
                }
            ],
            "Sala": {
                str(sala.pk): {"andar": "Térreo"}
            },
            "Disciplina": {
                str(disciplina.pk): {"curso_id": 5}
            },
            "Turma": {
                str(turma.pk): {
                    "curso_id": 5,
                    "periodo": 4,
                    "turno": "Manhã",
                    "grupo": 1,
                }
            },
            "Horario": {
                str(pk): {"turno": "Manhã"}
                for pk in [
                    horario.pk,
                    horario2.pk,
                    duplicado.pk,
                ]
            },
            "Historico": {
                str(historico.pk): {
                    "usuario_id": 42,
                    "sala_anterior_id": sala.pk,
                    "sala_nova_id": sala.pk,
                }
            },
            "SolicitacaoTroca": {
                str(solicitacao.pk): {
                    "data_solicitacao": "2026-11-20",
                    "sala_desejada_id": sala.pk,
                }
            },
        },
    )

    apps = migrar("0006_proteger_sobreposicoes_postgresql")

    assert modelo("Alocacao").objects.get(
        pk=aula.pk
    ).semestre_id == semestre.pk

    assert modelo("Alocacao").objects.get(
        pk=aula.pk
    ).coordenador_id == 42

    assert modelo("Professor").objects.get(
        pk=professor.pk
    ).email == "prof-legado@example.test"

    assert apps.get_model(
        "contas",
        "Usuario",
    ).objects.get(pk=7).matricula == "123"

    assert modelo("Historico").objects.get(
        pk=historico.pk
    ).usuario_id == 42

    assert modelo("SolicitacaoTroca").objects.get(
        pk=solicitacao.pk
    ).status == "Pendente"

    assert modelo("Horario").objects.get(
        pk=horario.pk
    ).dia_semana == 5

    assert modelo("Horario").objects.count() == 2

    assert modelo("Turma").objects.get(
        pk=turma.pk
    ).periodo == 4

    print("UPGRADE LEGADO OK")


if __name__ == "__main__":
    main()
