const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('fileforge', {
  process: (payload) => ipcRenderer.invoke('process', payload),
  open: (url) => ipcRenderer.invoke('open', url),
  history: () => ipcRenderer.invoke('history'),
  forget: (id) => ipcRenderer.invoke('forget', id),
  reveal: (id) => ipcRenderer.invoke('reveal', id),
  save: (id) => ipcRenderer.invoke('save', id),
})
