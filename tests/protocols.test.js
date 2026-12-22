import test from 'node:test';
import assert from 'node:assert/strict';
import { buildArtDmxPacket, buildSacnDataPacket } from '../src/core/protocols.js';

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
