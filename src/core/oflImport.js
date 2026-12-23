const slug = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const asNumber = (value, attribute = null) => {
  if (typeof value === 'number' && Number.isFinite(value)) return attribute === 'dim' ? value * 100 / 255 : value;
  if (typeof value !== 'string') return undefined;
  const match = value.match(/^\s*(-?\d+(?:\.\d+)?)\s*(%)?\s*$/);
  if (!match) return undefined;
  const number = Number(match[1]);
  return match[2] ? (attribute === 'dim' ? number : Math.round(number * 2.55)) : (attribute === 'dim' ? number * 100 / 255 : number);
};
function mappedAttribute(channel) {
  const capability = channel?.capability || channel?.capabilities?.[0] || {};
  const type = capability.type;
  if (type === 'Intensity') return 'dim';
  if (type === 'Pan') return 'pan';
  if (type === 'Tilt') return 'tilt';
  if (type === 'Zoom') return 'zoom';
  if (type === 'Focus') return 'focus';
  if (type === 'ColorIntensity') {
    const color = String(capability.color || '').toLowerCase();
    return ({ red: 'red', green: 'green', blue: 'blue', white: 'white', amber: 'amber', uv: 'uv' })[color] || null;
  }
  if (type === 'ShutterStrobe') return 'shutter';
  if (type === 'Gobo') return 'gobo';
  if (type === 'Prism') return 'prism';
  return null;
}
export function convertOflFixtureToProfiles(fixture, options = {}) {
  if (!fixture || typeof fixture !== 'object' || !fixture.availableChannels || !Array.isArray(fixture.modes)) throw new TypeError('Not a valid Open Fixture Library fixture JSON');
  const manufacturer = options.manufacturer || fixture.manufacturer || options.manufacturerKey || 'Open Fixture Library';
  const manufacturerKey = options.manufacturerKey || slug(manufacturer);
  const fixtureKey = options.fixtureKey || slug(fixture.shortName || fixture.name);
  const output = [];
  for (const mode of fixture.modes) {
    if (!Array.isArray(mode.channels) || !mode.channels.length || mode.channels.length > 512) continue;
    const attributes = {}, defaults = [], channelNames = [...mode.channels];
    const aliases = new Map();
    for (const [channelName, channel] of Object.entries(fixture.availableChannels)) {
      for (const alias of channel.fineChannelAliases || []) aliases.set(alias, channelName);
    }
    for (let offset = 0; offset < channelNames.length; offset++) {
      const name = channelNames[offset], channel = fixture.availableChannels[name] || {};
      const attribute = mappedAttribute(channel);
      const defaultValue = asNumber(channel.defaultValue, attribute);
      const coarseName = aliases.get(name);
      if (coarseName && attributes[mappedAttribute(fixture.availableChannels[coarseName])] ) {
        const attribute = mappedAttribute(fixture.availableChannels[coarseName]);
        attributes[attribute].fineOffset = offset;
        attributes[attribute].resolution = 16;
        if (attributes[attribute].defaultValue !== undefined) attributes[attribute].defaultValue = Math.round(attributes[attribute].defaultValue * 257);
        continue;
      }
      if (attribute && !attributes[attribute]) {
        const capabilities = channel.capabilities || (channel.capability ? [channel.capability] : []);
        const valueMap = capabilities.map(capability => { const range = capability.dmxRange; const from = Array.isArray(range) ? Number(range[0]) : Number(range?.start); const to = Array.isArray(range) ? Number(range[1]) : Number(range?.end); return { value: String(capability.name || capability.shutterEffect || capability.effectPreset || capability.effectName || capability.type || '').trim(), from, to }; }).filter(item => item.value && Number.isInteger(item.from) && Number.isInteger(item.to) && item.from >= 0 && item.to >= item.from && item.to <= 255);
        attributes[attribute] = { offset, resolution: 8, ...(defaultValue === undefined ? {} : { defaultValue }), ...(valueMap.length ? { valueMap } : {}) };
      } else if (defaultValue !== undefined) defaults.push({ offset, value: Math.max(0, Math.min(255, Math.round(defaultValue))) });
    }
    for (const mapping of Object.values(attributes)) {
      if (mapping.resolution === 16 && !Number.isInteger(mapping.fineOffset)) mapping.resolution = 8;
    }
    if (!Object.keys(attributes).length) continue;
    const modeSlug = slug(mode.shortName || mode.name || 'mode').slice(0, 12);
    output.push({
      id: 'custom-' + slug(manufacturerKey).slice(0, 12) + '-' + slug(fixtureKey).slice(0, 24) + '-' + modeSlug,
      manufacturer,
      name: fixture.name || fixture.shortName || fixtureKey,
      mode: mode.name || mode.shortName || 'Default',
      channels: mode.channels.length,
      verified: false,
      source: 'Open Fixture Library',
      sourceUrl: options.oflUrl || fixture.oflURL || '',
      channelNames,
      defaults,
      attributes,
    });
  }
  if (!output.length) throw new TypeError('No supported DMX modes with encodable attributes were found');
  return output;
}
