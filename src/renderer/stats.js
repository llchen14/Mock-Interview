// Token 统计页
(function () {
  const FEATURE_LABEL = {
    chat: '问答',
    interview: '模拟面试',
    bank: '题库生成',
    extract: '岗位解析'
  };

  async function load() {
    try {
      const s = await window.api.tokensStats();
      renderCards(s);
      renderList($('#statByModel'), s.byModel, 'tokens');
      renderList($('#statByFeature'), s.byFeature, 'cost', FEATURE_LABEL);
      renderDayList($('#statByDay'), s.byDay);
    } catch (err) {
      toast('加载统计失败：' + err.message, 'error');
    }
  }

  function renderCards(s) {
    const sum = s.sum;
    const cards = [
      { label: '总 Token 消耗', value: formatNumber(sum.totalTokens), sub: '共 ' + sum.count + ' 次调用' },
      { label: '今日 Token', value: formatNumber(s.todaySum.totalTokens), sub: s.todaySum.count + ' 次调用' },
      {
        label: '输入 / 输出',
        value: formatNumber(sum.promptTokens) + ' / ' + formatNumber(sum.completionTokens),
        sub: '提示词 / 生成'
      },
      { label: '估算费用', value: formatCost(sum.cost), sub: '按设置中的价格估算' }
    ];
    $('#statCards').innerHTML = cards
      .map(function (c) {
        return (
          '<div class="stat-card">' +
          '<div class="stat-card-label">' + c.label + '</div>' +
          '<div class="stat-card-value">' + c.value + '</div>' +
          '<div class="stat-card-sub">' + c.sub + '</div>' +
          '</div>'
        );
      })
      .join('');
  }

  function maxOf(obj, key) {
    let m = 0;
    Object.keys(obj).forEach(function (k) {
      m = Math.max(m, obj[k][key] || 0);
    });
    return m || 1;
  }

  function renderList(el, data, valueKey, labelMap) {
    el.innerHTML = '';
    const keys = Object.keys(data || {});
    if (!keys.length) {
      el.innerHTML = '<div class="muted" style="font-size:13px">暂无数据</div>';
      return;
    }
    const max = maxOf(data, valueKey);
    // 按数值降序
    keys.sort(function (a, b) {
      return (data[b][valueKey] || 0) - (data[a][valueKey] || 0);
    });
    keys.forEach(function (k) {
      const v = data[k][valueKey] || 0;
      const pct = Math.round((v / max) * 100);
      const name = labelMap ? labelMap[k] || k : k;
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML =
        '<div class="stat-row-top">' +
        '<span class="name">' + escapeHtml(name) + '</span>' +
        '<span class="val">' + (valueKey === 'cost' ? formatCost(v) : formatNumber(v)) + '</span>' +
        '</div>' +
        '<div class="stat-bar"><div class="stat-bar-fill" style="width:' + pct + '%"></div></div>';
      el.appendChild(row);
    });
  }

  function renderDayList(el, byDay) {
    el.innerHTML = '';
    const keys = Object.keys(byDay || {}).sort();
    const last14 = keys.slice(-14);
    if (!last14.length) {
      el.innerHTML = '<div class="muted" style="font-size:13px">暂无数据</div>';
      return;
    }
    const max = maxOf(byDay, 'totalTokens');
    last14.forEach(function (k) {
      const v = byDay[k].totalTokens || 0;
      const pct = Math.round((v / max) * 100);
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.innerHTML =
        '<div class="stat-row-top">' +
        '<span class="name">' + escapeHtml(k.slice(5)) + '</span>' +
        '<span class="val">' + formatNumber(v) + '</span>' +
        '</div>' +
        '<div class="stat-bar"><div class="stat-bar-fill" style="width:' + pct + '%"></div></div>';
      el.appendChild(row);
    });
  }

  function init() {
    $('#clearTokens').addEventListener('click', function () {
      openModal({
        title: '清空统计',
        body: '<p>确定要清空所有 Token 消耗统计吗？</p>',
        footer: [
          { text: '取消', cls: 'btn-ghost', onClick: closeModal },
          {
            text: '清空',
            cls: 'btn-danger-outline',
            onClick: async function () {
              await window.api.tokensClear();
              closeModal();
              await load();
              toast('已清空');
            }
          }
        ]
      });
    });
  }

  window.StatsPage = { init: init, load: load };
})();
