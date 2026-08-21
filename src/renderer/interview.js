// 模拟面试页：选岗位 / 自定义（文本·图片·链接）、难度题量、面试会话
(function () {
  const DIFF_LABEL = { beginner: '初级', mid: '中级', senior: '高级' };

  const state = {
    job: null, // 已解析的岗位对象
    difficulty: 'mid',
    count: 6,
    sessionId: null,
    streaming: false,
    answered: 0,
    ending: false,
    placeholder: null,
    full: ''
  };

  function presetToJob(p) {
    return {
      title: p.title,
      company: '',
      industry: '',
      responsibilities: [],
      requirements: [p.desc],
      bonus: [],
      summary: p.desc,
      tags: p.tags,
      source: 'preset'
    };
  }

  // ---- 岗位网格 ----
  function renderPosGrid() {
    const grid = $('#posGrid');
    grid.innerHTML = '';
    PRESET_POSITIONS.forEach(function (p) {
      const card = document.createElement('button');
      card.className = 'pos-card';
      card.innerHTML =
        '<div class="pos-card-title">' +
        escapeHtml(p.title) +
        '</div>' +
        '<div class="pos-card-tags">' +
        p.tags.map(function (t) {
          return '<span>' + escapeHtml(t) + '</span>';
        }).join('') +
        '</div>';
      card.addEventListener('click', function () {
        state.job = presetToJob(p);
        $$('.pos-card').forEach(function (c) {
          c.classList.remove('selected');
        });
        card.classList.add('selected');
        $('#jobResult').classList.add('hidden');
      });
      grid.appendChild(card);
    });
  }

  // ---- Tab 切换 ----
  function switchTab(tab) {
    $$('#jobTabs .tab').forEach(function (t) {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    ['paste', 'image', 'link'].forEach(function (k) {
      $('#tab-' + k).classList.toggle('active', k === tab);
    });
  }

  // ---- 图片上传 ----
  function readImageFile(file) {
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      toast('请选择图片文件', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      $('#imagePreview').src = reader.result;
      $('#imagePreview').classList.remove('hidden');
      $('#imageHint').classList.add('hidden');
      state.pendingImage = reader.result;
    };
    reader.readAsDataURL(file);
  }

  // ---- 解析岗位 ----
  async function parseJob() {
    const tab = $('#jobTabs .tab.active').dataset.tab;
    let payload;
    try {
      if (tab === 'paste') {
        payload = { type: 'text', data: $('#jobText').value };
      } else if (tab === 'image') {
        if (!state.pendingImage) throw new Error('请先上传岗位截图');
        payload = { type: 'image', data: state.pendingImage };
      } else {
        payload = { type: 'url', data: $('#jobUrl').value };
      }
      $('#parseJob').disabled = true;
      $('#parseJob').textContent = '解析中…';
      const job = await window.api.extractJob(payload);
      state.job = job;
      showJobResult(job);
      toast('岗位解析成功');
    } catch (err) {
      toast(err.message || '解析失败', 'error');
    } finally {
      $('#parseJob').disabled = false;
      $('#parseJob').textContent = '识别并解析岗位';
    }
  }

  function showJobResult(job) {
    $$('.pos-card').forEach(function (c) {
      c.classList.remove('selected');
    });
    $('#jobResult').classList.remove('hidden');
    $('#jobResultTitle').textContent = job.title || '自定义岗位';
    const meta = [job.company, job.industry].filter(Boolean).join(' · ');
    $('#jobResultMeta').textContent = meta;
    $('#jobResultSummary').textContent = job.summary || '';
    const reqs = $('#jobResultReqs');
    reqs.innerHTML = '';
    if (job.requirements && job.requirements.length) {
      const h = document.createElement('h4');
      h.textContent = '任职要求';
      reqs.appendChild(h);
      const ul = document.createElement('ul');
      job.requirements.slice(0, 12).forEach(function (r) {
        const li = document.createElement('li');
        li.textContent = r;
        ul.appendChild(li);
      });
      reqs.appendChild(ul);
    }
    $('#jobResult').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---- 面试会话 ----
  function setStreaming(v) {
    state.streaming = v;
    $('#interviewSend').classList.toggle('hidden', v);
    $('#interviewStop').classList.toggle('hidden', !v);
    $('#interviewInput').disabled = v;
  }

  async function startInterview() {
    if (!state.job) {
      toast('请先选择岗位或解析自定义岗位需求', 'error');
      return;
    }
    if (state.streaming) return;
    state.difficulty = $('#diffSeg .seg-btn.active').dataset.diff;
    state.count = parseInt($('#qCount').value, 10);
    state.answered = 0;
    state.ending = false;
    state.full = '';

    try {
      const res = await window.api.interviewStart({
        job: state.job,
        difficulty: state.difficulty,
        count: state.count
      });
      state.sessionId = res.sessionId;

      $('#interviewSetup').classList.add('hidden');
      $('#interviewSession').classList.remove('hidden');
      $('#sessionTitle').textContent =
        (state.job.title || '自定义岗位') + ' · ' + DIFF_LABEL[state.difficulty];
      updateSessionMeta();

      const msgs = $('#interviewMessages');
      msgs.innerHTML = '';
      state.placeholder = addChatMessage(msgs, 'ai', '');
      state.placeholder.md.innerHTML = '<span class="cursor"></span>';
      setStreaming(true);
    } catch (err) {
      toast(err.message || '面试启动失败', 'error');
    }
  }

  function updateSessionMeta() {
    $('#sessionMeta').textContent = '已回答 ' + state.answered + ' 题 · 目标 ' + state.count + ' 题';
  }

  async function sendAnswer() {
    if (!state.sessionId || state.streaming) return;
    const input = $('#interviewInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    autoGrow(input);

    addChatMessage($('#interviewMessages'), 'user', text);
    state.answered += 1;
    updateSessionMeta();

    state.full = '';
    state.placeholder = addChatMessage($('#interviewMessages'), 'ai', '');
    state.placeholder.md.innerHTML = '<span class="cursor"></span>';
    setStreaming(true);

    try {
      await window.api.interviewSend({ sessionId: state.sessionId, text: text });
    } catch (err) {
      state.placeholder.md.innerHTML =
        '<span style="color:var(--danger)">' + escapeHtml(err.message) + '</span>';
      setStreaming(false);
    }
  }

  async function endInterview() {
    if (!state.sessionId || state.streaming || state.ending) return;
    state.ending = true;
    state.full = '';
    state.placeholder = addChatMessage($('#interviewMessages'), 'ai', '');
    state.placeholder.md.innerHTML = '<span class="cursor"></span>';
    setStreaming(true);
    $('#endInterview').disabled = true;
    $('#exitInterview').disabled = true;
    try {
      await window.api.interviewEnd({ sessionId: state.sessionId });
    } catch (err) {
      toast(err.message || '结束失败', 'error');
      if (state.ending) {
        state.ending = false;
        setStreaming(false);
        $('#endInterview').disabled = false;
        $('#exitInterview').disabled = false;
      }
    }
  }

  function resetToSetup() {
    state.sessionId = null;
    state.streaming = false;
    state.ending = false;
    state.placeholder = null;
    state.full = '';
    state.answered = 0;
    $('#interviewSession').classList.add('hidden');
    $('#interviewSetup').classList.remove('hidden');
    $('#interviewMessages').innerHTML = '';
    $('#endInterview').disabled = false;
    $('#exitInterview').disabled = false;
    $('#interviewInput').disabled = false;
    setStreaming(false);
  }

  function exitInterview() {
    if (!state.sessionId) return;
    const body = document.createElement('div');
    body.innerHTML = '<p>本次面试尚未结束，是否保存当前进度？</p>';
    openModal({
      title: '退出面试',
      body: body,
      footer: [
        { text: '取消', cls: 'btn-ghost', onClick: closeModal },
        {
          text: '不保存，直接退出',
          cls: 'btn-ghost',
          onClick: async function () {
            closeModal();
            try {
              await window.api.interviewExit({ sessionId: state.sessionId, save: false });
            } catch (err) {}
            resetToSetup();
            toast('已退出面试（未保存）');
          }
        },
        {
          text: '保存并退出',
          cls: 'btn-primary',
          onClick: async function () {
            closeModal();
            try {
              await window.api.interviewExit({ sessionId: state.sessionId, save: true });
            } catch (err) {}
            resetToSetup();
            toast('已退出，面试记录已保存');
          }
        }
      ]
    });
  }

  function showReportModal(reportText, title) {
    const body = document.createElement('div');
    body.innerHTML = '<div class="md" style="font-size:13px">' + renderMarkdown(reportText) + '</div>';
    openModal({
      title: '面试评估报告' + (title ? ' · ' + title : ''),
      body: body,
      footer: [
        {
          text: '查看面试记录',
          cls: 'btn-secondary',
          onClick: function () {
            closeModal();
            navigate('records');
          }
        },
        { text: '关闭', cls: 'btn-primary', onClick: closeModal }
      ]
    });
  }

  function onStream(payload) {
    if (!state.sessionId || payload.streamId !== state.sessionId) return;
    if (payload.type === 'delta') {
      state.full += payload.text;
      if (state.placeholder) {
        state.placeholder.md.innerHTML = renderMarkdown(state.full) + '<span class="cursor"></span>';
      }
      scrollBottom($('#interviewMessages'));
    } else if (payload.type === 'done') {
      const text = payload.text || state.full;
      if (state.placeholder) {
        state.placeholder.md.innerHTML = renderMarkdown(text);
      }
      setStreaming(false);
      state.placeholder = null;
      if (state.ending) {
        state.ending = false;
        const title = state.job ? state.job.title : '';
        resetToSetup();
        toast('面试已结束，评估报告已保存');
        showReportModal(text, title);
      }
    } else if (payload.type === 'error') {
      if (state.placeholder) {
        state.placeholder.md.innerHTML =
          '<span style="color:var(--danger)">' + escapeHtml(payload.error) + '</span>';
      }
      setStreaming(false);
      state.placeholder = null;
      if (state.ending) {
        state.ending = false;
        $('#endInterview').disabled = false;
        $('#exitInterview').disabled = false;
        $('#interviewInput').disabled = false;
      }
    }
  }

  function init() {
    renderPosGrid();

    $('#jobTabs').addEventListener('click', function (e) {
      const t = e.target.closest('.tab');
      if (t) switchTab(t.dataset.tab);
    });

    // 图片上传
    const drop = $('#imageDrop');
    drop.addEventListener('click', function () {
      $('#imageFile').click();
    });
    $('#imageFile').addEventListener('change', function (e) {
      readImageFile(e.target.files[0]);
    });
    drop.addEventListener('dragover', function (e) {
      e.preventDefault();
      drop.classList.add('dragover');
    });
    drop.addEventListener('dragleave', function () {
      drop.classList.remove('dragover');
    });
    drop.addEventListener('drop', function (e) {
      e.preventDefault();
      drop.classList.remove('dragover');
      readImageFile(e.dataTransfer.files[0]);
    });

    $('#parseJob').addEventListener('click', parseJob);
    $('#jobResultClear').addEventListener('click', function () {
      state.job = null;
      $('#jobResult').classList.add('hidden');
    });

    // 难度分段
    $('#diffSeg').addEventListener('click', function (e) {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      $$('#diffSeg .seg-btn').forEach(function (x) {
        x.classList.remove('active');
      });
      b.classList.add('active');
    });

    // 题量
    $('#qCount').addEventListener('input', function () {
      $('#qCountLabel').textContent = $('#qCount').value + ' 题';
    });

    $('#startInterview').addEventListener('click', startInterview);

    // 会话输入
    const input = $('#interviewInput');
    input.addEventListener('input', function () {
      autoGrow(input);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendAnswer();
      }
    });
    $('#interviewSend').addEventListener('click', sendAnswer);
    $('#interviewStop').addEventListener('click', function () {
      if (state.sessionId) window.api.interviewStop(state.sessionId);
    });
    $('#endInterview').addEventListener('click', endInterview);
    $('#exitInterview').addEventListener('click', exitInterview);
  }

  window.InterviewPage = { init: init, onStream: onStream };
})();
