# LUMEN

LUMEN is a browser-based lighting-control workspace built with React and Vite. The current interface is intentionally kept as the dark console UI while the control model is being separated into reusable systems.

## Development

LUMEN is one application with one name. The local launcher starts the React console and the authenticated DMX bridge together; there is no separate user-facing bridge application. Keep the terminal open while LUMEN is running. The local launcher injects a per-session secret into the locally served console, so the console connects to its output agent automatically. Closing LUMEN shuts down the bridge, which sends blackout to armed routes.

- Node.js 22+
- `npm install`
- `npm run lumen` (start the complete local LUMEN application: console + DMX bridge in one process)
- `npm run dev:ui` (UI-only development; does not start DMX output)
- `npm run dev` (same as `npm run lumen`)
- `npm run bridge` (start the local Art-Net/sACN bridge)
- `npm test`
- `npm run build`

Vercel remains the web preview/deployment target. A browser deployment is not itself a local DMX transmitter.

## Current core modules

| Module | Responsibility |
|---|---|
| `src/core/fixtureProfiles.js` | Fixture profile schema, generic starter profiles and validation |
| `src/core/programmer.js` | Attribute-level programmer buffer, clear, undo and redo primitives |
| `src/core/dmxEngine.js` | 512-slot universe composition, fixture encoding and Grand Master dimmer scaling |
| `src/core/playback.js` | Cue snapshots, playback recall/release and HTP dimmer resolution |
| `src/core/commands.js` | Console command parsing |
| `src/core/showStorage.js` | Versioned show snapshots, validation, browser save/load and JSON import/export, including custom fixture groups |
| `src/core/protocols.js` | ArtDmx and sACN packet encoders plus authenticated WebSocket client |
| `src/core/outputSafety.js` | Route validation, explicit operator arming, blackout and fail-safe frame gating |
| `src/core/phaser.js` | Configurable waveform, steps, rate and phase-spread engine |
| `src/core/oflImport.js` | Open Fixture Library mode conversion to LUMEN personalities |
| `src/core/midi.js` | Web MIDI input parsing and learnable console-command mappings |
| `src/core/osc.js` | OSC message/bundle parser and address-to-command mappings |
| `src/core/mvr.js` | MVR ZIP scene-description patch/layout import and export |
| `src/core/rdm.js` | Art-Net RDM Table-of-Devices request and response codecs |
| `bridge/server.mjs` | Authenticated loopback WebSocket-to-UDP Art-Net/sACN bridge, allowlisted OSC listener and Art-Net RDM discovery |

## Fixture profiles

Custom LUMEN JSON personalities and Open Fixture Library JSON personalities can be imported in the Patch fixture library. OFL import creates a separate LUMEN profile for each mode and preserves coarse/fine pan/tilt mapping plus default channel values. OFL data is community-maintained, not a manufacturer certification; imported profiles remain unverified until checked against the exact fixture manual and mode.

## Local DMX service

Start the complete local application with `npm run lumen`. This launches the LUMEN console at `http://127.0.0.1:5173` and the internal DMX network service in the same process. The service is an implementation detail of LUMEN, not a second application. The local console authenticates to it automatically; no token needs to be copied.

## Local DMX output agent

The output agent is an internal service started and stopped by the single LUMEN launcher. Its authenticated WebSocket control endpoint binds to loopback (`127.0.0.1`); its Art-Net and sACN UDP sockets bind to the machine's network interfaces on the protocol-standard ports so lighting nodes can receive DMX and return Art-Net RDM discovery data. The browser produces universe frames; the agent owns the 40 Hz network output clock. It primes enabled universes with zero on arm, clears cached looks on blackout, and requires fresh frames after resume. The launcher creates a cryptographically random per-session token and injects it into the local console. Start LUMEN with `npm run lumen`; the Output workspace connects automatically. The standalone `npm run bridge` command is intended for development and requires `LUMEN_BRIDGE_TOKEN` to be set manually. Keep the token private. The default browser origins are local Vite (`localhost:5173` and `127.0.0.1:5173`). A hosted HTTPS page may be restricted by browser loopback/WebSocket security policy; use the local LUMEN launcher for real DMX output. The bridge itself is loopback-only and does not provide a remote WSS endpoint.

The bridge binds the protocol-standard Art-Net UDP 6454 and sACN UDP 5568 ports, sends DMX frames, receives ArtTodData and sends ArtTodRequest from the computer running the service. The automated bridge integration test exercises authenticated WebSocket control, Art-Net and sACN UDP frame forwarding, blackout, watchdog zeroing, resume and Art-Net node discovery. It does not discover network interfaces, USB-DMX hardware or fixture personalities. The web app's network-interface selector is informational; OS routing determines the outgoing interface. Real hardware commissioning has not been performed by CI.

OSC input defaults to `127.0.0.1:8001` and accepts loopback traffic only. To receive OSC from a dedicated controller, set `LUMEN_OSC_LISTEN_HOST=0.0.0.0` and set `LUMEN_OSC_ALLOWED_IPS` to the controller's exact IP address (comma-separated for multiple trusted senders). Configure the same port on the controller. Do not expose the listener to an untrusted network.

MVR import reads scene-description fixture names, start addresses, groups and matrix-based placement. Patch export writes a valid MVR scene archive with fixture identities, groups, DMX addresses and placement. Imported fixtures remain unassigned until a personality is mapped; embedded GDTF personality files, geometry and textures are not preserved.

Test first on an isolated network with a DMX monitor or a single non-critical fixture.

## DMX output engineering notes

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the core data flow, [docs/DMX_OUTPUT_ARCHITECTURE.md](docs/DMX_OUTPUT_ARCHITECTURE.md) for protocol and transport decisions, [docs/FIXTURE_PROFILES.md](docs/FIXTURE_PROFILES.md) for personality authoring, [docs/AUDIT.md](docs/AUDIT.md) for the engineering audit and readiness decision, and [docs/HARDWARE_COMMISSIONING.md](docs/HARDWARE_COMMISSIONING.md) for the staged hardware test procedure. Art-Net output maps LUMEN universe numbers directly to nonzero Art-Net Port-Addresses (1–32767) in accordance with the current Art-Net 4 specification. Art-Net discovery uses directed subnet broadcast; the limited broadcast address `255.255.255.255` is rejected.

## MIDI, OSC and MVR

MIDI input uses the browser Web MIDI API. OSC input is received by the local bridge on UDP port 8001 and forwarded to the browser over the authenticated WebSocket. The listener is loopback-only by default; remote controller IPs must be explicitly allowlisted. MVR patch export includes fixture identities, groups, DMX addresses and matrix-based placement, but does not embed GDTF personality files or geometry assets.


## Live scenes, fixture groups and show timeline

The Live workspace scene pool stores per-fixture attribute looks and supports renaming, custom tile colors, a library of inline SVG scene icons, duplication, deletion and copy-to-timeline. Copy a scene, then use **PASTE TO TIMELINE** to create a cue clip at the current playhead on track 1; the cue retains the scene snapshot and reference. Fixture groups are editable show data: create groups, rename them (which updates fixture assignments), delete them (fixtures move to Unassigned), and move selected fixtures between groups. Scene metadata and group definitions are included in the portable show snapshot.

The active implementation checklist and release gates are tracked in [docs/ROADMAP.md](docs/ROADMAP.md).

## Important limitations

- The 28 seeded QLC+ fixtures have provisional local personalities, all marked unverified. They remain blocked from physical output until each personality is reviewed and explicitly operator-confirmed. Unknown channel functions are not guessed. Physical output refuses unassigned or unconfirmed personalities, address conflicts, unsupported multi-break fixtures and missing universe routes.
- The local bridge and UDP packet path are implemented and covered by automated packet/frame tests, including Art-Net node polling, but a real lighting network and physical fixtures have not been tested. Start on an isolated network with a DMX monitor or one non-critical fixture.
- Web MIDI input mapping and OSC-over-UDP command mapping are implemented. MIDI requires a browser with Web MIDI support. OSC remote input requires an explicit listener host and source-IP allowlist.
- MVR import/export handles the scene-description patch, fixture identities, groups and matrix-based 2D placement. Imported fixtures remain unassigned until a personality is mapped. Export does not embed GDTF personality files, geometry or textures, so it is a patch/layout interchange rather than a complete GDTF/MVR round-trip.
- RDM parameter GET/SET, RDMnet, USB-DMX interfaces, advanced cue parts/priority and full manufacturer-specific capability mapping remain future work.
- Browser show autosave is origin-specific. Use Export to make a portable `.lumen.json` backup.

## Engineering principles

1. Keep the approved console interface stable.
2. Keep fixture data, programmer data, playback state and output frames separate.
3. Treat fixture personalities as authoritative data, never infer a manufacturer's channel map.
4. Keep output disabled until transport, universe mapping and safety checks are verified.
5. Add regression tests for core logic before wiring new UI controls.
