import sqlite3
from contextlib import closing
from pathlib import Path

from flask import Flask, abort, jsonify, request, send_from_directory

BASE = Path(__file__).parent
app = Flask(__name__, static_folder=None)
app.config["DATABASE"] = BASE / "board.db"


def db():
    conn = sqlite3.connect(app.config["DATABASE"])
    conn.row_factory = sqlite3.Row  # 결과를 row["title"]처럼 꺼낼 수 있게
    return conn


def init_db():
    with closing(db()) as conn:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS posts (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            author TEXT NOT NULL,
            tags TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        );
        CREATE TABLE IF NOT EXISTS comments (
            id INTEGER PRIMARY KEY,
            post_id INTEGER NOT NULL REFERENCES posts(id),
            author TEXT NOT NULL,
            body TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
        );
        """)


def required_fields(*names):
    """요청 JSON에서 필수 값을 꺼낸다. 비어 있으면 400 에러."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        abort(400, "JSON 객체를 보내야 합니다.")
    values = []
    for name in names:
        value = data.get(name)
        if not isinstance(value, str) or not value.strip():
            abort(400, f"{name} 값이 필요합니다.")
        values.append(value.strip())
    return values


def find_post(conn, post_id):
    row = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
    if row is None:
        abort(404, "게시글이 없습니다.")
    return dict(row)


# ---------- 화면 파일 ----------
# 폴더 전체를 열면 app.py와 board.db까지 노출되므로 3개만 허용한다.

@app.get("/")
def index():
    return send_from_directory(BASE, "index.html")


@app.get("/<any('style.css', 'app.js'):name>")
def asset(name):
    return send_from_directory(BASE, name)


# ---------- 게시판 API ----------

@app.get("/api/posts")
def list_posts():
    with closing(db()) as conn:
        rows = conn.execute("SELECT * FROM posts ORDER BY id DESC").fetchall()
    return jsonify([dict(row) for row in rows])


@app.get("/api/posts/<int:post_id>")
def get_post(post_id):
    with closing(db()) as conn:
        post = find_post(conn, post_id)
        comments = conn.execute(
            "SELECT author, body, created_at FROM comments WHERE post_id = ? ORDER BY id",
            (post_id,),
        ).fetchall()
    post["comments"] = [dict(row) for row in comments]
    return jsonify(post)


@app.post("/api/posts")
def create_post():
    title, body, author = required_fields("title", "body", "author")
    tags = str(request.get_json().get("tags") or "").strip()
    with closing(db()) as conn, conn:  # 두 번째 conn: 끝나면 저장(commit)
        cursor = conn.execute(
            "INSERT INTO posts (title, body, author, tags) VALUES (?, ?, ?, ?)",
            (title, body, author, tags),
        )
        post = find_post(conn, cursor.lastrowid)
    return jsonify(post), 201


@app.post("/api/posts/<int:post_id>/comments")
def create_comment(post_id):
    author, body = required_fields("author", "body")
    with closing(db()) as conn, conn:
        find_post(conn, post_id)
        conn.execute(
            "INSERT INTO comments (post_id, author, body) VALUES (?, ?, ?)",
            (post_id, author, body),
        )
    return jsonify({"ok": True}), 201


# RAG(/api/rag/ask)와 Agent(/api/agent/run)는 아직 만들지 않았다.

init_db()

if __name__ == "__main__":
    app.run(debug=True)
