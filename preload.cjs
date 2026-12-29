const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('fileforge', {
  process: (payload) => ipcRenderer.invoke('process', payload),
  open: (url) => ipcRenderer.invoke('open', url),
  history: () => ipcRenderer.invoke('history'),
  forget: (id) => ipcRenderer.invoke('forget', id),
  reveal: (id) => ipcRenderer.invoke('reveal', id),
  missing: (tool) => ipcRenderer.invoke('missing', tool),
  preview: (id, index) => ipcRenderer.invoke('preview', id, index),
  pages: (data) => ipcRenderer.invoke('pages', data),
  save: (id) => ipcRenderer.invoke('save', id),
})
