// 게시글 목록 화면
const rows = document.getElementById('post-rows');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const tagFilter = document.getElementById('tag-filter');

const params = new URLSearchParams(location.search);
let currentTag = params.get('tag') || '';
searchInput.value = params.get('q') || '';

async function loadPosts() {
  const query = new URLSearchParams();
  if (searchInput.value.trim()) query.set('q', searchInput.value.trim());
  if (currentTag) query.set('tag', currentTag);

  try {
    const data = await api(`/api/posts?${query}`);
    if (data.posts.length === 0) {
      rows.innerHTML = '<tr><td colspan="4" class="has-text-grey">게시글이 없습니다.</td></tr>';
      return;
    }
    rows.innerHTML = data.posts
      .map(
        (p) => `
        <tr>
          <td>
            <a href="/posts/${p.id}">${escapeHtml(p.title)}</a>
            ${p.comment_count ? `<span class="has-text-grey is-size-7">[${p.comment_count}]</span>` : ''}
          </td>
          <td>${escapeHtml(p.author)}</td>
          <td><div class="tags">${tagsHtml(p.tags, true)}</div></td>
          <td class="has-text-grey">${formatDate(p.created_at)}</td>
        </tr>`
      )
      .join('');
  } catch (e) {
    rows.innerHTML = `<tr><td colspan="4" class="has-text-danger">${escapeHtml(e.message)}</td></tr>`;
  }
}

async function loadTags() {
  try {
    const data = await api('/api/tags');
    const all = `<a class="tag ${currentTag ? 'is-light' : 'is-dark'}" data-tag="">전체</a>`;
    tagFilter.innerHTML =
      all +
      data.tags
        .slice(0, 15)
        .map(
          (t) =>
            `<a class="tag ${t.name === currentTag ? 'is-info' : 'is-info is-light'}" data-tag="${escapeHtml(t.name)}">#${escapeHtml(t.name)} ${t.count}</a>`
        )
        .join('');
  } catch (e) {
    tagFilter.innerHTML = '';
  }
}

function syncUrl() {
  const query = new URLSearchParams();
  if (searchInput.value.trim()) query.set('q', searchInput.value.trim());
  if (currentTag) query.set('tag', currentTag);
  history.replaceState(null, '', query.toString() ? `/?${query}` : '/');
}

tagFilter.addEventListener('click', (e) => {
  const el = e.target.closest('[data-tag]');
  if (!el) return;
  currentTag = el.dataset.tag;
  syncUrl();
  loadTags();
  loadPosts();
});

searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  syncUrl();
  loadPosts();
});

loadTags();
loadPosts();
