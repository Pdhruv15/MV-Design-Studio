const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mvds', {
  open: (kind) => ipcRenderer.invoke('file:open', kind),
  save: (request) => ipcRenderer.invoke('file:save', request),
  pdf: (request) => ipcRenderer.invoke('report:pdf', request)
});
