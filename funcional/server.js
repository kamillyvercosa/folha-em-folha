const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const ROOT = __dirname;
const SERIES = [
    ...[6, 7, 8, 9].map((year) => `${year}º ano`),
    ...[1, 2, 3].map((year) => `${year}ª série do EM`),
];
const CONDITIONS = ["Novo", "Bom", "Regular", "Ruim"];
const SESSION_AGE = 7 * 24 * 60 * 60;

const STATIC = {
    "/": ["index.html", "text/html"],
    "/offline/storage.js": ["offline/storage.js", "text/javascript"],
    "/app.js": ["app.js", "text/javascript"],
    "/style.css": ["style.css", "text/css"],
};

class Problem extends Error {
    constructor(message, status = 400) {
        super(message);
        this.status = status;
    }
}

function parseArgs() {
    const args = {
        host: "127.0.0.1",
        port: 8000,
        db: path.join(ROOT, "folha-db.json"),
    };
    for (let i = 2; i < process.argv.length; i++) {
        const arg = process.argv[i];
        if (arg === "--host" && process.argv[i + 1]) args.host = process.argv[++i];
        else if (arg === "--port" && process.argv[i + 1]) args.port = Number(process.argv[++i]);
        else if (arg === "--db" && process.argv[i + 1]) args.db = path.resolve(process.argv[++i]);
    }
    return args;
}

const ARGS = parseArgs();

function loadDb() {
    if (!fs.existsSync(ARGS.db)) {
        const empty = {
            students: [],
            sessions: [],
            books: [],
            requests: [],
            chat_messages: [],
            seq: { students: 0, books: 0, requests: 0, chat_messages: 0 },
        };
        fs.writeFileSync(ARGS.db, JSON.stringify(empty, null, 2), "utf-8");
        return empty;
    }
    const data = JSON.parse(fs.readFileSync(ARGS.db, "utf-8"));
    data.students ||= [];
    data.sessions ||= [];
    data.books ||= [];
    data.requests ||= [];
    data.chat_messages ||= [];
    data.seq ||= { students: 0, books: 0, requests: 0, chat_messages: 0 };
    return data;
}

function saveDb(data) {
    const tmp = `${ARGS.db}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
    fs.renameSync(tmp, ARGS.db);
}

let db = loadDb();

function clean(data, field, label, maximum) {
    const raw = data?.[field];
    const value = typeof raw === "string" ? raw.trim().split(/\s+/).filter(Boolean).join(" ") : "";
    if (value.length < 1 || value.length > maximum) {
        throw new Problem(`${label} deve ter de 1 a ${maximum} caracteres.`);
    }
    return value;
}

function passwordDigest(password, saltHex) {
    return crypto
        .scryptSync(password, Buffer.from(saltHex, "hex"), 64, { N: 16384, r: 8, p: 1 })
        .toString("hex");
}

function tokenDigest(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function signIn(data, register) {
    const username = clean(data, "username", "O usuário", 30).toLowerCase();
    const password = data?.password;
    if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
        throw new Problem("Use de 3 a 30 letras sem acento, números ou os sinais . _ - no usuário.");
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 128) {
        throw new Problem("A senha deve ter de 8 a 128 caracteres.");
    }

    let studentId;
    let name;

    if (register) {
        name = clean(data, "name", "O nome", 60);
        if (db.students.some((s) => s.username === username)) {
            throw new Problem("Esse nome de usuário já está em uso.", 409);
        }
        const salt = crypto.randomBytes(16).toString("hex");
        const passwordHash = passwordDigest(password, salt);
        studentId = ++db.seq.students;
        db.students.push({
            id: studentId,
            name,
            username,
            salt,
            password_hash: passwordHash,
        });
    } else {
        const student = db.students.find((s) => s.username === username);
        const salt = student ? student.salt : "0".repeat(32);
        const expected = student ? student.password_hash : "0".repeat(128);
        const actualBuf = Buffer.from(passwordDigest(password, salt), "hex");
        const expectedBuf = Buffer.from(expected, "hex");
        const matches =
            actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
        if (!student || !matches) {
            throw new Problem("Usuário ou senha incorretos.", 401);
        }
        studentId = student.id;
        name = student.name;
    }

    const token = crypto.randomBytes(32).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    db.sessions = db.sessions.filter((s) => s.expires > now);
    db.sessions.push({
        token_hash: tokenDigest(token),
        student_id: studentId,
        expires: now + SESSION_AGE,
    });
    return [{ id: studentId, name }, token];
}

function snapshot(student) {
    const studentMap = new Map(db.students.map((s) => [s.id, s]));
    const bookMap = new Map(db.books.map((b) => [b.id, b]));

    const catalog = db.books
        .filter((b) => b.status === "Disponível")
        .sort((a, b) => b.id - a.id)
        .map((b) => ({
            ...b,
            owner: studentMap.get(b.owner_id)?.name || "",
        }));

    const summaryMap = new Map();
    for (const b of db.books) {
        if (b.status === "Doado") {
            const key = `${b.series}|||${b.subject}`;
            summaryMap.set(key, (summaryMap.get(key) || 0) + 1);
        }
    }
    const summary = Array.from(summaryMap.entries())
        .map(([key, total]) => {
            const [series, subject] = key.split("|||");
            return { series, subject, total };
        })
        .sort((a, b) => a.series.localeCompare(b.series) || a.subject.localeCompare(b.subject));

    const result = {
        student,
        catalog,
        summary,
        series: SERIES,
        conditions: CONDITIONS,
        offers: [],
        sent: [],
        received: [],
        openCount: 0,
    };

    if (student) {
        const userId = student.id;
        result.offers = db.books
            .filter((b) => b.owner_id === userId)
            .sort((a, b) => b.id - a.id);

        result.received = db.requests
            .filter((r) => bookMap.get(r.book_id)?.owner_id === userId)
            .sort((a, b) => a.id - b.id)
            .map((r) => {
                const book = bookMap.get(r.book_id);
                return {
                    ...r,
                    title: book?.title || "",
                    requester: studentMap.get(r.student_id)?.name || "",
                };
            });

        result.sent = db.requests
            .filter((r) => r.student_id === userId)
            .sort((a, b) => b.id - a.id)
            .map((r) => {
                const book = bookMap.get(r.book_id);
                return {
                    ...r,
                    title: book?.title || "",
                    book_status: book?.status || "",
                    series: book?.series || "",
                    subject: book?.subject || "",
                    owner: studentMap.get(book?.owner_id)?.name || "",
                };
            });

        result.openCount = result.sent.filter(
            (r) => r.status === "Aguardando" || (r.status === "Aceita" && r.book_status === "Reservado")
        ).length;
    }

    return result;
}

function offerBook(userId, data) {
    const title = clean(data, "title", "O título", 120);
    const series = data?.series;
    let subject = clean(data, "subject", "A disciplina", 60);
    const condition = data?.condition;
    const location = clean(data, "location", "A localização", 120);

    if (!SERIES.includes(series) || !CONDITIONS.includes(condition)) {
        throw new Problem("Selecione uma série e um estado de conservação válidos.");
    }

    for (const b of db.books) {
        if (subject.toLocaleLowerCase() === b.subject.toLocaleLowerCase()) {
            subject = b.subject;
            break;
        }
    }

    db.books.push({
        id: ++db.seq.books,
        owner_id: userId,
        title,
        series,
        subject,
        condition,
        location,
        status: "Disponível",
    });
    return "Livro publicado no catálogo.";
}

function requestBook(userId, book, data) {
    if (book.owner_id === userId) {
        throw new Problem("Você não pode solicitar seu próprio livro.", 403);
    }
    if (book.status !== "Disponível") {
        throw new Problem("Este livro não está mais disponível.", 409);
    }
    const existing = db.requests.some(
        (r) => r.book_id === book.id && r.student_id === userId && r.status === "Aguardando"
    );
    if (existing) {
        throw new Problem("Você já tem uma solicitação para este livro.", 409);
    }

    const bookMap = new Map(db.books.map((b) => [b.id, b]));
    const totalOpen = db.requests.filter((r) => {
        if (r.student_id !== userId) return false;
        const b = bookMap.get(r.book_id);
        return r.status === "Aguardando" || (r.status === "Aceita" && b?.status === "Reservado");
    }).length;

    if (totalOpen >= 3) {
        throw new Problem("Você já tem 3 solicitações em aberto.", 409);
    }

    const message = clean(data, "message", "A mensagem", 500);
    const reqId = ++db.seq.requests;
    db.requests.push({
        id: reqId,
        book_id: book.id,
        student_id: userId,
        message,
        status: "Aguardando",
    });
    return reqId;
}

function changeBook(userId, book, action, data) {
    if (action === "request") {
        return requestBook(userId, book, data);
    }
    if (book.owner_id !== userId) {
        throw new Problem("Somente o doador pode realizar esta ação.", 403);
    }
    if (action === "accept") {
        const requestId = data?.requestId;
        if (!Number.isInteger(requestId) || requestId <= 0) {
            throw new Problem("Selecione uma solicitação válida.");
        }
        const target =
            book.status === "Disponível"
                ? db.requests.find(
                    (r) => r.id === requestId && r.book_id === book.id && r.status === "Aguardando"
                )
                : null;
        if (!target) {
            throw new Problem("Esta solicitação não está mais disponível para aceite.", 409);
        }
        target.status = "Aceita";
        for (const r of db.requests) {
            if (r.book_id === book.id && r.status === "Aguardando") {
                r.status = "Recusada";
            }
        }
        book.status = "Reservado";
        return "Solicitação aceita. O livro está reservado.";
    }
    if (book.status !== "Reservado") {
        throw new Problem("Esta ação exige um livro reservado.", 409);
    }
    if (action === "cancel") {
        for (const r of db.requests) {
            if (r.book_id === book.id && r.status === "Aceita") {
                r.status = "Cancelada";
            }
        }
        book.status = "Disponível";
        return "Reserva cancelada. O livro voltou ao catálogo.";
    }
    book.status = "Doado";
    return "Entrega confirmada. A doação já aparece no painel.";
}

function conversation(userId, requestId, body = null) {
    const reqItem = db.requests.find((r) => r.id === requestId);
    const book = reqItem ? db.books.find((b) => b.id === reqItem.book_id) : null;
    if (!reqItem || !book || (book.owner_id !== userId && reqItem.student_id !== userId)) {
        throw new Problem("Conversa não encontrada.", 404);
    }

    const owner = db.students.find((s) => s.id === book.owner_id);
    const requester = db.students.find((s) => s.id === reqItem.student_id);
    const writable =
        (reqItem.status === "Aguardando" || reqItem.status === "Aceita") && book.status !== "Doado";

    if (body !== null) {
        if (!writable) {
            throw new Problem("Esta conversa está encerrada.", 409);
        }
        const message = clean(body, "message", "A mensagem", 1000);
        db.chat_messages.push({
            id: ++db.seq.chat_messages,
            request_id: requestId,
            sender_id: userId,
            body: message,
            created_at: Date.now(),
        });
    }

    const messages = db.chat_messages
        .filter((m) => m.request_id === requestId)
        .sort((a, b) => a.id - b.id)
        .slice(-100)
        .map(({ id, sender_id, body: msgBody, created_at }) => ({
            id,
            sender_id,
            body: msgBody,
            created_at,
        }));

    messages.unshift({ id: 0, sender_id: reqItem.student_id, body: reqItem.message });

    return {
        id: requestId,
        title: book.title,
        location: book.location,
        person: book.owner_id === userId ? requester?.name || "" : owner?.name || "",
        writable,
        messages,
    };
}

function sessionToken(req) {
    const cookie = req.headers.cookie || "";
    const match = cookie.match(/(?:^|;\s*)folha_session=([A-Za-z0-9_-]{43})(?:;|$)/);
    return match ? match[1] : "";
}

function currentStudent(req) {
    const token = sessionToken(req);
    if (!token) return null;
    const now = Math.floor(Date.now() / 1000);
    const hash = tokenDigest(token);
    const session = db.sessions.find((s) => s.token_hash === hash && s.expires > now);
    if (!session) return null;
    const student = db.students.find((s) => s.id === session.student_id);
    return student ? { id: student.id, name: student.name } : null;
}

function setSecurityHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    );
}

function respondJson(res, status, data, cookie = null) {
    const body = Buffer.from(JSON.stringify(data), "utf-8");
    setSecurityHeaders(res);
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Content-Length", body.length);
    res.setHeader("Cache-Control", "no-store");
    if (cookie !== null) {
        const [value, age] = cookie;
        const secure = process.env.FOLHA_SECURE_COOKIE === "1" ? "; Secure" : "";
        res.setHeader(
            "Set-Cookie",
            `folha_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure}`
        );
    }
    res.writeHead(status);
    res.end(body);
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        const contentType = (req.headers["content-type"] || "").split(";")[0].trim();
        if (contentType !== "application/json") {
            return reject(new Problem("Envie os dados no formato JSON.", 415));
        }
        const chunks = [];
        let totalBytes = 0;
        req.on("data", (chunk) => {
            totalBytes += chunk.length;
            if (totalBytes > 8192) {
                req.destroy();
                reject(new Problem("Tamanho de requisição inválido."));
            } else {
                chunks.push(chunk);
            }
        });
        req.on("end", () => {
            if (totalBytes === 0) {
                return reject(new Problem("Tamanho de requisição inválido."));
            }
            try {
                const parsed = JSON.parse(Buffer.concat(chunks).toString("utf-8"));
                if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                    return reject(new Problem("Os dados enviados são inválidos."));
                }
                resolve(parsed);
            } catch {
                reject(new Problem("Os dados enviados são inválidos."));
            }
        });
        req.on("error", () => reject(new Problem("Os dados enviados são inválidos.")));
    });
}

function mutate(req, pathname, data) {
    if (pathname === "/api/register" || pathname === "/api/login") {
        const [student, token] = signIn(data, pathname === "/api/register");
        return [pathname === "/api/register" ? 201 : 200, { student }, [token, SESSION_AGE]];
    }
    if (pathname === "/api/logout") {
        const hash = tokenDigest(sessionToken(req));
        db.sessions = db.sessions.filter((s) => s.token_hash !== hash);
        return [200, { message: "Você saiu da sua conta." }, ["", 0]];
    }

    const student = currentStudent(req);
    if (!student) {
        throw new Problem("Entre na sua conta para continuar.", 401);
    }
    const userId = student.id;

    const chatMatch = pathname.match(/^\/api\/chats\/([0-9]{1,18})$/);
    if (chatMatch) {
        return [201, conversation(userId, Number(chatMatch[1]), data), null];
    }
    if (pathname === "/api/books") {
        return [201, { message: offerBook(userId, data) }, null];
    }
    const actionMatch = pathname.match(/^\/api\/books\/([0-9]{1,18})\/(request|accept|cancel|confirm)$/);
    if (!actionMatch) {
        throw new Problem("Ação não encontrada.", 404);
    }
    const book = db.books.find((b) => b.id === Number(actionMatch[1]));
    if (!book) {
        throw new Problem("Livro não encontrado.", 404);
    }
    const result = changeBook(userId, book, actionMatch[2], data);
    if (actionMatch[2] === "request") {
        return [201, { message: "Solicitação enviada ao doador.", requestId: result }, null];
    }
    return [200, { message: result }, null];
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = url.pathname;

    if (req.method === "GET") {
        if (pathname === "/api/state") {
            return respondJson(res, 200, snapshot(currentStudent(req)));
        }
        const chatMatch = pathname.match(/^\/api\/chats\/([0-9]{1,18})$/);
        if (chatMatch) {
            try {
                const student = currentStudent(req);
                if (!student) throw new Problem("Entre na sua conta para continuar.", 401);
                return respondJson(res, 200, conversation(student.id, Number(chatMatch[1])));
            } catch (err) {
                if (err instanceof Problem) return respondJson(res, err.status, { error: err.message });
                return respondJson(res, 500, { error: "Erro interno no servidor." });
            }
        }
        if (!Object.prototype.hasOwnProperty.call(STATIC, pathname)) {
            return respondJson(res, 404, { error: "Página não encontrada." });
        }
        const [filename, mime] = STATIC[pathname];
        const body = fs.readFileSync(path.join(ROOT, filename));
        setSecurityHeaders(res);
        res.setHeader("Content-Type", `${mime}; charset=utf-8`);
        res.setHeader("Content-Length", body.length);
        res.writeHead(200);
        return res.end(body);
    }

    if (req.method === "POST") {
        const backup = JSON.stringify(db);
        try {
            if (req.headers["sec-fetch-site"] === "cross-site") {
                throw new Problem("Origem da solicitação inválida.", 403);
            }
            const data = await readJsonBody(req);
            const [status, result, cookie] = mutate(req, pathname, data);
            saveDb(db);
            return respondJson(res, status, result, cookie);
        } catch (err) {
            db = JSON.parse(backup);
            if (err instanceof Problem) return respondJson(res, err.status, { error: err.message });
            return respondJson(res, 500, { error: "Erro interno no servidor." });
        }
    }

    respondJson(res, 405, { error: "Método não permitido." });
});

server.listen(ARGS.port, ARGS.host, () => {
    console.log(`Folha em Folha em http://${ARGS.host}:${ARGS.port}`);
});