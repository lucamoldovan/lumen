import { lumenUniverseToArtNetPortAddress, artNetPortAddressToLumenUniverse } from './protocols.js';
const ARTNET_ID = new TextEncoder().encode('Art-Net\0');
export function buildArtTodRequest(universe) {
  const portAddress = lumenUniverseToArtNetPortAddress(universe);
  const packet = new Uint8Array(56);
  packet.set(ARTNET_ID, 0);
  packet[8] = 0x00; packet[9] = 0x80;
  packet[10] = 0; packet[11] = 14;
  packet[21] = (portAddress >> 8) & 0x7f;
  packet[22] = 0x00;
  packet[23] = 1;
  packet[24] = portAddress & 0xff;
  return packet;
}
export function parseArtTodData(input, source = '') {
  const packet = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (packet.length < 28 || new TextDecoder().decode(packet.subarray(0, 8)) !== 'Art-Net\0' || packet[8] !== 0x00 || packet[9] !== 0x81) return null;
  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
  const version = view.getUint16(10, false), rdmVersion = packet[12], port = packet[13], bindIndex = packet[20];
  const net = packet[21] & 0x7f, response = packet[22], address = packet[23];
  const total = view.getUint16(24, false), block = packet[26], count = packet[27];
  if (version < 14 || rdmVersion > 1 || count > 200 || packet.length < 28 + count * 6) throw new Error('Malformed ArtTodData packet');
  const uids = [];
  for (let index = 0; index < count; index++) {
    const start = 28 + index * 6;
    const uid = [...packet.subarray(start, start + 6)].map(byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
    uids.push(uid);
  }
  const portAddress = (net << 8) | address;
  return { source, universe: artNetPortAddressToLumenUniverse(portAddress), portAddress, port, bindIndex, response, complete: response === 0, total, block, count, uids, rdmVersion };
}
