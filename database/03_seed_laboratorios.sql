-- =====================================================================
-- 03_seed_laboratorios.sql  ·  7 laboratórios + cursos que usam laboratório
-- Rode DEPOIS de 02_seed_painel.sql.
-- =====================================================================
SET client_encoding = 'UTF8';
BEGIN;

-- 1) Cursos que NÃO aparecem no painel da manhã mas usam laboratório
INSERT INTO curso (nome, sigla, area) VALUES
  ('Odontologia',         'ODONTO', 'Saúde'),
  ('Nutrição',            'NUT',    'Saúde'),
  ('Enfermagem',          'ENF',    'Saúde'),
  ('Terapia Ocupacional', 'TO',     'Saúde');
-- Já marcados com area = 'Saúde': Enfermagem, Estética, Farmácia, Fisioterapia,
-- Nutrição, Odontologia e TO (Estética/Farmácia/Fisioterapia vieram do 02).
-- Psicologia: CONFIRMAR com o professor se entra como saúde. Se entrar, rode:
--   UPDATE curso SET area = 'Saúde' WHERE sigla = 'PSI';   (ANTES do passo 3 abaixo)

-- 2) Os 7 laboratórios (bloco fica vazio: o modelo/lista não informa)
INSERT INTO sala (nome, tipo, andar, capacidade, ativa) VALUES
  ('Anatomia',         'Laboratório', 'Térreo',    40, true),
  ('Cinesio/Eletro',   'Laboratório', 'Térreo',    30, true),
  ('Odonto',           'Laboratório', '1º andar',  30, true),
  ('Citologia',        'Laboratório', '1º andar',  40, true),
  ('Bromato/Química',  'Laboratório', '1º andar',  40, true),
  ('Dietética',        'Laboratório', 'Térreo',    30, true),
  ('Análises Clínicas','Laboratório', '1º andar',  30, true);

-- 3) Quais cursos podem usar cada laboratório (sala_curso)
-- 3.1 "todos os cursos de saúde" (Anatomia e Citologia), sem digitar curso por curso
INSERT INTO sala_curso (sala_id, curso_id)
SELECT s.id, c.id FROM sala s, curso c
WHERE s.nome IN ('Anatomia', 'Citologia') AND c.area = 'Saúde';

-- 3.2 lista específica
INSERT INTO sala_curso (sala_id, curso_id)
SELECT s.id, c.id
FROM (VALUES
  ('Cinesio/Eletro',   'FISIO'), ('Cinesio/Eletro', 'EST'), ('Cinesio/Eletro', 'NUT'), ('Cinesio/Eletro', 'TO'),
  ('Odonto',           'ODONTO'),
  ('Bromato/Química',  'FARM'),  ('Bromato/Química', 'NUT'),
  ('Dietética',        'NUT'),   ('Dietética', 'FARM'),
  ('Análises Clínicas','FARM'),  ('Análises Clínicas', 'NUT'), ('Análises Clínicas', 'ENF')
) AS v(sala, sigla)
JOIN sala  s ON s.nome  = v.sala
JOIN curso c ON c.sigla = v.sigla;

-- 4) Conferência
DO $$
DECLARE n_lab INT; n_link INT;
BEGIN
  SELECT COUNT(*) INTO n_lab  FROM sala WHERE tipo = 'Laboratório';
  SELECT COUNT(*) INTO n_link FROM sala_curso;
  IF n_lab <> 7 THEN RAISE EXCEPTION 'ERRO: esperava 7 laboratórios e achei %', n_lab; END IF;
  RAISE NOTICE 'OK: % laboratórios e % vínculos sala_curso', n_lab, n_link;
END $$;

COMMIT;

SELECT s.nome AS laboratorio, s.andar, s.capacidade, string_agg(c.sigla, ', ' ORDER BY c.sigla) AS cursos_permitidos
FROM sala s JOIN sala_curso sc ON sc.sala_id = s.id JOIN curso c ON c.id = sc.curso_id
GROUP BY s.id ORDER BY s.nome;
