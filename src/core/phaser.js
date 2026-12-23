const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));

export function createPhaser(options = {}) {
  const steps = Math.max(1, Math.min(64, Math.floor(Number(options.steps) || 4)));
  return { id: options.id || `phaser-${Date.now()}`, name: options.name || 'New Phaser', attribute: options.attribute || 'dim', low: Number(options.low ?? 0), high: Number(options.high ?? 100), steps, rate: Math.max(0.01, Number(options.rate) || 1), phase: Number(options.phase) || 0, waveform: ['sine', 'ramp', 'triangle', 'square'].includes(options.waveform) ? options.waveform : 'sine', enabled: options.enabled !== false };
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
  const spread = fixtureCount > 1 ? fixtureIndex / fixtureCount : 0;
  const phase = (elapsedSeconds * Math.max(0.01, Number(phaser.rate) || 1) + Number(phaser.phase || 0) + spread) % 1;
  const wave = evaluateWaveform(phaser.waveform, phase);
  const steps = Math.max(1, Math.floor(Number(phaser.steps) || 1));
  const shaped = steps > 1 ? Math.min(1, Math.floor(wave * steps) / (steps - 1)) : wave;
  return Number(phaser.low) + (Number(phaser.high) - Number(phaser.low)) * clamp(shaped, 0, 1);
}
export function applyPhaser(fixtures, phaser, startedAt, now = Date.now()) {
  const elapsed = Math.max(0, (now - startedAt) / 1000);
  return fixtures.map((fixture, index) => ({ ...fixture, [phaser.attribute]: evaluatePhaser(phaser, elapsed, index, fixtures.length) }));
}
