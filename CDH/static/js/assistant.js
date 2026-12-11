// AI 도우미 화면 (RAG / Agent 연결은 Day 3, Day 5에서)
const askForm = document.getElementById('ask-form');
const answerEl = document.getElementById('answer');
const sourcesEl = document.getElementById('sources');
const toolsEl = document.getElementById('used-tools');

askForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const question = document.getElementById('question').value.trim();
  const mode = document.getElementById('mode').value;
  if (!question) {
    answerEl.textContent = '질문을 입력해주세요.';
    return;
  }

  const btn = document.getElementById('ask-btn');
  btn.classList.add('is-loading');
  answerEl.textContent = '답변 생성 중...';
  sourcesEl.innerHTML = '<li>-</li>';
  toolsEl.innerHTML = '';

  try {
    const url = mode === 'agent' ? '/api/agent/run' : '/api/rag/ask';
    const body = mode === 'agent' ? { request: question } : { question };
    const data = await api(url, { method: 'POST', body });

    answerEl.textContent = data.answer;
    const sources = data.sources || [];
    sourcesEl.innerHTML = sources.length
      ? sources.map((s) => `<li><a href="/posts/${encodeURIComponent(s.id)}">${escapeHtml(s.title)}</a></li>`).join('')
      : '<li>참고한 게시글이 없습니다.</li>';
    toolsEl.innerHTML = (data.used_tools || [])
      .map((t) => `<span class="tag is-warning is-light">🔧 ${escapeHtml(t)}</span>`)
      .join('');
  } catch (err) {
    answerEl.textContent = err.message;
  } finally {
    btn.classList.remove('is-loading');
  }
});
