import { GENERIC_PROFILES, LOCAL_SHOW_PROFILES, getProfile, validateProfile } from './fixtureProfiles.js';
import { validatePhaser } from './phaser.js';
import { validateEffect } from './effectsEngine.js';
import { validateMidiBinding } from './midi.js';
import { validateOscBinding } from './osc.js';
import { validateOutputConfig } from './outputSafety.js';

const STORAGE_KEY = 'lumen.show.v1';
const SCHEMA_VERSION = 2;

export function createShowSnapshot(data = {}) {
  return { schemaVersion: SCHEMA_VERSION, app: 'LUMEN', savedAt: new Date().toISOString(), fixtures: data.fixtures || [], scenes: data.scenes || [], fixtureGroups: [...new Set([...(data.fixtureGroups || []), ...(data.fixtures || []).map(fixture => fixture.group).filter(Boolean)])], cues: data.cues || [], cueTracks: Math.max(1, Number(data.cueTracks) || 1, Math.max(0, ...(data.cues || []).map(cue => Number(cue.track || 0) + 1))), attributePresets: data.attributePresets || [], midiBindings: data.midiBindings || [], oscBindings: data.oscBindings || [], buskPresets: data.buskPresets || [], buskManualColumns: data.buskManualColumns || [], customProfiles: data.customProfiles || [], phasers: data.phasers || [], effects: data.effects || [], output: data.output || {}, layouts: data.layouts || {} };
}

export function validateShowSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return { valid: false, errors: ['Show file is not an object'] };
  if (snapshot.app !== 'LUMEN') return { valid: false, errors: ['This is not a LUMEN show file'] };
  if (![1, SCHEMA_VERSION].includes(snapshot.schemaVersion)) return { valid: false, errors: ['Unsupported LUMEN show-file version'] };
  if (!Array.isArray(snapshot.fixtures) || !Array.isArray(snapshot.scenes)) return { valid: false, errors: ['Show file is missing fixtures or scenes'] };
  if (snapshot.fixtureGroups !== undefined && (!Array.isArray(snapshot.fixtureGroups) || snapshot.fixtureGroups.some(group => typeof group !== 'string' || !group.trim()))) return { valid: false, errors: ['Fixture groups must be an array of non-empty names'] };
  const errors = [];
  const sceneIcons = new Set(['palette', 'zap', 'rainbow', 'sun', 'moon', 'waves', 'sparkles', 'music', 'flame', 'snowflake', 'pulse', 'spotlight', 'circle-off']);
  for (const [index, scene] of snapshot.scenes.entries()) {
    if (!scene || typeof scene !== 'object' || Array.isArray(scene)) { errors.push('Scene ' + (index + 1) + ' is malformed'); continue; }
    if (scene.name !== undefined && (typeof scene.name !== 'string' || !scene.name.trim())) errors.push('Scene ' + (index + 1) + ' has an invalid name');
    if (scene.tileColor !== undefined && (typeof scene.tileColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(scene.tileColor))) errors.push('Scene ' + (scene.name || index + 1) + ' has an invalid tile color');
    if (scene.icon !== undefined && !sceneIcons.has(scene.icon)) errors.push('Scene ' + (scene.name || index + 1) + ' has an unsupported icon');
  }
  if (snapshot.cueTracks !== undefined && (!Number.isInteger(snapshot.cueTracks) || snapshot.cueTracks < 1 || snapshot.cueTracks > 128)) return { valid: false, errors: ['Cue track count must be an integer from 1 to 128'] };
  const ids = new Set(), profileIds = new Set([...GENERIC_PROFILES, ...LOCAL_SHOW_PROFILES].map(profile => profile.id)), occupied = new Map();
  for (const key of ['cues', 'attributePresets', 'midiBindings', 'oscBindings', 'buskPresets', 'buskManualColumns', 'customProfiles', 'phasers', 'effects']) if (snapshot[key] !== undefined && !Array.isArray(snapshot[key])) errors.push(`${key} must be an array`);
  for (const fixture of snapshot.fixtures) {
    if (!fixture || typeof fixture !== 'object' || Array.isArray(fixture)) { errors.push('A fixture record is malformed'); continue; }
    const id = Number(fixture.id), universe = Number(fixture.uni), address = Number(fixture.addr);
    if (!Number.isInteger(id) || id < 1 || !Number.isInteger(universe) || universe < 1 || universe > 63999 || !Number.isInteger(address)) errors.push('A fixture has invalid ID or patch data');
    if (ids.has(String(fixture.id))) errors.push(`Duplicate fixture ID: ${fixture.id}`);
    ids.add(String(fixture.id));
    if (address < 1 || address > 512) errors.push(`${fixture.name || fixture.id}: address outside DMX universe`);
    const profile = getProfile(fixture.profileId, snapshot.customProfiles || []);
    if (fixture.profileId && !profile) errors.push(`${fixture.name || fixture.id}: fixture profile ${fixture.profileId} is missing from this show`);
    if (fixture.multiBreak && (!Array.isArray(fixture.mvrAddresses) || fixture.mvrAddresses.length < 2)) errors.push(`${fixture.name || fixture.id}: multi-break fixture is missing its break addresses`);
    if (fixture.mvrAddresses !== undefined && !Array.isArray(fixture.mvrAddresses)) errors.push(`${fixture.name || fixture.id}: MVR addresses must be an array`);
    for (const breakAddress of Array.isArray(fixture.mvrAddresses) ? fixture.mvrAddresses : []) if (!Number.isInteger(Number(breakAddress.break)) || Number(breakAddress.break) < 0 || !Number.isInteger(Number(breakAddress.universe)) || Number(breakAddress.universe) < 1 || Number(breakAddress.universe) > 63999 || !Number.isInteger(Number(breakAddress.address)) || Number(breakAddress.address) < 1 || Number(breakAddress.address) > 512) errors.push(`${fixture.name || fixture.id}: invalid MVR break address`);
    if (profile && Number.isInteger(address) && address >= 1 && address + profile.channels - 1 > 512) errors.push(`${fixture.name || fixture.id}: fixture footprint crosses universe boundary`);
    if (profile && Number.isInteger(address) && address >= 1 && address + profile.channels - 1 <= 512) {
      for (let slot = address; slot < address + profile.channels; slot++) {
        const key = `${universe}:${slot}`;
        if (occupied.has(key)) { errors.push(`${fixture.name || fixture.id}: DMX footprint overlaps fixture ${occupied.get(key)} at U${universe} / ${slot}`); break; }
      }
      for (let slot = address; slot < address + profile.channels; slot++) occupied.set(`${universe}:${slot}`, fixture.name || fixture.id);
    }
  }
  const sceneIds = new Set(snapshot.scenes.map(scene => String(scene?.id)).filter(id => id !== 'undefined'));
  const fixtureIds = new Set(snapshot.fixtures.map(fixture => String(fixture?.id)));
  const cueTrackCount = Math.max(1, Number(snapshot.cueTracks) || 1);
  for (const [index, cue] of (Array.isArray(snapshot.cues) ? snapshot.cues : []).entries()) {
    if (!cue || typeof cue !== 'object' || Array.isArray(cue)) { errors.push(`Cue ${index + 1} is malformed`); continue; }
    const track = Number(cue.track || 0);
    if (!Number.isInteger(track) || track < 0 || track >= cueTrackCount) errors.push(`Cue ${cue.n || index + 1}: track is outside the saved timeline`);
    for (const field of ['timelineStart', 'duration', 'fadeIn', 'fadeOut', 'delay']) {
      if (cue[field] !== undefined && (!Number.isFinite(Number(cue[field])) || Number(cue[field]) < 0 || (field === 'duration' && Number(cue[field]) <= 0))) errors.push(`Cue ${cue.n || index + 1}: invalid ${field}`);
    }
    if (cue.fixtureValues !== undefined && (!cue.fixtureValues || typeof cue.fixtureValues !== 'object' || Array.isArray(cue.fixtureValues))) errors.push(`Cue ${cue.n || index + 1}: fixture values must be an object`);
    if (cue.sceneId !== undefined && cue.sceneId !== null && !sceneIds.has(String(cue.sceneId))) errors.push(`Cue ${cue.n || index + 1}: referenced scene does not exist`);
    for (const fixtureId of Object.keys(cue.fixtureValues || {})) if (!fixtureIds.has(String(fixtureId))) errors.push(`Cue ${cue.n || index + 1}: references missing fixture ${fixtureId}`);
    if (cue.flashMode !== undefined && !['HTP', 'LTP', 'FLASH'].includes(cue.flashMode)) errors.push(`Cue ${cue.n || index + 1}: unsupported flash mode`);
    if (cue.priority !== undefined && !['HTP', 'LTP'].includes(cue.priority)) errors.push(`Cue ${cue.n || index + 1}: unsupported playback priority`);
  }
  for (const profile of Array.isArray(snapshot.customProfiles) ? snapshot.customProfiles : []) {
    if (profileIds.has(profile?.id)) errors.push(`Duplicate custom profile ID: ${profile?.id}`);
    profileIds.add(profile?.id);
    errors.push(...validateProfile(profile).map(message => `Profile ${profile?.name || profile?.id}: ${message}`));
  }
  if (snapshot.phasers !== undefined && !Array.isArray(snapshot.phasers)) errors.push('Phasers must be an array');
  for (const phaser of Array.isArray(snapshot.phasers) ? snapshot.phasers : []) errors.push(...validatePhaser(phaser).map(message => `Phaser ${phaser?.name || phaser?.id || ''}: ${message}`));
  for (const effect of Array.isArray(snapshot.effects) ? snapshot.effects : []) errors.push(...validateEffect(effect).map(message => `Effect ${effect?.name || effect?.id || ''}: ${message}`));
  const midiIds = new Set();
  for (const binding of Array.isArray(snapshot.midiBindings) ? snapshot.midiBindings : []) {
    for (const message of validateMidiBinding(binding)) errors.push('MIDI binding: ' + message);
    if (midiIds.has(binding?.id)) errors.push('Duplicate MIDI binding ID: ' + binding?.id);
    midiIds.add(binding?.id);
  }
  const oscIds = new Set();
  for (const binding of Array.isArray(snapshot.oscBindings) ? snapshot.oscBindings : []) {
    for (const message of validateOscBinding(binding)) errors.push('OSC binding: ' + message);
    if (oscIds.has(binding?.id)) errors.push('Duplicate OSC binding ID: ' + binding?.id);
    oscIds.add(binding?.id);
  }
  const presetIds = new Set();
  for (const preset of Array.isArray(snapshot.attributePresets) ? snapshot.attributePresets : []) {
    if (!preset || typeof preset !== 'object' || !Number.isInteger(Number(preset.id)) || typeof preset.name !== 'string' || !preset.name.trim() || !['Dimmer', 'Position', 'Color', 'Gobo', 'Beam'].includes(preset.attribute) || !preset.values || typeof preset.values !== 'object' || Array.isArray(preset.values)) errors.push('An attribute preset is malformed');
    const allowedValues = { Dimmer: ['dim'], Position: ['pan', 'tilt'], Color: ['color', 'red', 'green', 'blue', 'white'], Gobo: ['gobo'], Beam: ['beam', 'zoom', 'focus', 'strobe', 'shutter', 'prism'] };
    for (const [key, value] of Object.entries(preset?.values || {})) { if (!allowedValues[preset?.attribute]?.includes(key) || !['string', 'number'].includes(typeof value) || (typeof value === 'number' && !Number.isFinite(value)) || (['gobo', 'beam', 'shutter', 'prism', 'color'].includes(key) && typeof value !== 'string') || (['dim', 'pan', 'tilt', 'red', 'green', 'blue', 'white', 'zoom', 'focus', 'strobe'].includes(key) && typeof value !== 'number')) errors.push('An attribute preset contains an unsupported value'); if (typeof value === 'number' && (value < 0 || value > (key === 'dim' ? 100 : 65535))) errors.push('An attribute preset value is outside its supported range'); if (key === 'color' && typeof value === 'string' && !/^#[0-9a-f]{6}$/i.test(value)) errors.push('Color preset values must be six-digit hex colors'); }
    if (presetIds.has(preset?.id)) errors.push(`Duplicate attribute preset ID: ${preset?.id}`);
    presetIds.add(preset?.id);
  }
  if (snapshot.output !== undefined && (!snapshot.output || typeof snapshot.output !== 'object' || Array.isArray(snapshot.output))) errors.push('Output settings must be an object');
  else if (snapshot.output?.protocol) {
    if (!Array.isArray(snapshot.output.rows)) errors.push('Saved output routes must be an array');
    else {
      const enabledRows = snapshot.output.rows.filter(row => row?.enabled);
      if (snapshot.output.protocol === 'DMX-USB') {
        if (enabledRows.length !== 1 || !Number.isInteger(Number(enabledRows[0]?.universe)) || Number(enabledRows[0]?.universe) < 1 || Number(enabledRows[0]?.universe) > 63999) errors.push('Saved USB output must have exactly one valid enabled universe');
      } else {
        const protocol = snapshot.output.protocol === 'ART-NET' ? 'ART-NET' : snapshot.output.protocol === 'sACN' ? 'SACN' : null;
        if (!protocol) errors.push('Saved output protocol is unsupported');
        else if (enabledRows.length) {
          const routes = enabledRows.map(row => ({ universe: Number(row.universe), enabled: true, mode: row.mode, destination: row.destination }));
          const outputValidation = validateOutputConfig({ protocol, routes });
          if (!outputValidation.valid) errors.push(...outputValidation.errors.map(message => 'Saved output: ' + message));
        }
      }
    }
  }
  if (snapshot.layouts !== undefined && (!snapshot.layouts || typeof snapshot.layouts !== 'object' || Array.isArray(snapshot.layouts))) errors.push('Saved layouts must be an object');
  const stage = snapshot.layouts?.stage;
  if (stage !== undefined) {
    if (!stage || typeof stage !== 'object' || Array.isArray(stage)) errors.push('Stage layout is malformed');
    else {
      if (stage.width !== undefined && (!Number.isFinite(Number(stage.width)) || Number(stage.width) <= 0 || Number(stage.width) > 200)) errors.push('Stage width must be between 0 and 200');
      if (stage.depth !== undefined && (!Number.isFinite(Number(stage.depth)) || Number(stage.depth) <= 0 || Number(stage.depth) > 200)) errors.push('Stage depth must be between 0 and 200');
      if (stage.elements !== undefined && (!Array.isArray(stage.elements) || stage.elements.some(item => !item || typeof item !== 'object' || typeof item.id !== 'string' || !Number.isFinite(Number(item.x)) || !Number.isFinite(Number(item.y))))) errors.push('Stage elements must have IDs and finite positions');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function saveShowToBrowser(snapshot) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot)); return { ok: true, savedAt: snapshot.savedAt }; }
  catch (error) { return { ok: false, error: error?.message || 'Browser storage unavailable' }; }
}
export function loadShowFromBrowser() {
  try { const raw = localStorage.getItem(STORAGE_KEY); if (!raw) return null; const parsed = JSON.parse(raw); return validateShowSnapshot(parsed).valid ? parsed : null; }
  catch { return null; }
}
export function exportShowFile(snapshot) {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), anchor = document.createElement('a');
  anchor.href = url; anchor.download = `lumen-show-${new Date().toISOString().replace(/[:.]/g, '-')}.lumen.json`; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importShowFile(file) {
  const text = await file.text();
  let snapshot;
  try { snapshot = JSON.parse(text); } catch { return { ok: false, errors: ['Invalid JSON file'] }; }
  const validation = validateShowSnapshot(snapshot);
  return validation.valid ? { ok: true, snapshot } : { ok: false, errors: validation.errors };
}
