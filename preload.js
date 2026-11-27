const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = ['drag-move', 'landed', 'menu', 'theme', 'chunk'];

contextBridge.exposeInMainWorld('claudePet', {
  dragStart: (gx, gy) => ipcRenderer.send('drag-start', { gx, gy }),
  dragEnd: () => ipcRenderer.send('drag-end'),
  setIgnore: (v) => ipcRenderer.send('set-ignore', v),
  moveBy: (dx) => ipcRenderer.invoke('move-by', dx),
  contextMenu: () => ipcRenderer.send('context-menu'),
  setUi: (patch) => ipcRenderer.send('set-ui', patch),
  getState: () => ipcRenderer.invoke('get-state'),
  getTheme: () => ipcRenderer.invoke('get-theme'),
  warm: () => ipcRenderer.send('warm'),
  resize: (w, h) => ipcRenderer.send('resize', { w, h }),
  send: (text) => ipcRenderer.invoke('send-message', text),
  setKey: (key) => ipcRenderer.invoke('set-key', key),
  resetKey: () => ipcRenderer.invoke('reset-key'),
  setProvider: (id) => ipcRenderer.invoke('set-provider', id),
  setCustom: (c) => ipcRenderer.invoke('set-custom', c),
  checkOllama: () => ipcRenderer.invoke('check-ollama'),
  kdeKeepAbove: () => ipcRenderer.invoke('kde-keep-above'),
  kdeRuleDeclined: () => ipcRenderer.send('kde-rule-declined'),
  clearConversation: () => ipcRenderer.invoke('clear-conversation'),
  on: (ch, fn) => { if (CHANNELS.includes(ch)) ipcRenderer.on(ch, (_e, d) => fn(d)); },
});
