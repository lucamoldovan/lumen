import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

const RELEASE_API = 'https://api.github.com/repos/lucamoldovan/lumen/releases/latest';
const RELEASE_PAGE = 'https://github.com/lucamoldovan/lumen/releases/latest';

function parseVersion(value) {
  const match = String(value || '').match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/);
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), prerelease: match[4] || '' } : null;
}

export function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] > b[key];
  }
  return Boolean(!a.prerelease && b.prerelease) || Boolean(a.prerelease && b.prerelease && a.prerelease.localeCompare(b.prerelease, undefined, { numeric: true }) > 0);
}

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'LUMEN-Desktop' }, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('GitHub Releases returned HTTP ' + response.status);
  return response.json();
}

export async function checkLatestRelease(currentVersion) {
  const release = await fetchJson(RELEASE_API);
  if (release.draft || release.prerelease || !parseVersion(release.tag_name)) throw new Error('The latest stable release has invalid metadata.');
  const installer = (release.assets || []).find(asset => /^LUMEN-Setup-.*-x64\.exe$/i.test(asset.name));
  const checksum = (release.assets || []).find(asset => asset.name === 'SHA256SUMS.txt');
  if (!installer || !checksum) throw new Error('The latest release is missing its Windows installer or SHA-256 checksum.');
  return {
    currentVersion,
    version: release.tag_name.replace(/^v/, ''),
    tag: release.tag_name,
    available: isNewerVersion(release.tag_name, currentVersion),
    notes: String(release.body || '').slice(0, 12000),
    releaseUrl: release.html_url || RELEASE_PAGE,
    installerUrl: installer.browser_download_url,
    installerName: installer.name,
    checksumUrl: checksum.browser_download_url
  };
}

export async function downloadVerifiedInstaller(release, destinationDirectory) {
  const allowedAsset = /^https:\/\/github\.com\/lucamoldovan\/lumen\/releases\/download\//.test(release.installerUrl);
  const allowedChecksum = /^https:\/\/github\.com\/lucamoldovan\/lumen\/releases\/download\//.test(release.checksumUrl);
  if (!allowedAsset || !allowedChecksum || !/^LUMEN-Setup-.*-x64\.exe$/i.test(release.installerName)) throw new Error('Release asset URL is not trusted.');
  const [installerResponse, checksumResponse] = await Promise.all([
    fetch(release.installerUrl, { signal: AbortSignal.timeout(120000) }),
    fetch(release.checksumUrl, { signal: AbortSignal.timeout(30000) })
  ]);
  if (!installerResponse.ok || !installerResponse.body || !checksumResponse.ok) throw new Error('Could not download the release installer or checksum.');
  const checksumText = await checksumResponse.text();
  const entry = checksumText.split(/\r?\n/).find(line => line.trim().endsWith('  ' + release.installerName));
  const expected = entry?.trim().split(/\s+/)[0]?.toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(expected || '')) throw new Error('The release does not contain a valid SHA-256 checksum for this installer.');
  await mkdir(destinationDirectory, { recursive: true });
  const destination = path.join(destinationDirectory, release.installerName);
  const temporary = destination + '.download';
  const hash = createHash('sha256');
  const { Transform } = await import('node:stream');
  let downloadedBytes = 0;
  const meter = new Transform({ transform(chunk, encoding, callback) {
    downloadedBytes += chunk.length;
    if (downloadedBytes > 1024 * 1024 * 1024) return callback(new Error('The update installer exceeds the 1 GB safety limit.'));
    hash.update(chunk); callback(null, chunk);
  } });
  try {
    await pipeline(installerResponse.body, meter, createWriteStream(temporary, { flags: 'w' }));
    if (hash.digest('hex') !== expected) throw new Error('Installer SHA-256 verification failed. The downloaded file was rejected.');
    await rm(destination, { force: true });
    await rename(temporary, destination);
    return destination;
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
