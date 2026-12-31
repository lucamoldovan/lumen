# LUMEN engineering audit

**Audit date:** 2026-12-25  
**Audited revision:** `e1a55313fc6c3a7943d9520b79f1e1039d07e62f` plus the audit fixes recorded below.  
**Decision:** suitable for controlled software/bench commissioning; **not cleared for a live rig or unattended hardware operation**.

## Executive summary

LUMEN has a coherent early console architecture: React owns show interaction and frame composition, framework-independent modules implement fixture encoding and show logic, and a local Node.js agent owns physical network/serial I/O. Output is opt-in and has operator confirmation, route validation, blackout, disconnect cleanup, and a stale-frame watchdog.

The repository's automated checks passed on the pre-audit revision. This audit added a regression fix and a clearer USB status label; those changes require the new CI run to complete before the audited revision can be called CI-green.

No physical fixture, DMX node, USB interface, or complete venue network was available during this audit. A successful build, UDP send callback, COM-port open, or test receiver is not proof that a physical fixture receives valid DMX or behaves correctly.

## Reviewed areas

- React application shell, workspace layout, patch and live-console state, output controls, and the frame-streaming effect in `src/App.jsx`.
- Console styling in `src/App.css` and `src/index.css`.
- Fixture profile validation and local QLC+ personalities in `src/core/fixtureProfiles.js`.
- Fixture channel encoding, universe composition, address conflict handling, and Grand Master in `src/core/dmxEngine.js`.
- Programmer, cue/playback, phaser, and command parsing modules.
- Show serialization, import/export validation, and browser persistence in `src/core/showStorage.js`.
- Art-Net and sACN packet construction, authenticated WebSocket client, OSC, MIDI, MVR/OFL import, and Art-Net RDM discovery modules.
- Local bridge, UDP scheduler, watchdog, route checks, WebSocket control path, OSC listener, and USB worker in `bridge/server.mjs`, `local/server.mjs`, and `bridge/opendmx-worker.ps1`.
- Automated tests, package scripts, and GitHub Actions workflow.

## Architecture and design rationale

### UI and console

The UI is a single React application. It holds the active patch and show, resolves programmer and playback values, creates a 512-slot frame for each output universe, applies the Grand Master, and streams frames while output is armed. This is a reasonable division for the current browser-based console.

The principal maintainability concern is that `src/App.jsx` is a very large single component containing layout, styles, state, command handling, patch logic, playback, persistence, and output lifecycle. This increases the chance that an unrelated UI edit breaks output state or that effect dependencies drift. Keep it stable for commissioning; split it into smaller workspaces and hooks only with dedicated regression tests.

The interface is a functional prototype, not yet a hardware-certified operator surface. A production console still needs keyboard/fader interaction testing, focus and accessibility review, responsive testing at the target screen resolution, and a full operator workflow rehearsal.

### Fixture and show model

Fixture profiles describe a channel footprint and attribute-to-offset map. The DMX composer validates profile structure, checks universe/address bounds, prevents overlapping footprints, and requires explicit per-fixture operator confirmation before composing physical output. Grand Master scaling is applied to dimmer channels, including 16-bit dimmers.

Show files are versioned JSON snapshots. Browser storage is a convenience autosave, not a backup. Exported show files should be copied elsewhere before changing profiles or patch addresses.

The 28-fixture starter patch is provisional:
- 5 Stage Wash fixtures at addresses 1, 9, 17, 25, 33.
- 4 LS90 fixtures at 41, 57, 78, 94.
- 10 LED bars at 110 through 344, each using a 26-channel footprint.
- 2 front spots at 370 and 378.
- 7 one-channel front dimmers at 500, 503, 507, 509, 510, 511, 512.

The current starter patch assigns all fixtures to Universe 1 because the supplied transcription did not establish the actual universe mapping. Confirm this against the real fixture displays and the original show before output.

All seven local fixture personalities are marked unverified. Their channel maps were reconstructed from the supplied QLC+ show reference, not validated against manufacturer manuals or a fixture in the room. The 26-channel LED bar profiles describe eight RGB segments, but the current encoder does not implement independent per-pixel RGB programming. Ambiguous channels on the washes and moving heads remain unresolved. Do not treat the profile names or the operator confirmation toggle as manufacturer verification.

### Programmer, playback, and effects

The core separates temporary programmer values from fixture state and keeps attributes selective. Cue resolution supports LTP/HTP behavior, cue fade/release interpolation, tracking snapshots, and playback masters. The phaser module generates repeatable waveform values and fixture phase spread.

This is a useful first engine, but not a full feature-equivalent lighting desk. Advanced cue parts, independent executor priorities, multiple complete playback stacks, complex tracking exceptions, and a mature effect/parameter engine remain incomplete. The command parser is a deliberately small command subset, not a complete Titan/MA-style command language. Treat UI controls as prototype functionality until each operation is rehearsed against a show file.

### Network output

The local bridge binds its control WebSocket to loopback and requires a per-run token. It validates protocol frames and enabled routes, prevents a second armed controller, sends a known zero frame on network arm, schedules the latest frame at 40 Hz, and replaces stale looks with continuous zero output after the watchdog interval. Blackout clears cached looks; Resume waits for a new frame rather than restoring the previous look. The local launcher runs the UI and bridge together and shuts down the bridge when stopped.

Art-Net and sACN packet encoders and a local UDP integration test exist. These prove packet formatting and software-to-software transport under the test conditions, not delivery through an Ethernet node or DMX electrical output. The bridge currently relies on operating-system routing; its interface selector is informational, not an explicit NIC bind. UDP socket errors are primarily logged or surfaced when a send callback fires; structured transport health and network heartbeat/backpressure need more work.

Art-Net Port-Address is currently mapped directly from displayed universe numbers, with zero rejected. Confirm the receiving node's universe convention and configuration before connecting fixtures. sACN uses universe numbers 1–63999 and multicast mapping in the encoder; priority and synchronization controls are not fully exposed.

### USB / Open TX

The USB path is a best-effort Windows FTDI VCP serial implementation. It opens a COM port at 250000 baud, 8 data bits, no parity, 2 stop bits, and attempts a break/mark-after-break using .NET SerialPort before writing a start code and 512 slots. The worker's `frame-sent` event means the serial write completed from the process's point of view. It is not a DMX receiver acknowledgement.

An FT232R identifier and a COM port do not establish that the adapter is an Open DMX USB-compatible interface. Some FTDI DMX adapters use different USB/bit-bang timing or a proprietary protocol. The exact adapter model, driver, break timing, output waveform, and fixture response are still unverified. The UI now explicitly says **USB SERIAL OPEN · DMX SIGNAL UNVERIFIED** instead of implying that hardware output is active.

The serial worker has no dedicated automated Windows hardware test in CI. Its scheduling, BreakState behavior, timing jitter, disconnect recovery, and adapter compatibility must be tested on the target Windows PC and adapter.

## Fixes made during this audit

1. **Corrected patched-fixture accounting for unsupported multi-break fixtures.** Previously, `encodeFixture` returned no bytes for a multi-break fixture, but `buildDmxUniverses` still incremented the patched count and marked it as patched. The composer now skips incomplete encodings and reports the fixture as skipped. A regression test was added.
2. **Removed misleading USB success wording.** A successfully opened serial port is no longer labelled as active Open TX/DMX output. The UI states that the DMX signal remains unverified.

## Known issues and remaining risks

| Priority | Finding | Impact / required action |
|---|---|---|
| Critical | Fixture personalities are unverified | Validate each mode/channel against the actual fixture manual or QLC+ profile and test channel-by-channel at low intensity before enabling the fixture. |
| Critical | Universe assignment is assumed to be U1 | Confirm actual universe and node Port-Address mapping before output. |
| Critical | USB adapter protocol is not identified beyond FT232R/COM enumeration | Do not rely on USB output until the exact adapter and waveform are verified. |
| High | No physical hardware test has been performed | Complete the commissioning checklist with a DMX monitor or one non-critical fixture. |
| High | Network interface binding is not implemented | Use a dedicated wired lighting NIC and confirm OS routing; do not assume the disabled UI selector binds an interface. |
| High | Large monolithic `App.jsx` | Refactor only after commissioning; add UI integration tests first. |
| High | WebSocket heartbeat/backpressure and formal loss tests are incomplete | Stress-test tab suspension, bridge restart, network loss, and slow clients; add bounded queues and explicit connection-health state. |
| Medium | sACN source termination, priority/synchronization UI, and source-loss behavior need review | Keep sACN commissioning separate from initial Art-Net test. |
| Medium | Art-Net/RDM discovery is read-only | It does not provide RDM GET/SET, RDMnet, or device configuration. |
| Medium | Pixel RGB segments are not independently controlled by the current encoder | Treat each LED bar as a limited personality until segment mapping and programming are implemented. |
| Medium | Automated coverage is mostly core/protocol tests | Add UI end-to-end tests, Windows serial-worker tests, and hardware-in-the-loop tests. |

## Test status

The CI run on the pre-audit revision `e1a5531` completed successfully: `npm ci`, `npm run lint`, `npm test`, and `npm run build`. The post-audit changes must pass a new CI run.

Automated tests cover core show validation, profile validation, programmer state, DMX composition, cue/playback logic, phasers, output safety, Art-Net/sACN packet structure, authenticated local bridge control, UDP loopback forwarding, blackout/resume, watchdog behavior, OSC, and Art-Net RDM table parsing.

Not covered by those tests: real fixtures, a physical Art-Net/sACN node, real DMX cable/splitter, the FT232R adapter, Windows serial timing, actual pan/tilt directions, fixture color order, strobe safety, or emergency shutdown at venue scale.

## Readiness decision

- **Software development and simulated/loopback testing:** yes, after post-audit CI is green.
- **Controlled bench test with one DMX monitor or one non-critical fixture:** conditionally yes, using Art-Net first and only after confirming the fixture's personality and universe.
- **Full rig / live show / unattended output:** no.
- **FT232R USB adapter as a proven DMX interface:** no.

Use the hardware commissioning checklist in [HARDWARE_COMMISSIONING.md](./HARDWARE_COMMISSIONING.md) and record results before expanding beyond one universe and one fixture.


## Follow-up audit — full-engine-audit-and-hardening

**Branch base:** `ui/console-refinement`  
**Scope:** focused review of the authoritative engine, fixture personality validation, DMX composition, programmer/playback/phaser primitives, output safety, and the six-workspace operator surface.

### Confirmed architecture

- The application already has a framework-independent `LumenEngine` which owns programmer, playback, fixture/profile snapshots and DMX composition.
- The browser is the operator UI and frame composer; the local bridge is the physical network/serial boundary. Output defaults disarmed/simulation.
- The product contract and visual direction are explicit in `docs/PRODUCT_VISION.md`: black surfaces, white information, blue active states, functional console density, no fake controls and no claims of hardware success without evidence.
- The current console already includes PATCH, LIVE, VISUALIZER, BUSKING, CUES, OUTPUT and a separate EFFECTS workspace. The refinement branch should be preserved rather than replaced.

### Findings to address

| Priority | Finding | Engineering action |
|---|---|---|
| Critical | Starter and local fixture personalities are explicitly unverified; several multifunction slots are ambiguous. | Keep unverified profiles visibly unverified and block physical output unless a profile is checked against the exact fixture/model/mode and channel chart. Do not invent wheel or prism ranges. |
| High | `src/App.jsx` is approximately 150 KB and remains a monolithic interaction/state surface. | Decompose incrementally by workspace and engine-facing hooks only after adding UI interaction coverage. Preserve all workspaces and output lifecycle semantics. |
| High | Engine playback model is deliberately smaller than a full desk: cue priority only exposes HTP/LTP and advanced cue parts/sequence ownership/tracking exceptions are incomplete. | Specify the resolution model explicitly before expanding priorities: intensity HTP, non-intensity LTP, deterministic tie-breaking, playback priority, release, flash/swap, and programmer precedence. |
| High | Network output health, interface binding, heartbeat/backpressure and source-loss semantics require commissioning-strength coverage. | Add bounded latest-frame semantics, explicit transport fault transitions, NIC-bound socket tests and deterministic zero-frame behaviour on lease loss. |
| High | USB serial worker is experimental; COM open/write is not a DMX acknowledgement. | Keep wording as SERIAL OPEN / SIGNAL UNVERIFIED until a monitor confirms the waveform. Identify adapter chipset/protocol before promising generic USB auto-detection. |
| Medium | Fixture channel schema supports 8/16-bit and repeated RGB segments, but advanced channel types and physical addressing models are limited. | Add multi-break output as explicit independent break routing, not by stretching a single universe encoder. |
| Medium | Current Phaser supports four waveforms, steps and fixture spread, but the parameter and attribute surface is not yet a full multi-attribute phaser. | Evolve toward per-step attribute values plus per-fixture phase, speed, width, direction, grouping and synchronization. |
| Medium | Existing CI has no browser-level operator workflow suite; source review cannot establish visual fit or every clickable control. | Add Playwright or equivalent only when justified; use mocked local bridge and test patch → select → programmer → store cue → playback → release → blackout. |

### Changes in this follow-up branch

1. DMX composition now rejects malformed fixture entries without aborting the whole frame.
2. Missing universe still defaults to Universe 1, but explicit empty, malformed, fractional, unsafe or out-of-range values are no longer silently coerced into a valid patch.
3. Grand Master now treats a non-finite value as 100% (safe neutral for a corrupted UI input) rather than accidentally turning the entire stage black. Normal values remain clamped to 0–100%.
4. Regression tests cover malformed fixture entries, invalid universe values and non-finite Grand Master inputs.

### Verification boundary

The GitHub editing session can inspect repository content and commit changes but cannot execute the project's Node test suite, lint, Vite production build, Windows installer, UI browser test, or physical DMX commissioning. These remain mandatory CI/operator gates. No hardware readiness claim is made by this branch.
