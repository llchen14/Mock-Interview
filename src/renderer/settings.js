// 设置页
(function () {
  async function load() {
    try {
      const s = await window.api.getSettings();
      $('#setBaseUrl').value = s.ai.baseUrl || 'https://api.deepseek.com';
      $('#setApiKey').value = s.ai.apiKey || '';
      $('#setModel').value = s.ai.model || 'deepseek-chat';
      const temp = s.ai.temperature != null ? s.ai.temperature : 0.7;
      $('#setTemp').value = temp;
      $('#setTempLabel').textContent = temp;
      $('#setSearchProvider').value = s.search.provider || 'duckduckgo';
      $('#setTavilyKey').value = s.search.tavilyKey || '';
      $('#setSerperKey').value = s.search.serperKey || '';
      setThemeSeg(s.theme || 'light');
    } catch (err) {
      toast('读取设置失败：' + err.message, 'error');
    }
  }

  function setThemeSeg(theme) {
    $$('#themeSeg .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.theme === theme);
    });
  }

  async function save() {
    const patch = {
      ai: {
        baseUrl: $('#setBaseUrl').value.trim() || 'https://api.deepseek.com',
        apiKey: $('#setApiKey').value.trim(),
        model: $('#setModel').value,
        temperature: parseFloat($('#setTemp').value)
      },
      search: {
        provider: $('#setSearchProvider').value,
        tavilyKey: $('#setTavilyKey').value.trim(),
        serperKey: $('#setSerperKey').value.trim()
      }
    };
    try {
      const s = await window.api.saveSettings(patch);
      window.setCurrentSettings(s);
      applyTheme(s.theme);
      setThemeSeg(s.theme);
      toast('设置已保存');
    } catch (err) {
      toast('保存失败：' + err.message, 'error');
    }
  }

  function init() {
    $('#setTemp').addEventListener('input', function () {
      $('#setTempLabel').textContent = $('#setTemp').value;
    });

    $('#themeSeg').addEventListener('click', async function (e) {
      const b = e.target.closest('.seg-btn');
      if (!b) return;
      const theme = b.dataset.theme;
      const s = await window.api.saveSettings({ theme: theme });
      window.setCurrentSettings(s);
      applyTheme(theme);
      setThemeSeg(theme);
    });

    $('#saveSettings').addEventListener('click', save);

    $('#exportData').addEventListener('click', async function () {
      try {
        const res = await window.api.exportData();
        if (res.ok) toast('已导出到：' + res.path);
      } catch (err) {
        toast('导出失败：' + err.message, 'error');
      }
    });

    $('#clearAllData').addEventListener('click', function () {
      openModal({
        title: '清空全部数据',
        body: '<p>将清空题库、面试记录和 Token 统计（设置保留）。此操作不可恢复，确定继续吗？</p>',
        footer: [
          { text: '取消', cls: 'btn-ghost', onClick: closeModal },
          {
            text: '确认清空',
            cls: 'btn-danger-outline',
            onClick: async function () {
              try {
                await window.api.clearData();
                closeModal();
                toast('已清空');
              } catch (err) {
                toast('清空失败：' + err.message, 'error');
              }
            }
          }
        ]
      });
    });

    $('#deepseekLink').addEventListener('click', function () {
      window.api.openExternal('https://platform.deepseek.com');
    });
  }

  window.SettingsPage = { init: init, load: load };
})();
