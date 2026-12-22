export const PLAYBACK_PRIORITY = { HTP: 'HTP', LTP: 'LTP' };

export function createPlaybackState() {
  return { playbacks: {}, nextId: 1, clock: 0 };
}

export function createCue(name, fixtureValues, options = {}) {
  return {
    id: options.id || `cue-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || 'New Cue',
    fixtureValues: structuredCloneSafe(fixtureValues || {}),
    fadeIn: Math.max(0, Number(options.fadeIn) || 0),
    fadeOut: Math.max(0, Number(options.fadeOut) || 0),
    delay: Math.max(0, Number(options.delay) || 0),
    priority: options.priority || 'LTP',
    status: 'READY',
  };
}

export function recallCue(playback, cue, now = Date.now()) {
  return { ...playback, playbacks: { ...playback.playbacks, [cue.id]: { cue, startedAt: now, status: 'PLAYING' } } };
}

export function releaseCue(playback, cueId) {
  const playbacks = { ...playback.playbacks };
  delete playbacks[cueId];
  return { ...playback, playbacks };
}

export function resolvePlayback(baseFixtures, playbackState) {
  const active = Object.values(playbackState.playbacks || {}).filter(item => item.status === 'PLAYING');
  const byId = new Map(baseFixtures.map(fixture => [String(fixture.id), { ...fixture }]));
  const ltpOrder = active.sort((a, b) => a.startedAt - b.startedAt);
  for (const item of ltpOrder) {
    for (const [fixtureId, values] of Object.entries(item.cue.fixtureValues || {})) {
      const fixture = byId.get(String(fixtureId));
      if (!fixture) continue;
      for (const [attribute, value] of Object.entries(values)) {
        if (attribute === 'dim') fixture.dim = Math.max(Number(fixture.dim) || 0, Number(value) || 0);
        else fixture[attribute] = value;
      }
    }
  }
  return [...byId.values()];
}

function structuredCloneSafe(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
}
