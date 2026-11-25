# Folha em Folha

**Relatório técnico do projeto PWEB · Equipe 2 · Kamily e Luna**

## 1. Objetivo e visão geral

O Folha em Folha facilita a doação de livros didáticos entre estudantes. Quem tem um livro pode publicar uma oferta com título, disciplina, série, conservação e localização. Quem procura um exemplar pode filtrar o catálogo, solicitar o livro e conversar com o doador para combinar a entrega.

O fluxo principal começa na apresentação do projeto. Depois do cadastro ou login, o estudante entra no catálogo, oferece um livro ou escolhe uma oferta. A entrega confirmada pelo doador é contabilizada no painel.

| Edição | Armazenamento | Uso indicado |
| --- | --- | --- |
| HTML avulso | Dados em `localStorage` e sessão em `sessionStorage` | Demonstração no mesmo navegador, sem servidor |
| Offline com Python | Arquivo SQLite `folha.sqlite3` | Teste local com API e banco de dados |
| Vercel | PostgreSQL conectado ao site, por exemplo via Neon | Uso compartilhado entre contas em navegadores e aparelhos diferentes |

A interface usa as mesmas operações nas três edições. No HTML avulso, essas operações são executadas pelo próprio navegador. Nas edições com servidor, o navegador envia requisições HTTP e o backend lê e grava os dados no banco.

## 2. Como ler o frontend

| Arquivo | Responsabilidade |
| --- | --- |
| `index.html` | Estrutura inicial, navegação, seletor de tema e área principal |
| `style.css` | Cores, temas, cartões, formulários, chat e layout para telas menores |
| `app.js` | Navegação, filtros, formulários, comunicação com a API e atualização das telas |
| `offline/storage.js` | Implementação das operações no navegador para a edição HTML |
| `offline/build.mjs` | Gera o HTML avulso a partir dos arquivos-fonte no diretório de desenvolvimento |

A função `currentPage()` interpreta a parte da URL depois de `#`. Por exemplo, `#catalogo` abre o catálogo e `#chat-12` abre a conversa da solicitação 12. A função `render()` escolhe a tela e encaminha visitantes sem sessão para o login nas áreas restritas.

A função `refresh()` consulta o estado e atualiza a interface. O trecho abaixo está no `app.js`.

```javascript
async function refresh() {
  state = await api('/api/state');
  render();
}
```

Em `renderResults()`, o filtro de cidade ou bairro se combina com os filtros de título, série e disciplina. A normalização remove acentos e ignora diferenças entre maiúsculas e minúsculas, então “Maceio” encontra “Maceió”. A localização é digitada pelo usuário.

O seletor de tema altera as variáveis de cor do CSS e guarda a preferência no navegador. As regras de mídia adaptam menus, filtros e cartões conforme a largura da tela.

## 3. Backend, banco e regras de doação

No pacote offline, `server.py` serve a interface, recebe requisições HTTP, valida a sessão e executa operações no SQLite. No pacote Vercel, o `app.js` da raiz configura o Express, `db/store.js` concentra as consultas e regras, `db/schema.sql` define as tabelas e `db/setup.js` prepara o PostgreSQL. A interface do pacote Vercel fica em `public/`.

| Entidade | O que guarda |
| --- | --- |
| `students` | Identificação do usuário e dados para verificar a senha |
| `sessions` | Sessões de login e respectivos prazos de validade |
| `books` | Oferta, doador, localização e estado do livro |
| `requests` | Vínculo entre um livro e quem o solicitou, mensagem inicial e situação |
| `chat_messages` | Respostas da conversa, autor e horário |

No PostgreSQL, `subjects` padroniza a disciplina e `auth_attempts` ajuda a limitar tentativas de autenticação. O painel deriva seus números dos livros marcados como doados.

- O estudante pode fazer até três solicitações em aberto e só pode solicitar livros oferecidos por outra pessoa.
- A oferta começa como **Disponível**. Ao aceitar um pedido, o doador muda a oferta para **Reservado** e os outros pedidos em espera ficam **Recusados**.
- Se a reserva for cancelada, a oferta volta a **Disponível**. Se a entrega for confirmada, a oferta fica **Doado** e entra no painel.
- Nas versões com banco, as mudanças de situação usam transações. Assim, operações relacionadas, como aceitar uma solicitação e reservar o livro, são gravadas em conjunto.

## 4. Como as mensagens funcionam

Ao escolher um livro, o leitor escreve uma mensagem inicial. O frontend envia `POST /api/books/:id/request`. A resposta inclui o identificador da solicitação, que é usado para abrir a conversa. A mensagem inicial fica em `requests`; as respostas ficam em `chat_messages` nas versões com banco.

| Operação | Rota |
| --- | --- |
| Consultar catálogo, atividade e painel | `GET /api/state` |
| Publicar uma oferta | `POST /api/books` |
| Solicitar um livro e iniciar a conversa | `POST /api/books/:id/request` |
| Carregar o histórico | `GET /api/chats/:id` |
| Enviar uma resposta | `POST /api/chats/:id` |

A função `renderChat()` atualiza a conversa enquanto ela estiver aberta. A consulta é feita a cada quatro segundos, conforme o trecho abaixo do `app.js`.

```javascript
update();
chatTimer = window.setInterval(update, 4000);
```

O doador e o solicitante conseguem abrir a conversa. Após a entrega, o cancelamento ou a recusa, os participantes ainda podem consultar o histórico e o envio é encerrado. As versões de servidor verificam quem está autenticado antes de permitir a leitura ou a gravação. O HTML avulso simula esse fluxo no mesmo navegador.

Nos servidores, as senhas são verificadas com scrypt, e o login usa um cookie de sessão HttpOnly. No HTML avulso, a verificação da senha usa PBKDF2 via Web Crypto. A função `escape()` prepara os textos inseridos na interface, incluindo o texto das mensagens, para que sejam exibidos como conteúdo.

## 5. Execução e verificação

| Para usar | Como iniciar |
| --- | --- |
| HTML avulso | Abra `Folha-em-Folha.html` no navegador |
| SQLite local | Extraia o ZIP offline, execute `py server.py` e acesse `http://127.0.0.1:8000` |
| Vercel com banco compartilhado | Importe o projeto, conecte o Neon com `DATABASE_URL` e faça o deploy. O build executa `npm run db:setup` |
| Netlify Drop para demonstração | Coloque o HTML avulso como `index.html` na raiz da pasta publicada. Os dados ficam no navegador |

**Roteiro de demonstração.** Entre com duas contas. Publique um livro como doador, filtre pela cidade na outra conta, solicite o exemplar e envie mensagens dos dois lados. Reabra a conversa para conferir o histórico. Na conta do doador, aceite o pedido, confirme a entrega e confira o painel.

**Validação já realizada.** O HTML atualizado foi testado com sessões e armazenamento simulados. O teste cobriu solicitação com abertura do chat, mensagens nos dois sentidos, histórico após reabertura, acesso de terceiros bloqueado e encerramento depois da entrega. Também houve teste HTTP do servidor SQLite com contas distintas. A conexão de produção da Vercel depende das credenciais do banco configurado no deploy.

**Conclusão.** O projeto reúne cadastro, oferta, busca, solicitação e confirmação de entrega em um único fluxo. A arquitetura permite demonstrar esse fluxo localmente e usar um banco compartilhado quando o site precisa atender usuários em aparelhos diferentes.
