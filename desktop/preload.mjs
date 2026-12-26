import { contextBridge, ipcRenderer } from 'electron';

const bridgeToken = process.argv.find(value => value.startsWith('--lumen-bridge-token='))?.slice('--lumen-bridge-token='.length) || '';

contextBridge.exposeInMainWorld('lumenDesktop', Object.freeze({
  bridgeToken,
  isDesktop: true,
  runtimeStatus: () => ipcRenderer.invoke('lumen:runtime-status'),
  saveShow: content => ipcRenderer.invoke('lumen:save-show', content),
  openShow: () => ipcRenderer.invoke('lumen:open-show'),
  getUpdateStatus: () => ipcRenderer.invoke('lumen:update-status'),
  checkForUpdates: () => ipcRenderer.invoke('lumen:update-check'),
  downloadUpdate: () => ipcRenderer.invoke('lumen:update-download'),
  installUpdate: () => ipcRenderer.invoke('lumen:update-install'),
  onUpdateStatus: callback => {
    if (typeof callback !== 'function') return () => {};
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('lumen:update-status-changed', listener);
    return () => ipcRenderer.removeListener('lumen:update-status-changed', listener);
  }
}));
