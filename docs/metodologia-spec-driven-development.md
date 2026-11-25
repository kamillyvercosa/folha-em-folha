# Metodologia Spec Driven Development — Folha em Folha

## 1. Objetivo

O projeto será desenvolvido utilizando a metodologia **Spec Driven Development (SDD)**, na qual as especificações do sistema são definidas antes da implementação.

A ideia é transformar o briefing do **Folha em Folha** em documentos claros que orientem o desenvolvimento e diminuam erros durante a criação do sistema.

## 2. Etapas utilizadas

### 1. Briefing

Primeiro, são identificados o problema, os usuários, as funcionalidades e as regras do sistema.

O briefing serve como ponto de partida para entender o que o sistema precisa resolver na doação de livros didáticos entre estudantes.

### 2. Requirements

Os requisitos transformam o briefing em necessidades específicas do sistema.

Nessa etapa são definidos:

* O que cada usuário (visitante, doador e solicitante) pode fazer;
* Quais informações devem ser cadastradas;
* Quais regras devem ser respeitadas (como o limite de 3 solicitações abertas e o ciclo de status);
* O que acontece em cada situação.

### 3. Design

Depois dos requisitos, é definido como o sistema será apresentado ao usuário.

São planejados:

* Layout das telas;
* Cores e temas (`Papel`, `Jardim`, `Azul` e `Escuro`);
* Tipografia;
* Botões;
* Cards;
* Formulários e chat;
* Filtros;
* Navegação via hash;
* Responsividade.

### 4. Tasks

Os requisitos e o design são transformados em tarefas menores de desenvolvimento.

As tarefas são organizadas para facilitar a implementação e permitir que a equipe acompanhe o progresso.

### 5. Implementação

Após as especificações estarem definidas, o sistema é desenvolvido seguindo os documentos criados.

### 6. Validação

Por fim, verifica-se se o sistema realmente atende aos requisitos, às regras de negócio e ao design definido.

## 3. Fluxo do projeto

**Briefing → Requirements → Design → Tasks → Implementação → Validação**

Cada etapa serve como referência para a próxima, evitando que o desenvolvimento seja feito apenas com base em suposições.