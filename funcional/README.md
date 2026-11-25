# Folha em Folha

Projeto de PWEB da Equipe 2 (Kamily e Luna). Alunos podem oferecer, encontrar e solicitar livros didáticos para doação.

## Versões deste pacote

- **SQLite local.** Siga o passo a passo abaixo. O arquivo `folha.sqlite3` já vem vazio e com as tabelas criadas. Mantenha esse arquivo para conservar contas, ofertas e solicitações entre execuções.
- **HTML avulso.** Abra `Folha-em-Folha.html` diretamente no navegador. Ele usa o armazenamento do navegador e tem seus próprios dados.

## Como executar com SQLite

1. Abra o terminal nesta pasta. É necessário Python 3.10 ou superior.
2. Execute `python server.py` (no Windows, `py server.py` também funciona).
3. Abra [http://127.0.0.1:8000](http://127.0.0.1:8000).

O servidor usa a biblioteca padrão do Python. O SQLite usa o arquivo `folha.sqlite3` na pasta do projeto. O catálogo começa vazio e todas as contas conectadas ao mesmo servidor usam esse banco. Para mudar a porta, execute `python server.py --port 8080`.

## Como demonstrar

1. Crie uma conta de aluno e publique um livro com título, série, disciplina e estado de conservação.
2. Em outro perfil do navegador, crie uma segunda conta e solicite o livro com uma mensagem. Uma terceira conta permite demonstrar a fila.
3. Na conta do doador, abra **Minha atividade**. Confira a ordem de chegada e escolha qual pedido aceitar. Os demais pedidos aguardando passam para **Recusada**.
4. Use **Cancelar reserva** para devolver o livro ao catálogo ou **Confirmar entrega** após a entrega. O **Painel de doações** contabiliza a entrega confirmada por série e disciplina.

Uma solicitação aguardando e uma solicitação aceita com entrega pendente ocupam vaga no limite de três. Pedidos recusados, cancelados ou com entrega confirmada liberam a vaga. Ao cancelar uma reserva, os pedidos já recusados permanecem no histórico e o livro pode receber novos pedidos.

## Catálogo e conversas

Na página inicial, acesse o catálogo para entrar ou criar uma conta. No catálogo, a localização por cidade ou bairro é o primeiro filtro. Escolher um livro abre uma solicitação e uma conversa privada entre o leitor e o doador.

Abra o index.html ou Folha-em-Folha.html para demonstração local no navegador. Use server.py para gravar no arquivo folha.sqlite3. O chat na versão de navegador funciona entre contas do mesmo navegador. No servidor, as contas precisam acessar a mesma instância.
