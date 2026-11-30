-- =====================================================================
-- 02_seed_painel.sql  ·  Dados do painel de horários (turno da manhã)
-- Cursos, professores, disciplinas, turmas, semestre, horários e as 131 aulas.
-- Rode DEPOIS de 01_schema.sql.
--
-- Limpezas aplicadas (Passo 4):
--   * nomes de cursos padronizados (FISIO/FISIOT/FISIOTERAPIA -> Fisioterapia etc.)
--   * 32 aulas sem curso + 3 "FARM+FISIO": curso tirado da coluna "Aulas"
--   * erros de digitação nas disciplinas corrigidos
--   * SEM telefones (LGPD)  ->  o repositório precisa ser PRIVADO
--   * sala_id fica NULO: encontrar a sala é o papel do sistema
-- Tudo roda numa transação: se algo estiver errado, nada é gravado.
-- =====================================================================
SET client_encoding = 'UTF8';
BEGIN;

-- 1) Cursos
INSERT INTO curso (nome, sigla, area) VALUES
  ('Ciência da Computação', 'CC', 'Tecnologia'),
  ('Análise e Desenvolvimento de Sistemas', 'ADS', 'Tecnologia'),
  ('Direito', 'DIR', 'Humanas'),
  ('Psicologia', 'PSI', 'Humanas'),
  ('Farmácia', 'FARM', 'Saúde'),
  ('Fisioterapia', 'FISIO', 'Saúde'),
  ('Pedagogia', 'PED', 'Humanas'),
  ('Estética', 'EST', 'Saúde');
-- ATENÇÃO: Psicologia está como 'Humanas' até confirmarem com o professor.
-- Se for 'Saúde', troque a palavra acima ANTES de rodar o 03_seed_laboratorios.sql.

-- 2) Professores (65)
INSERT INTO professor (nome) VALUES
  ('ALAMY VERÍSSIMO PEREIRA JÚNIOR'),
  ('AMANDA DE LIMA BEZERRA'),
  ('ANDERSON JOSÉ DA SILVA'),
  ('BRUNA KRISTER'),
  ('CLOVES ALVES DA ROCHA'),
  ('CAROLINE LOUISE'),
  ('CLAUDIANY MARTINS PEREIRA'),
  ('DAVSON VICTOR DO NASCIMENTO'),
  ('DIOGO ESPINDOLA'),
  ('DANIEL BARROS'),
  ('DOMINIQUE BABINI'),
  ('EMMANOEL GULHERME BARROS'),
  ('EMÍLIA FLORENTINO'),
  ('EDJANE VIEIRA'),
  ('ELLCIO RICARDO DE MELO FARIAS'),
  ('ERICKA PATRÍCIA BARROS DE OLIVEIRA SANTOS'),
  ('EVALDO DANTAS'),
  ('FERNANITA MARTINS'),
  ('FLÁVIO ALBUQUERQUE'),
  ('FABIOLA BARBOSA'),
  ('FÁBIO LIMA'),
  ('FILIPE HENRIQUE SILVA ARAÚJO'),
  ('FELIPE GUSTAVO'),
  ('FELICIANA ALDAIRA ARAÚJO DE SANTANA'),
  ('GILSON FREITAS'),
  ('GABRIEL ANGELO'),
  ('HELINE MELLO'),
  ('IVAN FERREIRA'),
  ('JÚLIA LIRA'),
  ('JÉSSICA CORREIA'),
  ('JULIANA PASSOS'),
  ('JOSIVAN PEDROM DA SILVA'),
  ('JAKIELE ARAÚJO'),
  ('JOACI NOBREGA JÚNIOR'),
  ('JÚLIA MARTINS'),
  ('JOSÉ ARTHUR RABELO MACIEL'),
  ('LARA GABRYELA MONTEIRO DE LIMA FERREIRA'),
  ('LUIS FELIPE DA CUNHA'),
  ('LAURA SOUZA'),
  ('LUIZ HENRIQUE'),
  ('LUCIANO BORGES'),
  ('MARIA AUGUSTA BASTOS'),
  ('MAYRA CAVALCANTI'),
  ('MARIA CRISTINA'),
  ('MARI RIBEIRO'),
  ('MARIANE CORREIA'),
  ('MARIA EDUARDA SERPA FARIAS'),
  ('NIELSON JOSÉ BEZERRA DA SILVA'),
  ('POLLYANNA LOPES'),
  ('PABLO RAPHAEL RIBEIRO DIAS'),
  ('PRISCILA FARIAS'),
  ('PRISCILA KATE ALVES DOS SANTOS PORTO'),
  ('RAFAEL RODRIGUES FERREIRA DA SILVA'),
  ('RAFAELA GOMES PEÇANHA PINHEIRO'),
  ('RENATA SANTANA'),
  ('RAÍSSA NASCIMENTO DOS SANTOS'),
  ('SILVIO MARIO SIQUEIRA CAMPOS'),
  ('SHIRLEY LEONEL'),
  ('SUZANA FARIAS'),
  ('THIAGO BRASIL'),
  ('TAYLANE LINS'),
  ('VICTOR HENRIQUE DOS SANTOSSIQUEIRA'),
  ('VICTOR SOTERO'),
  ('WENDEO COSTA'),
  ('WILLIAMS TAURINO');

-- 3) Disciplinas (105) - uma por curso+nome
INSERT INTO disciplina (curso_id, nome)
SELECT c.id, v.nome
FROM (VALUES
  ('CC', 'ATV. PRÁTICAS'),
  ('CC', 'BANCO DE DADOS'),
  ('CC', 'CLOUD COMPUTING'),
  ('CC', 'COD. ALTA PERFORMANCE'),
  ('CC', 'CODING'),
  ('CC', 'ENG. SOFTWARE'),
  ('CC', 'ESTÁGIO'),
  ('CC', 'FRONT-END FRAMEWORK'),
  ('CC', 'LING. FORMAIS AUT.'),
  ('CC', 'MATURIDADE DES. SOFTWARE'),
  ('CC', 'MICROPROC. E MICROCONTROL.'),
  ('CC', 'PARADIGMA PROG.'),
  ('CC', 'PROG. WEB. CODING'),
  ('CC', 'REDES NEURAIS ART.'),
  ('ADS', 'ARQ. SOFTWARE E COMP. EM NUVEM'),
  ('ADS', 'ATV. PRÁTICAS'),
  ('ADS', 'BACK-END FRAMEWORK'),
  ('ADS', 'BANCO DE DADOS'),
  ('ADS', 'CODING'),
  ('ADS', 'DES. APL. INTERNET'),
  ('ADS', 'ENG. REQUISITOS, TESTE E QUALIDADE DE SOFTWARE'),
  ('ADS', 'FRONT-END FRAMEWORK'),
  ('ADS', 'LAB. EMP. INOVADORES'),
  ('ADS', 'MACHINE LEARNING'),
  ('ADS', 'TÓPICOS INTEGRADORES'),
  ('DIR', 'ATV. PRÁTICAS'),
  ('DIR', 'CRIMES EM ESPÉCIE II'),
  ('DIR', 'DIR. PREVIDENCIÁRIO SEGURIDADE'),
  ('DIR', 'DIREITO CONST. TRIBUTÁRIO'),
  ('DIR', 'DIREITO DAS FAMÍLIAS'),
  ('DIR', 'DIREITO DIGITAL'),
  ('DIR', 'DIREITO DOS NEGÓCIOS'),
  ('DIR', 'DIREITO PROC. PENAL II'),
  ('DIR', 'FUND. DO DIREITO DA CIDADANIA'),
  ('DIR', 'INST. DEMOCRÁTICAS ORDENS CONSTIT.'),
  ('DIR', 'ORG. ADM. PÚBLICA'),
  ('DIR', 'PROCESSO DE CONHECIMENTO TRAB'),
  ('DIR', 'PRÁTICA FORENSE'),
  ('DIR', 'RECURSOS OUTROS MEIOS DE IMPUGNAÇÃO'),
  ('DIR', 'RESPONSABILIDADE CIVIL'),
  ('DIR', 'TCC'),
  ('DIR', 'TEORIA DO CONTR.'),
  ('DIR', 'TEORIA DO CRIME'),
  ('DIR', 'TEORIA E FUND. CONSTITUCIONAL'),
  ('DIR', 'TEORIA GERAL DIREITO DO TRABALHO'),
  ('DIR', 'TEORIA GERAL DO DIREITO PRIVADO'),
  ('DIR', 'TEORIA GERAL DO PROCESSO'),
  ('DIR', 'TUTELAS PROVISÓR.'),
  ('DIR', 'ÉTICA PROFISSIONAL'),
  ('PSI', 'ACONSELHAMENTO PSICOLÓGICO'),
  ('PSI', 'ATV. PRÁTICAS'),
  ('PSI', 'AV. PSICOLÓGICA'),
  ('PSI', 'DESENV. HUMANO'),
  ('PSI', 'DIVERSIDADE DA PERS. HUMANA'),
  ('PSI', 'ESTÁGIO'),
  ('PSI', 'ESTÁGIO I'),
  ('PSI', 'ESTÁGIO III'),
  ('PSI', 'INTERVENÇÃO E CRISE'),
  ('PSI', 'MÉTODOS E TEC. PESQUISA AVANÇADA'),
  ('PSI', 'NEUROCIÊNCIA'),
  ('PSI', 'ORIENTAÇÃO PROFISSIONAL'),
  ('PSI', 'PROCESSOS PSICOLÓGICOS'),
  ('PSI', 'PSIC. E PROCESSOS CLÍNICOS'),
  ('PSI', 'PSIC. ESCOLAR'),
  ('PSI', 'PSIC. RELAÇÕES FAMILIARES'),
  ('PSI', 'PSIC. SOCIAL E DINÂMICAS CULTUR.'),
  ('PSI', 'PSICOLOGIA SOCIAL'),
  ('PSI', 'PSICOMOTRICIDADE'),
  ('PSI', 'PSICOPATOLOGIA II'),
  ('PSI', 'PSICOTERAPIA INFANTIL'),
  ('PSI', 'TCC II'),
  ('PSI', 'TEC. GRUPO RELAÇÕES HUMANAS'),
  ('PSI', 'TEC. PSICANALÍTICA'),
  ('PSI', 'TEORIA FENOMENOLOGIA'),
  ('PSI', 'TÓPICOS INTEGRADORES'),
  ('FARM', 'ATV. PRÁTICAS'),
  ('FARM', 'BIOLOGIA CELULAR TECIDUAL E MOLEC.'),
  ('FARM', 'BIOQUÍMICA APLICADA'),
  ('FARM', 'CITOLOGIA CLÍNICA'),
  ('FARM', 'ESTÁGIO II'),
  ('FARM', 'ESTÁGIO VIII'),
  ('FARM', 'FARMACOLOGIA BÁSICA'),
  ('FARM', 'PARASITOLOGIA CLÍNICA'),
  ('FARM', 'QUÍMICA ORGÂNICA'),
  ('FARM', 'TCC'),
  ('FISIO', 'ANATOMIA HUMANA'),
  ('FISIO', 'ATV. PRÁTICAS'),
  ('FISIO', 'BIOQUÍMICA HUMANA'),
  ('FISIO', 'CINESIOTERAPIA REEDUCAÇÃO FUNC'),
  ('FISIO', 'ELETROTERMOFOTOTERAPIA'),
  ('FISIO', 'ESTÁGIO IV'),
  ('FISIO', 'FARMACOLOGIA'),
  ('FISIO', 'FISIOPATOLOGIA NAS DISFUNÇÕES'),
  ('FISIO', 'TCC'),
  ('FISIO', 'TERAPIAS COMPLEMENTARES'),
  ('PED', 'ATV. PRÁTICAS'),
  ('PED', 'DIDÁTICA'),
  ('PED', 'ESTÁGIO III'),
  ('PED', 'PEDAGOGIA E ÉTICA PROFISSIONAL'),
  ('PED', 'PSICOLOGIA DO DES. E DA APRENDIZAGEM'),
  ('PED', 'SAÚDE E NUTRIÇÃO DA CRIANÇA E ADOL.'),
  ('EST', 'ANATOMIA HUMANA'),
  ('EST', 'BIOQUÍMICA HUMANA'),
  ('EST', 'CITOLOGIA, HISTOLOGIA E EMBRIOLOGIA'),
  ('EST', 'FISIOLOGIA HUMANA E BIOFÍSICA')
) AS v(sigla, nome)
JOIN curso c ON c.sigla = v.sigla;

-- 4) Semestre 2026.2
INSERT INTO semestre (ano, periodo) VALUES (2026, 2);

-- 5) Turmas (turno Manhã). grupo > 1 só existe quando a mesma turma tem 2+ aulas
--    em horário IDÊNTICO (ex.: estágio com vários supervisores).
INSERT INTO turma (curso_id, periodo, turno, grupo)
SELECT c.id, v.periodo, 'Manhã', v.grupo
FROM (VALUES
  ('CC', 2, 1),
  ('CC', 4, 1),
  ('CC', 6, 1),
  ('ADS', 2, 1),
  ('ADS', 4, 1),
  ('ADS', 4, 2),
  ('DIR', 2, 1),
  ('DIR', 4, 1),
  ('DIR', 6, 1),
  ('DIR', 8, 1),
  ('DIR', 10, 1),
  ('PSI', 2, 1),
  ('PSI', 4, 1),
  ('PSI', 6, 1),
  ('PSI', 6, 2),
  ('PSI', 6, 3),
  ('PSI', 6, 4),
  ('PSI', 8, 1),
  ('PSI', 8, 2),
  ('PSI', 8, 3),
  ('PSI', 8, 4),
  ('PSI', 8, 5),
  ('PSI', 10, 1),
  ('PSI', 10, 2),
  ('PSI', 10, 3),
  ('FARM', 4, 1),
  ('FARM', 10, 1),
  ('FISIO', 2, 1),
  ('FISIO', 4, 1),
  ('FISIO', 4, 2),
  ('FISIO', 10, 1),
  ('PED', 2, 1),
  ('EST', 2, 1)
) AS v(sigla, periodo, grupo)
JOIN curso c ON c.sigla = v.sigla;

-- 6) Horários distintos usados no painel (dia_semana: 1 = segunda ... 6 = sábado)
INSERT INTO horario (dia_semana, hora_inicio, hora_fim, turno) VALUES
  (1, '08:20', '10:00', 'Manhã'),
  (1, '08:20', '10:50', 'Manhã'),
  (1, '08:20', '11:40', 'Manhã'),
  (1, '09:10', '10:00', 'Manhã'),
  (1, '10:00', '11:40', 'Manhã'),
  (1, '10:50', '11:40', 'Manhã'),
  (1, '11:40', '12:30', 'Manhã'),
  (2, '07:30', '09:10', 'Manhã'),
  (2, '08:20', '10:00', 'Manhã'),
  (2, '08:20', '10:50', 'Manhã'),
  (2, '09:10', '10:50', 'Manhã'),
  (2, '09:10', '11:40', 'Manhã'),
  (2, '10:00', '11:40', 'Manhã'),
  (2, '10:50', '12:30', 'Manhã'),
  (3, '07:30', '09:10', 'Manhã'),
  (3, '08:20', '09:10', 'Manhã'),
  (3, '08:20', '10:00', 'Manhã'),
  (3, '08:20', '10:50', 'Manhã'),
  (3, '08:20', '11:40', 'Manhã'),
  (3, '09:10', '11:40', 'Manhã'),
  (3, '10:00', '11:40', 'Manhã'),
  (4, '07:30', '10:00', 'Manhã'),
  (4, '08:20', '09:10', 'Manhã'),
  (4, '08:20', '10:00', 'Manhã'),
  (4, '08:20', '10:50', 'Manhã'),
  (4, '08:20', '11:40', 'Manhã'),
  (4, '09:10', '11:40', 'Manhã'),
  (4, '10:00', '11:40', 'Manhã'),
  (4, '10:50', '11:40', 'Manhã'),
  (4, '10:50', '12:30', 'Manhã'),
  (5, '08:20', '10:00', 'Manhã'),
  (5, '08:20', '10:50', 'Manhã'),
  (5, '08:20', '11:40', 'Manhã'),
  (5, '09:10', '11:40', 'Manhã'),
  (5, '10:00', '11:40', 'Manhã'),
  (5, '10:50', '11:40', 'Manhã');

-- 7) As 131 aulas (sala_id NULO). Colunas: nº, professor, curso, disciplina, período, grupo, dia, início, fim
INSERT INTO alocacao (professor_id, turma_id, disciplina_id, horario_id, semestre_id, sala_id)
SELECT p.id, t.id, d.id, h.id, s.id, NULL
FROM (VALUES
  (1, 'ALAMY VERÍSSIMO PEREIRA JÚNIOR', 'CC', 'LING. FORMAIS AUT.', 6, 1, 4, '08:20', '10:50'),
  (2, 'AMANDA DE LIMA BEZERRA', 'DIR', 'ATV. PRÁTICAS', 10, 1, 1, '09:10', '10:00'),
  (3, 'AMANDA DE LIMA BEZERRA', 'DIR', 'RECURSOS OUTROS MEIOS DE IMPUGNAÇÃO', 6, 1, 2, '09:10', '11:40'),
  (4, 'AMANDA DE LIMA BEZERRA', 'DIR', 'TEORIA DO CRIME', 2, 1, 5, '08:20', '10:50'),
  (5, 'ANDERSON JOSÉ DA SILVA', 'PSI', 'ESTÁGIO', 8, 1, 3, '08:20', '11:40'),
  (6, 'ANDERSON JOSÉ DA SILVA', 'PSI', 'ESTÁGIO III', 10, 1, 5, '08:20', '11:40'),
  (7, 'BRUNA KRISTER', 'FARM', 'ATV. PRÁTICAS', 4, 1, 3, '08:20', '09:10'),
  (8, 'BRUNA KRISTER', 'FARM', 'ATV. PRÁTICAS', 4, 1, 4, '08:20', '09:10'),
  (9, 'CLOVES ALVES DA ROCHA', 'CC', 'BANCO DE DADOS', 2, 1, 3, '10:00', '11:40'),
  (10, 'CLOVES ALVES DA ROCHA', 'CC', 'REDES NEURAIS ART.', 6, 1, 4, '07:30', '10:00'),
  (11, 'CAROLINE LOUISE', 'FARM', 'TCC', 10, 1, 3, '10:00', '11:40'),
  (12, 'CAROLINE LOUISE', 'FARM', 'BIOLOGIA CELULAR TECIDUAL E MOLEC.', 4, 1, 4, '09:10', '11:40'),
  (13, 'CAROLINE LOUISE', 'FISIO', 'FARMACOLOGIA', 4, 1, 5, '08:20', '10:00'),
  (14, 'CLAUDIANY MARTINS PEREIRA', 'ADS', 'ATV. PRÁTICAS', 2, 1, 1, '08:20', '10:00'),
  (15, 'DAVSON VICTOR DO NASCIMENTO', 'DIR', 'PROCESSO DE CONHECIMENTO TRAB', 8, 1, 2, '09:10', '11:40'),
  (16, 'DAVSON VICTOR DO NASCIMENTO', 'DIR', 'DIREITO DOS NEGÓCIOS', 4, 1, 4, '08:20', '10:50'),
  (17, 'DAVSON VICTOR DO NASCIMENTO', 'DIR', 'ATV. PRÁTICAS', 2, 1, 4, '10:50', '11:40'),
  (18, 'DIOGO ESPINDOLA', 'DIR', 'ÉTICA PROFISSIONAL', 6, 1, 1, '10:00', '11:40'),
  (19, 'DIOGO ESPINDOLA', 'DIR', 'CRIMES EM ESPÉCIE II', 4, 1, 4, '09:10', '11:40'),
  (20, 'DANIEL BARROS', 'DIR', 'ATV. PRÁTICAS', 8, 1, 1, '08:20', '10:00'),
  (21, 'DOMINIQUE BABINI', 'FISIO', 'CINESIOTERAPIA REEDUCAÇÃO FUNC', 4, 1, 1, '08:20', '10:50'),
  (22, 'EMMANOEL GULHERME BARROS', 'ADS', 'MACHINE LEARNING', 4, 1, 5, '08:20', '10:50'),
  (23, 'EMÍLIA FLORENTINO', 'DIR', 'PRÁTICA FORENSE', 8, 1, 4, '08:20', '10:00'),
  (24, 'EDJANE VIEIRA', 'PSI', 'PSIC. ESCOLAR', 6, 1, 3, '08:20', '10:00'),
  (25, 'EDJANE VIEIRA', 'PSI', 'DESENV. HUMANO', 4, 1, 3, '10:00', '11:40'),
  (26, 'ELLCIO RICARDO DE MELO FARIAS', 'PSI', 'ESTÁGIO', 6, 1, 4, '08:20', '11:40'),
  (27, 'ERICKA PATRÍCIA BARROS DE OLIVEIRA SANTOS', 'PSI', 'ESTÁGIO III', 10, 2, 5, '08:20', '11:40'),  -- grupo 2: outra aula da mesma turma no mesmo horário
  (28, 'EVALDO DANTAS', 'PED', 'PSICOLOGIA DO DES. E DA APRENDIZAGEM', 2, 1, 4, '08:20', '10:50'),
  (29, 'FERNANITA MARTINS', 'PSI', 'TEC. GRUPO RELAÇÕES HUMANAS', 6, 1, 1, '08:20', '10:00'),
  (30, 'FERNANITA MARTINS', 'PSI', 'TÓPICOS INTEGRADORES', 10, 1, 1, '10:00', '11:40'),
  (31, 'FERNANITA MARTINS', 'PSI', 'PSICOLOGIA SOCIAL', 2, 1, 4, '08:20', '10:50'),
  (32, 'FLÁVIO ALBUQUERQUE', 'EST', 'BIOQUÍMICA HUMANA', 2, 1, 1, '08:20', '11:40'),
  (33, 'FABIOLA BARBOSA', 'PED', 'ESTÁGIO III', 2, 1, 2, '10:50', '12:30'),
  (34, 'FÁBIO LIMA', 'DIR', 'DIREITO DAS FAMÍLIAS', 6, 1, 3, '10:00', '11:40'),
  (35, 'FILIPE HENRIQUE SILVA ARAÚJO', 'CC', 'CODING', 2, 1, 1, '08:20', '10:50'),
  (36, 'FILIPE HENRIQUE SILVA ARAÚJO', 'CC', 'CODING', 2, 1, 2, '08:20', '10:50'),
  (37, 'FILIPE HENRIQUE SILVA ARAÚJO', 'CC', 'PARADIGMA PROG.', 6, 1, 3, '08:20', '11:40'),
  (38, 'FELIPE GUSTAVO', 'PSI', 'INTERVENÇÃO E CRISE', 10, 1, 1, '08:20', '10:00'),
  (39, 'FELIPE GUSTAVO', 'PSI', 'PSICOPATOLOGIA II', 6, 1, 1, '10:00', '11:40'),
  (40, 'FELIPE GUSTAVO', 'PSI', 'TCC II', 10, 1, 1, '11:40', '12:30'),
  (41, 'FELIPE GUSTAVO', 'PSI', 'ESTÁGIO', 8, 2, 3, '08:20', '11:40'),  -- grupo 2: outra aula da mesma turma no mesmo horário
  (42, 'FELIPE GUSTAVO', 'PSI', 'ESTÁGIO', 6, 2, 4, '08:20', '11:40'),  -- grupo 2: outra aula da mesma turma no mesmo horário
  (43, 'FELIPE GUSTAVO', 'PSI', 'ACONSELHAMENTO PSICOLÓGICO', 8, 1, 5, '08:20', '10:50'),
  (44, 'FELICIANA ALDAIRA ARAÚJO DE SANTANA', 'PSI', 'PSICOMOTRICIDADE', 8, 1, 1, '08:20', '10:50'),
  (45, 'GILSON FREITAS', 'DIR', 'ATV. PRÁTICAS', 6, 1, 1, '08:20', '10:00'),
  (46, 'GILSON FREITAS', 'DIR', 'INST. DEMOCRÁTICAS ORDENS CONSTIT.', 4, 1, 1, '10:00', '11:40'),
  (47, 'GABRIEL ANGELO', 'PSI', 'ESTÁGIO III', 10, 3, 5, '08:20', '11:40'),  -- grupo 3: outra aula da mesma turma no mesmo horário
  (48, 'HELINE MELLO', 'FISIO', 'ATV. PRÁTICAS', 2, 1, 1, '08:20', '10:00'),
  (49, 'HELINE MELLO', 'FISIO', 'ESTÁGIO IV', 10, 1, 1, '10:00', '11:40'),
  (50, 'IVAN FERREIRA', 'PSI', 'MÉTODOS E TEC. PESQUISA AVANÇADA', 4, 1, 3, '08:20', '10:00'),
  (51, 'IVAN FERREIRA', 'PSI', 'PSICOTERAPIA INFANTIL', 6, 1, 3, '10:00', '11:40'),
  (52, 'JÚLIA LIRA', 'EST', 'ANATOMIA HUMANA', 2, 1, 2, '08:20', '10:00'),
  (53, 'JÚLIA LIRA', 'FISIO', 'ANATOMIA HUMANA', 2, 1, 2, '10:00', '11:40'),
  (54, 'JÚLIA LIRA', 'PED', 'ATV. PRÁTICAS', 2, 1, 4, '10:50', '12:30'),
  (55, 'JÉSSICA CORREIA', 'DIR', 'TEORIA DO CONTR.', 4, 1, 1, '08:20', '10:00'),
  (56, 'JÉSSICA CORREIA', 'DIR', 'TEORIA E FUND. CONSTITUCIONAL', 2, 1, 1, '10:50', '11:40'),
  (57, 'JÉSSICA CORREIA', 'DIR', 'ORG. ADM. PÚBLICA', 6, 1, 4, '08:20', '10:00'),
  (58, 'JÉSSICA CORREIA', 'DIR', 'TEORIA E FUND. CONSTITUCIONAL', 2, 1, 4, '10:00', '11:40'),
  (59, 'JULIANA PASSOS', 'DIR', 'TUTELAS PROVISÓR.', 4, 1, 3, '08:20', '10:00'),
  (60, 'JOSIVAN PEDROM DA SILVA', 'CC', 'MICROPROC. E MICROCONTROL.', 6, 1, 1, '08:20', '10:00'),
  (61, 'JOSIVAN PEDROM DA SILVA', 'ADS', 'ENG. REQUISITOS, TESTE E QUALIDADE DE SOFTWARE', 4, 1, 2, '09:10', '11:40'),
  (62, 'JOSIVAN PEDROM DA SILVA', 'ADS', 'TÓPICOS INTEGRADORES', 4, 1, 4, '08:20', '10:50'),
  (63, 'JAKIELE ARAÚJO', 'FARM', 'QUÍMICA ORGÂNICA', 4, 1, 1, '10:00', '11:40'),
  (64, 'JAKIELE ARAÚJO', 'FARM', 'ATV. PRÁTICAS', 10, 1, 3, '08:20', '10:00'),
  (65, 'JOACI NOBREGA JÚNIOR', 'FISIO', 'TCC', 10, 1, 1, '09:10', '10:00'),  -- painel dizia "TCC 1X AO MÊS" (frequência mensal)
  (66, 'JOACI NOBREGA JÚNIOR', 'FISIO', 'ELETROTERMOFOTOTERAPIA', 4, 1, 3, '08:20', '10:00'),  -- painel dizia "ELETROTERMOFOT. QUINZENAL" (aula quinzenal)
  (67, 'JÚLIA MARTINS', 'PED', 'SAÚDE E NUTRIÇÃO DA CRIANÇA E ADOL.', 2, 1, 5, '08:20', '10:50'),
  (68, 'JOSÉ ARTHUR RABELO MACIEL', 'DIR', 'DIREITO DIGITAL', 8, 1, 5, '08:20', '10:00'),
  (69, 'JOSÉ ARTHUR RABELO MACIEL', 'DIR', 'ATV. PRÁTICAS', 4, 1, 5, '10:50', '11:40'),
  (70, 'LARA GABRYELA MONTEIRO DE LIMA FERREIRA', 'PSI', 'ESTÁGIO', 6, 3, 4, '08:20', '11:40'),  -- grupo 3: outra aula da mesma turma no mesmo horário
  (71, 'LARA GABRYELA MONTEIRO DE LIMA FERREIRA', 'PSI', 'PROCESSOS PSICOLÓGICOS', 2, 1, 5, '08:20', '10:50'),
  (72, 'LUIS FELIPE DA CUNHA', 'CC', 'FRONT-END FRAMEWORK', 4, 1, 5, '09:10', '11:40'),
  (73, 'LAURA SOUZA', 'EST', 'BIOQUÍMICA HUMANA', 2, 1, 1, '08:20', '10:50'),
  (74, 'LUIZ HENRIQUE', 'FARM', 'ESTÁGIO II', 4, 1, 1, '08:20', '10:00'),
  (75, 'LUIZ HENRIQUE', 'FARM', 'ESTÁGIO VIII', 10, 1, 1, '10:00', '11:40'),
  (76, 'LUCIANO BORGES', 'PSI', 'DIVERSIDADE DA PERS. HUMANA', 2, 1, 1, '08:20', '10:00'),
  (77, 'MARIA AUGUSTA BASTOS', 'DIR', 'DIR. PREVIDENCIÁRIO SEGURIDADE', 10, 1, 1, '10:00', '11:40'),
  (78, 'MARIA AUGUSTA BASTOS', 'DIR', 'TEORIA GERAL DO PROCESSO', 2, 1, 4, '08:20', '10:00'),
  (79, 'MAYRA CAVALCANTI', 'DIR', 'PRÁTICA FORENSE', 10, 1, 4, '08:20', '10:00'),
  (80, 'MAYRA CAVALCANTI', 'DIR', 'TEORIA GERAL DIREITO DO TRABALHO', 6, 1, 4, '10:00', '11:40'),
  (81, 'MARIA CRISTINA', 'FISIO', 'FISIOPATOLOGIA NAS DISFUNÇÕES', 4, 1, 2, '09:10', '11:40'),
  (82, 'MARI RIBEIRO', 'PED', 'DIDÁTICA', 2, 1, 2, '08:20', '10:50'),
  (83, 'MARIANE CORREIA', 'FISIO', 'TERAPIAS COMPLEMENTARES', 10, 1, 3, '08:20', '10:50'),
  (84, 'MARIA EDUARDA SERPA FARIAS', 'PSI', 'TEC. PSICANALÍTICA', 6, 1, 2, '08:20', '10:50'),
  (85, 'MARIA EDUARDA SERPA FARIAS', 'PSI', 'ORIENTAÇÃO PROFISSIONAL', 8, 1, 4, '08:20', '10:50'),
  (86, 'NIELSON JOSÉ BEZERRA DA SILVA', 'PSI', 'PSIC. SOCIAL E DINÂMICAS CULTUR.', 2, 1, 1, '10:00', '11:40'),
  (87, 'NIELSON JOSÉ BEZERRA DA SILVA', 'PSI', 'PSIC. E PROCESSOS CLÍNICOS', 8, 1, 2, '10:00', '11:40'),
  (88, 'NIELSON JOSÉ BEZERRA DA SILVA', 'PSI', 'ESTÁGIO', 8, 3, 3, '08:20', '11:40'),  -- grupo 3: outra aula da mesma turma no mesmo horário
  (89, 'NIELSON JOSÉ BEZERRA DA SILVA', 'PSI', 'ESTÁGIO', 6, 4, 4, '08:20', '11:40'),  -- grupo 4: outra aula da mesma turma no mesmo horário
  (90, 'POLLYANNA LOPES', 'PSI', 'PSIC. RELAÇÕES FAMILIARES', 8, 1, 2, '08:20', '10:00'),
  (91, 'POLLYANNA LOPES', 'PSI', 'AV. PSICOLÓGICA', 4, 1, 2, '10:00', '11:40'),
  (92, 'POLLYANNA LOPES', 'PSI', 'ESTÁGIO I', 8, 4, 3, '08:20', '11:40'),  -- grupo 4: outra aula da mesma turma no mesmo horário
  (93, 'PABLO RAPHAEL RIBEIRO DIAS', 'PSI', 'TEORIA FENOMENOLOGIA', 4, 1, 1, '08:20', '10:50'),
  (94, 'PABLO RAPHAEL RIBEIRO DIAS', 'PSI', 'ESTÁGIO', 8, 5, 3, '08:20', '11:40'),  -- grupo 5: outra aula da mesma turma no mesmo horário
  (95, 'PABLO RAPHAEL RIBEIRO DIAS', 'PSI', 'ESTÁGIO', 6, 1, 5, '08:20', '11:40'),
  (96, 'PRISCILA FARIAS', 'DIR', 'TEORIA GERAL DO DIREITO PRIVADO', 2, 1, 2, '09:10', '11:40'),
  (97, 'PRISCILA FARIAS', 'DIR', 'TCC', 8, 1, 5, '10:00', '11:40'),
  (98, 'PRISCILA KATE ALVES DOS SANTOS PORTO', 'DIR', 'FUND. DO DIREITO DA CIDADANIA', 2, 1, 1, '08:20', '10:50'),
  (99, 'PRISCILA KATE ALVES DOS SANTOS PORTO', 'DIR', 'DIREITO CONST. TRIBUTÁRIO', NULL::smallint, 1, 4, '10:00', '11:40'),  -- SEM TURMA no painel: perguntar à coordenação (turma_id fica nulo)
  (100, 'RAFAEL RODRIGUES FERREIRA DA SILVA', 'ADS', 'LAB. EMP. INOVADORES', 4, 1, 1, '08:20', '11:40'),
  (101, 'RAFAEL RODRIGUES FERREIRA DA SILVA', 'CC', 'CLOUD COMPUTING', 4, 1, 2, '09:10', '11:40'),
  (102, 'RAFAEL RODRIGUES FERREIRA DA SILVA', 'ADS', 'BACK-END FRAMEWORK', 4, 2, 4, '08:20', '10:50'),  -- grupo 2: outra aula da mesma turma no mesmo horário
  (103, 'RAFAELA GOMES PEÇANHA PINHEIRO', 'PSI', 'NEUROCIÊNCIA', 2, 1, 2, '08:20', '10:00'),
  (104, 'RENATA SANTANA', 'CC', 'ESTÁGIO', 6, 1, 5, '10:00', '11:40'),
  (105, 'RAÍSSA NASCIMENTO DOS SANTOS', 'ADS', 'ATV. PRÁTICAS', 4, 1, 2, '07:30', '09:10'),
  (106, 'RAÍSSA NASCIMENTO DOS SANTOS', 'CC', 'ATV. PRÁTICAS', 6, 1, 2, '09:10', '10:50'),
  (107, 'RAÍSSA NASCIMENTO DOS SANTOS', 'CC', 'ATV. PRÁTICAS', 2, 1, 2, '10:50', '12:30'),
  (108, 'RAÍSSA NASCIMENTO DOS SANTOS', 'CC', 'ATV. PRÁTICAS', 2, 1, 3, '07:30', '09:10'),
  (109, 'SILVIO MARIO SIQUEIRA CAMPOS', 'CC', 'MATURIDADE DES. SOFTWARE', 4, 1, 1, '08:20', '10:00'),
  (110, 'SILVIO MARIO SIQUEIRA CAMPOS', 'ADS', 'BANCO DE DADOS', 2, 1, 1, '10:00', '11:40'),
  (111, 'SILVIO MARIO SIQUEIRA CAMPOS', 'ADS', 'ENG. REQUISITOS, TESTE E QUALIDADE DE SOFTWARE', 2, 1, 2, '09:10', '11:40'),
  (112, 'SILVIO MARIO SIQUEIRA CAMPOS', 'ADS', 'ARQ. SOFTWARE E COMP. EM NUVEM', 4, 1, 3, '08:20', '10:50'),
  (113, 'SILVIO MARIO SIQUEIRA CAMPOS', 'CC', 'ENG. SOFTWARE', 2, 1, 4, '08:20', '10:00'),
  (114, 'SHIRLEY LEONEL', 'PSI', 'ATV. PRÁTICAS', 4, 1, 2, '08:20', '10:00'),
  (115, 'SHIRLEY LEONEL', 'PSI', 'ATV. PRÁTICAS', 2, 1, 2, '10:00', '11:40'),
  (116, 'SUZANA FARIAS', 'PED', 'PEDAGOGIA E ÉTICA PROFISSIONAL', 2, 1, 1, '08:20', '10:50'),
  (117, 'THIAGO BRASIL', 'DIR', 'DIREITO PROC. PENAL II', 6, 1, 3, '08:20', '10:00'),
  (118, 'THIAGO BRASIL', 'DIR', 'RESPONSABILIDADE CIVIL', 4, 1, 3, '10:00', '11:40'),
  (119, 'TAYLANE LINS', 'FISIO', 'ATV. PRÁTICAS', 4, 2, 5, '08:20', '10:00'),  -- grupo 2: outra aula da mesma turma no mesmo horário
  (120, 'VICTOR HENRIQUE DOS SANTOSSIQUEIRA', 'ADS', 'CODING', 2, 1, 4, '08:20', '11:40'),
  (121, 'VICTOR HENRIQUE DOS SANTOSSIQUEIRA', 'CC', 'PROG. WEB. CODING', 2, 1, 5, '08:20', '10:50'),
  (122, 'VICTOR SOTERO', 'CC', 'COD. ALTA PERFORMANCE', 4, 1, 3, '09:10', '11:40'),
  (123, 'VICTOR SOTERO', 'ADS', 'DES. APL. INTERNET', 2, 1, 5, '08:20', '10:00'),
  (124, 'VICTOR SOTERO', 'ADS', 'FRONT-END FRAMEWORK', 2, 1, 5, '10:00', '11:40'),
  (125, 'WENDEO COSTA', 'FISIO', 'BIOQUÍMICA HUMANA', 2, 1, 2, '08:20', '10:00'),
  (126, 'WENDEO COSTA', 'FARM', 'PARASITOLOGIA CLÍNICA', 10, 1, 2, '10:00', '11:40'),
  (127, 'WENDEO COSTA', 'FARM', 'FARMACOLOGIA BÁSICA', 4, 1, 3, '09:10', '11:40'),
  (128, 'WENDEO COSTA', 'EST', 'CITOLOGIA, HISTOLOGIA E EMBRIOLOGIA', 2, 1, 5, '09:10', '11:40'),
  (129, 'WILLIAMS TAURINO', 'FARM', 'CITOLOGIA CLÍNICA', 10, 1, 2, '08:20', '10:00'),
  (130, 'WILLIAMS TAURINO', 'FARM', 'BIOQUÍMICA APLICADA', 4, 1, 2, '10:00', '11:40'),
  (131, 'WILLIAMS TAURINO', 'EST', 'FISIOLOGIA HUMANA E BIOFÍSICA', 2, 1, 4, '09:10', '11:40')
) AS v(n, prof, sigla, disc, periodo, grupo, dia, ini, fim)
JOIN professor p  ON p.nome = v.prof
JOIN curso c      ON c.sigla = v.sigla
JOIN disciplina d ON d.curso_id = c.id AND d.nome = v.disc
JOIN horario h    ON h.dia_semana = v.dia AND h.hora_inicio = v.ini::time AND h.hora_fim = v.fim::time AND h.turno = 'Manhã'
JOIN semestre s   ON s.ano = 2026 AND s.periodo = 2
LEFT JOIN turma t ON t.curso_id = c.id AND t.periodo = v.periodo AND t.turno = 'Manhã' AND t.grupo = v.grupo
ORDER BY v.n;

-- 8) Conferência: se algum nome não casou, o INSERT acima teria menos de 131 linhas.
DO $$
DECLARE n_aloc INT; n_prof INT;
BEGIN
  SELECT COUNT(*) INTO n_aloc FROM alocacao;
  SELECT COUNT(*) INTO n_prof FROM professor;
  IF n_aloc <> 131 THEN RAISE EXCEPTION 'ERRO: esperava 131 aulas e achei %', n_aloc; END IF;
  IF n_prof <> 65  THEN RAISE EXCEPTION 'ERRO: esperava 65 professores e achei %', n_prof; END IF;
  RAISE NOTICE 'OK: % aulas e % professores cadastrados', n_aloc, n_prof;
END $$;

COMMIT;

-- Conferência manual (tem que dar 131):
SELECT COUNT(*) AS total_aulas FROM alocacao;

-- Quando a coordenação responder a turma de DIREITO CONST. TRIBUTÁRIO (Priscila Kate, quinta 10:00-11:40), rode por exemplo:
-- UPDATE alocacao SET turma_id = (SELECT t.id FROM turma t JOIN curso c ON c.id=t.curso_id
--                                  WHERE c.sigla='DIR' AND t.periodo=6 AND t.grupo=1)   -- <- troque o período
-- WHERE turma_id IS NULL;
