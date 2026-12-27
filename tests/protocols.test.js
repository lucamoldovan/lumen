import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArtDmxPacket, buildSacnDataPacket, buildArtPollPacket, parseArtPollReply, LocalDmxBridge, lumenUniverseToArtNetPortAddress, artNetPortAddressToLumenUniverse } from '../src/core/protocols.js';
import { inspectDmxPacket, parseClientFrames, startBridge, stopBridge, resolveDmxDestination, resolveDmxPort, listNetworkInterfaces, normalizeUsbSerialInventory, isUsbArmCurrent } from '../bridge/server.mjs';
import dgram from 'node:dgram';
import net from 'node:net';
import { buildArtTodRequest } from '../src/core/rdm.js';
import { validateOutputConfig } from '../src/core/outputSafety.js';

test('USB inventory identifies FT232R candidates by USB identity, not a hardcoded COM port', () => {
  const devices = normalizeUsbSerialInventory([
    { name: 'USB Serial Port (COM7)', port: 'COM7', pnpId: 'FTDIBUS\\VID_0403+PID_6001+AL00DG31A\\0000', manufacturer: 'FTDI' },
    { name: 'USB Serial Device (COM9)', port: 'COM9', pnpId: 'USB\\VID_1234&PID_5678\\SERIAL99' },
  ]);
  assert.equal(devices.length, 2);
  assert.equal(devices[0].id, '0403:6001:AL00DG31');
  assert.equal(devices[0].serial, 'AL00DG31');
  assert.equal(devices[0].candidate, 'FTDI FT232R · Open TX candidate');
  assert.equal(devices[1].id, '1234:5678:SERIAL99');
  assert.equal(devices[1].candidate, 'USB serial adapter · protocol not identified');
  assert.notEqual(devices[0].port, 'COM3');
});

test('USB worker callbacks cannot revive a disarmed or disconnected output lease', () => {
  const socket = { destroyed: false };
  const worker = {};
  const clients = new Set([socket]);
  const state = { armRequestId: 7, usbWorker: worker };
  assert.equal(isUsbArmCurrent(state, socket, clients, worker, 7), true);
  state.armRequestId += 1;
  assert.equal(isUsbArmCurrent(state, socket, clients, worker, 7), false);
  state.armRequestId = 7;
  state.usbWorker = null;
  assert.equal(isUsbArmCurrent(state, socket, clients, worker, 7), false);
  state.usbWorker = worker;
  clients.delete(socket);
  assert.equal(isUsbArmCurrent(state, socket, clients, worker, 7), false);
  socket.destroyed = true;
  clients.add(socket);
  assert.equal(isUsbArmCurrent(state, socket, clients, worker, 7), false);
});

test('USB inventory retains a stable PnP identity when serial metadata is absent', () => {
  const [device] = normalizeUsbSerialInventory([{ name: 'USB Serial Port (COM4)', port: 'COM4', pnpId: 'USB\\VID_0403&PID_6001\\\\' }]);
  assert.equal(device.id, 'USB\\VID_0403&PID_6001\\\\');
  assert.equal(device.serial, '');
});

test('network interface inventory exposes selectable active IPv4 addresses', () => {
  const interfaces = listNetworkInterfaces();
  assert.ok(Array.isArray(interfaces));
  assert.ok(interfaces.every(item => item.name && item.address && item.netmask && item.broadcast));
  assert.ok(interfaces.every(item => !item.address.startsWith('127.') || item.name));
});

test('ArtDmx packet encodes Port-Address zero and even slot length', () => {
  const first = buildArtDmxPacket({ universe: 1, slots: Uint8Array.from([9, 8]) });
  assert.equal(first[14], 0);
  assert.equal(first[15], 0);
  assert.deepEqual(inspectDmxPacket(first), { protocol: 'ART-NET', universe: 1, portAddress: 0 });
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

test('ArtPoll packet and ArtPollReply parser discover node ports and Port-Addresses', () => {
  const poll = buildArtPollPacket();
  assert.equal(poll.length, 14);
  assert.equal(poll[8], 0x00);
  assert.equal(poll[9], 0x20);
  assert.equal(poll[11], 14);
  const reply = new Uint8Array(207);
  reply.set(buildArtPollPacket().slice(0, 8), 0);
  reply[8] = 0x00; reply[9] = 0x21;
  reply.set([192, 168, 10, 20], 10);
  reply[14] = 0x36; reply[15] = 0x19;
  reply[16] = 1; reply[17] = 2; reply[18] = 1; reply[19] = 2;
  reply.set(new TextEncoder().encode('LUMEN NODE'), 26);
  reply.set(new TextEncoder().encode('LUMEN ART-NET DMX NODE'), 44);
  reply[172] = 0; reply[173] = 2;
  reply.set([0xc0, 0xc0], 174);
  reply.set([0x80, 0x80], 182);
  reply.set([3, 4], 190);
  const node = parseArtPollReply(reply, '192.168.10.20');
  assert.equal(node.ip, '192.168.10.20');
  assert.equal(node.port, 6454);
  assert.equal(node.shortName, 'LUMEN NODE');
  assert.equal(node.numPorts, 2);
  assert.deepEqual(node.portAddresses, [0x0123, 0x0124, 0x0120, 0x0120]);
  assert.equal(node.goodOutput[0], 0x80);
  assert.equal(parseArtPollReply(new Uint8Array(20)), null);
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
  assert.deepEqual(inspectDmxPacket(art), { protocol: 'ART-NET', universe: 7, portAddress: 6 });
  const sacn = buildSacnDataPacket({ universe: 23, slots: new Uint8Array(512), cid: new Uint8Array(16) });
  assert.deepEqual(inspectDmxPacket(sacn), { protocol: 'SACN', universe: 23 });
  assert.throws(() => inspectDmxPacket(art.slice(0, 20)), /length/);
  assert.throws(() => buildArtDmxPacket({ universe: 0, slots: new Uint8Array(512) }), /LUMEN universe/);
  const badArt = Buffer.from(art); badArt.writeUInt16BE(12, 10); assert.throws(() => inspectDmxPacket(badArt), /header/);
  const badSacn = Buffer.from(sacn); badSacn.writeUInt32BE(9, 18); assert.throws(() => inspectDmxPacket(badSacn), /structure/);
  assert.throws(() => inspectDmxPacket(new Uint8Array([1, 2, 3])), /Unsupported/);
});

test('LUMEN and Art-Net universe conversion covers the full 15-bit Port-Address range', () => {
  assert.equal(lumenUniverseToArtNetPortAddress(1), 0);
  assert.equal(lumenUniverseToArtNetPortAddress(32768), 32767);
  assert.equal(artNetPortAddressToLumenUniverse(0), 1);
  assert.equal(artNetPortAddressToLumenUniverse(32767), 32768);
  assert.throws(() => lumenUniverseToArtNetPortAddress(0), /LUMEN universe/);
  assert.throws(() => artNetPortAddressToLumenUniverse(32768), /Port-Address/);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 32768, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }).valid, true);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 32769, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }).valid, false);
});
test('Art-Net broadcast requires a directed broadcast address, never limited broadcast', () => {
  const invalid = validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Broadcast', destination: '255.255.255.255' }] });
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.join(' '), /directed Art-Net broadcast/);
  const valid = validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Broadcast', destination: '192.168.10.255' }] });
  assert.equal(valid.valid, true);
});

test('LUMEN route numbering stays one-based while Art-Net Port-Address zero is represented by universe one', () => {
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }).valid, true);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 0, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }).valid, false);
  assert.equal(validateOutputConfig({ protocol: 'sACN', routes: [{ universe: 0, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }).valid, false);
});
test('Art-Net broadcast and sACN multicast routes resolve to protocol destinations', () => {
  assert.throws(() => resolveDmxDestination({ mode: 'Broadcast', destination: '255.255.255.255' }, 'ART-NET', 1), /directed subnet broadcast/);
  assert.equal(resolveDmxDestination({ mode: 'Broadcast', destination: '10.0.0.20' }, 'ART-NET', 1), '10.0.0.20');
  assert.equal(resolveDmxDestination({ mode: 'Broadcast', destination: '10.0.0.255' }, 'ART-NET', 1), '10.0.0.255');
  assert.equal(resolveDmxDestination({ mode: 'Multicast' }, 'SACN', 513), '239.255.2.1');
  assert.equal(resolveDmxDestination({ mode: 'Unicast', destination: '192.168.1.20' }, 'ART-NET', 1), '192.168.1.20');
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

test('WebSocket parser validates client framing and preserves fragmentation metadata', () => {
  const encode = (opcode, payload, fin = true) => {
    const body = Buffer.from(payload), mask = Buffer.from([1, 2, 3, 4]);
    const header = body.length < 126
      ? Buffer.from([((fin ? 0x80 : 0) | opcode), 0x80 | body.length])
      : Buffer.from([((fin ? 0x80 : 0) | opcode), 0xfe, (body.length >> 8) & 255, body.length & 255]);
    const masked = Buffer.from(body.map((byte, index) => byte ^ mask[index & 3]));
    return Buffer.concat([header, mask, masked]);
  };
  const first = parseClientFrames(encode(1, 'hel', false));
  assert.equal(first.frames[0].fin, false);
  assert.equal(first.frames[0].opcode, 1);
  assert.equal(first.frames[0].payload.toString(), 'hel');
  const second = parseClientFrames(encode(0, 'lo', true));
  assert.equal(second.frames[0].fin, true);
  assert.equal(second.frames[0].opcode, 0);
  assert.equal(second.frames[0].payload.toString(), 'lo');
  assert.throws(() => parseClientFrames(Buffer.from([0x81, 0x01, 0x41])), /must be masked/);
  assert.throws(() => parseClientFrames(encode(9, 'x'.repeat(126))), /control frame/);
  assert.throws(() => parseClientFrames(encode(3, 'x')), /opcode/);
  assert.throws(() => parseClientFrames(encode(8, Buffer.from([0x03, 0xed]))), /close status code/);
  assert.throws(() => parseClientFrames(encode(8, Buffer.from([0x03, 0xe8, 0xff]))), /UTF-8/);
});
test('local bridge starts on loopback and authenticates its WebSocket upgrade', async t => {
  let socket, silentSocket, osc, rdmUdp, dmxReceiver, sacnReceiver;
  dmxReceiver = dgram.createSocket('udp4');
  sacnReceiver = dgram.createSocket('udp4');
  await Promise.all([new Promise((resolve, reject) => { dmxReceiver.once('error', reject); dmxReceiver.bind(0, '0.0.0.0', resolve); }), new Promise((resolve, reject) => { sacnReceiver.once('error', reject); sacnReceiver.bind(0, '0.0.0.0', resolve); })]);
  const server = await startBridge({ token: 'test-secret-token-1234567890', port: 0, artnetPort: 0, sacnPort: 0, oscPort: 0, artnetDestinationPort: dmxReceiver.address().port, sacnDestinationPort: sacnReceiver.address().port, heartbeatIntervalMs: 50, heartbeatTimeoutMs: 180 });
  t.after(async () => { if (silentSocket && !silentSocket.destroyed) silentSocket.destroy(); if (socket && socket.readyState < WebSocket.CLOSING) socket.close(); try { if (osc) osc.close(); } catch {} try { if (rdmUdp) rdmUdp.close(); } catch {} try { if (dmxReceiver) dmxReceiver.close(); } catch {} try { if (sacnReceiver) sacnReceiver.close(); } catch {} await stopBridge(); });
  const testInterface = listNetworkInterfaces()[0];
  assert.ok(testInterface, 'CI runner must expose an active IPv4 interface');
  const port = server.address().port;
  const health = await fetch('http://127.0.0.1:' + port + '/health');
  assert.equal(health.status, 200);
  assert.equal((await health.json()).service, 'LUMEN local DMX bridge');
  const bridgeClient = new LocalDmxBridge('ws://127.0.0.1:' + port + '/ws');
  const connectOne = bridgeClient.connect('test-secret-token-1234567890');
  const connectTwo = bridgeClient.connect('test-secret-token-1234567890');
  assert.equal(connectOne, connectTwo);
  await connectOne;
  bridgeClient.close();
  socket = new WebSocket('ws://127.0.0.1:' + port + '/ws?token=test-secret-token-1234567890');
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  assert.equal(socket.readyState, WebSocket.OPEN);
  // A silent local controller must be evicted when it stops answering ping frames.
  silentSocket = net.connect(port, '127.0.0.1');
  await new Promise((resolve, reject) => { silentSocket.once('connect', resolve); silentSocket.once('error', reject); });
  const silentKey = Buffer.from('lumen-heartbeat!').toString('base64');
  let handshake = '';
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Silent WebSocket handshake timed out')), 1000);
    silentSocket.on('data', chunk => {
      handshake += chunk.toString('latin1');
      if (handshake.includes('\r\n\r\n')) { clearTimeout(timeout); resolve(); }
    });
    silentSocket.once('error', reject);
    silentSocket.write('GET /ws?token=test-secret-token-1234567890 HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ' + silentKey + '\r\nSec-WebSocket-Version: 13\r\nOrigin: http://localhost:5173\r\n\r\n');
  });
  assert.match(handshake, /101 Switching Protocols/);
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Silent controller was not evicted by heartbeat')), 1000);
    silentSocket.once('close', () => { clearTimeout(timeout); resolve(); });
    silentSocket.once('error', error => { if (error.code !== 'ECONNRESET') reject(error); });
  });
  const waitFor = type => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Bridge ' + type + ' response timed out')), 1500);
    const handler = event => { const message = JSON.parse(event.data); if (message.type === type) { clearTimeout(timeout); socket.removeEventListener('message', handler); resolve(message); } };
    socket.addEventListener('message', handler);
  });
  socket.send(JSON.stringify({ type: 'arm', protocol: 'ART-NET', confirmed: true, interfaceAddress: testInterface.address, routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: testInterface.address }] }));
  assert.equal((await waitFor('armed')).ok, true);
  const waitForDmx = (receiver = dmxReceiver, predicate = () => true) => new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { receiver.off('message', handler); reject(new Error('DMX UDP frame timed out')); }, 1500);
    const handler = packet => { if (!predicate(packet)) return; clearTimeout(timeout); receiver.off('message', handler); resolve(packet); };
    receiver.on('message', handler);
  });
  const firstFrame = waitForDmx(dmxReceiver, packet => packet.length >= 20 && packet[18] === 42 && packet[19] === 77);
  socket.send(Buffer.from(buildArtDmxPacket({ universe: 1, slots: Uint8Array.from([42, 77]) })));
  const receivedFrame = await firstFrame;
  assert.deepEqual(inspectDmxPacket(receivedFrame), { protocol: 'ART-NET', universe: 1, portAddress: 0 });
  assert.deepEqual([...receivedFrame.slice(18, 20)], [42, 77]);
  const blackoutFrame = waitForDmx(dmxReceiver, packet => packet.length >= 530 && [...packet.slice(18)].every(value => value === 0));
  const blackoutAck = waitFor('blackout');
  socket.send(JSON.stringify({ type: 'blackout' }));
  const blackoutPacket = await blackoutFrame;
  assert.ok([...blackoutPacket.slice(18)].every(value => value === 0));
  assert.equal((await blackoutAck).ok, true);
  socket.send(JSON.stringify({ type: 'resume' }));
  assert.equal((await waitFor('resumed')).ok, true);
  // Resume must not resurrect the last pre-blackout look; a fresh frame is required.
  await new Promise((resolve, reject) => {
    const onUnexpected = packet => { dmxReceiver.off('message', onUnexpected); reject(new Error('Stale DMX frame was retransmitted after Resume')); };
    dmxReceiver.on('message', onUnexpected);
    setTimeout(() => { dmxReceiver.off('message', onUnexpected); resolve(); }, 100);
  });
  // Once a fresh look is streaming, the watchdog must replace it with continuous zero output if updates stop.
  socket.send(Buffer.from(buildArtDmxPacket({ universe: 1, slots: Uint8Array.from([99, 88]) })));
  const watchdogEvent = waitFor('watchdog');
  const watchdogZero = waitForDmx(dmxReceiver, packet => packet.length === 530 && [...packet.slice(18)].every(value => value === 0));
  assert.match((await watchdogEvent).message, /continuous zero output/);
  await watchdogZero;
  socket.send(JSON.stringify({ type: 'disarm' }));
  assert.equal((await waitFor('armed')).disarmed, true);
  const sacnArm = waitFor('armed');
  socket.send(JSON.stringify({ type: 'arm', protocol: 'sACN', confirmed: true, interfaceAddress: testInterface.address, routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: testInterface.address }] }));
  assert.equal((await sacnArm).ok, true);
  const sacnFrame = waitForDmx(sacnReceiver, packet => packet.length >= 128 && packet[126] === 12 && packet[127] === 34);
  socket.send(Buffer.from(buildSacnDataPacket({ universe: 1, slots: Uint8Array.from([12, 34]), cid: new Uint8Array(16), sourceName: 'LUMEN TEST' })));
  const receivedSacn = await sacnFrame;
  assert.deepEqual(inspectDmxPacket(receivedSacn), { protocol: 'SACN', universe: 1 });
  assert.deepEqual([...receivedSacn.slice(126, 128)], [12, 34]);
  const sacnDisarm = waitFor('armed');
  socket.send(JSON.stringify({ type: 'disarm' }));
  assert.equal((await sacnDisarm).disarmed, true);
  const packet = Buffer.concat([
    Buffer.from('/lumen/go\0\0\0'),
    Buffer.from(',i\0\0'),
    Buffer.from([0, 0, 0, 1]),
  ]);
  osc = dgram.createSocket('udp4');
  const received = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('OSC bridge event timed out')), 1500);
    socket.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      if (message.type === 'osc') { clearTimeout(timeout); resolve(message); }
    });
  });
  await new Promise((resolve, reject) => osc.send(packet, server.oscPort, '127.0.0.1', error => error ? reject(error) : resolve()));
  const event = await received;
  assert.equal(event.address, '/lumen/go');
  assert.deepEqual(event.args, [1]);
  const tod = new Uint8Array(34);
  tod.set(new TextEncoder().encode('Art-Net\0'), 0);
  tod[8] = 0; tod[9] = 0x81; tod[11] = 14; tod[12] = 1; tod[13] = 1;
  tod[20] = 1; tod[21] = 0; tod[22] = 0; tod[23] = 0;
  tod[25] = 1; tod[26] = 0; tod[27] = 1;
  tod.set([0x12, 0x34, 0, 0, 0, 1], 28);
  rdmUdp = dgram.createSocket('udp4');
  const rdmEvent = waitFor('rdm-tod');
  await new Promise((resolve, reject) => rdmUdp.send(tod, server.artnetPort, '127.0.0.1', error => error ? reject(error) : resolve()));
  const rdm = await rdmEvent;
  assert.equal(rdm.uids[0], '123400000001');
  assert.equal(rdm.source, '127.0.0.1');
  assert.equal(rdm.universe, 1);
  assert.equal(rdm.portAddress, 0);
  const nodeEvent = waitFor('artnet-node');
  const nodeReply = new Uint8Array(207); nodeReply.set(buildArtPollPacket().slice(0, 8), 0); nodeReply[8] = 0; nodeReply[9] = 0x21; nodeReply.set([192, 168, 10, 20], 10); nodeReply[14] = 0x36; nodeReply[15] = 0x19; nodeReply.set(new TextEncoder().encode('TEST NODE'), 26); nodeReply[173] = 1; nodeReply[174] = 0xc0; nodeReply[190] = 1;
  await new Promise((resolve, reject) => rdmUdp.send(nodeReply, server.artnetPort, '127.0.0.1', error => error ? reject(error) : resolve()));
  const node = await nodeEvent; assert.equal(node.ip, '192.168.10.20'); assert.equal(node.shortName, 'TEST NODE'); assert.equal(node.numPorts, 1);
  assert.equal(buildArtTodRequest(1).length, 56);
  assert.throws(() => buildArtTodRequest(0), /LUMEN universe/);
  assert.throws(() => buildArtTodRequest(-1), /LUMEN universe/);
});

test('network output always uses the registered Art-Net and sACN UDP destination ports', () => {
  assert.equal(resolveDmxPort({ port: 1 }, 'ART-NET'), 6454);
  assert.equal(resolveDmxPort({ port: 8 }, 'sACN'), 5568);
  assert.equal(resolveDmxPort({}, 'ART-NET', { artnet: 16454 }), 16454);
  assert.equal(resolveDmxPort({}, 'sACN', { sacn: 15568 }), 15568);
});
