// 게시글 작성 화면
const form = document.getElementById('write-form');
const errorEl = document.getElementById('write-error');
const aiCheckBtn = document.getElementById('ai-check-btn');
const aiCheckBox = document.getElementById('ai-check-box');

function readForm() {
  return {
    title: document.getElementById('title').value.trim(),
    author: document.getElementById('author').value.trim(),
    body: document.getElementById('body').value.trim(),
    tags: document.getElementById('tags').value,
  };
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errorEl.textContent = '';
  const data = readForm();
  if (!data.title) return (errorEl.textContent = '제목을 입력해주세요.');
  if (!data.body) return (errorEl.textContent = '본문을 입력해주세요.');

  const btn = form.querySelector('button[type="submit"]');
  btn.classList.add('is-loading');
  try {
    const { post } = await api('/api/posts', { method: 'POST', body: data });
    location.href = `/posts/${post.id}`;
  } catch (err) {
    errorEl.textContent = err.message;
    btn.classList.remove('is-loading');
  }
});

// 통합 시나리오: 초안을 Agent에게 보내 중복·제목·태그 점검 (Day 5에서 연결)
aiCheckBtn.addEventListener('click', async () => {
  const data = readForm();
  if (!data.title && !data.body) {
    errorEl.textContent = '점검할 제목이나 본문을 먼저 입력해주세요.';
    return;
  }
  errorEl.textContent = '';
  aiCheckBtn.classList.add('is-loading');
  aiCheckBox.classList.remove('is-hidden');
  try {
    const res = await api('/api/agent/run', {
      method: 'POST',
      body: { request: `${data.title}\n${data.body}\n이 질문을 게시판에 올려도 될까요?`, draft: data },
    });
    aiCheckBox.textContent = res.answer;
  } catch (err) {
    aiCheckBox.textContent = err.message;
  } finally {
    aiCheckBtn.classList.remove('is-loading');
  }
});
