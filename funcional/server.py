import argparse
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
SERIES = [f"{year}º ano" for year in range(6, 10)] + [f"{year}ª série do EM" for year in range(1, 4)]
CONDITIONS = ["Novo", "Bom", "Regular", "Ruim"]
SESSION_AGE = 7 * 24 * 60 * 60
STATIC = {
    "/": ("index.html", "text/html"),
    "/offline/storage.js": ("offline/storage.js", "text/javascript"),
    "/app.js": ("app.js", "text/javascript"),
    "/style.css": ("style.css", "text/css"),
}
SCHEMA = """
CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    salt TEXT NOT NULL,
    password_hash TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id),
    expires INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY,
    owner_id INTEGER NOT NULL REFERENCES students(id),
    title TEXT NOT NULL,
    series TEXT NOT NULL,
    subject TEXT NOT NULL,
    condition TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Disponível' CHECK(status IN ('Disponível','Reservado','Doado'))
);
CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES books(id),
    student_id INTEGER NOT NULL REFERENCES students(id),
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Aguardando' CHECK(status IN ('Aguardando','Aceita','Recusada','Cancelada'))
);
CREATE TABLE IF NOT EXISTS chat_messages (
    id INTEGER PRIMARY KEY,
    request_id INTEGER NOT NULL REFERENCES requests(id),
    sender_id INTEGER NOT NULL REFERENCES students(id),
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_request_order ON chat_messages(request_id, id);
CREATE INDEX IF NOT EXISTS request_book ON requests(book_id, id);
CREATE INDEX IF NOT EXISTS request_student ON requests(student_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS one_accepted ON requests(book_id) WHERE status = 'Aceita';
CREATE UNIQUE INDEX IF NOT EXISTS one_per_student ON requests(book_id, student_id)
WHERE status IN ('Aguardando','Aceita');
"""


class Problem(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.status = status


def connect(path):
    db = sqlite3.connect(path, timeout=10, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def clean(data, field, label, maximum):
    raw = data.get(field)
    value = " ".join(raw.split()) if isinstance(raw, str) else ""
    if not 1 <= len(value) <= maximum:
        raise Problem(f"{label} deve ter de 1 a {maximum} caracteres.")
    return value


def password_digest(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1).hex()


def token_digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def sign_in(db, data, register):
    username = clean(data, "username", "O usuário", 30).lower()
    password = data.get("password")
    if not re.fullmatch(r"[a-z0-9._-]{3,30}", username):
        raise Problem("Use de 3 a 30 letras sem acento, números ou os sinais . _ - no usuário.")
    if not isinstance(password, str) or not 8 <= len(password) <= 128:
        raise Problem("A senha deve ter de 8 a 128 caracteres.")
    if register:
        name = clean(data, "name", "O nome", 60)
        salt = secrets.token_hex(16)
        password_hash = password_digest(password, salt)
        try:
            student_id = db.execute(
                "INSERT INTO students(name,username,salt,password_hash) VALUES (?,?,?,?)",
                (name, username, salt, password_hash),
            ).lastrowid
        except sqlite3.IntegrityError as exc:
            raise Problem("Esse nome de usuário já está em uso.", 409) from exc
    else:
        student = db.execute("SELECT * FROM students WHERE username = ?", (username,)).fetchone()
        salt = student["salt"] if student else "0" * 32
        expected = student["password_hash"] if student else "0" * 128
        matches = hmac.compare_digest(password_digest(password, salt), expected)
        if not student or not matches:
            raise Problem("Usuário ou senha incorretos.", 401)
        student_id, name = student["id"], student["name"]
    token = secrets.token_urlsafe(32)
    now = int(time.time())
    db.execute("DELETE FROM sessions WHERE expires <= ?", (now,))
    db.execute("INSERT INTO sessions VALUES (?,?,?)", (token_digest(token), student_id, now + SESSION_AGE))
    return {"id": student_id, "name": name}, token


def rows(db, sql, params=()):
    return [dict(row) for row in db.execute(sql, params)]


def snapshot(db, student):
    catalog = rows(db, """
        SELECT b.*, s.name AS owner FROM books b JOIN students s ON s.id = b.owner_id
        WHERE b.status = 'Disponível' ORDER BY b.id DESC
    """)
    summary = rows(db, """
        SELECT series, subject, COUNT(*) AS total
        FROM books WHERE status = 'Doado' GROUP BY series, subject ORDER BY series, subject
    """)
    result = {"student": student, "catalog": catalog, "summary": summary,
              "series": SERIES, "conditions": CONDITIONS, "offers": [],
              "sent": [], "received": [], "openCount": 0}
    if student:
        user = (student["id"],)
        result["offers"] = rows(db, "SELECT * FROM books WHERE owner_id = ? ORDER BY id DESC", user)
        result["received"] = rows(db, """
            SELECT r.*, b.title, s.name AS requester FROM requests r
            JOIN books b ON b.id = r.book_id JOIN students s ON s.id = r.student_id
            WHERE b.owner_id = ? ORDER BY r.id
        """, user)
        result["sent"] = rows(db, """
            SELECT r.*, b.title, b.status AS book_status, b.series, b.subject, s.name AS owner
            FROM requests r JOIN books b ON b.id = r.book_id JOIN students s ON s.id = b.owner_id
            WHERE r.student_id = ? ORDER BY r.id DESC
        """, user)
        result["openCount"] = sum(
            r["status"] == "Aguardando" or (r["status"] == "Aceita" and r["book_status"] == "Reservado")
            for r in result["sent"]
        )
    return result


def offer_book(db, user, data):
    title = clean(data, "title", "O título", 120)
    series = data.get("series")
    subject = clean(data, "subject", "A disciplina", 60)
    condition = data.get("condition")
    location = clean(data, "location", "A localização", 120)
    if series not in SERIES or condition not in CONDITIONS:
        raise Problem("Selecione uma série e um estado de conservação válidos.")
    # Reuse the spelling of an existing discipline in the catalog and reports.
    for row in db.execute("SELECT DISTINCT subject FROM books"):
        if subject.casefold() == row["subject"].casefold():
            subject = row["subject"]
            break
    db.execute("INSERT INTO books(owner_id,title,series,subject,condition,location) VALUES (?,?,?,?,?,?)",
               (user, title, series, subject, condition, location))
    return "Livro publicado no catálogo."


def request_book(db, user, book, data):
    if book["owner_id"] == user:
        raise Problem("Você não pode solicitar seu próprio livro.", 403)
    if book["status"] != "Disponível":
        raise Problem("Este livro não está mais disponível.", 409)
    if db.execute("""
        SELECT 1 FROM requests WHERE book_id = ? AND student_id = ? AND status = 'Aguardando'
    """, (book["id"], user)).fetchone():
        raise Problem("Você já tem uma solicitação para este livro.", 409)
    total = db.execute("""
        SELECT COUNT(*) FROM requests r JOIN books b ON b.id = r.book_id
        WHERE r.student_id = ? AND
            (r.status = 'Aguardando' OR (r.status = 'Aceita' AND b.status = 'Reservado'))
    """, (user,)).fetchone()[0]
    if total >= 3:
        raise Problem("Você já tem 3 solicitações em aberto.", 409)
    message = clean(data, "message", "A mensagem", 500)
    row = db.execute("INSERT INTO requests(book_id,student_id,message) VALUES (?,?,?)",
                     (book["id"], user, message))
    return row.lastrowid


def change_book(db, user, book, action, data):
    if action == "request":
        return request_book(db, user, book, data)
    if book["owner_id"] != user:
        raise Problem("Somente o doador pode realizar esta ação.", 403)
    book_id = book["id"]
    if action == "accept":
        request_id = data.get("requestId")
        if type(request_id) is not int or not 0 < request_id <= 2**63 - 1:
            raise Problem("Selecione uma solicitação válida.")
        updated = db.execute("""
            UPDATE requests SET status = 'Aceita' WHERE id = ? AND book_id = ? AND status = 'Aguardando'
        """, (request_id, book_id)).rowcount if book["status"] == "Disponível" else 0
        if not updated:
            raise Problem("Esta solicitação não está mais disponível para aceite.", 409)
        db.execute("UPDATE requests SET status = 'Recusada' WHERE book_id = ? AND status = 'Aguardando'",
                   (book_id,))
        db.execute("UPDATE books SET status = 'Reservado' WHERE id = ?", (book_id,))
        return "Solicitação aceita. O livro está reservado."
    if book["status"] != "Reservado":
        raise Problem("Esta ação exige um livro reservado.", 409)
    if action == "cancel":
        db.execute("UPDATE requests SET status = 'Cancelada' WHERE book_id = ? AND status = 'Aceita'",
                   (book_id,))
        db.execute("UPDATE books SET status = 'Disponível' WHERE id = ?", (book_id,))
        return "Reserva cancelada. O livro voltou ao catálogo."
    db.execute("UPDATE books SET status = 'Doado' WHERE id = ?", (book_id,))
    return "Entrega confirmada. A doação já aparece no painel."


def conversation(db, user, request_id, body=None):
    chat = db.execute("""
        SELECT r.*, b.title, b.owner_id, b.location, b.status AS book_status,
               owner.name AS owner, requester.name AS requester
        FROM requests r JOIN books b ON b.id = r.book_id
        JOIN students owner ON owner.id = b.owner_id
        JOIN students requester ON requester.id = r.student_id
        WHERE r.id = ? AND (b.owner_id = ? OR r.student_id = ?)
    """, (request_id, user, user)).fetchone()
    if not chat:
        raise Problem("Conversa não encontrada.", 404)
    writable = chat["status"] in ("Aguardando", "Aceita") and chat["book_status"] != "Doado"
    if body is not None:
        if not writable:
            raise Problem("Esta conversa está encerrada.", 409)
        message = clean(body, "message", "A mensagem", 1000)
        db.execute("INSERT INTO chat_messages(request_id,sender_id,body,created_at) VALUES (?,?,?,?)",
                   (request_id, user, message, int(time.time() * 1000)))
    messages = rows(db, """
        SELECT * FROM (SELECT id,sender_id,body,created_at FROM chat_messages
        WHERE request_id = ? ORDER BY id DESC LIMIT 100) ORDER BY id
    """, (request_id,))
    messages.insert(0, {"id": 0, "sender_id": chat["student_id"], "body": chat["message"]})
    return {"id": request_id, "title": chat["title"], "location": chat["location"],
            "person": chat["requester"] if chat["owner_id"] == user else chat["owner"],
            "writable": writable, "messages": messages}


class Handler(BaseHTTPRequestHandler):
    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        super().end_headers()

    def respond(self, status, data, cookie=None):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if cookie is not None:
            value, age = cookie
            secure = "; Secure" if self.server.secure_cookie else ""
            self.send_header("Set-Cookie",
                             f"folha_session={value}; Path=/; HttpOnly; SameSite=Lax; Max-Age={age}{secure}")
        self.end_headers()
        self.wfile.write(body)

    def session_token(self):
        cookie = self.headers.get("Cookie", "")
        match = re.search(r"(?:^|;\s*)folha_session=([A-Za-z0-9_-]{43})(?:;|$)", cookie)
        return match.group(1) if match else ""

    def current_student(self, db):
        token = self.session_token()
        if not token:
            return None
        student = db.execute("""
            SELECT s.id, s.name FROM sessions c JOIN students s ON s.id = c.student_id
            WHERE c.token_hash = ? AND c.expires > ?
        """, (token_digest(token), int(time.time()))).fetchone()
        return dict(student) if student else None

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/state":
            with closing(connect(self.server.database)) as db:
                db.execute("BEGIN")
                self.respond(200, snapshot(db, self.current_student(db)))
            return
        chat = re.fullmatch(r"/api/chats/([0-9]{1,18})", path)
        if chat:
            try:
                with closing(connect(self.server.database)) as db:
                    db.execute("BEGIN")
                    student = self.current_student(db)
                    if not student:
                        raise Problem("Entre na sua conta para continuar.", 401)
                    self.respond(200, conversation(db, student["id"], int(chat[1])))
            except Problem as exc:
                self.respond(exc.status, {"error": str(exc)})
            return
        if path not in STATIC:
            self.respond(404, {"error": "Página não encontrada."})
            return
        filename, mime = STATIC[path]
        body = (ROOT / filename).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", f"{mime}; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_data(self):
        if self.headers.get_content_type() != "application/json":
            raise Problem("Envie os dados no formato JSON.", 415)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 8192:
                raise Problem("Tamanho de requisição inválido.")
            data = json.loads(self.rfile.read(size))
        except (ValueError, UnicodeError) as exc:
            raise Problem("Os dados enviados são inválidos.") from exc
        if not isinstance(data, dict):
            raise Problem("Os dados enviados são inválidos.")
        return data

    def do_POST(self):
        try:
            if self.headers.get("Sec-Fetch-Site") == "cross-site":
                raise Problem("Origem da solicitação inválida.", 403)
            data = self.read_data()
            with closing(connect(self.server.database)) as db:
                db.execute("BEGIN IMMEDIATE")
                status, result, cookie = self.mutate(db, urlsplit(self.path).path, data)
                db.commit()
            self.respond(status, result, cookie)
        except Problem as exc:
            self.respond(exc.status, {"error": str(exc)})

    def mutate(self, db, path, data):
        if path in ("/api/register", "/api/login"):
            student, token = sign_in(db, data, path == "/api/register")
            return 201 if path == "/api/register" else 200, {"student": student}, (token, SESSION_AGE)
        if path == "/api/logout":
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (token_digest(self.session_token()),))
            return 200, {"message": "Você saiu da sua conta."}, ("", 0)

        student = self.current_student(db)
        if not student:
            raise Problem("Entre na sua conta para continuar.", 401)
        user = student["id"]
        chat = re.fullmatch(r"/api/chats/([0-9]{1,18})", path)
        if chat:
            return 201, conversation(db, user, int(chat[1]), data), None
        if path == "/api/books":
            return 201, {"message": offer_book(db, user, data)}, None
        action = re.fullmatch(r"/api/books/([0-9]{1,18})/(request|accept|cancel|confirm)", path)
        if not action:
            raise Problem("Ação não encontrada.", 404)
        book = db.execute("SELECT * FROM books WHERE id = ?", (int(action[1]),)).fetchone()
        if book is None:
            raise Problem("Livro não encontrado.", 404)
        result = change_book(db, user, book, action[2], data)
        if action[2] == "request":
            return 201, {"message": "Solicitação enviada ao doador.", "requestId": result}, None
        return 200, {"message": result}, None


def main():
    parser = argparse.ArgumentParser(description="Servidor do Folha em Folha")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--db", type=Path, default=ROOT / "folha.sqlite3")
    args = parser.parse_args()
    with closing(connect(args.db)) as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript(SCHEMA)
        if not any(col["name"] == "location" for col in db.execute("PRAGMA table_info(books)")):
            db.execute("ALTER TABLE books ADD COLUMN location TEXT NOT NULL DEFAULT ''")
    with ThreadingHTTPServer((args.host, args.port), Handler) as server:
        server.database = args.db
        server.secure_cookie = os.environ.get("FOLHA_SECURE_COOKIE") == "1"
        print(f"Folha em Folha em http://{args.host}:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
