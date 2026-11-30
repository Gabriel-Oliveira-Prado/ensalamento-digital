from django.db.migrations.operations.base import Operation


_RETAINED_OPERATIONS = {"RemoveField", "DeleteModel", "RemoveConstraint"}


def _column_names(connection, table_name):
    with connection.cursor() as cursor:
        return {
            column.name
            for column in connection.introspection.get_table_description(
                cursor,
                table_name,
            )
        }


def _canonical_schema(connection):
    if connection.vendor != "postgresql":
        return False

    tables = set(connection.introspection.table_names())
    required = {
        "usuario": {"id", "nome", "email", "senha", "matricula", "tipo_conta"},
        "curso": {"id", "nome", "sigla", "area"},
        "sala": {"id", "nome", "tipo", "bloco", "andar", "capacidade", "ativa"},
        "recurso": {"id", "nome"},
        "semestre": {
            "id", "ano", "periodo", "data_inicio", "data_fim",
        },
        "professor": {"id", "nome", "email", "usuario_id"},
        "disciplina": {"id", "curso_id", "nome", "codigo", "carga_horaria"},
        "turma": {"id", "curso_id", "periodo", "turno", "qtd_aluno", "grupo"},
        "horario": {"id", "dia_semana", "hora_inicio", "hora_fim", "turno"},
        "alocacao": {
            "id", "professor_id", "turma_id", "disciplina_id",
            "horario_id", "semestre_id", "sala_id", "coordenador_id",
        },
        "historico": {
            "id", "data_alteracao", "motivo", "alocacao_id",
            "solicitacao_troca_id", "usuario_id", "sala_anterior_id",
            "sala_nova_id",
        },
        "solicitacao_troca": {
            "id", "data_solicitacao", "tipo_troca", "motivo", "status",
            "professor_id", "sala_desejada_id", "alocacao_origem_id",
            "alocacao_destino_id",
        },
        "sala_curso": {"sala_id", "curso_id"},
        "sala_recurso": {"sala_id", "recurso_id"},
        "disciplina_recurso": {"disciplina_id", "recurso_id"},
    }

    if not set(required).issubset(tables):
        return False

    return all(
        columns.issubset(_column_names(connection, table))
        for table, columns in required.items()
    )


class SchemaAwareOperation(Operation):
    """Keep SQL-provisioned schemas intact while advancing Django state."""

    reduces_to_sql = False

    def __init__(self, operation):
        self.operation = operation

    @property
    def reversible(self):
        return self.operation.reversible

    def state_forwards(self, app_label, state):
        self.operation.state_forwards(app_label, state)

    def database_forwards(self, app_label, schema_editor, from_state, to_state):
        operation = self.operation
        connection = schema_editor.connection
        canonical = _canonical_schema(connection)
        table_names = set(connection.introspection.table_names())

        
        if operation.__class__.__name__ in _RETAINED_OPERATIONS:
            if operation.__class__.__name__ == "RemoveField":
                model = from_state.apps.get_model(
                    app_label,
                    operation.model_name,
                )
                field = model._meta.get_field(operation.name)

                # Relacionamentos M2M removidos do modelo também precisam
                # ter suas tabelas intermediárias removidas do banco.
                if field.many_to_many:
                    through_table = field.remote_field.through._meta.db_table

                    if through_table in table_names:
                        operation.database_forwards(
                            app_label,
                            schema_editor,
                            from_state,
                            to_state,
                        )

                # Mantém o tratamento especial já existente para SQLite.
                elif (
                    connection.vendor == "sqlite"
                    and operation.model_name == "horario"
                    and operation.name == "dia"
                ):
                    if model._meta.db_table in table_names:
                        if field.column in _column_names(
                            connection,
                            model._meta.db_table,
                        ):
                            operation.database_forwards(
                                app_label,
                                schema_editor,
                                from_state,
                                to_state,
                            )

            return


        model_name = getattr(operation, "model_name", None)
        if (
            model_name is None
            and operation.__class__.__name__
            in {"CreateModel", "DeleteModel", "AlterModelTable"}
        ):
            model_name = operation.name
        if canonical and model_name == "coordenador":
            return
        if (
            canonical
            and model_name == "turma"
            and getattr(operation, "name", None) == "semestre"
        ):
            return

        if operation.__class__.__name__ in {"CreateModel", "DeleteModel"}:
            operation_state = (
                from_state
                if operation.__class__.__name__ == "DeleteModel"
                else to_state
            )
            model_state = operation_state.models.get((app_label, model_name))
            if model_state is not None:
                model = operation_state.apps.get_model(app_label, model_name)
                if model._meta.proxy or model._meta.db_table in table_names:
                    return

        if operation.__class__.__name__ == "AlterModelTable":
            target_model = to_state.apps.get_model(app_label, model_name)
            if target_model._meta.db_table in table_names:
                return
        if operation.__class__.__name__ == "RenameModel":
            target_model = to_state.apps.get_model(
                app_label,
                operation.new_name,
            )
            if target_model._meta.db_table in table_names:
                return

        if operation.__class__.__name__ == "AddField":
            model = to_state.apps.get_model(app_label, model_name)
            field_name = getattr(operation, "name", None)
            field = model._meta.get_field(field_name)
            if field.many_to_many:
                through_table = field.remote_field.through._meta.db_table
                if through_table in table_names:
                    return
            elif model._meta.db_table not in table_names:
                return
            elif field.column in _column_names(connection, model._meta.db_table):
                return

        if canonical and operation.__class__.__name__ in {
            "AlterField",
            "RenameField",
        }:
            model = to_state.apps.get_model(app_label, model_name)
            field_name = getattr(operation, "name", None)
            field = model._meta.get_field(field_name)
            if field.many_to_many:
                through_table = field.remote_field.through._meta.db_table
                if through_table in table_names:
                    return
            elif model._meta.db_table not in table_names:
                return
            elif field.column in _column_names(connection, model._meta.db_table):
                return

        if operation.__class__.__name__ == "AddConstraint":
            model = to_state.apps.get_model(app_label, model_name)
            if model._meta.db_table not in table_names:
                return
            with connection.cursor() as cursor:
                existing = connection.introspection.get_constraints(
                    cursor,
                    model._meta.db_table,
                )
            if operation.constraint.name in existing:
                return

        if not canonical:
            operation.database_forwards(
                app_label,
                schema_editor,
                from_state,
                to_state,
            )
            return

        operation.database_forwards(
            app_label,
            schema_editor,
            from_state,
            to_state,
        )

    def database_backwards(self, app_label, schema_editor, from_state, to_state):
        if _canonical_schema(schema_editor.connection):
            return
        if self.operation.__class__.__name__ in _RETAINED_OPERATIONS:
            return
        self.operation.database_backwards(
            app_label,
            schema_editor,
            from_state,
            to_state,
        )

    def describe(self):
        return self.operation.describe()

    @property
    def migration_name_fragment(self):
        return self.operation.migration_name_fragment

    def deconstruct(self):
        return (
            "ensalamento.migration_operations.SchemaAwareOperation",
            [self.operation],
            {},
        )
