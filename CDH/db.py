"""MongoDB 연결과 게시글 직렬화 도우미."""
import os
from datetime import datetime

import certifi
from dotenv import load_dotenv
from pymongo import MongoClient

load_dotenv()

MONGO_URI = os.environ.get("MONGO_URI", "mongodb://localhost:27017")
MONGO_DB = os.environ.get("MONGO_DB", "jungle_board")

# Atlas(mongodb+srv)면 certifi 인증서로 TLS 검증, 로컬이면 그대로 연결
if MONGO_URI.startswith("mongodb+srv"):
    client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
else:
    client = MongoClient(MONGO_URI)

db = client[MONGO_DB]
posts = db["posts"]


def iso(dt):
    """datetime -> ISO 문자열 (초 단위)."""
    if isinstance(dt, datetime):
        return dt.isoformat(timespec="seconds")
    return dt


def serialize_comment(c):
    return {
        "author": c.get("author", ""),
        "body": c.get("body", ""),
        "created_at": iso(c.get("created_at")),
    }


def serialize_post(doc, with_body=True):
    """Mongo 문서 -> 과제 명세 JSON 형태."""
    data = {
        "id": str(doc["_id"]),
        "title": doc.get("title", ""),
        "author": doc.get("author", ""),
        "tags": doc.get("tags", []),
        "created_at": iso(doc.get("created_at")),
        "comment_count": len(doc.get("comments", [])),
    }
    if with_body:
        data["body"] = doc.get("body", "")
        data["comments"] = [serialize_comment(c) for c in doc.get("comments", [])]
    return data
