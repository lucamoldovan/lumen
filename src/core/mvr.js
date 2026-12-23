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

export function parseMvrScene(xml) {
  if (typeof xml !== 'string' || !xml.includes('GeneralSceneDescription')) throw new TypeError('Invalid MVR scene description XML');
  const fixtures = [];
  const seenAddresses = new Set();
  const pattern = /<Fixture\b([^>]*?)(?:\/>|>([\s\S]*?)<\/Fixture>)/g;
  for (const match of xml.matchAll(pattern)) {
    const attrs = attributesFromTag(match[1]);
    const body = match[2] || '';
    const addressMatch = body.match(/<Address\b[^>]*>([^<]+)<\/Address>/i);
    const addressText = addressMatch?.[1]?.trim() || attrs.address || '';
    const parsedAddress = /^(\d+)\.(\d+)$/.exec(addressText);
    if (!parsedAddress) continue;
    const universe = Number(parsedAddress[1]), address = Number(parsedAddress[2]);
    if (!Number.isInteger(universe) || universe < 1 || universe > 63999 || !Number.isInteger(address) || address < 1 || address > 512) continue;
    const key = universe + ':' + address;
    if (seenAddresses.has(key)) throw new Error('MVR contains duplicate fixture start address U' + universe + ' / ' + address);
    seenAddresses.add(key);
    const positionTag = body.match(/<Position\b([^>]*)\/?\s*>/i);
    const position = positionTag ? attributesFromTag(positionTag[1]) : {};
    fixtures.push({
      id: fixtures.length + 1,
      name: attrs.name || attrs.uuid || 'MVR Fixture ' + (fixtures.length + 1),
      type: attrs.fixtureTypeId || attrs.fixtureType || 'MVR Fixture',
      manufacturer: attrs.manufacturer || '',
      group: attrs.group || 'MVR Import',
      uni: universe,
      addr: address,
      profileId: undefined,
      dim: 0,
      pan: 128,
      tilt: 128,
      color: '#ffffff',
      gobo: 'Open',
      beam: 'Unknown',
      ...(Number.isFinite(Number(position.x)) ? { x: Number(position.x) } : {}),
      ...(Number.isFinite(Number(position.y)) ? { y: Number(position.y) } : {}),
      mvrUuid: attrs.uuid || '',
      needsPersonality: true,
    });
  }
  if (!fixtures.length) throw new Error('No addressed fixtures were found in the MVR scene');
  return fixtures;
}

export async function importMvrFile(file) {
  const archive = await readMvrArchive(file);
  const fixtures = parseMvrScene(archive.xml);
  return { fixtures, fileCount: archive.fileCount, xml: archive.xml };
}
