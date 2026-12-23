const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
export const PHASER_ATTRIBUTES = new Set(['dim', 'pan', 'tilt', 'red', 'green', 'blue', 'white', 'zoom', 'focus', 'shutter', 'strobe']);
export function validatePhaser(phaser) {
  const errors = [];
  if (!phaser || typeof phaser !== 'object' || Array.isArray(phaser)) return ['Phaser must be an object'];
  if (typeof phaser.id !== 'string' || !phaser.id) errors.push('Phaser id is required');
  if (!PHASER_ATTRIBUTES.has(phaser.attribute)) errors.push('Unsupported phaser attribute');
  if (!Number.isInteger(phaser.steps) || phaser.steps < 1 || phaser.steps > 64) errors.push('Phaser steps must be 1–64');
  if (!Number.isFinite(Number(phaser.rate)) || Number(phaser.rate) <= 0 || Number(phaser.rate) > 60) errors.push('Phaser rate must be greater than 0 and no more than 60 Hz');
  const maximum = phaser.attribute === 'dim' ? 100 : 255;
  if (!Number.isFinite(Number(phaser.low)) || !Number.isFinite(Number(phaser.high)) || Number(phaser.low) < 0 || Number(phaser.high) < 0 || Number(phaser.low) > maximum || Number(phaser.high) > maximum) errors.push('Phaser range must stay within 0–' + maximum);
  if (!['sine', 'ramp', 'triangle', 'square'].includes(phaser.waveform)) errors.push('Unsupported phaser waveform');
  if (!Number.isFinite(Number(phaser.phase ?? 0)) || Number(phaser.phase ?? 0) < 0 || Number(phaser.phase ?? 0) > 1) errors.push('Phaser phase must be between 0 and 1');
  if (!Number.isFinite(Number(phaser.spread ?? 1)) || Number(phaser.spread ?? 1) < 0 || Number(phaser.spread ?? 1) > 1) errors.push('Phaser spread must be between 0 and 1');
  return errors;
}

export function createPhaser(options = {}) {
  const attribute = PHASER_ATTRIBUTES.has(options.attribute) ? options.attribute : 'dim';
  const maximum = attribute === 'dim' ? 100 : 255;
  const steps = Math.max(1, Math.min(64, Math.floor(Number(options.steps) || 4)));
  return { id: options.id || `phaser-${Date.now()}`, name: options.name || 'New Phaser', attribute, low: clamp(options.low ?? 0, 0, maximum), high: clamp(options.high ?? maximum, 0, maximum), steps, rate: Math.min(60, Math.max(0.01, Number(options.rate) || 1)), phase: clamp(options.phase ?? 0, 0, 1), spread: clamp(options.spread ?? 1, 0, 1), waveform: ['sine', 'ramp', 'triangle', 'square'].includes(options.waveform) ? options.waveform : 'sine', enabled: options.enabled !== false };
}
export function evaluateWaveform(waveform, phase) {
  const p = ((phase % 1) + 1) % 1;
  if (waveform === 'ramp') return p;
  if (waveform === 'triangle') return 1 - Math.abs(2 * p - 1);
  if (waveform === 'square') return p < 0.5 ? 1 : 0;
  return (Math.sin(p * Math.PI * 2 - Math.PI / 2) + 1) / 2;
}
export function evaluatePhaser(phaser, elapsedSeconds, fixtureIndex = 0, fixtureCount = 1) {
  if (!phaser?.enabled) return Number(phaser?.low) || 0;
  const spread = fixtureCount > 1 ? fixtureIndex / (fixtureCount - 1) : 0;
  const phase = (elapsedSeconds * Math.max(0.01, Number(phaser.rate) || 1) + Number(phaser.phase || 0) + spread * clamp(phaser.spread ?? 1, 0, 1)) % 1;
  const wave = evaluateWaveform(phaser.waveform, phase);
  const steps = Math.max(1, Math.floor(Number(phaser.steps) || 1));
  const shaped = steps > 1 ? Math.min(1, Math.floor(wave * steps) / (steps - 1)) : wave;
  return Number(phaser.low) + (Number(phaser.high) - Number(phaser.low)) * clamp(shaped, 0, 1);
}
export function applyPhaser(fixtures, phaser, startedAt, now = Date.now()) {
  const elapsed = Math.max(0, (now - startedAt) / 1000);
  return fixtures.map((fixture, index) => ({ ...fixture, [phaser.attribute]: evaluatePhaser(phaser, elapsed, index, fixtures.length) }));
}
