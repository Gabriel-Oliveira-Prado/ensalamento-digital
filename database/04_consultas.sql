-- =====================================================================
-- 04_consultas.sql  ·  Consultas prontas (rode uma de cada vez: selecione e execute)
-- =====================================================================
SET client_encoding = 'UTF8';

-- ---------------------------------------------------------------------
-- 1) Aulas do turno POR DIA (painel da TV)
--    Troque o número do dia: 1=segunda 2=terça 3=quarta 4=quinta 5=sexta 6=sábado
-- ---------------------------------------------------------------------
SELECT to_char(h.hora_inicio, 'HH24:MI') || '-' || to_char(h.hora_fim, 'HH24:MI') AS horario,
       c.nome                                  AS curso,
       t.periodo || 'º'                        AS periodo,
       d.nome                                  AS disciplina,
       p.nome                                  AS professor,
       COALESCE(s.nome, 'A definir')           AS sala
FROM alocacao a
JOIN horario    h ON h.id = a.horario_id
JOIN professor  p ON p.id = a.professor_id
JOIN disciplina d ON d.id = a.disciplina_id
JOIN curso      c ON c.id = d.curso_id
LEFT JOIN turma t ON t.id = a.turma_id
LEFT JOIN sala  s ON s.id = a.sala_id
WHERE h.dia_semana = 1          -- <-- troque o dia aqui
  AND h.turno = 'Manhã'
  AND a.semestre_id = (SELECT id FROM semestre WHERE ano = 2026 AND periodo = 2)
ORDER BY h.hora_inicio, c.nome, t.periodo;

-- ---------------------------------------------------------------------
-- 2) Salas LIVRES num horário (ativas, sem aula sobreposta)
--    Troque dia, início e fim.
-- ---------------------------------------------------------------------
SELECT s.nome, s.tipo, s.andar, s.capacidade
FROM sala s
WHERE s.ativa
  AND NOT EXISTS (
        SELECT 1
        FROM alocacao a
        JOIN horario h ON h.id = a.horario_id
        WHERE a.sala_id = s.id
          AND a.semestre_id = (SELECT id FROM semestre WHERE ano = 2026 AND periodo = 2)
          AND h.dia_semana = 1                 -- <-- dia
          AND h.hora_inicio < TIME '10:00'     -- <-- fim desejado
          AND h.hora_fim    > TIME '08:20'     -- <-- início desejado
  )
ORDER BY s.nome;

-- ---------------------------------------------------------------------
-- 3) Ocupação por sala (quantidade de aulas e horas por semana)
-- ---------------------------------------------------------------------
SELECT s.nome,
       COUNT(a.id)                                                   AS aulas,
       COALESCE(ROUND(SUM(EXTRACT(EPOCH FROM (h.hora_fim - h.hora_inicio))) / 3600.0, 1), 0) AS horas_semana
FROM sala s
LEFT JOIN alocacao a ON a.sala_id = s.id
LEFT JOIN horario  h ON h.id = a.horario_id
GROUP BY s.id
ORDER BY horas_semana DESC, s.nome;

-- ---------------------------------------------------------------------
-- 4) CONFLITOS DE SOBREPOSIÇÃO (o UNIQUE só pega horários idênticos)
--    O Back-end usa estas consultas ANTES de salvar. Resultado vazio = sem conflito.
-- ---------------------------------------------------------------------
-- 4.1 mesma SALA
SELECT a1.id AS aula_1, a2.id AS aula_2, s.nome AS sala
FROM alocacao a1
JOIN alocacao a2 ON a1.id < a2.id AND a1.sala_id = a2.sala_id AND a1.semestre_id = a2.semestre_id
JOIN horario h1 ON h1.id = a1.horario_id
JOIN horario h2 ON h2.id = a2.horario_id
JOIN sala s ON s.id = a1.sala_id
WHERE h1.dia_semana = h2.dia_semana
  AND h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim;

-- 4.2 mesmo PROFESSOR
SELECT a1.id AS aula_1, a2.id AS aula_2, p.nome AS professor
FROM alocacao a1
JOIN alocacao a2 ON a1.id < a2.id AND a1.professor_id = a2.professor_id AND a1.semestre_id = a2.semestre_id
JOIN horario h1 ON h1.id = a1.horario_id
JOIN horario h2 ON h2.id = a2.horario_id
JOIN professor p ON p.id = a1.professor_id
WHERE h1.dia_semana = h2.dia_semana
  AND h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim;

-- 4.3 mesma TURMA (mesmo grupo)
SELECT a1.id AS aula_1, a2.id AS aula_2, c.sigla, t.periodo, t.grupo
FROM alocacao a1
JOIN alocacao a2 ON a1.id < a2.id AND a1.turma_id = a2.turma_id AND a1.semestre_id = a2.semestre_id
JOIN horario h1 ON h1.id = a1.horario_id
JOIN horario h2 ON h2.id = a2.horario_id
JOIN turma t ON t.id = a1.turma_id
JOIN curso c ON c.id = t.curso_id
WHERE h1.dia_semana = h2.dia_semana
  AND h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim;

-- 4.4 AUDITORIA DO PAINEL: aulas do mesmo curso+período em horários que se cruzam,
--     contando também os grupos. Mostra o que a coordenação precisa conferir
--     (estágios com vários supervisores são esperados; o resto é suspeito).
SELECT c.sigla, t1.periodo, h1.dia_semana AS dia,
       d1.nome || ' (' || p1.nome || ', grupo ' || t1.grupo || ')' AS aula_1,
       d2.nome || ' (' || p2.nome || ', grupo ' || t2.grupo || ')' AS aula_2,
       (d1.nome LIKE 'ESTÁGIO%' AND d2.nome LIKE 'ESTÁGIO%') AS estagio_paralelo
FROM alocacao a1
JOIN alocacao a2 ON a1.id < a2.id AND a1.semestre_id = a2.semestre_id
JOIN turma t1 ON t1.id = a1.turma_id
JOIN turma t2 ON t2.id = a2.turma_id AND t2.curso_id = t1.curso_id AND t2.periodo = t1.periodo AND t2.turno = t1.turno
JOIN curso c ON c.id = t1.curso_id
JOIN horario h1 ON h1.id = a1.horario_id
JOIN horario h2 ON h2.id = a2.horario_id AND h2.dia_semana = h1.dia_semana
JOIN disciplina d1 ON d1.id = a1.disciplina_id
JOIN disciplina d2 ON d2.id = a2.disciplina_id
JOIN professor p1 ON p1.id = a1.professor_id
JOIN professor p2 ON p2.id = a2.professor_id
WHERE h1.hora_inicio < h2.hora_fim AND h2.hora_inicio < h1.hora_fim
ORDER BY estagio_paralelo, c.sigla, t1.periodo, h1.dia_semana;

-- ---------------------------------------------------------------------
-- 5) Aulas ainda SEM sala (fila de trabalho do sistema)
-- ---------------------------------------------------------------------
SELECT a.id, p.nome AS professor, d.nome AS disciplina, h.dia_semana, h.hora_inicio, h.hora_fim
FROM alocacao a
JOIN professor  p ON p.id = a.professor_id
JOIN disciplina d ON d.id = a.disciplina_id
JOIN horario    h ON h.id = a.horario_id
WHERE a.sala_id IS NULL
ORDER BY h.dia_semana, h.hora_inicio;

-- ---------------------------------------------------------------------
-- 6) Laboratórios que o curso de uma aula pode usar (para sugerir sala)
-- ---------------------------------------------------------------------
SELECT s.nome, s.andar, s.capacidade
FROM sala s
JOIN sala_curso sc ON sc.sala_id = s.id
JOIN curso c ON c.id = sc.curso_id
WHERE c.sigla = 'FARM' AND s.ativa
ORDER BY s.nome;
