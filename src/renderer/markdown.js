// 轻量 Markdown 渲染器（先转义 HTML 再渲染，防止注入）
(function () {
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function inline(text) {
    let s = escapeHtml(text);
    // 行内代码
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // 加粗
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // 斜体
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    // 链接（仅允许 http/https）
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, text, url) {
      if (/^(https?:\/\/)/.test(url)) {
        return '<a href="' + url + '" target="_blank" rel="noopener">' + text + '</a>';
      }
      return text;
    });
    return s;
  }

  function renderMarkdown(md) {
    if (!md) return '';
    const lines = String(md).replace(/\r\n/g, '\n').split('\n');
    let html = '';
    let i = 0;
    let listType = null;

    function closeList() {
      if (listType) {
        html += '</' + listType + '>';
        listType = null;
      }
    }

    while (i < lines.length) {
      const line = lines[i];

      // 代码块
      if (/^```/.test(line.trim())) {
        closeList();
        i++;
        const code = [];
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          code.push(lines[i]);
          i++;
        }
        i++;
        html += '<pre><code>' + escapeHtml(code.join('\n')) + '</code></pre>';
        continue;
      }

      // 标题
      const h = line.match(/^(#{1,6})\s+(.*)$/);
      if (h) {
        closeList();
        html += '<h' + h[1].length + '>' + inline(h[2]) + '</h' + h[1].length + '>';
        i++;
        continue;
      }

      // 分割线
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
        closeList();
        html += '<hr>';
        i++;
        continue;
      }

      // 引用
      if (/^>\s?/.test(line)) {
        closeList();
        const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          q.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        html += '<blockquote>' + inline(q.join(' ')) + '</blockquote>';
        continue;
      }

      // 无序列表
      if (/^\s*[-*+]\s+/.test(line)) {
        if (listType !== 'ul') {
          closeList();
          html += '<ul>';
          listType = 'ul';
        }
        html += '<li>' + inline(line.replace(/^\s*[-*+]\s+/, '')) + '</li>';
        i++;
        continue;
      }

      // 有序列表
      if (/^\s*\d+[.)]\s+/.test(line)) {
        if (listType !== 'ol') {
          closeList();
          html += '<ol>';
          listType = 'ol';
        }
        html += '<li>' + inline(line.replace(/^\s*\d+[.)]\s+/, '')) + '</li>';
        i++;
        continue;
      }

      // 空行
      if (/^\s*$/.test(line)) {
        closeList();
        i++;
        continue;
      }

      // 段落
      closeList();
      html += '<p>' + inline(line.trim()) + '</p>';
      i++;
    }
    closeList();
    return html;
  }

  window.renderMarkdown = renderMarkdown;
})();
