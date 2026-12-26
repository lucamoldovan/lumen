# LUMEN

**A desktop-first lighting control console for programming and operating DMX-based shows.**

[Open the web preview](https://lumen-plum.vercel.app) · [Windows installation guide](docs/DESKTOP_INSTALLATION.md) · [Source code](https://github.com/lucamoldovan/lumen) · [Documentation](docs/README.md) · [Roadmap](docs/ROADMAP.md)

LUMEN is a lighting-control application for programming, organising and operating DMX-based shows. The primary operator build is the standalone Windows Electron application. It starts the local lighting bridge automatically; operators do not need to launch a terminal, web server or bridge script. The hosted Vercel page remains a browser preview and does not provide access to local lighting hardware.

## Project status

The Windows x64 installer has been built successfully by GitHub Actions and manually installed and launched on the project owner's laptop. Automated software checks and basic desktop startup have passed. Physical lighting output remains subject to hardware commissioning.

| Area | Current status |
|---|---|
| Windows desktop application | Electron app and NSIS installer implemented; manually installed and launched successfully |
| Browser preview | React/Vite interface available on Vercel; preview only, not a local hardware runtime |
| Show and patch data | Local show persistence, validation and JSON import/export |
| Programmer and playback core | Attribute-level programming, cue snapshots, HTP/LTP resolution and phaser primitives |
| Network protocols | Art-Net and sACN packet generation and local UDP forwarding implemented; physical node commissioning outstanding |
| Local output service | Authenticated loopback connection, output arming, blackout, watchdog and shutdown handling implemented |
| External control and interchange | Web MIDI, OSC input, MVR patch/layout interchange and Open Fixture Library profile import |
| Fixture personalities | Starter profiles exist, but supplied fixture maps remain unverified |
| USB DMX | FT232R / AL00DG31 path experimental; electrical interface and waveform not certified |

**Important:** a successful installer build or app launch does not prove that a physical node or fixture receives a valid DMX signal. Keep physical output disarmed until the relevant hardware has been commissioned.

## Features

### Console and show programming

- Dark, console-oriented interface.
- Fixture patching, fixture groups and fixture personality management.
- Live fixture programming with attribute-level values.
- Scene pool with custom tile colours, SVG icons, rename, duplicate and delete actions.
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
- Local output service for UDP transmission.
- Explicit operator arming, route validation, blackout, disarm and stale-frame watchdog.
- Art-Net node discovery and read-only RDM Table-of-Devices discovery.
- Web MIDI input and configurable command mappings.
- OSC-over-UDP input with source-IP allowlisting.
- Open Fixture Library JSON personality import.
- MVR patch/layout import and export.

Feature availability and limitations are documented in the [engineering audit](docs/AUDIT.md) and [roadmap](docs/ROADMAP.md).

## Desktop architecture

Electron is the application shell. Its main process starts and owns the local bridge before opening the renderer. The renderer uses context isolation, sandboxing, web security and disabled Node integration. A narrow preload API provides the desktop-only functions required by the UI. On exit, the desktop process shuts down the bridge.

The local bridge provides authenticated loopback WebSocket control plus Art-Net, sACN and OSC UDP services. The experimental Windows USB worker is packaged with the app but starts only after USB output is explicitly armed.

The hosted Vercel preview is useful for exploring the interface. It cannot transmit UDP from a visitor's computer or access a locally attached USB-DMX adapter.

## Install on Windows

See **[Install LUMEN Desktop on Windows](docs/DESKTOP_INSTALLATION.md)** for the recommended GitHub Actions artifact download, setup wizard, first-launch guidance, troubleshooting and developer build commands.

## Developer workflow

Requirements: Windows 10/11 x64, Node.js 22 and npm.

```powershell
npm ci
npm run desktop
```

Electron starts its own Vite development server; do not separately start the bridge or UI server.

Build the Windows installer:

```powershell
npm ci
npm run desktop:dist
```

The installer is written to `release\`.

## Hardware status and precautions

- Art-Net and sACN packet paths have automated software/integration coverage, but have not been fully commissioned against a physical node and fixture.
- The current starter patch contains provisional addresses and Universe 1 assignments. Confirm the patch against the actual rig.
- Local fixture personalities reconstructed from the supplied show reference are marked unverified. Confirm every personality against the exact fixture model, operating mode and channel table before output.
- The 26-channel LED bar profiles describe eight RGB segments, but independent per-segment programming is not yet implemented by the encoder.
- The FT232R / `AL00DG31` USB serial path is experimental. COM-port detection or a successful serial write is not proof of a valid DMX waveform.
- Do not connect a full rig until the [hardware commissioning procedure](docs/HARDWARE_COMMISSIONING.md) has been completed with a DMX monitor or one non-critical fixture.

## Documentation

| Document | Contents |
|---|---|
| [Documentation index](docs/README.md) | Guide to the project documentation |
| [Windows desktop installation](docs/DESKTOP_INSTALLATION.md) | Download, install, launch, build and troubleshoot the standalone Electron app |
| [Desktop code audit](docs/DESKTOP_CODE_AUDIT.md) | Electron lifecycle, security and known limitations |
| [Desktop migration status](docs/DESKTOP_MIGRATION.md) | Primary application and release status |
| [Architecture](docs/ARCHITECTURE.md) | Application structure, data flow and subsystem boundaries |
| [DMX output architecture](docs/DMX_OUTPUT_ARCHITECTURE.md) | Local output service, Art-Net, sACN and safety model |
| [Fixture profiles](docs/FIXTURE_PROFILES.md) | Custom personality format and validation expectations |
| [Hardware commissioning](docs/HARDWARE_COMMISSIONING.md) | Bench-test procedure and test record |
| [Engineering audit](docs/AUDIT.md) | Reviewed implementation, known risks and readiness decision |
| [Roadmap](docs/ROADMAP.md) | Implemented work, remaining tasks and release gates |

## Quality checks

The GitHub Actions workflow runs dependency installation, lint, Node tests, production build and Windows installer packaging. Hardware-in-the-loop tests are not part of CI.

## Contributing

Changes should be incremental and tested. Preserve the console-first interaction model, keep lighting logic in the framework-independent `src/core` modules where practical, and add regression tests for changes to fixture encoding, show validation, playback or output safety.

Before submitting a change, run:

```powershell
npm ci
npm run lint
npm test
npm run build
npm run desktop:dist
```

Do not add credentials, local show files containing sensitive venue information, or generated build artifacts to the repository.

## License

No open-source license is currently declared in this repository. Unless a license is added, standard copyright restrictions apply and reuse should not be assumed.
