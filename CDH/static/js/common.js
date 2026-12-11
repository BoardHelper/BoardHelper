// 모든 화면 공통 도우미

// fetch 래퍼: JSON 주고받고, 실패면 서버 msg로 Error throw
async function api(url, options = {}) {
  const opts = { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(url, opts);
  let data = {};
  try {
    data = await res.json();
  } catch (e) {
    // JSON 아닌 응답
  }
  if (!res.ok || data.result === 'fail') {
    const err = new Error(data.msg || `요청 실패 (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// XSS 방지: 사용자 입력은 반드시 escape 후 innerHTML에 넣기
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// '2026-08-05T09:30:00' -> '2026-08-05 09:30'
function formatDate(iso) {
  if (!iso) return '';
  return iso.replace('T', ' ').slice(0, 16);
}

function tagsHtml(tags, linkable = false) {
  return (tags || [])
    .map((t) => {
      const name = escapeHtml(t);
      return linkable
        ? `<a class="tag is-info is-light" href="/?tag=${encodeURIComponent(t)}">#${name}</a>`
        : `<span class="tag is-info is-light">#${name}</span>`;
    })
    .join('');
}
