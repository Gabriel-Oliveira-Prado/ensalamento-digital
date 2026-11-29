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

### Gerar e validar o schema

Para gerar a documentação em formato YAML e validar sua estrutura,
execute na pasta `backend`:

```powershell
python manage.py spectacular --validate --file schema.yml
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
