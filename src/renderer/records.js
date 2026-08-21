// 面试记录页
(function () {
  const DIFF_LABEL = { beginner: '初级', mid: '中级', senior: '高级' };

  function extractScore(report) {
    const m = (report || '').match(/综合评分[：:（）()]*\s*(\d{1,3})/);
    if (m) return m[1];
    const m2 = (report || '').match(/评分[：:（）()]*\s*(\d{1,3})\s*分?/);
    return m2 ? m2[1] : null;
  }

  async function load() {
    try {
      const records = await window.api.recordsList();
      const list = $('#recordsList');
      list.innerHTML = '';
      $('#recordsEmpty').classList.toggle('hidden', records.length > 0);

      records.forEach(function (r) {
        const score = extractScore(r.report);
        const card = document.createElement('div');
        card.className = 'record-card';
        card.innerHTML =
          '<div>' +
          '<div class="record-title">' + escapeHtml(r.title) + '</div>' +
          '<div class="record-meta">' +
          escapeHtml(formatDate(r.ts)) +
          ' · ' + escapeHtml(DIFF_LABEL[r.difficulty] || r.difficulty || '') +
          ' · ' + (r.questionCount || 0) + ' 个问题' +
          '</div>' +
          '</div>' +
          '<div class="record-score">' +
          (score != null ? score : '—') +
          (score != null ? '<small>分</small>' : '') +
          '</div>' +
          '<div class="record-actions">' +
          '<button class="btn-small btn-ghost" data-act="del">删除</button>' +
          '</div>';
        card.addEventListener('click', function (e) {
          if (e.target.closest('[data-act]')) return;
          openDetail(r);
        });
        card.querySelector('[data-act="del"]').addEventListener('click', function () {
          remove(r.id);
        });
        list.appendChild(card);
      });
    } catch (err) {
      toast('加载记录失败：' + err.message, 'error');
    }
  }

  async function remove(id) {
    openModal({
      title: '确认删除',
      body: '<p>确定要删除这条面试记录吗？此操作不可恢复。</p>',
      footer: [
        { text: '取消', cls: 'btn-ghost', onClick: closeModal },
        {
          text: '删除',
          cls: 'btn-danger-outline',
          onClick: async function () {
            try {
              await window.api.recordsDelete(id);
              closeModal();
              await load();
              toast('已删除');
            } catch (err) {
              toast('删除失败：' + err.message, 'error');
            }
          }
        }
      ]
    });
  }

  function openDetail(r) {
    const body = document.createElement('div');
    const score = extractScore(r.report);
    body.innerHTML =
      '<div class="job-result" style="margin-bottom:14px">' +
      '<div class="job-result-title">' + escapeHtml(r.title) + '</div>' +
      '<div class="job-result-meta">' +
      escapeHtml(formatDate(r.ts)) +
      ' · ' + escapeHtml(DIFF_LABEL[r.difficulty] || r.difficulty || '') +
      (score != null ? ' · 综合评分 ' + escapeHtml(score) + ' 分' : '') +
      '</div>' +
      '</div>' +
      '<h3 style="margin-bottom:8px">评估报告</h3>' +
      '<div class="md" style="font-size:13px">' + renderMarkdown(r.report) + '</div>';

    if (r.messages && r.messages.length) {
      const qa = document.createElement('div');
      qa.style.marginTop = '18px';
      const h = document.createElement('h3');
      h.textContent = '问答过程';
      h.style.marginBottom = '8px';
      qa.appendChild(h);
      const wrap = document.createElement('div');
      wrap.style.maxHeight = '300px';
      wrap.style.overflowY = 'auto';
      wrap.style.border = '1px solid var(--border)';
      wrap.style.borderRadius = '10px';
      wrap.style.padding = '8px 12px';
      r.messages.forEach(function (m) {
        const p = document.createElement('div');
        p.style.marginBottom = '10px';
        p.innerHTML =
          '<strong>' +
          (m.role === 'user' ? '🙋 求职者' : '🎙 面试官') +
          '</strong><br>' +
          renderMarkdown(m.content);
        wrap.appendChild(p);
      });
      qa.appendChild(wrap);
      body.appendChild(qa);
    }

    openModal({
      title: '面试详情',
      body: body,
      footer: [{ text: '关闭', cls: 'btn-primary', onClick: closeModal }]
    });
  }

  function init() {}

  window.RecordsPage = { init: init, load: load };
})();
