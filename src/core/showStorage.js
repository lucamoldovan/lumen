const STORAGE_KEY = 'lumen.show.v1';
const SCHEMA_VERSION = 1;

export function createShowSnapshot(data = {}) {
  return {
    schemaVersion: SCHEMA_VERSION,
    app: 'LUMEN',
    savedAt: new Date().toISOString(),
    fixtures: data.fixtures || [],
    scenes: data.scenes || [],
    cues: data.cues || [],
    buskPresets: data.buskPresets || [],
    buskManualColumns: data.buskManualColumns || [],
    output: data.output || {},
    layouts: data.layouts || {},
  };
}

export function validateShowSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return { valid: false, errors: ['Show file is not an object'] };
  if (snapshot.app !== 'LUMEN') return { valid: false, errors: ['This is not a LUMEN show file'] };
  if (snapshot.schemaVersion !== SCHEMA_VERSION) return { valid: false, errors: ['Unsupported LUMEN show-file version'] };
  if (!Array.isArray(snapshot.fixtures) || !Array.isArray(snapshot.scenes)) return { valid: false, errors: ['Show file is missing fixtures or scenes'] };
  const errors = [];
  const ids = new Set();
  for (const fixture of snapshot.fixtures) {
    if (!fixture || typeof fixture !== 'object') { errors.push('A fixture record is malformed'); continue; }
    if (!Number.isInteger(Number(fixture.id)) || !Number.isInteger(Number(fixture.uni)) || !Number.isInteger(Number(fixture.addr))) errors.push('A fixture has invalid ID or patch data');
    if (ids.has(String(fixture.id))) errors.push(`Duplicate fixture ID: ${fixture.id}`);
    ids.add(String(fixture.id));
    if (fixture.addr < 1 || fixture.addr > 512) errors.push(`${fixture.name || fixture.id}: address outside DMX universe`);
  }
  return { valid: errors.length === 0, errors };
}

export function saveShowToBrowser(snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    return { ok: true, savedAt: snapshot.savedAt };
  } catch (error) {
    return { ok: false, error: error?.message || 'Browser storage unavailable' };
  }
}

export function loadShowFromBrowser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const validation = validateShowSnapshot(parsed);
    return validation.valid ? parsed : null;
  } catch {
    return null;
  }
}

export function exportShowFile(snapshot) {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `lumen-show-${new Date().toISOString().replace(/[:.]/g, '-')}.lumen.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export async function importShowFile(file) {
  const text = await file.text();
  let snapshot;
  try { snapshot = JSON.parse(text); } catch { return { ok: false, errors: ['Invalid JSON file'] }; }
  const validation = validateShowSnapshot(snapshot);
  return validation.valid ? { ok: true, snapshot } : { ok: false, errors: validation.errors };
}
