// 应用入口：路由、主题、预设岗位、全局初始化
(function () {
  const PAGE_META = {
    chat: { title: '问答', desc: '向 AI 提问，可开启联网搜索' },
    interview: { title: '模拟面试', desc: '选择岗位，进行一场真实的模拟面试' },
    bank: { title: '知识库', desc: '题库与知识库，可生成、搜索、手动添加' },
    records: { title: '面试记录', desc: '查看历史面试与评估报告' },
    stats: { title: 'Token 统计', desc: 'API 调用量与费用统计' },
    settings: { title: '设置', desc: '配置 AI 模型、联网搜索、主题等' }
  };

  window.PRESET_POSITIONS = [
    {
      title: '前端开发工程师',
      tags: ['JavaScript', 'Vue/React', 'CSS'],
      desc: '负责 Web 前端页面开发，熟悉 JavaScript/HTML/CSS，掌握 Vue 或 React 框架，了解工程化、性能优化与浏览器原理。'
    },
    {
      title: '后端开发工程师',
      tags: ['Java/Go', '数据库', '微服务'],
      desc: '负责服务端系统开发，熟悉 Java/Go/Python 之一，掌握 MySQL/Redis，了解分布式、消息队列与微服务架构。'
    },
    {
      title: '全栈工程师',
      tags: ['前后端', 'Node', '数据库'],
      desc: '独立完成前后端功能开发，熟悉主流前端框架与一门后端语言，具备数据库设计与部署上线经验。'
    },
    {
      title: '算法工程师',
      tags: ['机器学习', '深度学习', 'Python'],
      desc: '负责算法模型研发与优化，熟悉机器学习/深度学习理论，掌握 Python 与 PyTorch/TensorFlow，有实际建模经验。'
    },
    {
      title: '数据分析师',
      tags: ['SQL', 'Python', '可视化'],
      desc: '负责数据分析与业务报表，熟练使用 SQL 与 Python/Excel，掌握统计方法，能产出业务洞察。'
    },
    {
      title: '产品经理',
      tags: ['需求分析', '原型', '项目管理'],
      desc: '负责产品规划与需求分析，能输出 PRD 与原型，具备数据分析与跨团队协作能力。'
    },
    {
      title: 'UI/UX 设计师',
      tags: ['Figma', '设计规范', '用户研究'],
      desc: '负责界面与交互设计，熟练使用 Figma 等设计工具，具备审美、设计规范与用户研究能力。'
    },
    {
      title: '测试工程师',
      tags: ['测试用例', '自动化', '质量保障'],
      desc: '负责软件测试与质量保障，能编写测试用例，掌握自动化测试工具与缺陷管理流程。'
    },
    {
      title: '运维/DevOps 工程师',
      tags: ['Linux', 'Docker', 'CI/CD'],
      desc: '负责系统部署与运维，熟悉 Linux 与容器化技术，掌握 CI/CD、监控告警与自动化。'
    },
    {
      title: '市场营销',
      tags: ['推广', '文案', '数据分析'],
      desc: '负责市场推广与活动策划，具备文案与创意能力，能通过数据评估投放效果。'
    },
    {
      title: '运营专员',
      tags: ['用户运营', '内容', '增长'],
      desc: '负责用户或内容运营，具备活动策划与数据分析能力，能推动用户增长与留存。'
    },
    {
      title: '人力资源 HR',
      tags: ['招聘', '员工关系', '绩效'],
      desc: '负责招聘与员工管理，熟悉招聘流程与劳动法规，具备沟通与组织协调能力。'
    }
  ];

  let currentSettings = null;

  window.getCurrentSettings = function () {
    return currentSettings;
  };

  window.setCurrentSettings = function (s) {
    currentSettings = s;
  };

  function animateChips() {
    var chips = $$('#chatSuggestions .chip');
    chips.forEach(function (chip, i) {
      chip.classList.remove('chip-anim');
      chip.offsetHeight;
      chip.style.animationDelay = i * 80 + 'ms';
      chip.classList.add('chip-anim');
    });
  }

  function navigate(page) {
    $$('.nav-item').forEach(function (b) {
      b.classList.toggle('active', b.dataset.page === page);
    });
    $$('.page').forEach(function (p) {
      p.classList.toggle('active', p.id === 'page-' + page);
    });
    const meta = PAGE_META[page];
    $('#pageTitle').textContent = meta.title;
    $('#pageDesc').textContent = meta.desc;

    if (page === 'chat') animateChips();
    if (page === 'stats') StatsPage.load();
    if (page === 'records') RecordsPage.load();
    if (page === 'bank') BankPage.load();
    if (page === 'settings') SettingsPage.load();
  }

  window.navigate = navigate;

  window.applyTheme = function (theme) {
    let resolved = theme;
    if (theme === 'auto') {
      resolved =
        window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    }
    document.documentElement.setAttribute('data-theme', resolved);
    $('#themeToggleText').textContent = resolved === 'dark' ? '浅色' : '深色';
  };

  function renderSuggestions() {
    const items = [
      '如何准备前端工程师的面试？',
      '常见的产品经理面试题有哪些？',
      '帮我优化一段自我介绍',
      '数据分析师需要掌握哪些技能？'
    ];
    const box = $('#chatSuggestions');
    box.innerHTML = '';
    items.forEach(function (q) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = q;
      b.addEventListener('click', function () {
        $('#chatInput').value = q;
        ChatPage.send();
      });
      box.appendChild(b);
    });
  }

  function init() {
    // 统一流式事件路由：chat_ 开头归问答，其余（UUID）归面试
    window.api.onStream(function (payload) {
      const id = payload.streamId || '';
      if (id.indexOf('chat_') === 0) {
        ChatPage.onStream(payload);
      } else {
        InterviewPage.onStream(payload);
      }
    });

    // 侧边栏主题切换
    $('#themeToggle').addEventListener('click', async function () {
      const cur = currentSettings.theme;
      const next = cur === 'dark' ? 'light' : 'dark';
      currentSettings = await window.api.saveSettings({ theme: next });
      applyTheme(next);
    });

    // 导航
    $$('.nav-item').forEach(function (b) {
      b.addEventListener('click', function () {
        navigate(b.dataset.page);
      });
    });

    renderSuggestions();
    animateChips();

    // 各页面初始化
    ChatPage.init();
    InterviewPage.init();
    BankPage.init();
    RecordsPage.init();
    StatsPage.init();
    SettingsPage.init();

    window.api
      .getSettings()
      .then(function (s) {
        currentSettings = s;
        applyTheme(s.theme);
      })
      .catch(function (err) {
        toast('读取设置失败：' + err.message, 'error');
      });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
