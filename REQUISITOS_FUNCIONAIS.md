# Requisitos Funcionais — Ensalamento Digital

Este documento detalha os requisitos funcionais identificados no snapshot do repositório. O status diferencia implementação no backend de integração nas interfaces.

| ID | Requisito | Status resumido |
|---|---|---|
| RF001 | Autenticar usuário por e-mail e senha | Backend implementado |
| RF002 | Renovar token de acesso | Backend implementado |
| RF003 | Cadastrar usuários | Backend implementado |
| RF004 | Consultar/listar/atualizar/excluir usuários | Backend implementado |
| RF005 | Gerenciar cursos | Backend implementado |
| RF006 | Gerenciar salas | Backend implementado |
| RF007 | Gerenciar recursos | Backend implementado |
| RF008 | Relacionar salas e cursos | Backend implementado |
| RF009 | Gerenciar disciplinas e recursos necessários | Backend implementado |
| RF010 | Gerenciar semestres | Backend implementado |
| RF011 | Gerenciar turmas | Backend implementado |
| RF012 | Gerenciar horários | Backend implementado |
| RF013 | Gerenciar professores e coordenadores | Backend implementado |
| RF014 | Criar e consultar alocações | Backend implementado |
| RF015 | Impedir conflitos de ensalamento | Backend implementado; validar em PostgreSQL |
| RF016 | Alterar sala e/ou horário | Backend implementado |
| RF017 | Criar solicitação de troca | Backend implementado; mobile parcial |
| RF018 | Aprovar/recusar solicitação | Backend implementado; web placeholder |
| RF019 | Consultar histórico | API implementada; web estática |
| RF020 | Consultar painel público de aulas | Backend e web integrados |
| RF021 | Consultar salas livres | API implementada |
| RF022 | Consultar aulas do professor por dia/semana | API implementada |
| RF023 | Registrar dispositivo para push | Backend implementado |
| RF024 | Listar notificações e marcar como lidas | Backend implementado |
| RF025 | Consultar programação no mobile | Parcial |
| RF026 | Consultar salas livres no mobile | Parcial |
| RF027 | Consultar avisos no mobile | Parcial/mock |
| RF028 | Solicitar troca pelo mobile | Parcial |
| RF029 | Solicitar recuperação de senha | Parcial; depende do Supabase |
| RF030 | Redefinir senha no mobile | Não implementado funcionalmente |

## Especificações por requisito

### RF001 — Autenticar usuário
- **Ator:** usuário cadastrado.
- **Descrição:** autenticar por e-mail e senha e retornar tokens JWT.
- **Pré-condição:** conta válida.
- **Fluxo principal:** POST `/api/auth/token/` com e-mail/senha; API retorna access e refresh.
- **Alternativo:** credenciais inválidas retornam erro 401.
- **Evidências:** `backend/config/urls.py`; `backend/contas/auth_jwt_views.py`; `backend/contas/auth_jwt_serializers.py`.
- **Status:** backend implementado. Mobile usa Supabase Auth.

### RF002 — Renovar token
- **Ator:** cliente autenticado.
- **Fluxo:** enviar refresh a `/api/auth/token/refresh/`; receber novo access.
- **Evidências:** `backend/config/urls.py`; `backend/contas/auth_jwt_views.py`; `frontend/src/services/api.ts`.
- **Status:** implementado.

### RF003/RF004 — Gestão de usuários
- **Ator:** administrador/coordenador.
- **Descrição:** cadastrar e manter usuários, respeitando papel e impedindo autoexclusão.
- **Evidências:** `backend/contas/views.py`; `permissions.py`; `serializers.py`; `urls.py`.
- **Status:** implementado no backend.

### RF005–RF013 — Cadastros acadêmicos e de infraestrutura
Incluem cursos, salas, recursos, relações sala-curso, disciplinas, recursos necessários, semestres, turmas, horários, professores e coordenadores. As operações são expostas pelas rotas em `backend/ensalamento/urls.py`, com validações em `serializers.py` e restrições nos modelos em `backend/ensalamento/models/`.
- **Ator:** administrador/coordenador.
- **Pré-condição:** usuário autenticado com permissão.
- **Fluxo:** listar/criar/consultar/atualizar/excluir conforme endpoint; API valida campos e relacionamentos.
- **Status:** implementados no backend.

### RF014 — Criar e consultar alocações
- **Ator:** administrador/coordenador; professor consulta as próprias aulas.
- **Descrição:** vincular professor, disciplina, horário e semestre; sala e turma podem ser nulas.
- **Evidências:** `AlocacaoListCreateView`, `AlocacaoDetailView`, `AlocacaoSerializer`, `models/alocacao.py`.
- **Status:** implementado.

### RF015 — Impedir conflitos
- **Descrição:** validar sobreposição de sala, professor e turma no mesmo semestre/dia; conferir recursos necessários pela disciplina e existentes na sala.
- **Evidências:** `backend/ensalamento/views.py`; `backend/ensalamento/sprint4_views.py`; migrations `0006_proteger_sobreposicoes_postgresql.py`, `0007_prevent_overlapping_allocations.py`, `0008_defer_allocation_uniqueness.py`; `database/01_schema.sql`.
- **Status:** implementado no código; precisa de validação integrada/concorrente em PostgreSQL.

### RF016 — Troca administrativa
- **Descrição:** alterar sala e/ou horário de alocação, exigir motivo, validar conflitos e registrar histórico/notificação.
- **Evidência:** `AlocacaoTrocaView` em `backend/ensalamento/views.py`.
- **Status:** backend implementado.

### RF017/RF018 — Solicitação e decisão de troca
- **Descrição:** professor solicita troca de uma aula própria; coordenador/administrador decide aprovar ou recusar.
- **Regras:** motivo obrigatório; origem pertence ao professor; destino diferente da origem; horário/ambos exige destino; apenas uma pendente por origem.
- **Evidências:** `backend/ensalamento/sprint4_views.py`; `models/solicitacao_troca.py`.
- **Status:** backend implementado. A tela web de solicitação é placeholder e o mobile usa integração Supabase provisória.

### RF019 — Histórico
- **Descrição:** consultar histórico por data decrescente, com filtro por alocação.
- **Evidências:** `HistoricoListView`; `models/historico.py`; `HistoricoSerializer`.
- **Status:** API implementada; tela web possui dados estáticos.

### RF020 — Painel público
- **Descrição:** mostrar aulas do dia e situação temporal; aceita parâmetro `data`.
- **Evidências:** `PainelView`; `frontend/src/pages/tv/painel.page.tsx`.
- **Status:** backend e tela web integrados.

### RF021/RF022 — Consultas API
- **Descrição:** consultar salas livres por data/intervalo com filtros; consultar aulas do dia/semana para professor ou coordenador.
- **Evidências:** `SalasLivresView`; `MinhasAulasDiaView`; `MinhasAulasSemanaView`.
- **Status:** backend implementado.

### RF023/RF024 — Notificações
- **Descrição:** registrar token de dispositivo, listar notificações do usuário e marcar como lida.
- **Evidências:** `DispositivoView`; `NotificacaoListView`; `NotificacaoLidaView`; `models/notificacao.py`.
- **Status:** backend implementado; integração ponta a ponta com mobile não comprovada.

### RF025–RF030 — Mobile
- **RF025:** programação do professor com cache local: `ProfessorHome.tsx`, `aulasService.ts`. Parcial; consulta Supabase.
- **RF026:** salas livres por dia/hora e filtros de recurso: `ProfessorSalasLivres.tsx`, `salasService.ts`. Parcial; consulta Supabase.
- **RF027:** avisos recentes/anteriores: `ProfessorAvisos.tsx`, `avisosService.ts`. Parcial; mock e ação de leitura vazia.
- **RF028:** solicitação de troca: `ProfessorRequests.tsx`, `requestService.ts`. Parcial; há TODO e gravação Supabase não alinhada de forma comprovada ao contrato Django.
- **RF029:** recuperação de senha por e-mail: `forgot-password.tsx`. Parcial; usa Supabase.
- **RF030:** redefinição: `reset-password.tsx`. Não implementado funcionalmente; fluxo é explicitamente demonstrativo e não chama atualização de senha.
