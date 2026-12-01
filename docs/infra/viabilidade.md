# Relatório de Viabilidade Técnica — Infraestrutura
## Projeto Ensalamento Digital

### 1. Objetivo
Este relatório registra a análise de viabilidade da infraestrutura do Ensalamento Digital, considerando os requisitos definidos na documentação geral do projeto, a orientação de utilização do Microsoft Azure e a necessidade de disponibilizar infraestrutura adequada ao desenvolvimento, homologação e demonstração.

### 2. Arquitetura e requisitos não funcionais
A solução prevê painel administrativo web, painel de TV e aplicativo do professor. Os clientes comunicam-se exclusivamente com uma API central em Django + Django REST Framework. A API acessa o PostgreSQL; clientes não acessam diretamente o banco. A comunicação deverá utilizar HTTPS e JSON.

#### 2.1 Disponibilidade
A infraestrutura deve permitir acesso ao ambiente de desenvolvimento e, nas etapas seguintes, manter ambiente estável para homologação e demonstração. Como contingência, o projeto prevê execução local por Docker Compose. Não foi definida meta numérica de SLA neste levantamento.

#### 2.2 Armazenamento
PostgreSQL 16 no Azure Database for PostgreSQL. A orientação do professor prevê camada Burstable Standard_B1ms, 32 GiB, alta disponibilidade desativada, backup com retenção de 7 dias e redundância geográfica desativada. Conferir esses parâmetros no portal Azure antes de afirmar que todos estão aplicados.

Recurso criado: servidor `psql-ensalamento-infra1`; banco `ensalamento_dev`; região `Canada Central`; porta `5432`. A conexão foi testada com sucesso no DBeaver. O modo SSL `require` deve ser confirmado na configuração da conexão.

#### 2.3 Custos
A escolha prioriza a assinatura/conta Azure disponibilizada pelo professor. Isso não significa custo zero: o valor depende de assinatura, créditos, região, camada, armazenamento e tempo de uso. Acompanhar o Azure Cost Management e evitar recursos desnecessários.

#### 2.4 Segurança e acesso
Restringir IPs e origens autorizadas; não liberar toda a internet. Utilizar TLS/SSL. Manter senhas, `DATABASE_URL`, `SECRET_KEY` e credenciais em variáveis de ambiente ou cofre de segredos, nunca no GitHub. Somente o backend deve acessar diretamente o banco. Preferir dados fictícios em testes e demonstrações, observando a LGPD.

#### 2.5 Escalabilidade e manutenção
O PostgreSQL gerenciado reduz a administração operacional do banco. Dimensionar conforme a carga observada. Separar configurações por ambiente e usar migrações Django.

### 3. Matriz comparativa
Notas de 1 a 5; avaliação contextual, não medição de desempenho nem cotação vinculante.

| Critério | Peso | Azure | AWS | Render |
|---|---:|---:|---:|---:|
| Custo para a equipe | 3 | 5 | 3 | 4 |
| Facilidade de deploy | 3 | 4 | 3 | 5 |
| Suporte Django e PostgreSQL | 2 | 5 | 5 | 4 |
| Escalabilidade | 1 | 4 | 5 | 3 |
| Segurança e LGPD | 2 | 4 | 5 | 3 |
| Aprendizado e mercado | 1 | 5 | 5 | 4 |
| **Resultado ponderado** | **12** | **4,50** | **4,00** | **4,00** |

A nota de custo do Azure considera a conta disponibilizada pelo professor, não ausência de cobrança. Créditos e ofertas da AWS dependem da elegibilidade da conta. Render tem planos e limites variáveis. Revalidar preços nos sites oficiais antes de contratar.

### 4. Alternativas
- **Azure:** PostgreSQL gerenciado e integração com outros serviços. Selecionado pela conta disponibilizada pelo professor e pelo banco já provisionado e conectado.
- **AWS RDS:** alternativa robusta com banco gerenciado, backups e dimensionamento; exigiria configurar novo ambiente e avaliar cobrança/créditos.
- **Render:** publicação simplificada de aplicação e banco; avaliar limites dos planos e custos de execução/armazenamento.

### 5. Recomendação
Manter Microsoft Azure. A escolha considera orientação do professor, conta disponível e PostgreSQL já provisionado com conectividade testada. A publicação da API Django no Azure App Service é futura, não concluída.

### 6. Situação e próximos passos
- Concluído: servidor Azure PostgreSQL 16 criado.
- Concluído: banco `ensalamento_dev` criado.
- Concluído: conexão testada no DBeaver.
- A confirmar: SSL `require` e parâmetros finais de SKU, armazenamento e backup no portal.
- Pendente: publicar API Django e configurar variáveis de ambiente com segurança.
- Pendente: publicar frontends e definir distribuição do aplicativo.
- Pendente: validar CI/CD e deploy automático.
- Pendente: configurar e testar backup/restauração.

### 7. Referências
- Documentação geral do Projeto Integrador — Ensalamento Digital.
- Microsoft Learn: https://learn.microsoft.com/azure/postgresql/
- Amazon RDS for PostgreSQL: https://aws.amazon.com/rds/postgresql/
- Preços Amazon RDS: https://aws.amazon.com/rds/postgresql/pricing/
- Render Pricing: https://render.com/pricing
- Render PostgreSQL: https://render.com/docs/databases

**Nota:** preços e ofertas variam por região, data e elegibilidade. Este documento apresenta comparação qualitativa; registrar data e simulação de preço específica antes de contratar.

