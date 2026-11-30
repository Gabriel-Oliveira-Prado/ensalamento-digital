 # Guia de instalação e execução do Ensalamento Digital

## 1. Introdução

Este documento apresenta o procedimento para obter, configurar e executar o projeto Ensalamento Digital em ambiente local.

A aplicação utiliza React no frontend, Django no backend e PostgreSQL como banco de dados.

Para simplificar a configuração do ambiente, o projeto utiliza Docker e Docker Compose, permitindo executar os serviços sem precisar instalar individualmente todas as dependências na máquina.

## 2. Pré-requisitos

Antes de iniciar, é necessário possuir:

- Git instalado.
- Docker Desktop instalado.
- Docker Compose disponível.
- Acesso à internet para baixar o projeto e as imagens necessárias.

Links para instalação:

- Git: https://git-scm.com/downloads
- Docker Desktop: https://www.docker.com/products/docker-desktop/

Após instalar o Docker Desktop, abra o programa e aguarde até que esteja em execução.

Para verificar se as ferramentas estão instaladas corretamente, execute no terminal:

```bash
git --version
docker --version
docker compose version
```

## 3. Obter o projeto

Abra um terminal e execute:

```bash
git clone https://github.com/Gabriel-Oliveira-Prado/ensalamento-digital.git
```

Entre na pasta do projeto:

```bash
cd ensalamento-digital
```

Caso os arquivos de configuração do Docker ainda não estejam na branch principal, acesse a branch que contém essas configurações:

```bash
git switch feat/configuracao-docker
```

Se os arquivos já tiverem sido incorporados à branch principal, não será necessário trocar de branch.

## 4. Executar o projeto com Docker

Certifique-se de que o Docker Desktop esteja aberto e funcionando.

Na pasta raiz do projeto, onde está localizado o arquivo `docker-compose.yml`, execute:

```bash
docker compose up --build
```

O comando realiza automaticamente as seguintes operações:

1. Baixa as imagens necessárias para os serviços.
2. Constrói as imagens do frontend e do backend.
3. Inicializa o banco de dados PostgreSQL.
4. Executa as migrações do Django.
5. Inicia o servidor backend.
6. Inicia o servidor frontend.

Na primeira execução, o processo pode levar alguns minutos, dependendo da conexão com a internet e do desempenho da máquina.

Aguarde a inicialização dos serviços antes de acessar a aplicação.

Mantenha o terminal aberto enquanto estiver utilizando o projeto.

## 5. Acessar o sistema

Após a inicialização dos serviços, os endereços locais são:

| Serviço | Endereço |
|---|---|
| Frontend | http://localhost:5173 |
| Backend | http://localhost:8000 |
| Documentação da API (Swagger) | http://localhost:8000/api/docs/ |
| Administração Django | http://localhost:8000/admin/ |

O frontend é acessado pelo navegador, enquanto o backend disponibiliza as rotas e funcionalidades da API.

A autenticação é realizada pelo próprio sistema, por meio do backend Django.

## 6. Banco de dados local

O Docker Compose inicializa uma instância local do PostgreSQL para desenvolvimento.

Essa instância é independente do banco PostgreSQL hospedado no Microsoft Azure.

As configurações utilizadas no ambiente local são:

| Parâmetro | Valor |
|---|---|
| Banco de dados | ensalamento_dev |
| Usuário | ensalamento_admin |
| Senha | local_dev_password |
| Host interno | db |
| Porta interna | 5432 |
| Porta local | 5433 |

O banco de dados local começa vazio. Durante a inicialização, as migrações do Django criam a estrutura necessária para o funcionamento da aplicação.

As migrações não criam automaticamente usuários ou registros de demonstração. Caso sejam necessários dados para testes, eles deverão ser cadastrados ou disponibilizados pela equipe.

Os dados criados durante a execução são armazenados em um volume Docker chamado `postgres_data`, permitindo que sejam preservados entre reinicializações dos containers.

## 7. Encerrar e iniciar novamente

Para encerrar os serviços, execute:

```bash
docker compose down
```

Esse comando encerra e remove os containers, mas mantém as imagens e os dados persistidos no volume do PostgreSQL.

Para iniciar novamente, execute:

```bash
docker compose up
```

Caso tenham ocorrido alterações nos arquivos de configuração ou nos Dockerfiles, utilize:

```bash
docker compose up --build
```

**Atenção:** para remover também os dados do banco local e recriá-lo vazio, utilize:

```bash
docker compose down -v
```

Esse comando remove os volumes associados ao Compose e apaga os dados persistidos do banco local.

## 8. Execução sem Docker

Também é possível executar os serviços individualmente, desde que suas dependências sejam instaladas e as configurações de ambiente estejam preenchidas corretamente.

### 8.1. Backend

Entre na pasta:

```bash
cd backend
```

Crie um ambiente virtual Python:

```bash
python -m venv venv
```

No Windows, ative-o:

```bash
venv\Scripts\activate
```

Instale as dependências:

```bash
pip install -r requirements.txt
```

Configure as variáveis de ambiente necessárias para o Django e para a conexão com o PostgreSQL, utilizando o arquivo `backend/.env.example` como referência.

Execute as migrações:

```bash
python manage.py migrate
```

Inicie o servidor:

```bash
python manage.py runserver
```

### 8.2. Frontend

Em outro terminal, entre na pasta:

```bash
cd frontend
```

Instale as dependências:

```bash
npm install
```

Inicie o servidor:

```bash
npm run dev
```

A aplicação ficará disponível em:

http://localhost:5173

A execução manual exige que o banco de dados PostgreSQL esteja disponível e que as configurações de conexão com a API estejam corretas. Por isso, recomenda-se utilizar Docker Compose para a configuração inicial.

## 9. Hospedagem e ambientes

O projeto utiliza serviços separados para execução e hospedagem:

- **Docker:** ambiente local de desenvolvimento e testes.
- **PostgreSQL no Azure:** banco de dados remoto da infraestrutura do projeto.
- **Vercel:** hospedagem do frontend.

A execução local com Docker utiliza um banco PostgreSQL próprio e não altera automaticamente os dados do banco hospedado no Azure.

O frontend publicado no Vercel precisa de um backend acessível pela internet para utilizar as funcionalidades que dependem da API.

A configuração do ambiente local não realiza automaticamente o deploy da aplicação.

## 10. Documentação complementar

Para obter mais informações sobre a infraestrutura do projeto, consulte:

- `docs/infra/docker.md` — configuração e funcionamento do Docker.
- `docs/infra/recursos.md` — criação do servidor PostgreSQL no Azure e teste de conexão pelo DBeaver.

## 11. Considerações finais

O Docker Compose simplifica a configuração do ambiente de desenvolvimento, padronizando a execução dos serviços e reduzindo a necessidade de instalações individuais.

Em caso de problemas durante a inicialização, recomenda-se verificar se o Docker Desktop está em execução, se as portas necessárias estão disponíveis e se os serviços foram inicializados corretamente.

## 1.0 Solução de problemas: Virtual Machine Platform não habilitada

Durante a instalação ou inicialização do Docker Desktop no Windows, pode aparecer a seguinte mensagem:

```text
Docker Desktop requires the "Virtual Machine Platform"
Windows feature, which is not enabled on this machine.
```

Esse erro ocorre porque o Windows não está com o recurso **Virtual Machine Platform** habilitado, necessário para executar o Docker utilizando o WSL 2.

### Como resolver

1. Feche o instalador do Docker Desktop.
2. Abra o menu Iniciar do Windows.
3. Pesquise por **PowerShell**.
4. Clique com o botão direito em Windows PowerShell e selecione **Executar como administrador**.
5. Execute o comando:

```powershell
wsl --install
```

6. Aguarde a instalação dos componentes necessários.
7. Reinicie o computador quando solicitado.
8. Após reiniciar, abra o Docker Desktop novamente e aguarde sua inicialização.

### Verificar se o WSL está funcionando

Abra o PowerShell e execute:

```powershell
wsl --status
```

Para verificar a versão instalada:

```powershell
wsl --version
```

O Docker Desktop deverá conseguir iniciar normalmente após a habilitação dos recursos necessários.

**Observação:** a instalação do WSL pode solicitar a configuração de uma distribuição Linux, como Ubuntu. Caso isso aconteça, siga as instruções apresentadas pelo Windows.

Se o comando `wsl --install` não resolver o problema, abra o PowerShell como administrador e execute:

```powershell
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart
```

Depois, reinicie o computador.

**Importante:** a instalação e habilitação desses recursos exigem permissões de administrador no Windows. Em computadores institucionais ou corporativos, pode ser necessário solicitar auxílio ao administrador da máquina.

