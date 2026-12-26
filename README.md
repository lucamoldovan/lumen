# LUMEN

**A desktop-first lighting-control console for programming and operating DMX-based shows.**

[Windows installer & releases](https://github.com/lucamoldovan/lumen/releases) · [Installation guide](docs/DESKTOP_INSTALLATION.md) · [Release & update policy](docs/RELEASING.md) · [Documentation index](docs/README.md) · [Web preview](https://lumen-plum.vercel.app)

LUMEN is a lighting-control application designed around a console-style workflow. It combines fixture patching, a live programmer, scene and palette pools, busking controls, cue playback and a show timeline with a local output service for lighting protocols. The primary operator product is the standalone Windows desktop application. The hosted Vercel page is a browser preview; it cannot access local USB devices or send UDP lighting traffic from your laptop.

## How LUMEN works

LUMEN is divided into cooperating layers:

1. **Console interface (src/)** — React operator interface for patching, programming, playback, busking, show organisation and settings. It is the control surface, not the owner of hardware sockets.
2. **Lighting engine (src/core/)** — framework-independent logic for fixture/channel data, programmer values, cue snapshots, HTP/LTP playback resolution, fades, phaser primitives, DMX universe composition and protocol packet encoding.
3. **Local bridge (bridge/)** — local Node.js service that authenticates the renderer over a loopback WebSocket and owns network protocol sockets and output lifecycle. It provides Art-Net, sACN and OSC services, output arming/disarming, frame delivery and stale-frame behaviour.
4. **Desktop shell (desktop/)** — Electron main process starts the bridge, opens the renderer, provides a narrow native file-dialog API and shuts services down when the application exits. The renderer uses context isolation, sandboxing, web security and disabled Node integration.
5. **Windows packaging (electron-builder.yml)** — creates a per-user Windows x64 NSIS installer. The experimental USB worker is packaged as a resource and only starts through the explicit USB output-arm path.

### Startup and output lifecycle

When the installed application opens, Electron creates a per-session random bridge token, starts the local bridge and only then opens the console. The renderer uses the preload API to obtain its session token and communicate with the bridge. On exit, Electron shuts down the bridge and its sockets.

Lighting output is separate from merely opening the app. A route must be configured and physical output explicitly armed. Disarm/blackout and stale-frame safeguards are part of the output lifecycle. Keep output disarmed during software testing and commissioning.

### Programming model

- Fixtures are patched into a universe and address range using a fixture personality and its channel footprint.
- The live programmer is separate from stored show data and playback state.
- Scenes/cues store snapshots of programmed fixture attributes.
- Playback combines active sources using HTP for dimmer intensity and LTP for other attributes, with cue timing and release behaviour.
- The timeline organises cues into tracks and time-based clips; busking and palettes provide fast operator access to looks and attributes.
- Universe composition produces 512 DMX slots before the selected output protocol transports the frame.

## Features

### Show programming
- Fixture patching, fixture groups and fixture personality management.
- Live fixture programmer and attribute controls.
- Scene pool with custom tile colours, SVG icons, rename, duplicate and delete actions.
- Busking workspace with palette presets, saved looks and editable manual columns.
- Cue editing, snapshots, duplication and scene-to-timeline insertion.
- Multi-track show timeline with cue clips, playhead navigation, movement and duration editing.
- Versioned show snapshots, validation and portable JSON import/export.

### Engine and protocols
- Fixture personality model and 512-slot DMX universe composition.
- Grand Master intensity scaling and programmer/playback separation.
- Cue snapshots, HTP dimmer and LTP non-intensity resolution, fades and phaser primitives.
- Art-Net 4 ArtDmx and sACN / E1.31 packet encoding and UDP output paths.
- OSC-over-UDP input with source-IP allowlisting and Web MIDI mappings.
- Art-Net node discovery, read-only RDM Table-of-Devices discovery, MVR patch/layout interchange and Open Fixture Library profile import.

## Install and update

Download the latest stable LUMEN Windows installer from the [GitHub Releases page](https://github.com/lucamoldovan/lumen/releases). Run the installer and follow the Windows setup wizard. You do not need Node.js, npm, a terminal or a separate bridge process to operate the installed application. See docs/DESKTOP_INSTALLATION.md.

Every tagged release will be built by GitHub Actions and published with the Windows x64 installer EXE, a SHA-256 checksum file and automatically generated release notes based on commits and pull requests.

The desktop app checks the official stable GitHub Releases feed on startup and from the LUMEN brand menu. When a newer version is available, you can review its release notes, download the installer, verify its SHA-256 checksum, and launch the installer from inside LUMEN. Save your show before installing; the app closes its local bridge before the installer runs. You can still download the installer manually from Releases. CI build artifacts are temporary; GitHub Release assets are the durable download location. See docs/RELEASING.md.

## Project status and hardware boundaries

The Windows desktop installer has been manually installed and launched successfully on the project owner's laptop. Automated tests cover software paths, not a complete physical lighting rig.

| Area | Status |
|---|---|
| Windows desktop app | Electron app and NSIS installer; installed and launched successfully |
| Local bridge lifecycle | Authenticated loopback control and managed shutdown implemented |
| Art-Net / sACN | Packet and local UDP paths implemented; physical node/fixture commissioning remains |
| OSC / MIDI | Input and mapping paths implemented; validate against the target controller |
| Fixture personalities | Starter profiles exist; verify exact model, mode and channel table |
| USB DMX | FT232R / AL00DG31 path is experimental and not certified |
| In-app updates | Stable-release check, verified installer download and user-confirmed install flow implemented; requires a published tagged release to test end-to-end |

**Hardware safety:** a passing CI run, generated installer or successful app launch does not prove that a physical fixture receives a valid DMX signal. The FT232R serial path, its electrical interface and DMX waveform/timing are unverified. Keep physical output disarmed until hardware commissioning has been completed with a DMX monitor and isolated fixture.

## Developer setup

Requirements: Windows 10/11 x64, Git, Node.js 22 and npm. Run npm ci and npm run desktop in PowerShell. Electron starts its own Vite development server; do not separately start the bridge or UI server. Build a local installer with npm run desktop:dist; it is written to release/.

## Documentation

- docs/DESKTOP_INSTALLATION.md — downloading, installing, first launch and troubleshooting.
- docs/RELEASING.md — version tags, permanent installer assets, checksums and release notes.
- docs/DESKTOP_CODE_AUDIT.md — Electron lifecycle, security decisions, tests and limitations.
- docs/DESKTOP_MIGRATION.md — desktop product status and developer workflow.
- docs/ARCHITECTURE.md — application structure, data flow and subsystem boundaries.
- docs/DMX_OUTPUT_ARCHITECTURE.md — local output service, Art-Net, sACN and safety model.
- docs/FIXTURE_PROFILES.md — fixture personality format and verification.
- docs/HARDWARE_COMMISSIONING.md — controlled hardware bench-test procedure.
- docs/AUDIT.md — reviewed implementation, known risks and readiness.
- docs/ROADMAP.md — implemented capabilities, outstanding work and release gates.

## Quality and contribution

CI runs locked dependency installation, lint, Node tests, production build and Windows installer packaging. The tagged release workflow repeats lint, tests and build, packages the Windows installer, calculates SHA-256 and publishes a GitHub Release. Neither workflow performs hardware-in-the-loop certification.

Before submitting changes, run npm ci, npm run lint, npm test, npm run build and npm run desktop:dist. Preserve the console-first interaction model, keep lighting logic in src/core/ where practical, add regression tests for fixture encoding, show validation, playback and output safety, and update relevant documentation when behaviour changes.

## License

No open-source license is currently declared in this repository. Unless a license is added, standard copyright restrictions apply and reuse should not be assumed.
