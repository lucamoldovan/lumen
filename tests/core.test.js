import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../src/core/commands.js';
import { createProgrammer, setProgrammerValue, clearProgrammer, programmerFixtureValues } from '../src/core/programmer.js';
import { buildDmxUniverses, applyGrandMaster } from '../src/core/dmxEngine.js';
import { createShowSnapshot, validateShowSnapshot } from '../src/core/showStorage.js';
import { createCue, createPlaybackState, recallCue, releaseCue, resolvePlayback } from '../src/core/playback.js';

test('command parser supports fixture ranges, patching and movement', () => {
  assert.deepEqual(parseCommand('Fixture 1 Thru 4').from, 1);
  assert.equal(parseCommand('Fixture 1 Thru 4').to, 4);
  assert.equal(parseCommand('Patch 2 Generic Dimmer At 20 U2').type, 'patch');
  assert.equal(parseCommand('Move 3 To 25 40').type, 'moveFixture');
  assert.equal(parseCommand('Color Deep Blue').name, 'deep blue');
  assert.equal(parseCommand('nonsense').type, 'unknown');
});

test('programmer tracks fixture attributes independently and clears safely', () => {
  let programmer = createProgrammer();
  programmer = setProgrammerValue(programmer, [1, 2], 'dim', 75);
  programmer = setProgrammerValue(programmer, [1], 'color', '#ff0000');
  assert.deepEqual(programmerFixtureValues(programmer, 1), { dim: 75, color: '#ff0000' });
  assert.deepEqual(programmerFixtureValues(programmer, 2), { dim: 75 });
  programmer = clearProgrammer(programmer, [1]);
  assert.deepEqual(programmerFixtureValues(programmer, 1), {});
  assert.deepEqual(programmerFixtureValues(programmer, 2), { dim: 75 });
});

test('DMX engine maps a generic dimmer and applies grand master to every slot', () => {
  const result = buildDmxUniverses([{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 50 }]);
  assert.equal(result.universes.length, 1);
  assert.equal(result.universes[0].slots[0], 128);
  const mastered = applyGrandMaster(result.universes, 50);
  assert.equal(mastered[0].slots[0], 64);
});

test('show files reject invalid patch data and accept valid snapshots', () => {
  const valid = createShowSnapshot({ fixtures: [{ id: 1, uni: 1, addr: 1 }], scenes: [] });
  assert.equal(validateShowSnapshot(valid).valid, true);
  const invalid = createShowSnapshot({ fixtures: [{ id: 1, uni: 1, addr: 513 }], scenes: [] });
  assert.equal(validateShowSnapshot(invalid).valid, false);
});

test('playback recall and release are deterministic', () => {
  const cue = createCue('Blue', { '1': { color: '#0000ff', dim: 80 } }, { id: 'blue' });
  let state = recallCue(createPlaybackState(), cue, 10);
  const output = resolvePlayback([{ id: 1, color: '#ffffff', dim: 20 }], state);
  assert.equal(output[0].color, '#0000ff');
  assert.equal(output[0].dim, 80);
  state = releaseCue(state, 'blue');
  assert.equal(Object.keys(state.playbacks).length, 0);
});
