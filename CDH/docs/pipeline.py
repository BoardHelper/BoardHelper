"""
과제 전체 플로우를 한눈에 보는 '의사코드' 파이프라인.
실제 동작 코드가 아니라 구조 설명용 (llm/embed/db는 가짜 함수).

  [게시판 DB] --(문서화/청크/임베딩)--> [벡터 스토어]
        ^                                   |
        |                             RAG 검색 (top-k)
   MCP tools  <---- Agent (분류 → tool 선택 → 실행 → 답변)
        |
   웹 UI: /api/rag/ask, /api/agent/run, 글쓰기 "AI로 점검"
"""

# ── 0. 외부 의존 (가짜) ─────────────────────────────
def embed(text): ...                  # 텍스트 -> 벡터
def llm(prompt): ...                  # LLM 호출
def cosine(a, b): ...                 # 유사도
db = {"posts": []}                    # 게시글 30개+ (seed)
log = print                           # 호출/실행 로그


# ── 1. RAG 인덱싱: 게시글 -> 문서 -> chunk -> embedding ──
def post_to_doc(p):
    comments = "\n".join(c["body"] for c in p["comments"])
    return f"{p['title']}\n{p['body']}\n태그:{p['tags']}\n댓글:{comments}"

def chunk(text, size=500, overlap=50):
    return [text[i:i + size] for i in range(0, len(text), size - overlap)]

INDEX = []  # [(post_id, title, chunk_text, vector)]
def build_index():
    for p in db["posts"]:
        for c in chunk(post_to_doc(p)):
            INDEX.append((p["id"], p["title"], c, embed(c)))


# ── 2. RAG 질의: 질문 -> top-k -> context -> LLM -> 출처 포함 답변 ──
def rag_search(q, k=5, threshold=0.3):
    qv = embed(q)
    scored = sorted(((cosine(qv, v), pid, t, c) for pid, t, c, v in INDEX), reverse=True)
    return [s for s in scored[:k] if s[0] >= threshold]

def rag_ask(question):                                   # POST /api/rag/ask
    hits = rag_search(question)
    if not hits:
        return {"answer": "관련 게시글이 부족해 근거 있는 답변이 어렵습니다.", "sources": []}
    context = "\n---\n".join(f"[{pid}] {t}\n{c}" for _, pid, t, c in hits)
    answer = llm(f"아래 게시글만 근거로 답하고 [id]로 출처 표시.\n{context}\n질문:{question}")
    return {"answer": answer, "sources": [{"id": pid, "title": t} for _, pid, t, _ in hits]}


# ── 3. MCP tools: 입력 검증 + 오류 응답 + 호출 로그 ──
def search_posts(keyword=None, tag=None):
    return [p for p in db["posts"] if (keyword or "") in p["title"] + p["body"] and (not tag or tag in p["tags"])]

def get_post(post_id):
    return next((p for p in db["posts"] if p["id"] == post_id), None) or _raise("post not found")

def suggest_tags(title, body):
    return llm(f"태그 3~5개 추천:\n{title}\n{body}")

def detect_duplicate(text):
    return [{"id": pid, "title": t, "score": s} for s, pid, t, _ in rag_search(text, k=3, threshold=0.75)]

def summarize_thread(post_id):
    return llm(f"게시글과 댓글 흐름 요약:\n{post_to_doc(get_post(post_id))}")

TOOLS = {f.__name__: f for f in (search_posts, get_post, suggest_tags, detect_duplicate, summarize_thread)}

def call_tool(name, **args):
    log("tool_call", name, args)
    if name not in TOOLS:
        return {"ok": False, "error": f"unknown tool {name}"}
    try:
        return {"ok": True, "result": TOOLS[name](**args)}       # (+ 인자 타입/필수값 검증)
    except Exception as e:
        return {"ok": False, "error": str(e)}

def _raise(msg): raise ValueError(msg)


# ── 4. Agent: 분류 -> 계획 -> tool 실행(반복 제한) -> 최종 답변 ──
MAX_STEPS = 5

def classify(request):   # LLM 또는 키워드 규칙
    # -> "qa" | "duplicate_check" | "writing_help" | "summarize" | ...
    return llm(f"요청 유형 분류: {request}")

PLANS = {   # 유형별로 부를 tool 순서
    "qa":              [("rag", {})],
    "duplicate_check": [("detect_duplicate", {}), ("get_post", {}), ("suggest_tags", {})],
    "writing_help":    [("suggest_tags", {})],
    "summarize":       [("summarize_thread", {})],
}

def agent_run(request, post_id=None, title="", body=""):      # POST /api/agent/run
    kind = classify(request)
    used, results, seen = [], [], set()
    for step, (tool, _) in enumerate(PLANS.get(kind, [("rag", {})])):
        if step >= MAX_STEPS or tool in seen:                 # 최대 반복 / 같은 tool 반복 방지
            break
        seen.add(tool)
        if tool == "rag":
            r = {"ok": True, "result": rag_ask(request)}
        elif tool == "detect_duplicate":
            r = call_tool(tool, text=f"{title}\n{body or request}")
        elif tool == "get_post":                              # 이전 결과(유사글)로 상세 조회
            dup = results[-1]["result"] if results and results[-1]["ok"] else []
            r = call_tool(tool, post_id=dup[0]["id"]) if dup else {"ok": False, "error": "유사글 없음"}
        elif tool == "suggest_tags":
            r = call_tool(tool, title=title, body=body or request)
        else:
            r = call_tool(tool, post_id=post_id)
        log("agent_step", step, tool, r)                      # 실행 과정 로그 저장
        used.append(tool); results.append(r)

    final = llm(f"요청:{request}\n유형:{kind}\ntool 결과:{results}\n"
                "실패한 tool은 이유를 언급하고, 중복여부/관련글/개선 제목/추천 태그를 정리")
    return {"type": kind, "answer": final, "tools_used": used, "steps": results}


# ── 5. 통합 시나리오: 글쓰기 화면 "AI로 점검" ──
if __name__ == "__main__":
    build_index()
    out = agent_run(
        "이 질문을 게시판에 올려도 될까요?",
        title="프로세스 vs 스레드 문맥 교환 비용",
        body="프로세스와 스레드 차이를 공부했는데 문맥 교환 비용이 아직 헷갈립니다.",
    )
    # -> 중복 가능성, 관련 게시글, 새 글/댓글 제안, 개선 제목, 추천 태그, tools_used
    print(out)
