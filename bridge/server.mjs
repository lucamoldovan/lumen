import http from 'node:http';
import dgram from 'node:dgram';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildArtDmxPacket, buildSacnDataPacket, buildArtPollPacket, parseArtPollReply, artNetPortAddressToLumenUniverse } from '../src/core/protocols.js';
import { validateOutputConfig, hasActiveOutputLease } from '../src/core/outputSafety.js';
import { parseOscPacket } from '../src/core/osc.js';
import { buildArtTodRequest, parseArtTodData } from '../src/core/rdm.js';

const HOST = '127.0.0.1';
const PORT = Number(process.env.LUMEN_BRIDGE_PORT || 17890);
let activeToken = process.env.LUMEN_BRIDGE_TOKEN || '';
const ORIGINS = new Set((process.env.LUMEN_ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173,file://').split(',').map(x => x.trim()));
const OSC_HOST = process.env.LUMEN_OSC_LISTEN_HOST || '127.0.0.1';
const OSC_PORT = Number(process.env.LUMEN_OSC_LISTEN_PORT || 8001);
const OSC_ALLOWED_IPS = new Set((process.env.LUMEN_OSC_ALLOWED_IPS || '127.0.0.1').split(',').map(x => x.trim()));
const CID = Uint8Array.from(crypto.randomBytes(16));
let destinationArtNetPort = 6454, destinationSacnPort = 5568;
const artnetUdp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
const sacnUdp = dgram.createSocket({ type: 'udp4', reuseAddr: true });
const oscSocket = dgram.createSocket('udp4');
const clients = new Set();
const clientStates = new Map();
const outputSockets = new Set();

export function listNetworkInterfaces() {
  const result = [];
  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.internal || (entry.family !== 'IPv4' && entry.family !== 4)) continue;
      if (ipv4Number(entry.address) === null || ipv4Number(entry.netmask) === null) continue;
      const local = ipv4Number(entry.address), mask = ipv4Number(entry.netmask);
      const broadcast = ((local & mask) | (~mask >>> 0)) >>> 0;
      result.push({ name, address: entry.address, netmask: entry.netmask, broadcast: [broadcast >>> 24, (broadcast >>> 16) & 255, (broadcast >>> 8) & 255, broadcast & 255].join('.'), mac: entry.mac || '' });
    }
  }
  return result.sort((a, b) => a.name.localeCompare(b.name) || a.address.localeCompare(b.address));
}

function openOutputSocket(localAddress = '') {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    let settled = false;
    const fail = error => {
      if (settled) return;
      settled = true;
      try { socket.close(); } catch {}
      reject(error);
    };
    socket.once('error', fail);
    socket.bind(0, localAddress || '0.0.0.0', () => {
      if (settled) return;
      settled = true;
      socket.off('error', fail);
      socket.setBroadcast(true);
      outputSockets.add(socket);
      socket.on('error', error => {
        for (const [client, state] of clientStates) {
          if (state.outputSocket === socket) {
            state.transportFault = true;
            state.blackout = true;
            state.armed = false;
            state.latestFrames?.clear();
            closeOutputSocket(state);
            sendJson(client, { type: 'transport-health', ok: false, state: 'fault', sourceAddress: localAddress || null, message: error.message });
          }
        }
      });
      resolve(socket);
    });
  });
}

function closeUsbWorker(state) {
  const worker = state.usbWorker;
  if (!worker) return;
  state.usbWorkerClosing = worker;
  try {
    if (worker.stdin?.writable) worker.stdin.end(JSON.stringify({ type: 'close' }) + '\n');
    else worker.kill();
  } catch {
    try { worker.kill(); } catch {}
  }
}
function closeOutputSocket(state) {
  const socket = state.outputSocket;
  state.outputSocket = null;
  if (!socket) return;
  outputSockets.delete(socket);
  try { socket.close(); } catch {}
}
const OUTPUT_REFRESH_MS = 25; // 40 Hz network output cadence
const FRAME_WATCHDOG_MS = 1000;
let heartbeatIntervalMs = 5000;
let heartbeatTimeoutMs = 15000;
let heartbeatTimer = null;
function startHeartbeat() {
  clearInterval(heartbeatTimer);
  heartbeatTimer = setInterval(() => {
    const now = Date.now();
    for (const [client, state] of clientStates) {
      if (now - (state.lastPongAt || now) > heartbeatTimeoutMs) {
        client.destroy(new Error('LUMEN bridge heartbeat timed out'));
        continue;
      }
      if (!client.destroyed && client.writable) {
        try { client.write(frame(9, Buffer.from(String(now)))); }
        catch { client.destroy(); }
      }
    }
  }, heartbeatIntervalMs);
  heartbeatTimer.unref?.();
} // fail-safe when the browser stops supplying frames
const refreshTimer = setInterval(() => {
  const now = Date.now();
  for (const [socket, state] of clientStates) {
    if (!state.armed || state.blackout) continue;
    for (const [universe, frame] of state.latestFrames || []) {
      if (now - frame.receivedAt > FRAME_WATCHDOG_MS) {
        // Keep transmitting zero at the normal cadence until a fresh frame arrives.
        // Some nodes expect a continuous stream and should not be left holding the last look.
        frame.slots = new Uint8Array(512);
        frame.receivedAt = now;
        frame.watchdogTripped = true;
        try { if (state.protocol === 'DMX-USB') sendUsbFrame(state, frame.slots); else sendDmx(state, universe, frame.slots, error => sendJson(socket, { type: 'error', message: error.message })); } catch (error) { sendJson(socket, { type: 'error', message: error.message }); }
        sendJson(socket, { type: 'watchdog', universe, message: 'No fresh frame received; continuous zero output enabled' });
        continue;
      }
      try { if (state.protocol === 'DMX-USB') sendUsbFrame(state, frame.slots); else sendDmx(state, universe, frame.slots, error => sendJson(socket, { type: 'error', message: error.message })); }
      catch (error) { sendJson(socket, { type: 'error', message: error.message }); }
    }
  }
}, OUTPUT_REFRESH_MS);
refreshTimer.unref?.();
oscSocket.on('message', (packet, remote) => { if (!OSC_ALLOWED_IPS.has(remote.address)) return; try { for (const message of parseOscPacket(packet)) for (const client of clients) sendJson(client, { type: 'osc', ...message, source: remote.address }); } catch (error) { console.warn('[LUMEN OSC]', error.message); } });
oscSocket.on('error', error => console.error('[LUMEN OSC UDP]', error.message));
artnetUdp.on('error', error => console.error('[LUMEN Art-Net UDP]', error.message));
sacnUdp.on('error', error => console.error('[LUMEN sACN UDP]', error.message));
artnetUdp.on('message', (packet, remote) => { try { const node = parseArtPollReply(packet, remote.address); if (node) for (const client of clients) sendJson(client, { type: 'artnet-node', ...node }); const tod = parseArtTodData(packet, remote.address); if (tod) for (const client of clients) sendJson(client, { type: 'rdm-tod', ...tod }); } catch (error) { console.warn('[LUMEN Art-Net]', error.message); } });

function frame(opcode, payload = Buffer.alloc(0)) {
  const data = Buffer.from(payload);
  if (data.length < 126) return Buffer.concat([Buffer.from([0x80 | opcode, data.length]), data]);
  if (data.length > 65535) throw new Error('WebSocket response too large');
  const head = Buffer.alloc(4); head[0] = 0x80 | opcode; head[1] = 126; head.writeUInt16BE(data.length, 2);
  return Buffer.concat([head, data]);
}
function sendJson(socket, value) {
  if (socket.destroyed || !socket.writable) return false;
  if (socket.writableLength > 1024 * 1024) { socket.destroy(new Error('LUMEN bridge client exceeded the outbound backpressure limit')); return false; }
  try { return socket.write(frame(1, JSON.stringify(value))); }
  catch { socket.destroy(); return false; }
}
function ipv4Number(address) {
  const parts = String(address).split('.');
  if (parts.length !== 4) return null;
  const octets = parts.map(Number);
  if (!octets.every((value, index) => Number.isInteger(value) && value >= 0 && value <= 255 && String(value) === parts[index])) return null;
  return (((octets[0] << 24) >>> 0) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
}
function isDirectedBroadcast(address) {
  const target = ipv4Number(address);
  if (target === null || address === '255.255.255.255') return false;
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries || []) {
      if (entry.internal || (entry.family !== 'IPv4' && entry.family !== 4)) continue;
      const local = ipv4Number(entry.address), mask = ipv4Number(entry.netmask);
      if (local === null || mask === null) continue;
      const broadcast = ((local & mask) | (~mask >>> 0)) >>> 0;
      if (target === broadcast) return true;
    }
  }
  return false;
}
export function parseClientFrames(buffer) {
  const frames = []; let offset = 0;
  while (buffer.length - offset >= 2) {
    const first = buffer[offset], second = buffer[offset + 1];
    const fin = (first & 0x80) !== 0, rsv = first & 0x70, opcode = first & 0x0f;
    if (rsv !== 0) throw new Error('WebSocket extensions are not negotiated');
    if ((second & 0x80) === 0) throw new Error('WebSocket client frames must be masked');
    if (![0, 1, 2, 8, 9, 10].includes(opcode)) throw new Error('Invalid WebSocket opcode');
    let length = second & 0x7f, head = 2;
    if (length === 126) {
      if (buffer.length - offset < 4) break;
      length = buffer.readUInt16BE(offset + 2); head = 4;
      if (length < 126) throw new Error('Non-canonical WebSocket payload length');
    } else if (length === 127) {
      if (buffer.length - offset < 10) break;
      const n = buffer.readBigUInt64BE(offset + 2);
      if (n < 65536n || n > 65536n) throw new Error('Invalid or oversized WebSocket payload length');
      length = Number(n); head = 10;
    }
    const control = opcode >= 8;
    if (control && (!fin || length > 125)) throw new Error('Invalid WebSocket control frame');
    if (length > 65536) throw new Error('WebSocket frame too large');
    if (buffer.length - offset < head + 4 + length) break;
    const mask = buffer.subarray(offset + head, offset + head + 4);
    const payload = Buffer.from(buffer.subarray(offset + head + 4, offset + head + 4 + length));
    for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];
    if (opcode === 8 && payload.length === 1) throw new Error('Invalid WebSocket close payload');
    if (opcode === 8 && payload.length >= 2) {
      const code = payload.readUInt16BE(0);
      if ((code < 1000 || code >= 5000) || [1004, 1005, 1006, 1015].includes(code) || (code > 1014 && code < 3000)) throw new Error('Invalid WebSocket close status code');
      try { new TextDecoder('utf-8', { fatal: true }).decode(payload.subarray(2)); }
      catch { throw new Error('Invalid UTF-8 in WebSocket close reason'); }
    }
    frames.push({ opcode, fin, payload }); offset += head + 4 + length;
  }
  return { frames, rest: buffer.subarray(offset) };
}
export function inspectDmxPacket(data) {
  const p = Buffer.from(data);
  if (p.length >= 18 && p.subarray(0, 8).toString('ascii') === 'Art-Net\0' && p.readUInt16LE(8) === 0x5000) {
    const length = p.readUInt16BE(16), version = p.readUInt16BE(10);
    const portAddress = ((p[15] & 0x7f) << 8) | p[14];
    if (version < 14 || portAddress > 0x7fff || length < 2 || length > 512 || length % 2 !== 0 || p.length !== 18 + length) throw new Error('Invalid ArtDmx packet header, Port-Address or length');
    return { protocol: 'ART-NET', universe: artNetPortAddressToLumenUniverse(portAddress), portAddress };
  }
  if (p.length >= 126 && p.subarray(4, 16).toString('ascii') === 'ASC-E1.17\0\0\0') {
    const universe = p.readUInt16BE(113), count = p.readUInt16BE(123);
    const rootLength = p.readUInt16BE(16) & 0x0fff, frameLength = p.readUInt16BE(38) & 0x0fff, dmpLength = p.readUInt16BE(115) & 0x0fff;
    if (universe < 1 || universe > 63999 || count < 2 || count > 513 || p.length !== 125 + count || rootLength !== p.length - 16 || frameLength !== p.length - 38 || dmpLength !== p.length - 115 || p.readUInt32BE(18) !== 4 || p.readUInt32BE(40) !== 2 || p[117] !== 2 || p[118] !== 0xa1 || p.readUInt16BE(119) !== 0 || p.readUInt16BE(121) !== 1 || p[125] !== 0) throw new Error('Invalid sACN data packet structure');
    return { protocol: 'SACN', universe };
  }
  throw new Error('Unsupported DMX packet');
}
export function resolveDmxDestination(route, protocol, universe) {
  if (route.mode === 'Unicast') return route.destination;
  if (protocol === 'ART-NET' && route.mode === 'Broadcast') {
    if (!route.destination || route.destination === '255.255.255.255') throw new Error('Art-Net broadcast requires a directed subnet broadcast address');
    return route.destination;
  }
  return '239.255.' + ((universe >> 8) & 255) + '.' + (universe & 255);
}
export function resolveDmxPort(_route, protocol, defaults = { artnet: 6454, sacn: 5568 }) {
  // Art-Net and sACN use their registered destination ports. The route's
  // `port` field is a legacy UI/output-port label, not a UDP destination port.
  return String(protocol).toUpperCase() === 'ART-NET' ? defaults.artnet : defaults.sacn;
}
function sendDmx(state, universe, slots, onError = null) {
  const route = state.routes.find(item => item.enabled && Number(item.universe) === universe);
  if (!route) throw new Error('Universe ' + universe + ' is not enabled');
  const sequence = ((state.sequences.get(universe) || 0) + 1) & 255;
  state.sequences.set(universe, sequence);
  const packet = state.protocol === 'ART-NET'
    ? buildArtDmxPacket({ universe, slots, sequence })
    : buildSacnDataPacket({ universe, slots, cid: CID, sourceName: 'LUMEN', sequence });
  const port = resolveDmxPort(route, state.protocol, { artnet: destinationArtNetPort, sacn: destinationSacnPort });
  if (!state.outputSocket) throw new Error('No bound network output socket is available');
  state.outputSocket.send(packet, port, resolveDmxDestination(route, state.protocol, universe), error => {
    if (error) {
      state.transportFault = true;
      state.blackout = true;
      state.armed = false;
      state.latestFrames?.clear();
      closeOutputSocket(state);
      onError?.(error);
    } else {
      state.lastTransmitAt = Date.now();
    }
  });
}
export function isUsbArmCurrent(state, socket, clients, worker, armRequestId) {
  return state.armRequestId === armRequestId && !socket.destroyed && clients.has(socket) && state.usbWorker === worker;
}
export function normalizeUsbSerialInventory(items) {
  return (Array.isArray(items) ? items : items ? [items] : []).filter(item => item?.port).map(item => {
    const pnpId = String(item.pnpId || item.PNPDeviceID || '');
    const vendorId = String(item.vendorId || (pnpId.match(/VID_([0-9A-F]{4})/i) || [])[1] || '').toUpperCase();
    const productId = String(item.productId || (pnpId.match(/PID_([0-9A-F]{4})/i) || [])[1] || '').toUpperCase();
    const pnpParts = pnpId.split('\\').filter(Boolean);
    const descriptor = pnpParts.find(part => /VID_[0-9A-F]{4}/i.test(part)) || '';
    let serial = String(item.serial || item.serialNumber || (descriptor.match(/(?:\+|&)([A-Za-z0-9]{4,})$/i) || [])[1] || '');
    if (!serial && !/^FTDIBUS\\/i.test(pnpId)) {
      const instance = pnpParts.at(-1) || '';
      if (/^[A-Za-z0-9-]{4,}$/.test(instance) && !/^[0-9]+$/.test(instance)) serial = instance;
    }
    if (/^FTDIBUS\\/i.test(pnpId)) serial = serial.replace(/[A-Z]$/, '');
    const port = String(item.port).toUpperCase();
    const id = vendorId && productId && serial ? vendorId + ':' + productId + ':' + serial : pnpId || (vendorId + ':' + productId + ':' + port);
    const ftdi232r = vendorId === '0403' && productId === '6001';
    return { id, name: String(item.name || item.friendlyName || port), port, serial, vendorId, productId, manufacturer: String(item.manufacturer || ''), pnpId, candidate: ftdi232r ? 'FTDI FT232R · Open TX candidate' : 'USB serial adapter · protocol not identified' };
  });
}
function listUsbSerialPorts(socket) {
  if (process.platform !== 'win32') { sendJson(socket, { type: 'usb-devices', ok: false, devices: [], message: 'USB serial discovery is currently available on Windows only' }); return; }
  const command = "$items = @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match '\\(COM[0-9]+\\)' } | ForEach-Object { $pnp = [string]$_.PNPDeviceID; $port = [regex]::Match([string]$_.Name, 'COM[0-9]+').Value; $vid = [regex]::Match($pnp, 'VID_([0-9A-F]{4})', 'IgnoreCase').Groups[1].Value; $pid = [regex]::Match($pnp, 'PID_([0-9A-F]{4})', 'IgnoreCase').Groups[1].Value; $serial = ''; if ($pnp -match '(?:\\\\+|&)([A-Za-z0-9]{4,})\\\\') { $serial = $Matches[1] }; [PSCustomObject]@{ name = $_.Name; port = $port; serial = $serial; vendorId = $vid; productId = $pid; manufacturer = $_.Manufacturer; pnpId = $pnp } }); ConvertTo-Json -InputObject $items -Compress -Depth 3";
  const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { windowsHide: true });
  let stdout = '', stderr = '', settled = false;
  const fail = message => { if (settled) return; settled = true; sendJson(socket, { type: 'usb-devices', ok: false, devices: [], message }); };
  const timeout = setTimeout(() => { child.kill(); fail('USB discovery timed out'); }, 10000);
  child.stdout.setEncoding('utf8'); child.stderr.setEncoding('utf8');
  child.stdout.on('data', chunk => { stdout += chunk; if (stdout.length > 1024 * 1024) { child.kill(); fail('USB inventory exceeded the response limit'); } });
  child.stderr.on('data', chunk => { stderr += chunk; });
  child.on('error', error => { clearTimeout(timeout); fail(error.message); });
  child.on('close', code => {
    clearTimeout(timeout); if (settled) return;
    if (code !== 0) { fail(stderr.trim() || 'Could not enumerate Windows USB serial devices'); return; }
    try { const parsed = stdout.trim() ? JSON.parse(stdout) : []; sendJson(socket, { type: 'usb-devices', ok: true, devices: normalizeUsbSerialInventory(parsed) }); }
    catch (error) { fail('Could not parse USB inventory: ' + error.message); }
  });
}
function sendUsbFrame(state, slots) {
  const worker = state.usbWorker;
  if (!worker || worker.killed || !worker.stdin?.writable) return;
  const data = Buffer.from(slots);
  if (data.length !== 512) throw new Error('USB DMX requires exactly 512 slots');
  if (worker.busy) { worker.pendingFrame = data; return; }
  worker.busy = true;
  worker.stdin.write(JSON.stringify({ type: 'frame', data: data.toString('base64') }) + '\n');
}
async function openUsbOutput(socket, state, message) {
  if (state.usbWorker) { sendJson(socket, { type: 'armed', ok: false, errors: ['The previous USB worker is still shutting down; wait for it to close before re-arming'] }); return; }
  if (hasActiveOutputLease(state)) { sendJson(socket, { type: 'armed', ok: false, errors: ['This LUMEN client already has an active or pending output session'] }); return; }
  if (process.platform !== 'win32') { sendJson(socket, { type: 'armed', ok: false, errors: ['Open TX currently requires Windows with the FTDI VCP driver installed'] }); return; }
  if (message.confirmed !== true) { sendJson(socket, { type: 'armed', ok: false, errors: ['Explicit operator confirmation required'] }); return; }
  if (!message.deviceId || typeof message.deviceId !== 'string') { sendJson(socket, { type: 'armed', ok: false, errors: ['Select a detected USB adapter'] }); return; }
  if (state.arming) { sendJson(socket, { type: 'armed', ok: false, errors: ['Output is already arming'] }); return; }
  if (message.driverMode !== 'OPEN_TX') { sendJson(socket, { type: 'armed', ok: false, errors: ['Select the Open TX protocol for this adapter before arming'] }); return; }
  const anotherController = [...clientStates.entries()].some(([otherSocket, otherState]) => otherSocket !== socket && (hasActiveOutputLease(otherState) || Boolean(otherState.usbWorker)));
  if (anotherController) { sendJson(socket, { type: 'armed', ok: false, errors: ['Another LUMEN client already owns physical output; disarm it first'] }); return; }
  state.arming = true;
  const armRequestId = (state.armRequestId || 0) + 1;
  state.armRequestId = armRequestId;
  const inventory = await new Promise(resolve => {
    const command = "$items = @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -match '\\(COM[0-9]+\\)' } | ForEach-Object { $pnp = [string]$_.PNPDeviceID; [PSCustomObject]@{ name = $_.Name; port = [regex]::Match([string]$_.Name, 'COM[0-9]+').Value; serial = if ($pnp -match '(?:\\\\+|&)([A-Za-z0-9]{4,})\\\\') { $Matches[1] } else { '' }; vendorId = [regex]::Match($pnp, 'VID_([0-9A-F]{4})', 'IgnoreCase').Groups[1].Value; productId = [regex]::Match($pnp, 'PID_([0-9A-F]{4})', 'IgnoreCase').Groups[1].Value; pnpId = $pnp } }); ConvertTo-Json -InputObject $items -Compress";
    const scan = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { windowsHide: true });
    let output = ''; const timer = setTimeout(() => { scan.kill(); resolve([]); }, 8000);
    scan.stdout.setEncoding('utf8'); scan.stdout.on('data', chunk => { output += chunk; });
    scan.on('error', () => { clearTimeout(timer); resolve([]); });
    scan.on('close', code => { clearTimeout(timer); try { resolve(code === 0 ? normalizeUsbSerialInventory(output.trim() ? JSON.parse(output) : []) : []); } catch { resolve([]); } });
  });
  if (state.armRequestId !== armRequestId || socket.destroyed || !clients.has(socket)) return;
  const selected = inventory.find(device => device.id === message.deviceId);
  if (!selected) { state.arming = false; sendJson(socket, { type: 'armed', ok: false, errors: ['Selected USB adapter is no longer connected; rescan devices'] }); return; }
  if (selected.vendorId !== '0403' || selected.productId !== '6001') { state.arming = false; sendJson(socket, { type: 'armed', ok: false, errors: ['The current Open TX driver only accepts the detected FT232R USB serial adapter'] }); return; }
  const port = selected.port;
  const worker = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', (process.env.LUMEN_BRIDGE_WORKER_PATH || fileURLToPath(new URL('./opendmx-worker.ps1', import.meta.url)))], { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
  state.usbWorker = worker;
  state.protocol = 'DMX-USB';
  state.routes = [{ universe: Number(message.universe) || 1, enabled: true, mode: 'USB', destination: port }];
  state.armed = false; state.blackout = false; state.sequences = new Map(); state.latestFrames = new Map();
  let buffer = '';
  worker.stdout.setEncoding('utf8');
  worker.stdout.on('data', chunk => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/); buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.trim()) continue;
      let result; try { result = JSON.parse(line); } catch { continue; }
      if (result.type === 'opened') {
        // A disarm or controller disconnect may happen while PowerShell is opening the port.
        // Never let a late worker response resurrect a cancelled output lease.
        if (!isUsbArmCurrent(state, socket, clients, worker, armRequestId)) return;
        state.arming = false; state.armed = true;
        sendJson(socket, { type: 'armed', ok: true, protocol: 'DMX-USB', deviceId: selected.id, deviceName: selected.name, baud: result.baud, framing: result.framing, routes: 1 });
      } else if (result.type === 'frame-sent') {
        if (!isUsbArmCurrent(state, socket, clients, worker, armRequestId) || !state.armed) return;
        worker.busy = false;
        if (worker.pendingFrame) { const pending = worker.pendingFrame; worker.pendingFrame = null; sendUsbFrame(state, pending); }
      } else if (result.type === 'closed') {
        if (isUsbArmCurrent(state, socket, clients, worker, armRequestId)) sendJson(socket, { type: 'usb-closed' });
      } else if (result.type === 'error') {
        if (!isUsbArmCurrent(state, socket, clients, worker, armRequestId)) return;
        state.arming = false; state.armed = false; state.blackout = true; state.latestFrames?.clear(); worker.busy = false;
        state.usbWorkerClosing = worker;
        sendJson(socket, { type: 'error', message: 'Open TX: ' + result.message });
        try { worker.stdin.end(); } catch { try { worker.kill(); } catch {} }
      }
    }
  });
  worker.stderr.on('data', chunk => console.warn('[LUMEN Open TX]', String(chunk).trim()));
  worker.on('error', error => {
    if (state.usbWorker !== worker) return;
    if (state.usbWorkerClosing === worker) { state.usbWorker = null; state.usbWorkerClosing = null; return; }
    state.arming = false;
    state.armed = false;
    state.blackout = true;
    state.latestFrames?.clear();
    state.usbWorker = null;
    sendJson(socket, { type: 'armed', ok: false, disarmed: true, errors: ['Could not start the Windows serial worker: ' + error.message] });
  });
  worker.on('exit', (code, signal) => {
    if (state.usbWorker !== worker) return;
    const deliberateClose = state.usbWorkerClosing === worker;
    state.usbWorker = null;
    state.usbWorkerClosing = null;
    if (deliberateClose) return;
    state.arming = false;
    state.armed = false;
    state.blackout = true;
    state.latestFrames?.clear();
    const reason = code !== 0 ? 'Open TX worker exited unexpectedly (' + (code ?? 'unknown') + (signal ? ', signal ' + signal : '') + ')' : 'Open TX worker stopped unexpectedly';
    sendJson(socket, { type: 'armed', ok: false, disarmed: true, errors: [reason] });
    sendJson(socket, { type: 'error', message: reason });
  });
  worker.stdin.write(JSON.stringify({ type: 'open', port }) + '\n');
}
function blackout(state) {
  if (!state.armed) return;
  // Never replay a pre-blackout look after Resume. Resume waits for fresh frames.
  state.latestFrames?.clear();
  for (const route of state.routes.filter(item => item.enabled)) { if (state.protocol === 'DMX-USB') { try { sendUsbFrame(state, new Uint8Array(512)); } catch {} } else sendDmx(state, Number(route.universe), new Uint8Array(512)); }
}
function handle(socket, state, opcode, payload) {
  if (opcode === 8) { blackout(state); state.armed = false; socket.end(frame(8, payload)); return; }
  if (opcode === 9) { socket.write(frame(10, payload)); return; }
  if (opcode === 10) { state.lastPongAt = Date.now(); return; }
  if (opcode === 1) {
    let message; try { message = JSON.parse(payload.toString('utf8')); } catch { sendJson(socket, { type: 'error', message: 'Invalid JSON control message' }); return; }
    if (message.type === 'status') { sendJson(socket, { type: 'status', armed: state.armed, protocol: state.protocol || null, transportFault: Boolean(state.transportFault), lastTransmitAt: state.lastTransmitAt || null }); return; }
    if (message.type === 'network-interfaces') { sendJson(socket, { type: 'network-interfaces', interfaces: listNetworkInterfaces() }); return; }
    if (message.type === 'usb-list') { listUsbSerialPorts(socket); return; }
    if (message.type === 'artnet-discover') { const broadcast = String(message.broadcast || ''); if (!isDirectedBroadcast(broadcast)) { sendJson(socket, { type: 'artnet-discovery', ok: false, message: 'Enter the directed broadcast address for one of this computer’s active IPv4 interfaces' }); return; } artnetUdp.send(buildArtPollPacket(), 6454, broadcast, error => sendJson(socket, { type: 'artnet-discovery', ok: !error, broadcast, message: error?.message || 'ArtPoll sent · waiting up to 2 seconds for node replies' })); return; }
    if (message.type === 'rdm-discover') { const universe = Number(message.universe), broadcast = String(message.broadcast || ''); if (!Number.isInteger(universe) || universe < 1 || universe > 32768 || !isDirectedBroadcast(broadcast)) { sendJson(socket, { type: 'rdm-discovery', ok: false, message: 'Enter an Art-Net universe and a directed broadcast address for an active local IPv4 interface' }); return; } const packet = buildArtTodRequest(universe); artnetUdp.send(packet, 6454, broadcast, error => sendJson(socket, { type: 'rdm-discovery', ok: !error, universe, broadcast, message: error?.message || 'ArtTodRequest sent · waiting for RDM gateway responses' })); return; }
    if (message.type === 'arm') {
      if (String(message.protocol).toUpperCase() === 'DMX-USB') { openUsbOutput(socket, state, message).catch(error => { state.arming = false; state.armed = false; state.blackout = true; sendJson(socket, { type: 'armed', ok: false, disarmed: true, errors: ['USB output could not start: ' + error.message] }); }); return; }
      const config = { protocol: message.protocol, routes: message.routes }; const check = validateOutputConfig(config);
      const invalidBroadcast = (message.routes || []).find(route => route?.enabled && String(message.protocol).toUpperCase() === 'ART-NET' && route.mode === 'Broadcast' && !isDirectedBroadcast(String(route.destination || '')));
      if (invalidBroadcast) { sendJson(socket, { type: 'armed', ok: false, errors: ['Universe ' + invalidBroadcast.universe + ': broadcast address is not a directed broadcast for any active local IPv4 interface'] }); return; }
      const anotherController = [...clientStates.entries()].some(([otherSocket, otherState]) => otherSocket !== socket && hasActiveOutputLease(otherState));
      const interfaces = listNetworkInterfaces();
      const requestedAddress = String(message.interfaceAddress || '').trim();
      const selectedInterface = requestedAddress ? interfaces.find(item => item.address === requestedAddress) : null;
      if (requestedAddress && !selectedInterface) { sendJson(socket, { type: 'armed', ok: false, errors: ['Selected network interface is no longer available; refresh the interface list'] }); return; }
      if (message.confirmed !== true || !check.valid || anotherController || state.arming) { sendJson(socket, { type: 'armed', ok: false, errors: anotherController ? ['Another LUMEN client already owns physical output; disarm it first'] : state.arming ? ['Output is already arming'] : message.confirmed !== true ? ['Explicit operator confirmation required'] : check.errors }); return; }
      state.arming = true;
      const armRequestId = (state.armRequestId || 0) + 1;
      state.armRequestId = armRequestId;
      openOutputSocket(requestedAddress).then(outputSocket => {
        if (state.armRequestId !== armRequestId || socket.destroyed || !clients.has(socket)) { outputSockets.delete(outputSocket); try { outputSocket.close(); } catch {} return; }
        state.outputSocket = outputSocket;
        state.transportFault = false;
        state.protocol = String(message.protocol).toUpperCase(); state.routes = message.routes; state.armed = true; state.arming = false; state.blackout = false; state.sequences = new Map(); state.lastSent = new Map(); state.latestFrames = new Map(); state.lastTransmitAt = null;
        for (const route of state.routes.filter(item => item.enabled)) sendDmx(state, Number(route.universe), new Uint8Array(512), error => sendJson(socket, { type: 'transport-health', ok: false, state: 'fault', message: error.message }));
        sendJson(socket, { type: 'armed', ok: true, protocol: state.protocol, routes: state.routes.filter(x => x.enabled).length, interface: selectedInterface || null, sourceAddress: requestedAddress || null, message: 'Network socket bound; zero frame queued before live output' });
        sendJson(socket, { type: 'transport-health', ok: true, state: 'ready', interface: selectedInterface || null, sourceAddress: requestedAddress || null });
      }).catch(error => {
        state.arming = false; state.armed = false; state.blackout = true;
        sendJson(socket, { type: 'armed', ok: false, errors: ['Could not bind the selected network interface: ' + error.message] });
        sendJson(socket, { type: 'transport-health', ok: false, state: 'fault', message: error.message });
      });
      return;
    }
    if (message.type === 'blackout') { state.blackout = true; blackout(state); sendJson(socket, { type: 'blackout', ok: true }); return; }
    if (message.type === 'resume') { if (!state.armed) { sendJson(socket, { type: 'error', message: 'Output is disarmed' }); return; } state.blackout = false; sendJson(socket, { type: 'resumed', ok: true }); return; }
    if (message.type === 'disarm') { state.armRequestId = (state.armRequestId || 0) + 1; blackout(state); state.arming = false; state.armed = false; state.latestFrames?.clear(); closeOutputSocket(state); closeUsbWorker(state); sendJson(socket, { type: 'armed', ok: false, disarmed: true }); return; }
    sendJson(socket, { type: 'error', message: 'Unknown command' }); return;
  }
  if (opcode !== 2) { sendJson(socket, { type: 'error', message: 'Unsupported frame opcode' }); return; }
  if (!state.armed) { sendJson(socket, { type: 'error', message: 'Output is disarmed' }); return; }
  try {
    if (state.protocol === 'DMX-USB') { if (payload.length !== 512) throw new Error('Open TX expects a raw 512-slot DMX frame'); if (!state.blackout) state.latestFrames.set(Number(state.routes[0]?.universe || 1), { slots: Uint8Array.from(payload), receivedAt: Date.now(), watchdogTripped: false }); return; }
    const info = inspectDmxPacket(payload);
    if (info.protocol !== state.protocol) throw new Error('Packet protocol differs from armed protocol');
    const route = state.routes.find(item => item.enabled && Number(item.universe) === info.universe);
    if (!route) throw new Error('Universe ' + info.universe + ' is not enabled');
    // The browser produces frames; this local agent owns the clock and UDP transmission.
    // Cache the newest frame and let the 40 Hz scheduler send one packet per universe/tick.
    if (state.blackout) return;
    const slots = Uint8Array.from(payload.subarray(state.protocol === 'ART-NET' ? 18 : 126));
    state.latestFrames ||= new Map();
    state.latestFrames.set(info.universe, { slots: Uint8Array.from(slots.length === 512 ? slots : Uint8Array.from([...slots, ...new Uint8Array(512 - slots.length)])), receivedAt: Date.now(), watchdogTripped: false });
  } catch (error) {
    sendJson(socket, { type: 'error', message: error.message });
  }
}
const server = http.createServer((req, res) => {
  if (req.url === '/health') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ service: 'LUMEN local DMX bridge', host: HOST, port: server.address()?.port ?? PORT })); return; }
  res.writeHead(404); res.end('Not found');
});
server.on('upgrade', (req, socket) => {
  const url = new URL(req.url || '/', 'http://' + HOST + ':' + PORT);
  const key = req.headers['sec-websocket-key'], origin = req.headers.origin, token = url.searchParams.get('token');
  const supplied = Buffer.from(token || ''), expected = Buffer.from(activeToken);
  const tokenOk = activeToken.length > 0 && supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
  const connectionTokens = String(req.headers.connection || '').toLowerCase().split(',').map(value => value.trim());
  let validKey = false;
  try { validKey = typeof key === 'string' && Buffer.from(key, 'base64').length === 16 && Buffer.from(key, 'base64').toString('base64') === key; } catch {}
  const validUpgrade = req.method === 'GET' && req.headers.upgrade?.toLowerCase() === 'websocket' && connectionTokens.includes('upgrade') && req.headers['sec-websocket-version'] === '13' && validKey;
  if (url.pathname !== '/ws' || !tokenOk || (origin && !ORIGINS.has(origin)) || !validUpgrade) { socket.write('HTTP/1.1 403 Forbidden\\r\\nConnection: close\\r\\n\\r\\n'); socket.destroy(); return; }
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  socket.on('error', error => console.warn('[LUMEN bridge client]', error.message));
  const state = { armed: false, arming: false, blackout: false, protocol: null, routes: [], sequence: 0, lastSent: new Map(), latestFrames: new Map(), usbWorker: null, usbWorkerClosing: null, outputSocket: null, transportFault: false, lastTransmitAt: null, lastPongAt: Date.now(), armRequestId: 0 }; let pending = Buffer.alloc(0); let fragmented = null;
  socket.on('data', chunk => { try {
    if (pending.length + chunk.length > 131100) throw new Error('WebSocket receive buffer limit exceeded');
    const parsed = parseClientFrames(Buffer.concat([pending, chunk])); pending = parsed.rest;
    for (const item of parsed.frames) {
      if (item.opcode >= 8) { handle(socket, state, item.opcode, item.payload); continue; }
      if (item.opcode === 0) {
        if (!fragmented) throw new Error('Unexpected WebSocket continuation frame');
        if (fragmented.payload.length + item.payload.length > 65536) throw new Error('WebSocket message too large');
        fragmented.payload = Buffer.concat([fragmented.payload, item.payload]);
        if (item.fin) { handle(socket, state, fragmented.opcode, fragmented.payload); fragmented = null; }
      } else {
        if (fragmented) throw new Error('New WebSocket data frame before fragmented message completed');
        if (item.fin) handle(socket, state, item.opcode, item.payload);
        else fragmented = { opcode: item.opcode, payload: Buffer.from(item.payload) };
      }
    }
  } catch (error) { sendJson(socket, { type: 'error', message: error.message }); socket.destroy(); } });
  clients.add(socket); clientStates.set(socket, state);
  socket.on('close', () => { clients.delete(socket); clientStates.delete(socket); try { state.armRequestId = (state.armRequestId || 0) + 1; blackout(state); } finally { state.arming = false; state.armed = false; state.latestFrames?.clear(); closeOutputSocket(state); closeUsbWorker(state); } });
  sendJson(socket, { type: 'connected', host: HOST, port: PORT });
});

export function startBridge(options = {}) {
  activeToken = String(options.token || process.env.LUMEN_BRIDGE_TOKEN || activeToken || '');
  heartbeatIntervalMs = Number.isInteger(options.heartbeatIntervalMs) ? Math.max(10, options.heartbeatIntervalMs) : 5000;
  heartbeatTimeoutMs = Number.isInteger(options.heartbeatTimeoutMs) ? Math.max(heartbeatIntervalMs * 2, options.heartbeatTimeoutMs) : 15000;
  destinationArtNetPort = Number.isInteger(options.artnetDestinationPort) ? options.artnetDestinationPort : 6454;
  destinationSacnPort = Number.isInteger(options.sacnDestinationPort) ? options.sacnDestinationPort : 5568;
  if (!activeToken) throw new Error('Set LUMEN_BRIDGE_TOKEN to a long random secret before starting the bridge');
  const port = Number.isInteger(options.port) ? options.port : PORT;
  const artnetPort = Number.isInteger(options.artnetPort) ? options.artnetPort : 6454;
  const sacnPort = Number.isInteger(options.sacnPort) ? options.sacnPort : 5568;
  const oscPort = Number.isInteger(options.oscPort) ? options.oscPort : OSC_PORT;
  return new Promise((resolve, reject) => {
    if (server.listening) { reject(new Error('LUMEN bridge is already running')); return; }
    server.once('error', reject); artnetUdp.once('error', reject); sacnUdp.once('error', reject); oscSocket.once('error', reject);
    artnetUdp.bind(artnetPort, '0.0.0.0', () => {
      artnetUdp.setBroadcast(true);
      sacnUdp.bind(sacnPort, '0.0.0.0', () => {
        oscSocket.bind(oscPort, OSC_HOST, () => {
          server.listen(port, HOST, () => {
            server.oscPort = oscSocket.address().port; server.artnetPort = artnetUdp.address().port; server.sacnPort = sacnUdp.address().port;
            startHeartbeat();
            console.log('LUMEN bridge listening on ws://' + HOST + ':' + server.address().port + '/ws · Art-Net UDP ' + server.artnetPort + ' · sACN UDP ' + server.sacnPort + ' · OSC UDP ' + OSC_HOST + ':' + server.oscPort);
            resolve(server);
          });
        });
      });
    });
  });
}
export async function stopBridge() {
  const closing = [];
  for (const client of clients) { const state = clientStates.get(client); if (state?.armed) { try { blackout(state); } catch {} state.armed = false; } try { if (state) closeUsbWorker(state); } catch {} try { client.destroy(); } catch {} }
  clearInterval(heartbeatTimer); heartbeatTimer = null;
  clients.clear(); clientStates.clear();
  for (const socket of outputSockets) { try { socket.close(); } catch {} }
  outputSockets.clear();
  await new Promise(resolve => setTimeout(resolve, 50));
  if (server.listening) {
    server.closeAllConnections?.();
    closing.push(new Promise(resolve => server.close(resolve)));
  }
  try { if (artnetUdp.address()) closing.push(new Promise(resolve => artnetUdp.close(resolve))); } catch {}
  try { if (sacnUdp.address()) closing.push(new Promise(resolve => sacnUdp.close(resolve))); } catch {}
  try { if (oscSocket.address()) closing.push(new Promise(resolve => oscSocket.close(resolve))); } catch {}
  await Promise.all(closing);
  activeToken = '';
}
if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) {
  startBridge().catch(error => { console.error(error.message); process.exitCode = 1; });
  const shutdown = async () => { await stopBridge(); process.exit(0); };
  process.once('SIGINT', shutdown); process.once('SIGTERM', shutdown);
}
