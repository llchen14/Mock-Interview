const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (patch) => ipcRenderer.invoke('settings:save', patch),

  chatStart: (payload) => ipcRenderer.invoke('chat:start', payload),
  chatStop: (streamId) => ipcRenderer.invoke('chat:stop', streamId),

  extractJob: (payload) => ipcRenderer.invoke('job:extract', payload),

  interviewStart: (payload) => ipcRenderer.invoke('interview:start', payload),
  interviewSend: (payload) => ipcRenderer.invoke('interview:send', payload),
  interviewEnd: (payload) => ipcRenderer.invoke('interview:end', payload),
  interviewStop: (streamId) => ipcRenderer.invoke('interview:stop', streamId),
  interviewExit: (payload) => ipcRenderer.invoke('interview:exit', payload),

  bankList: () => ipcRenderer.invoke('bank:list'),
  bankAdd: (q) => ipcRenderer.invoke('bank:add', q),
  bankUpdate: (payload) => ipcRenderer.invoke('bank:update', payload),
  bankDelete: (id) => ipcRenderer.invoke('bank:delete', id),
  bankGenerate: (payload) => ipcRenderer.invoke('bank:generate', payload),

  recordsList: () => ipcRenderer.invoke('records:list'),
  recordsGet: (id) => ipcRenderer.invoke('records:get', id),
  recordsDelete: (id) => ipcRenderer.invoke('records:delete', id),

  tokensStats: () => ipcRenderer.invoke('tokens:stats'),
  tokensClear: () => ipcRenderer.invoke('tokens:clear'),

  exportData: () => ipcRenderer.invoke('data:export'),
  clearData: () => ipcRenderer.invoke('data:clear'),

  openExternal: (url) => ipcRenderer.invoke('shell:open', url),

  // 统一流式事件订阅，返回取消订阅函数
  onStream: (cb) => {
    const handler = (e, payload) => cb(payload);
    ipcRenderer.on('stream:delta', handler);
    ipcRenderer.on('stream:done', handler);
    ipcRenderer.on('stream:error', handler);
    return () => {
      ipcRenderer.removeListener('stream:delta', handler);
      ipcRenderer.removeListener('stream:done', handler);
      ipcRenderer.removeListener('stream:error', handler);
    };
  }
});
