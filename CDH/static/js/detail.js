// 게시글 상세 화면
const postId = document.getElementById('post-detail').dataset.postId;
const commentForm = document.getElementById('comment-form');
const commentError = document.getElementById('comment-error');
const summaryBtn = document.getElementById('summary-btn');
const summaryBox = document.getElementById('summary-box');

function renderComments(comments) {
  document.getElementById('comment-count').textContent = `(${comments.length})`;
  const list = document.getElementById('comment-list');
  if (comments.length === 0) {
    list.innerHTML = '<p class="has-text-grey">아직 댓글이 없습니다.</p>';
    return;
  }
  list.innerHTML = comments
    .map(
      (c) => `
      <div class="comment">
        <p class="is-size-7 has-text-grey">
          <strong>${escapeHtml(c.author)}</strong> · ${formatDate(c.created_at)}
        </p>
        <p class="comment-body">${escapeHtml(c.body)}</p>
      </div>`
    )
    .join('');
}

async function loadPost() {
  const holder = document.getElementById('post-detail');
  try {
    const { post } = await api(`/api/posts/${postId}`);
    document.title = `${post.title} - 정글 게시판`;
    document.getElementById('post-title').textContent = post.title;
    document.getElementById('post-author').textContent = post.author;
    document.getElementById('post-date').textContent = formatDate(post.created_at);
    document.getElementById('post-tags').innerHTML = tagsHtml(post.tags, true);
    document.getElementById('post-body').textContent = post.body;
    renderComments(post.comments);
    holder.classList.add('is-hidden');
    document.getElementById('post-loaded').classList.remove('is-hidden');
  } catch (e) {
    holder.innerHTML = `<p class="has-text-danger">${escapeHtml(e.message)}</p><a class="button is-light mt-3" href="/">← 목록으로</a>`;
  }
}

commentForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  commentError.textContent = '';
  const bodyEl = document.getElementById('comment-body');
  const authorEl = document.getElementById('comment-author');
  if (!bodyEl.value.trim()) {
    commentError.textContent = '댓글 내용을 입력해주세요.';
    return;
  }
  const btn = commentForm.querySelector('button[type="submit"]');
  btn.classList.add('is-loading');
  try {
    await api(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: { author: authorEl.value, body: bodyEl.value },
    });
    bodyEl.value = '';
    const { post } = await api(`/api/posts/${postId}`);
    renderComments(post.comments);
  } catch (err) {
    commentError.textContent = err.message;
  } finally {
    btn.classList.remove('is-loading');
  }
});

summaryBtn.addEventListener('click', async () => {
  summaryBtn.classList.add('is-loading');
  summaryBox.classList.remove('is-hidden');
  try {
    const data = await api(`/api/posts/${postId}/summary`, { method: 'POST' });
    summaryBox.textContent = data.summary;
  } catch (err) {
    summaryBox.textContent = err.message;
  } finally {
    summaryBtn.classList.remove('is-loading');
  }
});

loadPost();
