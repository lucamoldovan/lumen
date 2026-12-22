export const GENERIC_PROFILES = [
  { id: 'generic-dimmer-1ch', manufacturer: 'LUMEN', name: 'Generic Dimmer', mode: '1CH', channels: 1, verified: false, attributes: { dim: { offset: 0, resolution: 8 } } },
  { id: 'generic-rgb-3ch', manufacturer: 'LUMEN', name: 'Generic RGB', mode: '3CH', channels: 3, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 } } },
  { id: 'generic-rgbw-4ch', manufacturer: 'LUMEN', name: 'Generic RGBW', mode: '4CH', channels: 4, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 }, white: { offset: 3 } } },
  { id: 'generic-moving-head-6ch', manufacturer: 'LUMEN', name: 'Generic Moving Head', mode: '6CH', channels: 6, verified: false, attributes: { pan: { offset: 0 }, tilt: { offset: 1 }, dim: { offset: 2 }, red: { offset: 3 }, green: { offset: 4 }, blue: { offset: 5 } } },
];

export function getProfile(profileId) {
  return GENERIC_PROFILES.find(profile => profile.id === profileId) || null;
}

export function validateProfile(profile) {
  const errors = [];
  if (!profile || typeof profile !== 'object') return ['Profile must be an object'];
  if (!profile.id || !profile.name) errors.push('Profile id and name are required');
  if (!Number.isInteger(profile.channels) || profile.channels < 1 || profile.channels > 512) errors.push('Channel footprint must be 1–512');
  const offsets = Object.values(profile.attributes || {}).map(attribute => attribute.offset);
  if (offsets.some(offset => !Number.isInteger(offset) || offset < 0 || offset >= profile.channels)) errors.push('Attribute offsets must be inside the channel footprint');
  if (new Set(offsets).size !== offsets.length) errors.push('Two attributes cannot occupy the same channel in this profile');
  return errors;
}
