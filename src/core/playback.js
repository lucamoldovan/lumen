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
  return { ...playback, playbacks: { ...playback.playbacks, [cue.id]: { cue: clone(cue), startedAt: now, releasedAt: null, master: Math.max(0, Math.min(100, Number(cue.master ?? 100) || 0)), momentary: cue.momentary === true, status: 'PLAYING' } } };
}

export function beginReleaseCue(playback, cueId, now = Date.now(), { releaseFrom, releaseTo } = {}) {
  const current = playback.playbacks[cueId];
  if (!current) return playback;
  const fadeOut = Math.max(0, Number(current.cue.fadeOut) || 0);
  if (!fadeOut) return releaseCue(playback, cueId);
  return { ...playback, playbacks: { ...playback.playbacks, [cueId]: { ...current, releasedAt: now, releaseFrom: releaseFrom || current.lastResolved || {}, releaseTo: releaseTo || {}, status: 'RELEASING' } } };
}

export function releaseCue(playback, cueId) {
  const playbacks = { ...playback.playbacks };
  delete playbacks[cueId];
  return { ...playback, playbacks };
}

const clamp01 = value => Math.max(0, Math.min(1, value));
const RELEASE_DEFAULTS = { dim: 0, pan: 128, tilt: 128, color: '#ffffff', red: 0, green: 0, blue: 0, white: 0, amber: 0, uv: 0, gobo: 'Open', beam: 'Open', shutter: 'Open', prism: 'Open', strobe: 0, zoom: 0, focus: 0 };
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

export function resolvePlaybackFrame(baseFixtures, playbackState, now = Date.now()) {
  const active = Object.values(playbackState.playbacks || {})
    .filter(item => item.status === 'PLAYING' || item.status === 'RELEASING')
    .sort((a, b) => a.startedAt - b.startedAt);
  const baseById = new Map(baseFixtures.map(fixture => [String(fixture.id), fixture]));
  const byId = new Map(baseFixtures.map(fixture => [String(fixture.id), { ...fixture }]));
  const resolvedByCue = {};
  const completed = [];
  for (const item of active) {
    const cue = item.cue || {};
    const fadeInMs = Math.max(0, Number(cue.fadeIn) || 0) * 1000;
    const delayMs = Math.max(0, Number(cue.delay) || 0) * 1000;
    const fadeProgress = fadeInMs === 0 ? 1 : clamp01((now - item.startedAt - delayMs) / fadeInMs);
    const releaseDuration = Math.max(0, Number(cue.fadeOut) || 0) * 1000;
    const releaseProgress = item.status === 'RELEASING'
      ? (releaseDuration === 0 ? 1 : clamp01((now - item.releasedAt) / releaseDuration))
      : 0;
    const cueValues = {};
    for (const [fixtureId, values] of Object.entries(cue.fixtureValues || {})) {
      const fixture = byId.get(String(fixtureId));
      if (!fixture) continue;
      const base = baseById.get(String(fixtureId)) || fixture;
      for (const [attribute, target] of Object.entries(values || {})) {
        const previous = item.lastResolved?.[fixtureId]?.[attribute];
        const from = item.status === 'RELEASING'
          ? (item.releaseFrom?.[fixtureId]?.[attribute] ?? previous ?? item.cue.startValues?.[fixtureId]?.[attribute] ?? target)
          : (item.cue.startValues?.[fixtureId]?.[attribute] ?? base[attribute] ?? RELEASE_DEFAULTS[attribute] ?? target);
        const destination = item.status === 'RELEASING' ? (item.releaseTo?.[fixtureId]?.[attribute] ?? base[attribute] ?? RELEASE_DEFAULTS[attribute] ?? 0) : target;
        const progress = item.status === 'RELEASING' ? releaseProgress : fadeProgress;
        let value = interpolateValue(from, destination, progress);
        if (attribute === 'dim' && item.status !== 'RELEASING') value = cue.momentary && String(cue.flashMode || '').toUpperCase() === 'FLASH' ? Number(item.master ?? 100) : Number(value) * Math.max(0, Math.min(100, Number(item.master ?? 100))) / 100;
        cueValues[fixtureId] ||= {};
        cueValues[fixtureId][attribute] = value;
        if (attribute === 'dim') {
          fixture.dim = String(cue.priority || PLAYBACK_PRIORITY.LTP).toUpperCase() === PLAYBACK_PRIORITY.HTP
            ? Math.max(Number(fixture.dim) || 0, Number(value) || 0)
            : Number(value) || 0;
        }
        else fixture[attribute] = value;
      }
    }
    resolvedByCue[item.cue.id] = cueValues;
    if (item.status === 'RELEASING' && releaseProgress >= 1) completed.push(item.cue.id);
  }
  return { fixtures: [...byId.values()], resolvedByCue, completed };
}

export function resolvePlayback(baseFixtures, playbackState, now = Date.now()) {
  return resolvePlaybackFrame(baseFixtures, playbackState, now).fixtures;
}

export function advancePlayback(baseFixtures, playbackState, now = Date.now()) {
  const frame = resolvePlaybackFrame(baseFixtures, playbackState, now);
  const completed = new Set(frame.completed);
  const playbacks = {};
  for (const [id, item] of Object.entries(playbackState.playbacks || {})) {
    if (completed.has(id)) continue;
    playbacks[id] = { ...item, lastResolved: frame.resolvedByCue[item.cue?.id] || item.lastResolved || {} };
  }
  return { fixtures: frame.fixtures, playback: { ...playbackState, playbacks } };
}

export function setPlaybackMaster(playback, cueId, value) {
  const current = playback.playbacks?.[cueId];
  if (!current) return playback;
  const master = Math.max(0, Math.min(100, Number(value) || 0));
  return { ...playback, playbacks: { ...playback.playbacks, [cueId]: { ...current, master } } };
}

export function trackCueSnapshots(cues) {
  const tracked = [];
  let previous = {};
  for (const cue of cues || []) {
    const snapshot = {};
    if (cue.track !== false) for (const [fixtureId, values] of Object.entries(previous)) snapshot[fixtureId] = { ...values };
    for (const [fixtureId, values] of Object.entries(cue.fixtureValues || {})) {
      snapshot[fixtureId] ||= {};
      Object.assign(snapshot[fixtureId], values);
    }
    tracked.push({ ...cue, trackedValues: clone(snapshot) });
    previous = snapshot;
  }
  return tracked;
}

export function mergeCueValues(baseFixtures, fixtureValues, { priority = 'LTP', flashMode = 'HTP', master = 100, momentary = false } = {}) {
  const baseById = new Map((baseFixtures || []).map(fixture => [String(fixture.id), fixture]));
  const mergeMode = momentary ? flashMode : priority;
  const level = Math.max(0, Math.min(100, Number(master) || 0));
  return Object.fromEntries(Object.entries(fixtureValues || {}).map(([id, attributes]) => {
    const values = { ...(attributes || {}) };
    if (values.dim !== undefined) {
      let dim = Math.max(0, Math.min(100, Number(values.dim) || 0)) * level / 100;
      if (momentary && mergeMode === 'FLASH') dim = level;
      else if (mergeMode === 'HTP') dim = Math.max(Number(baseById.get(String(id))?.dim) || 0, dim);
      values.dim = dim;
    }
    return [String(id), values];
  }));
}
