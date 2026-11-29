# database/

Banco de dados PostgreSQL do projeto de alocação de salas.

> **Repositório PRIVADO.** Os seeds têm nomes reais de professores. Telefones não foram cadastrados (LGPD).

## Ordem de execução

Crie um banco vazio (ex.: `painel`) e rode, nesta ordem:

| # | Arquivo | O que faz |
|---|---------|-----------|
| 1 | `01_schema.sql` | Cria tabelas, chaves e restrições (apaga e recria: pode rodar de novo) |
| 2 | `02_seed_painel.sql` | Cursos, professores, disciplinas, turmas, semestre 2026.2, horários e as **131 aulas** |
| 3 | `03_seed_laboratorios.sql` | Cursos extras, **7 laboratórios** e `sala_curso` |
| 4 | `04_consultas.sql` | Consultas prontas (painel da TV, salas livres, ocupação, conflitos). Rodar uma por vez |
| 5 | `testes_restricoes.sql` | INSERTs que **devem falhar** + conferência dos dados. Termina em ROLLBACK (não altera o banco) |

Com `psql`:

```bash
createdb painel
psql -d painel -v ON_ERROR_STOP=1 -f 01_schema.sql
psql -d painel -v ON_ERROR_STOP=1 -f 02_seed_painel.sql
psql -d painel -v ON_ERROR_STOP=1 -f 03_seed_laboratorios.sql
psql -d painel -f testes_restricoes.sql
```

Resultado esperado: `131` aulas, `65` professores, `7` laboratórios e `TODOS OS 31 TESTES PASSARAM`.

## Decisões do modelo (e ajustes em relação ao brModelo original)

- `turma.grupo` (novo, padrão 1): só vira 2, 3... quando a mesma turma tem aulas em horário idêntico (ex.: estágio de Psicologia com vários supervisores). Sem isso, `uq_turma_horario` barraria o painel.
- `alocacao.turma_id` é opcional: 1 aula do painel (Direito Const. Tributário) está sem turma.
- `alocacao.sala_id` é opcional: aulas ainda sem sala.
- `sala.bloco` é opcional (a lista de laboratórios não informa bloco).
- `horario` tem `UNIQUE (dia_semana, hora_inicio, hora_fim, turno)`; sem isso, dois horários iguais furariam os UNIQUE de conflito.
- Os `UNIQUE` protegem horários idênticos. Triggers PostgreSQL também rejeitam sobreposições parciais no mesmo semestre e serializam alterações concorrentes por recurso, professor e turma; as consultas 4.1 a 4.3 continuam disponíveis para visualização.
- Os `UNIQUE` de alocação são adiáveis até o fim da transação para permitir trocas atômicas de horários sem abrir uma janela de inconsistência.
- Psicologia está como `area = 'Humanas'` até confirmarem com o professor.

Veja `dicionario_de_dados.md` para todas as tabelas e colunas. `01_schema.sql` continua sendo a definição canônica do schema; as migrations Django mantêm o estado ORM e instalam as mesmas proteções sem recriar os dados.
