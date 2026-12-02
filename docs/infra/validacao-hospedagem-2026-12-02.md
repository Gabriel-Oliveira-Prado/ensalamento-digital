# Validação da hospedagem e login de gestão

Verificação realizada em 2 de dezembro de 2026. Base do trabalho:
`origin/main` no commit `cfc63d6fb15a8d189385fff233ccfea662f215b9`.

## Resultado observado em produção

Os pontos públicos consultados estavam disponíveis. As verificações abaixo
não alteraram os dados do PostgreSQL da Azure.

| Verificação | Resultado |
| --- | --- |
| Vercel `/`, `/admin/auth`, `/admin/cadastros/salas` e `/painel` | HTTP 200; inclui acesso direto às rotas da SPA |
| Arquivo JavaScript publicado no Vercel | HTTP 200 e URL de API `https://ensalamento-digital-api.onrender.com/api` presente |
| Manifesto PWA e service worker | HTTP 200 com tipos `application/manifest+json` e `application/javascript` |
| Render `/healthz/` | HTTP 200 com `{"status":"ok"}`; consulta ao banco bem-sucedida |
| Render `/api/docs/` e `/api/schema/?format=json` | HTTP 200 |
| Rotas do schema publicado | Nenhuma rota faltando ou excedente em relação ao schema da main usada nesta revisão |
| Painel público com `data=2026-12-02` | HTTP 200, sem autenticação |
| `/api/usuarios/me/` e `/api/ensalamento/alocacoes/` sem token | HTTP 401 |
| Login geral com credencial fictícia inválida | HTTP 401 |
| Preflight CORS com origem do Vercel | HTTP 200 e `Access-Control-Allow-Origin` igual à origem de produção |
| Preflight de origem não autorizada | Sem `Access-Control-Allow-Origin` |
| HTTP no domínio do Vercel | Redirecionamento 308 para HTTPS |
| HTTP na documentação do Render | Redirecionamento 301 para HTTPS |
| HSTS no Render | `max-age=3600` |

O [CI da main](https://github.com/Gabriel-Oliveira-Prado/ensalamento-digital/actions/runs/46564379942)
estava concluído com sucesso. O status GitHub do Vercel também estava concluído
com sucesso para essa revisão, com referência a este
[deploy](https://vercel.com/gabriel-oliveira-prados-projects/ensalamento-digital/CvKTGVWN6L6SFjyGfGXebdqaQCCA).

## Validação local da branch

- 187 testes Django aprovados usando PostgreSQL local, incluindo o novo login,
  permissões, conflitos e concorrência.
- OpenAPI regenerado e validado com `--validate --fail-on-warn`.
- `makemigrations --check --dry-run`: nenhuma alteração detectada.
- Ensaio de upgrade legado em banco PostgreSQL novo e isolado: aprovado.
- Dependências instaladas conforme `requirements-render.txt`.
- `check --deploy --fail-level ERROR` com `config.render_settings`: sem erros;
  permanecem os avisos W005 e W021 referentes a HSTS em subdomínios e preload.
- `collectstatic --noinput` com o perfil Render: aprovado.
- `npm ci`, `npm run lint` e `npm run build`: aprovados. O Vite mantém avisos de
  tamanho de bundle e compatibilidade futura de `configLoader: native`.

O banco isolado usado no ensaio foi removido após o teste. Nenhuma migration
foi aplicada na Azure.

## Nova rota

`POST /api/auth/gestao/token/` autentica administradores e coordenadores e
retorna HTTP 401 para professores, antes de emitir tokens. O login geral
continua disponível. Casos cobertos: emissão e renovação para gestores,
professor recusado, credenciais incorretas, usuário inexistente, campos
ausentes e tentativa de forjar o perfil no corpo.

A rota nova existe nesta branch; só estará disponível em produção depois do
merge e do deploy do backend. Os clientes atuais não foram alterados para
consumi-la automaticamente.

## Limites desta verificação

O painel autenticado do Render não carregou nesta sessão. Por isso, não foi
possível confirmar o SHA exato em execução, as variáveis internas ou todos os
logs do deploy. A disponibilidade foi verificada pelos endereços públicos;
comparar as rotas do schema não comprova identidade completa do código.

Não foi executado login válido nem o fluxo completo de cadastro, alocação,
troca e histórico em produção. A validação funcional autenticada ocorreu na
base local de testes. Web Push em dispositivo real, SMTP, recuperação após
suspensão do plano Free e restauração de backup não foram validados.
