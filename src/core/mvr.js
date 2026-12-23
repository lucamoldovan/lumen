const decoder = new TextDecoder('utf-8');
function crc32(bytes) { let crc = 0xffffffff; for (const byte of bytes) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); } return (crc ^ 0xffffffff) >>> 0; }
const readU16 = (view, offset) => view.getUint16(offset, true);
const readU32 = (view, offset) => view.getUint32(offset, true);

async function inflateRaw(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser does not support ZIP deflate decompression');
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function readMvrArchive(file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > 200 * 1024 * 1024) throw new Error('MVR file exceeds the 200 MB safety limit');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const min = Math.max(0, bytes.length - 65557);
  let eocd = -1;
  for (let offset = bytes.length - 22; offset >= min; offset--) {
    if (readU32(view, offset) === 0x06054b50) { eocd = offset; break; }
  }
  if (eocd < 0) throw new Error('MVR archive directory was not found');
  const count = readU16(view, eocd + 10);
  let cursor = readU32(view, eocd + 16);
  const files = new Map();
  let totalUncompressed = 0, fileCount = 0;
  for (let index = 0; index < count; index++) {
    if (readU32(view, cursor) !== 0x02014b50) throw new Error('MVR archive has a malformed directory entry');
    const flags = readU16(view, cursor + 8), method = readU16(view, cursor + 10), expectedCrc = readU32(view, cursor + 16), compressedSize = readU32(view, cursor + 20), uncompressedSize = readU32(view, cursor + 24);
    const nameLength = readU16(view, cursor + 28), extraLength = readU16(view, cursor + 30);
    const commentLength = readU16(view, cursor + 32), localOffset = readU32(view, cursor + 42);
    const name = decoder.decode(bytes.subarray(cursor + 46, cursor + 46 + nameLength));
    cursor += 46 + nameLength + extraLength + commentLength;
    if (name.endsWith('/')) continue;
    fileCount++;
    if (flags & 1) throw new Error('Encrypted MVR archives are not supported');
    if (uncompressedSize > 32 * 1024 * 1024 || (totalUncompressed += uncompressedSize) > 128 * 1024 * 1024) throw new Error('MVR archive exceeds the decompression safety limit');
    if (!name.toLowerCase().endsWith('generalscenedescription.xml')) continue;
    if (readU32(view, localOffset) !== 0x04034b50) throw new Error('MVR archive has a malformed file entry');
    const localNameLength = readU16(view, localOffset + 26), localExtraLength = readU16(view, localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.subarray(dataStart, dataStart + compressedSize);
    let output;
    if (dataStart + compressedSize > bytes.length) throw new Error('MVR archive file data is truncated');
    if (method === 0) output = compressed.slice();
    else if (method === 8) output = await inflateRaw(compressed);
    else throw new Error('Unsupported MVR ZIP compression method: ' + method);
    if (output.length !== uncompressedSize || crc32(output) !== expectedCrc) throw new Error('MVR archive checksum or uncompressed size is invalid');
    files.set(name, output);
  }
  const sceneEntry = [...files.entries()].find(([name]) => name.toLowerCase().endsWith('generalscenedescription.xml'));
  if (!sceneEntry) throw new Error('MVR archive does not contain GeneralSceneDescription.xml');
  return { xml: decoder.decode(sceneEntry[1]), files, fileCount };
}

function attributesFromTag(tag) {
  const attributes = {};
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)) attributes[match[1]] = match[2];
  return attributes;
}

function decodeXml(value) {
  return String(value || '').replaceAll('&amp;', '&').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'");
}
function childText(body, tag) {
  const match = body.match(new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'i'));
  return match ? decodeXml(match[1].trim()) : '';
}
function parseAddress(text, breakId) {
  const value = String(text || '').trim();
  const universeAddress = /^(\\d+)\\.(\\d+)$/.exec(value);
  const absolute = /^(\\d+)$/.exec(value);
  const universe = universeAddress ? Number(universeAddress[1]) : 1;
  const address = universeAddress ? Number(universeAddress[2]) : absolute ? Number(absolute[1]) : NaN;
  if (!Number.isInteger(universe) || universe < 1 || universe > 63999 || !Number.isInteger(address) || address < 1 || address > 512) return null;
  return { universe, address, break: Number(breakId) || 0 };
}
function parseMatrix(body) {
  const match = body.match(/<Matrix\\b[^>]*>([\\s\\S]*?)<\\/Matrix>/i);
  if (!match) return null;
  const rows = [...match[1].matchAll(/\\{([^}]+)\\}/g)].map(row => row[1].split(',').map(Number));
  const translation = rows[3] || rows[rows.length - 1];
  if (!translation || translation.length < 2 || !Number.isFinite(translation[0]) || !Number.isFinite(translation[1])) return null;
  return { x: translation[0], y: translation[1] };
}
export function parseMvrScene(xml) {
  if (typeof xml !== 'string' || !/<GeneralSceneDescription\\b/i.test(xml)) throw new TypeError('Invalid MVR scene description XML');
  const fixtures = [], seenAddresses = new Set(), stack = [];
  const tagPattern = /<\\/?([A-Za-z0-9_.:-]+)\\b([^>]*)>/g;
  for (const match of xml.matchAll(tagPattern)) {
    const full = match[0], name = match[1].split(':').pop(), closing = full.startsWith('</'), selfClosing = /\\/\\s*>$/.test(full);
    if (closing) {
      for (let index = stack.length - 1; index >= 0; index--) if (stack[index].name === name) { stack.length = index; break; }
      continue;
    }
    const attrs = attributesFromTag(match[2]);
    if (name === 'Fixture') {
      const bodyStart = match.index + full.length;
      const closeAt = xml.indexOf('</Fixture>', bodyStart);
      const body = closeAt < 0 ? '' : xml.slice(bodyStart, closeAt);
      const addressMatches = [...body.matchAll(/<Address\\b([^>]*)>([^<]*)<\\/Address>/gi)];
      const addresses = addressMatches.map(item => { const addressAttrs = attributesFromTag(item[1]); return parseAddress(item[2], addressAttrs.break); }).filter(Boolean);
      if (!addresses.length) { if (!selfClosing && closeAt >= 0) tagPattern.lastIndex = closeAt + 10; continue; }
      const first = addresses[0], key = first.universe + ':' + first.address;
      if (seenAddresses.has(key)) throw new Error('MVR contains duplicate fixture start address U' + first.universe + ' / ' + first.address);
      seenAddresses.add(key);
      const group = [...stack].reverse().find(item => item.name === 'GroupObject')?.attrs.name || [...stack].reverse().find(item => item.name === 'Layer')?.attrs.name || 'MVR Import';
      const gdtfSpec = childText(body, 'GDTFSpec') || attrs.fixtureTypeId || attrs.fixtureType || 'MVR Fixture';
      const gdtfMode = childText(body, 'GDTFMode');
      const matrix = parseMatrix(body);
      const directPosition = body.match(/<Position\\b([^>]*)\\/?>/i);
      const direct = directPosition ? attributesFromTag(directPosition[1]) : {};
      const manufacturer = gdtfSpec.includes('@') ? gdtfSpec.split('@')[0] : '';
      fixtures.push({
        id: fixtures.length + 1,
        name: decodeXml(attrs.name || attrs.uuid || 'MVR Fixture ' + (fixtures.length + 1)),
        type: gdtfSpec.replace(/\\.gdtf$/i, ''),
        manufacturer,
        group,
        uni: first.universe,
        addr: first.address,
        profileId: undefined,
        dim: 0,
        pan: 128,
        tilt: 128,
        color: '#ffffff',
        gobo: 'Open',
        beam: 'Unknown',
        ...(matrix ? { mvrX: matrix.x, mvrY: matrix.y } : {}),
        ...(Number.isFinite(Number(direct.x)) ? { x: Number(direct.x) } : {}),
        ...(Number.isFinite(Number(direct.y)) ? { y: Number(direct.y) } : {}),
        mvrUuid: attrs.uuid || '',
        mvrFixtureId: childText(body, 'FixtureID'),
        mvrGdtfSpec: gdtfSpec,
        mvrMode: gdtfMode,
        mvrAddresses: addresses,
        multiBreak: addresses.length > 1,
        needsPersonality: true,
      });
      if (closeAt >= 0) tagPattern.lastIndex = closeAt + 10;
      continue;
    }
    if (!selfClosing) stack.push({ name, attrs });
  }
  const positioned = fixtures.filter(fixture => Number.isFinite(fixture.mvrX) && Number.isFinite(fixture.mvrY));
  if (positioned.length) {
    const xs = positioned.map(fixture => fixture.mvrX), ys = positioned.map(fixture => fixture.mvrY);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    for (const fixture of positioned) {
      fixture.x = maxX === minX ? 50 : 5 + (fixture.mvrX - minX) / (maxX - minX) * 90;
      fixture.y = maxY === minY ? 50 : 5 + (fixture.mvrY - minY) / (maxY - minY) * 90;
      delete fixture.mvrX; delete fixture.mvrY;
    }
  }
  if (!fixtures.length) throw new Error('No addressed fixtures were found in the MVR scene');
  return fixtures;
}
export async function importMvrFile(file) {
  const archive = await readMvrArchive(file);
  const fixtures = parseMvrScene(archive.xml);
  return { fixtures, fileCount: archive.fileCount, xml: archive.xml };
}
