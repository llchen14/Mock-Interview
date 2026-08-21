// 统一错误信息：把底层错误转成用户友好的中文提示
function apiError(status, bodyText) {
  let detail = '';
  try {
    const j = JSON.parse(bodyText || '');
    detail = j && j.error && j.error.message ? j.error.message : '';
  } catch (e) {
    detail = '';
  }
  if (status === 401) return 'API Key 无效或未授权，请到「设置」中检查 API Key';
  if (status === 402) return '账户余额不足，请前往 platform.deepseek.com 充值';
  if (status === 429) return '请求太频繁或额度受限，请稍后重试';
  if (status >= 500) return 'DeepSeek 服务暂时不可用，请稍后重试';
  if (detail) return detail;
  return '请求失败（HTTP ' + status + '）';
}

function friendly(err) {
  const msg = (err && err.message) || String(err) || '未知错误';
  if (/fetch failed|ECONNREFUSED|ENOTFOUND|getaddrinfo|socket hang up|ERR_INTERNET|network/i.test(msg)) {
    return '网络连接失败，请检查网络后重试';
  }
  if (/aborted|AbortError/i.test(msg)) {
    return '已停止生成';
  }
  if (/timeout|timed out/i.test(msg)) {
    return '请求超时，请重试';
  }
  return msg;
}

module.exports = { apiError, friendly };
