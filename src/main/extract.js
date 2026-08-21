// 岗位需求解析：把文本 / 链接内容结构化（图片 OCR 在 main 中先转文本再走文本解析）
const deepseek = require('./deepseek');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function stripHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#\d+;/g, ' ')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchUrlText(url) {
  let res;
  try {
    res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(12000) });
  } catch (e) {
    throw new Error('无法访问该链接，请检查链接是否正确或改用粘贴文本');
  }
  if (!res.ok) throw new Error(`无法访问该链接（HTTP ${res.status}）`);
  const html = await res.text();
  const text = stripHtml(html);
  if (!text) throw new Error('未能从链接中提取到有效文字，请改用粘贴文本');
  return text.slice(0, 12000);
}

const PARSE_PROMPT = `你是一位招聘信息解析助手。请从下面的岗位信息中提取结构化内容，只输出一个 JSON 对象，不要输出任何其它文字。

JSON 字段如下：
{
  "title": "岗位名称（如：前端开发工程师）",
  "company": "公司/单位名称，没有则为空字符串",
  "industry": "所属行业/领域，没有则为空字符串",
  "responsibilities": ["岗位职责，一条一条列出"],
  "requirements": ["任职要求，一条一条列出，包括学历、经验、技能、技术栈等"],
  "bonus": ["加分项，没有则为空数组"],
  "summary": "用 2-3 句话概括该岗位对候选人的核心要求"
}

岗位信息如下：
"""
{text}
"""`;

async function structureJob(text, settings) {
  const res = await deepseek.ask({
    messages: [
      { role: 'system', content: '你是招聘信息解析助手，只输出 JSON。' },
      { role: 'user', content: PARSE_PROMPT.replace('{text}', text) }
    ],
    settings,
    jsonMode: true
  });

  let parsed = null;
  try {
    parsed = JSON.parse(res.text);
  } catch (e) {
    parsed = null;
  }

  if (!parsed || !parsed.title) {
    return {
      title: '自定义岗位',
      company: '',
      industry: '',
      responsibilities: [],
      requirements: [text],
      bonus: [],
      summary: text,
      raw: true
    };
  }
  return {
    title: parsed.title || '自定义岗位',
    company: parsed.company || '',
    industry: parsed.industry || '',
    responsibilities: Array.isArray(parsed.responsibilities) ? parsed.responsibilities : [],
    requirements: Array.isArray(parsed.requirements) ? parsed.requirements : [],
    bonus: Array.isArray(parsed.bonus) ? parsed.bonus : [],
    summary: parsed.summary || '',
    raw: false
  };
}

async function extractFromText(text, settings) {
  if (!text || !text.trim()) throw new Error('请先输入岗位需求内容');
  return structureJob(text.trim(), settings);
}

async function extractFromUrl(url, settings) {
  if (!url || !/^https?:\/\//i.test(url)) throw new Error('请输入以 http(s):// 开头的有效链接');
  const text = await fetchUrlText(url);
  return structureJob(text, settings);
}

module.exports = { extractFromText, extractFromUrl };
