// 面试引擎：管理面试会话、构建面试官系统提示、生成记录
const crypto = require('crypto');

const sessions = new Map();

const DIFF_MAP = {
  beginner: '初级（应届生 / 1-2 年经验）',
  mid: '中级（2-5 年经验）',
  senior: '高级（5 年以上 / 资深）'
};

function buildSystemPrompt(job, difficulty, count) {
  const diff = DIFF_MAP[difficulty] || DIFF_MAP.mid;
  const reqs =
    (job.requirements || []).map((r, i) => `${i + 1}. ${r}`).join('\n') || '（未提供具体要求）';
  const resp =
    (job.responsibilities || []).map((r, i) => `${i + 1}. ${r}`).join('\n') || '（未提供）';
  const bonus = (job.bonus || []).length
    ? '【加分项】\n' + (job.bonus || []).map((b, i) => `${i + 1}. ${b}`).join('\n') + '\n'
    : '';

  return `你是一位经验丰富的面试官，正在对求职者进行一场【${diff}】的模拟面试，目标岗位是「${job.title || '自定义岗位'}」。

【岗位职责】
${resp}

【任职要求】
${reqs}

${bonus}
【面试规则】
1. 全程使用中文交流。
2. 一次只问一个问题，等求职者回答后再进行点评和下一个问题。
3. 问题应围绕岗位职责、任职要求、技术栈、项目经验和行为/软技能，由浅入深，贴合目标岗位。
4. 求职者每回答完一个问题，先用 1-2 句话做简短点评（肯定亮点、指出不足），再提出下一个问题。
5. 整场面试共 ${count} 个问题。问完第 ${count} 个问题并收到回答后，直接输出最终评估报告。
6. 评估报告必须包含：综合评分（0-100 分）、分项表现（专业技能 / 项目经验 / 沟通表达 / 岗位匹配度，每项打分并简述）、主要优点、主要不足、改进建议、推荐学习方向。用清晰的 Markdown 排版。

现在请开始：先简短欢迎求职者并说明面试流程，然后提出第 1 个问题。`;
}

function startSession(job, difficulty, count) {
  const id = crypto.randomUUID();
  const systemPrompt = buildSystemPrompt(job, difficulty, count);
  const session = {
    id,
    job,
    difficulty,
    count,
    systemPrompt,
    messages: [{ role: 'system', content: systemPrompt }],
    startedAt: Date.now(),
    questionCount: 0,
    ended: false
  };
  sessions.set(id, session);
  return session;
}

function getSession(id) {
  return sessions.get(id) || null;
}

function buildRecord(session, finalText) {
  const messages = session.messages.filter((m) => m.role !== 'system');
  return {
    id: session.id,
    ts: session.startedAt,
    title: session.job.title || '自定义岗位',
    difficulty: session.difficulty,
    job: session.job,
    messages,
    report: finalText,
    questionCount: session.questionCount
  };
}

module.exports = { startSession, getSession, buildRecord, sessions };
