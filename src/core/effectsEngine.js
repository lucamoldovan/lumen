const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

export const EFFECT_TYPES = Object.freeze(['DIMMER_WAVE', 'CHASE', 'PIXEL_WAVE', 'PIXEL_CHASE', 'RAINBOW', 'PULSE', 'STROBE']);
export const EFFECT_ATTRIBUTES = Object.freeze(['dim', 'red', 'green', 'blue', 'white', 'color', 'pan', 'tilt', 'zoom', 'focus']);

export function createEffect(options = {}) {
  const type = EFFECT_TYPES.includes(options.type) ? options.type : 'CHASE';
  return {
    id: options.id || `effect-${Date.now()}`,
    name: options.name || type.replaceAll('_', ' '),
    type,
    attribute: EFFECT_ATTRIBUTES.includes(options.attribute) ? options.attribute : 'dim',
    low: clamp(options.low ?? 0, 0, 255),
    high: clamp(options.high ?? 100, 0, 255),
    rate: clamp(options.rate ?? 1, 0.01, 60),
    width: clamp(options.width ?? 1, 0.01, 1),
    direction: options.direction === 'reverse' ? 'reverse' : 'forward',
    grouping: Math.max(1, Math.min(64, Math.floor(Number(options.grouping) || 1))),
    phase: clamp(options.phase ?? 0, 0, 1),
    pixelCount: Math.max(1, Math.min(512, Math.floor(Number(options.pixelCount) || 16))),
    enabled: options.enabled !== false,
    fixtureIds: Array.isArray(options.fixtureIds) ? [...options.fixtureIds] : [],
  };
}

export function validateEffect(effect) {
  if (!effect || typeof effect !== 'object' || Array.isArray(effect)) return ['Effect must be an object'];
  const errors = [];
  if (!EFFECT_TYPES.includes(effect.type)) errors.push('Unsupported effect type');
  if (!EFFECT_ATTRIBUTES.includes(effect.attribute)) errors.push('Unsupported effect attribute');
  if (!Number.isFinite(Number(effect.rate)) || Number(effect.rate) <= 0 || Number(effect.rate) > 60) errors.push('Rate must be between 0 and 60 Hz');
  if (!Number.isInteger(effect.grouping) || effect.grouping < 1 || effect.grouping > 64) errors.push('Grouping must be 1–64');
  if (!Number.isInteger(effect.pixelCount) || effect.pixelCount < 1 || effect.pixelCount > 512) errors.push('Pixel count must be 1–512');
  return errors;
}

const fract = value => ((value % 1) + 1) % 1;
export function evaluateEffect(effect, elapsedSeconds, fixtureIndex = 0, fixtureCount = 1, pixelIndex = null) {
  if (!effect?.enabled) return effect?.low ?? 0;
  const count = Math.max(1, fixtureCount);
  const index = effect.direction === 'reverse' ? count - 1 - fixtureIndex : fixtureIndex;
  const groupPhase = Math.floor(index / Math.max(1, effect.grouping)) / Math.max(1, Math.ceil(count / effect.grouping));
  const time = elapsedSeconds * effect.rate + Number(effect.phase || 0);
  const position = fract(time - groupPhase);
  let wave = 0;
  switch (effect.type) {
    case 'CHASE':
    case 'PIXEL_CHASE': wave = position < effect.width ? 1 : 0; break;
    case 'PIXEL_WAVE': wave = (Math.sin((time - ((pixelIndex ?? fixtureIndex) / Math.max(1, effect.pixelCount))) * Math.PI * 2 - Math.PI / 2) + 1) / 2; break;
    case 'RAINBOW': wave = fract(time + (pixelIndex ?? fixtureIndex) / Math.max(1, effect.pixelCount)); break;
    case 'PULSE': wave = (Math.sin(time * Math.PI * 2) + 1) / 2; break;
    case 'STROBE': wave = position < effect.width ? 1 : 0; break;
    case 'DIMMER_WAVE': wave = (Math.sin((time - groupPhase) * Math.PI * 2) + 1) / 2; break;
    default: wave = 0;
  }
  return effect.low + (effect.high - effect.low) * clamp(wave, 0, 1);
}

export function applyEffect(fixtures, effect, startedAt, now = Date.now()) {
  const elapsed = Math.max(0, (now - startedAt) / 1000);
  const targets = new Set((effect.fixtureIds || []).map(String));
  const selected = fixtures.filter(fixture => !targets.size || targets.has(String(fixture.id)));
  const selectedIds = new Set(selected.map(fixture => String(fixture.id)));
  return fixtures.map(fixture => {
    if (!selectedIds.has(String(fixture.id))) return fixture;
    const index = selected.findIndex(item => String(item.id) === String(fixture.id));
    const value = evaluateEffect(effect, elapsed, index, selected.length);
    return { ...fixture, [effect.attribute]: value };
  });
}
