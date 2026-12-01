# Migrações do esquema de ensalamento

Referência: `database/01_schema.sql`. Esta alteração foi preparada sem acesso à Azure. O banco remoto não foi alterado.

## Estrutura e decisões de integração

- Curso passa a existir e é obrigatório em Disciplina e Turma.
- Sala recebe bloco opcional, andar, ativa e nome único.
- Turma contém curso, período acadêmico, turno, grupo e quantidade de alunos opcional. Semestre letivo pertence à Alocação.
- Horário contém dia_semana de 1 (segunda) a 6 (sábado), início, fim e turno. É uma recorrência semanal, não uma data isolada.
- Sala e turma são opcionais na Alocação. Semestre, professor, disciplina e horário são obrigatórios.
- As tabelas de recursos passam a se chamar sala_recurso e disciplina_recurso; sala_curso também existe.
- Professor pode existir sem usuário. A matrícula pertence ao usuário. Sua exclusão pelo ORM deixa o professor sem usuário.
- Coordenador permanece um model separado. O campo alocacao.coordenador aponta para o usuário do coordenador, conforme a FK do SQL.
- Histórico registra autor e salas anterior/nova. Autorias antigas não são inferidas a partir do coordenador atual.

Há diferenças deliberadas em relação ao DDL de referência: o usuário customizado `contas.Usuario` herda de `AbstractBaseUser` e usa seu `UsuarioManager`; o projeto não usa `AbstractUser` nem suas tabelas auxiliares de grupos/permissões. A tabela chama-se `usuario`; `password` e `tipo` mapeiam para `senha` e `tipo_conta`, enquanto as APIs continuam recebendo `password` e `tipo`. Os IDs permanecem BigAutoField/bigint para preservar os identificadores existentes. As relações N:N usam chaves primárias compostas, como no SQL, sem coluna `id` própria. Não se deve considerar os dois DDLs byte a byte equivalentes.

## Antes de aplicar na Azure

O responsável pelo banco deve fazer backup e conferir a estrutura e o histórico aplicado. Nenhuma credencial precisa ser enviada para esta tarefa.

```sql
SELECT to_regclass('public.django_migrations');
-- Execute a consulta abaixo somente se a tabela existir:
SELECT app, name, applied FROM django_migrations ORDER BY applied;
```

Se o banco foi criado diretamente pelo 01_schema.sql e não por migrations, este histórico não pode ser aplicado diretamente: ele tentaria criar/renomear tabelas existentes. É necessário comparar a estrutura real, adaptar as diferenças Django descritas acima e preparar uma adoção do esquema em homologação. Não usar --fake ou --fake-initial como substituto dessa comparação. Não executar 01_schema.sql no banco em uso: o arquivo apaga tabelas.

Se o banco já é mantido pelas migrations do projeto, ensaie a atualização em uma cópia antes de publicar os novos clientes. A versão nova da API e a migração para horários semanais devem ser publicadas juntas.

## Banco vazio mantido pelo Django

Configure o .env conforme .env.example e execute:

```powershell
python manage.py migrate --plan
python manage.py migrate
python manage.py createsuperuser
```

Opcional, somente em desenvolvimento com `DEBUG=True`:

```powershell
python manage.py carregar_demo
```

O comando cria 3 cursos, 9 disciplinas, 6 turmas, 9 professores, 6 salas, 4 recursos e 18 alocações fictícias. Exige cadastros de domínio vazios e não apaga registros; é bloqueado quando `DEBUG=False`. Também cria as contas de professor e coordenação descritas no README, vinculando o primeiro professor a duas alocações. As salas alocadas têm os recursos necessários e capacidade suficiente para as turmas. Para criar contas em uma base de desenvolvimento já preenchida, use `criar_usuarios_teste` e, se necessário, `--professor-id`.

## Banco com dados na migration 0003

A 0004 adiciona campos opcionais sem remover os antigos. A 0005 converte os dados, elimina os campos substituídos e torna obrigatórios os novos vínculos. Ela para atomicamente se faltarem informações que não podem ser deduzidas.

```powershell
python manage.py migrate ensalamento 0004_expandir_schema
python manage.py preparar_migracao --fase schema --arquivo mapa-schema.json
python manage.py migrate
```

Exemplo de mapa, com IDs que devem ser substituídos pelos IDs reais da cópia do banco:

```json
{
  "Curso": [
    {
      "id": 10,
      "nome": "Curso aprovado pela equipe",
      "sigla": "CURSO",
      "area": "Tecnologia"
    }
  ],
  "Sala": { "1": { "andar": "Térreo", "bloco": "A" } },
  "Disciplina": { "1": { "curso_id": 10 } },
  "Turma": {
    "1": { "curso_id": 10, "periodo": 4, "turno": "Manhã", "grupo": 1 }
  },
  "Horario": { "1": { "turno": "Manhã" } },
  "Historico": {
    "1": { "usuario_id": 3, "sala_anterior_id": 1, "sala_nova_id": 2 }
  },
  "SolicitacaoTroca": {
    "1": { "data_solicitacao": "2026-11-20", "sala_desejada_id": 2 }
  }
}
```

Inclua todos os registros que precisarem dos novos campos. Curso é uma lista para criação; omita-a se os cursos já foram cadastrados na etapa 0004. As demais seções atualizam registros existentes, sem criar substitutos. Semestre da alocação é copiado da turma antiga; dia_semana é calculado pela data antiga; matrícula é preservada no usuário; coordenador é convertido para seu usuario_id. Horários semanais equivalentes são unificados sem mudar o ID das alocações. Se essa conversão revelar conflitos, eles devem ser resolvidos pela equipe antes de concluir.

A 0005 é uma conversão de dados irreversível pelo migrate. Para desfazer a implantação, restaure a cópia/backup e a versão anterior da aplicação; não tente recriar datas exatas a partir da recorrência semanal.

## Banco antigo ainda nas migrations 0001 ou 0002

As migrations já publicadas não foram reescritas. A 0003 antiga exige vínculos de usuário e semestre. Antes de avançar, complete esses vínculos com IDs conhecidos:

```powershell
python manage.py migrate ensalamento 0002
python manage.py preparar_migracao --fase vinculos --arquivo mapa-vinculos.json
python manage.py migrate ensalamento 0004_expandir_schema
# Depois preencha o mapa de schema e conclua como acima.
```

```json
{
  "Professor": { "1": { "usuario_id": 7 } },
  "Coordenador": { "1": { "usuario_id": 3 } },
  "Turma": { "1": { "semestre_id": 2 } }
}
```

Os usuários e semestres indicados devem existir. A 0002 antiga remove e-mails/senhas dos perfis e ano/período das turmas sem conversão. Se ainda estiver na 0001, preserve esses valores e planeje a importação das contas antes de executá-la; o comando acima não recupera dados já removidos. O período acadêmico deve vir da classificação aprovada, não do número do semestre letivo.

## Conflitos e PostgreSQL

As restrições únicas do SQL são aplicadas também pelas migrations. A 0006 adiciona uma tabela interna derivada, alocacao_ocupacao, e triggers com exclusões GiST para impedir sobreposições parciais de sala, professor e turma no mesmo semestre, inclusive em transações concorrentes e escritas SQL. A tabela derivada acompanha INSERT, UPDATE, DELETE e TRUNCATE de alocacao e alterações diretas dos horários. Não exige extensão PostgreSQL adicional. A aplicação não escreve diretamente nessa tabela.

No SQLite, as validações da API e as restrições compatíveis com esse
banco são exercitadas. Entretanto, o SQLite não suporta restrições
de unicidade adiáveis (deferrable unique constraints), exclusões GiST
e os mecanismos específicos de concorrência do PostgreSQL.

Durante os testes, podem aparecer avisos `models.W038` relacionados
a essas limitações.

A execução bem-sucedida da suíte no SQLite não substitui a validação
em PostgreSQL. Os testes específicos de concorrência e integridade
devem ser executados em PostgreSQL local descartável ou na CI.

Os seeds SQL 02/03 não devem ser carregados cegamente: foi reproduzida sobreposição parcial de uma mesma turma no seed 02, rejeitada pela nova proteção. Eles permanecem como referência até a equipe de Banco corrigir as aulas conflitantes. carregar_demo oferece um conjunto pequeno válido para integração, sem modificar o material original.

## Checklist de migrations em produção

Antes de aplicar migrations:

- [ ] Confirmar o servidor e o banco de dados de destino.
- [ ] Verificar as permissões de acesso.
- [ ] Realizar backup e verificar a possibilidade de restauração.
- [ ] Conferir o histórico com `python manage.py showmigrations`.
- [ ] Verificar o plano com `python manage.py migrate --plan`.
- [ ] Testar a atualização em uma base de homologação.
- [ ] Alinhar a execução com a equipe de infraestrutura.

Após aplicar as migrations autorizadas:

- [ ] Executar `python manage.py migrate --check`.
- [ ] Executar `python manage.py check`.
- [ ] Verificar a integridade dos dados existentes.
- [ ] Validar a autenticação e os principais endpoints.
- [ ] Verificar a disponibilidade da API após o deploy.

Nunca execute comandos de demonstração, scripts destrutivos ou
testes automatizados diretamente no banco de produção.

Em caso de falha, interrompa a publicação e avalie a recuperação
com a equipe de infraestrutura.

## Verificação

```powershell
python manage.py check
python manage.py makemigrations --check --dry-run
python manage.py test --settings=config.test_settings
python manage.py spectacular --validate --file schema.yml
```

config.test_settings utiliza hash rápido apenas nos testes; nunca deve ser usado no servidor. Para ensaiar a conversão de dados em um PostgreSQL local vazio e descartável, configure esse banco e execute python scripts/validar_upgrade.py. O script recusa bancos que já tenham tabelas. A suíte também executa o mesmo cenário em SQLite em memória.
