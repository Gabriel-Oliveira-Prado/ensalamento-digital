# Integração do frontend após a atualização do banco

Contrato preparado na branch codex/alinhar-migrations-schema em 29/11/2026. Estes endpoints novos só estarão disponíveis no ambiente compartilhado após o merge e a publicação conjunta do backend e das migrations. Não foram feitas alterações no frontend nesta branch.

## Checklist para a equipe do frontend

- [x] Configurar VITE_API_URL com a URL da API, terminando em /api, sem credenciais do PostgreSQL no navegador. Confirmar com Infra a origem liberada no CORS.
- [x] Corrigir a renovação de token em src/services/api.ts: POST /auth/token/refresh/ com {"refresh":"..."}. A rota /auth/token/ recebe email/password e serve para login.
- [ ] Atualizar os cadastros e tipos TypeScript conforme a tabela abaixo. Usar o Swagger publicado e atualizado, não o formato antigo do mock.
- [ ] Incluir cadastro de cursos e semestres, além de professores e coordenadores. Matrícula agora é atributo do usuário, não do professor.
- [ ] Incorporar bloco no formulário de Sala. Não criar CRUD independente de Bloco.
- [ ] Substituir os dados fixos de home.calendar.tsx por alocações da API e implementar Nova Alocação. Os filtros atuais de curso/bloco/semestre ainda são estáticos.
- [ ] Montar a grade com dia_semana e semestre da alocação. Não enviar a antiga data dia nem semestre no cadastro de Turma.
- [ ] Implementar associações sala–recurso, disciplina–recurso e sala–curso.
- [ ] Tratar HTTP 409 mostrando erro/detalhe retornados pela API. Mostrar também aviso_capacidade quando houver.
- [ ] Suportar sala e turma nulas, sem quebrar cards, formulários ou filtros. Exibir “Sem sala” / “Sem turma”. Quantidade de alunos também pode não estar informada.
- [ ] Trocar sala/horário pela rota específica, sempre com motivo. Não usar PATCH de Alocação para essa troca. Um Horário em uso não pode ser editado pela API: criar outro e selecionar na troca.
- [ ] Integrar a tela de Histórico, removendo linhas fixas; usar autor e salas anterior/nova. O histórico ainda não tem snapshots dos horários anterior/novo.
- [ ] Implementar o painel da TV consumindo o endpoint público, com atualização periódica, estados carregando/vazio/erro e último resultado em caso de falha.
- [x] Proteger telas administrativas por autenticação e perfil. O backend continua sendo responsável pela autorização. O login JWT atual retorna tokens, sem um objeto de perfil; alinhar a obtenção do perfil com a equipe de backend.
- [ ] Validar o fluxo integrado no ambiente publicado: cadastro → alocação → conflito → troca → histórico → atualização do painel.

## Campos e rotas dos cadastros

O Swagger está disponível em /api/docs/, o schema em /api/schema/ e o ReDoc em /api/redoc/. Após publicar esta branch e aplicar as migrations, o responsável pelo ambiente pode executar `python manage.py criar_usuarios_teste` para criar as contas de professor/coordenação. Credenciais de desenvolvimento e opções de vínculo com aulas estão no [README do backend](../backend/README.md#usuários-de-teste-para-integração). No Swagger, o botão Authorize recebe somente o access token.

Prefixo de domínio: /api/ensalamento/. Cadastros têm listagem/criação na rota da coleção e consulta/PUT/PATCH/DELETE na rota {id}/. Relações possuem listagem/criação e consulta/exclusão por ID.

| Cadastro | Rota | Campos do contrato |
| --- | --- | --- |
| Curso | cursos/ | nome obrigatório e único, sigla opcional e única, area obrigatória |
| Sala | salas/ | nome obrigatório e único, capacidade > 0, tipo (“Sala de aula” ou “Laboratório”), andar obrigatório, bloco opcional, ativa booleano |
| Disciplina | disciplinas/ | nome, curso (ID) obrigatórios; codigo único e carga_horaria > 0 opcionais |
| Turma | turmas/ | curso (ID), periodo acadêmico 1–12, turno, grupo >= 1 (padrão 1), qtd_aluno opcional. O conjunto curso/periodo/turno/grupo é único |
| Semestre letivo | semestres/ | ano, periodo 1 ou 2; data_inicio e data_fim opcionais; ano/periodo únicos |
| Horário | horarios/ | dia_semana 1–6, hora_inicio, hora_fim e turno; fim maior que início |
| Professor | professores/ | nome, email opcional e único, usuario (ID) opcional; quando vinculado, usuário deve ter tipo PROFESSOR |
| Coordenador | coordenadores/ | nome e usuario (ID) de tipo COORDENADOR |
| Recurso | recursos/ | nome único |
| Sala–recurso | possui/ | sala (ID), recurso (ID) |
| Disciplina–recurso | necessita-de/ | disciplina (ID), recurso (ID) |
| Sala–curso | sala-cursos/ | sala (ID), curso (ID) |

Turno aceita exatamente “Manhã”, “Tarde” ou “Noite”. Horário é recorrente: 1 = segunda, 2 = terça, até 6 = sábado. Período acadêmico da turma e período 1/2 do semestre são conceitos diferentes.

### Exemplo de relações expandidas no cadastro de salas

Somente `GET` e `POST /api/ensalamento/salas/` retornam `recursos` como objetos
`{id, nome}` e `cursos` como objetos `{id, nome, sigla, area}`. O POST continua
recebendo listas de IDs nesses campos. Listas sem vínculos retornam `[]`.
As rotas de detalhe/edição de sala e as alocações mantêm o contrato anterior.
A tabela de salas do frontend lê diretamente `recurso.nome` da resposta.

Usuários continuam em /api/usuarios/ nas rotas já existentes. Campos públicos: id, email, nome, matricula, first_name, last_name e tipo; password é somente escrita. Não enviar senha nem tipo_conta: esses são nomes de colunas internas do banco, não do JSON.

## Alocações

POST /api/ensalamento/alocacoes/:

```json
{
  "professor": 1,
  "disciplina": 1,
  "horario": 1,
  "semestre": 1,
  "sala": null,
  "turma": null,
  "coordenador": 3
}
```

coordenador é o ID do usuário do coordenador, não o ID do registro Coordenador. Sala, turma e coordenador podem ser nulos; os outros vínculos são obrigatórios. A resposta inclui id e aviso_capacidade. O professor autenticado só consegue listar/detalhar suas próprias alocações.

POST /api/ensalamento/alocacoes/{id}/trocar/:

```json
{"sala": 2, "horario": 4, "motivo": "Manutenção da sala"}
```

Informar pelo menos sala ou horario e uma mudança efetiva. sala:null remove a sala atual. Resposta: objetos alocacao e historico.

GET /api/ensalamento/historico/?alocacao=1 retorna registros com id, data_alteracao, motivo, alocacao, solicitacao_troca, usuario, sala_anterior e sala_nova, além dos campos de apresentação sala e disciplina. Estes últimos refletem a alocação atual; os IDs sala_anterior/sala_nova preservam a troca registrada.

## Painel e consultas do professor

- GET /api/ensalamento/painel/?data=2026-11-30 é público. Retorna data, atualizado_em e aulas. Cada aula tem id, hora_inicio, hora_fim, sala, disciplina, professor, turma e situacao (agendada, encerrada, em_andamento ou proxima).
- GET /api/ensalamento/professores/minhas-aulas/dia/ e /semana/ exigem login. Retornam aulas do próprio professor, com dia_semana, semestre e horários. Não existe a rota /api/me/aulas/ nesta versão.
- As consultas combinam a recorrência semanal com as datas do semestre; quando ambas as datas estão ausentes, usam ano/período civil. A tela deve mostrar que uma alocação pertence a um semestre letivo específico.

## Dependências que continuam com o backend e Infra

Ainda faltam endpoints do fluxo de solicitação/aprovação de troca, salas livres, dispositivos/push e uma consulta dedicada de perfil. O modelo Solicitação de Troca e seu Admin existem, mas não equivalem a uma API de solicitações pronta. A confirmação explícita de capacidade insuficiente também precisa ser definida no backend; o aviso atual não implementa esse aceite. Filtros de turno/bloco/curso no painel e de listagem precisam de contrato adicional. URL pública, CORS e aplicação das migrations na Azure dependem da equipe responsável pelo ambiente.
