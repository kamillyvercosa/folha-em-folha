(() => {
  const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR');
  const storageKey = 'pweb-folha-em-folha-v2';
  const sessionKey = storageKey + '-student';
  const grades = ['6º ano', '7º ano', '8º ano', '9º ano', '1ª série do EM', '2ª série do EM', '3ª série do EM'];
  const conservation = ['Novo', 'Bom', 'Regular', 'Ruim'];

  function database() {
    const saved = localStorage.getItem(storageKey);
    const data = saved ? JSON.parse(saved) : { students: [], books: [], requests: [] };
    data.messages ??= [];
    return data;
  }

  async function update(action) {
    const write = () => {
      const data = database();
      const result = action(data);
      localStorage.setItem(storageKey, JSON.stringify(data));
      return result;
    };
    if (!navigator.locks) return write();
    let started = false;
    try {
      return await navigator.locks.request(storageKey, () => {
        started = true;
        return write();
      });
    } catch (error) {
      if (!started && ['SecurityError', 'NotSupportedError'].includes(error.name)) return write();
      throw error;
    }
  }

  function studentIn(data) {
    return data.students.find(student => student.id === Number(sessionStorage.getItem(sessionKey)));
  }

  function verify(input, field, label, limit) {
    const value = typeof input[field] === 'string' ? input[field].trim().replace(/\s+/gu, ' ') : '';
    if (!value || value.length > limit) throw new Error(label + ' deve ter de 1 a ' + limit + ' caracteres.');
    return value;
  }

  const hex = bytes => Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  const publicStudent = ({ id, name }) => ({ id, name });
  const add = (records, values) => {
    const record = { id: records.length + 1, ...values };
    records.push(record);
    return record;
  };

  async function passwordHash(password, salt) {
    if (!crypto.subtle) throw new Error('Abra este HTML em uma versão atual do Chrome, Edge ou Firefox.');
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', salt: encoder.encode(salt), iterations: 100000,
    }, key, 256);
    return hex(new Uint8Array(bits));
  }

  async function authenticate(input, register) {
    const username = verify(input, 'username', 'O usuário', 30).toLowerCase();
    const { password } = input;
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) throw new Error('Use letras sem acento, números ou os sinais . _ - no usuário.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
      throw new Error('A senha deve ter de 8 a 128 caracteres.');
    }
    let student;
    if (register) {
      const name = verify(input, 'name', 'O nome', 60);
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const hash = await passwordHash(password, salt);
      student = await update(data => {
        if (data.students.some(item => item.username === username)) throw new Error('Esse nome de usuário já está em uso.');
        return add(data.students, { name, username, salt, hash });
      });
    } else {
      student = database().students.find(item => item.username === username);
      if (!student || await passwordHash(password, student.salt) !== student.hash) throw new Error('Usuário ou senha incorretos.');
    }
    sessionStorage.setItem(sessionKey, student.id);
    return { student: publicStudent(student) };
  }

  function isOpen(request, books) {
    return request.status === 'Aguardando' ||
      (request.status === 'Aceita' && books.get(request.book_id)?.status === 'Reservado');
  }

  function getState() {
    const data = database();
    const student = studentIn(data);
    const names = new Map(data.students.map(item => [item.id, item.name]));
    const books = new Map(data.books.map(book => [book.id, book]));
    const donations = new Map();
    for (const book of data.books.filter(item => item.status === 'Doado')) {
      const key = JSON.stringify([book.series, book.subject]);
      const row = donations.get(key) || { series: book.series, subject: book.subject, total: 0 };
      row.total++;
      donations.set(key, row);
    }
    const owns = book => book.owner_id === student?.id;
    const catalog = data.books.filter(book => book.status === 'Disponível').reverse()
      .map(book => ({ ...book, owner: names.get(book.owner_id) }));
    const offers = student ? data.books.filter(owns).reverse() : [];
    const received = student ? data.requests.filter(item => owns(books.get(item.book_id)))
      .map(item => ({ ...item, title: books.get(item.book_id).title, requester: names.get(item.student_id) })) : [];
    const mine = student ? data.requests.filter(item => item.student_id === student.id).reverse() : [];
    const sent = mine.map(item => {
      const book = books.get(item.book_id);
      return {
        ...item, title: book.title, series: book.series, subject: book.subject,
        book_status: book.status, owner: names.get(book.owner_id)
      };
    });
    return {
      student: student ? publicStudent(student) : null, catalog, summary: [...donations.values()],
      offers, received, sent, openCount: mine.filter(item => isOpen(item, books)).length,
      series: grades, conditions: conservation
    };
  }

  function offer(data, student, input) {
    const title = verify(input, 'title', 'O título', 120);
    const subject = verify(input, 'subject', 'A disciplina', 60);
    const { series, condition } = input;
    const location = verify(input, 'location', 'A localização', 120);
    if (!grades.includes(series) || !conservation.includes(condition)) throw new Error('Selecione uma série e um estado de conservação válidos.');
    const earlier = data.books.find(item => normalize(item.subject) === normalize(subject));
    add(data.books, {
      owner_id: student.id, title, series, condition, location,
      subject: earlier?.subject || subject, status: 'Disponível'
    });
    return 'Livro publicado no catálogo.';
  }

  function ask(data, student, book, input) {
    if (student.id === book.owner_id) throw new Error('Você não pode solicitar seu próprio livro.');
    if (book.status !== 'Disponível') throw new Error('Este livro não está mais disponível.');
    const books = new Map(data.books.map(item => [item.id, item]));
    const pending = data.requests.filter(item => item.student_id === student.id && isOpen(item, books));
    if (pending.some(item => item.book_id === book.id)) throw new Error('Você já tem uma solicitação para este livro.');
    if (pending.length >= 3) throw new Error('Você já tem 3 solicitações em aberto.');
    const request = add(data.requests, {
      book_id: book.id, student_id: student.id,
      message: verify(input, 'message', 'A mensagem', 500), status: 'Aguardando'
    });
    return { message: 'Solicitação enviada ao doador.', requestId: request.id };
  }

  function changeOffer(data, student, book, action, input) {
    if (action === 'request') return ask(data, student, book, input);
    if (book.owner_id !== student.id) throw new Error('Somente o doador pode realizar esta ação.');
    const requests = data.requests.filter(item => item.book_id === book.id);
    if (action === 'accept') {
      const requested = requests.find(item => item.id === input.requestId && item.status === 'Aguardando');
      if (book.status !== 'Disponível' || !requested) throw new Error('Esta solicitação não está mais disponível para aceite.');
      requested.status = 'Aceita';
      for (const item of requests) if (item.status === 'Aguardando') item.status = 'Recusada';
      book.status = 'Reservado';
      return 'Solicitação aceita. O livro está reservado.';
    }
    if (book.status !== 'Reservado') throw new Error('Esta ação exige um livro reservado.');
    if (action === 'cancel') {
      requests.find(item => item.status === 'Aceita').status = 'Cancelada';
      book.status = 'Disponível';
      return 'Reserva cancelada. O livro voltou ao catálogo.';
    }
    book.status = 'Doado';
    return 'Entrega confirmada. A doação já aparece no painel.';
  }

  function conversation(data, id, input) {
    const user = studentIn(data);
    const request = data.requests.find(item => item.id === id);
    const book = request && data.books.find(item => item.id === request.book_id);
    if (!user) throw new Error('Entre na sua conta para continuar.');
    if (!book || (user.id !== book.owner_id && user.id !== request.student_id)) {
      throw new Error('Conversa não encontrada.');
    }
    const peer = user.id === book.owner_id ? request.student_id : book.owner_id;
    const writable = ['Aguardando', 'Aceita'].includes(request.status) && book.status !== 'Doado';
    if (input) {
      if (!writable) throw new Error('Esta conversa está encerrada.');
      add(data.messages, {
        request_id: id, sender_id: user.id,
        body: verify(input, 'message', 'A mensagem', 1000), created_at: Date.now()
      });
    }
    return {
      id, title: book.title, location: book.location || '', writable,
      person: data.students.find(item => item.id === peer).name,
      messages: [{ id: 0, sender_id: request.student_id, body: request.message },
      ...data.messages.filter(message => message.request_id === id).slice(-100)]
    };
  }

  async function api(path, input) {
    const chat = /^\/api\/chats\/([0-9]+)$/.exec(path);
    if (chat) return input === undefined ? conversation(database(), Number(chat[1]))
      : update(data => conversation(data, Number(chat[1]), input));
    if (path === '/api/state') return getState();
    if (path === '/api/login' || path === '/api/register') return authenticate(input, path === '/api/register');
    if (path === '/api/logout') {
      sessionStorage.removeItem(sessionKey);
      return { message: 'Você saiu da sua conta.' };
    }
    return update(data => {
      const student = studentIn(data);
      if (!student) throw new Error('Entre na sua conta para continuar.');
      if (path === '/api/books') return { message: offer(data, student, input) };
      const action = /^\/api\/books\/([0-9]+)\/(request|accept|cancel|confirm)$/.exec(path);
      if (!action) throw new Error('Ação não encontrada.');
      const book = data.books.find(item => item.id === Number(action[1]));
      if (!book) throw new Error('Livro não encontrado.');
      const result = changeOffer(data, student, book, action[2], input);
      return typeof result === 'string' ? { message: result } : result;
    });
  }

  globalThis.offlineApi = api;
})();
