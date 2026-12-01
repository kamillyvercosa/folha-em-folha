# Requirements — Folha em Folha

## 1. Requisitos Funcionais

### RF01 — Cadastro de estudante

O sistema deve permitir que novos usuários criem uma conta informando seus dados de identificação e senha.

### RF02 — Autenticação e login

O sistema deve autenticar estudantes cadastrados, validando suas credenciais e iniciando uma sessão ativa.

### RF03 — Encerramento de sessão (Logout)

O sistema deve permitir que o estudante autenticado encerre sua sessão a qualquer momento.

### RF04 — Controle de acesso às rotas restritas

O sistema deve verificar a sessão ativa na função `render()` e encaminhar visitantes não autenticados para a tela de login ao tentarem acessar áreas restritas (ofertar, atividade, painel e chat).

### RF05 — Tela de apresentação do projeto

O sistema deve apresentar uma página inicial (`#inicio`) explicando o objetivo do Folha em Folha e direcionando o usuário para o catálogo ou cadastro.

### RF06 — Publicação de oferta de livro

O sistema deve permitir que o estudante autenticado cadastre uma oferta de livro informando:

- Título;
- Disciplina;
- Série;
- Estado de conservação;
- Localização (cidade/bairro).

### RF07 — Listagem do catálogo

O sistema deve exibir os livros cadastrados no catálogo (`#catalogo`), apresentando suas informações principais, localização e situação atual.

### RF08 — Filtros combinados no catálogo

O sistema deve permitir filtrar os resultados do catálogo combinando simultaneamente:

- Título;
- Disciplina;
- Série;
- Localização (cidade ou bairro).

### RF09 — Normalização na busca textual

O sistema deve normalizar os termos digitados nos filtros (removendo acentos e ignorando diferenças entre maiúsculas e minúsculas), garantindo que buscas como `"Maceio"` encontrem registros cadastrados como `"Maceió"`.

### RF10 — Persistência da preferência de localização

O sistema deve memorizar no navegador (`localStorage`) a última localização filtrada pelo usuário para facilitar buscas recorrentes.

### RF11 — Solicitação de livro

O sistema deve permitir que um estudante autenticado solicite um exemplar **Disponível** ofertado por outro usuário, exigindo o preenchimento de uma mensagem inicial.

### RF12 — Bloqueio de auto-solicitação

O sistema deve impedir que um estudante solicite um livro que foi publicado por ele mesmo.

### RF13 — Limite de solicitações em aberto

O sistema deve permitir que cada estudante mantenha no máximo **3 solicitações em aberto** simultaneamente.

### RF14 — Aceite de solicitação e reserva do livro

O sistema deve permitir que o doador aceite uma solicitação pendente, alterando automaticamente o status do livro para **Reservado** e marcando todas as demais solicitações pendentes daquele exemplar como **Recusada**.

### RF15 — Cancelamento de reserva

O sistema deve permitir o cancelamento de uma reserva antes da entrega, retornando o status do livro para **Disponível** para que outros estudantes possam solicitá-lo.

### RF16 — Confirmação de entrega

O sistema deve permitir que o doador confirme que o livro foi entregue ao solicitante, alterando o status da oferta para **Doado**.

### RF17 — Chat privado por solicitação

Ao enviar uma solicitação (`POST /api/books/:id/request`), o sistema deve criar uma conversa vinculada ao identificador da solicitação (`#chat-<id>`) e abrir a tela de chat.

### RF18 — Envio e atualização de mensagens no chat

O sistema deve permitir que o doador e o solicitante enviem mensagens na conversa (`POST /api/chats/:id`) e atualize automaticamente o histórico (`GET /api/chats/:id`) a cada **4 segundos** enquanto a tela estiver aberta.

### RF19 — Controle de acesso ao chat

O sistema deve permitir a leitura e o envio de mensagens exclusivamente ao doador do livro e ao estudante que realizou a solicitação, bloqueando o acesso de terceiros.

### RF20 — Encerramento do chat após conclusão ou cancelamento

Após o livro ser marcado como **Doado**, ou após o cancelamento ou recusa da solicitação, o sistema deve manter o histórico visível para consulta dos participantes, mas encerrar e bloquear o envio de novas mensagens.

### RF21 — Acompanhamento de atividades do usuário

O sistema deve disponibilizar uma visão de atividade (`#atividade`) onde o estudante acompanha os livros que ofertou, as solicitações recebidas e os pedidos que realizou.

### RF22 — Painel de impacto

O sistema deve apresentar um painel (`#painel`) que contabiliza e exibe os indicadores derivados dos livros marcados como **Doado**.

### RF23 — Seletor de temas visuais

O sistema deve oferecer um seletor de temas na barra superior com as opções **Papel**, **Jardim**, **Azul** e **Escuro**, aplicando as variáveis CSS correspondentes e salvando a escolha no navegador.

### RF24 — Suporte a múltiplas edições de execução

O sistema deve manter a mesma interface e fluxo operacional nas duas edições:

- HTML avulso (`localStorage` / `sessionStorage`);
- Servidor local Node.js (`server.js` + `folha-db.json`).
---

# 2. Requisitos Não Funcionais

### RNF01 — Usabilidade

A interface deve ser clara, acessível e organizada, guiando o estudante desde a apresentação do projeto até a confirmação da entrega sem etapas confusas.

### RNF02 — Responsividade

O layout deve adaptar menus, barras de filtros, cartões de livros, formulários e tela de chat para computadores, tablets e smartphones por meio de regras de mídia CSS (`@media`).

### RNF03 — Desempenho e atualização fluida

As consultas de estado (`GET /api/state`) e as atualizações periódicas do chat (`setInterval(update, 4000)`) devem ocorrer de forma assíncrona sem recarregar a página inteira.

### RNF04 — Validação de dados

O sistema deve validar os campos obrigatórios antes de persistir ofertas, cadastros, solicitações e mensagens, rejeitando entradas vazias ou inválidas.

### RNF05 — Integridade transacional

Na edição com servidor (`server.js`), operações compostas — como aceitar uma solicitação, reservar o livro e recusar os pedidos concorrentes — são executadas de forma atômica em memória com gravação segura (`folha-db.json`) e rollback automático em caso de erro.

### RNF06 — Segurança de senhas

As senhas dos estudantes nunca devem ser armazenadas em texto puro, utilizando derivação criptográfica **scrypt** no backend Node.js (`node:crypto`) e **PBKDF2** via Web Crypto API na edição HTML avulso.

### RNF07 — Segurança de sessão

Nas edições com servidor, o identificador de sessão deve ser trafegado por meio de cookies com a flag **HttpOnly**, evitando acesso indevido via scripts no navegador.

### RNF08 — Prevenção contra XSS (Cross-Site Scripting)

Todo conteúdo textual inserido pelos usuários (nomes, títulos, localizações e mensagens de chat) deve passar pela função de sanitização `escape()` antes de ser inserido no DOM.

### RNF09 — Proteção contra abuso nas rotas

No servidor Node.js, as requisições devem validar origem (`Sec-Fetch-Site`), tipo de conteúdo (`application/json`) e limite de tamanho do corpo da mensagem antes de processar alterações no banco.

### RNF10 — Feedback visual ao usuário

O sistema deve exibir mensagens claras de confirmação ou erro na área de avisos (`#notice`) após ações como cadastro, publicação de oferta, solicitação ou alteração de status.

### RNF11 — Tratamento de erros

Quando uma operação falhar no cliente ou no servidor, o sistema deve capturar o erro e exibir uma mensagem compreensível ao usuário sem quebrar a navegação.

### RNF12 — Estado de carregamento

Durante o carregamento inicial da aplicação ou de uma conversa, a interface deve exibir uma mensagem indicativa (ex.: `"Carregando o Folha em Folha…"`).

### RNF13 — Ausência de dados (Empty States)

Quando não houver livros compatíveis com os filtros ou solicitações registradas, o sistema deve exibir um bloco informativo amigável (`empty()`).

### RNF14 — Acessibilidade

A interface deve conter link de salto para o conteúdo principal (`Ir para o conteúdo`), atributos ARIA adequados (`role="status"`, `aria-label`, `aria-labelledby`), contraste suficiente nos temas e suporte a `<noscript>`.

### RNF15 — Padronização visual

Todas as telas devem obedecer aos tokens de cores, tipografia e espaçamentos definidos por variáveis CSS em `style.css`.

### RNF16 — Consistência de API

As duas edições do sistema devem responder aos mesmos contratos de rotas (`/api/state`, `/api/books`, `/api/books/:id/request`, `/api/chats/:id`), permitindo que o frontend funcione sem alterações de lógica.

### RNF17 — Histórico imutável após encerramento

As mensagens trocadas em solicitações concluídas, canceladas ou recusadas devem permanecer íntegras para consulta, impedindo alterações ou novos envios.

---

# 3. Regras de Negócio

### RN01 — Status inicial da oferta

Todo livro cadastrado entra no sistema com status **Disponível**.

### RN02 — Impedimento de auto-solicitação

Um estudante só pode solicitar livros oferecidos por outro estudante.

### RN03 — Limite máximo de solicitações abertas

Cada estudante pode ter no máximo **3 solicitações em aberto** simultaneamente.

### RN04 — Exclusividade na reserva

Ao aceitar uma solicitação, o doador altera o livro para **Reservado** e todas as demais solicitações pendentes daquele livro são automaticamente marcadas como **Recusada**.

### RN05 — Reabertura por cancelamento

Se uma reserva for cancelada antes da entrega, o livro volta automaticamente ao status **Disponível**.

### RN06 — Contabilização no painel

Somente livros com status **Doado** (após confirmação de entrega pelo doador) são contabilizados nas estatísticas de impacto do painel.

### RN07 — Encerramento do chat

O envio de mensagens no chat é encerrado automaticamente assim que a solicitação for concluída (**Doado**), recusada ou cancelada, mantendo apenas o modo de leitura do histórico.

### RN08 — Busca insensível a acentos e caixa

A filtragem por localização, título, disciplina e série deve tratar caracteres acentuados e não acentuados como equivalentes.

---

# 4. Fora do Escopo

O sistema não deve implementar:

- Venda ou pagamento de livros;
- Cálculo de frete ou logística de envio postal;
- Avaliação/reputação numérica de usuários;
- Upload de imagens pesadas ou leitura automática de ISBN por câmera;
- Salas de chat públicas ou fórum comunitários;
- Envio de notificações externas por e-mail ou SMS.