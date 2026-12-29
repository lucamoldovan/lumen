export const GENERIC_PROFILES = [
  { id: 'generic-dimmer-1ch', manufacturer: 'LUMEN', name: 'Generic Dimmer', mode: '1CH', channels: 1, verified: false, attributes: { dim: { offset: 0, resolution: 8 } } },
  { id: 'generic-rgb-3ch', manufacturer: 'LUMEN', name: 'Generic RGB', mode: '3CH', channels: 3, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 } } },
  { id: 'generic-rgbw-4ch', manufacturer: 'LUMEN', name: 'Generic RGBW', mode: '4CH', channels: 4, verified: false, attributes: { red: { offset: 0 }, green: { offset: 1 }, blue: { offset: 2 }, white: { offset: 3 } } },
  { id: 'generic-moving-head-6ch', manufacturer: 'LUMEN', name: 'Generic Moving Head', mode: '6CH', channels: 6, verified: false, attributes: { pan: { offset: 0 }, tilt: { offset: 1 }, dim: { offset: 2 }, red: { offset: 3 }, green: { offset: 4 }, blue: { offset: 5 } } },
];



// Local QLC+ show-file personalities. Channel labels are kept verbatim from the
// supplied LUMI DUMINICA patch reference; ambiguous functions are deliberately
// documented rather than guessed. These profiles remain unverified for output.
const pixelRgbChannels = Array.from({ length: 8 }, (_, pixel) => [
  { channel: pixel * 3 + 1, function: `Pixel ${pixel + 1} Red` },
  { channel: pixel * 3 + 2, function: `Pixel ${pixel + 1} Green` },
  { channel: pixel * 3 + 3, function: `Pixel ${pixel + 1} Blue` },
]).flat();

const pixelRgbSegments = [{ id: 'pixels', count: 8, startOffset: 0, stride: 3, attributes: { red: 0, green: 1, blue: 2 } }];

const localProfile = (profile) => ({ ...profile, verified: false, source: 'QLC+ show reference · LUMI DUMINICA.qxw' });

export const LOCAL_SHOW_PROFILES = [
  localProfile({
    id: 'local-stage-wash-8ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'Stage Wash', mode: '8CH', channels: 8,
    attributes: {
      dim: { offset: 0 }, strobe: { offset: 1 },
      red: { offset: 3 }, green: { offset: 4 }, blue: { offset: 5 }, white: { offset: 6 },
    },
    channelMap: [
      { channel: 1, function: 'Master Dimmer / Intensity' },
      { channel: 2, function: 'Strobe / Shutter / Speed' },
      { channel: 3, function: 'Pan/Tilt or Mode / Macro (unresolved)' },
      { channel: 4, function: 'Red' }, { channel: 5, function: 'Green' },
      { channel: 6, function: 'Blue' },
      { channel: 7, function: 'White / Amber (stage wash1 appears cyan/blue-tinted)' },
      { channel: 8, function: 'Color Wheel / Auto Macro / Function (unresolved)' },
    ],
    notes: 'Channel 3 and channel 8 require fixture-menu/manual confirmation. Channel 7 is described as cyan/blue-tinted on stage wash1.',
  }),
  localProfile({
    id: 'local-ls90-16ch', manufacturer: 'LS90 · manufacturer not supplied', name: 'LS90 Moving Head', mode: '16CH', channels: 16,
    attributes: {
      pan: { offset: 0, resolution: 16, fineOffset: 12 },
      tilt: { offset: 1, resolution: 16, fineOffset: 13 },
      dim: { offset: 3 },
      gobo: { offset: 4 },
      strobe: { offset: 11 },
    },
    channelMap: [
      { channel: 1, function: 'Pan (coarse)' }, { channel: 2, function: 'Tilt (coarse)' },
      { channel: 3, function: 'Pan/Tilt Speed / Movement Control' },
      { channel: 4, function: 'Dimmer / Shutter / Strobe' },
      { channel: 5, function: 'Gobo / Beam / Color Selection' },
      { channel: 6, function: 'Gobo / Rotation / Effect' },
      { channel: 7, function: 'Gobo / Prism / Effect' },
      { channel: 8, function: 'Gobo / Focus / Effect' },
      { channel: 9, function: 'Gobo / Shutter / Effect' },
      { channel: 10, function: 'Gobo / Control / Effect' },
      { channel: 11, function: 'Color / Wheel / Macro' },
      { channel: 12, function: 'Color / Strobe / Speed' },
      { channel: 13, function: 'Pan Fine' }, { channel: 14, function: 'Tilt Fine' },
      { channel: 15, function: 'Reset / Function / Speed' },
      { channel: 16, function: 'Function / Macro / Reset' },
    ],
    notes: 'Pan and tilt are represented as 16-bit coarse/fine pairs. The exact value ranges and functions for channels 5–10 and 15–16 are not known; only channel 5 is exposed as the generic gobo control. Verify the fixture mode before output.',
  }),
  localProfile({
    id: 'local-tobe-front-26ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'TOBE Front Light', mode: '26CH', channels: 26,
    attributes: { dim: { offset: 24 }, red: { offset: 25 } },
    segments: pixelRgbSegments,
    channelMap: [
      ...pixelRgbChannels,
      { channel: 25, function: 'Dimmer / Strobe / Control' },
      { channel: 26, function: 'Red / Control (as listed in patch reference)' },
    ],
    notes: 'Channels 1–24 are eight repeated RGB segments. The repeated-segment encoder supports independent per-pixel RGB values. Channel 26 remains mapped only as the red/control slot shown in the source reference.',
  }),
  localProfile({
    id: 'local-wall-wash-26ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'Wall Wash', mode: '26CH', channels: 26,
    attributes: { dim: { offset: 24 } },
    segments: pixelRgbSegments,
    channelMap: [
      ...pixelRgbChannels,
      { channel: 25, function: 'Master Dimmer / Strobe / Control' },
      { channel: 26, function: 'Additional color/dimmer channel (fixture-specific)' },
    ],
    notes: 'Channels 1–24 are eight repeated RGB segments. Channel 26 differs in the supplied patch notes (red, blue or dimmer depending on fixture) and remains deliberately unmapped until the exact fixture personality is confirmed. Per-pixel RGB is encoded by the repeated-segment profile.',
  }),
  localProfile({
    id: 'local-pian-backlight-26ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'Pian Backlight', mode: '26CH', channels: 26,
    attributes: { dim: { offset: 24 }, blue: { offset: 25 } },
    segments: pixelRgbSegments,
    channelMap: [
      ...pixelRgbChannels,
      { channel: 25, function: 'Master Dimmer / Strobe / Control' },
      { channel: 26, function: 'Blue' },
    ],
    notes: 'Channels 1–24 are eight repeated RGB segments. Per-pixel RGB is encoded by the repeated-segment profile.',
  }),
  localProfile({
    id: 'local-front-spot-8ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'Front Light Spot 1', mode: '8CH', channels: 8,
    attributes: { dim: { offset: 0 }, strobe: { offset: 1 }, red: { offset: 3 }, green: { offset: 4 }, blue: { offset: 5 }, white: { offset: 6 } },
    channelMap: [
      { channel: 1, function: 'Master Dimmer' }, { channel: 2, function: 'Strobe / Speed' },
      { channel: 3, function: 'Pan/Tilt or Mode (unresolved)' },
      { channel: 4, function: 'Red' }, { channel: 5, function: 'Green' },
      { channel: 6, function: 'Blue' }, { channel: 7, function: 'White / Amber' },
      { channel: 8, function: 'Color / Macro / Function' },
    ],
    notes: 'Channel 3 and channel 8 are unresolved multifunction channels.',
  }),
  localProfile({
    id: 'local-front-spot2-8ch', manufacturer: 'Unknown · LUMI DUMINICA', name: 'Front Light Spot 2', mode: '8CH', channels: 8,
    attributes: { dim: { offset: 0 }, strobe: { offset: 1 }, green: { offset: 4 }, blue: { offset: 5 } },
    channelMap: [
      { channel: 1, function: 'Master Dimmer' }, { channel: 2, function: 'Strobe / Speed' },
      { channel: 3, function: 'Pan/Tilt or Mode (unresolved)' },
      { channel: 4, function: 'Yellow / Amber / White' }, { channel: 5, function: 'Green' },
      { channel: 6, function: 'Blue' }, { channel: 7, function: 'Blue (second blue slot)' },
      { channel: 8, function: 'Not visible in source screenshot' },
    ],
    notes: 'The final channel at DMX 385 was not visible in the supplied source. It is intentionally left unmapped.',
  }),
];

export const PROFILE_ATTRIBUTES = new Set(['dim', 'pan', 'tilt', 'red', 'green', 'blue', 'white', 'amber', 'uv', 'shutter', 'strobe', 'zoom', 'focus', 'gobo', 'prism', 'cyan', 'magenta', 'yellow', 'colorWheel', 'colorMacro', 'iris', 'frost', 'goboRotation', 'goboShake', 'prismRotation', 'panSpeed', 'tiltSpeed', 'movementSpeed', 'macro', 'lampControl', 'reset', 'custom']);
const isProfileAttribute = name => PROFILE_ATTRIBUTES.has(name) || /^pixel\d+(Red|Green|Blue|White|Amber|Uv)$/.test(name);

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
    if (!isProfileAttribute(name)) errors.push(`Unsupported attribute: ${name}`);
    if (!mapping || typeof mapping !== 'object') { errors.push(`${name}: mapping must be an object`); continue; }
    if (!Number.isInteger(mapping.offset) || mapping.offset < 0 || mapping.offset >= profile.channels) errors.push(`${name}: offset must be an integer inside the channel footprint`);
    for (const key of ['offset', 'fineOffset']) {
      if (mapping[key] === undefined || mapping[key] === null) continue;
      if (!Number.isInteger(mapping[key]) || mapping[key] < 0 || mapping[key] >= profile.channels) errors.push(`${name}: ${key} must be inside the channel footprint`);
      else if (occupied.has(mapping[key])) errors.push(`Channel offset ${mapping[key]} is assigned more than once`);
      else occupied.add(mapping[key]);
    }
    if (mapping.resolution !== undefined && ![8, 16].includes(mapping.resolution)) errors.push(`${name}: resolution must be 8 or 16 bit`);
    if (mapping.valueMap !== undefined && !Array.isArray(mapping.valueMap)) errors.push(`${name}: valueMap must be an array`);
    if (mapping.resolution === 16 && (!Number.isInteger(mapping.fineOffset) || mapping.fineOffset < 0 || mapping.fineOffset >= profile.channels)) errors.push(`${name}: 16-bit attributes need a valid fineOffset inside the channel footprint`);
    if (mapping.resolution !== undefined && mapping.resolution !== 16 && mapping.fineOffset !== undefined) errors.push(`${name}: fineOffset is only valid for 16-bit attributes`);
    if (mapping.defaultValue !== undefined && (!Number.isFinite(Number(mapping.defaultValue)) || Number(mapping.defaultValue) < 0 || Number(mapping.defaultValue) > (mapping.resolution === 16 ? 65535 : 255))) errors.push(`${name}: defaultValue is outside its resolution`);
    for (const range of Array.isArray(mapping.valueMap) ? mapping.valueMap : []) if (!range || typeof range.value !== 'string' || !range.value.trim() || !Number.isInteger(range.from) || !Number.isInteger(range.to) || range.from < 0 || range.to < range.from || range.to > (mapping.resolution === 16 ? 65535 : 255)) errors.push(`${name}: valueMap entries need a label and valid DMX range`);
  }
  if (profile.segments !== undefined && !Array.isArray(profile.segments)) errors.push('Profile segments must be an array');
  const segmentIds = new Set();
  for (const segment of Array.isArray(profile.segments) ? profile.segments : []) {
    if (!segment || typeof segment !== 'object' || Array.isArray(segment)) { errors.push('A repeated segment definition must be an object'); continue; }
    if (typeof segment.id !== 'string' || !/^[a-z][a-z0-9_-]{0,31}$/i.test(segment.id) || segmentIds.has(segment.id)) errors.push('Repeated segment IDs must be unique safe names');
    segmentIds.add(segment.id);
    if (!Number.isInteger(segment.count) || segment.count < 1 || segment.count > 64) errors.push(`Segment ${segment.id || ''}: count must be 1–64`);
    if (!Number.isInteger(segment.startOffset) || segment.startOffset < 0 || segment.startOffset >= profile.channels) errors.push(`Segment ${segment.id || ''}: startOffset is outside the profile`);
    if (!Number.isInteger(segment.stride) || segment.stride < 1 || segment.stride > 512) errors.push(`Segment ${segment.id || ''}: stride must be 1–512`);
    if (!segment.attributes || typeof segment.attributes !== 'object' || Array.isArray(segment.attributes) || !Object.keys(segment.attributes).length) { errors.push(`Segment ${segment.id || ''}: at least one attribute offset is required`); continue; }
    for (const [attribute, relativeOffset] of Object.entries(segment.attributes)) {
      if (!['red', 'green', 'blue', 'white', 'amber', 'uv'].includes(attribute)) errors.push(`Segment ${segment.id}: unsupported repeated attribute ${attribute}`);
      if (!Number.isInteger(relativeOffset) || relativeOffset < 0 || relativeOffset >= segment.stride) { errors.push(`Segment ${segment.id}: ${attribute} offset must be inside its stride`); continue; }
      for (let index = 0; index < segment.count; index++) {
        const offset = segment.startOffset + index * segment.stride + relativeOffset;
        if (offset < 0 || offset >= profile.channels) errors.push(`Segment ${segment.id}: repeated channel exceeds profile footprint`);
        else if (occupied.has(offset)) errors.push(`Segment ${segment.id}: channel offset ${offset} is assigned more than once`);
        else occupied.add(offset);
      }
    }
  }
  const defaultOffsets = new Set();
  for (const item of Array.isArray(profile.defaults) ? profile.defaults : []) {
    if (item && Number.isInteger(item.offset) && defaultOffsets.has(item.offset)) errors.push('Default channel offsets may only be defined once');
    if (item && Number.isInteger(item.offset)) defaultOffsets.add(item.offset);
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
  return [...GENERIC_PROFILES, ...LOCAL_SHOW_PROFILES, ...(Array.isArray(customProfiles) ? customProfiles : Object.values(customProfiles || {}))].find(profile => profile.id === profileId) || null;
}

export function profileFootprint(profileId, customProfiles = []) {
  return getProfile(profileId, customProfiles)?.channels || 0;
}
