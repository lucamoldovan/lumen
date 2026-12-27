import { getProfile, validateProfile } from './fixtureProfiles.js';

const isIntegerInRange = (value, min, max) => Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;

function channelLabel(profile, channel) {
  const explicit = profile.channelMap?.find(item => Number(item.channel) === channel)?.function;
  if (explicit) return explicit;
  for (const [attribute, mapping] of Object.entries(profile.attributes || {})) {
    if (mapping.offset === channel - 1) return attribute.toUpperCase();
    if (mapping.fineOffset === channel - 1) return attribute.toUpperCase() + ' FINE';
  }
  for (const segment of profile.segments || []) {
    for (let index = 0; index < segment.count; index++) {
      for (const [attribute, offset] of Object.entries(segment.attributes || {})) {
        if (segment.startOffset + index * segment.stride + offset === channel - 1) {
          return 'PIXEL ' + (index + 1) + ' ' + attribute.toUpperCase();
        }
      }
    }
  }
  return 'UNMAPPED';
}

/**
 * Audits a patch without changing it or claiming that a personality is
 * physically verified. Blocking errors prevent a fixture from being treated
 * as a valid patch; warnings require operator review before real output.
 */
export function auditFixturePatch(fixtures = [], customProfiles = []) {
  const profiles = [...(Array.isArray(customProfiles) ? customProfiles : Object.values(customProfiles || {}))];
  const issues = [];
  const entries = [];
  const ids = new Set();

  for (const fixture of Array.isArray(fixtures) ? fixtures : []) {
    const name = String(fixture?.name || 'Unnamed fixture');
    const id = fixture?.id;
    const fixtureIssues = [];
    const add = (severity, code, message, details = {}) => {
      const issue = { severity, code, fixtureId: id ?? null, fixtureName: name, message, ...details };
      fixtureIssues.push(issue);
      issues.push(issue);
    };

    if (id !== undefined && ids.has(String(id))) add('error', 'duplicate-fixture-id', 'Fixture ID is duplicated');
    if (id !== undefined) ids.add(String(id));

    const universe = Number(fixture?.uni ?? 1);
    const address = Number(fixture?.addr);
    if (!isIntegerInRange(universe, 1, 63999)) add('error', 'invalid-universe', 'Universe must be an integer from 1 to 63999');
    if (!isIntegerInRange(address, 1, 512)) add('error', 'invalid-address', 'Start address must be an integer from 1 to 512');

    const profile = getProfile(fixture?.profileId, profiles);
    if (!profile) {
      add('error', 'missing-profile', 'No fixture personality is assigned');
    } else {
      const validation = validateProfile(profile);
      if (validation.length) add('error', 'invalid-profile', 'Fixture personality is invalid', { details: validation });
      else {
        if (address + profile.channels - 1 > 512) add('error', 'universe-overflow', 'Fixture footprint crosses the 512-channel universe boundary', { footprint: profile.channels });
        else if (isIntegerInRange(universe, 1, 63999) && isIntegerInRange(address, 1, 512)) {
          entries.push({ fixture, profile, universe, start: address, end: address + profile.channels - 1 });
        }
        if (profile.verified !== true) add('warning', 'profile-unverified', 'Fixture personality has not been verified against the physical fixture and operating mode');
        if (fixture.personalityConfirmed !== true) add('warning', 'operator-unconfirmed', 'Operator has not confirmed this fixture personality');
        const unresolved = (profile.channelMap || []).filter(item => /unresolved|unknown|not visible|ambiguous/i.test(String(item.function || '')));
        if (unresolved.length) add('warning', 'unresolved-channels', 'Personality contains channel functions that are intentionally unresolved', { channels: unresolved.map(item => item.channel) });
      }
    }
    if (fixtureIssues.length === 0) {
      // The fixture is structurally valid, but this does not certify its physical personality.
    }
  }

  const occupied = new Map();
  const conflicts = new Map();
  for (const entry of entries) {
    for (let address = entry.start; address <= entry.end; address++) {
      const key = entry.universe + ':' + address;
      const previous = occupied.get(key);
      if (previous) {
        for (const current of [previous, entry]) {
          const id = String(current.fixture.id);
          const slots = conflicts.get(id) || new Set();
          slots.add(address);
          conflicts.set(id, slots);
        }
      } else occupied.set(key, entry);
    }
  }
  for (const entry of entries) {
    const slots = conflicts.get(String(entry.fixture.id));
    if (slots) {
      issues.push({
        severity: 'error',
        code: 'address-overlap',
        fixtureId: entry.fixture.id,
        fixtureName: String(entry.fixture.name || 'Unnamed fixture'),
        message: 'Fixture overlaps another patched footprint',
        universe: entry.universe,
        addresses: [...slots].sort((a, b) => a - b),
      });
    }
  }

  const summary = {
    fixtures: Array.isArray(fixtures) ? fixtures.length : 0,
    structurallyPatched: entries.length,
    errors: issues.filter(issue => issue.severity === 'error').length,
    warnings: issues.filter(issue => issue.severity === 'warning').length,
    readyForOperatorReview: issues.every(issue => issue.severity !== 'error'),
  };
  return { summary, issues };
}

/**
 * Builds a one-channel-at-a-time DMX test sequence for an explicitly selected
 * fixture. The caller must obtain a separate operator confirmation before
 * sending any frame to physical output. The returned frames are data only.
 */
export function createFixtureChannelTestSequence(fixture, profile, { operatorConfirmed = false, value = 255 } = {}) {
  if (operatorConfirmed !== true) throw new Error('Explicit operator confirmation is required before creating a fixture channel test');
  const errors = validateProfile(profile);
  if (errors.length) throw new TypeError('Invalid fixture personality: ' + errors.join('; '));
  const universe = Number(fixture?.uni ?? 1);
  const address = Number(fixture?.addr);
  if (!isIntegerInRange(universe, 1, 63999) || !isIntegerInRange(address, 1, 512) || address + profile.channels - 1 > 512) {
    throw new RangeError('Fixture universe or address footprint is invalid');
  }
  const level = Math.round(Math.min(255, Math.max(0, Number(value) || 0)));
  const frames = Array.from({ length: profile.channels }, (_, index) => {
    const slots = new Uint8Array(512);
    slots[address - 1 + index] = level;
    return {
      fixtureId: fixture.id ?? null,
      fixtureName: String(fixture.name || 'Unnamed fixture'),
      universe,
      channel: index + 1,
      address: address + index,
      label: channelLabel(profile, index + 1),
      slots,
    };
  });
  frames.push({
    fixtureId: fixture.id ?? null,
    fixtureName: String(fixture.name || 'Unnamed fixture'),
    universe,
    channel: null,
    address: null,
    label: 'ALL CHANNELS OFF',
    slots: new Uint8Array(512),
  });
  return frames;
}
