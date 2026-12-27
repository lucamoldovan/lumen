# LUMEN documentation

This directory contains the technical documentation for the LUMEN lighting-control application.

## Start here

- [Project README](../README.md) — product overview, features, setup instructions and links.
- [Product vision and UX guidelines](PRODUCT_VISION.md) — mandatory design, workspace, interaction, and implementation standards; read in full before every change.
- [Engineering audit](AUDIT.md) — implementation review, known risks and current readiness decision.
- [Roadmap](ROADMAP.md) — implemented capabilities, outstanding work and release gates.

## Desktop application

- [Install LUMEN Desktop on Windows](DESKTOP_INSTALLATION.md) — stable release download and development artifact installation.
- [Release process](RELEASING.md) — semantic versions, Windows installer assets, checksums and generated release notes. — download the Windows installer, install and launch it, build from source, troubleshoot, and review hardware safety limits.
- [Desktop runtime and code audit](DESKTOP_CODE_AUDIT.md) — lifecycle, code map, security decisions and audit results.
- [Desktop migration status](DESKTOP_MIGRATION.md) — implementation and release status.

## Technical references

| Document | Purpose |
|---|---|
| [Architecture](ARCHITECTURE.md) | Browser console, local runtime, data flow and subsystem boundaries |
| [DMX output architecture](DMX_OUTPUT_ARCHITECTURE.md) | Art-Net/sACN transport, local output service, timing and safety behaviour |
| [Fixture profiles](FIXTURE_PROFILES.md) | JSON personality schema, channel offsets and verification requirements |
| [Hardware commissioning](HARDWARE_COMMISSIONING.md) | Controlled bench-test procedure for network and USB output |

## Product boundary

LUMEN is one lighting-control application. The browser-based console is its front end. Local Node.js services and workers provide operating-system access for network and serial output; they are supporting runtime components, not separate user-facing applications.

The hosted [Vercel preview](https://lumen-plum.vercel.app) provides the web interface. Physical DMX output requires the local LUMEN runtime on the computer connected to the lighting hardware.

## Mandatory product-design reference

Before every implementation or documentation change that affects LUMEN, read [Product vision and UX guidelines](PRODUCT_VISION.md) in full. Apply it as the product-level acceptance standard throughout implementation, review, and follow-up fixes.

## Documentation principles

- Describe implemented behaviour separately from planned work.
- Do not describe a software test as proof of physical hardware operation.
- Mark unverified fixture personalities and assumptions explicitly.
- Update the README, relevant technical reference and roadmap when implementation changes.
