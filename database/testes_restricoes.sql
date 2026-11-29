-- =====================================================================
-- testes_restricoes.sql  ·  Testes das restrições (INSERTs que DEVEM falhar)
--
-- Rode DEPOIS dos scripts 01, 02 e 03. Pode rodar o arquivo inteiro de uma vez.
-- Tudo acontece dentro de uma transação que termina em ROLLBACK:
-- o banco fica exatamente como estava antes (nada é gravado).
--
-- Como ler o resultado: a última tabela ("resultado") lista cada teste.
--   * "OK - falhou como esperado" = o banco BLOQUEOU o dado errado (o que queremos!)
--     e a coluna "erro_do_banco" mostra a mensagem real de erro, para a review.
--   * Se algum teste aceitar o dado errado, o script para com "TESTE FALHOU".
-- =====================================================================
SET client_encoding = 'UTF8';
BEGIN;

CREATE TEMP TABLE resultado_testes (codigo TEXT, o_que_testa TEXT, resultado TEXT, erro_do_banco TEXT);

-- Dados auxiliares só para os testes (somem no ROLLBACK)
INSERT INTO professor (nome) VALUES ('ZZ TESTE A'), ('ZZ TESTE B');
INSERT INTO turma (curso_id, periodo, turno) SELECT id, 11, 'Manhã' FROM curso WHERE sigla = 'DIR';
INSERT INTO turma (curso_id, periodo, turno) SELECT id, 12, 'Manhã' FROM curso WHERE sigla = 'DIR';
INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES
  (6, '08:00', '10:00', 'Manhã'),   -- sábado 08:00-10:00
  (6, '09:00', '11:00', 'Manhã');   -- sábado 09:00-11:00 (cruza com o anterior)

-- T01 · Mesma SALA no mesmo horário
DO $$
DECLARE v_c TEXT;
BEGIN
  -- duas aulas diferentes que acontecem no mesmo horário
  -- (a 1ª recebe a sala; a 2ª tenta a mesma sala e deve ser barrada)
  UPDATE alocacao SET sala_id = (SELECT id FROM sala WHERE nome = 'Anatomia')
   WHERE id = (SELECT MIN(a1.id) FROM alocacao a1 JOIN alocacao a2 ON a2.horario_id = a1.horario_id AND a2.id > a1.id);
  UPDATE alocacao SET sala_id = (SELECT id FROM sala WHERE nome = 'Anatomia')
   WHERE id = (SELECT MIN(a2.id) FROM alocacao a1 JOIN alocacao a2 ON a2.horario_id = a1.horario_id AND a2.id > a1.id
                WHERE a1.id = (SELECT MIN(x.id) FROM alocacao x JOIN alocacao y ON y.horario_id = x.horario_id AND y.id > x.id));
  RAISE EXCEPTION 'TESTE FALHOU [T01]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_sala_horario' THEN
    INSERT INTO resultado_testes VALUES ('T01', 'Mesma SALA no mesmo horário', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T01', 'Mesma SALA no mesmo horário', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T01', 'Mesma SALA no mesmo horário', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T02 · Mesma TURMA no mesmo horário
DO $$
DECLARE v_c TEXT;
BEGIN
  -- copia uma aula que tem turma, trocando só o professor
  INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id)
  SELECT (SELECT id FROM professor WHERE nome = 'ZZ TESTE A'), turma_id, disciplina_id, horario_id, semestre_id
    FROM alocacao WHERE turma_id IS NOT NULL ORDER BY id LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T02]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_turma_horario' THEN
    INSERT INTO resultado_testes VALUES ('T02', 'Mesma TURMA no mesmo horário', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T02', 'Mesma TURMA no mesmo horário', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T02', 'Mesma TURMA no mesmo horário', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T03 · Mesmo PROFESSOR no mesmo horário
DO $$
DECLARE v_c TEXT;
BEGIN
  -- copia uma aula trocando só a turma
  INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id)
  SELECT professor_id, (SELECT MIN(id) FROM turma WHERE periodo = 11), disciplina_id, horario_id, semestre_id
    FROM alocacao ORDER BY id LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T03]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_prof_horario' THEN
    INSERT INTO resultado_testes VALUES ('T03', 'Mesmo PROFESSOR no mesmo horário', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T03', 'Mesmo PROFESSOR no mesmo horário', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T03', 'Mesmo PROFESSOR no mesmo horário', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T04 · Capacidade de sala = 0
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO sala (nome, tipo, andar, capacidade) VALUES ('ZZ Sala Zero', 'Sala de aula', 'Térreo', 0);
  RAISE EXCEPTION 'TESTE FALHOU [T04]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_capacidade' THEN
    INSERT INTO resultado_testes VALUES ('T04', 'Capacidade de sala = 0', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T04', 'Capacidade de sala = 0', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T04', 'Capacidade de sala = 0', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T05 · Capacidade de sala negativa
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO sala (nome, tipo, andar, capacidade) VALUES ('ZZ Sala Negativa', 'Sala de aula', 'Térreo', -5);
  RAISE EXCEPTION 'TESTE FALHOU [T05]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_capacidade' THEN
    INSERT INTO resultado_testes VALUES ('T05', 'Capacidade de sala negativa', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T05', 'Capacidade de sala negativa', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T05', 'Capacidade de sala negativa', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T06 · Horário com fim IGUAL ao início
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES (5, '10:00', '10:00', 'Manhã');
  RAISE EXCEPTION 'TESTE FALHOU [T06]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_horario' THEN
    INSERT INTO resultado_testes VALUES ('T06', 'Horário com fim IGUAL ao início', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T06', 'Horário com fim IGUAL ao início', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T06', 'Horário com fim IGUAL ao início', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T07 · Horário com fim ANTES do início
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES (5, '11:40', '08:20', 'Manhã');
  RAISE EXCEPTION 'TESTE FALHOU [T07]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_horario' THEN
    INSERT INTO resultado_testes VALUES ('T07', 'Horário com fim ANTES do início', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T07', 'Horário com fim ANTES do início', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T07', 'Horário com fim ANTES do início', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T08 · Dia da semana inválido (7)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES (7, '08:20', '10:00', 'Manhã');
  RAISE EXCEPTION 'TESTE FALHOU [T08]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_dia_semana' THEN
    INSERT INTO resultado_testes VALUES ('T08', 'Dia da semana inválido (7)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T08', 'Dia da semana inválido (7)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T08', 'Dia da semana inválido (7)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T09 · Horário duplicado (mesmo dia, início, fim e turno)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES (6, '08:00', '10:00', 'Manhã');
  RAISE EXCEPTION 'TESTE FALHOU [T09]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_horario' THEN
    INSERT INTO resultado_testes VALUES ('T09', 'Horário duplicado (mesmo dia, início, fim e turno)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T09', 'Horário duplicado (mesmo dia, início, fim e turno)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T09', 'Horário duplicado (mesmo dia, início, fim e turno)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T10 · Aula com professor que não existe (chave estrangeira)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO alocacao (professor_id, disciplina_id, horario_id, semestre_id)
  SELECT 999999, disciplina_id, horario_id, semestre_id FROM alocacao LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T10]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN foreign_key_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'alocacao_professor_id_fkey' THEN
    INSERT INTO resultado_testes VALUES ('T10', 'Aula com professor que não existe (chave estrangeira)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T10', 'Aula com professor que não existe (chave estrangeira)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T10', 'Aula com professor que não existe (chave estrangeira)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T11 · Aula sem professor (NOT NULL)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO alocacao (professor_id, disciplina_id, horario_id, semestre_id)
  SELECT NULL, disciplina_id, horario_id, semestre_id FROM alocacao LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T11]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN not_null_violation THEN
  GET STACKED DIAGNOSTICS v_c = COLUMN_NAME;
  IF v_c IS DISTINCT FROM 'professor_id' THEN
    INSERT INTO resultado_testes VALUES ('T11', 'Aula sem professor (NOT NULL)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T11', 'Aula sem professor (NOT NULL)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T11', 'Aula sem professor (NOT NULL)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T12 · Sala com nome repetido
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO sala (nome, tipo, andar, capacidade) VALUES ('Anatomia', 'Laboratório', 'Térreo', 10);
  RAISE EXCEPTION 'TESTE FALHOU [T12]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'sala_nome_key' THEN
    INSERT INTO resultado_testes VALUES ('T12', 'Sala com nome repetido', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T12', 'Sala com nome repetido', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T12', 'Sala com nome repetido', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T13 · Sala com tipo inválido
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO sala (nome, tipo, andar, capacidade) VALUES ('ZZ Sala Tipo', 'Auditório', 'Térreo', 10);
  RAISE EXCEPTION 'TESTE FALHOU [T13]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_sala_tipo' THEN
    INSERT INTO resultado_testes VALUES ('T13', 'Sala com tipo inválido', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T13', 'Sala com tipo inválido', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T13', 'Sala com tipo inválido', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T14 · Turma repetida (curso + período + turno + grupo)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO turma (curso_id, periodo, turno) SELECT id, 11, 'Manhã' FROM curso WHERE sigla = 'DIR';
  RAISE EXCEPTION 'TESTE FALHOU [T14]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_turma' THEN
    INSERT INTO resultado_testes VALUES ('T14', 'Turma repetida (curso + período + turno + grupo)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T14', 'Turma repetida (curso + período + turno + grupo)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T14', 'Turma repetida (curso + período + turno + grupo)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T15 · Turno inválido na turma
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO turma (curso_id, periodo, turno) SELECT id, 9, 'Extra' FROM curso WHERE sigla = 'DIR';
  RAISE EXCEPTION 'TESTE FALHOU [T15]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_turma_turno' THEN
    INSERT INTO resultado_testes VALUES ('T15', 'Turno inválido na turma', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T15', 'Turno inválido na turma', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T15', 'Turno inválido na turma', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T16 · Semestre repetido (2026.2)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO semestre (ano, periodo) VALUES (2026, 2);
  RAISE EXCEPTION 'TESTE FALHOU [T16]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'uq_semestre' THEN
    INSERT INTO resultado_testes VALUES ('T16', 'Semestre repetido (2026.2)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T16', 'Semestre repetido (2026.2)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T16', 'Semestre repetido (2026.2)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T17 · Curso com sigla repetida
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO curso (nome, sigla, area) VALUES ('Direito Noturno', 'DIR', 'Humanas');
  RAISE EXCEPTION 'TESTE FALHOU [T17]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'curso_sigla_key' THEN
    INSERT INTO resultado_testes VALUES ('T17', 'Curso com sigla repetida', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T17', 'Curso com sigla repetida', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T17', 'Curso com sigla repetida', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T18 · Curso sem área (NOT NULL)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO curso (nome, sigla) VALUES ('Curso Sem Area', 'CSA');
  RAISE EXCEPTION 'TESTE FALHOU [T18]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN not_null_violation THEN
  GET STACKED DIAGNOSTICS v_c = COLUMN_NAME;
  IF v_c IS DISTINCT FROM 'area' THEN
    INSERT INTO resultado_testes VALUES ('T18', 'Curso sem área (NOT NULL)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T18', 'Curso sem área (NOT NULL)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T18', 'Curso sem área (NOT NULL)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T19 · Vínculo sala-curso repetido (chave composta)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO sala_curso (sala_id, curso_id) SELECT sala_id, curso_id FROM sala_curso LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T19]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'sala_curso_pkey' THEN
    INSERT INTO resultado_testes VALUES ('T19', 'Vínculo sala-curso repetido (chave composta)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T19', 'Vínculo sala-curso repetido (chave composta)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T19', 'Vínculo sala-curso repetido (chave composta)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T20 · Troca de sala com origem = destino
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO solicitacao_troca (tipo_troca, motivo, professor_id, sala_desejada_id, alocacao_origem_id, alocacao_destino_id)
  SELECT 'Troca de sala', 'teste', professor_id, (SELECT MIN(id) FROM sala), id, id FROM alocacao LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T20]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN check_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'ck_troca_destino' THEN
    INSERT INTO resultado_testes VALUES ('T20', 'Troca de sala com origem = destino', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T20', 'Troca de sala com origem = destino', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T20', 'Troca de sala com origem = destino', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T21 · Histórico sem usuário (NOT NULL)
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO historico (alocacao_id, usuario_id) SELECT id, NULL FROM alocacao LIMIT 1;
  RAISE EXCEPTION 'TESTE FALHOU [T21]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN not_null_violation THEN
  GET STACKED DIAGNOSTICS v_c = COLUMN_NAME;
  IF v_c IS DISTINCT FROM 'usuario_id' THEN
    INSERT INTO resultado_testes VALUES ('T21', 'Histórico sem usuário (NOT NULL)', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T21', 'Histórico sem usuário (NOT NULL)', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T21', 'Histórico sem usuário (NOT NULL)', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- T22 · Usuário com e-mail repetido
DO $$
DECLARE v_c TEXT;
BEGIN
  INSERT INTO usuario (nome, email, senha, tipo_conta) VALUES ('A', 'x@teste.com', 'hash', 'coordenador');
  INSERT INTO usuario (nome, email, senha, tipo_conta) VALUES ('B', 'x@teste.com', 'hash', 'coordenador');
  RAISE EXCEPTION 'TESTE FALHOU [T22]: o comando deveria ter dado erro e foi aceito';
EXCEPTION WHEN unique_violation THEN
  GET STACKED DIAGNOSTICS v_c = CONSTRAINT_NAME;
  IF v_c IS DISTINCT FROM 'usuario_email_key' THEN
    INSERT INTO resultado_testes VALUES ('T22', 'Usuário com e-mail repetido', 'FALHOU - erro em outra restrição: ' || COALESCE(v_c, '?'), SQLERRM);
  ELSE
    INSERT INTO resultado_testes VALUES ('T22', 'Usuário com e-mail repetido', 'OK - falhou como esperado', SQLERRM);
  END IF;
WHEN OTHERS THEN
  INSERT INTO resultado_testes VALUES ('T22', 'Usuário com e-mail repetido', 'FALHOU - ' || SQLSTATE, SQLERRM);
END $$;

-- ---------------------------------------------------------------------
-- Testes que DEVEM FUNCIONAR (se derem erro, tem algo errado)
-- ---------------------------------------------------------------------
-- P01 · Aula válida num horário livre é aceita
DO $$
BEGIN
  INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id, sala_id)
  VALUES ((SELECT id FROM professor WHERE nome = 'ZZ TESTE A'),
          (SELECT MIN(id) FROM turma WHERE periodo = 11),
          (SELECT MIN(id) FROM disciplina),
          (SELECT id FROM horario WHERE dia_semana = 6 AND hora_inicio = '08:00'),
          (SELECT id FROM semestre WHERE ano = 2026 AND periodo = 2),
          (SELECT id FROM sala WHERE nome = 'Anatomia'));
  INSERT INTO resultado_testes VALUES ('P01', 'Aula válida é aceita', 'OK - aceita', NULL);
END $$;

-- P02 · Duas aulas SEM sala no mesmo horário são aceitas (NULL não colide)
DO $$
BEGIN
  INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id)
  VALUES ((SELECT id FROM professor WHERE nome = 'ZZ TESTE B'),
          (SELECT MIN(id) FROM turma WHERE periodo = 12),
          (SELECT MIN(id) FROM disciplina),
          (SELECT id FROM horario WHERE dia_semana = 6 AND hora_inicio = '08:00'),
          (SELECT id FROM semestre WHERE ano = 2026 AND periodo = 2));
  INSERT INTO resultado_testes VALUES ('P02', 'Aula sem sala não bloqueia outras sem sala', 'OK - aceita', NULL);
END $$;

-- P03 · LIMITAÇÃO conhecida: o UNIQUE não pega horários que apenas SE CRUZAM
--       (08:00-10:00 x 09:00-11:00 na mesma sala). O banco aceita, mas a consulta 4.1 enxerga.
DO $$
DECLARE v_conflitos INT;
BEGIN
  -- a aula P01 já ocupa o Anatomia sábado 08:00-10:00; entra outra sábado 09:00-11:00 na MESMA sala
  INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id, sala_id)
  VALUES ((SELECT id FROM professor WHERE nome = 'ZZ TESTE B'),
          (SELECT MIN(id) FROM turma WHERE periodo = 12),
          (SELECT MIN(id) FROM disciplina),
          (SELECT id FROM horario WHERE dia_semana = 6 AND hora_inicio = '09:00'),
          (SELECT id FROM semestre WHERE ano = 2026 AND periodo = 2),
          (SELECT id FROM sala WHERE nome = 'Anatomia'));
  SELECT COUNT(*) INTO v_conflitos
    FROM alocacao a1
    JOIN alocacao a2 ON a1.id < a2.id AND a1.sala_id = a2.sala_id AND a1.semestre_id = a2.semestre_id
    JOIN horario h1 ON h1.id = a1.horario_id
    JOIN horario h2 ON h2.id = a2.horario_id
   WHERE h1.dia_semana = h2.dia_semana AND h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim;
  IF v_conflitos <> 1 THEN
    RAISE EXCEPTION 'TESTE FALHOU [P03]: a consulta de sobreposição devia achar 1 conflito e achou %', v_conflitos;
  END IF;
  INSERT INTO resultado_testes VALUES ('P03', 'Sobreposição (não idêntica) passa no UNIQUE mas a consulta 4.1 detecta', 'OK - consulta achou 1 conflito', NULL);
END $$;

-- ---------------------------------------------------------------------
-- Conferência dos dados carregados (seeds)
-- ---------------------------------------------------------------------
DO $$
DECLARE v INT;
BEGIN
  -- somamos o que o teste acima inseriu (2 aulas) para não confundir
  SELECT COUNT(*) INTO v FROM alocacao WHERE professor_id IN (SELECT id FROM professor WHERE nome LIKE 'ZZ TESTE%');
  IF (SELECT COUNT(*) FROM alocacao) - v <> 131 THEN RAISE EXCEPTION 'TESTE FALHOU [D01]: aulas do painel <> 131'; END IF;
  INSERT INTO resultado_testes VALUES ('D01', 'Seed: 131 aulas do painel', 'OK', NULL);

  IF (SELECT COUNT(*) FROM professor WHERE nome NOT LIKE 'ZZ TESTE%') <> 65 THEN RAISE EXCEPTION 'TESTE FALHOU [D02]: professores <> 65'; END IF;
  INSERT INTO resultado_testes VALUES ('D02', 'Seed: 65 professores', 'OK', NULL);

  IF (SELECT COUNT(*) FROM sala WHERE tipo = 'Laboratório') <> 7 THEN RAISE EXCEPTION 'TESTE FALHOU [D03]: laboratórios <> 7'; END IF;
  INSERT INTO resultado_testes VALUES ('D03', 'Seed: 7 laboratórios', 'OK', NULL);

  SELECT COUNT(*) INTO v FROM alocacao a1 JOIN alocacao a2 ON a1.id < a2.id AND a1.professor_id = a2.professor_id
    JOIN horario h1 ON h1.id = a1.horario_id JOIN horario h2 ON h2.id = a2.horario_id
   WHERE h1.dia_semana = h2.dia_semana AND h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim
     AND a1.professor_id NOT IN (SELECT id FROM professor WHERE nome LIKE 'ZZ TESTE%');
  IF v <> 0 THEN RAISE EXCEPTION 'TESTE FALHOU [D04]: % conflitos de professor no painel', v; END IF;
  INSERT INTO resultado_testes VALUES ('D04', 'Seed: nenhum professor em 2 aulas ao mesmo tempo', 'OK', NULL);

  IF EXISTS (SELECT 1 FROM alocacao WHERE sala_id IS NOT NULL AND professor_id NOT IN (SELECT id FROM professor WHERE nome LIKE 'ZZ TESTE%')) THEN
    RAISE EXCEPTION 'TESTE FALHOU [D05]: aula do painel com sala preenchida'; END IF;
  INSERT INTO resultado_testes VALUES ('D05', 'Seed: aulas do painel ainda sem sala', 'OK', NULL);

  IF (SELECT COUNT(*) FROM alocacao WHERE turma_id IS NULL) <> 1 THEN RAISE EXCEPTION 'TESTE FALHOU [D06]: esperava 1 aula sem turma'; END IF;
  INSERT INTO resultado_testes VALUES ('D06', 'Seed: 1 aula sem turma (Direito Const. Tributário)', 'OK', NULL);
END $$;

SELECT codigo, o_que_testa AS "o que testa", resultado, erro_do_banco AS "erro do banco" FROM resultado_testes ORDER BY codigo;

SELECT CASE WHEN COUNT(*) FILTER (WHERE resultado LIKE 'FALHOU%') = 0
            THEN 'TODOS OS ' || COUNT(*) || ' TESTES PASSARAM'
            ELSE COUNT(*) FILTER (WHERE resultado LIKE 'FALHOU%') || ' TESTE(S) FALHARAM - veja a tabela acima' END AS resumo
FROM resultado_testes;

-- O mesmo resultado em forma de mensagens (aba "Messages" do pgAdmin), caso a tabela acima não apareça:
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN SELECT * FROM resultado_testes ORDER BY codigo LOOP
    RAISE NOTICE '% | % | % | %', r.codigo, r.o_que_testa, r.resultado, COALESCE(r.erro_do_banco, '');
  END LOOP;
  IF EXISTS (SELECT 1 FROM resultado_testes WHERE resultado LIKE 'FALHOU%') THEN
    RAISE NOTICE '*** ATENÇÃO: HÁ TESTES QUE FALHARAM ***';
  ELSE
    RAISE NOTICE '*** TODOS OS % TESTES PASSARAM ***', (SELECT COUNT(*) FROM resultado_testes);
  END IF;
END $$;

ROLLBACK;   -- desfaz tudo: o banco volta ao estado anterior
