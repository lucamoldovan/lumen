export const PLAYBACK_PRIORITY = { HTP: 'HTP', LTP: 'LTP' };

export function createPlaybackState() {
  return { playbacks: {}, nextId: 1, clock: 0 };
}

export function createCue(name, fixtureValues, options = {}) {
  return {
    id: options.id || `cue-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || 'New Cue',
    fixtureValues: clone(fixtureValues || {}),
    fadeIn: Math.max(0, Number(options.fadeIn) || 0),
    fadeOut: Math.max(0, Number(options.fadeOut) || 0),
    delay: Math.max(0, Number(options.delay) || 0),
    priority: options.priority || 'LTP',
    status: 'READY',
  };
}

export function recallCue(playback, cue, now = Date.now()) {
  return { ...playback, playbacks: { ...playback.playbacks, [cue.id]: { cue, startedAt: now, releasedAt: null, status: 'PLAYING' } } };
}

export function beginReleaseCue(playback, cueId, now = Date.now()) {
  const current = playback.playbacks[cueId];
  if (!current) return playback;
  const fadeOut = Math.max(0, Number(current.cue.fadeOut) || 0);
  if (!fadeOut) return releaseCue(playback, cueId);
  return { ...playback, playbacks: { ...playback.playbacks, [cueId]: { ...current, releasedAt: now, releaseFrom: current.lastResolved || {}, status: 'RELEASING' } } };
}

export function releaseCue(playback, cueId) {
  const playbacks = { ...playback.playbacks };
  delete playbacks[cueId];
  return { ...playback, playbacks };
}

const clamp01 = value => Math.max(0, Math.min(1, value));
const lerp = (a, b, t) => Number(a) + (Number(b) - Number(a)) * t;
const hexToRgb = hex => {
  const match = /^#?([a-f0-9]{6})$/i.exec(String(hex || ''));
  return match ? [parseInt(match[1].slice(0, 2), 16), parseInt(match[1].slice(2, 4), 16), parseInt(match[1].slice(4, 6), 16)] : null;
};
const rgbToHex = rgb => '#' + rgb.map(value => Math.round(value).toString(16).padStart(2, '0')).join('');

function clone(value) { return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value)); }

function interpolateValue(from, to, progress) {
  if (typeof from === 'number' && typeof to === 'number') return lerp(from, to, progress);
  const a = hexToRgb(from), b = hexToRgb(to);
  if (a && b) return rgbToHex(a.map((value, index) => lerp(value, b[index], progress)));
  return progress >= 1 ? to : from;
}

export function resolvePlayback(baseFixtures, playbackState, now = Date.now()) {
  const active = Object.values(playbackState.playbacks || {}).filter(item => item.status === 'PLAYING' || item.status === 'RELEASING').sort((a, b) => a.startedAt - b.startedAt);
  const byId = new Map(baseFixtures.map(fixture => [String(fixture.id), { ...fixture }]));
  for (const item of active) {
    const cue = item.cue || {};
    const fadeIn = Math.max(0, Number(cue.fadeIn) || 0) * 1000;
    const delay = Math.max(0, Number(cue.delay) || 0) * 1000;
    const fadeProgress = fadeIn === 0 ? 1 : clamp01((now - item.startedAt - delay) / fadeIn);
    const releaseProgress = item.status === 'RELEASING' ? clamp01((now - item.releasedAt) / (Math.max(0, Number(cue.fadeOut) || 0) * 1000 || 1)) : 0;
    const resolved = {};
    for (const [fixtureId, values] of Object.entries(cue.fixtureValues || {})) {
      const fixture = byId.get(String(fixtureId));
      if (!fixture) continue;
      const base = baseFixtures.find(candidate => String(candidate.id) === String(fixtureId)) || fixture;
      for (const [attribute, target] of Object.entries(values)) {
        const from = item.status === 'RELEASING' ? (item.releaseFrom?.[fixtureId]?.[attribute] ?? target) : (fixture[attribute] ?? target);
        const destination = item.status === 'RELEASING' ? (base[attribute] ?? 0) : target;
        const progress = item.status === 'RELEASING' ? releaseProgress : fadeProgress;
        const faded = interpolateValue(from, destination, progress);
        if (attribute === 'dim') fixture.dim = Math.max(Number(fixture.dim) || 0, Number(faded) || 0);
        else fixture[attribute] = fadeProgress >= 1 || item.status === 'RELEASING' ? faded : interpolateValue(base[attribute] ?? target, target, fadeProgress);
        resolved[fixtureId] ||= {};
        resolved[fixtureId][attribute] = faded;
      }
    }
    if (item.status === 'RELEASING' && releaseProgress >= 1) continue;
    item.lastResolved = resolved;
  }
  return [...byId.values()];
}
