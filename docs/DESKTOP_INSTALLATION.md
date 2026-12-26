# Install LUMEN Desktop on Windows

This guide covers the standalone Electron build on Windows 10/11 x64. The desktop app is the primary operator application: install it once and launch it like a normal Windows program. You do **not** need Node.js, npm, a terminal, Vite, a separate local server, or a manually started bridge on the computer that only runs the installer.

> **Build status matters:** use an installer artifact only from a completed, successful GitHub Actions run for the main branch. A successful Linux verification job by itself is not enough; the Windows installer job must also succeed.

## Verified installation

The project owner has downloaded the Windows installer produced by GitHub Actions, extracted it, installed LUMEN, and confirmed that the installed application launches and works on the laptop. This confirms the Windows installer and basic desktop startup path on that machine. It does **not** certify physical Art-Net/sACN/USB DMX output or fixture personalities.

## Install the prebuilt Windows installer (recommended)

### Stable release (recommended)

1. Open [LUMEN GitHub Releases](https://github.com/lucamoldovan/lumen/releases).
2. Open the newest release marked as the latest stable release.
3. Download the LUMEN-Setup-<version>-x64.exe asset directly; no ZIP extraction is required.
4. Optionally verify its SHA-256 hash against SHA256SUMS.txt attached to the same release.
5. Run the EXE and follow the setup wizard. The installer upgrades the existing LUMEN installation.

### Development build (temporary artifact)

The Actions artifact route is useful for testing a commit before it is formally released:

1. Open the [latest LUMEN desktop workflow runs](https://github.com/lucamoldovan/lumen/actions/workflows/ci.yml).
2. Open the latest completed **LUMEN checks** run for the main branch. Confirm the overall run is successful and that both `verify` and `windows-installer` completed successfully.
3. Open that workflow run and find the **Artifacts** section near the bottom.
4. Download **LUMEN-Windows-Installer**. GitHub downloads it as a ZIP archive. Extract the ZIP to a normal folder.
5. Inside the extracted folder, run the `.exe` installer. The installer is named similar to `LUMEN-Setup-0.0.0-x64.exe`.
6. Follow the setup wizard. The default per-user installation is appropriate for a first test. You can leave the desktop shortcut and Start Menu shortcut enabled.
7. Launch **LUMEN** from the Start Menu or desktop shortcut.

GitHub requires you to be signed in with read access to download workflow artifacts. The current workflow retains this installer artifact for 14 days, so it may expire; if it has expired, use a newer successful run.

## First launch

- Wait for the console window to finish opening. Electron starts the local bridge before it displays the console.
- You should not need to open PowerShell or Command Prompt or start any background script.
- If Windows Firewall asks about network access, allow LUMEN only on the network profiles you actually use for your lighting network. Art-Net and sACN need suitable local network access; do not enable broader access unnecessarily.
- Start in simulation / with physical output disarmed. Check the UI and show-file workflows before connecting any fixtures.
- Use the application's native show open/save controls to test importing and exporting a show file.

## Remove LUMEN

Close LUMEN, then use **Windows Settings → Apps → Installed apps → LUMEN → Uninstall** (or the LUMEN uninstaller in its installation folder).

## Option B — build the installer yourself

Use this if you want to build from source on your Windows development machine.

Requirements:
- Windows 10/11 x64
- Git
- Node.js 22 (the CI build uses Node 22)
- npm, included with Node.js

In PowerShell:

```powershell
git clone https://github.com/lucamoldovan/lumen.git
cd lumen
npm ci
npm run desktop:dist
```

When the build finishes, open the repository's `release\` folder and run the generated `LUMEN-Setup-*-x64.exe`.

To run the desktop app from source without creating an installer:

```powershell
npm ci
npm run desktop
```

The desktop command starts Electron, and Electron starts the Vite development server itself. Do not separately start `npm run dev:ui`, `npm run bridge`, or another server when using `npm run desktop`.

## Troubleshooting

| Symptom | What to check |
|---|---|
| No installer appears in the ZIP | Confirm you downloaded the `LUMEN-Windows-Installer` artifact from the `windows-installer` job, not logs or another artifact. |
| GitHub says the artifact is unavailable | Artifacts expire after the configured retention period. Download from a newer successful run. |
| Windows displays an unknown-publisher / SmartScreen warning | This development installer is not code-signed. Only continue if you downloaded it from the LUMEN repository's successful Windows workflow run and trust that source. |
| The app opens but network output is unavailable | Check the selected network, Windows Firewall permissions and the target Art-Net/sACN node. Automated packaging does not certify network hardware. |
| USB adapter does not output DMX | The FT232R / AL00DG31 path is experimental. A COM port or successful serial write does not prove a valid DMX waveform. Do not connect a live rig; use a DMX analyzer and the commissioning procedure first. |
| App fails to start | Close it and retry. If it persists, record the Windows version, the installer artifact/run link and any visible error. Do not attempt to solve it by running random scripts as Administrator. |

## Important hardware warning

The desktop installer packages the experimental USB worker, but the FT232R adapter's electrical suitability for DMX512 and the worker's 250000 baud, 8N2, break/mark timing have **not** been certified. Art-Net/sACN software tests likewise do not prove that a physical node or fixture receives a valid signal.

Keep physical output disarmed until the output path has been checked with a DMX monitor and then tested on an isolated, non-critical fixture. Complete [Hardware commissioning](HARDWARE_COMMISSIONING.md) before connecting the full rig.

## Related documents

- [Desktop runtime and code audit](DESKTOP_CODE_AUDIT.md)
- [Desktop migration status](DESKTOP_MIGRATION.md)
- [Hardware commissioning](HARDWARE_COMMISSIONING.md)


## Updating from inside LUMEN

Click the **LUMEN** mark at the far left of the top bar to open the application menu. The menu shows the installed version and contains Software updates, Project & source, and Release history. Open Software updates to see the latest stable version and release notes.

Choose **CHECK FOR UPDATES** to query the official LUMEN GitHub Releases feed. When a newer stable release is available, choose **DOWNLOAD UPDATE**. LUMEN downloads the Windows x64 installer and checks its SHA-256 hash against the checksum file published with that release. Once the download is verified, choose **INSTALL & RESTART** and confirm the Windows installer prompt. Save your show before installing. LUMEN closes its local bridge and stops output services as it exits.

Development builds do not install updates. If the in-app check is unavailable, download the latest installer from the Releases page linked above and run it manually.
