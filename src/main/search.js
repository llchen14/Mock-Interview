// 联网搜索：支持免费 DuckDuckGo，以及用户自己的 Tavily / Serper API Key
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function stripTags(s) {
  return (s || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDuckUrl(url) {
  let u = url.replace(/&amp;/g, '&');
  const m = u.match(/uddg=([^&]+)/);
  if (m) {
    try {
      u = decodeURIComponent(m[1]);
    } catch (e) {
      u = m[1];
    }
  }
  return u;
}

function parseDuckHtml(html) {
  const out = [];
  const titleRe = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  const snipRe = /<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
  const titles = [...html.matchAll(titleRe)];
  const snips = [...html.matchAll(snipRe)];
  const n = Math.max(titles.length, snips.length);
  for (let i = 0; i < n; i++) {
    const t = titles[i];
    if (!t) continue;
    const url = cleanDuckUrl(t[1]);
    const title = stripTags(t[2]);
    const snippet = snips[i] ? stripTags(snips[i][1]) : '';
    if (title && url) out.push({ title, url, snippet });
  }
  return out.slice(0, 8);
}

async function duckduckgo(query) {
  const urls = [
    `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`,
    `https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`
  ];
  for (const url of urls) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
      if (!res.ok) continue;
      const html = await res.text();
      const results = parseDuckHtml(html);
      if (results.length) return results;
    } catch (e) {
      // 继续尝试下一个地址
    }
  }
  return [];
}

async function tavily(query, key) {
  const res = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: key,
      query,
      max_results: 5,
      search_depth: 'basic',
      include_answer: false
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`Tavily 搜索错误 ${res.status}`);
  const json = await res.json();
  return (json.results || []).map((r) => ({
    title: r.title,
    url: r.url,
    snippet: (r.content || '').slice(0, 800)
  }));
}

async function serper(query, key) {
  const res = await fetch('https://google.serper.dev/search', {
    method: 'POST',
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, hl: 'zh-cn' }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`Serper 搜索错误 ${res.status}`);
  const json = await res.json();
  return (json.organic || []).map((r) => ({
    title: r.title,
    url: r.link,
    snippet: r.snippet || ''
  }));
}

async function search(query, settings) {
  const s = settings || {};
  const provider = s.provider || 'duckduckgo';
  try {
    if (provider === 'tavily' && s.tavilyKey) return await tavily(query, s.tavilyKey);
    if (provider === 'serper' && s.serperKey) return await serper(query, s.serperKey);
    return await duckduckgo(query);
  } catch (e) {
    try {
      return await duckduckgo(query);
    } catch (e2) {
      return [];
    }
  }
}

module.exports = { search };
