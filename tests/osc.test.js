import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOscPacket, createOscBinding, matchOscBinding } from '../src/core/osc.js';

const pad = value => { const bytes = new TextEncoder().encode(value + '\0'); const out = new Uint8Array((bytes.length + 3) & ~3); out.set(bytes); return out; };
const oscMessage = (address, value) => {
  const a = pad(address), t = pad(',f'), data = new Uint8Array(4); new DataView(data.buffer).setFloat32(0, value, false);
  return new Uint8Array([...a, ...t, ...data]);
};
test('OSC parser reads float messages and validates addresses', () => {
  const parsed = parseOscPacket(oscMessage('/lumen/full', 1));
  assert.equal(parsed[0].address, '/lumen/full');
  assert.equal(parsed[0].args[0], 1);
  assert.throws(() => parseOscPacket(new Uint8Array([1, 2, 3, 4])), /null-terminated/);
});
test('OSC parser expands bundles and mappings match exact addresses', () => {
  const message = oscMessage('/lumen/go', 1);
  const bundle = new Uint8Array(16 + 4 + message.length);
  bundle.set(new TextEncoder().encode('#bundle\0'), 0);
  new DataView(bundle.buffer).setUint32(16, message.length, false);
  bundle.set(message, 20);
  const parsed = parseOscPacket(bundle);
  assert.equal(parsed.length, 1);
  const binding = createOscBinding('/lumen/go', 'Go');
  assert.equal(matchOscBinding([binding], parsed[0]).command, 'Go');
  assert.equal(matchOscBinding([binding], { address: '/lumen/back' }), null);
});
