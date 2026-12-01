const main = document.querySelector('#principal');
const account = document.querySelector('#account');
const dialog = document.querySelector('#dialog');
const notice = document.querySelector('#notice');
const themePicker = document.querySelector('#theme');
const themeMeta = document.querySelector('meta[name="theme-color"]');
const themeKey = 'folha-theme';
const defaultTheme = themePicker.value;

function applyTheme(preference) {
  const valid = Array.from(themePicker.options).some(option => option.value === preference);
  const theme = valid ? preference : defaultTheme;
  document.documentElement.dataset.theme = theme;
  themePicker.value = theme;
  themeMeta?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--paper').trim());
}

try { applyTheme(localStorage.getItem(themeKey)); } catch { applyTheme(defaultTheme); }

themePicker.addEventListener('change', () => {
  applyTheme(themePicker.value);
  try { localStorage.setItem(themeKey, themePicker.value); } catch { }
});

window.addEventListener('storage', event => {
  if (event.key === themeKey) applyTheme(event.newValue);
});

const navigation = document.querySelector('#navigation');
const localMode = location.protocol === 'file:' || document.body.dataset.offline === 'true';
const filters = { location: '', title: '', series: '', subject: '' };
let chatTimer;
let landingObserver;
try { filters.location = localStorage.getItem('folha-local-preference') || ''; } catch { }
const collator = new Intl.Collator('pt-BR');
let state;
let lastPage;

const escape = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
const empty = (title, detail = '') => '<div class="empty"><p><strong>' + title + '</strong></p>' +
  (detail ? '<p>' + detail + '</p>' : '') + '</div>';

function button(label, action, extra = '', style = '') {
  return '<button type="button" class="button ' + style + '" data-action="' + action + '" ' + extra + '>' + label + '</button>';
}

function badge(status) {
  const tone = ['Reservado', 'Aguardando'].includes(status) ? 'amber'
    : ['Recusada', 'Cancelada'].includes(status) ? 'rose' : '';
  return '<span class="tag ' + tone + '">' + escape(status) + '</span>';
}

function options(values, placeholder, selected = '') {
  return '<option value="">' + placeholder + '</option>' + values.map(value =>
    '<option value="' + escape(value) + '"' + (value === selected ? ' selected' : '') + '>' + escape(value) + '</option>'
  ).join('');
}

async function api(path, data) {
  if (localMode) return globalThis.offlineApi(path, data);
  const response = await fetch(path, data === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Não foi possível concluir a ação.');
  return result;
}

function flash(message, error = false) {
  notice.classList.toggle('error', error);
  notice.textContent = message;
}

async function refresh() {
  state = await api('/api/state');
  render();
}

function currentPage() {
  const hash = location.hash.slice(1);
  if (['entrar', 'cadastro', 'atividade', 'painel', 'catalogo', 'conversas'].includes(hash) || /^chat-[0-9]+$/.test(hash)) return hash;
  return hash === 'principal' ? lastPage || 'inicio' : 'inicio';
}

function navigate(page) {
  if (location.hash === '#' + page) render();
  else location.hash = page;
}

function render() {
  window.clearInterval(chatTimer);
  landingObserver?.disconnect();
  const requested = currentPage();
  const publicPage = ['inicio', 'entrar', 'cadastro'].includes(requested);
  const page = !publicPage && !state?.student ? 'entrar' : requested;
  lastPage = page;
  navigation.innerHTML = state?.student && page !== 'inicio' ? [
    ['catalogo', 'Catálogo'], ['conversas', 'Conversas'], ['atividade', 'Minha atividade'], ['painel', 'Doações'],
  ].map(([id, label]) => '<a href="#' + id + '"' +
    (page === id || (id === 'conversas' && page.startsWith('chat-')) ? ' aria-current="page"' : '') +
    '>' + label + '</a>').join('') :
    '<a href="#inicio">Início</a><a href="#como-funciona">Como funciona</a>';
  account.innerHTML = state?.student
    ? (page === 'inicio' ? '<a class="button secondary" href="#catalogo">Meu acervo</a>' :
      '<span class="account-name" title="' + escape(state.student.name) + '">' + escape(state.student.name) + '</span>' +
      button('Sair', 'logout', '', 'secondary'))
    : '<a class="button secondary" href="#entrar">Entrar</a>';

  if (page === 'inicio') return renderLanding();
  if (page === 'entrar' || page === 'cadastro') return authPage(page === 'cadastro');
  if (page === 'atividade') return renderActivity();
  if (page === 'painel') return renderReport();
  if (page === 'conversas') return renderConversations();
  if (page.startsWith('chat-')) return renderChat(Number(page.slice(5)));
  renderCatalog();
}

function renderLanding() {
  const destination = state?.student ? 'catalogo' : 'entrar';
  main.innerHTML = [
    '<section class="hero landing-hero" aria-labelledby="landing-title"><div class="hero-content">',
    '<p class="eyebrow">Troca de livros didáticos</p>',
    '<h1 id="landing-title">Um livro.<br>Um próximo leitor.</h1>',
    '<p>Encontre livros escolares perto de você ou doe os que já usou. Combine a entrega em uma conversa com a outra pessoa.</p>',
    '<div class="landing-actions"><a class="button light" href="#' + destination + '">Acessar o catálogo</a>',
    '<a class="landing-link" href="#como-funciona">Como funciona</a></div></div>',
    '<div class="shelf" aria-hidden="true"><span class="spine"></span><span class="spine tall"></span>',
    '<span class="spine short"></span><span class="spine tilt"></span></div></section>',
    '<section class="landing-section" id="como-funciona" aria-labelledby="steps-title">',
    '<h2 id="steps-title">Como funciona</h2><div class="landing-steps">',
    '<article class="panel reveal"><h3>Encontre perto de você</h3><p>Pesquise por cidade ou bairro. Use a série e a disciplina para refinar os resultados.</p></article>',
    '<article class="panel reveal"><h3>Ofereça um livro</h3><p>Informe o título, o estado de conservação e a região em que pode entregar o livro.</p></article>',
    '<article class="panel reveal"><h3>Combine a entrega</h3><p>Escolha um livro e abra uma conversa privada com quem fez a oferta.</p></article></div>',
    '<div class="landing-cta reveal"><h2>Tem um livro para doar?</h2><a class="button" href="#' + destination + '">Entrar no Folha em Folha</a></div></section>',
  ].join('');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    landingObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('shown');
        landingObserver.unobserve(entry.target);
      }
    }, { threshold: .12 });
    for (const item of main.querySelectorAll('.reveal')) {
      item.classList.add('will-reveal');
      landingObserver.observe(item);
    }
  }
}

function renderCatalog() {
  const subjects = [...new Set(state.catalog.map(book => book.subject))].sort(collator.compare);
  if (!subjects.includes(filters.subject)) filters.subject = '';
  main.innerHTML = [
    '<section class="catalog" aria-labelledby="books-heading"><div class="section-head catalog-head">',
    '<div><h1 id="books-heading">Livros disponíveis</h1><p class="muted">Confira as ofertas por cidade ou bairro.</p></div>',
    button('Oferecer um livro', 'offer'), '</div>',
    '<div class="filters catalog-filters" role="group" aria-label="Filtros do catálogo">',
    '<label class="field preferred">Cidade ou bairro<input type="search" name="location" value="' + escape(filters.location) + '" placeholder="Ex.: Maceió ou Jaraguá"></label>',
    '<label class="field">Buscar por título<input type="search" name="title" value="' + escape(filters.title) + '" placeholder="Ex.: Matemática"></label>',
    '<label class="field">Série<select name="series">' + options(state.series, 'Todas as séries', filters.series) + '</select></label>',
    '<label class="field">Disciplina<select name="subject">' + options(subjects, 'Todas as disciplinas', filters.subject) + '</select></label>',
    '</div><div id="results"></div></section>',
  ].join('');
  renderResults();
}

function renderResults() {
  const title = normalize(filters.title.trim());
  const place = normalize(filters.location.trim());
  const books = state.catalog.filter(book => normalize(book.title).includes(title) &&
    (!place || normalize(book.location || '').includes(place)) &&
    (!filters.series || filters.series === book.series) &&
    (!filters.subject || filters.subject === book.subject));
  const results = document.querySelector('#results');
  const count = '<p class="muted result-count" role="status">' + books.length +
    (books.length === 1 ? ' livro encontrado' : ' livros encontrados') + '</p>';
  if (!books.length) {
    results.innerHTML = count + (state.catalog.length
      ? empty('Nenhum livro corresponde à busca.', 'Tente outro título ou ajuste os filtros.')
      : empty('O catálogo está vazio.', 'Use “Oferecer um livro” para publicar a primeira doação.'));
    return;
  }
  results.innerHTML = count + '<div class="cards">' + books.map(book => {
    const own = book.owner_id === state.student?.id;
    const waiting = state.sent.find(request => request.book_id === book.id && request.status === 'Aguardando');
    const action = own ? '<a class="button secondary" href="#atividade">Gerenciar oferta</a>'
      : waiting ? chatLink(waiting.id, 'Abrir conversa')
        : button('Escolher livro', 'request', 'data-book="' + book.id + '"');
    return '<article class="card">' + badge(book.condition) + '<h3>' + escape(book.title) +
      '</h3><p class="muted">' + escape(book.subject) + ' · ' + escape(book.series) +
      '<br>Oferecido por ' + escape(book.owner) + '</p><p class="book-location">' + escape(book.location || 'Localização não informada') + '</p>' + action + '</article>';
  }).join('') + '</div>';
}

function heading(title, detail) {
  return '<header class="page-head"><h1>' + title + '</h1><p>' + detail + '</p></header>';
}

function renderActivity() {
  main.innerHTML = heading('Minha atividade', 'Acompanhe seus livros e suas solicitações.');
  if (!state.student) {
    main.innerHTML += '<div class="panel"><p>Entre para acompanhar suas ofertas e solicitações.</p>' +
      button('Entrar', 'login') + '</div>';
    return;
  }
  const offers = state.offers.map(offer => {
    const requests = state.received.filter(request => request.book_id === offer.id);
    const actions = offer.status === 'Reservado' ? '<div class="actions">' +
      button('Confirmar entrega', 'confirm', 'data-book="' + offer.id + '"') +
      button('Cancelar reserva', 'cancel', 'data-book="' + offer.id + '"', 'secondary') + '</div>' : '';
    const queue = requests.length ? '<h4>Solicitações por ordem de chegada</h4><ol class="queue">' +
      requests.map(item => {
        const accept = offer.status === 'Disponível' && item.status === 'Aguardando'
          ? button('Aceitar solicitação', 'accept', 'data-book="' + offer.id + '" data-request="' + item.id + '"', 'secondary') : '';
        return '<li><strong>' + escape(item.requester) + '</strong> ' + badge(item.status) +
          '<p>' + escape(item.message) + '</p><div class="actions">' + chatLink(item.id) + accept + '</div></li>';
      }).join('') + '</ol>' : '<p class="muted">Nenhuma solicitação recebida.</p>';
    return '<article class="offer"><div class="section-head"><h3>' + escape(offer.title) + '</h3>' +
      badge(offer.status) + '</div><p class="muted">' + escape(offer.subject) + ' · ' + escape(offer.series) +
      ' · ' + escape(offer.condition) + '</p>' + queue + actions + '</article>';
  }).join('');
  const sent = state.sent.map(request => '<article class="offer"><div class="section-head"><h3>' +
    escape(request.title) + '</h3>' + badge(request.status === 'Aceita' && request.book_status === 'Doado'
      ? 'Entrega confirmada' : request.status) + '</div><p class="muted">' + escape(request.owner) +
    ' · ' + escape(request.subject) + ' · ' + escape(request.series) + '</p><p>' +
    escape(request.message) + '</p>' + chatLink(request.id) + '</article>').join('');
  main.innerHTML += '<div class="activity"><section><div class="section-head"><h2>Minhas ofertas</h2>' +
    button('Oferecer livro', 'offer', '', 'secondary') + '</div><div class="stack">' +
    (offers || empty('Você ainda não ofereceu livros.')) + '</div></section><section><h2>Minhas solicitações</h2>' +
    '<p class="muted">' + state.openCount + ' de 3 solicitações em aberto</p><div class="stack">' +
    (sent || empty('Você ainda não solicitou livros.', '<a href="#catalogo">Explorar catálogo</a>')) +
    '</div></section></div>';
}

function totalsBy(key) {
  const totals = new Map();
  for (const item of state.summary) {
    totals.set(item[key], (totals.get(item[key]) || 0) + item.total);
  }
  return totals;
}

function table(label, entries) {
  return '<table><thead><tr><th scope="col">' + label + '</th><th scope="col">Doados</th></tr></thead><tbody>' +
    entries.map(([name, total]) => '<tr><td>' + escape(name) + '</td><td>' + total + '</td></tr>').join('') +
    '</tbody></table>';
}

function renderReport() {
  const total = state.summary.reduce((sum, item) => sum + item.total, 0);
  main.innerHTML = heading('Painel de doações', 'O painel contabiliza as entregas confirmadas pelos doadores.') +
    '<div class="report-total"><strong>' + total + '</strong>' + (total === 1 ? ' livro doado' : ' livros doados') + '</div>';
  if (!total) {
    main.innerHTML += empty('Nenhuma entrega confirmada ainda.');
    return;
  }
  const series = totalsBy('series');
  const subject = totalsBy('subject');
  main.innerHTML += '<div class="report"><section class="panel"><h2>Por série</h2>' +
    table('Série', state.series.map(name => [name, series.get(name) || 0])) +
    '</section><section class="panel"><h2>Por disciplina</h2>' +
    table('Disciplina', [...subject].sort(([a], [b]) => collator.compare(a, b))) + '</section></div>' +
    '<section class="panel"><h2>Por série e disciplina</h2>' +
    table('Série · Disciplina', [...state.summary].sort((a, b) =>
      state.series.indexOf(a.series) - state.series.indexOf(b.series) || collator.compare(a.subject, b.subject)
    ).map(item => [item.series + ' · ' + item.subject, item.total])) + '</section>';
}

function field(label, control) {
  return '<label class="field">' + label + control + '</label>';
}

function openForm(title, contents, label, submit) {
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + title +
    '</h2><button type="button" class="close" aria-label="Fechar" data-action="close">×</button></div>' +
    '<form class="stack">' + contents + '<p class="form-error" role="alert"></p>' +
    '<button class="button" type="submit">' + label + '</button></form>';
  const form = dialog.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = form.querySelector('[type="submit"]');
    const error = form.querySelector('.form-error');
    submitButton.disabled = true;
    error.textContent = '';
    try {
      const result = await submit(Object.fromEntries(new FormData(form)));
      dialog.close();
      flash(result.message || 'Você já pode oferecer e solicitar livros.');
      await refresh();
      if (result.requestId) navigate('chat-' + result.requestId);
    } catch (problem) {
      if (dialog.open && form.isConnected) error.textContent = problem.message;
      else flash(problem.message, true);
    } finally {
      submitButton.disabled = false;
    }
  });
  if (!dialog.open) dialog.showModal();
  (form.querySelector('input, select, textarea') || form.querySelector('[type="submit"]')).focus();
}

function authPage(register = false) {
  const name = register ? field('Nome', '<input name="name" autocomplete="name" required maxlength="60">') : '';
  const username = field('Usuário', '<input name="username" autocomplete="username" autocapitalize="none" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._\\-]{3,30}" title="Use letras sem acento, números ou os sinais . _ -">');
  const password = field('Senha', '<input name="password" type="password" autocomplete="' +
    (register ? 'new-password' : 'current-password') + '" required minlength="8" maxlength="128">' +
    (register ? '<small class="muted">Use ao menos 8 caracteres.</small>' : ''));
  const title = register ? 'Crie sua conta' : 'Entre na sua conta';
  main.innerHTML = '<section class="auth-layout"><div class="hero auth-aside"><div class="hero-content">' +
    '<h2>Livros que passam de mão em mão.</h2><p>Entre para oferecer, escolher livros e combinar a entrega.</p>' +
    '</div></div><div class="panel auth-panel"><h1>' + title + '</h1><form class="stack">' +
    name + username + password + '<p class="form-error" role="alert"></p><button class="button" type="submit">' +
    (register ? 'Criar conta' : 'Entrar') + '</button></form><p class="auth-switch">' +
    (register ? 'Já tem conta? <a href="#entrar">Entrar</a>' : 'Primeira vez? <a href="#cadastro">Criar conta</a>') +
    '</p></div></section>';
  const form = main.querySelector('form');
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    const error = form.querySelector('.form-error');
    submit.disabled = true;
    error.textContent = '';
    try {
      await api(register ? '/api/register' : '/api/login', Object.fromEntries(new FormData(form)));
      state = await api('/api/state');
      navigate('catalogo');
    } catch (problem) {
      error.textContent = problem.message;
    } finally {
      submit.disabled = false;
    }
  });
}

function offerForm() {
  openForm('Oferecer um livro', field('Título', '<input name="title" required maxlength="120">') +
    field('Série', '<select name="series" required>' + options(state.series, 'Selecione uma série') + '</select>') +
    field('Disciplina', '<input name="subject" required maxlength="60">') +
    field('Cidade e bairro', '<input name="location" required maxlength="120" placeholder="Ex.: Maceió, Jaraguá">') +
    field('Estado de conservação', '<select name="condition" required>' +
      options(state.conditions, 'Selecione o estado') + '</select>'), 'Publicar oferta',
    data => api('/api/books', data));
}

function bookAction(action, id, requestId) {
  if (action === 'request') {
    const book = state.catalog.find(entry => entry.id === id);
    if (!book) return;
    openForm('Solicitar livro', '<p><strong>' + escape(book.title) + '</strong></p>' +
      field('Mensagem ao doador', '<textarea name="message" rows="4" maxlength="500" required></textarea>'),
      'Enviar solicitação', data => api('/api/books/' + id + '/request', data));
    return;
  }
  const prompts = {
    accept: ['Aceitar solicitação', 'O livro ficará reservado para este aluno. As demais solicitações aguardando serão recusadas.'],
    cancel: ['Cancelar reserva', 'A solicitação aceita será cancelada e o livro voltará ao catálogo.'],
    confirm: ['Confirmar entrega', 'Confirme após entregar o livro. A doação passará a contar no painel.'],
  };
  const [title, detail] = prompts[action];
  openForm(title, '<p>' + detail + '</p>', title,
    () => api('/api/books/' + id + '/' + action, action === 'accept' ? { requestId } : {}));
}

document.addEventListener('click', async event => {
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action, book, request } = control.dataset;
  if (action === 'close') return dialog.close();
  if (action === 'login' || action === 'register') return navigate(action === 'register' ? 'cadastro' : 'entrar');
  if (action === 'logout') {
    control.disabled = true;
    try {
      const result = await api('/api/logout', {});
      state = await api('/api/state');
      navigate('inicio');
      flash(result.message);
    } catch (problem) {
      flash(problem.message, true);
      control.disabled = false;
    }
    return;
  }
  if (!state?.student) return navigate('entrar');
  if (action === 'offer') return offerForm();
  bookAction(action, Number(book), Number(request));
});

function chatLink(id, label = 'Conversar') {
  return '<a class="button secondary" href="#chat-' + id + '">' + label + '</a>';
}

function renderConversations() {
  const received = state.received.map(item => ({ ...item, person: item.requester }));
  const sent = state.sent.map(item => ({ ...item, person: item.owner }));
  const conversations = [...received, ...sent].sort((a, b) => b.id - a.id);
  main.innerHTML = heading('Conversas', 'Converse com quem ofereceu ou solicitou um livro.') +
    (conversations.length ? '<div class="stack conversations">' + conversations.map(item =>
      '<article class="panel conversation-row"><div><h3>' + escape(item.title) +
      '</h3><p class="muted">' + escape(item.person) + '</p></div>' + badge(item.status) +
      chatLink(item.id, 'Abrir conversa') + '</article>'
    ).join('') + '</div>' :
      empty('Nenhuma conversa ainda.', '<a href="#catalogo">Explorar livros disponíveis</a>'));
}

function renderChat(id) {
  main.innerHTML = '<p><a href="#conversas">Voltar às conversas</a></p><section class="panel chat-panel">' +
    '<header class="chat-heading"><h1>Conversa</h1><p class="muted">Carregando…</p></header>' +
    '<ol class="chat-messages" aria-label="Mensagens" aria-live="polite"></ol>' +
    '<p class="chat-status muted" role="status"></p><form class="chat-form" hidden>' +
    field('Mensagem', '<textarea name="message" rows="2" required maxlength="1000" placeholder="Combine onde e quando encontrar a pessoa"></textarea>') +
    '<button class="button" type="submit">Enviar</button></form></section>';
  const panel = main.querySelector('.chat-panel');
  const info = panel.querySelector('.chat-heading');
  const history = panel.querySelector('.chat-messages');
  const status = panel.querySelector('.chat-status');
  const form = panel.querySelector('form');
  let shown = '';
  let revision = 0;
  let busy = false;

  function display(chat) {
    if (!panel.isConnected) return;
    const details = '<h1>' + escape(chat.title) + '</h1><p class="muted">Com ' + escape(chat.person) +
      (chat.location ? ' · ' + escape(chat.location) : '') + '</p>';
    if (info.innerHTML !== details) info.innerHTML = details;
    const key = chat.messages.map(item => item.id).join(',');
    if (key !== shown) {
      const nearEnd = !shown || history.scrollHeight - history.scrollTop - history.clientHeight < 70;
      history.innerHTML = chat.messages.map(item => {
        const own = item.sender_id === state.student.id;
        const time = item.created_at ? new Date(Number(item.created_at)).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '';
        return '<li class="' + (own ? 'own' : 'peer') + '"><strong>' + (own ? 'Você' : escape(chat.person)) +
          '</strong><p>' + escape(item.body) + '</p>' + (time ? '<small>' + escape(time) + '</small>' : '') + '</li>';
      }).join('');
      shown = key;
      if (nearEnd) history.scrollTop = history.scrollHeight;
    }
    form.hidden = !chat.writable;
    status.textContent = chat.writable ? '' : 'Conversa encerrada. O histórico continua disponível.';
  }

  async function update() {
    if (busy || !panel.isConnected) return;
    const attempt = ++revision;
    try {
      const chat = await api('/api/chats/' + id);
      if (attempt === revision) display(chat);
    } catch (problem) {
      if (panel.isConnected && attempt === revision) status.textContent = problem.message;
    }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = form.querySelector('button');
    const data = Object.fromEntries(new FormData(form));
    busy = submit.disabled = true;
    ++revision;
    try {
      display(await api('/api/chats/' + id, data));
      form.reset();
      history.scrollTop = history.scrollHeight;
    } catch (problem) {
      if (panel.isConnected) status.textContent = problem.message;
    } finally {
      busy = submit.disabled = false;
    }
  });
  update();
  chatTimer = window.setInterval(update, 4000);
}

main.addEventListener('input', event => {
  if (!event.target.closest('.filters')) return;
  filters[event.target.name] = event.target.value;
  if (event.target.name === 'location') {
    try { localStorage.setItem('folha-local-preference', filters.location); } catch { }
  }
  renderResults();
});

window.addEventListener('hashchange', () => {
  if (location.hash === '#principal') return;
  if (location.hash === '#como-funciona') {
    if (lastPage !== 'inicio') render();
    document.getElementById('como-funciona')?.scrollIntoView();
    return;
  }
  flash('');
  render();
  main.focus();
  window.scrollTo(0, 0);
  if (['catalogo', 'atividade', 'conversas', 'painel'].includes(currentPage()) && state?.student) {
    refresh().catch(() => flash('Não foi possível atualizar os dados.', true));
  }
});

render();
refresh().catch(() => {
  if (!['inicio', 'entrar', 'cadastro'].includes(currentPage())) {
    flash('Não foi possível carregar os dados. Verifique se o servidor está em execução.', true);
  }
});
if (localMode) window.addEventListener('storage', () => {
  if (currentPage().startsWith('chat-')) return;
  if (['catalogo', 'atividade', 'conversas', 'painel'].includes(currentPage())) refresh().catch(() => { });
});
