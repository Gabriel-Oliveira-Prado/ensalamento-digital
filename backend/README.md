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
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

## PostgreSQL no Azure

O ambiente compartilhado de desenvolvimento utiliza o Azure Database
for PostgreSQL Flexible Server e o banco `ensalamento_dev`.

O arquivo `.env.example` contém configurações de exemplo para PostgreSQL
local. Para utilizar o banco da Azure, ajuste as variáveis abaixo no
arquivo `.env`, conforme as informações fornecidas pela equipe de Infra.

```env
DATABASE_ENGINE=postgresql
POSTGRES_DB=ensalamento_dev
POSTGRES_USER=usuario_fornecido_pela_infra
POSTGRES_PASSWORD=senha_fornecida_pela_infra
POSTGRES_HOST=psql-ensalamento-infra1.postgres.database.azure.com
POSTGRES_PORT=5432
POSTGRES_SSLMODE=require
```

Nunca compartilhe credenciais nem versione o arquivo `.env`.
Confirme com a equipe de Infra se o servidor, o banco e as permissões
estão corretos antes de aplicar migrations.

## Instalação local com Git Bash

Para executar o backend em um ambiente local, sem depender do banco
compartilhado da Azure, utilize o SQLite.

### Clonar o repositório

```bash
git clone https://github.com/Gabriel-Oliveira-Prado/ensalamento-digital.git
cd ensalamento-digital/backend
```

### Criar e ativar o ambiente virtual

```bash
python -m venv .venv
source .venv/Scripts/activate
```

### Instalar as dependências

```bash
python -m pip install -r requirements.txt
```

### Configurar o ambiente

```bash
if [ ! -f .env ]; then cp .env.example .env; fi

export DJANGO_SETTINGS_MODULE=config.settings
export DJANGO_DEBUG=True
export DATABASE_ENGINE=sqlite
```

As variáveis definidas com `export` possuem precedência sobre o arquivo
`.env` e permanecem válidas durante a sessão atual do terminal.

### Preparar o banco de dados local

```bash
python manage.py check
python manage.py migrate
python manage.py createsuperuser
```

### Carregar dados de demonstração (opcional)

```bash
python manage.py carregar_demo
```

Execute esse comando somente em um ambiente local ou de demonstração autorizado.

### Iniciar o servidor

```bash
python manage.py runserver
```

### Endereços disponíveis

| Serviço      | Endereço                          |
| ------------ | --------------------------------- |
| API          | http://127.0.0.1:8000/            |
| Django Admin | http://127.0.0.1:8000/admin/      |
| Swagger UI   | http://127.0.0.1:8000/api/docs/   |
| ReDoc        | http://127.0.0.1:8000/api/redoc/  |
| OpenAPI      | http://127.0.0.1:8000/api/schema/ |

### Limitações do SQLite

O SQLite deve ser utilizado somente para desenvolvimento e testes locais.

Algumas restrições de integridade, sobreposição e concorrência exigem
PostgreSQL. Portanto, os testes locais com SQLite não substituem a
validação completa com PostgreSQL.

Nunca utilize SQLite como banco de dados de produção.

O ambiente de desenvolvimento da equipe usa o Azure Database for PostgreSQL Flexible Server `psql-ensalamento-infra1` e o banco `ensalamento_dev`. O `.env.example` já contém esses valores não secretos como referência. Confirme com a Infra o usuário autorizado e obtenha a senha por um canal seguro; não compartilhe credenciais nem as adicione ao Git.

Edite o `.env` criado na instalação e preencha `POSTGRES_USER` e `POSTGRES_PASSWORD` com as credenciais fornecidas pela Infra. Mantenha `POSTGRES_DB=ensalamento_dev`, o hostname do servidor, a porta `5432` e `POSTGRES_SSLMODE=require`. O `.env` é ignorado pelo Git; não o substitua se já tiver credenciais configuradas.

Gere uma chave Django local e coloque o resultado em `DJANGO_SECRET_KEY` no `.env`:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

O projeto carrega `backend/.env`; variáveis já definidas no ambiente do PowerShell têm precedência. O exemplo usa `DJANGO_DEBUG=True` para desenvolvimento local. Não use essa configuração ao publicar a aplicação.

Antes de conectar, o computador precisa estar na rede autorizada pela Infra. Com acesso público, a regra de firewall do servidor deve permitir o IP de saída da sua rede; com acesso privado, conecte-se à rede/VPN indicada pela Infra. O teste abaixo verifica a porta:

```powershell
$dbHost = "psql-ensalamento-infra1.postgres.database.azure.com"
Test-NetConnection -ComputerName $dbHost -Port 5432
```

`TcpTestSucceeded` deve ser `True`. Em seguida, valide as configurações Django e a conexão autenticada:

```powershell
python manage.py check
python manage.py shell -c "from django.db import connection; connection.ensure_connection(); c = connection.cursor(); c.execute('SELECT current_database(), current_user'); print(c.fetchone()); c.close()"
```

A consulta deve retornar `ensalamento_dev` como banco. Antes de aplicar migrations, confirme com a Infra que o banco é o destino correto e se já contém tabelas ou dados. Em uma base vazia, confira e aplique o plano:

```powershell
python manage.py migrate --plan
python manage.py migrate
```

Se a base já tiver dados ou estrutura criada fora do Django, não aplique migrations antes de revisar [MIGRATIONS.md](MIGRATIONS.md). Não execute `database/01_schema.sql` em uma base em uso: ele recria tabelas.

Depois das migrations, crie seu usuário individual para o Django Admin e inicie a API:

```powershell
python manage.py createsuperuser
python manage.py runserver
```

Acesse o painel em `http://127.0.0.1:8000/admin/`. Não compartilhe a conta ou senha do superusuário.

|

## Variáveis de ambiente

| Variável                     | Valor de exemplo ou padrão    | Finalidade                                                                 |
| ---------------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| `DJANGO_SECRET_KEY`          | `change-this-local-secret`    | Chave de segurança do Django. Substituir por uma chave segura em produção. |
| `DJANGO_DEBUG`               | `True`                        | Modo de desenvolvimento. Deve ser `False` em produção.                     |
| `DJANGO_ALLOWED_HOSTS`       | `localhost,127.0.0.1,backend` | Hosts autorizados pelo Django.                                             |
| `DATABASE_ENGINE`            | `postgresql`                  | Define o banco de dados. SQLite somente para desenvolvimento e testes.     |
| `POSTGRES_DB`                | `ensalamento_dev`             | Nome do banco PostgreSQL.                                                  |
| `POSTGRES_USER`              | `ensalamento_admin`           | Usuário do banco.                                                          |
| `POSTGRES_PASSWORD`          | `change-this-local-password`  | Senha de exemplo. Substituir pelas credenciais autorizadas.                |
| `POSTGRES_HOST`              | `db`                          | Host do banco. Ajustar conforme o ambiente utilizado.                      |
| `POSTGRES_PORT`              | `5432`                        | Porta do PostgreSQL.                                                       |
| `POSTGRES_SSLMODE`           | Vazio                         | Configuração SSL. Utilizar `require` na Azure.                             |
| `POSTGRES_SSLROOTCERT`       | Vazio                         | Certificado raiz opcional.                                                 |
| `POSTGRES_CONN_MAX_AGE`      | `60`                          | Tempo de reutilização das conexões.                                        |
| `CORS_ALLOWED_ORIGINS`       | Vazio no settings base        | Origens autorizadas a acessar a API pelo navegador.                        |
| `CSRF_TRUSTED_ORIGINS`       | Vazio no settings base        | Origens confiáveis para requisições protegidas por CSRF.                   |
| `DATABASE_URL`               | Vazio                         | URL de conexão PostgreSQL, suportada pelo perfil Render.                   |
| `DJANGO_SETTINGS_MODULE`     | `config.settings`             | Módulo de configuração. No Render, utilizar `config.render_settings`.      |
| `WEB_PUSH_VAPID_PRIVATE_KEY` | Vazio                         | Chave privada para notificações Web Push.                                  |
| `WEB_PUSH_VAPID_SUBJECT`     | Vazio                         | Contato associado às notificações Web Push.                                |

As variáveis de ambiente do terminal possuem precedência sobre os
valores definidos no arquivo `.env`.

Os valores de exemplo não devem ser utilizados como credenciais
de produção.

Com as migrations aplicadas e o servidor iniciado, a API fica disponível em `http://127.0.0.1:8000/`.

## Documentação da API

A documentação da API é gerada utilizando o **drf-spectacular**,
seguindo a especificação OpenAPI.

O projeto disponibiliza três recursos:

- `/api/schema/` — disponibiliza o schema OpenAPI da API.
- `/api/docs/` — documentação interativa utilizando Swagger UI.
- `/api/redoc/` — documentação utilizando ReDoc.

No Swagger, faça login em `/api/auth/token/`, copie `access`, clique em **Authorize** e cole somente o token (sem escrever Bearer). A renovação usa `/api/auth/token/refresh/` com `{"refresh":"..."}`. O painel é público; as rotas de cadastro exigem JWT e autorização por perfil.

### Login exclusivo da gestão

`POST /api/auth/gestao/token/` recebe `email` e `password` e autentica somente
usuários de tipo `ADMINISTRADOR` ou `COORDENADOR`.

```json
{"email": "gestor@example.test", "password": "senha-do-usuario"}
```

- Gestor com credenciais válidas: HTTP 200 com `access` e `refresh`.
- Professor com credenciais válidas: HTTP 401 com `erro=perfil_nao_autorizado`,
  sem gerar ou retornar tokens.
- Credenciais inválidas: HTTP 401 com `erro=credenciais_invalidas`.
- Campos obrigatórios ausentes: HTTP 400.

O perfil é lido do usuário autenticado no banco. Enviar `tipo` no corpo não
altera a autorização. A renovação dos tokens usa `/api/auth/token/refresh/`.
O login geral `/api/auth/token/` continua disponível para professores e os
clientes atuais; as permissões dos endpoints permanecem obrigatórias.

A nova rota está documentada no Swagger. Para adotá-la na área administrativa,
o cliente deve chamar `/auth/gestao/token/` usando a base de API terminada em
`/api`. Esta alteração adiciona o endpoint e não troca automaticamente a rota
usada pelo frontend ou mobile.

Os schemas de login/renovação, respostas de atualização e troca, campos opcionais e filtros de painel/histórico são gerados a partir do contrato atual. A CI valida o schema e detecta alterações não regeneradas no `schema.yml`.

### Gerar e validar o schema

Para gerar a documentação em formato YAML e validar sua estrutura,
execute na pasta `backend`:

```powershell
python manage.py spectacular --validate --fail-on-warn --file schema.yml
```

A geração do schema utilizando SQLite pode produzir diferenças nos
limites e formatos dos campos inteiros em relação ao PostgreSQL.

Para atualizar o arquivo oficial `schema.yml`, utilize PostgreSQL
em um ambiente de desenvolvimento autorizado e valide as alterações
antes de realizar o commit.

Não é necessário utilizar o banco de produção para gerar o schema.

## Usuários de teste para integração

Após aplicar as migrations no banco de desenvolvimento/homologação configurado, execute:

```powershell
python manage.py criar_usuarios_teste
```

As credenciais abaixo são apenas para desenvolvimento isolado. Em qualquer banco compartilhado, defina e use credenciais próprias antes de executar o comando.

| Perfil      | E-mail padrão                 | Senha inicial de desenvolvimento |
| ----------- | ----------------------------- | -------------------------------- |
| Professor   | professor.demo@example.test   | IntegracaoProf@2026!             |
| Coordenação | coordenacao.demo@example.test | IntegracaoCoord@2026!            |

São contas fictícias de integração, sem acesso de staff ou superusuário. O comando cria o usuário e seu model Professor/Coordenador. Pode ser repetido: preserva vínculos e senhas existentes. Para redefinir explicitamente as senhas de teste, use `python manage.py criar_usuarios_teste --redefinir-senhas`.

Para um professor que já tem aulas, informe seu ID: `python manage.py criar_usuarios_teste --professor-id 12`. O comando recusa substituir o usuário de outro professor. O ID de usuário mostrado na saída é o que o frontend envia em `alocacao.coordenador`; ele pode ser diferente do ID do perfil Coordenador.

Em um banco de domínio vazio, com `DEBUG=True`, `python manage.py carregar_demo` cria os dados e as duas contas automaticamente. O primeiro professor de demonstração fica com duas das 18 alocações, em aulas de segunda e quinta-feira, permitindo verificar que ele não consulta as aulas dos outros professores. A demonstração corresponde ao semestre 2026.2 e distribui aulas de segunda a sábado; a consulta semanal pode ficar vazia fora desse semestre. As salas têm capacidade suficiente e os recursos necessários para as alocações do seed. O comando é bloqueado quando `DEBUG=False`. Para o painel, um exemplo é `/api/ensalamento/painel/?data=2026-11-30`.

Para um ambiente compartilhado, os responsáveis podem definir e-mails e senhas próprios nas variáveis `TEST_PROFESSOR_EMAIL`, `TEST_PROFESSOR_PASSWORD`, `TEST_COORDENADOR_EMAIL` e `TEST_COORDENADOR_PASSWORD` antes de executar o comando. Senhas não são exibidas na saída. As contas não são criadas ao iniciar o servidor nem por migrations. A execução local não cria usuários automaticamente no banco da Azure: o responsável pelo ambiente precisa executar o comando lá.

Exemplo de login local, depois de iniciar a API:

```powershell
$body = @{ email = "professor.demo@example.test"; password = "IntegracaoProf@2026!" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8000/api/auth/token/" -ContentType "application/json" -Body $body
```

## Notificações Web Push

A PWA recebe pelo serviço de push do navegador. No iPhone/iPad (16.4 ou
superior), adicione a PWA à tela de início antes de ativar os avisos.

1. Em uma pasta fora do repositório, gere um par VAPID uma vez com `vapid --gen` (CLI da dependência
   `py-vapid`). Execute `vapid --applicationServerKey` e copie a chave
   pública para `VITE_WEB_PUSH_VAPID_PUBLIC_KEY` no Vercel.
2. No Render, configure `WEB_PUSH_VAPID_PRIVATE_KEY` com o conteúdo de
   `private_key.pem` e `WEB_PUSH_VAPID_SUBJECT` com um contato no
   formato `mailto:infra@exemplo.com`. Mantenha os arquivos privados
   fora do Git. Guarde a mesma chave para preservar as inscrições.
3. Aplique `python manage.py migrate` no PostgreSQL. Publique o backend
   e a PWA em HTTPS e abra **Avisos** para ativar as notificações.

A API autentica e associa cada inscrição à conta que a registrou. Cada
troca de sala ou horário pela rota de troca salva o aviso e tenta enviar
o push após o commit. O aviso continua na API se o envio falhar. Inscrições
marcadas como expiradas pelo navegador são removidas.

## Testes

Para executar a suíte sem criar/remover um banco de teste no Azure, use SQLite temporário:

```powershell
$env:DJANGO_DEBUG="True"
$env:DATABASE_ENGINE="sqlite"
python manage.py check
python manage.py test --settings=config.test_settings
```

Essas variáveis valem para o terminal atual e prevalecem sobre `.env`. Feche-o e abra um terminal novo para voltar à configuração de PostgreSQL do `.env`.

Ao executar `python manage.py test` com PostgreSQL, Django cria e apaga um banco temporário chamado `test_ensalamento_dev`. Isso requer permissão para criar bancos, pode demorar ao usar um servidor remoto e apaga qualquer banco temporário com esse nome que já exista. Não execute a suíte contra o banco principal nem confirme a remoção sem verificar com a Infra que o banco `test_ensalamento_dev` é descartável. A CI já executa os testes em PostgreSQL; SQLite pula os testes de exclusão/concorrência e não substitui essa validação.

Veja [MIGRATIONS.md](MIGRATIONS.md) para atualizar bancos existentes, preparar dados legados, entender as diferenças intencionais em relação ao SQL e carregar uma demonstração com `python manage.py carregar_demo`. O [contrato do frontend](../docs/contrato-frontend.md) descreve os novos campos e as rotas.

## Rotas principais

- `POST /api/auth/token/` — login JWT
- `POST /api/auth/gestao/token/` — login JWT exclusivo de administrador e coordenador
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
python manage.py showmigrations
python manage.py spectacular --file openapi.yml --validate
```

## Sprint 4 — fluxo de solicitação de troca

Endpoints (com prefixo `/api/ensalamento/`):

- `GET /solicitacoes-troca/`: lista solicitações do professor autenticado; coordenação e administração visualizam todas.
- `POST /solicitacoes-troca/`: professor cria solicitação. Campos: `alocacao_origem`, `alocacao_destino`, `tipo_troca` (`SALA`, `HORARIO` ou `AMBOS`) e `motivo`.
- `POST /solicitacoes-troca/{id}/decisao/`: coordenação ou administração envia `{"decisao":"Aprovada"}` ou `{"decisao":"Recusada"}`. Uma solicitação só pode ser decidida uma vez.
- `GET /historico/`: inclui os campos `dados_anteriores`, `dados_novos` e `realizado_por`, além dos dados já existentes. Continua aceitando `?alocacao=<id>`.

A aprovação valida conflitos de sala, professor e turma e os recursos exigidos pela disciplina. A alteração das alocações, os registros de histórico e a decisão são feitos na mesma transação. A recusa não altera as alocações nem cria histórico de mudança.

As migrations reconciliam o histórico Django com o schema existente sem recriar tabelas nem apagar dados. Antes de migrar uma base legada que não tenha o schema de `database/01_schema.sql`, verifique e preencha valores obrigatórios sem origem conhecida; a migration interrompe a execução se encontrar registros incompletos. Nunca execute `database/01_schema.sql` em uma base com dados, pois o script de desenvolvimento recria as tabelas.

Após validar a configuração do banco, execute `python manage.py migrate`, depois `python manage.py test ensalamento.test_sprint4` e `python manage.py test`. Para validar os guards concorrentes, a suíte PostgreSQL também inclui `ensalamento.test_postgresql_constraints`. Para atualizar o Swagger: `python manage.py spectacular --validate --file schema.yml`.

## Solução de problemas comuns

### DJANGO_SECRET_KEY deve ser definida

Esse erro ocorre quando o Django inicia com o modo DEBUG desativado
e sem uma chave secreta configurada.

Para desenvolvimento local com SQLite, execute no Git Bash:

```bash
export DJANGO_SETTINGS_MODULE=config.settings
export DJANGO_DEBUG=True
export DATABASE_ENGINE=sqlite
```

No PowerShell:

```powershell
$env:DJANGO_SETTINGS_MODULE="config.settings"
$env:DJANGO_DEBUG="True"
$env:DATABASE_ENGINE="sqlite"
```

Essas configurações são exclusivas para desenvolvimento local.
Em produção, configure uma chave secreta segura e mantenha DEBUG=False.

### ModuleNotFoundError

O erro indica que uma dependência Python não está instalada
no ambiente utilizado.

Ative o ambiente virtual e execute:

```bash
python -m pip install -r requirements.txt
```

Esse procedimento também deve ser realizado após atualizar
a branch quando houver mudanças nas dependências.

### Erro de conexão com PostgreSQL

Verifique:

- Se o servidor PostgreSQL está disponível.
- Se as credenciais estão corretas.
- Se o hostname e a porta estão corretos.
- Se o firewall da Azure permite a conexão.
- Se POSTGRES_SSLMODE=require está configurado para a Azure.
- Se as variáveis do terminal estão sobrescrevendo o arquivo .env.

O hostname db é destinado ao ambiente em que esse nome
é resolvido pela rede interna, como Docker.

### Migrations pendentes

Em um banco local ou descartável, execute:

```bash
python manage.py showmigrations
python manage.py migrate --plan
python manage.py migrate
```

Para bancos compartilhados ou de produção, consulte
[MIGRATIONS.md](MIGRATIONS.md) antes de aplicar alterações.

### Aviso models.W038 no SQLite

O SQLite não suporta restrições de unicidade adiáveis.

Esse aviso é esperado durante os testes locais e não representa
necessariamente uma falha na aplicação.

A validação completa das restrições de integridade e concorrência
deve ser realizada no PostgreSQL.

### Erro 401 Unauthorized

Verifique se o token JWT está válido e se o cabeçalho
da requisição foi enviado corretamente:

```text
Authorization: Bearer SEU_ACCESS_TOKEN
```

Caso o token tenha expirado, utilize a rota
/api/auth/token/refresh/ ou realize um novo login.

### Erro 403 Forbidden

O usuário autenticado não possui a permissão necessária
para executar a operação solicitada.

Verifique o perfil do usuário e as permissões do endpoint.

### Erro de CORS

Verifique se a origem do frontend está autorizada
na variável CORS_ALLOWED_ORIGINS.

Em produção, utilize origens HTTPS explícitas,
sem caminhos ou barras finais.

### Falha na geração do Swagger

Verifique as dependências e as configurações:

```bash
python -m pip install -r requirements.txt
python manage.py check
python manage.py spectacular --validate --fail-on-warn --file schema.yml
```

O arquivo oficial da documentação OpenAPI é schema.yml.

### Variáveis de ambiente perdidas ao fechar o terminal

As variáveis configuradas com export no Git Bash ou
$env no PowerShell são válidas somente durante a sessão atual.

Configure o arquivo .env local ou execute novamente
os comandos ao abrir um novo terminal.

Nunca versione o arquivo .env com credenciais reais.

### ReDoc apresenta tela branca

Caso o navegador apresente o erro
`Cannot use 'import.meta' outside a module`,
verifique a configuração `REDOC_DIST` em
`config/settings.py`.

O projeto utiliza a versão 2.5.4 do ReDoc para manter
a compatibilidade com o carregamento do JavaScript
pelo drf-spectacular.
