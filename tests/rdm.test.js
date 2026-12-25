import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArtTodRequest, parseArtTodData } from '../src/core/rdm.js';

test('ArtTodRequest encodes the selected Art-Net Port-Address', () => {
  const packet = buildArtTodRequest(258);
  assert.equal(packet.length, 56);
  assert.equal(new TextDecoder().decode(packet.subarray(0, 8)), 'Art-Net\0');
  assert.equal(packet[8], 0);
  assert.equal(packet[9], 0x80);
  assert.equal(packet[11], 14);
  assert.equal(packet[21], 1);
  assert.equal(packet[22], 0);
  assert.equal(packet[23], 1);
  assert.equal(packet[24], 1);
  assert.throws(() => buildArtTodRequest(0), /LUMEN universe/);
  assert.throws(() => buildArtTodRequest(-1), /LUMEN universe/);
  assert.equal(buildArtTodRequest(32768)[21], 0x7f);
  assert.equal(buildArtTodRequest(32768)[24], 0xff);
  assert.throws(() => buildArtTodRequest(32769), /LUMEN universe/);
});
test('ArtTodData parser extracts RDM UIDs, universe and gateway port metadata', () => {
  const packet = new Uint8Array(34);
  packet.set(new TextEncoder().encode('Art-Net\0'), 0);
  packet[8] = 0; packet[9] = 0x81; packet[11] = 14; packet[12] = 1; packet[13] = 1;
  packet[20] = 1; packet[21] = 2; packet[22] = 0; packet[23] = 3;
  packet[25] = 1; packet[26] = 0; packet[27] = 1;
  packet.set([0x12, 0x34, 0x00, 0x00, 0x00, 0x01], 28);
  const result = parseArtTodData(packet, '192.168.1.20');
  assert.equal(result.universe, 516);
  assert.equal(result.portAddress, 515);
  assert.equal(result.total, 1);
  assert.equal(result.uids[0], '123400000001');
  assert.equal(result.source, '192.168.1.20');
  assert.equal(parseArtTodData(new Uint8Array(20)), null);
});
