# LUMEN desktop migration status

The desktop shell is implemented on `feature/electron-standalone-desktop`. The target operator workflow is one installed Windows application: launch LUMEN from its shortcut and let Electron start the local engine automatically.

For installation and first launch, follow the [Windows desktop installation guide](./DESKTOP_INSTALLATION.md). For the detailed architecture, security review, audit fixes, test coverage and commissioning limitations, see [DESKTOP_CODE_AUDIT.md](./DESKTOP_CODE_AUDIT.md).

## Current implementation

- Electron main process owns the application and bridge lifecycle.
- The local bridge starts before the renderer and owns authenticated WebSocket, Art-Net, sACN and OSC services.
- The renderer is sandboxed and uses a narrow preload API.
- Development mode starts its own Vite process; packaged mode loads the built renderer directly.
- Native show import/export dialogs are integrated, with browser fallbacks.
- The Windows USB worker is packaged and starts only after explicit USB output arming.
- Windows x64 NSIS packaging is configured.
- CI runs install, lint, tests, production build and Windows installer packaging.

## Commands

Development: `npm install` once, then `npm run desktop`.

Installer: `npm ci`, then `npm run desktop:dist`.

The installed operator does not run npm, Vite, bridge scripts or PowerShell manually.

## Release status

Automated packaging is not hardware certification. The installed app still needs a manual Windows launch/exit test and commissioning of network output and the FT232R serial path with a DMX analyzer. Code signing, publisher identity and branded icon assets are separate distribution tasks.
