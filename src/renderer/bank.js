// 知识库 / 题库页
(function () {
  let questions = [];

  async function load() {
    try {
      questions = await window.api.bankList();
      render();
    } catch (err) {
      toast('加载题库失败：' + err.message, 'error');
    }
  }

  function render() {
    const kw = ($('#bankSearch').value || '').trim().toLowerCase();
    const cat = $('#bankFilter').value;
    const list = questions.filter(function (q) {
      const matchKw =
        !kw ||
        (q.question || '').toLowerCase().indexOf(kw) >= 0 ||
        (q.position || '').toLowerCase().indexOf(kw) >= 0 ||
        (q.reference || '').toLowerCase().indexOf(kw) >= 0 ||
        (q.category || '').toLowerCase().indexOf(kw) >= 0;
      const matchCat = !cat || q.category === cat;
      return matchKw && matchCat;
    });

    const box = $('#bankList');
    box.innerHTML = '';
    $('#bankEmpty').classList.toggle('hidden', list.length > 0);

    list.forEach(function (q) {
      const card = document.createElement('div');
      card.className = 'bank-card';
      const head =
        '<div class="bank-card-head">' +
        '<span class="bank-tag">' + escapeHtml(q.category || '综合') + '</span>' +
        (q.position ? '<span class="bank-pos">' + escapeHtml(q.position) + '</span>' : '') +
        (q.difficulty ? '<span class="bank-pos">' + escapeHtml(q.difficulty) + '</span>' : '') +
        '</div>';
      const ref = q.reference
        ? '<div class="bank-card-ref">💡 ' + escapeHtml(q.reference) + '</div>'
        : '';
      card.innerHTML =
        head +
        '<div class="bank-card-q">' + escapeHtml(q.question) + '</div>' +
        ref +
        '<div class="bank-card-actions">' +
        '<button class="btn-small btn-ghost" data-act="del">删除</button>' +
        '</div>';
      card.querySelector('[data-act="del"]').addEventListener('click', function () {
        removeQuestion(q.id);
      });
      box.appendChild(card);
    });
  }

  async function removeQuestion(id) {
    try {
      await window.api.bankDelete(id);
      questions = questions.filter(function (q) {
        return q.id !== id;
      });
      render();
      toast('已删除');
    } catch (err) {
      toast('删除失败：' + err.message, 'error');
    }
  }

  // 手动添加
  function openAdd() {
    const body = document.createElement('div');
    body.innerHTML =
      '<div class="field"><label>题目</label><textarea id="bAddQ" rows="3" placeholder="输入面试题目"></textarea></div>' +
      '<div class="field-row">' +
      '<div class="field grow"><label>分类</label><select id="bAddCat"><option>技术</option><option>项目</option><option>行为</option><option>综合</option></select></div>' +
      '<div class="field grow"><label>岗位（可选）</label><input type="text" id="bAddPos" placeholder="如：前端开发工程师"></div>' +
      '</div>' +
      '<div class="field"><label>参考答案要点（可选）</label><textarea id="bAddRef" rows="3"></textarea></div>';
    openModal({
      title: '手动添加题目',
      body: body,
      footer: [
        { text: '取消', cls: 'btn-ghost', onClick: closeModal },
        {
          text: '保存',
          cls: 'btn-primary',
          onClick: async function () {
            const question = $('#bAddQ').value.trim();
            if (!question) {
              toast('请输入题目', 'error');
              return;
            }
            try {
              await window.api.bankAdd({
                question: question,
                category: $('#bAddCat').value,
                position: $('#bAddPos').value.trim(),
                reference: $('#bAddRef').value.trim()
              });
              closeModal();
              await load();
              toast('已添加');
            } catch (err) {
              toast('添加失败：' + err.message, 'error');
            }
          }
        }
      ]
    });
  }

  // AI 生成题目
  function openGenerate() {
    const body = document.createElement('div');
    body.innerHTML =
      '<div class="field"><label>岗位名称</label><input type="text" id="bGenTitle" placeholder="如：Java 开发工程师"></div>' +
      '<div class="field"><label>岗位要求（可选，粘贴 JD 更精准）</label><textarea id="bGenReq" rows="4" placeholder="任职要求，如：熟悉 Spring、MySQL、Redis..."></textarea></div>' +
      '<div class="field-row">' +
      '<div class="field grow"><label>数量</label><select id="bGenCount"><option>3</option><option selected>5</option><option>8</option><option>10</option></select></div>' +
      '<div class="field grow"><label>难度</label><select id="bGenDiff"><option value="初级">初级</option><option value="中级" selected>中级</option><option value="高级">高级</option></select></div>' +
      '</div>';
    openModal({
      title: 'AI 生成面试题目',
      body: body,
      footer: [
        { text: '取消', cls: 'btn-ghost', onClick: closeModal },
        {
          text: '生成',
          cls: 'btn-primary',
          onClick: async function () {
            const title = $('#bGenTitle').value.trim() || '通用岗位';
            const req = $('#bGenReq').value.trim();
            try {
              toast('正在生成，请稍候…');
              const count = await window.api.bankGenerate({
                job: { title: title, requirements: req ? [req] : [], responsibilities: [] },
                count: parseInt($('#bGenCount').value, 10),
                difficulty: $('#bGenDiff').value
              });
              closeModal();
              await load();
              toast('已生成 ' + count.length + ' 道题目');
            } catch (err) {
              toast('生成失败：' + err.message, 'error');
            }
          }
        }
      ]
    });
  }

  function init() {
    $('#bankSearch').addEventListener('input', render);
    $('#bankFilter').addEventListener('change', render);
    $('#bankAddBtn').addEventListener('click', openAdd);
    $('#bankGenerateBtn').addEventListener('click', openGenerate);
  }

  window.BankPage = { init: init, load: load };
})();
