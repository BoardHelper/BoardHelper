import json
import math
import os
import sys
from contextlib import closing
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types

from app import db

BASE = Path(__file__).parent
load_dotenv(BASE / ".env")            # .env의 키를 읽어온다

CHUNK_SIZE = 200  # 조각 하나의 글자 
OVERLAP = 40      # 앞 조각과 겹치는 글자 수
EMBED_MODEL = "gemini-embedding-2"
INDEX_PATH = BASE / "index.json"      # 벡터를 저장할 파일
TOP_K = 3          # 상위 몇 개를 가져올지
THRESHOLD = 0.5    # 이 점수보다 낮으면 버림 (임시값, 실제 점수를 보고 조정)


def make_document(post, comments):
    """제목, 태그, 본문, 댓글을 문자열 하나로 합친다."""
    lines = [
        f"제목: {post['title']}",
        f"태그: {post['tags']}",
        f"본문: {post['body']}",
    ]
    for comment in comments:
        lines.append(f"댓글: {comment['body']}")
    return "\n".join(lines)


def split_chunks(text, size=CHUNK_SIZE, overlap=OVERLAP):
    """size 글자씩 자르되, 앞 조각과 overlap 글자만큼 겹치게 한다."""
    step = size - overlap
    return [text[i:i + size] for i in range(0, max(len(text) - overlap, 1), step)]


def load_chunks():
    """DB의 모든 게시글을 조각 목록으로 만든다."""
    chunks = []
    with closing(db()) as conn:
        for post in conn.execute("SELECT * FROM posts").fetchall():
            comments = conn.execute(
                "SELECT body FROM comments WHERE post_id = ? ORDER BY id", (post["id"],)
            ).fetchall()
            for text in split_chunks(make_document(post, comments)):
                chunks.append({"post_id": post["id"], "title": post["title"], "text": text})
    return chunks


def embed(texts):
    """글 목록을 보내면 같은 개수의 벡터 목록을 돌려준다."""
    if not os.getenv("GEMINI_API_KEY"):
        raise SystemExit(".env 파일의 GEMINI_API_KEY= 뒤에 키를 넣고 저장하세요.")
    client = genai.Client()
    # 글마다 Content로 감싸야 글마다 벡터가 하나씩 나온다.
    contents = [types.Content(parts=[types.Part.from_text(text=t)]) for t in texts]
    result = client.models.embed_content(model=EMBED_MODEL, contents=contents)
    return [e.values for e in result.embeddings]


def build_index():
    """모든 조각을 벡터로 바꿔서 index.json에 저장한다."""
    chunks = load_chunks()
    # "title: ... | text: ..."는 Gemini가 정한 '검색될 문서' 표시 형식
    inputs = [f"title: {c['title']} | text: {c['text']}" for c in chunks]

    vectors = []
    for i in range(0, len(inputs), 50):  # 50개씩 나눠서 요청
        vectors += embed(inputs[i:i + 50])
    assert len(vectors) == len(chunks), "조각 수와 벡터 수가 다릅니다."

    for chunk, vector in zip(chunks, vectors):
        chunk["vector"] = vector

    INDEX_PATH.write_text(json.dumps(chunks, ensure_ascii=False), encoding="utf-8")
    print(f"벡터 {len(chunks)}개 저장")
    print(f"벡터 하나의 길이: {len(chunks[0]['vector'])}")
    print("첫 번째 벡터의 숫자 5개:", chunks[0]["vector"][:5])

def cosine(a, b):
    """두 벡터가 같은 방향일수록 1에 가깝다."""
    dot = sum(x * y for x, y in zip(a, b))
    return dot / (math.hypot(*a) * math.hypot(*b))


def search(question, threshold=THRESHOLD):
    """질문과 비슷한 조각을 최대 TOP_K개 찾는다. 빈 목록이면 근거 부족."""
    if not INDEX_PATH.exists():
        raise SystemExit("index.json이 없습니다. 먼저 인덱스를 만드세요: rag.py")
    chunks = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
    query = embed([f"task: search result | query: {question}"])[0]

    for chunk in chunks:
        chunk["score"] = cosine(query, chunk["vector"])

    chunks.sort(key=lambda c: c["score"], reverse=True)
    return [c for c in chunks[:TOP_K] if c["score"] >= threshold]


# 터미널에서 직접 실행할 때만 동작한다 (다른 파일에서 import하면 실행 안 됨).
if __name__ == "__main__":
    assert split_chunks("ABCDEFGHIJ", 4, 1) == ["ABCD", "DEFG", "GHIJ"]

    if len(sys.argv) > 1:  # rag.py "질문" → 검색
        question = " ".join(sys.argv[1:])
        print(f"질문: {question}")
        for r in search(question, threshold=0):  # 점수를 보려고 전부 통과
            print(f"{r['score']:.3f}  #{r['post_id']} {r['title']}")
    else:                  # rag.py → 인덱스 만들기
        build_index()
