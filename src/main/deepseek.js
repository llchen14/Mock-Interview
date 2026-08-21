// DeepSeek 客户端（OpenAI 兼容协议）
const DEFAULT_BASE = 'https://api.deepseek.com';
const DEFAULT_MODEL = 'deepseek-chat';
const { apiError, friendly } = require('./errors');

function buildUrl(baseUrl) {
  const base = (baseUrl || DEFAULT_BASE).replace(/\/+$/, '');
  if (/\/chat\/completions$/.test(base)) return base;
  return base + '/chat/completions';
}

function ensureKey(s) {
  if (!s || !s.apiKey) {
    throw new Error('请先在“设置”中填写 DeepSeek API Key');
  }
}

// 流式对话：逐段返回内容，最终返回 usage
async function* streamChat({ messages, settings, signal }) {
  ensureKey(settings);
  const body = {
    model: settings.model || DEFAULT_MODEL,
    messages,
    stream: true,
    temperature: settings.temperature != null ? settings.temperature : 0.7,
    stream_options: { include_usage: true }
  };

  let res;
  try {
    res = await fetch(buildUrl(settings.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify(body),
      signal
    });
  } catch (e) {
    throw new Error(friendly(e));
  }

  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(apiError(res.status, t));
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      let json;
      try {
        json = JSON.parse(data);
      } catch (e) {
        continue;
      }
      const choice = json.choices && json.choices[0];
      const delta = choice && choice.delta;
      if (delta && delta.content) yield { type: 'delta', text: delta.content };
      if (choice && choice.finish_reason) yield { type: 'finish' };
      if (json.usage) yield { type: 'usage', usage: json.usage };
    }
  }
}

// 非流式对话：用于岗位解析、批量生成等
async function ask({ messages, settings, jsonMode }) {
  ensureKey(settings);
  const body = {
    model: settings.model || DEFAULT_MODEL,
    messages,
    stream: false,
    temperature: settings.temperature != null ? settings.temperature : 0.3
  };
  if (jsonMode) body.response_format = { type: 'json_object' };

  let res;
  try {
    res = await fetch(buildUrl(settings.baseUrl), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`
      },
      body: JSON.stringify(body)
    });
  } catch (e) {
    throw new Error(friendly(e));
  }

  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(apiError(res.status, t));
  }

  const json = await res.json();
  const choice = json.choices && json.choices[0];
  const text = choice && choice.message && choice.message.content ? choice.message.content : '';
  return { text, usage: json.usage };
}

module.exports = { streamChat, ask };
