const ARTNET_ID = new TextEncoder().encode('Art-Net\0');
const SACN_ID = new TextEncoder().encode('ASC-E1.17\0\0\0');

const asBytes = values => values instanceof Uint8Array ? values : Uint8Array.from(values || []);
const writeU16BE = (view, offset, value) => view.setUint16(offset, value, false);
const writeU16LE = (view, offset, value) => view.setUint16(offset, value, true);
const writeU32BE = (view, offset, value) => view.setUint32(offset, value, false);
const writePduLength = (view, offset, length) => writeU16BE(view, offset, 0x7000 | length);

export function lumenUniverseToArtNetPortAddress(universe) {
  const value = Number(universe);
  if (!Number.isInteger(value) || value < 1 || value > 32768) throw new RangeError('LUMEN universe must be 1–32768');
  return value - 1;
}
export function artNetPortAddressToLumenUniverse(portAddress) {
  const value = Number(portAddress);
  if (!Number.isInteger(value) || value < 0 || value > 0x7fff) throw new RangeError('Art-Net Port-Address must be 0–32767');
  return value + 1;
}

export function buildArtDmxPacket({ universe, slots, sequence = 0, physical = 0 }) {
  const portAddress = lumenUniverseToArtNetPortAddress(universe);
  const data = asBytes(slots);
  if (data.length < 1 || data.length > 512) throw new RangeError('DMX data must contain 1–512 slots');
  const length = Math.max(2, data.length + (data.length % 2));
  const packet = new Uint8Array(18 + length);
  packet.set(ARTNET_ID, 0);
  const view = new DataView(packet.buffer);
  writeU16LE(view, 8, 0x5000);
  writeU16BE(view, 10, 14);
  packet[12] = Number(sequence) & 0xff;
  packet[13] = Number(physical) & 0xff;
  packet[14] = portAddress & 0xff;
  packet[15] = (portAddress >> 8) & 0x7f;
  writeU16BE(view, 16, length);
  packet.set(data, 18);
  return packet;
}

export function buildArtPollPacket({ protocolVersion = 14, talkToMe = 0, priority = 0 } = {}) {
  const packet = new Uint8Array(14);
  packet.set(ARTNET_ID, 0);
  const view = new DataView(packet.buffer);
  writeU16LE(view, 8, 0x2000);
  writeU16BE(view, 10, protocolVersion);
  packet[12] = Number(talkToMe) & 0x07;
  packet[13] = Number(priority) & 0xff;
  return packet;
}

export function parseArtPollReply(input, sourceAddress = '') {
  const packet = asBytes(input);
  if (packet.length < 207 || !packet.slice(0, 8).every((value, index) => value === ARTNET_ID[index])) return null;
  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
  if (view.getUint16(8, true) !== 0x2100) return null;
  const readText = (start, end) => new TextDecoder().decode(packet.slice(start, end)).split(String.fromCharCode(0), 1)[0].trim();
  const ip = [...packet.slice(10, 14)].join('.');
  const net = packet[18] & 0x7f;
  const subNet = packet[19] & 0x0f;
  const numPorts = (packet[172] << 8) | packet[173];
  const swOut = [...packet.slice(190, 194)];
  return {
    ip: ip === '0.0.0.0' ? sourceAddress : ip,
    port: view.getUint16(14, true),
    firmware: (packet[16] << 8) | packet[17],
    shortName: readText(26, 44),
    longName: readText(44, 108),
    report: readText(108, 172),
    numPorts,
    portTypes: [...packet.slice(174, 178)],
    goodOutput: [...packet.slice(182, 186)],
    portAddresses: swOut.map(value => (net << 8) | (subNet << 4) | (value & 0x0f)),
    style: packet[200],
    bindIndex: packet[212] || 1,
    source: sourceAddress
  };
}

export function buildSacnDataPacket({ universe, slots, cid, sourceName = 'LUMEN', priority = 100, sequence = 0, preview = false }) {
  const universeNumber = Number(universe);
  if (!Number.isInteger(universeNumber) || universeNumber < 1 || universeNumber > 63999) throw new RangeError('sACN universe must be 1–63999');
  const data = asBytes(slots);
  if (data.length < 1 || data.length > 512) throw new RangeError('DMX data must contain 1–512 slots');
  if (!cid || cid.length !== 16) throw new TypeError('sACN requires a 16-byte CID');
  const packet = new Uint8Array(126 + data.length);
  const view = new DataView(packet.buffer);
  writeU16BE(view, 0, 0x0010);
  writeU16BE(view, 2, 0);
  packet.set(SACN_ID, 4);
  writePduLength(view, 16, packet.length - 16);
  writeU32BE(view, 18, 0x00000004);
  packet.set(asBytes(cid), 22);
  writePduLength(view, 38, packet.length - 38);
  writeU32BE(view, 40, 0x00000002);
  const encodedName = new TextEncoder().encode(String(sourceName));
  packet.set(encodedName.slice(0, 63), 44);
  packet[108] = Math.max(0, Math.min(200, Number(priority) || 100));
  writeU16BE(view, 109, 0);
  packet[111] = Number(sequence) & 0xff;
  packet[112] = preview ? 0x80 : 0;
  writeU16BE(view, 113, universeNumber);
  writePduLength(view, 115, packet.length - 115);
  packet[117] = 0x02;
  packet[118] = 0xa1;
  writeU16BE(view, 119, 0);
  writeU16BE(view, 121, 1);
  writeU16BE(view, 123, data.length + 1);
  packet[125] = 0;
  packet.set(data, 126);
  return packet;
}

export class LocalDmxBridge {
  constructor(url = 'ws://127.0.0.1:17890/ws') {
    this.url = url;
    this.socket = null;
    this.listeners = new Set();
    this.token = '';
    this.connectPromise = null;
  }
  get connected() { return typeof WebSocket !== 'undefined' && this.socket?.readyState === WebSocket.OPEN; }
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener); }
  emit(status) { for (const listener of this.listeners) listener(status); }
  connect(token) {
    if (typeof WebSocket === 'undefined') throw new Error('WebSocket is not available in this browser');
    if (!String(token || '').trim()) throw new Error('Enter the local bridge authentication token');
    if (this.connected) return Promise.resolve(true);
    if (this.socket?.readyState === WebSocket.CONNECTING && this.connectPromise) return this.connectPromise;
    this.token = String(token);
    const separator = this.url.includes('?') ? '&' : '?';
    const socketUrl = this.url + separator + 'token=' + encodeURIComponent(this.token);
    const socket = new WebSocket(socketUrl);
    socket.binaryType = 'arraybuffer';
    this.socket = socket;
    this.connectPromise = new Promise((resolve, reject) => {
      let settled = false;
      const finish = (error = null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.connectPromise = null;
        if (error) reject(error);
        else resolve(true);
      };
      const timeout = setTimeout(() => {
        socket.close();
        if (this.socket === socket) this.socket = null;
        finish(new Error('Local DMX bridge connection timed out'));
      }, 3000);
      socket.onopen = () => { finish(); this.emit({ connected: true }); };
      socket.onerror = () => {
        if (this.socket === socket) this.socket = null;
        this.emit({ connected: false });
        finish(new Error('Local DMX bridge is unavailable or authentication failed'));
      };
      socket.onclose = () => {
        if (this.socket === socket) this.socket = null;
        this.emit({ connected: false });
        if (!settled) finish(new Error('Local DMX bridge closed before connecting'));
      };
      socket.onmessage = event => {
        let message = event.data;
        if (typeof message === 'string') { try { message = JSON.parse(message); } catch { /* retain raw diagnostic */ } }
        this.emit({ connected: true, message });
      };
    });
    return this.connectPromise;
  }
  sendControl(type, values = {}) {
    if (!this.connected) throw new Error('Local DMX bridge is not connected');
    this.socket.send(JSON.stringify({ type, ...values }));
  }
  arm(config, confirmed = false) { this.sendControl('arm', { ...config, confirmed }); }
  blackout() { this.sendControl('blackout'); }
  resume() { this.sendControl('resume'); }
  disarm() { this.sendControl('disarm'); }
  discoverRdm({ universe, broadcast }) { this.sendControl('rdm-discover', { universe, broadcast }); }
  discoverArtNetNodes({ broadcast }) { this.sendControl('artnet-discover', { broadcast }); }
  send(packet) {
    if (!this.connected) throw new Error('Local DMX bridge is not connected');
    this.socket.send(asBytes(packet));
  }
  close() { const socket = this.socket; this.socket = null; this.connectPromise = null; socket?.close(); }
}
