# LUMEN desktop migration

## Implemented foundation
- Electron main process and isolated preload bridge.
- Main process starts the existing local DMX bridge with a fresh session token.
- Safe shutdown delegates to the existing bridge blackout/disarm lifecycle.
- Sandboxed renderer with context isolation and no Node integration.
- Native open/save dialogs exposed through constrained IPC.
- Windows x64 NSIS installer configuration.

## Remaining release work
1. Add Electron and electron-builder dependencies and regenerate package-lock.
2. Add desktop development/build/package scripts and configure renderer bridge authentication for packaged file origins.
3. Connect existing show import/export controls to native dialogs, retaining web fallback.
4. Add application icon, versioning, signing and installer smoke tests.
5. Verify USB enumeration and FTDI transport on real hardware; the serial worker remains experimental.
6. Test Art-Net/sACN, blackout, crash, sleep/resume, multi-instance prevention and shutdown on Windows.

A successful build is not hardware certification. Do not arm a live rig until output is validated with a DMX monitor and the actual node/interface.
