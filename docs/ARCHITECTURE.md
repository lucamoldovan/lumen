# LUMEN application architecture

## Overview

LUMEN is a single lighting-control application with a browser-based front end and supporting local runtime components.

- **Browser console:** React 19 and Vite. Owns the operator interface, patch/show state, programmer, playback resolution and universe-frame composition.
- **Core engine:** framework-independent ES modules in `src/core`. Contains fixture models, show validation, programming/playback logic, DMX composition and protocol encoders.
- **Local runtime:** Node.js processes in `local/` and `bridge/`. Provides the machine-level network and serial boundary required for physical output.

The local output service is an internal LUMEN component. It is not a second console or separate user-facing product.

## Runtime boundaries

A browser page cannot open arbitrary UDP sockets or directly drive a local USB serial adapter. The browser therefore composes the final 512-slot universe frames and sends them to the local service over an authenticated WebSocket bound to loopback.

The local service validates control messages and output routes, owns the network output clock, and transmits Art-Net or sACN datagrams. LUMEN fixture universes are one-based; Art-Net Port-Addresses are zero-based, so LUMEN Universe 1 is encoded as Port-Address 0. sACN universes remain one-based. The one-command launcher in `local/server.mjs` starts the Vite console and local output service together, injects a per-session secret into the local console, and coordinates shutdown.

The hosted Vercel front end is a preview/deployment of the browser UI. It does not run on the visitor's computer and cannot provide that visitor's local UDP or USB hardware access.

## Data flow

```text
Patch + Show Data
      |
      v
Fixture Profiles ---> Programmer Buffer ---> Playback Resolver
      |                       |                       |
      +-----------------------+-----------------------+
                              |
                              v
                      DMX Universe Builder
                              |
                      Grand Master / Safety
                              |
                    Art-Net or sACN Encoder
                              |
                    Authenticated Loopback WS
                              |
                      LUMEN Local Runtime
                              |
                         UDP Output
                              |
                       Ethernet DMX Node
                              |
                            DMX512
                              |
                           Fixtures
```

## Source layout

| Path | Responsibility |
|---|---|
| `src/App.jsx` | Main console application and workspace interactions (being decomposed into focused modules) |
| `src/hooks/useDesktopUpdater.js` | Electron updater status subscription, action lifecycle and UI-facing state |
| `src/data/showDefaults.js` | Default fixture patch and starter show data |
| `src/components/SceneGlyph.jsx` | Reusable scene-pool icon renderer |
| `src/components/PhaserWaveform.jsx` | Engine-matched waveform and value preview for LIVE phaser modulation |
| `src/styles/app.css` | Console workspace styling and shared visual system |
| `src/core/engine.js` | Framework-independent engine facade for programmer, playback, state snapshots and DMX composition |
| `src/core/fixtureProfiles.js` | Fixture personality schema, built-in profiles and validation |
| `src/core/programmer.js` | Attribute-level programmer buffer and undo/redo primitives |
| `src/core/dmxEngine.js` | Fixture channel encoding, 512-slot universe composition and Grand Master |
| `src/core/playback.js` | Cue snapshots, playback recall/release and HTP/LTP resolution |
| `src/core/commands.js` | Supported console command parsing |
| `src/core/showStorage.js` | Versioned show snapshots, validation and JSON import/export |
| `src/core/protocols.js` | Art-Net/sACN packet encoders and authenticated local bridge client |
| `src/core/outputSafety.js` | Output route validation and safety gates |
| `src/core/desktopUpdater.js` | Framework-independent updater status defaults and error-state shaping |
| `src/core/phaser.js` | Waveform, step, rate and phase-spread primitives |
| `src/core/oflImport.js` | Open Fixture Library personality conversion |
| `src/core/midi.js` | Web MIDI input parsing and command mappings |
| `src/core/osc.js` | OSC packet parsing and command mappings |
| `src/core/mvr.js` | MVR patch/layout import and export |
| `src/core/rdm.js` | Art-Net RDM Table-of-Devices codecs |
| `local/server.mjs` | Starts the browser console and local output service as one runtime |
| `bridge/server.mjs` | Authenticated local WebSocket, UDP output, OSC listener and Art-Net discovery |
| `bridge/opendmx-worker.ps1` | Experimental Windows FTDI VCP serial worker |
| `tests/` | Node.js automated tests |

## Show data

Show snapshots are versioned and include the patch and supported programming data: fixtures, scenes, cues/tracks, attribute presets, phasers, MIDI/OSC mappings, busking presets, manual busking columns and output configuration.

Browser autosave is an origin-specific convenience cache, not a backup. Portable show files use JSON and are validated before import. Export a show file and retain a separate backup before significant patch or profile changes.

## Programmer and playback semantics

The programmer buffer is attribute-selective. A fixture can have a dimmer value in the programmer without implicitly storing its colour, position or beam attributes. Clearing the programmer removes temporary programmer data; it does not silently revert the current look.

Cue snapshots hold per-fixture attribute values. The resolver applies HTP to dimmer values and LTP ordering to non-intensity attributes. Cue fade/release interpolation, tracking snapshots and playback intensity controls exist, but advanced cue parts, independent executor priorities, multiple complete playback stacks and complex tracking exceptions remain future work.

## Fixture personalities

A profile defines a channel footprint and an explicit attribute-to-channel map. Generic development profiles and the supplied starter personalities are unverified. Manufacturer fixtures must use an exact make/model/mode personality sourced from an authoritative fixture definition before physical output is enabled.

The current 28-fixture starter patch assumes Universe 1 and provisional addresses. The actual universe assignment must be confirmed. The ten 26-channel LED bar profiles describe eight RGB segments, but independent per-segment RGB programming is not yet implemented by the encoder.

## Output safety model

- Output starts disarmed.
- The operator must explicitly confirm arming.
- The local service validates routes independently of browser-side checks.
- Network arm sends a zero frame to each enabled universe before live frames.
- Only one connected LUMEN controller may own output at a time.
- Blackout clears cached looks; Resume waits for fresh frames.
- Disarm, disconnect, shutdown and stale-frame timeout trigger zero output handling.
- A successful UDP send callback or serial write is not proof that a physical receiver accepted the signal.

A software blackout is not a replacement for venue emergency procedures or hardware fail-safe configuration.

## External control and interchange

MVR patch import/export handles fixture identities, group hierarchy, addresses and matrix-based placement. Embedded GDTF personalities, geometry and textures are not preserved. Fixture profiles must be assigned separately.

MIDI input uses the browser Web MIDI API. OSC input is received by the local service and forwarded to the browser; remote sources must be explicitly allowlisted. Art-Net RDM Table-of-Devices discovery is read-only. RDM GET/SET and RDMnet are not implemented.

- [Product vision and UX guidelines](PRODUCT_VISION_AND_UX_GUIDELINES.md) — mandatory design reference; read before every product/interface change.

## Further reading

- [DMX output architecture](DMX_OUTPUT_ARCHITECTURE.md)
- [Fixture profile format](FIXTURE_PROFILES.md)
- [Hardware commissioning](HARDWARE_COMMISSIONING.md)
- [Engineering audit](AUDIT.md)
- [Roadmap](ROADMAP.md)
