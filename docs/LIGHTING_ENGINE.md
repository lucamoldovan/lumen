# LUMEN Lighting Engine

## Runtime ownership

`src/core/engine.js` contains the framework-independent `LumenEngine`. The console creates one engine instance for the lifetime of the App component. UI actions update the engine through its facade methods; React state is a display mirror of engine snapshots.

The engine owns:
- Base fixture state and custom fixture profiles.
- Programmer values, including undo/redo history.
- Playback state for recalled cues.
- Grand Master level.
- Resolved live fixture values and DMX composition.

## Live frame flow

1. Patch/profile changes update the engine's base fixtures and profile registry.
2. Programmer edits update the engine's programmer state.
3. Cue recall/release updates the engine playback state. Fade-in and fade-out interpolation run in `playback.js`, driven by `LumenEngine.tick()`.
4. Playback is resolved against base fixture values; programmer values are merged last and therefore retain programmer priority.
5. `LumenEngine.compose({ requireOperatorConfirmation: true })` encodes fixture personalities into 512-slot universes and applies Grand Master.
6. The output bridge receives the resulting DMX preview frames; physical output remains separately gated by the bridge arm/blackout safety controls.

The app's timeline remains responsible for scheduling cue starts and cue delay timers. Once a cue is recalled, the engine owns its runtime fade, playback master, merge and release behavior.

## State and persistence

- React mirrors the engine's current fixture/programmer/master snapshot for rendering.
- Fixture/profile/programmer mutations must go through the engine facade wrappers in `App.jsx`; do not update the mirror state directly.
- Show files persist base fixture state and cue definitions, not transient in-progress playback frames.
- Playback snapshots are resolved at runtime and are not written back into the base patch during each animation frame.

## Core API

- `setFixtures(fixtures)` and `setProfiles(profiles)` replace base patch/profile state and invalidate cached resolved frames.
- `setProgrammerValue(ids, attribute, value)`, `clearProgrammer(ids?)`, `undo()`, and `redo()` manage programmer state.
- `recall(cue)`, `setPlaybackMaster(cueId, value)`, `release(cueId)`, `stopAllPlayback()`, and `tick(now?)` manage cue playback.
- `setMaster(value)` sets Grand Master.
- `compose({ requireOperatorConfirmation })` returns encoded universes and warnings.

## Safety boundary

The engine produces a software DMX frame; it does not arm a physical transport. The local bridge independently validates routes, requires explicit operator confirmation, enforces blackout/watchdog behavior, and owns Art-Net/sACN/USB transmission. Opening a USB serial port is not proof of a valid DMX waveform.
