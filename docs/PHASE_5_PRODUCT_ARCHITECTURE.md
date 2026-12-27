# Phase 5 — product architecture and interface

Phase 5 is the product-architecture and interface workstream. Changes stay on
`work/phase-5-product-architecture-interface` until their audits and CI gates
are complete.

## Work areas

1. Decompose the React console into focused hooks and feature components while
   preserving operator workflows and output-safety boundaries.
2. Establish UI end-to-end coverage for high-value workflows: startup, patch
   editing, show save/import/export, cue playback controls, output arming gates,
   and updater interactions. Browser automation must never arm physical output.
3. Improve timeline and playback interaction without bypassing the
   framework-independent `LumenEngine`.
4. Add explicit backup and recovery workflows. Browser autosave is not a
   substitute for a portable, independently stored backup.
5. Polish the Electron desktop experience, including startup, window lifecycle,
   updater feedback, dialogs, and installer verification.

## First extraction

The desktop updater lifecycle now lives in `src/hooks/useDesktopUpdater.js`.
The hook owns status initialization, the Electron preload subscription,
unsubscription on unmount, asynchronous action state, and error presentation.
Its state-shaping helper is framework-independent and covered by node tests.
The browser preview continues to operate when the desktop preload API is absent.

## Safety and verification rules

- Keep hardware output disarmed during UI automation.
- Never let UI decomposition move UDP/serial ownership into the renderer.
- Preserve the narrow Electron preload boundary and context isolation.
- Run lint, unit tests, production build, desktop entry-point checks, and the
  Windows installer workflow before considering this phase complete.
- CI verifies software behaviour, not physical DMX waveform or fixture response.

## Remaining work

- Extract the remaining console domains into focused modules/components.
- Add a supported browser E2E runner and deterministic test fixtures.
- Expand timeline editing/playback controls and regression coverage.
- Implement portable backup, restore, and recovery verification.
- Complete desktop interaction and packaging audits.
