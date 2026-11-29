from django.db import migrations


_FUNCTIONS = (
    """
    CREATE OR REPLACE FUNCTION ensalamento_allocation_lock_keys(
        p_semestre bigint,
        p_dia smallint,
        p_sala bigint,
        p_professor bigint,
        p_turma bigint
    ) RETURNS bigint[]
    LANGUAGE plpgsql
    AS $$
    DECLARE
        v_locks bigint[] := ARRAY[]::bigint[];
    BEGIN
        IF p_sala IS NOT NULL THEN
            v_locks := array_append(v_locks, hashtextextended(
                format('%%s:%%s:sala:%%s', p_semestre, p_dia, p_sala), 0
            ));
        END IF;
        IF p_professor IS NOT NULL THEN
            v_locks := array_append(v_locks, hashtextextended(
                format('%%s:%%s:professor:%%s', p_semestre, p_dia, p_professor), 0
            ));
        END IF;
        IF p_turma IS NOT NULL THEN
            v_locks := array_append(v_locks, hashtextextended(
                format('%%s:%%s:turma:%%s', p_semestre, p_dia, p_turma), 0
            ));
        END IF;
        RETURN v_locks;
    END;
    $$;
    """,
    """
    CREATE OR REPLACE FUNCTION ensalamento_lock_allocation_conflicts()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    DECLARE
        v_days integer[];
        v_old_day smallint;
        v_new_day smallint;
        v_locks bigint[] := ARRAY[]::bigint[];
        v_lock bigint;
    BEGIN
        v_days := ARRAY[NEW.horario_id];
        IF TG_OP = 'UPDATE' THEN
            v_days := array_append(v_days, OLD.horario_id);
        END IF;

        PERFORM 1
        FROM horario
        WHERE id = ANY(v_days)
        ORDER BY id
        FOR SHARE;

        SELECT dia_semana
        INTO v_new_day
        FROM horario
        WHERE id = NEW.horario_id;

        IF TG_OP = 'UPDATE' THEN
            SELECT dia_semana
            INTO v_old_day
            FROM horario
            WHERE id = OLD.horario_id;
            v_locks := v_locks || ensalamento_allocation_lock_keys(
                OLD.semestre_id, v_old_day, OLD.sala_id,
                OLD.professor_id, OLD.turma_id
            );
        END IF;

        v_locks := v_locks || ensalamento_allocation_lock_keys(
            NEW.semestre_id, v_new_day, NEW.sala_id,
            NEW.professor_id, NEW.turma_id
        );

        FOR v_lock IN
            SELECT DISTINCT lock_id
            FROM unnest(v_locks) AS locks(lock_id)
            ORDER BY lock_id
        LOOP
            PERFORM pg_advisory_xact_lock(v_lock);
        END LOOP;

        RETURN NEW;
    END;
    $$;
    """,
    """
    CREATE OR REPLACE FUNCTION ensalamento_check_allocation_overlap()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    DECLARE
        v_allocation alocacao%%ROWTYPE;
        v_day smallint;
        v_start time;
        v_end time;
    BEGIN
        SELECT *
        INTO v_allocation
        FROM alocacao
        WHERE id = NEW.id;

        IF NOT FOUND THEN
            RETURN NULL;
        END IF;

        SELECT dia_semana, hora_inicio, hora_fim
        INTO v_day, v_start, v_end
        FROM horario
        WHERE id = v_allocation.horario_id;

        IF EXISTS (
            SELECT 1
            FROM alocacao other
            JOIN horario other_horario ON other_horario.id = other.horario_id
            WHERE other.semestre_id = v_allocation.semestre_id
              AND other.id <> v_allocation.id
              AND other_horario.dia_semana = v_day
              AND other_horario.hora_inicio < v_end
              AND other_horario.hora_fim > v_start
              AND (
                    (v_allocation.sala_id IS NOT NULL
                     AND other.sala_id = v_allocation.sala_id)
                 OR other.professor_id = v_allocation.professor_id
                 OR (v_allocation.turma_id IS NOT NULL
                     AND other.turma_id = v_allocation.turma_id)
              )
        ) THEN
            RAISE EXCEPTION USING
                ERRCODE = '23P01',
                CONSTRAINT = 'ex_alocacao_conflito_sobreposicao',
                MESSAGE = 'Alocacao conflicts with another allocation in the same semester and time range';
        END IF;

        RETURN NULL;
    END;
    $$;
    """,
    """
    CREATE OR REPLACE FUNCTION ensalamento_check_schedule_overlap()
    RETURNS trigger
    LANGUAGE plpgsql
    AS $$
    DECLARE
        v_allocation record;
        v_locks bigint[] := ARRAY[]::bigint[];
        v_lock bigint;
    BEGIN
        IF OLD.dia_semana IS NOT DISTINCT FROM NEW.dia_semana
           AND OLD.hora_inicio IS NOT DISTINCT FROM NEW.hora_inicio
           AND OLD.hora_fim IS NOT DISTINCT FROM NEW.hora_fim THEN
            RETURN NEW;
        END IF;

        FOR v_allocation IN
            SELECT *
            FROM alocacao
            WHERE horario_id = OLD.id
            ORDER BY id
        LOOP
            v_locks := v_locks || ensalamento_allocation_lock_keys(
                v_allocation.semestre_id, OLD.dia_semana,
                v_allocation.sala_id, v_allocation.professor_id,
                v_allocation.turma_id
            );
            v_locks := v_locks || ensalamento_allocation_lock_keys(
                v_allocation.semestre_id, NEW.dia_semana,
                v_allocation.sala_id, v_allocation.professor_id,
                v_allocation.turma_id
            );
        END LOOP;

        FOR v_lock IN
            SELECT DISTINCT lock_id
            FROM unnest(v_locks) AS locks(lock_id)
            ORDER BY lock_id
        LOOP
            PERFORM pg_advisory_xact_lock(v_lock);
        END LOOP;

        FOR v_allocation IN
            SELECT *
            FROM alocacao
            WHERE horario_id = OLD.id
            ORDER BY id
        LOOP
            IF EXISTS (
                SELECT 1
                FROM alocacao other
                JOIN horario other_horario ON other_horario.id = other.horario_id
                WHERE other.semestre_id = v_allocation.semestre_id
                  AND other.id <> v_allocation.id
                  AND other_horario.dia_semana = NEW.dia_semana
                  AND other_horario.hora_inicio < NEW.hora_fim
                  AND other_horario.hora_fim > NEW.hora_inicio
                  AND (
                        (v_allocation.sala_id IS NOT NULL
                         AND other.sala_id = v_allocation.sala_id)
                     OR other.professor_id = v_allocation.professor_id
                     OR (v_allocation.turma_id IS NOT NULL
                         AND other.turma_id = v_allocation.turma_id)
                  )
            ) THEN
                RAISE EXCEPTION USING
                    ERRCODE = '23P01',
                    CONSTRAINT = 'ex_alocacao_conflito_sobreposicao',
                    MESSAGE = 'Horario update would cause overlapping allocations';
            END IF;
        END LOOP;

        RETURN NEW;
    END;
    $$;
    """,
    "DROP TRIGGER IF EXISTS ensalamento_allocation_lock_conflicts ON alocacao",
    """
    CREATE TRIGGER ensalamento_allocation_lock_conflicts
    BEFORE INSERT OR UPDATE
    ON alocacao
    FOR EACH ROW
    EXECUTE FUNCTION ensalamento_lock_allocation_conflicts();
    """,
    "DROP TRIGGER IF EXISTS ensalamento_allocation_no_overlap ON alocacao",
    """
    CREATE CONSTRAINT TRIGGER ensalamento_allocation_no_overlap
    AFTER INSERT OR UPDATE
    ON alocacao
    DEFERRABLE INITIALLY DEFERRED
    FOR EACH ROW
    EXECUTE FUNCTION ensalamento_check_allocation_overlap();
    """,
    "DROP TRIGGER IF EXISTS ensalamento_schedule_no_overlap ON horario",
    """
    CREATE TRIGGER ensalamento_schedule_no_overlap
    BEFORE UPDATE OF dia_semana, hora_inicio, hora_fim
    ON horario
    FOR EACH ROW
    EXECUTE FUNCTION ensalamento_check_schedule_overlap();
    """,
)

_REVERSE = (
    "DROP TRIGGER IF EXISTS ensalamento_schedule_no_overlap ON horario",
    "DROP TRIGGER IF EXISTS ensalamento_allocation_no_overlap ON alocacao",
    "DROP TRIGGER IF EXISTS ensalamento_allocation_lock_conflicts ON alocacao",
    "DROP FUNCTION IF EXISTS ensalamento_check_schedule_overlap()",
    "DROP FUNCTION IF EXISTS ensalamento_check_allocation_overlap()",
    "DROP FUNCTION IF EXISTS ensalamento_lock_allocation_conflicts()",
    "DROP FUNCTION IF EXISTS ensalamento_allocation_lock_keys(bigint, smallint, bigint, bigint, bigint)",
)


def install_overlap_guards(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    for statement in _FUNCTIONS:
        schema_editor.execute(statement)


def remove_overlap_guards(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    for statement in _REVERSE:
        schema_editor.execute(statement)


class Migration(migrations.Migration):
    dependencies = [
        ("ensalamento", "0006_enforce_schema_nullability"),
    ]

    operations = [
        migrations.RunPython(
            install_overlap_guards,
            remove_overlap_guards,
        ),
    ]
