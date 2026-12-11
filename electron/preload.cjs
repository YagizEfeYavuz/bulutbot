const { contextBridge, ipcRenderer } = require('electron');

const api = {
  platform: process.platform,
  version: ipcRenderer.sendSync('get-app-version'),
  execCommand: (command, cwd) => ipcRenderer.invoke('exec-command', command, cwd),
  mcpCall: (server, method, params) => ipcRenderer.invoke('mcp-call', server, method, params),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getLocale: () => ipcRenderer.invoke('get-locale'),
  getSystemLocale: () => ipcRenderer.invoke('get-locale'),
  selectDirectory: () => ipcRenderer.invoke('select-directory'),
  agyListModels: () => ipcRenderer.invoke('agy-list-models'),
  agyGetUsage: () => ipcRenderer.invoke('agy-get-usage'),
  agyRunTurn: (options) => ipcRenderer.invoke('agy-run-turn', options),
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close'),
  checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),
  downloadUpdate: () => ipcRenderer.invoke('download-update'),
  installUpdate: () => ipcRenderer.invoke('install-update'),
  onUpdateStatus: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('update-status', listener);
    return () => ipcRenderer.removeListener('update-status', listener);
  }
};

contextBridge.exposeInMainWorld('bulutbotAPI', api);
