# Backend do Ensalamento Digital

API REST em Django responsável pelos cadastros, autenticação e regras de ensalamento do projeto.

## Requisitos

- Python 3.13
- PostgreSQL
- Git

## Instalação

No PowerShell, entre na pasta `backend` e crie o ambiente virtual:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

## Banco PostgreSQL

Crie o usuário e o banco usando o `psql` ou outra ferramenta de administração:

```sql
CREATE USER ensalamento WITH PASSWORD 'ensalamento';
CREATE DATABASE ensalamento OWNER ensalamento;
```

O PostgreSQL é o banco padrão. Configure as variáveis no PowerShell antes de iniciar o Django:

```powershell
$env:DJANGO_SECRET_KEY="uma-chave-local-segura"
$env:DATABASE_ENGINE="postgresql"
$env:POSTGRES_DB="ensalamento"
$env:POSTGRES_USER="ensalamento"
$env:POSTGRES_PASSWORD="ensalamento"
$env:POSTGRES_HOST="127.0.0.1"
$env:POSTGRES_PORT="5432"
```

O arquivo `.env.example` lista as variáveis do banco e da chave do Django. O projeto carrega o arquivo `.env` da pasta backend; variáveis já definidas no ambiente têm precedência.

| Variável | Padrão | Uso |
| --- | --- | --- |
| `DATABASE_ENGINE` | `postgresql` | Use `postgresql` no projeto e `sqlite` somente em testes rápidos |
| `POSTGRES_DB` | `ensalamento` | Nome do banco |
| `POSTGRES_USER` | `ensalamento` | Usuário do banco |
| `POSTGRES_PASSWORD` | `ensalamento` | Senha do banco |
| `POSTGRES_HOST` | `127.0.0.1` | Servidor do PostgreSQL |
| `POSTGRES_PORT` | `5432` | Porta do PostgreSQL |
| `POSTGRES_CONN_MAX_AGE` | `60` | Tempo de reutilização das conexões em segundos |
| `POSTGRES_SSLMODE` | vazio | Use `require` quando a hospedagem exigir SSL |
| `DJANGO_SECRET_KEY` | chave insegura local | Chave do Django; deve ser definida fora do código em produção |

## Preparação do projeto

Com o PostgreSQL em execução e as variáveis configuradas:

```powershell
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

A API ficará disponível em `http://127.0.0.1:8000/`.

## Documentação da API

A documentação da API é gerada utilizando o **drf-spectacular**,
seguindo a especificação OpenAPI.

O projeto disponibiliza três recursos:

- `/api/schema/` — disponibiliza o schema OpenAPI da API.
- `/api/docs/` — documentação interativa utilizando Swagger UI.
- `/api/redoc/` — documentação utilizando ReDoc.

No Swagger, faça login em `/api/auth/token/`, copie `access`, clique em **Authorize** e cole somente o token (sem escrever Bearer). A renovação usa `/api/auth/token/refresh/` com `{"refresh":"..."}`. O painel é público; as rotas de cadastro exigem JWT e autorização por perfil.

Os schemas de login/renovação, respostas de atualização e troca, campos opcionais e filtros de painel/histórico são gerados a partir do contrato atual. A CI valida o schema e detecta alterações não regeneradas no `schema.yml`.

### Gerar e validar o schema

Para gerar a documentação em formato YAML e validar sua estrutura,
execute na pasta `backend`:

```powershell
python manage.py spectacular --validate --fail-on-warn --file schema.yml
```

## Usuários de teste para integração

Após aplicar as migrations no banco de desenvolvimento/homologação configurado, execute:

```powershell
python manage.py criar_usuarios_teste
```

| Perfil | E-mail padrão | Senha inicial de desenvolvimento |
| --- | --- | --- |
| Professor | professor.demo@example.test | IntegracaoProf@2026! |
| Coordenação | coordenacao.demo@example.test | IntegracaoCoord@2026! |

São contas fictícias de integração, sem acesso de staff ou superusuário. O comando cria o usuário e seu model Professor/Coordenador. Pode ser repetido: preserva vínculos e senhas existentes. Para redefinir explicitamente as senhas de teste, use `python manage.py criar_usuarios_teste --redefinir-senhas`.

Para um professor que já tem aulas, informe seu ID: `python manage.py criar_usuarios_teste --professor-id 12`. O comando recusa substituir o usuário de outro professor. O ID de usuário mostrado na saída é o que o frontend envia em `alocacao.coordenador`; ele pode ser diferente do ID do perfil Coordenador.

Em um banco de domínio vazio, `python manage.py carregar_demo` cria os dados e as duas contas automaticamente. O professor de teste fica com três das seis aulas, permitindo verificar que ele não consulta as aulas do outro professor. A demonstração corresponde ao semestre 2026.2, com aulas às segundas, quartas e sextas; a consulta semanal pode ficar vazia fora desse semestre. Para o painel, um exemplo é `/api/ensalamento/painel/?data=2026-11-30`.

Para um ambiente compartilhado, os responsáveis podem definir e-mails e senhas próprios nas variáveis `TEST_PROFESSOR_EMAIL`, `TEST_PROFESSOR_PASSWORD`, `TEST_COORDENADOR_EMAIL` e `TEST_COORDENADOR_PASSWORD` antes de executar o comando. Senhas não são exibidas na saída. As contas não são criadas ao iniciar o servidor nem por migrations. A execução local não cria usuários automaticamente no banco da Azure: o responsável pelo ambiente precisa executar o comando lá.

Exemplo de login local, depois de iniciar a API:

```powershell
$body = @{ email = "professor.demo@example.test"; password = "IntegracaoProf@2026!" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/auth/token/" -ContentType "application/json" -Body $body
```

## Testes

Para executar rapidamente a suíte com um banco SQLite temporário:

```powershell
$env:DATABASE_ENGINE="sqlite"
python manage.py check
python manage.py test --settings=config.test_settings
```

Para validar a integração com PostgreSQL, mantenha `DATABASE_ENGINE=postgresql`, configure o banco de teste e execute o mesmo comando de testes.

O usuário de testes PostgreSQL precisa poder criar o banco de teste. A CI executa a suíte em PostgreSQL, incluindo concorrência. O SQLite pula os testes de exclusão/concorrência e não substitui essa validação.

Veja [MIGRATIONS.md](MIGRATIONS.md) para atualizar bancos existentes, preparar dados legados, entender as diferenças intencionais em relação ao SQL e carregar uma demonstração com `python manage.py carregar_demo`. O [contrato do frontend](../docs/contrato-frontend.md) descreve os novos campos e as rotas.

## Rotas principais

- `POST /api/auth/token/` — login JWT
- `POST /api/auth/token/refresh/` — renovação do token
- `/api/usuarios/` — usuários
- `/api/ensalamento/` — cadastros e alocações
- `/api/schema/` — schema OpenAPI
- `/api/docs/` — Swagger UI
- `/api/redoc/` — ReDoc

## Estrutura

- `config/` — configurações e URLs do Django
- `contas/` — usuário customizado, autenticação e permissões
- `ensalamento/` — models, serializers, regras e endpoints do domínio
- `requirements.txt` — dependências Python

## Comandos úteis

```powershell
python manage.py makemigrations
python manage.py migrate
python manage.py check
python manage.py test
python manage.py spectacular --file openapi.yml --validate
```

## Sprint 4 — fluxo de solicitação de troca

Endpoints (com prefixo `/api/ensalamento/`):

- `GET /solicitacoes-troca/`: lista solicitações do professor autenticado; coordenação e administração visualizam todas.
- `POST /solicitacoes-troca/`: professor cria solicitação. Campos: `alocacao_origem`, `alocacao_destino`, `tipo_troca` (`SALA`, `HORARIO` ou `AMBOS`) e `motivo`.
- `POST /solicitacoes-troca/{id}/decisao/`: coordenação ou administração envia `{"decisao":"APROVADA"}` ou `{"decisao":"RECUSADA"}`. Uma solicitação só pode ser decidida uma vez.
- `GET /historico/`: inclui os campos `dados_anteriores`, `dados_novos` e `realizado_por`, além dos dados já existentes. Continua aceitando `?alocacao=<id>`.

A aprovação valida conflitos de sala, professor e turma e os recursos exigidos pela disciplina. A alteração das alocações, os registros de histórico e a decisão são feitos na mesma transação. A recusa não altera as alocações nem cria histórico de mudança.

As migrations reconciliam o histórico Django com o schema existente sem recriar tabelas nem apagar dados. Antes de migrar uma base legada que não tenha o schema de `database/01_schema.sql`, verifique e preencha valores obrigatórios sem origem conhecida; a migration interrompe a execução se encontrar registros incompletos. Nunca execute `database/01_schema.sql` em uma base com dados, pois o script de desenvolvimento recria as tabelas.

Após validar a configuração do banco, execute `python manage.py migrate`, depois `python manage.py test ensalamento.test_sprint4` e `python manage.py test`. Para validar os guards concorrentes, a suíte PostgreSQL também inclui `ensalamento.test_postgresql_constraints`. Para atualizar o Swagger: `python manage.py spectacular --validate --file schema.yml`.
