import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../src/core/commands.js';
import { seed } from '../src/data/showDefaults.js';
import { createProgrammer, setProgrammerValue, clearProgrammer, clearProgrammerAttribute, programmerFixtureValues } from '../src/core/programmer.js';
import { LumenEngine } from '../src/core/engine.js';
import { buildDmxUniverses, applyGrandMaster, encodeFixture } from '../src/core/dmxEngine.js';
import { createShowSnapshot, validateShowSnapshot } from '../src/core/showStorage.js';
import { createCue, createPlaybackState, recallCue, releaseCue, beginReleaseCue, resolvePlayback, advancePlayback, setPlaybackMaster, trackCueSnapshots, mergeCueValues } from '../src/core/playback.js';
import { validateProfile, normalizeProfile, LOCAL_SHOW_PROFILES } from '../src/core/fixtureProfiles.js';
import { createPhaser, evaluatePhaser, validatePhaser } from '../src/core/phaser.js';
import { validateOutputConfig } from '../src/core/outputSafety.js';
import { createOutputSafetyState, armOutput, disarmOutput, gateOutputFrames, hasActiveOutputLease } from '../src/core/outputSafety.js';

test('show snapshots preserve cue track count and derive tracks from cue assignments', () => {
  const explicit = createShowSnapshot({ fixtures: [], scenes: [], cues: [{ track: 3, fixtureValues: {} }], cueTracks: 5 });
  assert.equal(explicit.cueTracks, 5);
  const derived = createShowSnapshot({ fixtures: [], scenes: [], cues: [{ track: 2, fixtureValues: {} }] });
  assert.equal(derived.cueTracks, 3);
  assert.equal(validateShowSnapshot(explicit).valid, true);
  assert.equal(validateShowSnapshot({ ...explicit, cueTracks: 0 }).valid, false);
});
test('show validation rejects unsupported cue flash and priority modes', () => {
  const base = createShowSnapshot({ fixtures: [], scenes: [], cues: [{ fixtureValues: {}, flashMode: 'HTP', priority: 'LTP' }] });
  assert.equal(validateShowSnapshot(base).valid, true);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], flashMode: 'AUTO' }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], priority: 'LOW' }] }).valid, false);
});
test('show validation accepts sequence cues that recall a scene instead of storing fixture values', () => {
  const snapshot = createShowSnapshot({ fixtures: [], scenes: [{ id: 1, name: 'OPEN' }], cues: [{ n: '01', name: 'OPENING LOOK', sceneId: 1 }] });
  assert.equal(validateShowSnapshot(snapshot).valid, true);
});
test('show validation rejects cues with invalid track and timing data', () => {
  const base = createShowSnapshot({ fixtures: [], scenes: [], cues: [{ n: '01', track: 0, timelineStart: 0, duration: 2, fadeIn: 1, fadeOut: 1, delay: 0, fixtureValues: {} }], cueTracks: 1 });
  assert.equal(validateShowSnapshot(base).valid, true);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], track: 2 }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], duration: 0 }] }).valid, false);
});
test('command parser supports fixture ranges, patching and movement', () => {
  assert.equal(parseCommand('Fixture 1 Thru 4').from, 1);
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
test('programmer can clear one fixture attribute without clearing the rest of its programmer values', () => {
  let programmer = createProgrammer();
  programmer = setProgrammerValue(programmer, [1, 2], 'dim', 75);
  programmer = setProgrammerValue(programmer, [1], 'color', '#ff0000');
  programmer = clearProgrammerAttribute(programmer, 1, 'color');
  assert.deepEqual(programmer.values['1'], { dim: 75 });
  assert.deepEqual(programmer.values['2'], { dim: 75 });
  assert.deepEqual(programmer.order, ['1', '2']);
  assert.throws(() => clearProgrammerAttribute(programmer, 1, '__proto__'), /Unsupported programmer attribute/);
});

test('programmer accepts safe custom personality attributes and rejects prototype keys', () => {
  let programmer = createProgrammer();
  programmer = setProgrammerValue(programmer, [1], 'colorTemperature', 4200);
  assert.deepEqual(programmerFixtureValues(programmer, 1), { colorTemperature: 4200 });
  assert.throws(() => setProgrammerValue(programmer, [1], '__proto__', {}), /Unsupported programmer attribute/);
  assert.throws(() => setProgrammerValue(programmer, [1], 'bad attribute', 1), /Unsupported programmer attribute/);
});

test('fixture profiles reject overlapping channels and normalize 16-bit mappings', () => {
  const profile = { id: 'custom-head', name: 'Custom Head', channels: 3, attributes: { pan: { offset: 0, fineOffset: 1, resolution: 16 }, dim: { offset: 2 } } };
  assert.deepEqual(validateProfile(profile), []);
  assert.equal(normalizeProfile(profile).attributes.pan.resolution, 16);
  assert.equal(normalizeProfile({ ...profile, verified: true }).verified, false);
  assert.ok(validateProfile({ ...profile, attributes: { pan: { offset: 0 }, tilt: { offset: 0 } } }).length);
});
test('fixture profiles require valid coarse offsets and reject invalid fine offsets', () => {
  const valid = { id: 'offset-check', name: 'Offset Check', channels: 2, attributes: { pan: { offset: 0, fineOffset: 1, resolution: 16 } } };
  assert.deepEqual(validateProfile(valid), []);
  assert.ok(validateProfile({ ...valid, attributes: { pan: { fineOffset: 1, resolution: 16 } } }).some(error => error.includes('offset must be an integer')));
  assert.ok(validateProfile({ ...valid, attributes: { pan: { offset: 0, fineOffset: 2, resolution: 16 } } }).some(error => error.includes('fineOffset')));
  assert.ok(validateProfile({ ...valid, attributes: { pan: { offset: 0, fineOffset: 1, resolution: 8 } } }).some(error => error.includes('fineOffset is only valid')));
  assert.ok(validateProfile({ ...valid, attributes: { pan: { offset: 0, fineOffset: 0, resolution: 16 } } }).some(error => error.includes('assigned more than once')));
});
test('physical DMX composition requires explicit fixture personality confirmation when requested', () => {
  const fixture = { id: 1, name: 'Test Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 50 };
  const blocked = buildDmxUniverses([fixture], [], { requireOperatorConfirmation: true });
  assert.equal(blocked.universes.length, 0);
  assert.match(blocked.warnings[0], /not been operator-confirmed/);
  const allowed = buildDmxUniverses([{ ...fixture, personalityConfirmed: true }], [], { requireOperatorConfirmation: true });
  assert.equal(allowed.universes[0].slots[0], 128);
});
test('DMX composer skips malformed fixture entries and does not coerce invalid universe values to U1', () => {
  const valid = { id: 1, name: 'Valid', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 50 };
  for (const invalid of [null, undefined, 'fixture', 42, [], { ...valid, uni: '' }, { ...valid, uni: 'nope' }, { ...valid, uni: 1.5 }, { ...valid, uni: Number.MAX_SAFE_INTEGER + 1 }]) {
    const result = buildDmxUniverses([invalid, valid]);
    assert.equal(result.universes.length, 1);
    assert.equal(result.universes[0].patched, 1);
    assert.ok(result.warnings.length >= 1);
  }
});

test('Grand Master treats a non-finite value as full intensity rather than silently blacking out', () => {
  const universe = { universe: 1, slots: Uint8Array.from([200]), dimmerSlots: [0] };
  assert.equal(applyGrandMaster([universe], Number.NaN)[0].slots[0], 200);
  assert.equal(applyGrandMaster([universe], Infinity)[0].slots[0], 200);
  assert.equal(applyGrandMaster([universe], -10)[0].slots[0], 0);
});

test('DMX encoder supports 16-bit values and rejects overlapping fixtures', () => {
  const profile = { id: 'custom-head', name: 'Custom Head', channels: 3, attributes: { pan: { offset: 0, fineOffset: 1, resolution: 16 }, dim: { offset: 2 } } };
  assert.deepEqual(encodeFixture({ pan: 32768, dim: 50 }, profile).bytes, [128, 0, 128]);
  const result = buildDmxUniverses([{ id: 1, name: 'A', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 100 }, { id: 2, name: 'B', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 20 }]);
  assert.equal(result.universes[0].patched, 1);
  assert.ok(result.warnings.some(warning => warning.includes('conflict')));
});
test('DMX encoder refuses multi-break fixtures instead of silently dropping breaks', () => {
  const profile = { id: 'custom-break-test', name: 'Break Test', channels: 1, attributes: { dim: { offset: 0 } } };
  const result = encodeFixture({ id: 9, name: 'Multi Break', dim: 100, multiBreak: true }, profile);
  assert.match(result.warning, /multiple DMX breaks/);
});
test('Grand Master scales 16-bit dimmers without altering other attributes', () => {
  const profile = { id: 'custom-dimmer-16', name: '16-bit Dimmer', channels: 3, attributes: { dim: { offset: 0, fineOffset: 1, resolution: 16 }, pan: { offset: 2 } } };
  const built = buildDmxUniverses([{ id: 1, name: 'Fixture', uni: 1, addr: 1, profileId: profile.id, dim: 50, pan: 77 }], [profile]);
  const scaled = applyGrandMaster(built.universes, 50)[0].slots;
  assert.equal((scaled[0] << 8) | scaled[1], 16384);
  assert.equal(scaled[2], 77);
});
test('DMX engine resolves imported custom profiles by fixture profile id', () => {
  const profile = { id: 'custom-red', name: 'Custom Red', channels: 1, attributes: { red: { offset: 0 } } };
  const result = buildDmxUniverses([{ id: 1, name: 'Custom', uni: 1, addr: 10, profileId: 'custom-red', red: 200 }], [profile]);
  assert.equal(result.universes[0].slots[9], 200);
});
test('show files reject invalid patch data and validate custom personalities and cue timing', () => {
  const valid = createShowSnapshot({ fixtures: [{ id: 1, uni: 1, addr: 1 }], scenes: [], customProfiles: [{ id: 'my-profile', name: 'My profile', channels: 1, attributes: { dim: { offset: 0 } } }] });
  assert.equal(validateShowSnapshot(valid).valid, true);
  assert.equal(validateShowSnapshot({ ...valid, fixtures: [{ id: 1, uni: 1, addr: 513 }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, cues: [{ name: 'Bad cue', fixtureValues: {}, fadeIn: -1 }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, phasers: { bad: true } }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, fixtures: [{ ...valid.fixtures[0], profileId: 'missing-profile' }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, fixtures: [{ ...valid.fixtures[0], multiBreak: true }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, fixtures: [{ ...valid.fixtures[0], multiBreak: true, mvrAddresses: [{ break: 0, universe: 1, address: 1 }, { break: 1, universe: 2, address: 1 }] }] }).valid, true);
  assert.equal(validateShowSnapshot({ ...valid, midiBindings: [{ id: 'midi-1', type: 'noteOn', channel: 1, number: 60, command: 'Go' }] }).valid, true);
  assert.equal(validateShowSnapshot({ ...valid, midiBindings: [{ id: 'midi-2', type: 'unsupported', channel: 17, number: 200, command: '' }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...valid, oscBindings: [{ id: 'osc-1', address: '/lumen/go', command: 'Go' }] }).valid, true);
  assert.equal(validateShowSnapshot({ ...valid, oscBindings: [{ id: 'osc-2', address: 'lumen/go', command: '' }] }).valid, false);
  const overlapping = createShowSnapshot({ fixtures: [{ id: 1, uni: 1, addr: 1, profileId: 'generic-rgb-3ch' }, { id: 2, uni: 1, addr: 3, profileId: 'generic-dimmer-1ch' }], scenes: [] });
  assert.equal(validateShowSnapshot(overlapping).valid, false);
});
test('cue merge honours HTP, LTP and momentary flash modes with playback master', () => {
  const base = [{ id: 1, dim: 65 }, { id: 2, dim: 10 }];
  const values = { '1': { dim: 40, color: '#ff0000' }, '2': { dim: 80 } };
  assert.equal(mergeCueValues(base, values, { priority: 'HTP' })['1'].dim, 65);
  assert.equal(mergeCueValues(base, values, { priority: 'LTP' })['1'].dim, 40);
  assert.equal(mergeCueValues(base, values, { momentary: true, flashMode: 'FLASH', master: 50 })['1'].dim, 50);
  assert.equal(mergeCueValues(base, values, { momentary: true, flashMode: 'HTP', master: 50 })['2'].dim, 40);
  assert.equal(mergeCueValues(base, values, { priority: 'LTP' })['1'].color, '#ff0000');
});
test('playback applies fade-in interpolation and a timed release', () => {
  const cue = createCue('Blue', { '1': { color: '#0000ff', dim: 80 } }, { id: 'blue', fadeIn: 2, fadeOut: 2 });
  let state = recallCue(createPlaybackState(), cue, 0);
  let frame = advancePlayback([{ id: 1, color: '#ffffff', dim: 0 }], state, 1000);
  assert.equal(frame.fixtures[0].dim, 40);
  state = frame.playback;
  state = beginReleaseCue(state, 'blue', 1000);
  frame = advancePlayback([{ id: 1, color: '#ffffff', dim: 0 }], state, 2000);
  assert.ok(frame.fixtures[0].dim < 40);
  assert.equal(Object.keys(frame.playback.playbacks).length, 1);
  frame = advancePlayback([{ id: 1, color: '#ffffff', dim: 0 }], frame.playback, 3000);
  assert.equal(Object.keys(frame.playback.playbacks).length, 0);
  state = releaseCue(state, 'blue');
  assert.equal(Object.keys(state.playbacks).length, 0);
});
test('simultaneous playbacks respect HTP dimmer merge and LTP takeover', () => {
  const base = [{ id: 1, dim: 20, color: '#000000' }];
  const htp = createCue('HTP high', { '1': { dim: 80, color: '#ff0000' } }, { id: 'htp-high', priority: 'HTP' });
  const ltp = createCue('LTP low', { '1': { dim: 35, color: '#0000ff' } }, { id: 'ltp-low', priority: 'LTP' });
  let state = recallCue(createPlaybackState(), htp, 0);
  state = recallCue(state, ltp, 1);
  let frame = advancePlayback(base, state, 10);
  assert.equal(frame.fixtures[0].dim, 35);
  assert.equal(frame.fixtures[0].color, '#0000ff');
  state = recallCue(createPlaybackState(), ltp, 0);
  state = recallCue(state, htp, 1);
  frame = advancePlayback(base, state, 10);
  assert.equal(frame.fixtures[0].dim, 80);
  assert.equal(frame.fixtures[0].color, '#ff0000');
});
test('recalling a cue snapshots its data rather than retaining caller-owned objects', () => {
  const cue = createCue('Snapshot', { '1': { dim: 40 } }, { id: 'snapshot' });
  const state = recallCue(createPlaybackState(), cue, 0);
  cue.fixtureValues['1'].dim = 99;
  assert.equal(state.playbacks.snapshot.cue.fixtureValues['1'].dim, 40);
});
test('phaser generates repeatable waveform values and fixture phase spread', () => {
  const phaser = createPhaser({ low: 0, high: 100, rate: 1, waveform: 'square', steps: 1 });
  assert.equal(evaluatePhaser(phaser, 0.1), 100);
  assert.equal(evaluatePhaser(phaser, 0.7), 0);
  assert.deepEqual(validatePhaser(phaser), []);
  assert.ok(validatePhaser({ ...phaser, attribute: 'unsupported' }).length);
  const sharedPhase = createPhaser({ attribute: 'dim', low: 0, high: 100, rate: 1, waveform: 'ramp', steps: 1, phase: 0.25, spread: 0 });
  assert.equal(evaluatePhaser(sharedPhase, 0, 0, 4), evaluatePhaser(sharedPhase, 0, 3, 4));
  assert.ok(validatePhaser({ ...phaser, spread: 2 }).length);
  assert.notEqual(evaluatePhaser(phaser, 0.1, 0, 4), evaluatePhaser(phaser, 0.1, 2, 4));
});

test('output safety requires valid routing, operator confirmation and connected transport', () => {
  const config = { protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: '192.168.1.50', port: 6454 }] };
  const initial = createOutputSafetyState();
  assert.equal(armOutput(initial, config).ok, false);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: false, mode: 'Unicast', destination: '192.168.1.50' }] }).valid, false);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Auto', destination: '192.168.1.50' }] }).valid, false);
  assert.equal(validateOutputConfig({ protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Multicast' }] }).valid, false);
  assert.equal(validateOutputConfig({ protocol: 'sACN', routes: [{ universe: 1, enabled: true, mode: 'Broadcast' }] }).valid, false);
  assert.equal(validateOutputConfig({ protocol: 'sACN', routes: [{ universe: 1, enabled: true, mode: 'Multicast' }] }).valid, true);
  assert.equal(armOutput(initial, config, { operatorConfirmed: true, transportConnected: false }).ok, false);
  const armed = armOutput(initial, config, { operatorConfirmed: true, transportConnected: true });
  assert.equal(armed.ok, true);
  assert.equal(gateOutputFrames([{ universe: 1, slots: Uint8Array.from([1, 2]), dimmerSlots: [0] }], armed.state).length, 1);
  assert.equal(gateOutputFrames([{ universe: 1, slots: Uint8Array.from([1, 2]), dimmerSlots: [0] }], disarmOutput(armed.state)).length, 0);
  assert.equal(armOutput(initial, { ...config, routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: '999.1.1.1' }] }, { operatorConfirmed: true, transportConnected: true }).ok, false);
});

test('output ownership includes pending USB startup to prevent competing controllers', () => {
  assert.equal(hasActiveOutputLease({ armed: false, arming: true }), true);
  assert.equal(hasActiveOutputLease({ armed: false, usbWorker: {} }), true);
  assert.equal(hasActiveOutputLease({ armed: false, arming: false, usbWorker: null }), false);
});

test('failed output re-arm always leaves output safely disarmed and blacked out', () => {
  const armed = armOutput(createOutputSafetyState(), { protocol: 'ART-NET', routes: [{ universe: 1, enabled: true, mode: 'Unicast', destination: '127.0.0.1' }] }, { operatorConfirmed: true, transportConnected: true });
  assert.equal(armed.ok, true);
  const failed = armOutput({ ...armed.state, blackout: false }, { protocol: 'ART-NET', routes: [] }, { operatorConfirmed: false, transportConnected: true });
  assert.equal(failed.ok, false);
  assert.equal(failed.state.armed, false);
  assert.equal(failed.state.blackout, true);
  assert.equal(failed.state.simulation, true);
});
test('playback masters scale intensity while tracking carries prior cue attributes', () => {
  const cue = createCue('Full', { '1': { dim: 100, color: '#ff0000' } }, { id: 'master-cue' });
  let state = recallCue(createPlaybackState(), cue, 0);
  state = setPlaybackMaster(state, 'master-cue', 25);
  const frame = advancePlayback([{ id: 1, dim: 0, color: '#000000' }], state, 0);
  assert.equal(frame.fixtures[0].dim, 25);
  assert.equal(frame.fixtures[0].color, '#ff0000');
  const tracked = trackCueSnapshots([
    { n: '1', fixtureValues: { '1': { dim: 50, color: '#ff0000' } } },
    { n: '2', fixtureValues: { '1': { dim: 100 } } },
    { n: '3', fixtureValues: { '2': { color: '#0000ff' } } },
  ]);
  assert.deepEqual(tracked[1].trackedValues['1'], { dim: 100, color: '#ff0000' });
  assert.deepEqual(tracked[2].trackedValues['2'], { color: '#0000ff' });
  const untracked = trackCueSnapshots([{ fixtureValues: { '1': { color: '#ff0000' } } }, { track: false, fixtureValues: { '1': { dim: 50 } } }]);
  assert.deepEqual(untracked[1].trackedValues['1'], { dim: 50 });
});

test('starter patch retains the specified fixture order, addresses and universe', () => {
  assert.equal(seed.length, 28);
  assert.deepEqual(seed.slice(0, 5).map(fixture => fixture.addr), [1, 9, 17, 25, 33]);
  assert.deepEqual(seed.slice(5, 9).map(fixture => fixture.addr), [41, 57, 78, 94]);
  assert.deepEqual(seed.slice(9, 19).map(fixture => fixture.addr), [110, 136, 162, 188, 214, 240, 266, 292, 318, 344]);
  assert.deepEqual(seed.slice(19, 28).map(fixture => fixture.addr), [370, 378, 500, 503, 507, 509, 510, 511, 512]);
  assert.ok(seed.every(fixture => fixture.uni === 1));
  assert.equal(seed.filter(fixture => fixture.group === 'Front Lights').length, 9);
});
test('repeated pixel segments validate their footprint and encode independent RGB values', () => {
  const profile = {
    id: 'pixel-bar-26ch', name: 'Pixel Bar', channels: 26,
    attributes: { dim: { offset: 24 } },
    segments: [{ id: 'pixels', count: 8, startOffset: 0, stride: 3, attributes: { red: 0, green: 1, blue: 2 } }]
  };
  assert.deepEqual(validateProfile(profile), []);
  const encoded = encodeFixture({ id: 1, pixel1Red: 255, pixel2Green: 128, pixel8Blue: 64, dim: 50 }, profile);
  assert.equal(encoded.bytes[0], 255);
  assert.equal(encoded.bytes[4], 128);
  assert.equal(encoded.bytes[23], 64);
  assert.equal(encoded.bytes[24], 128);
  assert.equal(encoded.bytes[1], 0);
});
test('repeated segment profiles reject overlaps, out-of-range slots and malformed stride', () => {
  const base = { id: 'pixel-invalid', name: 'Invalid Pixel', channels: 8, attributes: { dim: { offset: 0 } }, segments: [{ id: 'pixels', count: 3, startOffset: 0, stride: 3, attributes: { red: 0, green: 1, blue: 2 } }] };
  assert.ok(validateProfile(base).some(message => message.includes('assigned more than once')));
  assert.ok(validateProfile({ ...base, attributes: {}, segments: [{ ...base.segments[0], startOffset: 2 }] }).some(message => message.includes('exceeds profile footprint')));
  assert.ok(validateProfile({ ...base, attributes: {}, segments: [{ ...base.segments[0], stride: 0 }] }).some(message => message.includes('stride must be')));
});
test('local eight-pixel wall wash profiles expose repeated RGB segments without guessing channel 26', () => {
  const profile = LOCAL_SHOW_PROFILES.find(item => item.id === 'local-wall-wash-26ch');
  assert.equal(profile.segments[0].count, 8);
  assert.deepEqual(profile.segments[0].attributes, { red: 0, green: 1, blue: 2 });
  assert.equal(profile.attributes.dim.offset, 24);
  assert.equal(profile.attributes.red, undefined);
});
test('DMX composition does not count unsupported multi-break fixtures as patched', () => {
  const profile = { id: 'multi-break-test', name: 'Multi Break Test', channels: 1, attributes: { dim: { offset: 0 } } };
  const result = buildDmxUniverses([
    { id: 1, name: 'Unsupported multi-break', uni: 1, addr: 1, profileId: profile.id, multiBreak: true, dim: 100 },
  ], [profile]);
  assert.equal(result.universes.length, 0);
  assert.ok(result.warnings.some(warning => warning.includes('multiple DMX breaks')));
});

test('show snapshots preserve custom fixture groups and derive groups from fixture assignments', () => {
  const snapshot = createShowSnapshot({ fixtures: [{ id: 1, uni: 1, addr: 1, group: 'Front Wash' }, { id: 2, uni: 1, addr: 2, group: 'Audience' }], scenes: [], fixtureGroups: ['Stage Left', 'Audience'] });
  assert.deepEqual(snapshot.fixtureGroups.sort(), ['Audience', 'Front Wash', 'Stage Left']);
  assert.equal(validateShowSnapshot(snapshot).valid, true);
});

test('show validation accepts scene icons and custom tile colors but rejects invalid metadata', () => {
  const base = createShowSnapshot({ fixtures: [], scenes: [{ id: 1, name: 'Flash', icon: 'zap', tileColor: '#ff2244' }], fixtureGroups: ['Stage'] });
  assert.equal(validateShowSnapshot(base).valid, true);
  assert.equal(validateShowSnapshot({ ...base, scenes: [{ ...base.scenes[0], icon: 'emoji' }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, scenes: [{ ...base.scenes[0], tileColor: 'red' }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, fixtureGroups: [''] }).valid, false);
});

test('LUMEN engine composition uses its authoritative programmer, master and current profiles', () => {
  const profile = { id: 'engine-rgb', name: 'Engine RGB', channels: 3, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 } } };
  const engine = new LumenEngine({
    now: () => 0,
    fixtures: [{ id: 1, name: 'RGB', uni: 1, addr: 1, profileId: profile.id, personalityConfirmed: true, red: 0, green: 0, blue: 0 }],
    profiles: [profile]
  });
  engine.setProgrammerValue([1], 'red', 200);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 200);
  engine.setMaster(50);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 200);
  const invalid = { ...profile, attributes: { red: { offset: 3 }, green: { offset: 1 }, blue: { offset: 2 } } };
  engine.setProfiles([invalid]);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes.length, 0);
  assert.ok(engine.compose({ requireOperatorConfirmation: true }).warnings.some(warning => warning.includes('invalid profile')));
});

test('engine composition resolves active cues immediately after programmer or profile invalidation', () => {
  const engine = new LumenEngine({
    now: () => 100,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.recall({ id: 'live-cue', fixtureValues: { '1': { dim: 80 } } });
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 204);
  engine.setProgrammerValue([1], 'dim', 20);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 51);
});

test('LumenEngine keeps programmer values above cue playback in the live merge', () => {
  const engine = new LumenEngine({
    now: () => 10,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.setProgrammerValue([1], 'dim', 20);
  engine.recall({ id: 'cue-priority', fixtureValues: { '1': { dim: 80 } } });
  assert.equal(engine.tick().resolvedFixtures[0].dim, 20);
  engine.clearProgrammer();
  assert.equal(engine.tick().resolvedFixtures[0].dim, 80);
});

test('overlapping cue fade-in starts from the currently active live look', () => {
  let clock = 0;
  const engine = new LumenEngine({
    now: () => clock,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.recall({ id: 'first', fixtureValues: { '1': { dim: 80 } } });
  engine.tick();
  engine.recall({ id: 'second', fixtureValues: { '1': { dim: 20 } }, fadeIn: 2 });
  clock = 1000;
  assert.equal(engine.tick().resolvedFixtures[0].dim, 50);
});

test('releasing a cue fades back to another still-active playback instead of base look', () => {
  let clock = 0;
  const engine = new LumenEngine({
    now: () => clock,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.recall({ id: 'underlay', fixtureValues: { '1': { dim: 40 } } });
  engine.tick();
  engine.recall({ id: 'top', fixtureValues: { '1': { dim: 100 } }, fadeOut: 2 });
  engine.tick();
  engine.release('top');
  clock = 1000;
  assert.equal(engine.tick().resolvedFixtures[0].dim, 70);
  clock = 2000;
  assert.equal(engine.tick().resolvedFixtures[0].dim, 40);
});

test('LumenEngine drives cue fades, per-cue masters and releases through its playback state', () => {
  let clock = 0;
  const engine = new LumenEngine({
    now: () => clock,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.recall({ id: 'cue-1', fixtureValues: { '1': { dim: 100 } }, fadeIn: 2, fadeOut: 1, priority: 'LTP' });
  clock = 1000;
  let frame = engine.tick();
  assert.equal(frame.resolvedFixtures[0].dim, 50);
  engine.setPlaybackMaster('cue-1', 50);
  clock = 1500;
  frame = engine.tick();
  assert.equal(frame.resolvedFixtures[0].dim, 37.5);
  engine.release('cue-1');
  clock = 2000;
  frame = engine.tick();
  assert.equal(frame.resolvedFixtures[0].dim, 18.75);
  clock = 2500;
  frame = engine.tick();
  assert.equal(frame.resolvedFixtures[0].dim, 0);
  assert.equal(Object.keys(frame.playback.playbacks).length, 0);
});

test('cue color fade-in starts from neutral white when the base fixture has no color value', () => {
  const cue = createCue('Blue', { '1': { color: '#0000ff' } }, { id: 'color-fade', fadeIn: 2 });
  const state = recallCue(createPlaybackState(), cue, 0);
  const frame = advancePlayback([{ id: 1 }], state, 1000);
  assert.equal(frame.fixtures[0].color, '#8080ff');
});

test('cue color release fades to neutral white when the base fixture has no color value', () => {
  const cue = createCue('Blue', { '1': { color: '#0000ff' } }, { id: 'color-release', fadeOut: 2 });
  let state = recallCue(createPlaybackState(), cue, 0);
  let frame = advancePlayback([{ id: 1 }], state, 0);
  state = frame.playback;
  state = beginReleaseCue(state, 'color-release', 0);
  frame = advancePlayback([{ id: 1 }], state, 1000);
  assert.equal(frame.fixtures[0].color, '#8080ff');
  frame = advancePlayback([{ id: 1 }], frame.playback, 2000);
  assert.equal(frame.fixtures[0].color, '#ffffff');
});

test('LumenEngine can stop every active playback before replacing a show', () => {
  const engine = new LumenEngine({
    now: () => 10,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  engine.recall({ id: 'one', fixtureValues: { '1': { dim: 80 } } });
  engine.recall({ id: 'two', fixtureValues: { '1': { dim: 40 } } });
  engine.stopAllPlayback();
  const frame = engine.tick();
  assert.equal(Object.keys(frame.playback.playbacks).length, 0);
  assert.equal(frame.resolvedFixtures[0].dim, 0);
});

test('framework-independent LUMEN engine owns programmer, playback and DMX composition state', () => {
  let clock = 0;
  const engine = new LumenEngine({
    now: () => clock,
    fixtures: [{ id: 1, name: 'Dimmer', uni: 1, addr: 1, profileId: 'generic-dimmer-1ch', dim: 0, personalityConfirmed: true }]
  });
  let notifications = 0;
  const unsubscribe = engine.subscribe(snapshot => { notifications += 1; assert.ok(snapshot.revision > 0); });
  engine.setProgrammerValue([1], 'dim', 75);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 191);
  engine.setMaster(50);
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 96);
  engine.clearProgrammer();
  assert.equal(engine.compose({ requireOperatorConfirmation: true }).universes[0].slots[0], 0);
  assert.ok(notifications >= 3);
  unsubscribe();
  const before = notifications;
  engine.setMaster(100);
  assert.equal(notifications, before);
});

test('show validation rejects cues that reference missing fixtures or scenes', () => {
  const base = createShowSnapshot({
    fixtures: [{ id: 1, uni: 1, addr: 1, profileId: 'generic-dimmer-1ch' }],
    scenes: [{ id: 7, name: 'OPEN' }],
    cues: [{ n: '01', sceneId: 7, fixtureValues: { '1': { dim: 80 } } }]
  });
  assert.equal(validateShowSnapshot(base).valid, true);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], sceneId: 99 }] }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, cues: [{ ...base.cues[0], fixtureValues: { '2': { dim: 80 } } }] }).valid, false);
});

test('show validation rejects cue scene references when the show has no scenes', () => {
  const base = createShowSnapshot({ fixtures: [], scenes: [], cues: [{ n: '01', sceneId: 99 }] });
  assert.equal(validateShowSnapshot(base).valid, false);
});

test('show validation checks saved output routes and stage layout without enabling output', () => {
  const base = createShowSnapshot({
    fixtures: [], scenes: [],
    output: { protocol: 'ART-NET', enabled: false, rows: [{ id: 1, enabled: true, universe: 1, mode: 'Unicast', destination: '192.168.1.50' }] },
    layouts: { stage: { width: 12, depth: 8, elements: [{ id: 'truss', x: 50, y: 20 }] } }
  });
  assert.equal(validateShowSnapshot(base).valid, true);
  assert.equal(validateShowSnapshot({ ...base, output: { ...base.output, rows: [{ ...base.output.rows[0], destination: 'not-an-ip' }] } }).valid, false);
  assert.equal(validateShowSnapshot({ ...base, layouts: { stage: { width: -1, depth: 8 } } }).valid, false);
  const usb = { ...base, output: { protocol: 'DMX-USB', enabled: false, rows: [{ id: 1, enabled: true, universe: 1 }] } };
  assert.equal(validateShowSnapshot(usb).valid, true);
  assert.equal(validateShowSnapshot({ ...usb, output: { ...usb.output, rows: [] } }).valid, false);
});

import { createEffect, evaluateEffect, validateEffect, applyEffect } from '../src/core/effectsEngine.js';

test('effect engine evaluates chasers and pixel waves deterministically', () => {
  const chase = createEffect({ id: 'chase-test', type: 'CHASE', attribute: 'dim', low: 0, high: 100, rate: 1, width: 0.25, grouping: 1 });
  assert.equal(validateEffect(chase).length, 0);
  assert.equal(evaluateEffect(chase, 0, 0, 4), 100);
  assert.equal(evaluateEffect(chase, 0, 2, 4), 0);
  const pixel = createEffect({ type: 'PIXEL_WAVE', attribute: 'dim', low: 0, high: 100, rate: 1, pixelCount: 8 });
  assert.ok(evaluateEffect(pixel, 0, 0, 1, 0) < 1);
  assert.ok(evaluateEffect(pixel, 0, 0, 1, 2) > 40);
});
test('effect application is scoped to its fixture group and rejects invalid definitions', () => {
  const effect = createEffect({ type: 'PULSE', attribute: 'dim', fixtureIds: [2], rate: 1 });
  const result = applyEffect([{ id: 1, dim: 12 }, { id: 2, dim: 0 }], effect, 1000, 1000);
  assert.equal(result[0].dim, 12);
  assert.equal(result[1].dim, 50);
  assert.ok(validateEffect({ ...effect, grouping: 0 }).length);
});

test('show snapshots persist reusable effect definitions and validate their settings', () => {
  const snapshot = createShowSnapshot({ fixtures: [], scenes: [], effects: [{ id: 'fx-1', name: 'Pixel Chase', type: 'PIXEL_CHASE', attribute: 'dim', low: 0, high: 100, rate: 1, width: 0.25, grouping: 2, pixelCount: 16, phase: 0, direction: 'forward', enabled: true, fixtureIds: [] }] });
  assert.equal(snapshot.effects.length, 1);
  assert.equal(validateShowSnapshot(snapshot).valid, true);
  assert.equal(validateShowSnapshot({ ...snapshot, effects: [{ ...snapshot.effects[0], grouping: 0 }] }).valid, false);
});
