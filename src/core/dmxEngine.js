import { getProfile, validateProfile } from './fixtureProfiles.js';

export const DMX_SLOTS = 512;
export const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
const hexToRgb = hex => {
  const clean = String(hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(char => char + char).join('') : clean;
  const value = Number.parseInt(full.slice(0, 6), 16);
  return Number.isFinite(value) ? { red: (value >> 16) & 255, green: (value >> 8) & 255, blue: value & 255 } : { red: 255, green: 255, blue: 255 };
};
const toByte = value => Math.round(clamp(value, 0, 255));

export function createUniverse(universe = 1) {
  return { universe, slots: new Uint8Array(DMX_SLOTS), dimmerSlots: [], dimmerChannels: [], patched: 0, warnings: [] };
}

export function encodeFixture(fixture, profile) {
  const validation = validateProfile(profile);
  if (validation.length) return { bytes: [], warning: `Invalid profile: ${validation.join('; ')}` };
  if (fixture.multiBreak) return { bytes: [], warning: `Fixture ${fixture.name || fixture.id} uses multiple DMX breaks; multi-break output is not supported yet` };
  const bytes = new Uint8Array(profile.channels);
  for (const item of profile.defaults || []) bytes[item.offset] = toByte(item.value);
  const warnings = [];
  for (const [attribute, mapping] of Object.entries(profile.attributes || {})) {
    let value = fixture[attribute] ?? mapping.defaultValue;
    if (attribute === 'dim') value = clamp(value, 0, 100);
    else if (attribute === 'pan' || attribute === 'tilt') value = mapping.resolution === 16 ? (Number(value) <= 255 ? clamp(value, 0, 255) * 257 : clamp(value, 0, 65535)) : clamp(value, 0, 255);
    else if (['red', 'green', 'blue', 'white'].includes(attribute) && typeof value === 'undefined') {
      const rgb = hexToRgb(fixture.color);
      value = attribute === 'white' ? 0 : rgb[attribute];
    }
    if (typeof value === 'undefined') continue;
    if (typeof value === 'string') { const match = (mapping.valueMap || []).find(item => item.value.toLowerCase() === value.toLowerCase()); if (match) value = Math.round((match.from + match.to) / 2); else { warnings.push(`String attribute ${attribute} needs a profile-specific value map`); continue; } }
    const max = mapping.resolution === 16 ? 65535 : 255;
    const scaled = attribute === 'dim' ? clamp(value, 0, 100) * max / 100 : clamp(value, 0, max);
    const raw = Math.round(scaled);
    bytes[mapping.offset] = mapping.resolution === 16 ? (raw >> 8) & 255 : toByte(raw);
    if (mapping.resolution === 16) bytes[mapping.fineOffset] = raw & 255;
  }
  for (const segment of profile.segments || []) {
    for (let index = 0; index < segment.count; index++) {
      for (const [attribute, relativeOffset] of Object.entries(segment.attributes || {})) {
        const pixelNumber = index + 1;
        const key = `pixel${pixelNumber}${attribute[0].toUpperCase()}${attribute.slice(1)}`;
        const value = fixture[key] ?? fixture.pixels?.[index]?.[attribute] ?? fixture.pixelValues?.[pixelNumber]?.[attribute];
        if (value === undefined) continue;
        const offset = segment.startOffset + index * segment.stride + relativeOffset;
        bytes[offset] = toByte(value);
      }
    }
  }
  return { bytes: Array.from(bytes), warning: warnings.join('; ') || null };
}

export function buildDmxUniverses(fixtures, profiles = [], { requireOperatorConfirmation = false } = {}) {
  const universes = new Map();
  const warnings = [];
  const occupied = new Map();
  for (const fixture of fixtures) {
    if (!fixture || typeof fixture !== 'object' || Array.isArray(fixture)) {
      warnings.push('Invalid fixture entry: expected a fixture object');
      continue;
    }
    const rawUniverse = fixture.uni ?? 1;
    const universeNumber = Number(rawUniverse);
    const address = Number(fixture.addr);
    if (!Number.isSafeInteger(universeNumber) || universeNumber < 1 || universeNumber > 63999 || !Number.isSafeInteger(address) || address < 1 || address > DMX_SLOTS) {
      warnings.push(`${fixture.name}: invalid universe or start address`);
      continue;
    }
    const profileId = fixture.profileId || null;
    const profile = getProfile(profileId, profiles);
    if (!profile) { warnings.push(`${fixture.name}: no DMX profile mapped (visual-only fixture)`); continue; }
    if (requireOperatorConfirmation && fixture.personalityConfirmed !== true) { warnings.push(`${fixture.name}: personality mapping has not been operator-confirmed`); continue; }
    const validation = validateProfile(profile);
    if (validation.length) { warnings.push(`${fixture.name}: invalid profile · ${validation.join('; ')}`); continue; }
    if (address + profile.channels - 1 > DMX_SLOTS) { warnings.push(`${fixture.name}: footprint crosses universe boundary`); continue; }
    let conflict = false;
    for (let slot = address - 1; slot < address - 1 + profile.channels; slot++) {
      if (occupied.has(`${universeNumber}:${slot}`)) { warnings.push(`${fixture.name}: DMX address conflict at U${universeNumber} / ${slot + 1}`); conflict = true; break; }
    }
    if (conflict) continue;
    const encoded = encodeFixture(fixture, profile);
    // Count a fixture as patched only when its complete footprint was encoded.
    // Unsupported multi-break fixtures return no bytes and must not look patched.
    if (encoded.bytes.length !== profile.channels) {
      warnings.push(`${fixture.name}: output skipped · ${encoded.warning || 'incomplete fixture encoding'}`);
      continue;
    }
    const universe = universes.get(universeNumber) || createUniverse(universeNumber);
    universes.set(universeNumber, universe);
    for (let index = 0; index < encoded.bytes.length; index++) {
      const slot = address - 1 + index;
      universe.slots[slot] = encoded.bytes[index];
      occupied.set(`${universeNumber}:${slot}`, fixture.id);
    }
    universe.patched += 1;
    const dimmer = profile.attributes?.dim;
    if (dimmer) { const coarse = address - 1 + dimmer.offset; const fine = dimmer.resolution === 16 && Number.isInteger(dimmer.fineOffset) ? address - 1 + dimmer.fineOffset : null; universe.dimmerSlots.push(coarse); if (fine !== null) universe.dimmerSlots.push(fine); universe.dimmerChannels.push({ coarse, fine }); }
    if (encoded.warning) warnings.push(`${fixture.name}: ${encoded.warning}`);
  }
  return { universes: [...universes.values()], warnings };
}

export function applyGrandMaster(universes, master = 100) {
  const numericMaster = Number(master);
  const scale = (Number.isFinite(numericMaster) ? clamp(numericMaster, 0, 100) : 100) / 100;
  return universes.map(universe => {
    const slots = Uint8Array.from(universe.slots);
    if (Array.isArray(universe.dimmerChannels) && universe.dimmerChannels.length) {
      for (const channel of universe.dimmerChannels) {
        if (Number.isInteger(channel.fine)) { const raw = (slots[channel.coarse] << 8) | slots[channel.fine]; const scaled = Math.round(raw * scale); slots[channel.coarse] = (scaled >> 8) & 255; slots[channel.fine] = scaled & 255; }
        else slots[channel.coarse] = Math.round(slots[channel.coarse] * scale);
      }
    } else for (const index of universe.dimmerSlots || []) slots[index] = Math.round(slots[index] * scale);
    return { ...universe, slots };
  });
}
