"""AI 게시판 도우미 - 게시판 웹앱 (Flask + Jinja2 + MongoDB)."""
import os
import re
from datetime import datetime

from bson import ObjectId
from bson.errors import InvalidId
from flask import Flask, abort, jsonify, render_template, request

from db import posts, serialize_comment, serialize_post

app = Flask(__name__)
app.json.ensure_ascii = False  # 한글 그대로 응답

TITLE_MAX = 100
BODY_MAX = 5000
AUTHOR_MAX = 30
COMMENT_MAX = 1000
TAG_MAX = 20
TAGS_LIMIT = 5


# ---------- 공통 ----------

def error(msg, status=400):
    return jsonify({"result": "fail", "msg": msg}), status


def to_object_id(post_id):
    try:
        return ObjectId(post_id)
    except (InvalidId, TypeError):
        return None


def clean_text(value):
    return value.strip() if isinstance(value, str) else ""


def parse_tags(raw):
    """'RAG, embedding' 문자열 또는 리스트 -> 중복 없는 태그 리스트."""
    if isinstance(raw, str):
        raw = raw.split(",")
    if not isinstance(raw, list):
        return []
    tags = []
    for t in raw:
        t = clean_text(t).lstrip("#")
        if t and t not in tags:
            tags.append(t[:TAG_MAX])
    return tags[:TAGS_LIMIT]


# ---------- 화면 ----------

@app.route("/")
def page_list():
    return render_template("list.html")


@app.route("/posts/<post_id>")
def page_detail(post_id):
    if to_object_id(post_id) is None:
        abort(404)
    return render_template("detail.html", post_id=post_id)


@app.route("/write")
def page_write():
    return render_template("write.html")


@app.route("/assistant")
def page_assistant():
    return render_template("assistant.html")


# ---------- 게시글 API ----------

@app.get("/api/posts")
def list_posts():
    """게시글 목록. ?q=검색어 ?tag=태그 로 간단 필터."""
    query = {}
    q = clean_text(request.args.get("q"))
    tag = clean_text(request.args.get("tag"))
    if q:
        pattern = re.compile(re.escape(q), re.IGNORECASE)
        query["$or"] = [{"title": pattern}, {"body": pattern}]
    if tag:
        query["tags"] = tag

    docs = posts.find(query).sort("created_at", -1)
    return jsonify({"result": "success", "posts": [serialize_post(d, with_body=False) for d in docs]})


@app.get("/api/posts/<post_id>")
def get_post(post_id):
    oid = to_object_id(post_id)
    if oid is None:
        return error("잘못된 게시글 ID입니다.")
    doc = posts.find_one({"_id": oid})
    if doc is None:
        return error("게시글을 찾을 수 없습니다.", 404)
    return jsonify({"result": "success", "post": serialize_post(doc)})


@app.post("/api/posts")
def create_post():
    data = request.get_json(silent=True) or {}
    title = clean_text(data.get("title"))
    body = clean_text(data.get("body"))
    author = clean_text(data.get("author")) or "익명"
    tags = parse_tags(data.get("tags", []))

    if not title:
        return error("제목을 입력해주세요.")
    if not body:
        return error("본문을 입력해주세요.")
    if len(title) > TITLE_MAX:
        return error(f"제목은 {TITLE_MAX}자 이하로 입력해주세요.")
    if len(body) > BODY_MAX:
        return error(f"본문은 {BODY_MAX}자 이하로 입력해주세요.")
    if len(author) > AUTHOR_MAX:
        return error(f"작성자는 {AUTHOR_MAX}자 이하로 입력해주세요.")

    doc = {
        "title": title,
        "body": body,
        "author": author,
        "tags": tags,
        "comments": [],
        "created_at": datetime.now().replace(microsecond=0),
    }
    result = posts.insert_one(doc)
    doc["_id"] = result.inserted_id
    return jsonify({"result": "success", "post": serialize_post(doc)}), 201


@app.post("/api/posts/<post_id>/comments")
def create_comment(post_id):
    oid = to_object_id(post_id)
    if oid is None:
        return error("잘못된 게시글 ID입니다.")

    data = request.get_json(silent=True) or {}
    body = clean_text(data.get("body"))
    author = clean_text(data.get("author")) or "익명"
    if not body:
        return error("댓글 내용을 입력해주세요.")
    if len(body) > COMMENT_MAX:
        return error(f"댓글은 {COMMENT_MAX}자 이하로 입력해주세요.")
    if len(author) > AUTHOR_MAX:
        return error(f"작성자는 {AUTHOR_MAX}자 이하로 입력해주세요.")

    comment = {"author": author, "body": body, "created_at": datetime.now().replace(microsecond=0)}
    result = posts.update_one({"_id": oid}, {"$push": {"comments": comment}})
    if result.matched_count == 0:
        return error("게시글을 찾을 수 없습니다.", 404)
    return jsonify({"result": "success", "comment": serialize_comment(comment)}), 201


@app.get("/api/tags")
def list_tags():
    """태그별 게시글 수 (목록 화면 필터용)."""
    pipeline = [
        {"$unwind": "$tags"},
        {"$group": {"_id": "$tags", "count": {"$sum": 1}}},
        {"$sort": {"count": -1, "_id": 1}},
    ]
    tags = [{"name": t["_id"], "count": t["count"]} for t in posts.aggregate(pipeline)]
    return jsonify({"result": "success", "tags": tags})


# ---------- AI API (Day 2~5에서 구현) ----------

@app.post("/api/rag/ask")
def rag_ask():
    return error("RAG 기능은 아직 구현 전입니다.", 501)


@app.post("/api/agent/run")
def agent_run():
    return error("Agent 기능은 아직 구현 전입니다.", 501)


@app.post("/api/posts/<post_id>/summary")
def summarize_post(post_id):
    return error("AI 요약 기능은 아직 구현 전입니다.", 501)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True)
