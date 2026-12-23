export const GENERIC_PROFILES = [
  { id: 'generic-dimmer-1ch', manufacturer: 'LUMEN', name: 'Generic Dimmer', mode: '1CH', channels: 1, verified: false, attributes: { dim: { offset: 0, resolution: 8 } } },
  { id: 'generic-rgb-3ch', manufacturer: 'LUMEN', name: 'Generic RGB', mode: '3CH', channels: 3, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 } } },
  { id: 'generic-rgbw-4ch', manufacturer: 'LUMEN', name: 'Generic RGBW', mode: '4CH', channels: 4, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 }, white: { offset: 3 } } },
  { id: 'generic-moving-head-6ch', manufacturer: 'LUMEN', name: 'Generic Moving Head', mode: '6CH', channels: 6, verified: false, attributes: { pan: { offset: 0 }, tilt: { offset: 1 }, dim: { offset: 2 }, red: { offset: 3 }, green: { offset: 4 }, blue: { offset: 5 } } },
];

export const PROFILE_ATTRIBUTES = new Set(['dim', 'pan', 'tilt', 'red', 'green', 'blue', 'white', 'amber', 'uv', 'shutter', 'strobe', 'zoom', 'focus', 'gobo', 'prism']);

export function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return ['Profile must be an object'];
  if (typeof profile.id !== 'string' || !/^[a-z0-9][a-z0-9._-]{1,63}$/i.test(profile.id)) errors.push('Profile id must be 2–64 safe characters');
  if (typeof profile.name !== 'string' || !profile.name.trim()) errors.push('Profile name is required');
  if (!Number.isInteger(profile.channels) || profile.channels < 1 || profile.channels > 512) errors.push('Channel footprint must be 1–512');
  if (!profile.attributes || typeof profile.attributes !== 'object' || Array.isArray(profile.attributes) || !Object.keys(profile.attributes).length) errors.push('At least one channel attribute is required');
  if (profile.defaults !== undefined && !Array.isArray(profile.defaults)) errors.push('Profile defaults must be an array');
  const occupied = new Set();
  for (const [name, mapping] of Object.entries(profile.attributes || {})) {
    if (!PROFILE_ATTRIBUTES.has(name)) errors.push(`Unsupported attribute: ${name}`);
    if (!mapping || typeof mapping !== 'object') { errors.push(`${name}: mapping must be an object`); continue; }
    for (const key of ['offset', 'fineOffset']) {
      if (mapping[key] === undefined || mapping[key] === null) continue;
      if (!Number.isInteger(mapping[key]) || mapping[key] < 0 || mapping[key] >= profile.channels) errors.push(`${name}: ${key} must be inside the channel footprint`);
      else if (occupied.has(mapping[key])) errors.push(`Channel offset ${mapping[key]} is assigned more than once`);
      else occupied.add(mapping[key]);
    }
    if (mapping.resolution !== undefined && ![8, 16].includes(mapping.resolution)) errors.push(`${name}: resolution must be 8 or 16 bit`);
    if (mapping.valueMap !== undefined && !Array.isArray(mapping.valueMap)) errors.push(`${name}: valueMap must be an array`);
    if (mapping.resolution === 16 && !Number.isInteger(mapping.fineOffset)) errors.push(`${name}: 16-bit attributes need fineOffset`);
    if (mapping.defaultValue !== undefined && (!Number.isFinite(Number(mapping.defaultValue)) || Number(mapping.defaultValue) < 0 || Number(mapping.defaultValue) > (mapping.resolution === 16 ? 65535 : 255))) errors.push(`${name}: defaultValue is outside its resolution`);
    for (const range of Array.isArray(mapping.valueMap) ? mapping.valueMap : []) if (!range || typeof range.value !== 'string' || !range.value.trim() || !Number.isInteger(range.from) || !Number.isInteger(range.to) || range.from < 0 || range.to < range.from || range.to > (mapping.resolution === 16 ? 65535 : 255)) errors.push(`${name}: valueMap entries need a label and valid DMX range`);
  }
  const defaultOffsets = new Set();
  for (const item of Array.isArray(profile.defaults) ? profile.defaults : []) {
    if (defaultOffsets.has(item?.offset)) errors.push('Default channel offsets may only be defined once');
    defaultOffsets.add(item?.offset);
    if (!item || !Number.isInteger(item.offset) || item.offset < 0 || item.offset >= profile.channels || !Number.isFinite(Number(item.value)) || Number(item.value) < 0 || Number(item.value) > 255) errors.push('Default channel values must use valid offsets and 0–255 values');
  }
  return errors;
}

export function normalizeProfile(profile) {
  const errors = validateProfile(profile);
  if (errors.length) throw new TypeError(errors.join('; '));
  return { ...profile, manufacturer: String(profile.manufacturer || 'Custom'), mode: String(profile.mode || 'Default'), verified: false, attributes: Object.fromEntries(Object.entries(profile.attributes).map(([key, value]) => [key, { ...value, resolution: value.resolution || (value.fineOffset === undefined ? 8 : 16) }])) };
}

export function getProfile(profileId, customProfiles = []) {
  return [...GENERIC_PROFILES, ...(Array.isArray(customProfiles) ? customProfiles : Object.values(customProfiles || {}))].find(profile => profile.id === profileId) || null;
}

export function profileFootprint(profileId, customProfiles = []) {
  return getProfile(profileId, customProfiles)?.channels || 0;
}
