import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { startBridge, stopBridge } from '../bridge/server.mjs';

const host = '127.0.0.1';
const port = Number(process.env.LUMEN_PORT || 5173);
const token = process.env.LUMEN_BRIDGE_TOKEN || crypto.randomBytes(32).toString('hex');

let vite;
let bridge;
let shuttingDown = false;

async function start() {
  bridge = await startBridge({ token });
  vite = await createViteServer({
    configFile: 'vite.config.js',
    server: { host, port, strictPort: true, open: false },
    define: { 'import.meta.env.VITE_LUMEN_BRIDGE_TOKEN': JSON.stringify(token) },
    appType: 'spa'
  });
  await vite.listen();
  console.log('');
  console.log('  LUMEN is running');
  console.log('  Console:  http://' + host + ':' + port);
  const enginePort = bridge.address().port;
  console.log('  Engine:   ws://127.0.0.1:' + enginePort + '/ws');
  console.log('  Health:   http://127.0.0.1:' + enginePort + '/health');
  console.log('');
  console.log('  Local output agent: authenticated automatically by this LUMEN session');
  console.log('  Keep this terminal open while using LUMEN. Press Ctrl+C to stop.');
}

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log('Stopping LUMEN safely...');
  try { await stopBridge(); } catch (error) { console.error('[LUMEN] Bridge shutdown:', error.message); }
  try { await vite?.close(); } catch (error) { console.error('[LUMEN] Console shutdown:', error.message); }
  process.exit(0);
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
start().catch(async error => {
  console.error('[LUMEN] Startup failed:', error);
  try { await stopBridge(); } catch {}
  process.exit(1);
});
