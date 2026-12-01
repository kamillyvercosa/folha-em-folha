# Folha em Folha

## Como executar com servidor local (Node.js)

1. Abra o terminal na pasta `funcional/`.
2. Execute `node server.js`.
3. Abra [http://127.0.0.1:8000](http://127.0.0.1:8000) no navegador.

O servidor usa apenas módulos nativos do Node.js (`node:http`, `node:fs`, `node:path`, `node:crypto`) e persiste os dados no arquivo local `folha-db.json` na pasta do projeto. O catálogo começa vazio e todas as contas conectadas ao mesmo servidor compartilham essa base. Para mudar a porta, execute `node server.js --port 8080`.

## Como demonstrar

1. Crie uma conta de aluno e publique um livro com título, série, disciplina e estado de conservação.
2. Em outro perfil do navegador, crie uma segunda conta e solicite o livro com uma mensagem. Uma terceira conta permite demonstrar a fila.
3. Na conta do doador, abra **Minha atividade**. Confira a ordem de chegada e escolha qual pedido aceitar. Os demais pedidos aguardando passam para **Recusada**.
4. Use **Cancelar reserva** para devolver o livro ao catálogo ou **Confirmar entrega** após a entrega. O **Painel de doações** contabiliza a entrega confirmada por série e disciplina.

## Catálogo e conversas

Na página inicial, acesse o catálogo para entrar ou criar uma conta. No catálogo, a localização por cidade ou bairro é o primeiro filtro. Escolher um livro abre uma solicitação e uma conversa privada entre o leitor e o doador.

Abra o `index.html` ou `Folha-em-Folha.html` para demonstração local no navegador sem servidor (usando `localStorage` e `sessionStorage`). Use `server.js` para gravar no arquivo `folha-db.json` e permitir o acesso entre diferentes abas ou perfis conectados ao servidor.