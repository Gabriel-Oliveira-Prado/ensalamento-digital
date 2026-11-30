# Recursos de Infraestrutura — 

## 1. Servidor PostgreSQL no Microsoft Azure

Foi criado um servidor PostgreSQL utilizando o serviço **Azure Database for PostgreSQL – Servidor Flexível**, dentro do grupo de recursos `rg-ensalamento-dev`.

| Configuração | Valor |
|---|---|
| Serviço | Azure Database for PostgreSQL – Servidor Flexível |
| Nome do servidor | `psql-ensalamento-infra1` |
| Região | Canada Central |
| Versão do PostgreSQL | 16 |
| Camada de computação | Burstable |
| Tamanho | Standard_B1ms |
| Armazenamento | 32 GiB |
| Alta disponibilidade | Desabilitada |
| Usuário administrador | `ensalamento_admin` |
| Banco de dados | `ensalamento_dev` |

**Observação sobre a região:** a região Canada Central foi utilizada devido às restrições de políticas da assinatura Azure, que impediram a utilização da região inicialmente recomendada no roteiro.

## 2. Configurações de acesso e segurança

Durante a criação do servidor, foram realizadas as seguintes configurações:

- Acesso público habilitado por endereços IP permitidos.
- Acesso dos serviços do Azure ao servidor habilitado.
- Endereço IP do computador utilizado para administração autorizado.
- Nenhuma liberação geral da faixa `0.0.0.0 - 255.255.255.255`.
- Autenticação por usuário e senha do PostgreSQL.
- Conexões configuradas para exigir SSL (`sslmode=require`).

As credenciais de acesso devem permanecer armazenadas em local seguro e ser compartilhadas somente com os integrantes responsáveis pelo back-end. Não devem ser adicionadas ao repositório.

## 3. Banco de dados

Após a criação do servidor, foi criado o banco de dados `ensalamento_dev`.

Inicialmente, o banco permanece vazio. A estrutura de tabelas deve ser criada posteriormente por meio das migrations do Django, conforme os modelos desenvolvidos pela equipe.

## 4. Teste de conexão

Foi utilizado o DBeaver Community para validar a conexão com o servidor PostgreSQL hospedado no Azure.

Parâmetros utilizados:

| Campo | Configuração |
|---|---|
| Host | `psql-ensalamento-infra1.postgres.database.azure.com` |
| Porta | `5432` |
| Banco | `ensalamento_dev` |
| Usuário | `ensalamento_admin` |
| SSL | `require` |

O teste de conexão foi realizado para verificar a comunicação entre o ambiente local e o banco de dados remoto.

## 5. Registro dos recursos

Os recursos implementados nesta etapa foram:

| Recurso | Identificação | Região |
|---|---|---|
| Servidor PostgreSQL | `psql-ensalamento-infra1` | Canada Central |
| Banco de dados | `ensalamento_dev` | Hospedado no servidor PostgreSQL |

As configurações acima representam a infraestrutura de banco de dados implementado.
