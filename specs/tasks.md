## Tasks — Folha em Folha
As tarefas abaixo transformam os requisitos do sistema em etapas menores de desenvolvimento, contemplando o front-end, o back-end, a API, o banco de dados, a segurança e os testes.

1. Estrutura inicial
* Criar o projeto;
* Definir a estrutura de pastas do front-end e do back-end (`public/`, `db/`, `offline/`, `specs/`, `docs/`);
* Configurar o ambiente de desenvolvimento para as três edições (HTML avulso, Python/SQLite e Node.js/PostgreSQL);
* Configurar o banco de dados;
* Configurar as variáveis de ambiente (`.env.example` com `DATABASE_URL`);
* Criar a estrutura inicial da API;
* Configurar as rotas e os serviços do back-end (`server.py` e `app.js`);
* Criar a estrutura de usuários (estudantes);
* Implementar autenticação;
* Separar as ações de visitante, doador e solicitante;
* Configurar o tratamento de erros da API em JSON.

2. Banco de dados
* Criar a tabela de estudantes (`students`);
* Criar a tabela de sessões (`sessions`);
* Criar a tabela de livros ofertados (`books`);
* Criar a tabela de solicitações (`requests`);
* Criar a tabela de mensagens do chat (`chat_messages`);
* Criar as tabelas auxiliares `subjects` e `auth_attempts` no PostgreSQL (`db/schema.sql`);
* Criar o script de inicialização das tabelas PostgreSQL (`db/setup.js`);
* Gerar e configurar o arquivo SQLite local (`folha.sqlite3`);
* Definir chaves primárias e estrangeiras;
* Criar relacionamentos entre as tabelas;
* Definir campos obrigatórios e restrições de status (`Disponível`, `Reservado`, `Doado`);
* Criar as consultas necessárias para catálogo, atividade e painel (`db/store.js`);
* Garantir o uso de transações nas operações de mudança de status;
* Inserir dados de teste para desenvolvimento;
* Testar a integridade dos dados.

3. Cadastro de estudantes e ofertas de livros
* Criar cadastro de estudantes;
* Criar formulário de publicação de oferta de livro;
* Validar campos obrigatórios da oferta (título, disciplina, série, conservação e localização);
* Criar endpoint `POST /api/books` para cadastrar ofertas;
* Definir automaticamente o status inicial **Disponível** ao publicar um livro;
* Associar cada oferta ao estudante doador autenticado;
* Criar endpoint `GET /api/state` para consultar ofertas e estado do usuário;
* Validar os dados recebidos nos cadastros;
* Criar visualização das ofertas no catálogo;
* Restringir a publicação de ofertas apenas a estudantes autenticados.

4. Autenticação e permissões
* Criar endpoint de login;
* Implementar validação das credenciais;
* Armazenar senhas utilizando hash seguro (`scrypt` nos servidores e `PBKDF2` no navegador);
* Criar mecanismo de autenticação para as requisições via cookie `HttpOnly`;
* Criar endpoint de logout com encerramento da sessão;
* Implementar registro e bloqueio de tentativas excessivas de autenticação (`auth_attempts`);
* Criar endpoint para consultar os dados do usuário autenticado;
* Permitir acesso público à página inicial e ao catálogo;
* Restringir rotas protegidas (`#ofertar`, `#atividade`, `#painel`, `#chat-<id>`) redirecionando visitantes para `#entrar`;
* Impedir que terceiros visualizem ou enviem mensagens em chats de outras pessoas;
* Validar as permissões no back-end, independentemente do front-end.

5. Ciclo de vida da doação
* Criar os status da oferta (**Disponível**, **Reservado**, **Doado**);
* Criar os status da solicitação (**Aguardando**, **Reservado**, **Recusada**, **Cancelada**, **Concluída**);
* Permitir que o doador aceite uma solicitação pendente;
* Alterar o status do livro para **Reservado** ao aceitar uma solicitação;
* Recusar automaticamente todas as demais solicitações pendentes daquele livro ao aceitar um pedido;
* Permitir o cancelamento de reserva antes da entrega;
* Retornar o livro para **Disponível** quando uma reserva for cancelada;
* Permitir que o doador confirme a entrega do exemplar;
* Alterar o status do livro para **Doado** após confirmação de entrega;
* Validar o status atual antes de cada operação de transição.

6. API e comunicação com o front-end
* Definir o padrão de comunicação da API;
* Implementar requisições e respostas em JSON;
* Criar endpoint `GET /api/state` para consultar catálogo, atividades e painel;
* Criar endpoint `POST /api/books` para publicar ofertas;
* Criar endpoint `POST /api/books/:id/request` para solicitar um exemplar;
* Criar endpoint `GET /api/chats/:id` para carregar o histórico de mensagens;
* Criar endpoint `POST /api/chats/:id` para enviar respostas no chat;
* Criar endpoints para atualizar o status da solicitação (aceitar, recusar, cancelar, confirmar entrega);
* Integrar o front-end aos endpoints através da função `api()`;
* Implementar atualização global do estado via `refresh()`;
* Definir códigos HTTP para sucesso e erros;
* Retornar mensagens de erro claras e padronizadas;
* Tratar falhas de comunicação entre front-end e back-end.

7. Solicitações de livros
* Criar modal/formulário de solicitação com mensagem inicial obrigatória;
* Associar a solicitação ao estudante solicitante e ao livro escolhido;
* Criar endpoint `POST /api/books/:id/request` para registrar solicitações;
* Impedir que um estudante solicite livros oferecidos por ele mesmo;
* Validar o limite máximo de 3 solicitações em aberto simultaneamente por estudante;
* Impedir solicitação de livros que já estejam **Reservado** ou **Doado**;
* Retornar o identificador da solicitação criada para redirecionar diretamente ao chat (`#chat-<id>`);
* Exibir confirmação visual após o envio da solicitação.

8. Catálogo e filtros
* Criar grade de cartões dos livros cadastrados na tela `#catalogo`;
* Mostrar título, disciplina, série, conservação, localização, doador e badge de situação;
* Criar filtro por localização (cidade ou bairro digitados);
* Criar filtro por título;
* Criar filtro por série;
* Criar filtro por disciplina;
* Permitir combinar todos os filtros simultaneamente na função `renderResults()`;
* Implementar normalização textual (`normalize()`) para ignorar acentos e diferenças entre maiúsculas e minúsculas;
* Salvar a última localização pesquisada no `localStorage` (`folha-local-preference`);
* Criar botão de ação contextual em cada cartão (`Solicitar livro` ou `Ver conversa`).

9. Regras de negócio e cálculos do painel
* Contabilizar o total de livros marcados como **Doado**;
* Contabilizar livros **Disponíveis** e **Reservados**;
* Garantir que apenas entregas confirmadas pelo doador entrem na contagem de doados do painel;
* Centralizar as validações de limite de pedidos, auto-solicitação e transição de status no back-end;
* Garantir que o front-end reflita exatamente o estado retornado pela API após cada operação.

10. Chat privado da solicitação
* Criar tela de conversa acessível via rota `#chat-<id>`;
* Mostrar cabeçalho com dados do livro, participantes e status da solicitação;
* Exibir a mensagem inicial enviada no momento da solicitação;
* Exibir o histórico cronológico das mensagens trocadas;
* Identificar o remetente e o horário de cada mensagem;
* Criar campo e botão para envio de novas mensagens (`POST /api/chats/:id`);
* Implementar atualização automática das mensagens a cada 4 segundos (`setInterval(update, 4000)`) em `renderChat()`;
* Limpar o temporizador (`clearInterval`) ao navegar para outra tela;
* Exibir botões de ação do doador dentro da conversa (aceitar, recusar, cancelar reserva, confirmar entrega);
* Bloquear o envio de novas mensagens quando a solicitação for encerrada (**Doado**, **Recusada** ou **Cancelada**);
* Manter o histórico disponível somente para leitura após o encerramento.

11. Painel de impacto
* Criar tela `#painel`;
* Criar cards de resumo com os indicadores do projeto;
* Mostrar o total de livros efetivamente doados;
* Mostrar indicadores complementares de disponibilidade e reservas;
* Integrar os indicadores aos dados retornados por `GET /api/state`;
* Atualizar os números automaticamente após confirmação de entrega.

12. Acompanhamento de atividades
* Criar tela `#atividade`;
* Listar os livros ofertados pelo estudante autenticado;
* Listar as solicitações recebidas em suas ofertas;
* Listar as solicitações enviadas pelo estudante para outros doadores;
* Exibir badges coloridos conforme a situação de cada item;
* Permitir abrir diretamente o chat de qualquer solicitação ativa ou encerrada;
* Permitir executar ações de gerenciamento diretamente nas solicitações recebidas.

13. Edição HTML avulso (`offline/storage.js`)
* Implementar camada de persistência local utilizando `localStorage` e `sessionStorage`;
* Reproduzir todas as rotas da API na função `offlineApi()`;
* Implementar hash de senha com `PBKDF2` via Web Crypto API no navegador;
* Configurar script de build (`offline/build.mjs`) para gerar o arquivo único `Folha-em-Folha.html`;
* Garantir que o fluxo completo funcione sem servidor quando aberto via `file://`.

14. Interface e temas visuais
* Implementar cabeçalho com marca, navegação principal e área da conta;
* Implementar seletor com 4 temas visuais (`Papel`, `Jardim`, `Azul`, `Escuro`) usando variáveis CSS;
* Salvar a preferência de tema no `localStorage` (`folha-theme`) e sincronizar entre abas;
* Criar cards de livros, formulários, badges de status e balões de chat (`public/style.css`);
* Criar telas de início, catálogo, ofertar, atividade, painel, chat, login e cadastro;
* Exibir estados de carregamento (`Carregando o Folha em Folha…`);
* Exibir mensagens de sucesso e erro na barra de avisos (`#notice`);
* Tratar listas vazias com componentes informativos (`empty()`);
* Garantir responsividade em computadores, tablets e celulares via media queries;
* Garantir acessibilidade com link de salto, navegação por teclado e `<dialog>`.

15. Segurança e validação
* Validar campos obrigatórios em todos os formulários;
* Testar bloqueio de auto-solicitação pelo próprio doador;
* Testar limite máximo de 3 solicitações abertas por estudante;
* Testar aceite de solicitação com reserva do livro e recusa automática dos demais pedidos;
* Testar cancelamento de reserva com retorno do livro para **Disponível**;
* Testar confirmação de entrega e contabilização no painel;
* Testar filtro de localização com e sem acentos (ex.: `"Maceio"` e `"Maceió"`);
* Testar troca de mensagens bidirecional no chat e persistência ao reabrir;
* Testar encerramento do envio de mensagens após entrega, recusa ou cancelamento;
* Testar bloqueio de acesso ao chat por uma terceira conta não participante;
* Testar persistência de sessão e logout;
* Garantir sanitização de textos com `escape()` contra XSS e proteção de senhas com hash.