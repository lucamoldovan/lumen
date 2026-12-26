# LUMEN Desktop shell

Electron main process owns the local DMX bridge lifecycle. The renderer remains the React console and communicates with the bridge over its authenticated loopback WebSocket.

Security boundaries: context isolation, sandboxing, no Node integration, narrow preload API, per-session cryptographic bridge token, external navigation restrictions, and safe bridge shutdown.

This is a migration foundation, not a release-ready desktop app. USB commissioning, packaged-mode authentication, installer signing, cross-platform packaging and native show-file UI integration still require implementation and tests.
