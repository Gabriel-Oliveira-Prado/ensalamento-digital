# Requisitos Não Funcionais — Ensalamento Digital

Os itens representam características verificáveis no código ou necessidades ainda não especificadas. Não foram inferidas metas numéricas sem evidência.

| ID | Atributo | Descrição/evidência | Situação |
|---|---|---|---|
| RNF001 | Segurança de autenticação | Usuário customizado Django e JWT access/refresh; senha usa `set_password` | Parcialmente evidenciado |
| RNF002 | Controle de acesso | Papéis ADMINISTRADOR, COORDENADOR e PROFESSOR; permissões DRF | Implementado no backend; revisão completa pendente |
| RNF003 | Integridade | Constraints para horários, capacidades, semestres, turmas e alocações | Implementado no código; validar no banco |
| RNF004 | Concorrência | Migrations/SQL para sobreposição e advisory locks | Evidência presente; teste concorrente pendente |
| RNF005 | Manutenibilidade | Separação por apps, models, serializers, views, DTOs e services | Parcial |
| RNF006 | Compatibilidade web | React/TypeScript/Vite | Stack identificada; navegadores não especificados |
| RNF007 | Compatibilidade mobile | Expo/React Native; Android/iOS/web configurados | Parcial; dispositivos não testados |
| RNF008 | Desempenho | `select_related`, consultas filtradas e cache local de aulas | Evidência pontual; sem metas |
| RNF009 | Disponibilidade/offline | Cache AsyncStorage de aulas quando rede falha | Parcial e limitado ao mobile |
| RNF010 | Acessibilidade | Labels e roles em alguns componentes mobile | Necessita auditoria |
| RNF011 | Observabilidade | Logs e tratamento de erros; sem monitoramento central comprovado | Parcial |
| RNF012 | Configuração segura | Secret key e hosts obrigatórios em produção; PostgreSQL e SSL configuráveis | Implementado em configuração |
| RNF013 | Documentação de API | OpenAPI, Swagger e ReDoc via drf-spectacular | Implementado |
| RNF014 | Qualidade automatizada | Testes backend e workflow CI presentes | Configurado; execução não verificada |

## Requisitos que precisam de definição pelos responsáveis
- Tempo máximo de resposta para consultas e operações.
- Quantidade simultânea de usuários e volume de alocações.
- Disponibilidade mensal esperada.
- Política de backup, retenção e recuperação de desastre.
- Política de expiração/revogação de tokens e sessões.
- Matriz de navegadores e versões mínimas Android/iOS.
- Critérios de acessibilidade e testes com usuários.
- Cobertura mínima de testes e gates de CI.
- Política de logs, retenção e monitoramento.
- Requisitos de privacidade e tratamento de dados pessoais.

## Evidências e pontos de atenção
1. `backend/config/settings.py`: exige `DJANGO_SECRET_KEY` e `DJANGO_ALLOWED_HOSTS` quando `DEBUG` está desativado; exige PostgreSQL em produção e define SSL `require` como padrão quando não especificado.
2. `backend/ensalamento/models/`: constraints para integridade de dados.
3. `backend/ensalamento/migrations/`: mecanismos específicos de integridade de alocações.
4. `frontend/src/services/api.ts`: interceptors de autenticação e renovação de token.
5. `mobile/api/aulasService.ts`: cache por professor e mês, com fallback em falha.
6. `mobile/api/avisosService.ts`: fonte mock e persistência de leitura ainda não implementada.
7. `backend/requirements.txt`, `frontend/package.json`, `mobile/package.json`: dependências e versões de tecnologias.
