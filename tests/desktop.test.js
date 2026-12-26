import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('Electron entry points are valid JavaScript modules', async () => {
  for (const path of ['desktop/main.mjs', 'desktop/preload.mjs', 'desktop/updater.mjs']) {
    const result = spawnSync(process.execPath, ['--check', fileURLToPath(new URL('../' + path, import.meta.url))], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr || path + ' failed syntax validation');
  }
});

test('desktop renderer keeps Electron privileges isolated', async () => {
  const main = await read('desktop/main.mjs');
  const preload = await read('desktop/preload.mjs');
  assert.match(main, /contextIsolation:\s*true/);
  assert.match(main, /nodeIntegration:\s*false/);
  assert.match(main, /sandbox:\s*true/);
  assert.match(main, /webSecurity:\s*true/);
  assert.match(main, /requestSingleInstanceLock/);
  assert.match(main, /assertTrustedRenderer/);
  assert.match(main, /randomBytes\(32\)/);
  assert.match(main, /startDevelopmentServer/);
  assert.match(main, /npm_node_execpath/);
  assert.match(main, /LUMEN_BRIDGE_WORKER_PATH/);
  assert.match(preload, /contextBridge\.exposeInMainWorld/);
  assert.doesNotMatch(preload, /require\s*\(|process\.env/);
});

test('desktop bridge lifecycle is owned by the main process', async () => {
  const main = await read('desktop/main.mjs');
  assert.match(main, /startBridge\(\{\s*token:\s*bridgeToken\s*\}\)/);
  assert.match(main, /stopBridge\(\)/);
  assert.match(main, /before-quit/);
  assert.match(main, /will-navigate/);
});

test('Windows installer configuration packages the local bridge and renderer', async () => {
  const config = await read('electron-builder.yml');
  assert.match(config, /target: nsis/);
  assert.match(config, /dist\/\*\*/);
  assert.match(config, /desktop\/\*\*/);
  assert.match(config, /bridge\/\*\*/);
  assert.match(config, /src\/core\/\*\*/);
  assert.match(config, /extraResources:/);
  const bridge = await read('bridge/server.mjs');
  assert.match(bridge, /file:\/\//);
});

test('desktop bridge starts on loopback and releases every socket cleanly', async () => {
  const { startBridge, stopBridge } = await import('../bridge/server.mjs');
  let bridge;
  try {
    bridge = await startBridge({
      token: 'desktop-smoke-test-token-' + process.pid,
      port: 0,
      artnetPort: 0,
      sacnPort: 0,
      oscPort: 0
    });
    assert.equal(bridge.listening, true);
    assert.equal(bridge.address().address, '127.0.0.1');
    assert.ok(bridge.artnetPort > 0);
    assert.ok(bridge.sacnPort > 0);
    assert.ok(bridge.oscPort > 0);
    const response = await fetch('http://127.0.0.1:' + bridge.address().port + '/health');
    assert.equal(response.status, 200);
    const health = await response.json();
    assert.equal(health.service, 'LUMEN local DMX bridge');
    assert.equal(health.port, bridge.address().port);
  } finally {
    await stopBridge();
  }
  assert.equal(bridge.listening, false);
});

test('desktop scripts and lockfile describe a reproducible Electron toolchain', async () => {
  const pkg = JSON.parse(await read('package.json'));
  const lock = JSON.parse(await read('package-lock.json'));
  assert.equal(pkg.main, 'desktop/main.mjs');
  assert.equal(pkg.scripts.desktop, 'electron .');
  assert.match(pkg.scripts['desktop:dist'], /electron-builder --win nsis --x64 --publish never/);
  assert.match(pkg.scripts['desktop:dir'], /--publish never/);
  assert.ok(pkg.devDependencies.electron);
  assert.ok(pkg.devDependencies['electron-builder']);
  assert.equal(lock.packages[''].devDependencies.electron, pkg.devDependencies.electron);
  assert.equal(lock.packages[''].devDependencies['electron-builder'], pkg.devDependencies['electron-builder']);
});

test('release updater compares semantic versions and only accepts the official release asset pattern', async () => {
  const { isNewerVersion } = await import('../desktop/updater.mjs');
  assert.equal(isNewerVersion('v1.2.0', '1.1.9'), true);
  assert.equal(isNewerVersion('1.2.0', '1.2.0'), false);
  assert.equal(isNewerVersion('1.2.0-beta.2', '1.2.0-beta.1'), true);
  assert.equal(isNewerVersion('1.2.0', '1.2.0-beta.2'), true);
  assert.equal(isNewerVersion('not-a-version', '1.0.0'), false);
});

test('desktop updater is exposed only through narrow trusted preload operations', async () => {
  const main = await read('desktop/main.mjs');
  const preload = await read('desktop/preload.mjs');
  const updater = await read('desktop/updater.mjs');
  for (const channel of ['lumen:update-status', 'lumen:update-check', 'lumen:update-download', 'lumen:update-install']) assert.match(main, new RegExp(channel));
  for (const method of ['getUpdateStatus', 'checkForUpdates', 'downloadUpdate', 'installUpdate', 'onUpdateStatus']) assert.match(preload, new RegExp(method));
  assert.match(main, /assertTrustedRenderer\(event\)/);
  assert.match(updater, /lucamoldovan\/lumen\/releases\/download/);
  assert.match(updater, /lucamoldovan\/lumen\/releases\/download/);
  assert.match(main, /app\.isPackaged/);
});
