const { app, BrowserWindow, ipcMain, shell, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// 禁用硬件加速，避免无 GPU 环境下渲染进程崩溃
app.commandLine.appendSwitch('disable-gpu');
app.commandLine.appendSwitch('no-sandbox');
app.disableHardwareAcceleration();

const storage = require('./src/main/storage');
const deepseek = require('./src/main/deepseek');
const search = require('./src/main/search');
const ocr = require('./src/main/ocr');
const extract = require('./src/main/extract');
const interview = require('./src/main/interview');
const { friendly } = require('./src/main/errors');

let mainWindow = null;
const aborts = new Map();

function send(streamId, type, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('stream:' + type, { streamId, type, ...payload });
  }
}

function getAbort(streamId) {
  const c = new AbortController();
  aborts.set(streamId, c);
  return c;
}

// 统一流式执行：把 AI 回复逐段推给前端，并统计 token
async function runStream({ streamId, messages, settings, feature }) {
  let full = '';
  let usage = null;
  const controller = getAbort(streamId);
  try {
    const stream = deepseek.streamChat({ messages, settings, signal: controller.signal });
    for await (const ev of stream) {
      if (ev.type === 'delta') {
        full += ev.text;
        send(streamId, 'delta', { text: ev.text });
      } else if (ev.type === 'usage') {
        usage = ev.usage;
      }
    }
    if (usage) {
      storage.recordTokenUsage({
        model: settings.model,
        feature,
        promptTokens: usage.prompt_tokens,
        completionTokens: usage.completion_tokens,
        totalTokens: usage.total_tokens
      });
    }
    send(streamId, 'done', { text: full });
    return full;
  } catch (err) {
    if (err && err.name === 'AbortError') {
      send(streamId, 'done', { text: full, aborted: true });
    } else {
      send(streamId, 'error', { error: friendly(err) });
    }
    throw err;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    title: 'AI 模拟面试助手',
    backgroundColor: '#f5f6f8',
    autoHideMenuBar: true,
    show: !process.env.SMOKE_TEST,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'src', 'renderer', 'index.html'));

  // 冒烟自检：仅在 SMOKE_TEST=1 时触发，验证页面与各模块加载正常后自动退出
  if (process.env.SMOKE_TEST) {
    mainWindow.webContents.on('did-finish-load', async () => {
      try {
        const result = await mainWindow.webContents.executeJavaScript(
          'JSON.stringify({api: !!window.api, chat: !!window.ChatPage, interview: !!window.InterviewPage, bank: !!window.BankPage, records: !!window.RecordsPage, stats: !!window.StatsPage, settings: !!window.SettingsPage, md: typeof window.renderMarkdown})'
        );
        console.log('SMOKE_RESULT ' + result);
      } catch (err) {
        console.log('SMOKE_ERROR ' + (err && err.message));
      }
      setTimeout(() => app.quit(), 300);
    });
    mainWindow.webContents.on('did-fail-load', (e, code, desc) => {
      console.log('SMOKE_FAIL ' + desc);
      app.quit();
    });
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerIpc() {
  // 设置
  ipcMain.handle('settings:get', () => storage.getSettings());
  ipcMain.handle('settings:save', (e, patch) => storage.saveSettings(patch));

  // 问答
  ipcMain.handle('chat:start', async (e, payload) => {
    const settings = storage.getSettings();
    if (!settings.ai.apiKey) throw new Error('请先在“设置”中填写 DeepSeek API Key');
    const { streamId, messages, useSearch } = payload;
    let sources = [];
    let sysPrompt = '你是一位乐于助人的 AI 助手，回答清晰、准确、有条理，使用 Markdown 排版。';
    if (useSearch) {
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      if (lastUser && lastUser.content) {
        sources = await search.search(lastUser.content, settings.search);
        if (sources.length) {
          const ctx = sources
            .map((s, i) => `[${i + 1}] ${s.title}\n${s.url}\n${s.snippet}`)
            .join('\n\n');
          sysPrompt = `你是一位乐于助人的 AI 助手。请优先结合下面的“联网搜索结果”回答用户问题，并在引用处标注来源编号（如 [1]）；搜索结果不足时再结合你自己的知识补充，并说明哪些来自你的知识。使用 Markdown 排版。\n\n【联网搜索结果】\n${ctx}`;
        }
      }
    }
    const msgs = [{ role: 'system', content: sysPrompt }, ...messages.filter((m) => m.role !== 'system')];
    runStream({ streamId, messages: msgs, settings: settings.ai, feature: 'chat' }).catch(() => {});
    return { ok: true, sources };
  });

  ipcMain.handle('chat:stop', (e, streamId) => {
    const c = aborts.get(streamId);
    if (c) c.abort();
    return { ok: true };
  });

  // 岗位解析（文本 / 链接 / 图片）
  ipcMain.handle('job:extract', async (e, payload) => {
    const settings = storage.getSettings();
    if (!settings.ai.apiKey) throw new Error('请先在“设置”中填写 DeepSeek API Key');
    const { type, data } = payload;
    if (type === 'text') return await extract.extractFromText(data, settings.ai);
    if (type === 'url') return await extract.extractFromUrl(data, settings.ai);
    if (type === 'image') {
      let text;
      try {
        text = await ocr.ocrImage(data);
      } catch (e) {
        throw new Error('图片识别失败：' + friendly(e));
      }
      if (!text || text.trim().length < 3) {
        throw new Error('图片识别不到文字，请换更清晰的图片，或改用“粘贴文本”');
      }
      const job = await extract.extractFromText(text, settings.ai);
      return { ...job, ocrText: text };
    }
    throw new Error('未知的岗位输入类型');
  });

  // 面试
  ipcMain.handle('interview:start', async (e, payload) => {
    const settings = storage.getSettings();
    if (!settings.ai.apiKey) throw new Error('请先在“设置”中填写 DeepSeek API Key');
    const { job, difficulty, count } = payload;
    const session = interview.startSession(job, difficulty, count);
    runStream({ streamId: session.id, messages: session.messages.slice(), settings: settings.ai, feature: 'interview' }).catch(() => {});
    return { sessionId: session.id };
  });

  ipcMain.handle('interview:send', async (e, payload) => {
    const settings = storage.getSettings();
    const session = interview.getSession(payload.sessionId);
    if (!session) throw new Error('面试会话不存在或已结束');
    session.messages.push({ role: 'user', content: payload.text });
    session.questionCount += 1;
    runStream({ streamId: session.id, messages: session.messages.slice(), settings: settings.ai, feature: 'interview' }).catch(() => {});
    return { ok: true };
  });

  ipcMain.handle('interview:end', async (e, payload) => {
    const settings = storage.getSettings();
    const session = interview.getSession(payload.sessionId);
    if (!session) throw new Error('面试会话不存在或已结束');
    session.messages.push({ role: 'user', content: '好的，请结束本次面试，并输出完整的最终评估报告。' });
    session.ended = true;
    const full = await runStream({ streamId: session.id, messages: session.messages.slice(), settings: settings.ai, feature: 'interview' });
    const record = interview.buildRecord(session, full);
    storage.saveRecord(record);
    interview.sessions.delete(session.id);
    return { ok: true, recordId: record.id };
  });

  ipcMain.handle('interview:stop', (e, streamId) => {
    const c = aborts.get(streamId);
    if (c) c.abort();
    return { ok: true };
  });

  ipcMain.handle('interview:exit', (e, payload) => {
    const session = interview.getSession(payload.sessionId);
    if (!session) return { ok: true };
    if (payload.save) {
      const record = interview.buildRecord(session, '（用户主动退出，未生成完整评估报告）');
      storage.saveRecord(record);
    }
    interview.sessions.delete(payload.sessionId);
    return { ok: true };
  });

  // 题库 / 知识库
  ipcMain.handle('bank:list', () => storage.getBank().questions);
  ipcMain.handle('bank:add', (e, q) => storage.addQuestion(q));
  ipcMain.handle('bank:update', (e, payload) => storage.updateQuestion(payload.id, payload.patch));
  ipcMain.handle('bank:delete', (e, id) => storage.deleteQuestion(id));

  ipcMain.handle('bank:generate', async (e, payload) => {
    const settings = storage.getSettings();
    if (!settings.ai.apiKey) throw new Error('请先在“设置”中填写 DeepSeek API Key');
    const { job, count, difficulty } = payload;
    const prompt = `请根据以下岗位信息，生成 ${count} 道面试题目（难度：${difficulty}），题目要贴合岗位职责和任职要求，覆盖技术、项目经验、行为等类型。只输出 JSON，格式如下：\n{"questions":[{"question":"题目内容","category":"技术/项目/行为/综合","reference":"参考答案要点"}]}`;
    const userText = `岗位：${job.title}\n职责：${(job.responsibilities || []).join('；')}\n要求：${(job.requirements || []).join('；')}`;
    const res = await deepseek.ask({
      messages: [
        { role: 'system', content: '你是面试题库生成助手，只输出 JSON。' },
        { role: 'user', content: prompt + '\n\n' + userText }
      ],
      settings: settings.ai,
      jsonMode: true
    });
    if (res.usage) {
      storage.recordTokenUsage({
        model: settings.ai.model,
        feature: 'bank',
        promptTokens: res.usage.prompt_tokens,
        completionTokens: res.usage.completion_tokens,
        totalTokens: res.usage.total_tokens
      });
    }
    let parsed;
    try {
      parsed = JSON.parse(res.text);
    } catch (e) {
      parsed = { questions: [] };
    }
    const questions = (parsed.questions || []).map((q) =>
      storage.addQuestion({
        question: q.question,
        category: q.category || '综合',
        reference: q.reference || '',
        position: job.title || '',
        difficulty
      })
    );
    return questions;
  });

  // 面试记录
  ipcMain.handle('records:list', () => storage.getRecords().records);
  ipcMain.handle('records:get', (e, id) => storage.getRecord(id));
  ipcMain.handle('records:delete', (e, id) => storage.deleteRecord(id));

  // Token 统计
  ipcMain.handle('tokens:stats', () => storage.computeStats());
  ipcMain.handle('tokens:clear', () => storage.clearTokenEvents());

  // 数据导出 / 清空
  ipcMain.handle('data:export', async () => {
    const data = {
      exportedAt: new Date().toISOString(),
      settings: storage.getSettings(),
      bank: storage.getBank(),
      records: storage.getRecords(),
      tokens: storage.getTokenEvents()
    };
    const res = await dialog.showSaveDialog(mainWindow, {
      title: '导出数据备份',
      defaultPath: '面试助手数据备份.json',
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });
    if (res.canceled || !res.filePath) return { ok: false };
    fs.writeFileSync(res.filePath, JSON.stringify(data, null, 2), 'utf8');
    return { ok: true, path: res.filePath };
  });

  ipcMain.handle('data:clear', () => {
    storage.clearAll();
    return { ok: true };
  });

  // 打开外部链接
  ipcMain.handle('shell:open', (e, url) => {
    if (url && /^https?:\/\//.test(url)) shell.openExternal(url);
  });
}

app.whenReady().then(() => {
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
