import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMidiMessage, createMidiBinding, matchMidiBinding } from '../src/core/midi.js';

test('MIDI parser handles note, note-off, control and program changes', () => {
  assert.deepEqual(parseMidiMessage([0x90, 60, 100]), { type: 'noteOn', channel: 1, number: 60, value: 100, velocity: 100 });
  assert.equal(parseMidiMessage([0x90, 60, 0]).type, 'noteOff');
  assert.equal(parseMidiMessage([0x82, 61, 0]).channel, 3);
  assert.equal(parseMidiMessage([0xb1, 7, 99]).type, 'controlChange');
  assert.equal(parseMidiMessage([0xc0, 4]).type, 'programChange');
  assert.equal(parseMidiMessage([0xe0, 1, 2]), null);
});
test('MIDI command bindings match exact type, channel, number and optional device', () => {
  const message = parseMidiMessage([0xb0, 10, 127]);
  const binding = createMidiBinding(message, 'Full', 'device-1');
  assert.equal(matchMidiBinding([binding], message, 'device-1').command, 'Full');
  assert.equal(matchMidiBinding([binding], message, 'device-2'), null);
  assert.equal(matchMidiBinding([binding], { ...message, channel: 2 }, 'device-1'), null);
});
