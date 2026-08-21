// 问答页
(function () {
  const state = {
    streaming: false,
    streamId: null,
    history: [], // 发送给 AI 的对话（role/content）
    placeholder: null, // 当前正在流式渲染的气泡
    full: '',
    sources: []
  };

  function setStreaming(v) {
    state.streaming = v;
    $('#chatSend').classList.toggle('hidden', v);
    $('#chatStop').classList.toggle('hidden', !v);
  }

  async function send() {
    if (state.streaming) return;
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    autoGrow(input);

    const useSearch = $('#chatSearchToggle').checked;
    state.history.push({ role: 'user', content: text });
    addChatMessage($('#chatMessages'), 'user', text);

    const empty = $('#chatEmpty');
    if (empty) empty.remove();

    state.streamId = 'chat_' + Date.now();
    state.full = '';
    state.sources = [];
    state.placeholder = addChatMessage($('#chatMessages'), 'ai', '');
    state.placeholder.md.innerHTML = '<span class="cursor"></span>';

    setStreaming(true);
    try {
      const res = await window.api.chatStart({
        streamId: state.streamId,
        messages: state.history.slice(),
        useSearch: useSearch
      });
      state.sources = res.sources || [];
      if (state.sources.length) {
        attachSources(state.placeholder.bubble, state.sources);
      }
    } catch (err) {
      state.placeholder.md.innerHTML =
        '<span style="color:var(--danger)">' + escapeHtml(err.message) + '</span>';
      setStreaming(false);
      state.streamId = null;
    }
  }

  function onStream(payload) {
    if (payload.streamId !== state.streamId) return;
    if (payload.type === 'delta') {
      state.full += payload.text;
      state.placeholder.md.innerHTML = renderMarkdown(state.full) + '<span class="cursor"></span>';
      scrollBottom($('#chatMessages'));
    } else if (payload.type === 'done') {
      const text = payload.text || state.full;
      state.placeholder.md.innerHTML = renderMarkdown(text);
      state.history.push({ role: 'assistant', content: text });
      setStreaming(false);
      state.streamId = null;
      state.placeholder = null;
    } else if (payload.type === 'error') {
      state.placeholder.md.innerHTML =
        '<span style="color:var(--danger)">' + escapeHtml(payload.error) + '</span>';
      setStreaming(false);
      state.streamId = null;
      state.placeholder = null;
    }
  }

  function init() {
    const input = $('#chatInput');
    input.addEventListener('input', function () {
      autoGrow(input);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });
    $('#chatSend').addEventListener('click', send);
    $('#chatStop').addEventListener('click', function () {
      if (state.streamId) window.api.chatStop(state.streamId);
    });
  }

  window.ChatPage = { init: init, send: send, onStream: onStream };
})();
