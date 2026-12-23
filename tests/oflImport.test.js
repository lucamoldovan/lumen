import test from 'node:test';
import assert from 'node:assert/strict';
import { convertOflFixtureToProfiles } from '../src/core/oflImport.js';
import { encodeFixture } from '../src/core/dmxEngine.js';
import { validateProfile } from '../src/core/fixtureProfiles.js';

test('OFL importer creates per-mode profiles with coarse/fine pan and channel defaults', () => {
  const fixture = {
    name: 'Example Moving Light',
    shortName: 'ExampleMovingLight',
    availableChannels: {
      Pan: { fineChannelAliases: ['Pan fine'], defaultValue: '50%', capability: { type: 'Pan' } },
      'Pan fine': {},
      Tilt: { fineChannelAliases: ['Tilt fine'], defaultValue: '50%', capability: { type: 'Tilt' } },
      'Tilt fine': {},
      Dimmer: { defaultValue: 0, capability: { type: 'Intensity' } },
      'Control channel': { defaultValue: 12, capability: { type: 'NoFunction' } },
    },
    modes: [
      { name: 'Standard 16-bit', shortName: 'std', channels: ['Pan', 'Pan fine', 'Tilt', 'Tilt fine', 'Dimmer', 'Control channel'] },
      { name: 'Compact', shortName: 'compact', channels: ['Pan', 'Tilt', 'Dimmer'] },
    ],
  };
  const profiles = convertOflFixtureToProfiles(fixture, { manufacturer: 'Example', manufacturerKey: 'example', fixtureKey: 'moving-light' });
  assert.equal(profiles.length, 2);
  assert.equal(profiles[0].channels, 6);
  assert.equal(profiles[0].attributes.pan.resolution, 16);
  assert.equal(profiles[0].attributes.pan.fineOffset, 1);
  assert.equal(profiles[0].defaults[0].value, 12);
  assert.equal(profiles[0].verified, false);
  assert.deepEqual(validateProfile(profiles[0]), []);
  const encoded = encodeFixture({ pan: 255, tilt: 0, dim: 100 }, profiles[0]);
  assert.equal(encoded.bytes[0], 255);
  assert.equal(encoded.bytes[1], 255);
  assert.equal(encoded.bytes[5], 12);
});

test('OFL discrete shutter capabilities become safe named value maps', () => {
  const fixture = {
    name: 'Example Shutter Fixture',
    availableChannels: {
      Dimmer: { capability: { type: 'Intensity' }, defaultValue: 0 },
      Shutter: { capabilities: [
        { type: 'ShutterStrobe', name: 'Open', dmxRange: [0, 31] },
        { type: 'ShutterStrobe', name: 'Strobe', dmxRange: [32, 255] },
      ] },
    },
    modes: [{ name: 'Basic', channels: ['Dimmer', 'Shutter'] }],
  };
  const profile = convertOflFixtureToProfiles(fixture)[0];
  assert.equal(profile.attributes.shutter.valueMap.length, 2);
  const encoded = encodeFixture({ dim: 0, shutter: 'Open' }, profile);
  assert.equal(encoded.bytes[1], 16);
  assert.equal(encoded.warning, null);
});

test('OFL MAC Aura-style multi-mode fixture data produces bounded standard and extended personalities', () => {
  const availableChannels = {
    Shutter: { capabilities: [{ type: 'ShutterStrobe', shutterEffect: 'Closed', dmxRange: [0, 19] }, { type: 'ShutterStrobe', shutterEffect: 'Open', dmxRange: [20, 255] }] },
    'Beam dimmer': { capability: { type: 'Intensity' } },
    Zoom: { capability: { type: 'Zoom' } },
    Pan: { fineChannelAliases: ['Pan fine'], defaultValue: '50%', capability: { type: 'Pan' } },
    Tilt: { fineChannelAliases: ['Tilt fine'], defaultValue: '50%', capability: { type: 'Tilt' } },
    'Pan fine': {}, 'Tilt fine': {},
    'Fixture control settings': { defaultValue: 0, capability: { type: 'NoFunction' } },
    'Beam color wheel effect': { capabilities: [{ type: 'NoFunction', dmxRange: [0, 255] }] },
    'Beam red': { capability: { type: 'ColorIntensity', color: 'Red' } },
    'Beam green': { capability: { type: 'ColorIntensity', color: 'Green' } },
    'Beam blue': { capability: { type: 'ColorIntensity', color: 'Blue' } },
    'Beam white': { capability: { type: 'ColorIntensity', color: 'White' } },
    'Beam amber': { capability: { type: 'ColorIntensity', color: 'Amber' } },
  };
  const fixture = {
    name: 'MAC Aura', shortName: 'MartinAura', availableChannels,
    modes: [
      { name: 'Standard', shortName: 'std', channels: ['Shutter', 'Beam dimmer', 'Zoom', 'Pan', 'Pan fine', 'Tilt', 'Tilt fine', 'Fixture control settings', 'Beam color wheel effect', 'Beam red', 'Beam green', 'Beam blue', 'Beam white', 'Beam amber'] },
      { name: 'Extended', shortName: 'ext', channels: [...Object.keys(availableChannels), 'Extra 1', 'Extra 2', 'Extra 3', 'Extra 4', 'Extra 5', 'Extra 6', 'Extra 7', 'Extra 8', 'Extra 9', 'Extra 10', 'Extra 11'] },
    ],
  };
  const profiles = convertOflFixtureToProfiles(fixture, { manufacturer: 'Martin', manufacturerKey: 'martin', fixtureKey: 'mac-aura' });
  assert.equal(profiles[0].channels, 14);
  assert.equal(profiles[1].channels, 25);
  assert.equal(profiles[0].attributes.pan.resolution, 16);
  assert.equal(profiles[0].attributes.shutter.valueMap.some(item => item.value === 'Open'), true);
  assert.ok(profiles.every(profile => profile.verified === false && profile.id.length <= 64));
  assert.deepEqual(validateProfile(profiles[0]), []);
  const encoded = encodeFixture({ dim: 100, pan: 255, tilt: 0, red: 255, green: 0, blue: 0, shutter: 'Open' }, profiles[0]);
  assert.equal(encoded.bytes[0], 138);
  assert.equal(encoded.bytes[1], 255);
  assert.equal(encoded.bytes[2], 0);
  assert.equal(encoded.bytes[3], 255);
  assert.equal(encoded.bytes[4], 255);
  assert.equal(encoded.warning, null);
});
