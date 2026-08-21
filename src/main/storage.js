// 数据持久化层：所有数据以 JSON 文件形式保存在系统用户目录（userData）下
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

function dataDir() {
  return app.getPath('userData');
}

function readJson(name, fallback) {
  const p = path.join(dataDir(), name);
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (e) {
    return fallback;
  }
}

function writeJson(name, data) {
  const p = path.join(dataDir(), name);
  fs.mkdirSync(dataDir(), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
}

function isObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

// 深度合并配置，保证新增字段有默认值
function deepMerge(base, patch) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  for (const k of Object.keys(patch || {})) {
    const pv = patch[k];
    if (isObject(pv) && isObject(out[k])) out[k] = deepMerge(out[k], pv);
    else out[k] = pv;
  }
  return out;
}

const DEFAULT_SETTINGS = {
  theme: 'light',
  bankSeeded: false,
  ai: {
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
    model: 'deepseek-chat',
    temperature: 0.7,
    // 价格单位：美元 / 每百万 token，可自行修改
    prices: {
      'deepseek-chat': { input: 0.27, output: 1.1 },
      'deepseek-reasoner': { input: 0.55, output: 2.19 }
    }
  },
  search: {
    provider: 'duckduckgo', // duckduckgo | tavily | serper
    tavilyKey: '',
    serperKey: ''
  }
};

function getSettings() {
  const stored = readJson('settings.json', null);
  return deepMerge(DEFAULT_SETTINGS, stored || {});
}

function saveSettings(patch) {
  const next = deepMerge(getSettings(), patch);
  writeJson('settings.json', next);
  return next;
}

// ---------------- 题库 / 知识库 ----------------
const SEED_QUESTIONS = [
  { position: '通用', category: '行为', difficulty: '初级', question: '请简单做一下自我介绍。', reference: '结构：我是谁（学校/专业/背景）→ 我做过什么（亮点经历/项目）→ 我为什么适合这个岗位，控制在 1-2 分钟。' },
  { position: '通用', category: '行为', difficulty: '初级', question: '你最大的优点和缺点分别是什么？', reference: '优点选与岗位相关的；缺点选真实但正在改进的，并说明改进方法。' },
  { position: '通用', category: '行为', difficulty: '初级', question: '你为什么选择我们公司 / 这个岗位？', reference: '结合公司业务、岗位要求与自身匹配度回答，体现做过功课。' },
  { position: '通用', category: '综合', difficulty: '中级', question: '你的职业规划是什么？', reference: '分短期（1-3 年）和长期（3-5 年）描述，结合岗位成长路径。' },
  { position: '通用', category: '项目', difficulty: '中级', question: '介绍一个你最有成就感的项目。', reference: '用 STAR 法：背景 → 任务 → 行动 → 结果，突出你个人的贡献和数据。' },
  { position: '通用', category: '项目', difficulty: '中级', question: '在项目中遇到的最大困难是什么？你是怎么解决的？', reference: '突出分析问题、拆解问题、尝试方案、复盘的过程。' },
  { position: '通用', category: '行为', difficulty: '中级', question: '如果和同事 / 上级意见不合，你会怎么办？', reference: '先倾听理解对方 → 摆事实讲数据 → 寻求共识 → 服从最终决策并执行。' },
  { position: '前端开发工程师', category: '技术', difficulty: '中级', question: '说说你对闭包（Closure）的理解，以及它的应用场景。', reference: '闭包 = 函数 + 其词法作用域；应用：数据私有化、防抖节流、回调、模块化。' },
  { position: '前端开发工程师', category: '技术', difficulty: '中级', question: 'HTTP 和 HTTPS 有什么区别？', reference: 'HTTPS = HTTP + SSL/TLS 加密，更安全；涉及证书、握手、性能开销。' },
  { position: '后端开发工程师', category: '技术', difficulty: '中级', question: 'MySQL 索引的底层结构是什么？为什么用 B+ 树？', reference: 'B+ 树：矮胖、磁盘 IO 少、叶子节点有序链表、适合范围查询。' },
  { position: '后端开发工程师', category: '技术', difficulty: '高级', question: '什么是缓存穿透、缓存击穿、缓存雪崩？如何解决？', reference: '穿透：布隆过滤器/空值缓存；击穿：互斥锁/逻辑过期；雪崩：过期时间随机/多级缓存。' },
  { position: '产品经理', category: '技术', difficulty: '中级', question: '如何判断一个需求的优先级？', reference: '从用户价值、商业价值、实现成本、紧急程度等维度评估，如 RICE / KANO 模型。' },
  { position: '数据分析师', category: '技术', difficulty: '中级', question: '如何处理数据中的缺失值？', reference: '删除、均值/中位数填充、插值、模型预测填充，需结合业务场景选择。' }
];

function getBank() {
  const p = path.join(dataDir(), 'questionBank.json');
  let bank;
  if (fs.existsSync(p)) {
    bank = readJson('questionBank.json', { questions: [] });
    if (!Array.isArray(bank.questions)) bank.questions = [];
  } else {
    bank = { questions: [] };
  }
  // 首次自动填充预置题目（只执行一次，之后用户清空不会重复填充）
  const s = getSettings();
  if (!s.bankSeeded && bank.questions.length === 0) {
    bank.questions = SEED_QUESTIONS.map((q) => ({ id: randId(), createdAt: Date.now(), ...q }));
    writeJson('questionBank.json', bank);
    s.bankSeeded = true;
    writeJson('settings.json', s);
  }
  return bank;
}

function saveBank(bank) {
  writeJson('questionBank.json', bank);
}

function randId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function addQuestion(q) {
  const bank = getBank();
  const item = { id: randId(), createdAt: Date.now(), ...q };
  bank.questions.unshift(item);
  saveBank(bank);
  return item;
}

function updateQuestion(id, patch) {
  const bank = getBank();
  const item = bank.questions.find((x) => x.id === id);
  if (!item) return null;
  Object.assign(item, patch);
  saveBank(bank);
  return item;
}

function deleteQuestion(id) {
  const bank = getBank();
  bank.questions = bank.questions.filter((x) => x.id !== id);
  saveBank(bank);
}

// ---------------- 面试记录 ----------------
function getRecords() {
  const r = readJson('interviewRecords.json', { records: [] });
  if (!Array.isArray(r.records)) r.records = [];
  return r;
}

function saveRecord(record) {
  const r = getRecords();
  r.records.unshift(record);
  writeJson('interviewRecords.json', r);
  return record;
}

function getRecord(id) {
  return getRecords().records.find((x) => x.id === id) || null;
}

function deleteRecord(id) {
  const r = getRecords();
  r.records = r.records.filter((x) => x.id !== id);
  writeJson('interviewRecords.json', r);
}

// ---------------- Token 消耗统计 ----------------
function getTokenEvents() {
  const d = readJson('tokenEvents.json', { events: [] });
  if (!Array.isArray(d.events)) d.events = [];
  return d;
}

function recordTokenUsage(entry) {
  const d = getTokenEvents();
  const s = getSettings();
  const price = (s.ai.prices && s.ai.prices[entry.model]) || { input: 0, output: 0 };
  const prompt = entry.promptTokens || 0;
  const completion = entry.completionTokens || 0;
  const cost = (prompt / 1e6) * (price.input || 0) + (completion / 1e6) * (price.output || 0);
  d.events.push({
    ts: Date.now(),
    model: entry.model || s.ai.model,
    feature: entry.feature || 'chat',
    promptTokens: prompt,
    completionTokens: completion,
    totalTokens: entry.totalTokens || prompt + completion,
    cost
  });
  if (d.events.length > 10000) d.events = d.events.slice(-10000);
  writeJson('tokenEvents.json', d);
}

function clearTokenEvents() {
  writeJson('tokenEvents.json', { events: [] });
}

function dayKey(ts) {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function computeStats() {
  const events = getTokenEvents().events;
  const sum = { promptTokens: 0, completionTokens: 0, totalTokens: 0, cost: 0, count: 0 };
  const byModel = {};
  const byFeature = {};
  const byDay = {};
  const today = dayKey(Date.now());
  const todaySum = { totalTokens: 0, cost: 0, count: 0 };

  for (const e of events) {
    sum.promptTokens += e.promptTokens;
    sum.completionTokens += e.completionTokens;
    sum.totalTokens += e.totalTokens;
    sum.cost += e.cost || 0;
    sum.count += 1;

    (byModel[e.model] = byModel[e.model] || { totalTokens: 0, cost: 0, count: 0 });
    byModel[e.model].totalTokens += e.totalTokens;
    byModel[e.model].cost += e.cost || 0;
    byModel[e.model].count += 1;

    (byFeature[e.feature] = byFeature[e.feature] || { totalTokens: 0, cost: 0, count: 0 });
    byFeature[e.feature].totalTokens += e.totalTokens;
    byFeature[e.feature].cost += e.cost || 0;
    byFeature[e.feature].count += 1;

    const k = dayKey(e.ts);
    (byDay[k] = byDay[k] || { totalTokens: 0, cost: 0, count: 0 });
    byDay[k].totalTokens += e.totalTokens;
    byDay[k].cost += e.cost || 0;
    byDay[k].count += 1;

    if (k === today) {
      todaySum.totalTokens += e.totalTokens;
      todaySum.cost += e.cost || 0;
      todaySum.count += 1;
    }
  }

  return { sum, byModel, byFeature, byDay, todaySum, recent: events.slice(-30).reverse() };
}

// 清空除设置以外的全部数据
function clearAll() {
  writeJson('questionBank.json', { questions: [] });
  writeJson('interviewRecords.json', { records: [] });
  writeJson('tokenEvents.json', { events: [] });
}

module.exports = {
  getSettings,
  saveSettings,
  clearAll,
  getBank,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  getRecords,
  saveRecord,
  getRecord,
  deleteRecord,
  getTokenEvents,
  recordTokenUsage,
  clearTokenEvents,
  computeStats,
  randId
};
