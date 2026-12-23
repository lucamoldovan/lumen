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
  for (const match of tag.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attributes[match[1]] = match[2] ?? match[3];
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
  const universeAddress = /^(\d+)\.(\d+)$/.exec(value);
  const absolute = /^(\d+)$/.exec(value);
  const universe = universeAddress ? Number(universeAddress[1]) : 1;
  const address = universeAddress ? Number(universeAddress[2]) : absolute ? Number(absolute[1]) : NaN;
  if (!Number.isInteger(universe) || universe < 1 || universe > 63999 || !Number.isInteger(address) || address < 1 || address > 512) return null;
  return { universe, address, break: Number(breakId) || 0 };
}
function parseMatrix(body) {
  const match = body.match(/<Matrix\b[^>]*>([\s\S]*?)<\/Matrix>/i);
  if (!match) return null;
  const rows = [...match[1].matchAll(/\{([^}]+)\}/g)].map(row => row[1].split(',').map(Number));
  const translation = rows[3] || rows[rows.length - 1];
  if (!translation || translation.length < 2 || !Number.isFinite(translation[0]) || !Number.isFinite(translation[1])) return null;
  return { x: translation[0], y: translation[1] };
}
export function parseMvrScene(xml) {
  if (typeof xml !== 'string' || !/<GeneralSceneDescription\b/i.test(xml)) throw new TypeError('Invalid MVR scene description XML');
  const fixtures = [], seenAddresses = new Set(), stack = [];
  const tagPattern = /<\/?([A-Za-z0-9_.:-]+)\b([^>]*)>/g;
  for (const match of xml.matchAll(tagPattern)) {
    const full = match[0], name = match[1].split(':').pop(), closing = full.startsWith('</'), selfClosing = /\/\s*>$/.test(full);
    if (closing) {
      for (let index = stack.length - 1; index >= 0; index--) if (stack[index].name === name) { stack.length = index; break; }
      continue;
    }
    const attrs = attributesFromTag(match[2]);
    if (name === 'Fixture') {
      const bodyStart = match.index + full.length;
      const closeAt = xml.indexOf('</Fixture>', bodyStart);
      const body = closeAt < 0 ? '' : xml.slice(bodyStart, closeAt);
      const addressMatches = [...body.matchAll(/<Address\b([^>]*)>([^<]*)<\/Address>/gi)];
      const addresses = addressMatches.map(item => { const addressAttrs = attributesFromTag(item[1]); return parseAddress(item[2], addressAttrs.break); }).filter(Boolean);
      if (!addresses.length) { if (!selfClosing && closeAt >= 0) tagPattern.lastIndex = closeAt + 10; continue; }
      const first = addresses[0];
      for (const address of addresses) { const key = address.break + ':' + address.universe + ':' + address.address; if (seenAddresses.has(key)) throw new Error('MVR contains duplicate fixture start address on break ' + address.break + ' · U' + address.universe + ' / ' + address.address); seenAddresses.add(key); }
      const group = [...stack].reverse().find(item => item.name === 'GroupObject')?.attrs.name || [...stack].reverse().find(item => item.name === 'Layer')?.attrs.name || 'MVR Import';
      const gdtfSpec = childText(body, 'GDTFSpec') || attrs.fixtureTypeId || attrs.fixtureType || 'MVR Fixture';
      const gdtfMode = childText(body, 'GDTFMode');
      const matrix = parseMatrix(body);
      const directPosition = body.match(/<Position\b([^>]*)\/?>/i);
      const direct = directPosition ? attributesFromTag(directPosition[1]) : {};
      const manufacturer = gdtfSpec.includes('@') ? gdtfSpec.split('@')[0] : '';
      fixtures.push({
        id: fixtures.length + 1,
        name: decodeXml(attrs.name || attrs.uuid || 'MVR Fixture ' + (fixtures.length + 1)),
        type: gdtfSpec.replace(/\.gdtf$/i, ''),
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

const xmlEscape = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&apos;');
function fixtureUuid(fixture) {
  const value = String(fixture.mvrUuid || '');
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) return value;
  const suffix = Math.abs(Number(fixture.id) || 1).toString(16).slice(-12).padStart(12, '0');
  return globalThis.crypto?.randomUUID?.() || '00000000-0000-4000-8000-' + suffix;
}
export function buildMvrSceneXml(fixtures) {
  const valid = (fixtures || []).filter(fixture => Number.isInteger(Number(fixture.uni)) && Number(fixture.uni) > 0 && Number(fixture.uni) <= 63999 && Number.isInteger(Number(fixture.addr)) && Number(fixture.addr) >= 1 && Number(fixture.addr) <= 512);
  if (!valid.length) throw new Error('There are no addressed fixtures to export');
  const groups = new Map(), usedAddresses = new Set();
  for (const fixture of valid) { const key = fixture.group || 'Unassigned'; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(fixture); }
  let fixtureId = 1;
  const groupXml = [...groups.entries()].map(([groupName, members]) => {
    const children = members.map(fixture => {
      const addresses = fixture.multiBreak && Array.isArray(fixture.mvrAddresses) && fixture.mvrAddresses.length ? fixture.mvrAddresses : [{ break: 0, universe: Number(fixture.uni), address: Number(fixture.addr) }];
      const addressXml = addresses.map(address => { const universe = Number(address.universe), dmxAddress = Number(address.address), breakId = Number(address.break || 0); if (!Number.isInteger(universe) || universe < 1 || universe > 63999 || !Number.isInteger(dmxAddress) || dmxAddress < 1 || dmxAddress > 512 || !Number.isInteger(breakId) || breakId < 0) throw new Error('Fixture ' + fixture.name + ' has an invalid MVR DMX address'); const key = breakId + ':' + universe + ':' + dmxAddress; if (usedAddresses.has(key)) throw new Error('MVR export contains duplicate DMX addresses on break ' + breakId); usedAddresses.add(key); return '<Address break="' + breakId + '">' + universe + '.' + dmxAddress + '</Address>'; }).join('');
      const px = Number.isFinite(Number(fixture.x)) ? Math.max(0, Math.min(100, Number(fixture.x))) : 50, py = Number.isFinite(Number(fixture.y)) ? Math.max(0, Math.min(100, Number(fixture.y))) : 50;
      const x = Math.round(px * 100), y = Math.round(py * 100);
      const currentId = fixtureId++;
      return '<Fixture name="' + xmlEscape(fixture.name || ('Fixture ' + currentId)) + '" uuid="' + fixtureUuid(fixture) + '"><Matrix>{1,0,0}{0,1,0}{0,0,1}{' + x + ',' + y + ',0}</Matrix><Addresses>' + addressXml + '</Addresses><FixtureID>' + xmlEscape(fixture.id ?? currentId) + '</FixtureID><FixtureIDNumeric>' + currentId + '</FixtureIDNumeric><UnitNumber>0</UnitNumber><CustomId>0</CustomId></Fixture>';
    }).join('');
    return '<GroupObject name="' + xmlEscape(groupName) + '" uuid="' + fixtureUuid({ id: fixtureId + 100000 }) + '"><ChildList>' + children + '</ChildList></GroupObject>';
  }).join('');
  return '<?xml version="1.0" encoding="UTF-8"?><GeneralSceneDescription verMajor="1" verMinor="6" provider="LUMEN" providerVersion="0.1.0"><Scene><Layers><Layer name="LUMEN" uuid="' + fixtureUuid({ id: 900000 }) + '"><ChildList>' + groupXml + '</ChildList></Layer></Layers></Scene></GeneralSceneDescription>';
}
export function buildMvrArchive(fixtures) {
  const name = new TextEncoder().encode('GeneralSceneDescription.xml');
  const data = new TextEncoder().encode(buildMvrSceneXml(fixtures));
  const crc = crc32(data);
  const local = new Uint8Array(30 + name.length + data.length), lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
  lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true);
  local.set(name, 30); local.set(data, 30 + name.length);
  const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
  cv.setUint16(10, 0, true); cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, name.length, true);
  central.set(name, 46);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true); ev.setUint32(12, central.length, true); ev.setUint32(16, local.length, true);
  return new Blob([local, central, end], { type: 'application/vnd.gdtf.mvr' });
}
export function exportMvrFile(fixtures, filename = 'LUMEN-show.mvr') {
  const blob = buildMvrArchive(fixtures);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.style.display = 'none'; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
