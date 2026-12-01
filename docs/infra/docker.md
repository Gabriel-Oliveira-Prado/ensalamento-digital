# Configuração e Execução do Projeto com Docker

## 1. Objetivo

O Docker foi utilizado para padronizar o ambiente de desenvolvimento do projeto Ensalamento Digital, permitindo que os integrantes da equipe executem o front-end, o back-end e o banco de dados localmente, sem precisar configurar manualmente cada serviço e suas dependências.

A configuração utiliza o Docker Compose para inicializar e gerenciar os contêineres necessários para a aplicação.

## 2. Tecnologias utilizadas

| Tecnologia | Versão / Imagem | Finalidade |
|---|---|---|
| Docker | 29.9.3 (ambiente de configuração) | Execução dos contêineres |
| Docker Compose | 5.7.1 (ambiente de configuração) | Gerenciamento dos serviços |
| PostgreSQL | 16 | Banco de dados local |
| Python | 3.12 | Ambiente do back-end |
| Node.js | 22 | Ambiente do front-end |

## 3. Estrutura dos arquivos

Foram adicionados arquivos de configuração para permitir a criação e execução dos ambientes:

- `docker-compose.yml`: define os serviços, configurações, portas e dependências dos contêineres.
- `backend/Dockerfile`: define a imagem e o ambiente de execução do back-end Django.
- `frontend/Dockerfile`: define a imagem e o ambiente de execução do front-end.
- `.env.example`: disponibiliza um modelo de variáveis de ambiente para configuração local.

## 4. Serviços configurados

O Docker Compose gerencia três serviços principais:

### 4.1. Banco de dados (db)

Utiliza a imagem oficial do PostgreSQL 16.

Configurações:
- Banco de dados: `ensalamento_dev`
- Usuário: `ensalamento_admin`
- Porta interna: `5432`
- Porta disponibilizada no computador: `5433`
- Armazenamento persistente por meio de volume Docker.

O volume permite preservar os dados do banco mesmo quando o contêiner é interrompido ou recriado.

### 4.2. Back-end (backend)

Executa a aplicação desenvolvida em Django utilizando Python 3.12.

Configurações:
- Porta: `8000`
- Conexão com o banco de dados pelo serviço `db`.
- Execução automática das migrations na inicialização.
- Servidor de desenvolvimento Django.

### 4.3. Front-end (frontend)

Executa a aplicação desenvolvida em React com Vite, utilizando Node.js 22.

Configurações:
- Porta: `5173`
- Servidor Vite acessível externamente.
- Comunicação com o back-end por meio de proxy configurado para `http://backend:8000`.

## 5. Como executar o projeto

### 5.1. Pré-requisitos

Antes de executar o projeto, é necessário:

- Ter o Docker Desktop instalado.
- Ter o Docker Compose disponível.
- Clonar o repositório do Ensalamento Digital.
- Iniciar o Docker Desktop antes de executar os comandos.

### 5.2. Inicialização

Abra o terminal na pasta raiz do projeto, onde está localizado o arquivo `docker-compose.yml`.

Execute:

```bash
docker compose up --build
```

Esse comando realiza as seguintes operações:

1. Cria as imagens do front-end e do back-end.
2. Baixa a imagem do PostgreSQL.
3. Cria a rede de comunicação entre os serviços.
4. Inicializa o banco de dados.
5. Aguarda o banco ficar disponível.
6. Executa as migrations do Django.
7. Inicializa o servidor do back-end e do front-end.

Na primeira execução, o processo pode levar alguns minutos devido à criação das imagens e instalação das dependências.

### 5.3. Acessar a aplicação

Após a inicialização, os serviços ficam disponíveis nos seguintes endereços:

| Serviço | Endereço |
|---|---|
| Front-end | http://localhost:5173 |
| Back-end | http://localhost:8000 |
| PostgreSQL | localhost:5433 |

### 5.4. Encerrar os serviços

Para interromper os serviços, pressione `Ctrl + C` no terminal e execute:

```bash
docker compose down
```

Esse comando encerra e remove os contêineres, mas preserva o volume de dados do PostgreSQL.

**Atenção:** para remover também os dados armazenados no volume local, existe o comando `docker compose down -v`. Ele apaga os dados do banco local e não deve ser utilizado sem necessidade.

## 6. Comunicação entre os serviços

Os contêineres são conectados por uma rede interna criada automaticamente pelo Docker Compose.

A comunicação acontece da seguinte forma:

- O front-end acessa o back-end por meio do endereço interno `http://backend:8000`.
- O back-end acessa o PostgreSQL pelo endereço interno `db:5432`.
- O usuário acessa a aplicação pelo navegador utilizando as portas disponibilizadas no computador.

## 7. Ambiente local e banco de dados Azure

A configuração do Docker utiliza um PostgreSQL local, independente do servidor PostgreSQL criado no Microsoft Azure.

Essa separação permite que os integrantes desenvolvam e testem a aplicação sem depender diretamente do banco remoto.

O banco local utiliza credenciais exclusivas para desenvolvimento, definidas no arquivo `docker-compose.yml`. Essas credenciais não devem ser utilizadas em produção.

A infraestrutura de produção e hospedagem permanece independente dessa configuração local.

## 8. Benefícios da implementação

A utilização do Docker proporciona:

- Padronização do ambiente de desenvolvimento.
- Facilidade para configurar o projeto em diferentes computadores.
- Inicialização integrada do front-end, back-end e banco de dados.
- Redução de problemas relacionados a versões e dependências.
- Persistência dos dados do banco local por meio de volumes.
- Maior facilidade para integração entre os integrantes da equipe.

## 9. Considerações finais

A configuração do Docker foi implementada e testada localmente. Os três serviços foram inicializados com sucesso, incluindo a inicialização do PostgreSQL, execução das migrations do Django e disponibilização do front-end pelo Vite.

Dessa forma, a equipe passa a contar com um ambiente local padronizado, facilitando a execução, os testes e a continuidade do desenvolvimento do Ensalamento Digital.
