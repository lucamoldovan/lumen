# LUMEN

**A browser-based lighting control console with a local output engine.**

[Open the live preview](https://lumen-plum.vercel.app) · [Source code](https://github.com/lucamoldovan/lumen) · [Documentation](docs/README.md) · [Roadmap](docs/ROADMAP.md)

LUMEN is a lighting-control application for programming, organising and operating DMX-based shows. Its front end is a web interface built with React and Vite. Supporting processes run locally when hardware/network output is required; these are internal parts of LUMEN, not separate products.

The hosted preview is useful for exploring the interface. Physical lighting output requires the local LUMEN runtime on the computer connected to the lighting network or interface.

---

## Project status

LUMEN is under active development. Console workflows and the software lighting engine are being built and tested, while physical hardware commissioning remains outstanding.

| Area | Current status |
|---|---|
| Browser console | React-based interface and workspaces implemented |
| Show and patch data | Local show persistence, validation and JSON import/export |
| Programmer and playback core | Attribute-level programming, cue snapshots, HTP/LTP resolution and phaser primitives |
| Network protocols | Art-Net and sACN packet generation and local UDP forwarding implemented |
| Local output service | Authenticated loopback connection, output arming, blackout, watchdog and shutdown handling implemented |
| External control and interchange | Web MIDI, OSC input, MVR patch/layout interchange and Open Fixture Library profile import |
| Fixture personalities | Starter profiles exist, but supplied fixture maps remain unverified |
| Physical output | Not yet commissioned against a real DMX node, fixture or USB interface |

**Important:** automated tests prove software behaviour under test conditions. They do not prove that a physical node or fixture receives a valid signal. LUMEN is not yet cleared for a live rig or unattended operation.

## Features

### Console and show programming

- Dark, console-oriented browser interface.
- Fixture patching, fixture groups and fixture personality management.
- Live fixture programming with attribute-level values.
- Scene pool with stored looks, custom tile colours, SVG icons, rename, duplicate and delete actions.
- Busking workspace with palette presets, saved looks and editable manual columns.
- Show timeline with multiple tracks, cue clips, playhead navigation, clip movement and duration editing.
- Cue editing, duplication and scene-to-timeline insertion.
- Versioned show snapshots, validation and portable JSON import/export.

### Lighting engine

- Fixture personality model with channel footprints and attribute mappings.
- 512-slot DMX universe composition.
- Grand Master intensity scaling.
- Programmer buffer separated from playback and show data.
- Cue snapshots with HTP dimmer and LTP non-intensity resolution.
- Cue fade/release interpolation and playback controls.
- Phaser primitives for waveform, rate, steps and phase spread.
- Console command parser for supported operations.

### Output and integration

- Art-Net 4 ArtDmx and sACN / E1.31 packet encoders.
- Local Node.js output service for UDP transmission.
- Explicit operator arming, route validation, blackout, disarm and stale-frame watchdog.
- Art-Net node discovery and read-only RDM Table-of-Devices discovery.
- Web MIDI input and configurable command mappings.
- OSC-over-UDP input with source-IP allowlisting.
- Open Fixture Library JSON personality import.
- MVR patch/layout import and export.

Feature availability and limitations are documented in the [engineering audit](docs/AUDIT.md) and [roadmap](docs/ROADMAP.md).

## Application architecture

LUMEN is one product with a browser front end and supporting local runtime processes.

```text
Browser
┌──────────────────────────────────────────────┐
│ LUMEN console                                │
│ React UI · patch · programmer · playback     │
│ show data · universe composition             │
└──────────────────────┬───────────────────────┘
                       │ authenticated WebSocket
                       │ (loopback only)
┌──────────────────────▼───────────────────────┐
│ LUMEN local output service                   │
│ Node.js · output scheduler · safety checks   │
│ OSC listener · experimental USB worker      │
└───────────────┬───────────────────┬───────────┘
                │                   │
          Art-Net / sACN       USB serial
             over UDP          experimental
                │
          Ethernet DMX node
                │
             DMX512
                │
             Fixtures
```

The browser composes universe frames. The local service handles machine-level networking and output. It binds its control WebSocket to `127.0.0.1`, authenticates the console with a per-session token, and owns the network output schedule.

A hosted Vercel page cannot directly transmit UDP from the visitor's computer or access a locally attached USB-DMX adapter. Use the local runtime for physical output. See [Architecture](docs/ARCHITECTURE.md) and [DMX output architecture](docs/DMX_OUTPUT_ARCHITECTURE.md).

## Try the web preview

**[Launch LUMEN on Vercel →](https://lumen-plum.vercel.app)**

The hosted page is a front-end preview. It does not include access to the visitor's local DMX hardware and should be treated as an interface/demo environment rather than a live output controller.

## Run LUMEN locally

### Requirements

- Node.js 22 or later
- npm
- A modern browser

### Install

```bash
git clone https://github.com/lucamoldovan/lumen.git
cd lumen
npm ci
```

### Start the complete local application

```bash
npm run lumen
```

Open the local console address printed in the terminal (by default, [http://127.0.0.1:5173](http://127.0.0.1:5173)). Keep the terminal open while using LUMEN. The launcher starts the web interface and the internal local output service together. Press `Ctrl+C` to stop the application; the service runs its shutdown/blackout cleanup.

### Development commands

| Command | Description |
|---|---|
| `npm run lumen` | Start the complete local LUMEN application |
| `npm run dev` | Alias for the complete local runtime |
| `npm run dev:ui` | Start only the Vite front end; hardware output is not provided |
| `npm run bridge` | Start the internal output service separately for development; requires `LUMEN_BRIDGE_TOKEN` |
| `npm run build` | Create the production web build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run Oxlint |
| `npm test` | Run the Node.js test suite |

## DMX output

The initial network output path is:

`LUMEN console → authenticated local WebSocket → local output service → Art-Net or sACN UDP → Ethernet DMX node → DMX fixtures`

The service currently schedules network output at a nominal 40 Hz and replaces stale frames with zero output after its watchdog interval. Output starts disarmed and requires explicit operator confirmation. Blackout clears the cached look; resuming waits for fresh frames.

### Hardware status and precautions

- Art-Net and sACN packet paths have automated software/integration coverage, but have not been commissioned against a physical node and fixture.
- The current starter patch contains 28 fixtures with provisional addresses and Universe 1 assignments. The universe mapping is not confirmed.
- Local fixture personalities reconstructed from the supplied show reference are marked unverified. Confirm every personality against the exact fixture model, operating mode and channel table before output.
- The 26-channel LED bar profiles describe eight RGB segments, but independent per-segment programming is not yet implemented by the encoder.
- The FT232R / `AL00DG31` USB serial path is experimental. COM-port detection or a successful serial write is not proof of a valid DMX waveform.
- The UI's network-interface selector is informational; explicit NIC binding is not implemented.
- Do not connect a full rig until the [hardware commissioning procedure](docs/HARDWARE_COMMISSIONING.md) has been completed with a DMX monitor or one non-critical fixture.

## Fixture profiles and show files

LUMEN supports custom JSON fixture personalities and Open Fixture Library JSON imports. Each personality describes one fixture operating mode, its channel footprint and attribute-to-channel mapping. Imported personalities are unverified by default.

Show files are versioned JSON snapshots. Browser autosave is origin-specific and is not a backup. Export a `.lumen.json` show file and keep a separate copy before making significant patch or profile changes.

See [Fixture profile format](docs/FIXTURE_PROFILES.md) for the profile schema.

## Documentation

| Document | Contents |
|---|---|
| [Documentation index](docs/README.md) | Guide to the project documentation |
| [Windows desktop installation](docs/DESKTOP_INSTALLATION.md) | Download, install, launch, build and troubleshoot the standalone Electron app |
| [Desktop code audit](docs/DESKTOP_CODE_AUDIT.md) | Electron lifecycle, security and known limitations |
| [Architecture](docs/ARCHITECTURE.md) | Application structure, data flow and subsystem boundaries |
| [DMX output architecture](docs/DMX_OUTPUT_ARCHITECTURE.md) | Local output service, Art-Net, sACN and safety model |
| [Fixture profiles](docs/FIXTURE_PROFILES.md) | Custom personality format and validation expectations |
| [Hardware commissioning](docs/HARDWARE_COMMISSIONING.md) | Bench-test procedure and test record |
| [Engineering audit](docs/AUDIT.md) | Reviewed implementation, known risks and readiness decision |
| [Roadmap](docs/ROADMAP.md) | Implemented work, remaining tasks and release gates |

## Quality checks

The GitHub Actions workflow runs on pushes and pull requests to `main` using Node.js 22:

1. `npm ci`
2. `npm run lint`
3. `npm test`
4. `npm run build`

These checks cover static analysis, automated software tests and production compilation. Hardware-in-the-loop tests are not part of CI.

## Contributing

Changes should be incremental and tested. Preserve the console-first interaction model, keep lighting logic in the framework-independent `src/core` modules where practical, and add regression tests for changes to fixture encoding, show validation, playback or output safety.

Before submitting a change, run:

```bash
npm ci
npm run lint
npm test
npm run build
```

Do not add credentials, local show files containing sensitive venue information, or generated build artifacts to the repository.

## License

No open-source license is currently declared in this repository. Unless a license is added, standard copyright restrictions apply and reuse should not be assumed.
