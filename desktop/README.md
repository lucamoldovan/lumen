# LUMEN Desktop

**New to the desktop build?** Follow the [Windows installation guide](../docs/DESKTOP_INSTALLATION.md) to download and install the prebuilt app or build it locally.

For the code map, lifecycle, security decisions, audit fixes and hardware commissioning checklist, see [the desktop code audit](../docs/DESKTOP_CODE_AUDIT.md).

The installed LUMEN application is self-starting. The Electron main process starts the local DMX/Art-Net/sACN/OSC bridge before opening the console, and shuts it down when the application exits. The operator does not need to launch a terminal, local web server, bridge script, PowerShell worker, or other helper manually.

## Developer workflow

Install dependencies once on the development machine, then run:

```powershell
npm install
npm run desktop
```

The Electron main process starts the Vite development server itself on loopback. Do not separately run `npm run dev`, `npm run dev:ui`, or `npm run bridge` when using the desktop command.

## Build a Windows installer

```powershell
npm ci
npm run desktop:dist
```

The installer is written to `release/`. The packaged app includes the production renderer, Electron main/preload, local bridge, core engine, and the USB worker as an installed resource. At runtime, Electron starts the bridge in-process; the USB PowerShell worker is started automatically only when the operator arms the USB output.

## Runtime architecture

1. Electron starts and acquires the single-instance lock.
2. It creates a cryptographically random session token and starts the bridge with that token.
3. The bridge binds its loopback WebSocket and required Art-Net, sACN and OSC UDP sockets.
4. The renderer is opened (packaged `file://` build) or the internal Vite server is started automatically in development.
5. The preload exposes only the desktop bridge token and narrow native file/status methods. Renderer Node integration remains disabled.
6. On quit, output is driven to its safe shutdown path, clients are closed, UDP/WebSocket sockets are released, and the internal development server is stopped.

## Security and operational notes

- Context isolation, sandboxing, web security and disabled Node integration are enabled.
- IPC calls verify the invoking renderer URL and validate file sizes and JSON.
- External navigation is denied; HTTPS links are handed to the system browser.
- The bridge listens on loopback for its authenticated WebSocket control channel.
- Live output must be commissioned with a DMX monitor and the actual lighting interface before connecting fixtures.
- The FT232R adapter path currently assumes a Windows COM port and a compatible FTDI VCP driver. Its electrical DMX suitability is not guaranteed by the USB serial identity alone.
- App icon, publisher identity and code signing should be configured before public distribution.
