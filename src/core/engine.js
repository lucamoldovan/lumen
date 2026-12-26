import { buildDmxUniverses, applyGrandMaster } from './dmxEngine.js';
import { createProgrammer, setProgrammerValue, clearProgrammer, undoProgrammer, redoProgrammer, mergeProgrammerIntoFixtures } from './programmer.js';
import { createPlaybackState, recallCue, beginReleaseCue, advancePlayback } from './playback.js';

/**
 * Framework-independent state owner for the LUMEN lighting engine.
 * UI layers subscribe to snapshots and dispatch intent; they do not own
 * programmer, playback, or DMX composition state.
 */
export class LumenEngine {
  constructor({ fixtures = [], profiles = [], master = 100, now = () => Date.now() } = {}) {
    this.now = now;
    this.listeners = new Set();
    this.state = {
      fixtures: structuredClone(fixtures),
      profiles: structuredClone(profiles),
      programmer: createProgrammer(),
      playback: createPlaybackState(),
      master: Math.max(0, Math.min(100, Number(master) || 0)),
      revision: 0
    };
  }

  getSnapshot() {
    return {
      ...this.state,
      fixtures: structuredClone(this.state.fixtures),
      profiles: structuredClone(this.state.profiles),
      programmer: structuredClone(this.state.programmer),
      playback: structuredClone(this.state.playback),
      ...(this.state.resolvedFixtures ? { resolvedFixtures: structuredClone(this.state.resolvedFixtures) } : {})
    };
  }

  subscribe(listener) {
    if (typeof listener !== 'function') throw new TypeError('Engine subscriber must be a function');
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  commit(patch) {
    this.state = { ...this.state, ...patch, revision: this.state.revision + 1 };
    const snapshot = this.getSnapshot();
    for (const listener of this.listeners) listener(snapshot);
    return snapshot;
  }

  setFixtures(fixtures) {
    if (!Array.isArray(fixtures)) throw new TypeError('Fixtures must be an array');
    return this.commit({ fixtures: structuredClone(fixtures), resolvedFixtures: undefined });
  }

  setProfiles(profiles) {
    if (!Array.isArray(profiles)) throw new TypeError('Profiles must be an array');
    return this.commit({ profiles: structuredClone(profiles), resolvedFixtures: undefined });
  }

  setProgrammer(programmer) {
    if (!programmer || typeof programmer !== 'object' || Array.isArray(programmer)) throw new TypeError('Programmer state must be an object');
    return this.commit({ programmer: structuredClone(programmer), resolvedFixtures: undefined });
  }

  setMaster(value) {
    const master = Number(value);
    if (!Number.isFinite(master)) throw new TypeError('Grand Master must be a finite number');
    return this.commit({ master: Math.max(0, Math.min(100, master)) });
  }

  setProgrammerValue(fixtureIds, attribute, value) {
    return this.commit({ programmer: setProgrammerValue(this.state.programmer, fixtureIds, attribute, value), resolvedFixtures: undefined });
  }

  clearProgrammer(fixtureIds = null) {
    return this.commit({ programmer: clearProgrammer(this.state.programmer, fixtureIds), resolvedFixtures: undefined });
  }

  undo() {
    return this.commit({ programmer: undoProgrammer(this.state.programmer), resolvedFixtures: undefined });
  }

  redo() {
    return this.commit({ programmer: redoProgrammer(this.state.programmer), resolvedFixtures: undefined });
  }

  recall(cue) {
    if (!cue || !cue.id) throw new TypeError('A cue with an ID is required');
    const now = this.now();
    const hasActivePlayback = Object.keys(this.state.playback.playbacks || {}).length > 0;
    const frame = hasActivePlayback
      ? advancePlayback(this.state.fixtures, this.state.playback, now)
      : { fixtures: this.state.fixtures, playback: this.state.playback };
    const current = mergeProgrammerIntoFixtures(frame.fixtures, this.state.programmer);
    const startValues = Object.fromEntries(current.map(fixture => [String(fixture.id), structuredClone(fixture)]));
    return this.commit({ playback: recallCue(frame.playback, { ...cue, startValues }, now), resolvedFixtures: undefined });
  }

  setPlaybackMaster(cueId, value) {
    const current = this.state.playback.playbacks?.[cueId];
    if (!current) return this.getSnapshot();
    const master = Math.max(0, Math.min(100, Number(value) || 0));
    return this.commit({
      playback: {
        ...this.state.playback,
        playbacks: { ...this.state.playback.playbacks, [cueId]: { ...current, master } },
      },
      resolvedFixtures: undefined,
    });
  }

  release(cueId) {
    const now = this.now();
    const currentFrame = advancePlayback(this.state.fixtures, this.state.playback, now);
    const remaining = { ...currentFrame.playback, playbacks: { ...currentFrame.playback.playbacks } };
    delete remaining.playbacks[cueId];
    const remainingFrame = advancePlayback(this.state.fixtures, remaining, now);
    const releaseTo = Object.fromEntries(mergeProgrammerIntoFixtures(remainingFrame.fixtures, this.state.programmer)
      .map(fixture => [String(fixture.id), structuredClone(fixture)]));
    return this.commit({
      playback: beginReleaseCue(currentFrame.playback, cueId, now, { releaseTo }),
      resolvedFixtures: undefined,
    });
  }

  stopAllPlayback() {
    return this.commit({ playback: createPlaybackState(), resolvedFixtures: undefined });
  }

  tick(now = this.now()) {
    const frame = advancePlayback(this.state.fixtures, this.state.playback, now);
    const resolvedFixtures = mergeProgrammerIntoFixtures(frame.fixtures, this.state.programmer);
    return this.commit({ playback: frame.playback, resolvedFixtures });
  }

  compose({ requireOperatorConfirmation = false } = {}) {
    let fixtures = this.state.resolvedFixtures;
    if (!fixtures) {
      const activePlayback = Object.keys(this.state.playback.playbacks || {}).length > 0;
      const playbackFixtures = activePlayback
        ? advancePlayback(this.state.fixtures, this.state.playback, this.now()).fixtures
        : this.state.fixtures;
      fixtures = mergeProgrammerIntoFixtures(playbackFixtures, this.state.programmer);
    }
    const result = buildDmxUniverses(fixtures, this.state.profiles, { requireOperatorConfirmation });
    return { ...result, universes: applyGrandMaster(result.universes, this.state.master) };
  }
}
