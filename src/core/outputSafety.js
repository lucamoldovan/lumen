const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;

export function validateOutputConfig(config = {}) {
  const errors = [];
  if (!['ART-NET', 'SACN'].includes(String(config.protocol || '').toUpperCase())) errors.push('Select Art-Net or sACN');
  if (!Array.isArray(config.routes) || !config.routes.length) errors.push('At least one output route is required');
  const seen = new Set();
  if (Array.isArray(config.routes) && !config.routes.some(route => route?.enabled)) errors.push('Enable at least one output route');
  for (const route of config.routes || []) {
    if (!route || typeof route !== 'object') { errors.push('An output route is malformed'); continue; }
    const universe = Number(route.universe);
    const protocol = String(config.protocol).toUpperCase();
    const min = protocol === 'ART-NET' ? 0 : 1;
    const max = protocol === 'SACN' ? 63999 : 32767;
    if (!Number.isInteger(universe) || universe < min || universe > max) errors.push(`Invalid output universe: ${route.universe}`);
    if (seen.has(universe)) errors.push(`Duplicate output universe: ${universe}`);
    seen.add(universe);
    if (route.enabled && !['Unicast', 'Broadcast', 'Multicast'].includes(route.mode)) errors.push(`Universe ${universe}: unsupported routing mode`);
    if (route.enabled && String(config.protocol).toUpperCase() === 'ART-NET' && route.mode === 'Multicast') errors.push(`Universe ${universe}: Art-Net routing supports unicast or broadcast, not sACN multicast`);
    if (route.enabled && String(config.protocol).toUpperCase() === 'ART-NET' && route.mode === 'Broadcast' && (!IPV4.test(String(route.destination || '')) || route.destination === '255.255.255.255')) errors.push(`Universe ${universe}: enter a valid directed Art-Net broadcast address (not 255.255.255.255)`);
    if (route.enabled && String(config.protocol).toUpperCase() === 'SACN' && route.mode === 'Broadcast') errors.push(`Universe ${universe}: sACN uses multicast or unicast, not broadcast`);
    if (route.enabled && route.mode === 'Unicast' && !IPV4.test(String(route.destination || ''))) errors.push(`Universe ${universe}: unicast destination must be a valid IPv4 address`);
    if (route.enabled && route.port !== undefined && (!Number.isInteger(Number(route.port)) || Number(route.port) < 1 || Number(route.port) > 65535)) errors.push(`Universe ${universe}: invalid UDP port`);
  }
  return { valid: errors.length === 0, errors };
}

export function createOutputSafetyState() {
  return { armed: false, blackout: true, simulation: true, transportConnected: false, lastTransmitAt: null };
}

export function armOutput(state, config, { operatorConfirmed = false, transportConnected = false } = {}) {
  const validation = validateOutputConfig(config);
  if (!operatorConfirmed) return { state: { ...state, armed: false }, ok: false, errors: ['Explicit operator confirmation is required'] };
  if (!transportConnected) return { state: { ...state, armed: false, transportConnected: false }, ok: false, errors: ['Output transport is not connected'] };
  if (!validation.valid) return { state: { ...state, armed: false }, ok: false, errors: validation.errors };
  return { state: { ...state, armed: true, blackout: false, simulation: false, transportConnected: true }, ok: true, errors: [] };
}

export function disarmOutput(state) {
  return { ...state, armed: false, blackout: true, simulation: true };
}

export function gateOutputFrames(universes, state) {
  if (!state?.armed || !state.transportConnected || state.simulation) return [];
  if (!state.blackout) return universes;
  return universes.map(universe => ({ ...universe, slots: new Uint8Array(universe.slots.length), dimmerSlots: [...(universe.dimmerSlots || [])] }));
}
