import { getProfile } from './fixtureProfiles.js';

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
  return { universe, slots: new Uint8Array(DMX_SLOTS), dimmerSlots: [], patched: 0, warnings: [] };
}

export function encodeFixture(fixture, profile) {
  if (!profile) return { bytes: [], warning: `No verified profile for ${fixture.name || fixture.id}` };
  const errors = [];
  const bytes = new Uint8Array(profile.channels);
  for (const [attribute, mapping] of Object.entries(profile.attributes || {})) {
    const offset = mapping.offset;
    let value = fixture[attribute];
    if (attribute === 'dim') value = clamp(value, 0, 100) * 255 / 100;
    else if (attribute === 'pan' || attribute === 'tilt') value = clamp(value, 0, 255);
    else if (['red', 'green', 'blue', 'white'].includes(attribute) && typeof value === 'undefined') {
      const rgb = hexToRgb(fixture.color);
      value = attribute === 'white' ? 0 : rgb[attribute];
    }
    if (typeof value === 'undefined') continue;
    if (typeof value === 'string') {
      errors.push(`String attribute ${attribute} needs a profile-specific value map`);
      continue;
    }
    bytes[offset] = toByte(value);
  }
  return { bytes: Array.from(bytes), warning: errors.join('; ') || null };
}

export function buildDmxUniverses(fixtures, profiles = {}) {
  const universes = new Map();
  const warnings = [];
  for (const fixture of fixtures) {
    const universeNumber = Number(fixture.uni) || 1;
    const address = Number(fixture.addr);
    if (!Number.isInteger(address) || address < 1 || address > DMX_SLOTS) {
      warnings.push(`${fixture.name}: invalid start address`);
      continue;
    }
    const profileId = fixture.profileId || profiles[fixture.type] || null;
    const profile = getProfile(profileId);
    if (!profile) {
      warnings.push(`${fixture.name}: no DMX profile mapped (visual-only fixture)`);
      continue;
    }
    if (!universes.has(universeNumber)) universes.set(universeNumber, createUniverse(universeNumber));
    const universe = universes.get(universeNumber);
    if (address + profile.channels - 1 > DMX_SLOTS) {
      warnings.push(`${fixture.name}: footprint crosses universe boundary`);
      continue;
    }
    const encoded = encodeFixture(fixture, profile);
    for (let index = 0; index < encoded.bytes.length; index++) universe.slots[address - 1 + index] = encoded.bytes[index];
    universe.patched += 1;
    const dimmerOffset = profile.attributes?.dim?.offset;
    if (Number.isInteger(dimmerOffset)) universe.dimmerSlots.push(address - 1 + dimmerOffset);
    if (encoded.warning) warnings.push(`${fixture.name}: ${encoded.warning}`);
  }
  return { universes: [...universes.values()], warnings };
}

export function applyGrandMaster(universes, master = 100) {
  const scale = clamp(master, 0, 100) / 100;
  return universes.map(universe => ({
    ...universe,
    slots: Uint8Array.from(universe.slots, (value, index) => universe.dimmerSlots.includes(index) ? Math.round(value * scale) : value),
  }));
}
