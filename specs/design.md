# Design — Folha em Folha

## 1. API

A API é responsável por centralizar as regras de negócio, validar sessões e fornecer ao front-end o estado atualizado do catálogo, das solicitações, do chat e do painel.

Nas edições com servidor (`server.py` em Python/SQLite e `app.js` + `db/store.js` em Node.js/PostgreSQL), a comunicação ocorre via requisições HTTP em JSON. Na edição HTML avulso (`offline/storage.js`), a função `offlineApi()` reproduz exatamente os mesmos contratos utilizando `localStorage` e `sessionStorage`.

### 1.1 Dados do estado global (`GET /api/state`)

A API deve fornecer:

* Dados do estudante autenticado (ou `null` se visitante);
* Lista de livros cadastrados no catálogo com título, disciplina, série, conservação, localização, doador e status;
* Lista de solicitações enviadas e recebidas pelo estudante autenticado;
* Indicadores consolidados do painel (total de livros doados, livros disponíveis e livros reservados);
* Lista de disciplinas padronizadas.

### 1.2 Dados da oferta de livro (`POST /api/books`)

Para publicar um novo exemplar, o front-end envia e a API valida:

* Título;
* Disciplina;
* Série;
* Estado de conservação;
* Localização (cidade/bairro).

### 1.3 Dados da solicitação (`POST /api/books/:id/request`)

Ao solicitar um livro disponível, o front-end envia:

* Identificador do livro (`:id`);
* Mensagem inicial obrigatória para o doador.

A API valida o limite de 3 solicitações abertas, impede auto-solicitação e retorna o identificador da solicitação criada (`requestId`) para abrir `#chat-<id>`.

### 1.4 Dados do chat (`GET /api/chats/:id` e `POST /api/chats/:id`)

Ao abrir ou atualizar uma conversa, a API fornece:

* Identificador da solicitação e situação atual (`Aguardando`, `Reservado`, `Concluída`, `Recusada`, `Cancelada`);
* Dados básicos do livro vinculado;
* Identificação do doador e do solicitante;
* Mensagem inicial da solicitação;
* Lista cronológica de mensagens (`chat_messages`) com autor, texto e horário;
* Indicador booleano informando se o envio de novas mensagens ainda está ativo.

## 2. API → Front-end

Os dados retornados pela API são armazenados na variável global `state` através da função `refresh()` e renderizados dinamicamente pela função `render()`.

### Exemplo de fluxo e payload

Ao consultar `GET /api/state`, a API retorna uma estrutura consolidada:

```json
{
  "user": {
    "id": 2,
    "name": "Luna"
  },
  "books": [
    {
      "id": 14,
      "title": "Matemática: Contexto & Aplicações - Vol. 1",
      "subject": "Matemática",
      "grade": "1º ano EM",
      "condition": "Bom estado",
      "location": "Maceió - Farol",
      "status": "Disponível",
      "donorName": "Kamily"
    }
  ],
  "panel": {
    "donatedCount": 12,
    "availableCount": 8,
    "reservedCount": 3
  }
}