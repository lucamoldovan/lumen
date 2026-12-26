import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startBridge, stopBridge } from '../bridge/server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;
const bridgeToken = crypto.randomBytes(32).toString('hex');
const hasSingleInstance = app.requestSingleInstanceLock();
let mainWindow;
let bridge;
let shuttingDown = false;

if (!hasSingleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });
}

function isTrustedRenderer(event) {
  const url = event.senderFrame?.url || '';
  return isDev
    ? url.startsWith('http://127.0.0.1:5173/')
    : url.startsWith('file://');
}

function assertTrustedRenderer(event) {
  if (!isTrustedRenderer(event)) throw new Error('Untrusted renderer attempted a desktop operation');
}

function registerIpc() {
  ipcMain.handle('lumen:runtime-status', event => {
    assertTrustedRenderer(event);
    return {
      platform: process.platform,
      version: app.getVersion(),
      packaged: app.isPackaged,
      bridge: Boolean(bridge?.listening),
      bridgePort: bridge?.address()?.port ?? null
    };
  });

  ipcMain.handle('lumen:save-show', async (event, payload) => {
    assertTrustedRenderer(event);
    if (typeof payload !== 'string' || payload.length > 50 * 1024 * 1024) {
      throw new Error('Invalid or oversized show file');
    }
    try { JSON.parse(payload); } catch { throw new Error('Show data must be valid JSON'); }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Save LUMEN show',
      defaultPath: 'show.lumen.json',
      filters: [{ name: 'LUMEN Show', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    const fs = await import('node:fs/promises');
    await fs.writeFile(result.filePath, payload, 'utf8');
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('lumen:open-show', async event => {
    assertTrustedRenderer(event);
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Open LUMEN show',
      properties: ['openFile'],
      filters: [{ name: 'LUMEN Show', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePaths[0]) return { canceled: true };
    const fs = await import('node:fs/promises');
    const stat = await fs.stat(result.filePaths[0]);
    if (stat.size > 50 * 1024 * 1024) throw new Error('Show file exceeds 50 MB');
    return {
      canceled: false,
      filePath: result.filePaths[0],
      content: await fs.readFile(result.filePaths[0], 'utf8')
    };
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: '#08090d',
    title: 'LUMEN',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(here, 'preload.mjs'),
      additionalArguments: ['--lumen-bridge-token=' + bridgeToken],
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const allowed = isDev
      ? navigationUrl.startsWith('http://127.0.0.1:5173/')
      : navigationUrl.startsWith('file://');
    if (!allowed) event.preventDefault();
  });

  mainWindow.on('closed', () => { mainWindow = null; });
  if (isDev) await mainWindow.loadURL('http://127.0.0.1:5173');
  else await mainWindow.loadFile(path.join(here, '../dist/index.html'));
}

if (hasSingleInstance) {
  app.whenReady().then(async () => {
    app.setAppUserModelId('com.lumen.lighting');
    process.env.LUMEN_BRIDGE_TOKEN = bridgeToken;
    bridge = await startBridge({ token: bridgeToken });
    registerIpc();
    await createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  }).catch(error => {
    dialog.showErrorBox('LUMEN could not start', error?.stack || String(error));
    app.quit();
  });

  app.on('before-quit', event => {
    if (shuttingDown) return;
    event.preventDefault();
    shuttingDown = true;
    Promise.resolve(stopBridge())
      .catch(error => console.error('[LUMEN] Shutdown:', error))
      .finally(() => app.exit(0));
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
