# LUMEN desktop application status

The standalone Electron application is now the primary operator build. The project owner has installed the Windows x64 installer on their laptop and confirmed that the installed app launches and works. From this point onward, development should treat the desktop app as the real product; the hosted Vercel page remains a browser preview, not the live hardware-control runtime.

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
- The owner has manually installed and launched the generated Windows installer successfully.

## Developer workflow

Development desktop app: `npm ci`, then `npm run desktop`.

Windows installer: `npm ci`, then `npm run desktop:dist`.

The installed operator does not run npm, Vite, bridge scripts or PowerShell manually.

## Validation boundaries

The successful installation verifies the installer and basic app startup on the owner's laptop. It is not a hardware certification. The FT232R serial worker remains experimental; Art-Net/sACN physical node behaviour, USB DMX waveform/timing, RDM, blackout/watchdog behaviour under real hardware, sleep/resume and crash recovery still require controlled commissioning. Code signing, publisher identity and branded icon assets are separate distribution tasks.

Keep physical output disarmed until the hardware path has been tested with a DMX monitor and isolated fixtures. Do not represent CI or a successful app launch as proof of live DMX output.
