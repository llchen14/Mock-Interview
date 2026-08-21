// 通用 UI 工具：DOM 选择、Toast、弹窗、聊天气泡、格式化
(function () {
  window.$ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  window.$$ = function (sel, root) {
    return Array.from((root || document).querySelectorAll(sel));
  };

  window.escapeHtml = function (s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  };

  // Toast
  let toastTimer = null;
  window.toast = function (msg, type) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast show' + (type === 'error' ? ' error' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      t.className = 'toast';
    }, 3000);
  };

  // 弹窗
  window.openModal = function (opts) {
    $('#modalTitle').textContent = opts.title || '';
    const body = $('#modalBody');
    body.innerHTML = '';
    if (typeof opts.body === 'string') body.innerHTML = opts.body;
    else if (opts.body) body.appendChild(opts.body);
    const foot = $('#modalFooter');
    foot.innerHTML = '';
    if (opts.footer && opts.footer.length) {
      opts.footer.forEach(function (btn) {
        const b = document.createElement('button');
        b.className = btn.cls || 'btn-ghost';
        b.textContent = btn.text;
        b.addEventListener('click', btn.onClick);
        foot.appendChild(b);
      });
    }
    $('#modalBackdrop').classList.remove('hidden');
  };

  window.closeModal = function () {
    $('#modalBackdrop').classList.add('hidden');
    $('#modalBody').innerHTML = '';
    $('#modalFooter').innerHTML = '';
  };

  $('#modalClose').addEventListener('click', window.closeModal);
  $('#modalBackdrop').addEventListener('click', function (e) {
    if (e.target === $('#modalBackdrop')) window.closeModal();
  });

  // 聊天气泡
  window.scrollBottom = function (el) {
    el.scrollTop = el.scrollHeight;
  };

  // 在容器中追加一条消息，返回 { wrap, md }
  window.addChatMessage = function (container, role, text) {
    const wrap = document.createElement('div');
    wrap.className = 'msg ' + role;

    const avatar = document.createElement('div');
    avatar.className = 'msg-avatar';
    avatar.textContent = role === 'user' ? '我' : 'AI';

    const body = document.createElement('div');
    body.className = 'msg-body';

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';

    const md = document.createElement('div');
    md.className = 'md';
    md.innerHTML = renderMarkdown(text || '');
    bubble.appendChild(md);
    body.appendChild(bubble);

    wrap.appendChild(avatar);
    wrap.appendChild(body);
    container.appendChild(wrap);
    scrollBottom(container);
    return { wrap: wrap, bubble: bubble, md: md };
  };

  // 给气泡附加引用来源
  window.attachSources = function (bubble, sources) {
    if (!sources || !sources.length) return;
    const box = document.createElement('div');
    box.className = 'msg-sources';
    sources.forEach(function (s) {
      const b = document.createElement('button');
      b.className = 'msg-source';
      b.textContent = '🔗 ' + s.title;
      b.title = s.url;
      b.addEventListener('click', function () {
        window.api.openExternal(s.url);
      });
      box.appendChild(b);
    });
    bubble.appendChild(box);
  };

  // 文本域自适应高度
  window.autoGrow = function (el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 160) + 'px';
  };

  // 格式化
  window.formatNumber = function (n) {
    if (n == null) return '0';
    return Number(n).toLocaleString('zh-CN');
  };

  window.formatCost = function (c) {
    if (!c) return '$0.0000';
    return '$' + Number(c).toFixed(4);
  };

  window.formatDate = function (ts) {
    const d = new Date(ts);
    const p = function (x) {
      return String(x).padStart(2, '0');
    };
    return (
      d.getFullYear() +
      '-' +
      p(d.getMonth() + 1) +
      '-' +
      p(d.getDate()) +
      ' ' +
      p(d.getHours()) +
      ':' +
      p(d.getMinutes())
    );
  };
})();
