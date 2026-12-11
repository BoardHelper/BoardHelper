# AI 게시판 도우미 (CDH)

정글 W16 과제. 게시판 웹앱 위에 RAG, MCP, Agent 기능을 붙이는 프로젝트.
현재 진행: **Day 1 게시판 기본 구현 완료**. AI 기능 API는 자리만 잡아 두었고 `501`을 반환함.

## 사용 기술

| 영역 | 기술 |
|---|---|
| Backend | Flask 3 + Jinja2 |
| Database | MongoDB (pymongo) |
| Frontend | HTML + Bulma + vanilla JS (`fetch`) |
| 설정 | python-dotenv |

## 실행 방법

```powershell
pip install -r requirements.txt
copy .env.example .env      # 필요하면 MONGO_URI 수정
python seed.py              # 게시글 33개 삽입 (--reset: 비우고 다시 넣기)
python app.py               # http://localhost:5000
```

| 환경 변수 | 기본값 | 설명 |
|---|---|---|
| `MONGO_URI` | `mongodb://localhost:27017` | Atlas면 `mongodb+srv://...` (certifi로 TLS 검증) |
| `MONGO_DB` | `jungle_board` | DB 이름 |
| `PORT` | `5000` | 서버 포트 |

## 웹 화면

| 경로 | 화면 | 기능 |
|---|---|---|
| `/` | 게시글 목록 | 제목, 작성자, 태그, 작성일, 댓글 수. 검색, 태그 필터 |
| `/posts/<id>` | 게시글 상세 | 본문, 댓글 목록과 작성, AI 요약 버튼 |
| `/write` | 게시글 작성 | 제목, 작성자, 본문, 태그 입력. "AI로 점검" 버튼 |
| `/assistant` | AI 도우미 | 질문 입력, 답변, 참고 게시글, 사용한 tool 표시 |

## API

| Method | Path | 역할 | 상태 |
|---|---|---|---|
| `GET` | `/api/posts?q=&tag=` | 게시글 목록 (검색·태그 필터) | ✅ |
| `GET` | `/api/posts/<id>` | 게시글 상세 | ✅ |
| `POST` | `/api/posts` | 게시글 작성 | ✅ |
| `POST` | `/api/posts/<id>/comments` | 댓글 작성 | ✅ |
| `GET` | `/api/tags` | 태그별 게시글 수 | ✅ |
| `POST` | `/api/posts/<id>/summary` | AI 요약 | 🚧 501 |
| `POST` | `/api/rag/ask` | RAG 질의응답 | 🚧 501 |
| `POST` | `/api/agent/run` | Agent 실행 | 🚧 501 |

응답 형식은 성공이면 `{"result": "success", ...}`, 실패면 `{"result": "fail", "msg": "..."}`에 400/404/501 상태 코드를 붙임.
요청 예시는 [test.http](test.http)에 있음.

## 데이터 구조

`posts` 컬렉션. 문서 하나가 게시글 하나이고, 댓글은 배열로 넣음.

```json
{
  "_id": "ObjectId (API에서는 id 문자열로 응답)",
  "title": "RAG에서 chunk size는 어떻게 정하나요?",
  "body": "...",
  "author": "student01",
  "tags": ["RAG", "embedding", "chunking"],
  "comments": [{ "author": "student02", "body": "...", "created_at": "datetime" }],
  "created_at": "datetime"
}
```

seed 데이터: [data/seed_posts.json](data/seed_posts.json) (33개). 주제는 운영체제, 네트워크, 알고리즘, 핀토스·malloc, RAG·MCP·Agent, 회고, 정글 생활.
이후 테스트에 쓰려고 넣어 둔 글:
- 중복 탐지용: 프로세스·스레드, 문맥 교환 관련 글 여러 개
- 운영자 보조용: 논쟁이 있는 댓글 (jQuery, AI 활용, MCP 글)
- 주간 리포트용: 12/7~12/10 사이 RAG·MCP·Agent 글 몰림

## 프로젝트 구조

```
CDH/
├── app.py              # 라우트 (화면 + API)
├── db.py               # Mongo 연결, 직렬화
├── seed.py             # seed 삽입 스크립트
├── data/seed_posts.json
├── templates/          # base, list, detail, write, assistant
├── static/             # style.css, js/(common, list, detail, write, assistant)
└── test.http
```

## 앞으로 할 것

- Day 2: LLM API 연결, 게시글 → RAG 문서 변환
- Day 3: RAG 질의응답
- Day 4: MCP tool
- Day 5: Agent, 통합 시나리오
