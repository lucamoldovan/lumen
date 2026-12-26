import { contextBridge, ipcRenderer } from 'electron';

const bridgeToken = process.argv.find(value => value.startsWith('--lumen-bridge-token='))?.slice('--lumen-bridge-token='.length) || '';

contextBridge.exposeInMainWorld('lumenDesktop', Object.freeze({
  bridgeToken,
  isDesktop: true,
  runtimeStatus: () => ipcRenderer.invoke('lumen:runtime-status'),
  saveShow: content => ipcRenderer.invoke('lumen:save-show', content),
  openShow: () => ipcRenderer.invoke('lumen:open-show')
}));
