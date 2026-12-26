# LUMEN releases

## What each release contains

A stable release is created by pushing a semantic-version tag such as v1.2.0. GitHub Actions checks out that exact tagged source, installs lockfile dependencies, sets the package version from the tag, runs lint/tests/build, creates the Windows x64 NSIS installer, calculates its SHA-256 checksum and publishes a GitHub Release.

Each GitHub Release contains:
- LUMEN-Setup-<version>-x64.exe — Windows installer.
- SHA256SUMS.txt — checksum for the installer.
- GitHub-generated release notes listing changes since the previous release, based on merged pull requests and commits.

The EXE attached to a GitHub Release is a durable download, unlike the short-lived Actions artifact. The release workflow is triggered only by a v* tag or manually with an existing tag. Do not tag an untested commit.

## Versioning

Use semantic versions. Patch (v1.0.1) is for fixes and small safe improvements; minor (v1.1.0) is for backwards-compatible features; major (v2.0.0) is for substantial changes that may affect show files, workflows or compatibility. A suffix such as v1.1.0-rc.1 creates a prerelease.

The workflow writes the tag version into the packaged app's package.json metadata at build time. The repository's development version remains unchanged until deliberately updated as part of normal development.

## Creating a release

1. Merge the intended, reviewed changes into main.
2. Confirm the main-branch CI run succeeds, including the Windows installer job.
3. Create and push a new tag pointing at the tested main commit. Example PowerShell commands: git switch main; git pull; git tag v1.0.0; git push origin v1.0.0.
4. Open GitHub Actions and monitor **LUMEN Windows release**.
5. When complete, open GitHub Releases. Confirm the EXE, checksum file and generated notes are attached.

The release workflow can also be started manually from the Actions page by selecting **LUMEN Windows release** and entering an existing semantic version tag. It builds and publishes that tag; it does not create a tag or decide which source should be released.

## Release notes: what changed

GitHub's generated notes use merged pull requests and commits since the previous release. Write descriptive PR titles and summaries so the release notes explain what changed in the operator interface, lighting engine, fixture, playback or protocol work, bug fixes, regressions, documentation, packaging and known limitations. Do not claim physical DMX functionality is verified unless it has actually been tested on hardware.

## Updating an installed copy

**Currently:** download the newest stable Windows installer from GitHub Releases and run it. The NSIS installer updates the installed application. Keep show files backed up before upgrades.

**Not yet implemented:** silent in-app download/install and automatic restart. This release pipeline only publishes the installer and release notes; it does not make the running app self-update.

## Security and integrity

- Download installers only from the official LUMEN GitHub Releases page.
- Compare the downloaded EXE's SHA-256 hash with the matching line in SHA256SUMS.txt if you want to verify file integrity.
- The installer is currently unsigned. Windows SmartScreen may show an unknown-publisher warning. A checksum detects accidental/corrupt changes but does not replace code signing or prove publisher identity.
- Never put credentials, tokens, private show files or venue-sensitive information into release notes or artifacts.


## In-app update behaviour

- Only the latest non-draft, non-prerelease release from the official `lucamoldovan/lumen` GitHub repository is considered.
- The update menu shows the installed version, latest stable version, release notes, and current update state.
- The operator can check manually, download the EXE, and install after a confirmation prompt.
- The installer download is rejected unless its SHA-256 matches the checksum published alongside that exact release asset.
- Development builds do not download or install updates.
- The current implementation is Windows x64 / NSIS specific. A release must have the expected `LUMEN-Setup-*-x64.exe` and `SHA256SUMS.txt` assets.
- Save the show before installation. Show files are stored separately from the application installation directory; keep normal show backups regardless.
- This checksum is an integrity check delivered over HTTPS, not a publisher code signature. The installer is currently unsigned, so Windows SmartScreen may show a warning. A trusted code-signing certificate remains a release-hardening task.
