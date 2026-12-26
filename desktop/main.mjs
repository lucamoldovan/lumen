import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import crypto from 'node:crypto';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { startBridge, stopBridge } from '../bridge/server.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const isDev = !app.isPackaged;
const bridgeToken = crypto.randomBytes(32).toString('hex');
const hasSingleInstance = app.requestSingleInstanceLock();
const DEV_URL = 'http://127.0.0.1:5173/';
let mainWindow;
let bridge;
let devServer;
let shuttingDown = false;

if (!hasSingleInstance) app.quit();
else app.on('second-instance', () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

function expectedRendererUrl() {
  return isDev ? DEV_URL : new URL('../dist/index.html', import.meta.url).href;
}

function isTrustedRenderer(event) {
  const url = event.senderFrame?.url || '';
  return isDev ? url.startsWith(DEV_URL) : url === expectedRendererUrl();
}

function assertTrustedRenderer(event) {
  if (!isTrustedRenderer(event)) throw new Error('Untrusted renderer attempted a desktop operation');
}

async function startDevelopmentServer() {
  // Electron's process.execPath is electron.exe, not node.exe. npm exposes the
  // real Node executable to lifecycle scripts through npm_node_execpath.
  const nodeExecutable = process.env.npm_node_execpath;
  if (!nodeExecutable) {
    throw new Error('Start the development desktop with "npm run desktop" so LUMEN can locate Node and launch its internal Vite server.');
  }

  const viteCli = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  devServer = spawn(nodeExecutable, [viteCli, '--host', '127.0.0.1', '--port', '5173', '--strictPort'], {
    cwd: root,
    env: { ...process.env, BROWSER: 'none' },
    stdio: 'ignore',
    windowsHide: true
  });

  let spawnError;
  devServer.once('error', error => { spawnError = error; });
  devServer.once('exit', code => {
    if (!shuttingDown && mainWindow && !mainWindow.isDestroyed()) {
      dialog.showErrorBox('LUMEN development server stopped', 'The internal Vite process exited (' + code + ').');
      app.quit();
    }
  });

  for (let attempt = 0; attempt < 80; attempt++) {
    if (spawnError) throw new Error('Could not start the internal Vite server: ' + spawnError.message);
    if (devServer.exitCode !== null) throw new Error('Vite exited before becoming ready (code ' + devServer.exitCode + ').');
    try {
      const response = await fetch(DEV_URL, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return;
    } catch {}
    await delay(250);
  }
  throw new Error('LUMEN interface did not start on its internal development server.');
}

function registerIpc() {
  ipcMain.handle('lumen:runtime-status', event => {
    assertTrustedRenderer(event);
    return {
      platform: process.platform,
      version: app.getVersion(),
      packaged: app.isPackaged,
      bridge: Boolean(bridge?.listening),
      bridgePort: bridge?.address()?.port ?? null,
      artnetPort: bridge?.artnetPort ?? null,
      sacnPort: bridge?.sacnPort ?? null,
      oscPort: bridge?.oscPort ?? null
    };
  });

  ipcMain.handle('lumen:save-show', async (event, payload) => {
    assertTrustedRenderer(event);
    if (typeof payload !== 'string' || Buffer.byteLength(payload, 'utf8') > 50 * 1024 * 1024) {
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
    return { canceled: false, filePath: result.filePaths[0], content: await fs.readFile(result.filePaths[0], 'utf8') };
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
    const allowed = isDev ? navigationUrl.startsWith(DEV_URL) : navigationUrl === expectedRendererUrl();
    if (!allowed) event.preventDefault();
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  if (isDev) await mainWindow.loadURL(DEV_URL);
  else await mainWindow.loadFile(path.join(root, 'dist', 'index.html'));
}

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  try { await stopBridge(); } catch (error) { console.error('[LUMEN] Bridge shutdown:', error); }
  if (devServer && !devServer.killed) {
    devServer.kill();
    await Promise.race([
      new Promise(resolve => devServer.once('exit', resolve)),
      delay(1500)
    ]);
  }
}

if (hasSingleInstance) {
  app.whenReady().then(async () => {
    app.setAppUserModelId('com.lumen.lighting');
    process.env.LUMEN_BRIDGE_TOKEN = bridgeToken;
    if (app.isPackaged) {
      process.env.LUMEN_BRIDGE_WORKER_PATH = path.join(process.resourcesPath, 'bridge', 'opendmx-worker.ps1');
    }
    bridge = await startBridge({ token: bridgeToken });
    registerIpc();
    if (isDev) await startDevelopmentServer();
    await createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  }).catch(async error => {
    dialog.showErrorBox('LUMEN could not start', error?.stack || String(error));
    await shutdown();
    app.quit();
  });

  app.on('before-quit', event => {
    if (shuttingDown) return;
    event.preventDefault();
    shutdown().finally(() => app.exit(0));
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
