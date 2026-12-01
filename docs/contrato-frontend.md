# Integração do frontend após a atualização do banco

Contrato de integração das telas com a API. Mudanças de formato só ficam
disponíveis no ambiente compartilhado após o merge e a publicação. Confira o
Swagger do ambiente utilizado; os exemplos em desenvolvimento podem estar
mais recentes que a versão publicada.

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
- [x] Exigir sessão para acessar telas administrativas.
- [ ] Restringir a navegação administrativa por perfil. O backend já aplica as permissões. O login JWT retorna tokens e o frontend ainda precisa obter o perfil para decidir quais telas liberar.
- [ ] Validar o fluxo integrado no ambiente publicado: cadastro → alocação → conflito → troca → histórico → atualização do painel.

## Validação local da integração

A validação usou a API Django local, dados fictícios em SQLite e o frontend
executado no Edge. A execução manteve os ambientes publicados fora do teste.

| Fluxo | Resultado |
| --- | --- |
| Autenticação e renovação JWT | Login web redirecionou para a área autenticada. Com um access token expirado, o cliente web renovou o token e repetiu a consulta. Um refresh inválido encerrou a sessão. |
| Permissões | O acesso anônimo à área administrativa redirecionou para o login. Um professor autenticado conseguiu abrir a área administrativa, mas a API recusou o cadastro com HTTP 403 e retornou somente suas próprias alocações. |
| Cadastros web | Os formulários de recursos e salas salvaram os registros na API e atualizaram as respectivas listagens. O cliente HTTP também cadastrou uma sala com recurso associado. |
| Alocações | Usando o cliente HTTP do frontend, passaram a criação, a rejeição de conflito com HTTP 409, a troca de sala e a consulta ao histórico. A grade administrativa e a tela de histórico ainda usam dados locais. |
| Painel público | A página web realizou a consulta ao painel da API sem autenticação. |
| Mobile | Login, consultas de aulas e solicitações de troca usam Supabase. A integração desses fluxos com JWT, permissões e endpoints da API Django segue pendente. |

A suíte da API teve 165 testes aprovados e cinco testes exclusivos de PostgreSQL
foram pulados. O frontend passou no lint e no build. O mobile passou no TypeScript,
mas a execução do lint com uma configuração Expo temporária reportou oito erros
e 19 avisos. O item de validação completa permanece aberto até que as telas web
restantes e o mobile usem a API Django e o fluxo seja validado no ambiente publicado.

## Campos e rotas dos cadastros

O Swagger está disponível em /api/docs/, o schema em /api/schema/ e o ReDoc em /api/redoc/. Após publicar esta branch e aplicar as migrations, o responsável pelo ambiente pode executar `python manage.py criar_usuarios_teste` para criar as contas de professor/coordenação. Credenciais de desenvolvimento e opções de vínculo com aulas estão no [README do backend](../backend/README.md#usuários-de-teste-para-integração). No Swagger, o botão Authorize recebe somente o access token.

Prefixo de domínio: /api/ensalamento/. Cadastros têm listagem/criação na rota da coleção e consulta/PUT/PATCH/DELETE na rota {id}/. Relações possuem listagem/criação e consulta/exclusão por ID.

| Cadastro | Rota | Campos do contrato |
| --- | --- | --- |
| Curso | cursos/ | nome obrigatório e único, sigla opcional e única, area obrigatória |
| Sala | salas/ | nome obrigatório e único, capacidade > 0, tipo (“Sala de aula” ou “Laboratório”), andar obrigatório, bloco opcional, ativa booleano |
| Disciplina | disciplinas/ | nome, curso (ID na entrada, objeto na resposta) obrigatórios; codigo único e carga_horaria > 0 opcionais |
| Turma | turmas/ | curso (ID na entrada, objeto na resposta), periodo acadêmico 1–12, turno, grupo >= 1 (padrão 1), qtd_aluno opcional. O conjunto curso/periodo/turno/grupo é único |
| Semestre letivo | semestres/ | ano, periodo 1 ou 2; data_inicio e data_fim opcionais; ano/periodo únicos |
| Horário | horarios/ | dia_semana 1–6, hora_inicio, hora_fim e turno; fim maior que início |
| Professor | professores/ | nome, email opcional e único, usuario (ID) opcional; quando vinculado, usuário deve ter tipo PROFESSOR |
| Coordenador | coordenadores/ | nome e usuario (ID) de tipo COORDENADOR |
| Recurso | recursos/ | nome único |
| Sala–recurso | possui/ | sala (ID), recurso (ID) |
| Disciplina–recurso | necessita-de/ | disciplina (ID), recurso (ID) |
| Sala–curso | sala-cursos/ | sala (ID), curso (ID) |

Turno aceita exatamente “Manhã”, “Tarde” ou “Noite”. Horário é recorrente: 1 = segunda, 2 = terça, até 6 = sábado. Período acadêmico da turma e período 1/2 do semestre são conceitos diferentes.

### Relações expandidas para as telas

Os endpoints abaixo recebem IDs nos corpos de POST/PUT/PATCH e retornam objetos
nos relacionamentos indicados. Listagem, detalhe e respostas de escrita usam o
mesmo formato. Relações opcionais sem vínculo continuam sendo `null`; coleções
sem vínculos continuam sendo `[]`. Não envie o objeto recebido de volta no lugar
de um ID: em uma edição, envie por exemplo `curso: turma.curso.id`.

| Endpoint | Relacionamentos expandidos na resposta | Tela atendida |
| --- | --- | --- |
| `/salas/` e `/salas/{id}/` | `cursos: [{id, nome, sigla, area}]`, `recursos: [{id, nome}]` | Cadastro de salas |
| `/salas-livres/` | Objetos de sala com `cursos` e `recursos`, mantendo o envelope de horários e total | Seleção de sala para alocação/troca |
| `/disciplinas/` e `/disciplinas/{id}/` | `curso`, `recursos` | Cadastro de disciplinas e alocação |
| `/turmas/` e `/turmas/{id}/` | `curso` | Cadastro de turmas e alocação |
| `/alocacoes/` e `/alocacoes/{id}/` | `horario`, `professor`, `sala`, `turma`, `disciplina`, `semestre`, `coordenador` | Grade e formulário de alocação |
| `/alocacoes/{id}/trocar/` | `alocacao` e relações do `historico` | Troca administrativa |
| `/solicitacoes-troca/` e `/solicitacoes-troca/{id}/decisao/` | `alocacao_origem`, `alocacao_destino`, `professor`, `sala_desejada` | Solicitação e aprovação de troca |
| `/historico/` | `alocacao`, `usuario`, `realizado_por`, `sala_anterior`, `sala_nova` | Histórico de alterações |

Professor e autor/coordenador são resumos `{id, nome, email}`. Nenhuma dessas
respostas inclui senhas, hashes, tokens ou os relacionamentos inversos. A sala
de uma alocação inclui os recursos e cursos; a turma e a disciplina incluem o
curso. O horário continua semanal (`dia_semana`, `hora_inicio`, `hora_fim`,
`turno`), e o semestre continua com `ano`, `periodo` e as datas do model.

O histórico mantém os campos textuais `sala` e `disciplina`, os snapshots
`dados_anteriores`/`dados_novos` e o ID de `solicitacao_troca`. Professores só
visualizam históricos das próprias aulas; a coordenação mantém a visão geral.

O painel público da TV e as consultas de aulas do professor mantêm seu contrato
anterior. Cursos, recursos, autenticação, notificações e tabelas auxiliares não
receberam expansões desnecessárias. As permissões e validações de escrita
continuam sendo aplicadas pelo backend.

O Swagger separa schemas de entrada (sufixo `Request`, com IDs) e saída (com
objetos). Essa separação também remove campos somente de escrita dos schemas
de resposta; não altera o comportamento dos outros endpoints.

No frontend atual, a tabela de salas já lê `recurso.nome` diretamente, e a aba de
recursos conta as salas usando `recurso.id` dos objetos retornados. O painel
da TV continua compatível. Grade, solicitações e histórico ainda contêm dados
fixos ou estrutura inicial: a expansão prepara o contrato, mas não implementa
a integração dessas telas. As abas de disciplinas/turmas ainda precisam das
rotas e formulários do frontend.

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

GET /api/ensalamento/historico/?alocacao=1 retorna registros com id, data_alteracao, motivo, alocacao, solicitacao_troca, usuario, sala_anterior e sala_nova, além dos campos de apresentação sala e disciplina. Estes últimos refletem a alocação atual; os objetos sala_anterior/sala_nova identificam as salas da troca registrada e podem ser nulos.

## Painel e consultas do professor

- GET /api/ensalamento/painel/?data=2026-11-30 é público. Retorna data, atualizado_em e aulas. Cada aula tem id, hora_inicio, hora_fim, sala, disciplina, professor, turma e situacao (agendada, encerrada, em_andamento ou proxima).
- GET /api/ensalamento/professores/minhas-aulas/dia/ e /semana/ exigem login. Retornam aulas do próprio professor, com dia_semana, semestre e horários. Não existe a rota /api/me/aulas/ nesta versão.
- As consultas combinam a recorrência semanal com as datas do semestre; quando ambas as datas estão ausentes, usam ano/período civil. A tela deve mostrar que uma alocação pertence a um semestre letivo específico.

## Dependências que continuam com o backend e Infra

Os endpoints de solicitação/aprovação de troca, salas livres e dispositivos já
existem na API; sua integração nas telas e a configuração das credenciais de
push precisam ser verificadas no ambiente utilizado. Uma consulta dedicada de
perfil ainda precisa de contrato próprio. A confirmação explícita de capacidade
insuficiente também precisa ser definida; o aviso atual não implementa esse
aceite. Filtros adicionais do painel dependem de contrato específico. Credenciais,
rede, CORS e migrations devem ser conferidos no ambiente de publicação.
