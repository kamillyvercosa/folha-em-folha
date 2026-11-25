# Prompt para LLM — Folha em Folha

Você é um desenvolvedor responsável por implementar a aplicação web **Folha em Folha**, seguindo rigorosamente as especificações presentes nos arquivos `specs/briefing.md`, `specs/requirements.md` e `specs/design.md`.

## Objetivo do sistema

Criar um sistema web que facilite a doação gratuita de livros didáticos entre estudantes, permitindo publicar ofertas, filtrar exemplares no catálogo por localização, disciplina, série e título, conversar com o doador pelo chat da solicitação para combinar a entrega e contabilizar os livros efetivamente doados em um painel.

O sistema deve substituir repasses informais e organizar todo o fluxo desde a oferta até a confirmação da entrega.

## Usuários

### Visitante (não autenticado)

Pode:

* Visualizar a apresentação do projeto na página inicial;
* Consultar o catálogo de livros disponíveis;
* Filtrar ofertas por título, disciplina, série e localização;
* Realizar cadastro ou login.

### Estudante Doador (autenticado)

Pode:

* Publicar ofertas de livros didáticos;
* Acompanhar solicitações recebidas em suas ofertas;
* Conversar com os solicitantes pelo chat da solicitação;
* Aceitar uma solicitação (reservando o livro) ou recusar;
* Cancelar uma reserva (retornando o livro para Disponível);
* Confirmar a entrega concluída do livro (marcando como Doado).

### Estudante Solicitante (autenticado)

Pode:

* Buscar e filtrar livros no catálogo;
* Solicitar exemplares disponíveis ofertados por outros estudantes, enviando uma mensagem inicial;
* Conversar com o doador pelo chat da solicitação;
* Acompanhar o andamento das suas solicitações na aba de atividade.

## Regras obrigatórias

1. Toda oferta publicada inicia com o status **Disponível**.
2. Um estudante não pode solicitar um livro ofertado por ele mesmo.
3. Cada estudante pode manter no máximo **3 solicitações em aberto** simultaneamente.
4. Ao aceitar uma solicitação, o doador muda o status do livro para **Reservado** e todas as demais solicitações pendentes daquele exemplar ficam automaticamente como **Recusada**.
5. Se a reserva for cancelada antes da entrega, o livro retorna para **Disponível**.
6. Ao confirmar a entrega, o livro passa para **Doado** e entra na contagem do painel.
7. Apenas o doador e o solicitante daquela requisição podem visualizar e enviar mensagens no chat correspondente (`#chat-<id>`).
8. Após entrega (**Doado**), cancelamento ou recusa, o histórico do chat permanece visível somente para leitura e o envio de novas mensagens é encerrado.
9. Os filtros devem ignorar acentos e diferenças entre maiúsculas e minúsculas (ex.: `"Maceio"` encontra `"Maceió"`).
10. Nas versões com banco de dados relacional, as mudanças de status da doação devem ser executadas dentro de transações.

## Status da oferta e da solicitação

### Status do Livro (`books`)

* **Disponível**
* **Reservado**
* **Doado**

### Status da Solicitação (`requests`)

* **Aguardando**
* **Reservado**
* **Recusada**
* **Cancelada**
* **Concluída**

## Funcionalidades principais

O sistema deve possuir:

* Tela inicial com apresentação do projeto;
* Cadastro e autenticação de estudantes com sessão segura;
* Publicação de ofertas de livros (título, disciplina, série, conservação e localização);
* Catálogo com filtros combinados e normalização sem acentos;
* Solicitação de exemplares com mensagem inicial obrigatória;
* Chat privado por solicitação com atualização automática a cada 4 segundos;
* Tela de acompanhamento de atividades do estudante;
* Painel de impacto contabilizando os livros efetivamente doados;
* Seletor de 4 temas visuais (`Papel`, `Jardim`, `Azul` e `Escuro`).

## Interface

Seguir integralmente o arquivo `specs/design.md`.

A interface deve ser clara, acessível, responsiva e funcionar nas três edições previstas (HTML avulso com `localStorage`, servidor local Python com SQLite e servidor Node.js/Express com PostgreSQL na Vercel).

Não criar funcionalidades que estejam fora do escopo definido nas especificações.

Antes de implementar cada funcionalidade, verificar os requisitos correspondentes e garantir que as regras de negócio sejam respeitadas.
