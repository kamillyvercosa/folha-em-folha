# Briefing — Folha em Folha

**Equipe:** 2 — Kamily e Luna

## 1. Contexto

Ao final de cada ano ou período letivo, muitos estudantes acumulam livros didáticos em bom estado sem saber onde ou para quem repassá-los. Paralelamente, outros estudantes enfrentam custos elevados ou dificuldades logísticas para adquirir esses mesmos exemplares para a série seguinte.

Atualmente, as tentativas de repasse acontecem de forma improvisada em grupos de mensagens ou avisos informais, sem organização por disciplina, série ou localização, o que dificulta a busca e faz com que ofertas e solicitações se percam rapidamente.

## 2. Problema

Não existe uma vitrine organizada e centralizada de livros didáticos disponíveis para doação gratuita entre estudantes, nem um fluxo claro que controle quem solicitou cada exemplar, o status da reserva e a confirmação da entrega.

## 3. Objetivo

Criar uma aplicação web que centralize a oferta e a busca de livros didáticos gratuitos entre estudantes, permita filtrar exemplares por título, disciplina, série e localização, ofereça um canal privado de conversa para combinar a entrega e contabilize os livros efetivamente doados em um painel.

## 4. Atores

### Visitante (não autenticado)

Responsável por:

* Visualizar a apresentação institucional do projeto na tela inicial;
* Consultar o catálogo público de livros disponíveis;
* Filtrar ofertas por título, disciplina, série e localização;
* Realizar cadastro ou login para interagir com ofertas.

### Estudante Doador (autenticado)

Responsável por:

* Publicar ofertas de livros didáticos;
* Acompanhar solicitações recebidas em seus livros;
* Conversar com os solicitantes pelo chat da solicitação;
* Aceitar uma solicitação (reservando o livro) ou recusar;
* Cancelar uma reserva (devolvendo o livro ao catálogo);
* Confirmar a entrega concluída do livro.

### Estudante Solicitante (autenticado)

Responsável por:

* Buscar e filtrar livros no catálogo;
* Solicitar livros disponíveis de outros estudantes enviando uma mensagem inicial;
* Conversar com o doador pelo chat da solicitação para combinar local e horário de entrega;
* Acompanhar o andamento das suas solicitações na aba de atividade.

## 5. Entidades principais

* **Estudante (`students`):** usuário cadastrado na plataforma, capaz de atuar tanto como doador quanto como solicitante.
* **Sessão (`sessions`):** registro de autenticação ativa do estudante com prazo de validade.
* **Livro (`books`):** exemplar didático ofertado, contendo título, disciplina, série, estado de conservação, localização e status.
* **Solicitação (`requests`):** vínculo entre um livro e um estudante interessado, acompanhado da mensagem inicial e da situação atual.
* **Mensagem de Chat (`chat_messages`):** mensagens trocadas entre doador e solicitante dentro de uma solicitação específica.

## 6. Funcionalidades

### Apresentação e Autenticação

* Tela inicial com apresentação do projeto e fluxo de uso;
* Cadastro de novos estudantes;
* Login e encerramento de sessão (logout);
* Redirecionamento automático para login ao tentar acessar rotas restritas sem sessão.

### Publicação e Catálogo de Livros

* Formulário de cadastro de oferta com título, disciplina, série, estado de conservação e localização;
* Catálogo com listagem dos exemplares disponíveis;
* Filtros combinados por título, disciplina, série e localização (cidade/bairro);
* Normalização textual nos filtros (ignora maiúsculas/minúsculas e acentos).

### Solicitações e Ciclo de Doação

* Envio de solicitação com mensagem inicial obrigatória;
* Controle de limite de até 3 solicitações em aberto por estudante;
* Bloqueio de auto-solicitação (o doador não pode solicitar o próprio livro);
* Aceite de solicitação com reserva automática do exemplar e recusa automática das demais solicitações pendentes;
* Cancelamento de reserva com retorno do livro para **Disponível**;
* Confirmação de entrega alterando o livro para **Doado**.

### Chat da Solicitação

* Conversa privada aberta automaticamente após a solicitação (`#chat-<id>`);
* Atualização automática das mensagens a cada 4 segundos enquanto a tela estiver aberta;
* Acesso restrito exclusivamente ao doador do livro e ao autor da solicitação;
* Histórico mantido para leitura após encerramento (entrega, cancelamento ou recusa), com bloqueio de novos envios.

### Painel e Personalização

* Painel consolidado contabilizando os livros efetivamente marcados como **Doado**;
* Seletor de temas visuais (`Papel`, `Jardim`, `Azul` e `Escuro`) com persistência no navegador.

## 7. Regras de negócio

1. Toda oferta publicada inicia com o status **Disponível**.
2. Um estudante não pode solicitar um livro ofertado por ele mesmo.
3. Cada estudante pode manter no máximo **3 solicitações em aberto** simultaneamente.
4. Ao aceitar uma solicitação, o doador muda o status do livro para **Reservado** e todas as outras solicitações pendentes daquele exemplar passam automaticamente para **Recusada**.
5. Se a reserva for cancelada, o status do livro retorna para **Disponível**.
6. Ao confirmar a entrega, o status do livro passa para **Doado** e passa a ser contabilizado no painel.
7. Apenas o doador e o solicitante daquela requisição podem visualizar e enviar mensagens no chat correspondente.
8. Após o livro ser marcado como **Doado**, ou após o cancelamento/recusa da solicitação, o histórico do chat permanece visível somente para leitura e o envio de novas mensagens é encerrado.
9. O filtro de localização e busca deve ignorar acentos e diferenças entre letras maiúsculas e minúsculas (ex.: `"Maceio"` encontra `"Maceió"`).
10. Nas versões com banco de dados relacional, as transições de status da doação devem ser executadas dentro de transações atômicas.

## 8. Atributos da oferta de livro

| Campo        | Descrição                                                   |
| ------------ | ----------------------------------------------------------- |
| Título       | Nome completo do livro didático ou coleção                  |
| Disciplina   | Matéria escolar correspondente (ex.: Matemática, História)  |
| Série        | Ano ou etapa escolar (ex.: 1º ano EM, 9º ano EF)            |
| Conservação  | Estado físico do exemplar (ex.: Novo, Bom estado, Marcas de uso) |
| Localização  | Cidade e/ou bairro digitados pelo doador para retirada      |
| Status       | Situação atual da oferta (`Disponível`, `Reservado`, `Doado`) |

## 9. Status da oferta e da solicitação

### Status do Livro (`books`)

* **Disponível:** livro publicado e aberto para receber solicitações;
* **Reservado:** solicitação aceita pelo doador, aguardando retirada/entrega;
* **Doado:** entrega confirmada pelo doador e contabilizada no painel.

### Status da Solicitação (`requests`)

* **Aguardando:** solicitação enviada pelo interessado, aguardando resposta do doador;
* **Aceita / Reservado:** solicitação escolhida pelo doador para entrega;
* **Recusada:** solicitação negada pelo doador ou recusada automaticamente quando outro pedido foi aceito;
* **Cancelada:** solicitação ou reserva cancelada antes da entrega;
* **Concluída:** entrega confirmada pelo doador.

## 10. Edições de execução

* **HTML avulso (`Folha-em-Folha.html`):** dados armazenados em `localStorage` e sessão em `sessionStorage`, ideal para demonstração local sem servidor;
* **Offline com Python (`server.py`):** servidor HTTP local integrado ao banco SQLite (`folha.sqlite3`);
* **Vercel (`app.js` + `db/`):** aplicação Node.js/Express conectada a banco PostgreSQL compartilhado (ex.: Neon) para acesso multiusuário entre aparelhos diferentes.

## 11. Fora do escopo

O sistema não terá:

* Venda, cobrança ou intermediação financeira entre estudantes;
* Cálculo de frete ou integração com transportadoras/Correios;
* Sistema de avaliação por estrelas ou reputação pública de usuários;
* Upload e hospedagem de arquivos pesados ou leitura automática de ISBN por câmera;
* Chat em grupo ou fórum público aberto;
* Notificações por SMS ou envio de e-mails transacionais externos.