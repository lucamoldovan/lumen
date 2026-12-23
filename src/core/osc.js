const align4 = value => (value + 3) & ~3;
function readOscString(view, offset) {
  const bytes = new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
  let end = offset;
  while (end < bytes.length && bytes[end] !== 0) end++;
  if (end === bytes.length) throw new Error('OSC string is not null-terminated');
  const value = new TextDecoder().decode(bytes.subarray(offset, end));
  return { value, next: offset + align4(end - offset + 1) };
}
function parseMessage(view) {
  const address = readOscString(view, 0);
  if (!address.value.startsWith('/')) throw new Error('OSC address must begin with /');
  const tags = readOscString(view, address.next);
  if (!tags.value.startsWith(',')) throw new Error('OSC type tag string is missing');
  let offset = tags.next;
  const args = [];
  for (const tag of tags.value.slice(1)) {
    if (tag === 'i') { if (offset + 4 > view.byteLength) throw new Error('Truncated OSC int'); args.push(view.getInt32(offset, false)); offset += 4; }
    else if (tag === 'f') { if (offset + 4 > view.byteLength) throw new Error('Truncated OSC float'); args.push(view.getFloat32(offset, false)); offset += 4; }
    else if (tag === 's') { const value = readOscString(view, offset); args.push(value.value); offset = value.next; }
    else if (tag === 'T') args.push(true);
    else if (tag === 'F') args.push(false);
    else if (tag === 'h') { if (offset + 8 > view.byteLength) throw new Error('Truncated OSC int64'); args.push(Number(view.getBigInt64(offset, false))); offset += 8; }
    else throw new Error('Unsupported OSC argument type: ' + tag);
  }
  return [{ address: address.value, args }];
}
export function parseOscPacket(input, depth = 0) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (depth > 8 || bytes.length < 4 || bytes.length > 65507) throw new Error('Invalid OSC packet size or nesting');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const marker = new TextDecoder().decode(bytes.subarray(0, 8));
  if (marker === '#bundle\0') {
    if (bytes.length < 16) throw new Error('Truncated OSC bundle');
    let offset = 16;
    const messages = [];
    while (offset < bytes.length) {
      if (offset + 4 > bytes.length) throw new Error('Truncated OSC bundle element size');
      const size = view.getUint32(offset, false); offset += 4;
      if (size < 4 || offset + size > bytes.length) throw new Error('Invalid OSC bundle element size');
      messages.push(...parseOscPacket(bytes.subarray(offset, offset + size), depth + 1));
      offset += size;
    }
    return messages;
  }
  return parseMessage(view);
}
export function validateOscBinding(binding) {
  const errors = [];
  if (!binding || typeof binding !== 'object') return ['OSC binding must be an object'];
  if (typeof binding.id !== 'string' || !binding.id) errors.push('OSC binding ID is required');
  if (typeof binding.address !== 'string' || !/^\/[A-Za-z0-9_./-]+$/.test(binding.address)) errors.push('OSC address must be an exact slash-prefixed path');
  if (typeof binding.command !== 'string' || !binding.command.trim()) errors.push('OSC binding needs a LUMEN command');
  return errors;
}
export function matchOscBinding(bindings, message) {
  return (bindings || []).find(binding => binding.address === message?.address) || null;
}
export function createOscBinding(address, command) {
  const binding = { id: 'osc-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), address: String(address || '').trim(), command: String(command || '').trim() };
  const errors = validateOscBinding(binding);
  if (errors.length) throw new TypeError(errors.join('; '));
  return binding;
}
