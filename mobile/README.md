# 🏫 Sistema de Ensalamento - UNINASSAU

## Conexão com a API Django

Copie `.env.example` para `.env` e defina `EXPO_PUBLIC_API_URL` com a URL
da API, incluindo `/api`. Em um aparelho físico, use um endereço acessível
pela rede do aparelho. Em produção, use a URL HTTPS do backend publicado.

Execute `npm ci` e `npm start`. Entre com um usuário Django com perfil
`PROFESSOR` vinculado a um cadastro de professor. As contas de demonstração
podem ser criadas em um ambiente local com `python manage.py criar_usuarios_teste`.
Login, aulas, salas livres, solicitações e avisos usam essa API. Os tokens
ficam em memória durante a sessão. As variáveis Supabase são opcionais e
servem somente às telas existentes de recuperação de senha.

![Mobile App](https://img.shields.io/badge/Plataforma-Mobile-blue?style=for-the-badge)
![UNINASSAU](https://img.shields.io/badge/Projeto-Acad%C3%Aamico-orange?style=for-the-badge)

## 📌 Sobre o Projeto

O **Sistema de Ensalamento UNINASSAU** é uma aplicação mobile desenvolvida para simplificar e otimizar a rotina de professores e alunos no campus. 

O foco principal do aplicativo é prover aos **professores** uma consulta rápida e prática aos seus **horários de aula** e às **salas exatas** onde lecionarão em cada dia. Dessa forma, reduz-se o tempo de deslocamento e elimina-se a dúvida na localização de turmas e blocos.

### Key Features (Funcionalidades Principais)
- 📅 **Consulta de Horários:** Visualização clara das grades de aulas por dia/turno.
- 📍 **Mapeamento de Salas:** Localização rápida da sala e bloco designados para cada aula.
- 👨‍🏫 **Visão do Docente:** Painel focado na produtividade e rotina do professor.
- 🎓 **Área do Aluno:** Suporte a informações e fluxos direcionados aos estudantes.

---

## 👥 Equipe e Divisão de Funções

Abaixo estão os integrantes do grupo e suas respectivas áreas de atuação na construção da plataforma:

| Função / Equipe | Integrante(s) | Atribuições |
| :--- | :--- | :--- |
| **Gerente Front Mobile** | • Marcus *(Dev)* | Liderança do desenvolvimento front-end mobile e arquitetura do app. |
| **No-Code** | • Gabriel<br>• Kaio | Prototipagem, automação e desenvolvimento via ferramentas No-Code. |
| **Dev Alunos** | • João M.<br>• Gabriel Rodrigues | Desenvolvimento das telas, fluxos e funcionalidades focadas no aluno. |
| **Dev Professor** | • *A definir* | Implementação das regras de negócio e interfaces focadas nos docentes. |
| **Design (UX/UI)** | • Guilherme<br>• Matheus | Criação dos protótipos de baixa/alta fidelidade e guia de estilo visual. |

---

## 🛠️ Tecnologias Utilizadas

*(Adicione aqui as tecnologias utilizadas no projeto)*
- Framework Mobile: 
- Ferramentas No-Code: 
- UI/UX Design: Figma

---

## 📄 Licença

Este projeto é de caráter estritamente acadêmico desenvolvido para a faculdade **UNINASSAU**.
