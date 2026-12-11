from contextlib import closing

from app import db  # app.py에 만든 DB 연결 함수를 재사용

# (제목, 본문, 태그)
POSTS = [
    # 운영체제
    ("프로세스와 스레드 차이가 뭔가요?", "프로세스는 독립된 메모리를 갖고 스레드는 메모리를 공유한다는데 실제로 어떤 차이가 있나요?", "OS, process, thread"),
    ("문맥 교환은 왜 비용이 드나요?", "CPU가 다른 작업으로 넘어갈 때 레지스터를 저장하고 캐시가 무효화된다고 들었습니다. 자세히 알고 싶어요.", "OS, context switch"),
    ("데드락 발생 조건 4가지", "상호 배제, 점유 대기, 비선점, 순환 대기를 정리했습니다. 하나만 깨도 데드락을 막을 수 있습니다.", "OS, deadlock"),
    ("뮤텍스와 세마포어 차이", "뮤텍스는 잠근 스레드만 풀 수 있고 세마포어는 개수를 세는 방식이라고 이해했는데 맞나요?", "OS, mutex, semaphore"),
    ("가상 메모리는 왜 필요한가요?", "물리 메모리보다 큰 프로그램을 어떻게 실행하는지, 페이지 폴트가 뭔지 궁금합니다.", "OS, memory"),
    ("페이지 교체 알고리즘 비교", "FIFO, LRU, LFU의 차이와 실제 운영체제가 어떤 방식을 쓰는지 정리해봤습니다.", "OS, paging"),
    ("CPU 스케줄링에서 라운드 로빈", "타임 슬라이스를 너무 작게 잡으면 문맥 교환이 많아진다는데 적당한 값은 어떻게 정하나요?", "OS, scheduling"),
    # 네트워크
    ("TCP와 UDP 차이", "TCP는 연결을 맺고 순서를 보장하는데 UDP는 왜 보장하지 않나요? 각각 언제 쓰나요?", "network, TCP, UDP"),
    ("3-way handshake는 왜 세 번인가요?", "SYN, SYN-ACK, ACK 과정에서 두 번이면 안 되는 이유가 궁금합니다.", "network, TCP"),
    ("주소창에 URL을 치면 생기는 일", "DNS 조회, TCP 연결, HTTP 요청, 렌더링 순서로 정리했습니다.", "network, HTTP, DNS"),
    ("HTTP 상태 코드 404와 500 차이", "404는 클라이언트 쪽, 500은 서버 쪽 문제라고 하는데 디버깅할 때 어떻게 구분하나요?", "network, HTTP"),
    ("HTTPS는 어떻게 암호화하나요?", "대칭키와 비대칭키를 둘 다 쓴다는데 왜 그런지 모르겠습니다.", "network, HTTPS"),
    ("쿠키와 세션 차이", "로그인 상태를 유지할 때 쿠키와 세션 중 무엇을 써야 하나요?", "network, web"),
    ("CORS 에러가 나는 이유", "프론트에서 fetch를 하면 CORS policy 에러가 납니다. 서버에서 뭘 설정해야 하나요?", "network, CORS"),
    # 알고리즘
    ("BFS와 DFS는 언제 쓰나요?", "최단 거리는 BFS라고 하는데 DFS가 더 나은 상황은 어떤 때인가요?", "algorithm, graph"),
    ("다이나믹 프로그래밍 접근법", "점화식을 세우는 게 어렵습니다. 작은 문제부터 정의하는 요령이 있을까요?", "algorithm, DP"),
    ("퀵 정렬 최악의 경우", "이미 정렬된 배열에서 첫 원소를 피벗으로 잡으면 O(n^2)이 되는 이유를 정리했습니다.", "algorithm, sort"),
    ("이분 탐색에서 무한 루프", "left와 right 갱신을 mid로 하면 가끔 끝나지 않습니다. 경계 처리를 어떻게 해야 하나요?", "algorithm, binary search"),
    ("해시 테이블 충돌 해결", "체이닝과 개방 주소법의 차이와 장단점을 정리했습니다.", "algorithm, hash"),
    ("다익스트라에서 음수 간선", "음수 가중치가 있으면 왜 다익스트라를 쓸 수 없나요?", "algorithm, graph"),
    ("스택과 큐 활용 예시", "괄호 검사는 스택, 프린터 대기열은 큐를 쓰는 이유를 정리했습니다.", "algorithm, data structure"),
    # AI
    ("RAG에서 chunk size는 어떻게 정하나요?", "문서를 나눌 때 chunk size와 overlap 기준이 궁금합니다.", "RAG, embedding, chunking"),
    ("임베딩이 정확히 뭔가요?", "텍스트를 벡터로 바꾼다는데 왜 의미가 비슷하면 거리가 가까워지나요?", "RAG, embedding"),
    ("MCP와 function calling 차이", "둘 다 LLM이 도구를 쓰게 하는 것 같은데 MCP는 뭐가 다른가요?", "MCP, tool"),
    ("에이전트가 무한 반복할 때", "같은 도구를 계속 호출합니다. 최대 횟수 말고 다른 방법이 있나요?", "agent"),
    # 프로젝트 회고
    ("첫 팀 프로젝트 회고", "역할을 늦게 나눠서 같은 파일을 동시에 고쳤습니다. 다음에는 API 명세부터 정하려고 합니다.", "retrospective, team"),
    ("Git merge conflict 해결 후기", "브랜치를 오래 두고 합치니 충돌이 많았습니다. 자주 pull 받는 습관이 필요합니다.", "retrospective, git"),
    ("AWS 배포하면서 배운 점", "EC2 보안 그룹에서 포트를 안 열어서 접속이 안 됐습니다. 비용 알람도 꼭 설정하세요.", "retrospective, AWS"),
    ("프롬프트 창고 앱을 만들며", "자주 쓰는 프롬프트를 저장하는 앱을 만들었습니다. 검색 기능이 가장 어려웠습니다.", "retrospective, project"),
    ("정글에서 공부 시간 관리", "오전에는 새 개념, 저녁에는 팀원과 질문을 나누는 방식이 잘 맞았습니다.", "jungle, study"),
]

with closing(db()) as conn, conn:
    for i, (title, body, tags) in enumerate(POSTS):
        # 같은 제목이 있으면 건너뛴다. 두 번 실행해도 중복이 안 생긴다.
        if conn.execute("SELECT 1 FROM posts WHERE title = ?", (title,)).fetchone():
            continue
        conn.execute(
            "INSERT INTO posts (title, body, author, tags) VALUES (?, ?, ?, ?)",
            (title, body, f"student{i % 5 + 1:02d}", tags),
        )
    print("게시글 수:", conn.execute("SELECT COUNT(*) FROM posts").fetchone()[0])
