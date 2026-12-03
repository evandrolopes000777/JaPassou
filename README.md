# 🚌 JáPassou? — Sistema de Transporte Estudantil

O **JáPassou?** é uma aplicação web responsiva voltada para a consulta e o monitoramento em tempo real do transporte de estudantes do IFBA. A solução foi concebida para substituir a dependência de informações informais ("boca a boca") por dados centralizados de rastreamento de ônibus, itinerários e horários previstos, garantindo previsibilidade e segurança aos alunos no ponto de embarque.

---

## 📌 Visão Geral e Declaração do Problema

### O Problema
Atualmente, a comunicação sobre o transporte estudantil ocorre de maneira descentralizada e informal. Os estudantes enfrentam a incerteza constante nos pontos de ônibus, dependendo do boca a boca ou de grupos de mensagens para saber se o veículo já passou, se está atrasado ou qual o seu trajeto.

### A Solução
O **JáPassou?** ataca diretamente a falha de comunicação ao oferecer uma **plataforma centralizada com rastreamento contínuo**. Projetado com uma abordagem **Mobile-First** e suporte a **Progressive Web App (PWA)**, o sistema permite que o estudante acesse as informações diretamente pelo celular, com interface leve e otimizada para redes móveis de internet.

---

## 👥 Perfis de Usuários (Atores do Sistema)

A aplicação atende quatro perfis de acessos distintos:

1. **👑 Administrador (Admin):** Possui acesso total para cadastrar e gerenciar frotas, motoristas e rotas, publicar avisos no mural e emitir relatórios operacionais.
2. **轨 Motorista:** Responsável por acionar o "Início de Trajeto", sinalizar ocorrências ou atrasos em tempo real e encerrar a viagem.
3. **🎓 Usuário Logado (Aluno):** Acompanha os ônibus em tempo real no mapa, salva rotas favoritas, recebe alertas de aproximação do veículo, envia sugestões e avalia as viagens.
4. **👤 Usuário Não Logado (Visitante):** Possui acesso livre para consultar o mural de avisos, pesquisar linhas por instituição de ensino e rastrear ônibus no mapa sem necessidade de cadastro.

---

## 🚀 Funcionalidades Principais

* **📍 Rastreamento em Tempo Real:** Visualização no mapa dos veículos em circulação, seus itinerários e pontos de parada.
* **⭐ Rotas Favoritas:** Acesso rápido na aba de perfil para consultar linhas salvas e receber alertas configurados.
* **🔔 Notificação de Chegada:** Alertas automáticos quando o ônibus de uma rota favoritada estiver próximo ao ponto de embarque do aluno.
* **📢 Mural de Avisos:** Exibição cronológica de comunicados importantes, alterações de itinerário ou imprevistos reportados pela administração e motoristas.
* **🚦 Gestão de Trajeto pelo Motorista:** Controles simplificados para alterar o status da viagem ("ainda não saiu", "em circulação", "atrasado" e "encerrado").

---

## 🛠️ Arquitetura Técnica e Relação com Sistemas Operacionais

### Stack Tecnológica
* **Front-end:** HTML5, CSS3 puro e JavaScript ES6 nativo (scripts em IIFE, sem framework), em `assets/`.
* **Back-end:** API REST em Java 25 / Spring Boot 4 (repositório `JaPassou-BackEnd`), PostgreSQL (Supabase) e autenticação stateless por JWT.
* **Integração:** `fetch` com `Authorization: Bearer <token>`; URL base `http://localhost:8080`. Token em `sessionStorage["japassou:token"]` e usuário em `sessionStorage["japassou:usuario"]`. O back-end libera CORS para `localhost:5500` e `127.0.0.1:5500` (rode o front com Live Server).

### Telas integradas ao back-end
| Funcionalidade | Telas / scripts | Endpoints |
| --- | --- | --- |
| Login e cadastro | `login`, `cadastro` | `POST /auth/login`, `POST /api/estudantes` |
| Recuperar senha | `recuperar-senha*` | `POST /auth/esqueci-senha`, `POST /auth/redefinir-senha` |
| Alterar senha | `alterar-senha` | `POST /auth/alterar-senha` |
| Editar perfil | `editar-perfil` | `GET`/`PUT /api/perfil` |
| Rotina semanal | `minhas-rotas`, `alterar-dia` (`api-rotina.js`) | `/api/rotina-semanal/**`, `GET /api/rotas` |
| Sugestões | `nova-sugestao`, `sugestoes-comunidade` (`api-sugestoes.js`) | `/api/sugestoes`, `PUT`/`DELETE /api/sugestoes/{id}/voto` |
| Perfil | `tela-perfil` | `GET /api/perfil` |
| Início | `home` | `GET /api/perfil`, `GET /api/rotina-semanal`, `GET /api/rotas/{id}`, `GET /api/notificacoes` |
| Rotas | `tela-busca` | `GET /api/rotas?instituicaoEnsinoId=` |
| Mapa da rota | `tela-acompanhamento` | `GET /api/rotas/{id}` (Leaflet + OpenStreetMap: paradas numeradas e linha do trajeto; sem posição do ônibus em tempo real ainda) |
| Notificações | `notificacoes` | `GET /api/notificacoes` |

Sessão expirada (`401`/`403` sem corpo) redireciona para o login; erros de regra de negócio (`400`) mostram a `mensagem` devolvida pela API.

### Suporte e Recursos de Sistemas Operacionais
A aplicação se conecta diretamente aos serviços do Sistema Operacional no servidor e no cliente para manter alta performance:
* **Gerenciamento de Processos e Multithreading:** Escalonamento de threads paralelas no servidor para suportar acessos simultâneos nos horários de pico escolar sem travamentos.
* **Gerenciamento de Memória e Sockets (Rede):** Alocação dinâmica de buffers na memória RAM e suporte a chamadas de sistema/sockets (TCP/IP e WebSockets) para atualização dinâmica de coordenadas.
* **Segurança e E/S:** Criptografia de dados via HTTPS, hash unidirecional para senhas e bloqueio de arquivos durante acessos concorrentes no banco de dados.

---

## 📂 Estrutura do Projeto e Divisão da Equipe (Seção 3.6 do SLA)

A organização das pastas e os responsáveis por módulo seguem o planejamento de engenharia do grupo:

```text
JaPassou/
├── *.html                  # login, cadastro, home, tela-busca, tela-acompanhamento, tela-perfil,
│                           # alterar-senha, editar-perfil, minhas-rotas, alterar-dia, notificacoes,
│                           # nova-sugestao, sugestoes-comunidade, recuperar-senha*
└── assets/
    ├── css/                # estilos por tela
    ├── icon/ · images/
    └── js/                 # um script por tela + api-rotina.js e api-sugestoes.js (módulos de API)
```

### Integrantes do Projeto (IFBA Campus Irecê)
* **Anriu Oliveira dos Santos:** Estrutura, Configurações, Preferências e Deploy.
* **Davi:** Modelagem de Banco de Dados, Mocks e Services de Dados.
* **Evandro Lopes Barbosa:** Design de Interface, CSS Base e Página Home.
* **Júllia Maria de Freitas Silva:** Scrum Master, Garantia de Qualidade (QA), Notificações e Documentação.
* **Nayelen dos Santos Menezes:** Barra de Navegação, Interface de Rotas e Testes.

---

## ⚡ Como Executar o Projeto

1. Clone ou baixe este repositório em sua máquina.
2. Abra a pasta do projeto no **VS Code**.
3. Execute a aplicação utilizando a extensão **Live Server** a partir do arquivo `index.html` ou `home.html`.
4. Para alternar entre o modo offline (dados simulados) e a conexão real com o banco de dados em nuvem, altere a variável `USAR_MOCK` no arquivo `js/config.js`.

---

## 🔀 Fluxo Git e Organização do Trabalho

1. **Branch Principal (`main`):** Protegida contra commits diretos. Alterações somente via Pull Request (PR) aprovado por pelo menos 1 integrante.
2. **Nomenclatura de Branches:** Padrão `<nome>/<codigo-do-card>` (ex: `evandro/S1-04-css-base`).
3. **Duplas de Code Review:**
   * Front-end: Nayelen ↔ Evandro
   * Dados & Infraestrutura: Anriu ↔ Davi
   * QA & Docs: Júllia (revisados pelo responsável do módulo)
