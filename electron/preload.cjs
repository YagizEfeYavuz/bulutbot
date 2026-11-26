const { contextBridge, ipcRenderer } = require('electron');

const api = {
  platform: process.platform,
  version: '1.0.0',
  execCommand: (command, cwd) => ipcRenderer.invoke('exec-command', command, cwd),
  readFile: (filePath) => ipcRenderer.invoke('read-file', filePath),
  writeFile: (filePath, content) => ipcRenderer.invoke('write-file', filePath, content),
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  getLocale: () => ipcRenderer.invoke('get-locale'),
  getSystemLocale: () => ipcRenderer.invoke('get-locale'),
  windowMinimize: () => ipcRenderer.invoke('window-minimize'),
  windowMaximize: () => ipcRenderer.invoke('window-maximize'),
  windowClose: () => ipcRenderer.invoke('window-close')
};

contextBridge.exposeInMainWorld('bulutbotAPI', api);
contextBridge.exposeInMainWorld('farebotAPI', api);
