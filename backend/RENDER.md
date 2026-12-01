# Backend no Render com PostgreSQL Azure

Crie um Web Service ligado a `Gabriel-Oliveira-Prado/ensalamento-digital`.
Use a branch `main`, linguagem Python 3, Root Directory `backend` e compute Free.

- Build Command: `bash build-render.sh`
- Start Command: `bash start-render.sh`
- Health Check Path: `/healthz/`

Defina no painel, sem versionar credenciais:

| Variável | Valor |
| --- | --- |
| `DJANGO_SETTINGS_MODULE` | `config.render_settings` |
| `DJANGO_DEBUG` | `False` (o perfil Render sempre desativa o debug) |
| `DJANGO_SECRET_KEY` | Gere uma chave aleatória com pelo menos 50 caracteres |
| `DJANGO_ALLOWED_HOSTS` | Hosts adicionais, separados por vírgula, sem protocolo |
| `CORS_ALLOWED_ORIGINS` | Opcional. O padrão é `https://ensalamento-digital.vercel.app` |
| `CSRF_TRUSTED_ORIGINS` | Opcional. Origens HTTPS adicionais para formulários com sessão enviados de outra origem |
| `DJANGO_SECURE_HSTS_SECONDS` | Opcional. O padrão inicial é `3600` (uma hora) |
| `DATABASE_ENGINE` | `postgresql` |
| `POSTGRES_HOST` | Host do PostgreSQL Azure |
| `POSTGRES_DB` | Nome do banco existente |
| `POSTGRES_USER` | Usuário do banco |
| `POSTGRES_PASSWORD` | Senha do banco |
| `POSTGRES_PORT` | `5432` (ou a porta informada pelo Azure) |
| `POSTGRES_SSLMODE` | `require` |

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
