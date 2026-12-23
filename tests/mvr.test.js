import test from 'node:test';
import assert from 'node:assert/strict';
import { readMvrArchive, parseMvrScene, importMvrFile, buildMvrArchive, buildMvrSceneXml } from '../src/core/mvr.js';

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function makeStoredZip(path, text) {
  const name = new TextEncoder().encode(path), data = new TextEncoder().encode(text), crc = crc32(data);
  const local = new Uint8Array(30 + name.length + data.length), lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint32(14, crc, true);
  lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, name.length, true);
  local.set(name, 30); local.set(data, 30 + name.length);
  const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
  cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
  cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
  cv.setUint16(28, name.length, true); central.set(name, 46);
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true);
  ev.setUint32(12, central.length, true); ev.setUint32(16, local.length, true);
  return new Blob([local, central, end]);
}
const xml = '<GeneralSceneDescription verMajor="1" verMinor="6"><Scene><Layers><Layer name="Stage"><ChildList><GroupObject name="FOH"><ChildList><Fixture uuid="abc" name="Spot 1"><Matrix>{1,0,0}{0,1,0}{0,0,1}{1000,2000,0}</Matrix><GDTFSpec>Robe@MegaPointe.gdtf</GDTFSpec><GDTFMode>Standard</GDTFMode><Addresses><Address break="0">1.2</Address></Addresses><FixtureID>101</FixtureID></Fixture></ChildList></GroupObject><Fixture uuid="def" name="Wash 1"><GDTFSpec>Martin@MAC Aura.gdtf</GDTFSpec><GDTFMode>Extended</GDTFMode><Addresses><Address break="0">25</Address></Addresses></Fixture></ChildList></Layer></Layers></Scene></GeneralSceneDescription>';

test('MVR scene parser extracts addressed fixtures without inventing personalities', () => {
  const fixtures = parseMvrScene(xml);
  assert.equal(fixtures.length, 2);
  assert.equal(fixtures[0].uni, 1);
  assert.equal(fixtures[0].addr, 2);
  assert.equal(fixtures[0].x, 50);
  assert.equal(fixtures[0].y, 50);
  assert.equal(fixtures[0].group, 'FOH');
  assert.equal(fixtures[0].mvrGdtfSpec, 'Robe@MegaPointe.gdtf');
  assert.equal(fixtures[0].mvrMode, 'Standard');
  assert.equal(fixtures[0].mvrFixtureId, '101');
  assert.equal(parseMvrScene(xml.replace('name="Spot 1"', "name='Spot 1'"))[0].name, 'Spot 1');
  assert.equal(fixtures[1].uni, 1);
  assert.equal(fixtures[1].addr, 25);
  assert.equal(fixtures[1].mvrMode, 'Extended');
  assert.equal(fixtures[1].profileId, undefined);
  assert.equal(fixtures[1].needsPersonality, true);
});
test('MVR multi-break fixtures preserve all break addresses and are flagged for safe handling', () => {
  const multi = xml.replace('<Address break="0">1.2</Address>', '<Address break="0">1.2</Address><Address break="1">2.3</Address>');
  const fixture = parseMvrScene(multi)[0];
  assert.equal(fixture.multiBreak, true);
  assert.equal(fixture.mvrAddresses.length, 2);
  assert.equal(fixture.mvrAddresses[1].break, 1);
  assert.equal(fixture.mvrAddresses[1].universe, 2);
});
test('MVR archive reader finds and reads GeneralSceneDescription.xml', async () => {
  const file = makeStoredZip('GeneralSceneDescription.xml', xml);
  const archive = await readMvrArchive(file);
  assert.equal(archive.files.size, 1);
  assert.equal(parseMvrScene(archive.xml).length, 2);
  assert.equal((await importMvrFile(file)).fixtures.length, 2);
});
test('MVR parser rejects duplicate fixture start addresses and malformed scenes', () => {
  const duplicate = xml.replace('>25</Address>','>1.2</Address>');
  assert.throws(() => parseMvrScene(duplicate), /duplicate fixture start address/i);
  assert.throws(() => parseMvrScene('<root/>'), /Invalid MVR/i);
});

test('MVR exporter writes a valid ZIP scene that round-trips fixture patch and groups', async () => {
  const blob = buildMvrArchive([
    { id: 11, name: 'Spot & Wash', group: 'FOH', uni: 3, addr: 101, x: 25, y: 75 },
    { id: 12, name: 'Multi Break', group: 'FOH', uni: 1, addr: 1, x: 80, y: 20, multiBreak: true, mvrAddresses: [{ break: 0, universe: 1, address: 1 }, { break: 1, universe: 2, address: 10 }] },
  ]);
  const archive = await readMvrArchive(blob);
  const fixtures = parseMvrScene(archive.xml);
  assert.equal(fixtures.length, 2);
  assert.equal(fixtures[0].name, 'Spot & Wash');
  assert.equal(fixtures[0].group, 'FOH');
  assert.equal(fixtures[0].uni, 3);
  assert.equal(fixtures[0].addr, 101);
  assert.equal(fixtures[1].multiBreak, true);
  assert.equal(fixtures[1].mvrAddresses.length, 2);
  assert.match(buildMvrSceneXml([{ id: 1, uni: 1, addr: 1 }]), /GeneralSceneDescription/);
});
