# LUMEN releases

## What each release contains

A stable release is created from a tested semantic-version tag such as `v1.0.0`. GitHub Actions checks out that exact source, installs lockfile dependencies, sets the packaged app version from the tag, runs lint/tests/build, creates the Windows x64 NSIS installer, calculates its SHA-256 checksum and publishes a GitHub Release.

Each release must contain:
- `LUMEN-Setup-<version>-x64.exe` — Windows installer.
- `SHA256SUMS.txt` — SHA-256 checksum for the installer.
- GitHub-generated release notes.

The durable installer is the GitHub Release asset, not the temporary Actions artifact. Do not tag an untested commit.

## Versioning

Use semantic versions. Patch (v1.0.1) is for fixes, minor (v1.1.0) for backwards-compatible features, and major (v2.0.0) for substantial changes that may affect show files, workflows or compatibility. A suffix such as v1.1.0-rc.1 creates a prerelease; the in-app updater intentionally ignores prereleases.

The workflow writes the tag version into the packaged app metadata at build time. The development version in the repository remains unchanged.

## Creating the first and later releases

1. Merge the reviewed changes into `main`.
2. Confirm the main-branch CI run succeeds, including the Windows installer build.
3. Create and push a new tag on that tested commit. Example PowerShell commands:
   ```powershell
   git switch main
   git pull
   git tag v1.0.0
   git push origin v1.0.0
   ```
4. Monitor **LUMEN Windows release** in GitHub Actions.
5. Open GitHub Releases and verify that the versioned EXE, `SHA256SUMS.txt`, and release notes are attached.

The workflow can also be started manually for an existing tag. It does not create a tag or choose which source should be released.

## In-app updater

The Windows desktop app checks the official `lucamoldovan/lumen` stable GitHub Releases feed on startup and when the operator selects **Check for updates** in the LUMEN brand menu.

When a newer stable release is available:
1. Review the version and release notes in the app.
2. Select **Download update**. LUMEN downloads the official x64 NSIS installer and verifies its SHA-256 against the checksum file attached to that release.
3. Save the show, then select **Install & restart** and confirm the prompt.
4. LUMEN shuts down its local bridge before launching the installer.

This is a user-confirmed update, not a silent background replacement. Development builds do not download or install releases. The updater is Windows x64 / NSIS specific and requires a published stable release with both expected assets. The first release is the baseline; the updater cannot offer an update until a stable release exists.

## Security and operational limitations

- Only download releases from the official GitHub repository.
- SHA-256 detects corruption or mismatched files; because the checksum is published alongside the installer, it is not a substitute for a trusted publisher code signature.
- The installer is currently unsigned. Windows SmartScreen may show an unknown-publisher warning.
- Always save and back up show files before installing. User show data is stored separately from the application install directory.
- A successful CI installer build does not prove that the installer can update an already-running Windows installation. Complete a real two-version Windows update test before treating the updater as production-verified.
- Do not claim physical DMX output is verified unless it has been tested on the target hardware.
