"""Índice de ocupações derivado por triggers; protege também escritas fora da API.

Ranges pontuais representam IDs para usar GiST nativo, sem extensão btree_gist.
Intervalos de tempo [início, fim) permitem aulas consecutivas.
"""

from django.db import migrations


SQL = """
CREATE TABLE alocacao_ocupacao (
    alocacao_id bigint PRIMARY KEY,
    semestre numrange NOT NULL,
    dia int4range NOT NULL,
    faixa numrange NOT NULL,
    sala numrange NOT NULL,
    professor numrange NOT NULL,
    turma numrange NOT NULL,
    CONSTRAINT ex_sala_sobreposicao EXCLUDE USING gist
        (semestre WITH &&, dia WITH &&, sala WITH &&, faixa WITH &&),
    CONSTRAINT ex_professor_sobreposicao EXCLUDE USING gist
        (semestre WITH &&, dia WITH &&, professor WITH &&, faixa WITH &&),
    CONSTRAINT ex_turma_sobreposicao EXCLUDE USING gist
        (semestre WITH &&, dia WITH &&, turma WITH &&, faixa WITH &&)
);

CREATE FUNCTION sincronizar_ocupacao() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE h horario%ROWTYPE;
BEGIN
    SELECT * INTO STRICT h FROM horario WHERE id = NEW.horario_id FOR SHARE;
    -- Serializa a manutenção do índice no mesmo semestre/dia. As exclusões
    -- continuam sendo a garantia de integridade, inclusive em REPEATABLE READ.
    PERFORM pg_advisory_xact_lock(
        hashtext('ensalamento_ocupacao'),
        hashtext(NEW.semestre_id::text || ':' || h.dia_semana::text)
    );
    DELETE FROM alocacao_ocupacao WHERE alocacao_id = NEW.id;
    INSERT INTO alocacao_ocupacao VALUES (
        NEW.id,
        numrange(NEW.semestre_id, NEW.semestre_id, '[]'),
        int4range(h.dia_semana, h.dia_semana, '[]'),
        numrange(EXTRACT(EPOCH FROM h.hora_inicio), EXTRACT(EPOCH FROM h.hora_fim), '[)'),
        CASE WHEN NEW.sala_id IS NULL THEN 'empty'::numrange ELSE numrange(NEW.sala_id, NEW.sala_id, '[]') END,
        numrange(NEW.professor_id, NEW.professor_id, '[]'),
        CASE WHEN NEW.turma_id IS NULL THEN 'empty'::numrange ELSE numrange(NEW.turma_id, NEW.turma_id, '[]') END
    );
    RETURN NEW;
END $$;

CREATE TRIGGER trg_alocacao_ocupacao AFTER INSERT OR UPDATE ON alocacao
    FOR EACH ROW EXECUTE FUNCTION sincronizar_ocupacao();

CREATE FUNCTION remover_ocupacao() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    DELETE FROM alocacao_ocupacao WHERE alocacao_id = OLD.id;
    RETURN OLD;
END $$;
CREATE TRIGGER trg_alocacao_remover_ocupacao AFTER DELETE ON alocacao
    FOR EACH ROW EXECUTE FUNCTION remover_ocupacao();

CREATE FUNCTION limpar_ocupacoes() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    TRUNCATE alocacao_ocupacao;
    RETURN NULL;
END $$;
CREATE TRIGGER trg_alocacao_limpar_ocupacoes AFTER TRUNCATE ON alocacao
    FOR EACH STATEMENT EXECUTE FUNCTION limpar_ocupacoes();

CREATE FUNCTION atualizar_ocupacoes_horario() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    UPDATE alocacao SET horario_id = NEW.id WHERE horario_id = NEW.id;
    RETURN NEW;
END $$;

CREATE TRIGGER trg_horario_ocupacoes AFTER UPDATE OF dia_semana, hora_inicio, hora_fim ON horario
    FOR EACH ROW EXECUTE FUNCTION atualizar_ocupacoes_horario();

-- Revalida os dados existentes. Conflitos interrompem a migration atomicamente.
UPDATE alocacao SET horario_id = horario_id;
"""

REVERSE_SQL = """
DROP TRIGGER trg_horario_ocupacoes ON horario;
DROP FUNCTION atualizar_ocupacoes_horario();
DROP TRIGGER trg_alocacao_ocupacao ON alocacao;
DROP FUNCTION sincronizar_ocupacao();
DROP TRIGGER trg_alocacao_remover_ocupacao ON alocacao;
DROP FUNCTION remover_ocupacao();
DROP TRIGGER trg_alocacao_limpar_ocupacoes ON alocacao;
DROP FUNCTION limpar_ocupacoes();
DROP TABLE alocacao_ocupacao;
"""


def instalar(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(SQL, params=None)


def remover(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(REVERSE_SQL, params=None)


class Migration(migrations.Migration):
    dependencies = [("ensalamento", "0005_alinhar_schema")]
    operations = [migrations.RunPython(instalar, remover)]
