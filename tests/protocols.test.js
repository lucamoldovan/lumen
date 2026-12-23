import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArtDmxPacket, buildSacnDataPacket } from '../src/core/protocols.js';
import { inspectDmxPacket, parseClientFrames, startBridge, stopBridge } from '../bridge/server.mjs';
import net from 'node:net';

test('ArtDmx packet has protocol header, zero-based universe and even slot length', () => {
  const packet = buildArtDmxPacket({ universe: 2, slots: Uint8Array.from([1, 2, 3]) });
  assert.equal(packet.length, 22);
  assert.equal(new TextDecoder().decode(packet.slice(0, 8)), 'Art-Net\0');
  assert.equal(packet[8], 0x00);
  assert.equal(packet[9], 0x50);
  assert.equal(packet[14], 1);
  assert.equal(packet[15], 0);
  assert.equal(packet[17], 4);
  assert.deepEqual([...packet.slice(18)], [1, 2, 3, 0]);
});

test('sACN data packet has expected ACN identifier and DMP data section', () => {
  const cid = Uint8Array.from({ length: 16 }, (_, index) => index);
  const packet = buildSacnDataPacket({ universe: 1, slots: Uint8Array.from([10, 20]), cid, sourceName: 'LUMEN' });
  assert.equal(packet.length, 128);
  assert.deepEqual([...packet.slice(4, 16)], [...new TextEncoder().encode('ASC-E1.17\0\0\0')]);
  assert.equal(packet[117], 2);
  assert.equal(packet[118], 0xa1);
  assert.equal(packet[125], 0);
  assert.deepEqual([...packet.slice(126)], [10, 20]);
});

test('local bridge accepts only structurally valid Art-Net and sACN data packets', () => {
  const art = buildArtDmxPacket({ universe: 7, slots: new Uint8Array(512) });
  assert.deepEqual(inspectDmxPacket(art), { protocol: 'ART-NET', universe: 7 });
  const sacn = buildSacnDataPacket({ universe: 23, slots: new Uint8Array(512), cid: new Uint8Array(16) });
  assert.deepEqual(inspectDmxPacket(sacn), { protocol: 'SACN', universe: 23 });
  assert.throws(() => inspectDmxPacket(art.slice(0, 20)), /length/);
  const badArt = Buffer.from(art); badArt.writeUInt16BE(12, 10); assert.throws(() => inspectDmxPacket(badArt), /header/);
  const badSacn = Buffer.from(sacn); badSacn.writeUInt32BE(9, 18); assert.throws(() => inspectDmxPacket(badSacn), /structure/);
  assert.throws(() => inspectDmxPacket(new Uint8Array([1, 2, 3])), /Unsupported/);
});

test('local bridge decodes masked WebSocket client frames and retains partial frames', () => {
  const payload = Buffer.from('{"type":"status"}');
  const mask = Buffer.from([9, 8, 7, 6]);
  const encoded = Buffer.from(payload.map((value, index) => value ^ mask[index & 3]));
  const frame = Buffer.concat([Buffer.from([0x81, 0x80 | payload.length]), mask, encoded]);
  const parsed = parseClientFrames(frame);
  assert.equal(parsed.frames.length, 1);
  assert.equal(parsed.frames[0].opcode, 1);
  assert.equal(parsed.frames[0].payload.toString(), payload.toString());
  const partial = parseClientFrames(frame.slice(0, 5));
  assert.equal(partial.frames.length, 0);
  assert.equal(partial.rest.length, 5);
});

test('local bridge starts on loopback and authenticates its WebSocket upgrade', async t => {
  const server = await startBridge({ token: 'test-secret-token-1234567890', port: 0, oscPort: 0 });
  t.after(async () => stopBridge());
  const port = server.address().port;
  const health = await fetch('http://127.0.0.1:' + port + '/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).service, 'LUMEN local DMX bridge');
  const socket = net.createConnection({ host: '127.0.0.1', port });
  const result = await new Promise((resolve, reject) => {
    socket.once('error', reject);
    socket.once('connect', () => socket.write([
      'GET /ws?token=test-secret-token-1234567890 HTTP/1.1',
      'Host: 127.0.0.1',
      'Origin: http://localhost:5173',
      'Upgrade: websocket',
      'Connection: Upgrade',
      'Sec-WebSocket-Version: 13',
      'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
      '',
      '',
    ].join('\\r\\n')));
    socket.once('data', data => { const text = data.toString('latin1'); socket.end(); resolve(text); });
  });
  assert.match(result, /101 Switching Protocols/);
});
