const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('fileforge', {
  process: (payload) => ipcRenderer.invoke('process', payload),
  open: (url) => ipcRenderer.invoke('open', url),
  save: (id) => ipcRenderer.invoke('save', id),
})
