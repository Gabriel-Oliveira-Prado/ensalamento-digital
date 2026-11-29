# Dicionário de dados

Banco PostgreSQL do projeto de alocação de salas. Gerado a partir do banco real criado por `01_schema.sql`.

Legenda: **PK** chave primária · **FK→tabela** chave estrangeira · **UQ** único · **Nulo?** `SIM` = pode ficar vazio.

Restrições de regra: `uq_sala_horario`, `uq_turma_horario` e `uq_prof_horario` (adiáveis até o fim da transação), triggers `ensalamento_allocation_no_overlap` e `ensalamento_schedule_no_overlap` (sobreposição parcial e concorrência), `ck_capacidade`, `ck_horario`, `uq_horario`, `ck_dia_semana`, `uq_turma`, `uq_semestre`, `ck_sala_tipo`, `ck_turma_turno` e `ck_troca_destino`.

## alocacao

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador da aula/alocação. |
| `professor_id` | INTEGER | NÃO | FK→professor | Professor que ministra a aula. |
| `turma_id` | INTEGER | SIM | FK→turma | Turma que assiste. Opcional: 1 aula do painel (Direito Const. Tributário) veio sem turma. |
| `disciplina_id` | INTEGER | NÃO | FK→disciplina | Disciplina ministrada. |
| `horario_id` | INTEGER | NÃO | FK→horario | Dia da semana e faixa de horário da aula. |
| `semestre_id` | INTEGER | NÃO | FK→semestre | Semestre letivo em que a aula vale (usado nas restrições de conflito). |
| `sala_id` | INTEGER | SIM | FK→sala | Sala onde a aula acontece. Nulo = ainda sem sala (o sistema é quem encontra). |
| `coordenador_id` | INTEGER | SIM | FK→usuario | Usuário (coordenador) responsável pela alocação. Opcional. |

## curso

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do curso. |
| `nome` | VARCHAR(120) | NÃO | UQ | Nome do curso (único). |
| `sigla` | VARCHAR(15) | SIM | UQ | Sigla do curso (única), ex.: FISIO. |
| `area` | VARCHAR(40) | NÃO |  | Área do curso (Saúde, Tecnologia, Humanas). Permite dizer "todos os cursos de saúde" nos laboratórios. |

## disciplina

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador da disciplina. |
| `curso_id` | INTEGER | NÃO | FK→curso | Curso dono da disciplina ("ATV. PRÁTICAS" de Direito e de Psicologia são disciplinas diferentes). |
| `nome` | VARCHAR(150) | NÃO |  | Nome da disciplina. |
| `codigo` | VARCHAR(20) | SIM | UQ | Código da disciplina (único, opcional). |
| `carga_horaria` | INTEGER | SIM |  | Carga horária em horas (opcional). |

## disciplina_recurso

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `disciplina_id` | INTEGER | NÃO | PK, FK→disciplina | Disciplina que precisa do recurso. |
| `recurso_id` | INTEGER | NÃO | PK, FK→recurso | Recurso necessário (projetor, computador...). |

## historico

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do registro de histórico. |
| `data_alteracao` | TIMESTAMPTZ | NÃO |  | Quando a troca/alteração foi feita. Padrão: `now()`. |
| `motivo` | TEXT | SIM |  | Motivo da alteração (opcional). |
| `alocacao_id` | INTEGER | NÃO | FK→alocacao | Aula que sofreu a alteração. |
| `solicitacao_troca_id` | INTEGER | SIM | FK→solicitacao_troca | Pedido de troca que originou a alteração (opcional: a coordenação pode trocar sem pedido). |
| `usuario_id` | INTEGER | NÃO | FK→usuario | Usuário que fez a troca. |
| `sala_anterior_id` | INTEGER | SIM | FK→sala | Sala antes da troca (nulo se não tinha sala). |
| `sala_nova_id` | INTEGER | SIM | FK→sala | Sala depois da troca. |

## horario

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do horário. |
| `dia_semana` | SMALLINT | NÃO |  | 1 = segunda ... 6 = sábado. |
| `hora_inicio` | TIME | NÃO |  | Hora de início (os painéis começam em 07:30, 08:20, 09:10, 10:00, 10:50, 11:40). |
| `hora_fim` | TIME | NÃO |  | Hora de término (maior que o início). |
| `turno` | VARCHAR(5) | NÃO |  | Manhã, Tarde ou Noite. |

## professor

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do professor. |
| `nome` | VARCHAR(150) | NÃO |  | Nome do professor (sem telefone, por causa da LGPD). |
| `email` | VARCHAR(254) | SIM | UQ | E-mail (único, opcional). |
| `usuario_id` | INTEGER | SIM | UQ, FK→usuario | Usuário de login do professor (opcional: nem todo professor tem login). |

## recurso

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do recurso. |
| `nome` | VARCHAR(100) | NÃO | UQ | Nome do recurso (único). |

## sala

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador da sala. |
| `nome` | VARCHAR(80) | NÃO | UQ | Nome da sala (único). |
| `tipo` | VARCHAR(15) | NÃO |  | "Laboratório" ou "Sala de aula". |
| `bloco` | VARCHAR(10) | SIM |  | Bloco do prédio (opcional). |
| `andar` | VARCHAR(20) | NÃO |  | Andar (Térreo, 1º andar...). |
| `capacidade` | INTEGER | NÃO |  | Número de lugares (maior que 0). |
| `ativa` | BOOLEAN | NÃO |  | Se a sala está disponível para uso. Padrão: `true`. |

## sala_curso

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `sala_id` | INTEGER | NÃO | PK, FK→sala | Sala/laboratório. |
| `curso_id` | INTEGER | NÃO | PK, FK→curso | Curso autorizado a usar a sala. |

## sala_recurso

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `sala_id` | INTEGER | NÃO | PK, FK→sala | Sala que possui o recurso. |
| `recurso_id` | INTEGER | NÃO | PK, FK→recurso | Recurso existente na sala. |

## semestre

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do semestre. |
| `ano` | SMALLINT | NÃO |  | Ano letivo. |
| `periodo` | SMALLINT | NÃO |  | 1 ou 2. |
| `data_inicio` | DATE | SIM |  | Início do semestre (opcional). |
| `data_fim` | DATE | SIM |  | Fim do semestre (opcional). |

## solicitacao_troca

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do pedido de troca. |
| `data_solicitacao` | DATE | NÃO |  | Data do pedido (padrão: hoje). Padrão: `CURRENT_DATE`. |
| `tipo_troca` | VARCHAR(30) | NÃO |  | Tipo do pedido (ex.: troca de sala). |
| `motivo` | TEXT | NÃO |  | Justificativa do professor. |
| `status` | VARCHAR(20) | NÃO |  | Situação do pedido (padrão: Pendente). Padrão: `'Pendente'::character varying`. |
| `professor_id` | INTEGER | NÃO | FK→professor | Professor que pediu. |
| `sala_desejada_id` | INTEGER | NÃO | FK→sala | Sala que o professor quer. |
| `alocacao_origem_id` | INTEGER | NÃO | FK→alocacao | Aula que ele quer trocar. |
| `alocacao_destino_id` | INTEGER | SIM | FK→alocacao | Aula com que quer trocar (opcional; diferente da origem). |

## turma

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador da turma. |
| `curso_id` | INTEGER | NÃO | FK→curso | Curso da turma. |
| `periodo` | SMALLINT | NÃO |  | Período do curso (2, 4, 6, 8, 10...). No painel é a coluna "Turma". |
| `turno` | VARCHAR(5) | NÃO |  | Manhã, Tarde ou Noite. |
| `qtd_aluno` | INTEGER | SIM |  | Quantidade de alunos (opcional). |
| `grupo` | SMALLINT | NÃO |  | NOVO. Subgrupo da turma (padrão 1). Só vira 2, 3... quando a mesma turma tem aulas em horário idêntico (ex.: estágio com vários supervisores). Padrão: `1`. |

## usuario

| Coluna | Tipo | Nulo? | Chave | Descrição |
|---|---|---|---|---|
| `id` | INTEGER | NÃO | PK | Identificador do usuário. |
| `nome` | VARCHAR(150) | NÃO |  | Nome completo. |
| `email` | VARCHAR(254) | NÃO | UQ | E-mail de login (único). |
| `senha` | VARCHAR(255) | NÃO |  | Senha SEMPRE em hash, nunca texto puro (o Django já faz isso com a tabela própria de usuários). |
| `matricula` | VARCHAR(20) | SIM | UQ | Matrícula (única, opcional). |
| `tipo_conta` | VARCHAR(20) | NÃO |  | Perfil da conta (ex.: coordenador, professor). |
