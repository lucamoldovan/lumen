import { contextBridge, ipcRenderer } from 'electron';
contextBridge.exposeInMainWorld('lumenDesktop', Object.freeze({
  isDesktop: true,
  runtimeStatus: () => ipcRenderer.invoke('lumen:runtime-status'),
  saveShow: content => ipcRenderer.invoke('lumen:save-show', content),
  openShow: () => ipcRenderer.invoke('lumen:open-show')
}));
