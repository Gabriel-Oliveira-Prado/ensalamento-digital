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
- [x] Consultar as alocações da API na grade, criar alocações e filtrar por curso, bloco e semestre.
- [x] Montar a grade com `dia_semana` e semestre da alocação.
- [ ] Implementar associações sala–recurso, disciplina–recurso e sala–curso.
- [x] Mostrar o detalhe de conflitos HTTP 409 e o aviso de capacidade quando a API o retornar.
- [x] Suportar alocações com sala ou turma nulas na grade e nos formulários.
- [x] Trocar sala e horário pela rota específica, com motivo.
- [x] Exibir o histórico da API com autor e salas anterior e nova.
- [x] Consultar o endpoint público a partir do painel da TV.
- [x] Exigir sessão para acessar telas administrativas.
- [x] Restringir a navegação administrativa a administradores e coordenadores consultando `GET /api/usuarios/me/`.
- [ ] Validar o fluxo integrado no ambiente publicado: cadastro → alocação → conflito → troca → histórico → atualização do painel.

## Validação local da integração

A validação usou a API Django local, dados fictícios e o frontend no Edge.
Os serviços HTTP do mobile foram executados com a mesma API local.

| Fluxo | Resultado |
| --- | --- |
| Autenticação e renovação JWT | Login web redirecionou para a área autenticada. Com um access token expirado, o cliente web renovou o token e repetiu a consulta. Um refresh inválido encerrou a sessão. |
| Permissões | O acesso anônimo à área administrativa redireciona para o login. Professores são redirecionados para Avisos. A API recusou o cadastro de um professor com HTTP 403 e retornou somente as alocações dele. |
| Cadastros web | Os formulários de recursos e salas salvaram os registros na API e atualizaram as respectivas listagens. O cliente HTTP também cadastrou uma sala com recurso associado. |
| Alocações | O formulário web criou alocações. A API rejeitou conflitos e o navegador exibiu no histórico a troca aprovada pela coordenação. |
| Painel público | O painel consultou a API sem autenticação e recebeu a sala atualizada após a aprovação. |
| Mobile | Os serviços do app autenticaram um professor, renovaram um JWT expirado, consultaram as aulas e salas, enviaram a solicitação e acompanharam a aprovação. O aviso foi consultado e marcado como lido. |

A suíte do Django passou os 173 testes em PostgreSQL local. O fluxo integrado
também passou contra essa base. Ainda falta executar o app em aparelho ou
emulador Expo e repetir o fluxo no ambiente publicado após o deploy.

## Campos e rotas dos cadastros

### Login da área de gestão

`POST /api/auth/gestao/token/` recebe `{email, password}` e retorna
`{access, refresh}` para `ADMINISTRADOR` e `COORDENADOR`. Um `PROFESSOR` com
credenciais válidas recebe HTTP 401 com `erro=perfil_nao_autorizado`, sem tokens.
Credenciais inválidas retornam 401 e campos obrigatórios ausentes retornam 400.
O login geral e a renovação existentes permanecem disponíveis. A adoção dessa
rota pelo frontend é uma troca explícita no cliente; ela não altera a chamada
de login dos clientes já existentes.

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
