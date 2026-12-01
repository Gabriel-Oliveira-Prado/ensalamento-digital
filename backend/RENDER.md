# Backend no Render com PostgreSQL Azure

Crie um Web Service ligado a `Gabriel-Oliveira-Prado/ensalamento-digital`.
Use a branch `main`, linguagem Python 3, Root Directory `backend` e compute Free.

- Build Command: `bash build-render.sh`
- Start Command: `bash start-render.sh`
- Health Check Path: `/healthz/`

Defina no painel, sem versionar credenciais:

| Variável                     | Valor                                                                                   |
| ---------------------------- | --------------------------------------------------------------------------------------- |
| `DJANGO_SETTINGS_MODULE`     | `config.render_settings`                                                                |
| `DJANGO_DEBUG`               | `False` (o perfil Render sempre desativa o debug)                                       |
| `DJANGO_SECRET_KEY`          | Gere uma chave aleatória com pelo menos 50 caracteres                                   |
| `DJANGO_ALLOWED_HOSTS`       | Hosts adicionais, separados por vírgula, sem protocolo                                  |
| `CORS_ALLOWED_ORIGINS`       | Opcional. O padrão é `https://ensalamento-digital.vercel.app`                           |
| `CSRF_TRUSTED_ORIGINS`       | Opcional. Origens HTTPS adicionais para formulários com sessão enviados de outra origem |
| `DJANGO_SECURE_HSTS_SECONDS` | Opcional. O padrão inicial é `3600` (uma hora)                                          |
| `DATABASE_ENGINE`            | `postgresql`                                                                            |
| `POSTGRES_HOST`              | Host do PostgreSQL Azure                                                                |
| `POSTGRES_DB`                | Nome do banco existente                                                                 |
| `POSTGRES_USER`              | Usuário do banco                                                                        |
| `POSTGRES_PASSWORD`          | Senha do banco                                                                          |
| `POSTGRES_PORT`              | `5432` (ou a porta informada pelo Azure)                                                |
| `POSTGRES_SSLMODE`           | `require`                                                                               |

Preencha os campos `POSTGRES_*` ou use `DATABASE_URL` com a conexão PostgreSQL
completa e caracteres especiais escapados. O perfil Render aceita a URL sem
exigir os campos separados; se ambas as formas estiverem presentes, a URL tem
precedência. A conexão exige TLS. O hostname fornecido pelo Render é permitido
automaticamente; use `DJANGO_ALLOWED_HOSTS` para outros hosts, sem protocolo.

O arquivo `.python-version` seleciona Python 3.13 com o patch disponível no
Render. Se houver uma variável `PYTHON_VERSION` no painel, ela tem precedência
e precisa conter uma versão completa e suportada.

O firewall do Azure precisa permitir os endereços de saída do serviço Render.
Consulte esses endereços no painel do serviço e cadastre somente as faixas
necessárias no Azure.

## Migrations do banco existente

O build não acessa o banco. Ao iniciar, o serviço executa `migrate --check`:
se houver migrations pendentes, a inicialização é interrompida e o log mostra
o problema. A publicação não executa alterações de schema automaticamente.

O responsável pelo Azure deve comparar o schema e o histórico de migrations,
seguir `MIGRATIONS.md` e aplicar as migrations compatíveis com backup antes de
publicar. Não use `--fake` sem conferir o schema. Não execute os SQLs que
recriam tabelas nem `carregar_demo` na base existente.

## Validação e frontend

Depois do deploy, `/healthz/` deve responder `{"status":"ok"}` e `/api/docs/`
deve abrir o Swagger. A verificação de saúde consulta o banco sem expor detalhes
da conexão. Valide também um login e uma consulta autenticada.

No Vercel, configure `VITE_API_URL=https://<backend>.onrender.com/api` e faça
um novo deploy do frontend. O valor precisa terminar em `/api`, sem barra final.
Para substituir ou ampliar a lista de CORS, defina `CORS_ALLOWED_ORIGINS` com
todas as origens desejadas, separadas por vírgula. Use o formato
`https://dominio`, sem caminho ou barra final. O frontend autentica via token
Bearer e só precisa estar na lista de CORS.

O Django reconhece o HTTPS da borda do Render via `X-Forwarded-Proto` e
redireciona requisições HTTP. O probe interno pode acessar `/healthz/` por HTTP
para verificar o banco. Valide que a API pública responde por HTTPS com
`Strict-Transport-Security` e que o navegador recebe
`Access-Control-Allow-Origin` para o domínio do frontend.

O plano gratuito do Render suspende o serviço após inatividade e pode demorar
para responder à primeira requisição. O banco continua na Azure.
Para habilitar Web Push, siga a configuração VAPID no [README](README.md).

Não há servidor de e-mail configurado por este deploy. Caso seja necessário,
configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` e `SMTP_PASSWORD` e confira as
restrições de saída do plano escolhido. Os avisos de HSTS sobre subdomínios e
preload permanecem: estas opções exigem avaliar o domínio antes de ativá-las.

## Processo de publicação

### 1. Preparação da versão

Antes de publicar uma nova versão:

- Revisar e aprovar os Pull Requests.
- Garantir que os testes automatizados foram aprovados.
- Validar o schema OpenAPI.
- Confirmar as variáveis de ambiente de produção.
- Verificar se existem migrations pendentes.
- Alinhar alterações no banco com a equipe de Infra.

### 2. Processo de build

O script `build-render.sh` executa automaticamente:

```bash
python -m pip install -r requirements-render.txt
python manage.py check --deploy --fail-level ERROR
python manage.py collectstatic --noinput
```

Essa etapa instala as dependências de produção, verifica as
configurações do Django e prepara os arquivos estáticos.

O build não executa migrations automaticamente.

### 3. Inicialização do servidor

O script `start-render.sh` verifica se todas as migrations
foram aplicadas:

```bash
python manage.py migrate --check
```

Caso existam migrations pendentes, a inicialização é interrompida.

Após a verificação, a aplicação é iniciada pelo Gunicorn,
utilizando a porta fornecida pelo Render, dois workers,
duas threads por worker e timeout de 120 segundos.

### 4. Segurança em produção

O módulo `config.render_settings` aplica:

- Debug desativado.
- Chave secreta obrigatória com pelo menos 50 caracteres.
- PostgreSQL obrigatório.
- Conexão PostgreSQL com TLS.
- Redirecionamento para HTTPS.
- Cookies de sessão e CSRF seguros.
- Política HSTS.
- Proteção contra carregamento em frames.
- Origens CORS HTTPS explícitas.
- Distribuição de arquivos estáticos com WhiteNoise.

Nunca utilize o servidor `runserver` em produção.

### 5. Checklist após o deploy

- [ ] Verificar os logs de build e inicialização.
- [ ] Confirmar que `/healthz/` retorna HTTP 200.
- [ ] Confirmar o funcionamento do Swagger em `/api/docs/`.
- [ ] Testar a autenticação JWT.
- [ ] Testar uma consulta autenticada.
- [ ] Verificar a comunicação com o frontend no Vercel.
- [ ] Confirmar o funcionamento das configurações CORS.
- [ ] Verificar a conexão com o PostgreSQL Azure.
- [ ] Validar os cabeçalhos de segurança HTTPS.

### 6. Recuperação em caso de falha

Caso a publicação apresente erros:

1. Consultar os logs do Render.
2. Identificar se a falha ocorreu no build ou na inicialização.
3. Verificar as variáveis de ambiente sem expor credenciais.
4. Conferir a disponibilidade do PostgreSQL.
5. Verificar a existência de migrations pendentes.
6. Se necessário, retornar à última versão estável e compatível.

Caso a versão tenha aplicado mudanças incompatíveis no banco,
a recuperação deve ser planejada com a equipe de Infra,
considerando o backup e a compatibilidade do esquema.

Não executar migrations reversas ou scripts destrutivos
sem avaliar o impacto sobre os dados existentes.

## Deploy em produção

A infraestrutura do projeto utiliza:

- Render: hospedagem do backend Django.
- Azure Database for PostgreSQL: banco de dados.
- Vercel: hospedagem do frontend.

Para configurar e publicar o backend, consulte:

- [Guia de deploy no Render](RENDER.md)
- [Guia de migrations](MIGRATIONS.md)
- [Variáveis de ambiente](.env.example)

A publicação deve ser realizada com `DJANGO_DEBUG=False`,
PostgreSQL e credenciais configuradas de forma segura.
