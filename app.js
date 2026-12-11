    (function () {
      'use strict';

      /* =====================================================================
         API LAYER (All fetch calls in one section)
      ===================================================================== */
      const API_BASE = '';

      async function requestJson(url, options) {
        const res = await fetch(API_BASE + url, Object.assign({
          headers: { 'Content-Type': 'application/json' }
        }, options));
        if (!res.ok) {
          throw new Error('요청을 처리하지 못했습니다. (HTTP ' + res.status + ')');
        }
        return res.json();
      }

      const api = {
        async getPosts() {
          return requestJson('/api/posts', { method: 'GET' });
        },

        async getPost(id) {
          return requestJson('/api/posts/' + encodeURIComponent(id), { method: 'GET' });
        },

        async createPost(payload) {
          return requestJson('/api/posts', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        },

        async createComment(postId, payload) {
          return requestJson('/api/posts/' + encodeURIComponent(postId) + '/comments', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        },

        async askRag(question) {
          return requestJson('/api/rag/ask', {
            method: 'POST',
            body: JSON.stringify({ question })
          });
        },

        async runAgent(payload) {
          return requestJson('/api/agent/run', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }
      };

      /* =====================================================================
         DOM HELPERS (Safe textContent only — never innerHTML with API data)
      ===================================================================== */
      const appEl = document.getElementById('app');

      function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null) node.textContent = String(text);
        return node;
      }

      function createArrowLeftIcon() {
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('width', '14');
        svg.setAttribute('height', '14');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '1.75');
        svg.setAttribute('stroke-linecap', 'round');
        svg.setAttribute('stroke-linejoin', 'round');
        svg.setAttribute('aria-hidden', 'true');
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', '19'); line.setAttribute('y1', '12');
        line.setAttribute('x2', '5'); line.setAttribute('y2', '12');
        const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        poly.setAttribute('points', '12 19 5 12 12 5');
        svg.append(line, poly);
        return svg;
      }

      function formatDate(isoString) {
        if (!isoString) return '';
        const date = new Date(isoString);
        if (Number.isNaN(date.getTime())) return String(isoString);
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        const hh = String(date.getHours()).padStart(2, '0');
        const mm = String(date.getMinutes()).padStart(2, '0');
        return y + '.' + m + '.' + d + ' ' + hh + ':' + mm;
      }

      function parseTags(tagsString) {
        if (!tagsString || typeof tagsString !== 'string') return [];
        return tagsString.split(',').map((t) => t.trim()).filter(Boolean);
      }

      function createLoadingBox(message) {
        const box = el('div', 'state-box');
        const row = el('div', 'loading-dots');
        row.append(el('span', 'spinner'), el('span', '', message || '불러오는 중입니다...'));
        box.append(row);
        return box;
      }

      function createEmptyBox(message) {
        const box = el('div', 'state-box');
        box.append(el('span', 'empty-chip', '데이터 없음'), el('span', '', message));
        return box;
      }

      function createErrorBanner(message, onRetry) {
        const banner = el('div', 'error-banner');
        banner.setAttribute('role', 'alert');
        banner.append(el('span', '', message || '오류가 발생했습니다.'));
        if (onRetry) {
          const btn = el('button', 'btn btn-secondary', '다시 시도');
          btn.type = 'button';
          btn.addEventListener('click', onRetry);
          banner.append(btn);
        }
        return banner;
      }

      function createSourceList(sources) {
        const ul = el('ul', 'source-list');
        sources.forEach((src) => {
          const li = el('li');
          const link = el('a', 'source-row');
          link.href = '#/posts/' + encodeURIComponent(src.id);
          link.append(
            el('span', 'source-title', src.title),
            el('span', 'source-id', '#' + src.id)
          );
          li.append(link);
          ul.append(li);
        });
        return ul;
      }

      /* =====================================================================
         ROUTER
      ===================================================================== */
      function updateActiveNav(routeName) {
        document.querySelectorAll('[data-nav]').forEach((link) => {
          const isMatch = link.getAttribute('data-nav') === routeName;
          link.classList.toggle('is-active', isMatch);
          const dot = link.querySelector('.active-dot');
          if (dot) dot.hidden = !isMatch;
          if (isMatch) {
            link.setAttribute('aria-current', 'page');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      }

      function parseHash() {
        const raw = window.location.hash || '#/posts';
        const path = raw.replace(/^#/, '');
        if (path === '' || path === '/' || path === '/posts') {
          return { view: 'posts' };
        }
        const postMatch = path.match(/^\/posts\/([^/]+)$/);
        if (postMatch) {
          return { view: 'detail', id: decodeURIComponent(postMatch[1]) };
        }
        if (path === '/write') {
          return { view: 'write' };
        }
        if (path === '/assistant') {
          return { view: 'assistant' };
        }
        return { view: 'posts' };
      }

      function renderRoute() {
        const route = parseHash();
        appEl.replaceChildren();
        window.scrollTo(0, 0);

        if (route.view === 'posts') {
          updateActiveNav('posts');
          renderPostListView();
        } else if (route.view === 'detail') {
          updateActiveNav('posts');
          renderPostDetailView(route.id);
        } else if (route.view === 'write') {
          updateActiveNav('write');
          renderWriteView();
        } else if (route.view === 'assistant') {
          updateActiveNav('assistant');
          renderAssistantView();
        }
      }

      /* =====================================================================
         VIEW 1: POST LIST (#/posts)
      ===================================================================== */
      let activeTagFilter = '전체';

      async function renderPostListView() {
        const section = el('section');
        const header = el('div', 'view-header');
        const titleWrap = el('div');
        titleWrap.append(el('h1', 'view-title', '커뮤니티 Q&A'));
        header.append(titleWrap);

        const panel = el('div', 'board-panel');
        const toolbar = el('div', 'board-toolbar');
        const tabGroup = el('div', 'tab-group');
        tabGroup.setAttribute('role', 'tablist');
        tabGroup.setAttribute('aria-label', '태그 필터');

        const contentArea = el('div');
        contentArea.append(createLoadingBox('질문 목록을 불러오는 중입니다...'));

        toolbar.append(tabGroup);
        panel.append(toolbar, contentArea);
        section.append(header, panel);
        appEl.append(section);

        try {
          const posts = await api.getPosts();
          const allTags = ['전체'];
          posts.forEach((p) => {
            parseTags(p.tags).forEach((t) => {
              if (!allTags.includes(t) && allTags.length < 6) {
                allTags.push(t);
              }
            });
          });
          if (!allTags.includes(activeTagFilter)) activeTagFilter = '전체';

          function drawList() {
            tabGroup.replaceChildren();
            allTags.forEach((tag) => {
              const btn = el('button', 'tab-chip' + (activeTagFilter === tag ? ' is-active' : ''));
              btn.type = 'button';
              btn.setAttribute('role', 'tab');
              btn.setAttribute('aria-selected', String(activeTagFilter === tag));
              if (activeTagFilter === tag) {
                btn.append(el('span', 'active-dot'));
              }
              btn.append(el('span', '', tag));
              btn.addEventListener('click', () => {
                activeTagFilter = tag;
                drawList();
              });
              tabGroup.append(btn);
            });

            contentArea.replaceChildren();
            const filtered = activeTagFilter === '전체'
              ? posts
              : posts.filter((p) => parseTags(p.tags).includes(activeTagFilter));

            if (filtered.length === 0) {
              contentArea.append(createEmptyBox('등록된 질문이 없습니다.'));
              return;
            }

            const ul = el('ul', 'post-list');
            filtered.forEach((post, idx) => {
              const li = el('li');
              const row = el('a', 'post-row');
              row.href = '#/posts/' + encodeURIComponent(post.id);
              row.style.animationDelay = Math.min(idx * 50, 250) + 'ms';

              row.append(el('h2', 'post-row-title', post.title));

              const meta = el('div', 'post-meta');
              meta.append(
                el('span', '', post.author),
                el('span', 'meta-dot', '·'),
                el('span', '', formatDate(post.created_at))
              );

              const tags = parseTags(post.tags);
              if (tags.length > 0) {
                meta.append(el('span', 'meta-dot', '·'));
                const tagList = el('span', 'tag-list');
                tags.forEach((t) => tagList.append(el('span', 'tag-chip', t)));
                meta.append(tagList);
              }

              row.append(meta);
              li.append(row);
              ul.append(li);
            });

            contentArea.append(ul);
          }

          drawList();
        } catch (err) {
          contentArea.replaceChildren(
            createErrorBanner(err.message || '질문 목록을 불러오지 못했습니다.', renderPostListView)
          );
        }
      }

      /* =====================================================================
         VIEW 2: POST DETAIL (#/posts/{id})
      ===================================================================== */
      async function renderPostDetailView(postId) {
        const section = el('section');
        const back = el('a', 'back-link');
        back.href = '#/posts';
        back.append(createArrowLeftIcon(), el('span', '', '목록으로'));

        const container = el('div');
        container.append(createLoadingBox('질문을 불러오는 중입니다...'));

        section.append(back, container);
        appEl.append(section);

        async function loadDetail() {
          container.replaceChildren(createLoadingBox('질문을 불러오는 중입니다...'));
          try {
            const post = await api.getPost(postId);
            container.replaceChildren();

            // Main Post Card
            const card = el('article', 'detail-card');
            card.append(el('h1', 'detail-title', post.title));

            const meta = el('div', 'post-meta');
            meta.append(
              el('span', '', post.author),
              el('span', 'meta-dot', '·'),
              el('span', '', formatDate(post.created_at))
            );
            const tags = parseTags(post.tags);
            if (tags.length > 0) {
              meta.append(el('span', 'meta-dot', '·'));
              const tagList = el('span', 'tag-list');
              tags.forEach((t) => tagList.append(el('span', 'tag-chip', t)));
              meta.append(tagList);
            }
            card.append(meta);
            card.append(el('div', 'detail-body', post.body));

            // AI Summary Action & Result Area
            const actions = el('div', 'detail-actions');
            const summaryBtn = el('button', 'btn btn-summary', 'AI 요약');
            summaryBtn.type = 'button';
            actions.append(summaryBtn);
            card.append(actions);

            const summaryArea = el('div');
            summaryArea.setAttribute('aria-live', 'polite');
            card.append(summaryArea);

            summaryBtn.addEventListener('click', async () => {
              summaryBtn.disabled = true;
              summaryArea.replaceChildren(createLoadingBox('AI가 질문과 답변을 요약하고 있습니다...'));
              try {
                const res = await api.runAgent({
                  request: 'summarize',
                  post_id: post.id
                });
                const answerCard = el('div', 'answer-card');
                answerCard.append(
                  el('span', 'answer-label', 'AI 요약'),
                  el('p', 'answer-text', res.answer)
                );
                summaryArea.replaceChildren(answerCard);
              } catch (err) {
                summaryArea.replaceChildren(
                  createErrorBanner(err.message || 'AI 요약에 실패했습니다.')
                );
              } finally {
                summaryBtn.disabled = false;
              }
            });

            // Comments Section
            const commentsSec = el('section', 'comments-section');
            const commentsHeader = el('h2', 'comments-header');
            commentsHeader.append(
              el('span', '', '댓글'),
              el('span', 'mono-num', String(post.comments.length))
            );
            commentsSec.append(commentsHeader);

            const commentListWrap = el('div');
            if (post.comments.length === 0) {
              commentListWrap.append(createEmptyBox('아직 등록된 댓글이 없습니다.'));
            } else {
              const ul = el('ul', 'comment-list');
              post.comments.forEach((c) => {
                const li = el('li', 'comment-item');
                const cMeta = el('div', 'comment-meta');
                cMeta.append(
                  el('span', 'comment-author', c.author),
                  el('span', 'meta-dot', '·'),
                  el('span', '', formatDate(c.created_at))
                );
                li.append(cMeta, el('p', 'comment-body', c.body));
                ul.append(li);
              });
              commentListWrap.append(ul);
            }
            commentsSec.append(commentListWrap);

            // Comment Form
            const form = el('form', 'form-card');
            const formError = el('div');

            const authorField = el('div', 'field');
            const authorLabel = el('label', '', '작성자');
            authorLabel.htmlFor = 'comment-author';
            const authorInput = el('input', 'input');
            authorInput.id = 'comment-author';
            authorInput.type = 'text';
            authorInput.required = true;
            authorInput.placeholder = '이름 또는 닉네임';
            authorField.append(authorLabel, authorInput);

            const bodyField = el('div', 'field');
            const bodyLabel = el('label', '', '댓글 내용');
            bodyLabel.htmlFor = 'comment-body';
            const bodyInput = el('textarea', 'textarea textarea-sm');
            bodyInput.id = 'comment-body';
            bodyInput.required = true;
            bodyInput.placeholder = '답변이나 의견을 남겨주세요.';
            bodyField.append(bodyLabel, bodyInput);

            const formActions = el('div', 'form-actions');
            const submitBtn = el('button', 'btn btn-primary', '댓글 등록');
            submitBtn.type = 'submit';
            formActions.append(submitBtn);

            form.append(formError, authorField, bodyField, formActions);
            form.addEventListener('submit', async (e) => {
              e.preventDefault();
              const author = authorInput.value.trim();
              const body = bodyInput.value.trim();
              if (!author || !body) return;

              submitBtn.disabled = true;
              formError.replaceChildren();
              try {
                await api.createComment(post.id, { author, body });
                await loadDetail();
              } catch (err) {
                formError.replaceChildren(
                  createErrorBanner(err.message || '댓글 등록에 실패했습니다.')
                );
                submitBtn.disabled = false;
              }
            });

            commentsSec.append(form);
            container.append(card, commentsSec);
          } catch (err) {
            container.replaceChildren(
              createErrorBanner(err.message || '질문을 불러오지 못했습니다.', loadDetail)
            );
          }
        }

        await loadDetail();
      }

      /* =====================================================================
         VIEW 3: WRITE POST (#/write)
      ===================================================================== */
      function renderWriteView() {
        const section = el('section');
        const back = el('a', 'back-link');
        back.href = '#/posts';
        back.append(createArrowLeftIcon(), el('span', '', '목록으로'));

        const header = el('div', 'view-header');
        header.append(el('h1', 'view-title', '질문 작성'));

        const grid = el('div', 'split-grid');

        // Left: Form
        const form = el('form', 'form-card');
        const formError = el('div');

        const titleField = el('div', 'field');
        const titleLabel = el('label', '', '제목');
        titleLabel.htmlFor = 'post-title';
        const titleInput = el('input', 'input');
        titleInput.id = 'post-title';
        titleInput.type = 'text';
        titleInput.required = true;
        titleInput.placeholder = '질문의 핵심을 한 줄로 적어주세요';
        titleField.append(titleLabel, titleInput);

        const authorField = el('div', 'field');
        const authorLabel = el('label', '', '작성자');
        authorLabel.htmlFor = 'post-author';
        const authorInput = el('input', 'input');
        authorInput.id = 'post-author';
        authorInput.type = 'text';
        authorInput.required = true;
        authorInput.placeholder = '이름 또는 닉네임';
        authorField.append(authorLabel, authorInput);

        const tagsField = el('div', 'field');
        const tagsLabel = el('label', '', '태그 (쉼표로 구분)');
        tagsLabel.htmlFor = 'post-tags';
        const tagsInput = el('input', 'input');
        tagsInput.id = 'post-tags';
        tagsInput.type = 'text';
        tagsInput.placeholder = 'React, Next.js, TypeScript';
        tagsField.append(tagsLabel, tagsInput);

        const bodyField = el('div', 'field');
        const bodyLabel = el('label', '', '내용');
        bodyLabel.htmlFor = 'post-body';
        const bodyInput = el('textarea', 'textarea');
        bodyInput.id = 'post-body';
        bodyInput.required = true;
        bodyInput.placeholder = '문제 상황, 시도한 방법, 기대하는 결과를 자세히 적어주세요.';
        bodyField.append(bodyLabel, bodyInput);

        const actions = el('div', 'form-actions');
        const checkBtn = el('button', 'btn btn-secondary', 'AI로 점검');
        checkBtn.type = 'button';
        const saveBtn = el('button', 'btn btn-primary', '저장');
        saveBtn.type = 'submit';
        actions.append(checkBtn, saveBtn);

        form.append(formError, titleField, authorField, tagsField, bodyField, actions);

        // Right: AI Check Result Area
        const checkPanel = el('aside');
        checkPanel.setAttribute('aria-live', 'polite');
        const initialHint = el('div', 'board-panel');
        initialHint.append(
          el('h2', 'comments-header', 'AI 에이전트 점검'),
          createEmptyBox('"AI로 점검"을 누르면 질문 개선 의견, 관련 질문, 사용된 도구를 확인할 수 있습니다.')
        );
        checkPanel.append(initialHint);

        checkBtn.addEventListener('click', async () => {
          const title = titleInput.value.trim();
          const body = bodyInput.value.trim();
          formError.replaceChildren();

          if (!title && !body) {
            formError.replaceChildren(
              createErrorBanner('점검할 제목이나 내용을 먼저 입력해 주세요.')
            );
            return;
          }

          checkBtn.disabled = true;
          checkPanel.replaceChildren(createLoadingBox('AI 에이전트가 질문을 점검하고 있습니다...'));

          try {
            const res = await api.runAgent({
              request: 'check_draft',
              title,
              body
            });

            const resultWrap = el('div');
            resultWrap.append(el('div', 'agent-box', res.answer));

            if (Array.isArray(res.tools_used) && res.tools_used.length > 0) {
              resultWrap.append(el('h3', 'agent-section-label', '사용된 도구'));
              const toolsUl = el('ul', 'tools-list');
              res.tools_used.forEach((tool) => {
                const li = el('li', 'tool-chip', tool);
                toolsUl.append(li);
              });
              resultWrap.append(toolsUl);
            }

            if (Array.isArray(res.sources) && res.sources.length > 0) {
              resultWrap.append(
                el('h3', 'agent-section-label', '관련 질문 ' + res.sources.length + '개'),
                createSourceList(res.sources)
              );
            }

            checkPanel.replaceChildren(resultWrap);
          } catch (err) {
            checkPanel.replaceChildren(
              createErrorBanner(err.message || 'AI 점검에 실패했습니다.')
            );
          } finally {
            checkBtn.disabled = false;
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const title = titleInput.value.trim();
          const author = authorInput.value.trim();
          const body = bodyInput.value.trim();
          const tags = tagsInput.value.trim();

          if (!title || !author || !body) return;

          saveBtn.disabled = true;
          formError.replaceChildren();
          try {
            const created = await api.createPost({ title, body, author, tags });
            window.location.hash = created && created.id
              ? '#/posts/' + encodeURIComponent(created.id)
              : '#/posts';
          } catch (err) {
            formError.replaceChildren(
              createErrorBanner(err.message || '질문 저장에 실패했습니다.')
            );
            saveBtn.disabled = false;
          }
        });

        grid.append(form, checkPanel);
        section.append(back, header, grid);
        appEl.append(section);
      }

      /* =====================================================================
         VIEW 4: AI ASSISTANT (#/assistant)
      ===================================================================== */
      function renderAssistantView() {
        const section = el('section');
        const header = el('div', 'view-header');
        const titleWrap = el('div');
        titleWrap.append(
          el('h1', 'view-title', 'AI 어시스턴트'),
          el('p', 'view-subtitle', '보드의 모든 질문과 답변을 검색하여 근거와 함께 답변합니다.')
        );
        header.append(titleWrap);

        const promptForm = el('form', 'assistant-prompt-form');
        const promptLabel = el('label', 'sr-only', '질문 입력');
        promptLabel.htmlFor = 'assistant-question';
        const promptInput = el('input', 'input');
        promptInput.id = 'assistant-question';
        promptInput.type = 'text';
        promptInput.required = true;
        promptInput.placeholder = '예: RSC에서 use client 디렉터리 구조는 어떻게 나누나요?';

        const askBtn = el('button', 'btn btn-primary', '질문하기');
        askBtn.type = 'submit';

        promptForm.append(promptLabel, promptInput, askBtn);

        const suggestions = [
          'RSC에서 use client를 쓰는 방법은?',
          'TypeScript 5.8 빌드 캐시 최적화 방법',
          'Prisma 6 MySQL connection pool 설정'
        ];
        const suggestionWrap = el('div', 'suggestion-list');
        suggestions.forEach((qText) => {
          const chip = el('button', 'suggestion-chip', qText);
          chip.type = 'button';
          chip.addEventListener('click', () => {
            promptInput.value = qText;
            runQuestion(qText);
          });
          suggestionWrap.append(chip);
        });

        const resultArea = el('div');
        resultArea.setAttribute('aria-live', 'polite');

        async function runQuestion(question) {
          const trimmed = question.trim();
          if (!trimmed) return;

          askBtn.disabled = true;
          resultArea.replaceChildren(createLoadingBox('관련 질문을 검색하고 답변을 생성하고 있습니다...'));

          try {
            const res = await api.askRag(trimmed);
            const wrap = el('div');

            const answerCard = el('div', 'answer-card');
            answerCard.append(
              el('span', 'answer-label', 'AI의 답변'),
              el('p', 'answer-text', res.answer)
            );
            wrap.append(answerCard);

            if (Array.isArray(res.sources) && res.sources.length > 0) {
              wrap.append(
                el('h2', 'agent-section-label', '참고한 질문 ' + res.sources.length + '개'),
                createSourceList(res.sources)
              );
            } else {
              wrap.append(
                el('h2', 'agent-section-label', '참고한 질문'),
                createEmptyBox('참고할 만한 기존 질문이 없습니다.')
              );
            }

            resultArea.replaceChildren(wrap);
          } catch (err) {
            resultArea.replaceChildren(
              createErrorBanner(err.message || '답변 생성에 실패했습니다.', () => runQuestion(trimmed))
            );
          } finally {
            askBtn.disabled = false;
          }
        }

        promptForm.addEventListener('submit', (e) => {
          e.preventDefault();
          runQuestion(promptInput.value);
        });

        section.append(header, promptForm, suggestionWrap, resultArea);
        appEl.append(section);
      }

      /* =====================================================================
         INIT
      ===================================================================== */
      window.addEventListener('hashchange', renderRoute);
      renderRoute();
    })();
