# LUMEN desktop runtime and code audit

## Goal

The desktop build is a single Windows application. The operator launches the LUMEN shortcut; Electron starts the local lighting bridge before displaying the console. No separately launched web server, bridge terminal, or manually started USB worker is part of the normal operator workflow.

## Runtime lifecycle

1. Electron acquires a single-instance lock. A second launch focuses the existing window.
2. The main process creates a cryptographically random 256-bit session token.
3. The main process calls `startBridge({ token })`. The bridge binds:
   - Authenticated WebSocket control on loopback (default TCP 17890).
   - Art-Net UDP receive/send socket (default 6454).
   - sACN UDP receive/send socket (default 5568).
   - OSC UDP receive socket (default loopback:8001).
4. The renderer is opened only after the bridge has started. In packaged mode it loads `dist/index.html`; in development mode it starts Vite itself on loopback and then opens the local URL.
5. The preload exposes a small frozen API: the bridge token, runtime status, native show open and native show save. Node integration remains disabled.
6. On application quit, the bridge blackouts armed outputs, closes connected clients, releases its network sockets, and the development Vite process is stopped.

## Code map

| File | Responsibility |
|---|---|
| `desktop/main.mjs` | Electron lifecycle, bridge startup, window policy, IPC validation, development server and shutdown |
| `desktop/preload.mjs` | Narrow context-bridge API and per-session token transfer |
| `bridge/server.mjs` | WebSocket authentication, output ownership, Art-Net/sACN/OSC sockets, frame scheduling, watchdog, USB worker lifecycle |
| `bridge/opendmx-worker.ps1` | Windows serial DMX experiment; started only after explicit USB arm |
| `src/App.jsx` | Existing console UI; desktop native file dialogs are used when present, browser import/export remains the web fallback |
| `electron-builder.yml` | Windows x64 NSIS installer and external USB worker resource |
| `vite.config.js` | Relative production asset paths so the renderer works from Electron's packaged file URL |
| `.github/workflows/ci.yml` | Locked dependency install, lint, tests, production build and Windows installer artifact |
| `tests/desktop.test.js` | Security configuration, packaging contract, entry-point syntax and bridge lifecycle smoke test |

## Security decisions

- Renderer uses context isolation, sandboxing, web security and disabled Node integration.
- Preload exposes only explicit operations; it does not expose `ipcRenderer`, filesystem access or arbitrary process execution.
- IPC handlers check the invoking frame URL. Show import/export payloads are size-limited and JSON-validated.
- The bridge binds its WebSocket to loopback and compares the per-session token using constant-time comparison. Allowed origins include the development origins and Electron's `file://` origin; a missing Origin is not a substitute for the token.
- External windows are denied. HTTPS links are handed to the operating system browser.
- Only one renderer client may own physical output at a time.
- The USB worker is not launched until the operator explicitly arms USB output.

## Audit findings and fixes

- Fixed development server process selection: Electron's `process.execPath` points to Electron, not Node. The development launcher now uses npm's `npm_node_execpath` and fails with an actionable message if it is absent.
- Startup failure now runs the same cleanup path as normal shutdown, so partially started bridge sockets are not intentionally left behind.
- File-size validation now measures UTF-8 bytes, not JavaScript UTF-16 code units.
- CI no longer mutates the branch or requests write permissions just to regenerate the lockfile. Both jobs use the committed `package-lock.json` with `npm ci`.
- Added an actual bridge smoke test that starts the WebSocket/UDP services on ephemeral ports, checks the loopback health endpoint, and verifies shutdown releases the HTTP server. The test exposed and fixed a health-response bug that reported the default port instead of the actual bound port when an ephemeral/custom port is used.
- Desktop packaging commands explicitly use `--publish never`, preventing CI from attempting to create a GitHub Release when only an installer artifact is intended.

## Verification

Run locally:

```powershell
npm ci
npm run lint
npm test
npm run build
npm run desktop:dist
```

GitHub Actions has passed dependency installation, lint, tests, production build and Windows x64 installer packaging on the latest desktop branch revision. The project owner then downloaded that workflow artifact, installed it on a Windows laptop and confirmed that the installed app launches and works. This is a manual smoke test of installation and basic app operation; it is not a test of physical DMX output.

## Known limitations and commissioning

- The FT232R serial worker is experimental. A USB serial device identity and a COM port do not prove that the adapter has the required RS-485/DMX electrical interface. Confirm its hardware design and driver.
- The PowerShell worker uses 250000 baud, 8N2, break/mark timing and a serial stream. It must be validated with a DMX analyzer before fixtures are connected.
- Art-Net, sACN multicast membership/network routing, OSC input, RDM discovery, Windows sleep/resume, crash recovery and shutdown need a real Windows/network/hardware commissioning pass.
- The watchdog sends zero frames when fresh console frames stop arriving. This is intentionally conservative; test the desired console recovery behavior before relying on it in a live show.
- Installer signing, publisher identity and branded icon assets remain release/distribution tasks.

Never arm a live rig solely because automated software checks or a successful app launch pass. Commission with a DMX monitor, then test on isolated fixtures before connecting the full rig.
