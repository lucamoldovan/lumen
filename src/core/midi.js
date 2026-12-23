const TYPES = new Set(['noteOn', 'noteOff', 'controlChange', 'programChange']);
export function parseMidiMessage(data) {
  if (!data || data.length < 2) return null;
  const status = Number(data[0]) & 0xff;
  const command = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const number = Number(data[1]) & 0x7f;
  const value = Number(data[2] || 0) & 0x7f;
  if (command === 0x90) return { type: value === 0 ? 'noteOff' : 'noteOn', channel, number, value, velocity: value };
  if (command === 0x80) return { type: 'noteOff', channel, number, value };
  if (command === 0xb0) return { type: 'controlChange', channel, number, value };
  if (command === 0xc0) return { type: 'programChange', channel, number, value: number };
  return null;
}
export function validateMidiBinding(binding) {
  const errors = [];
  if (!binding || typeof binding !== 'object') return ['MIDI binding must be an object'];
  if (typeof binding.id !== 'string' || !binding.id) errors.push('MIDI binding ID is required');
  if (!TYPES.has(binding.type)) errors.push('Unsupported MIDI message type');
  if (!Number.isInteger(binding.channel) || binding.channel < 1 || binding.channel > 16) errors.push('MIDI channel must be 1–16');
  if (!Number.isInteger(binding.number) || binding.number < 0 || binding.number > 127) errors.push('MIDI note/controller number must be 0–127');
  if (typeof binding.command !== 'string' || !binding.command.trim()) errors.push('MIDI binding needs a LUMEN command');
  return errors;
}
export function matchMidiBinding(bindings, message, portId = null) {
  if (!message) return null;
  return (bindings || []).find(binding =>
    (!binding.portId || !portId || binding.portId === portId) &&
    binding.type === message.type &&
    binding.channel === message.channel &&
    binding.number === message.number
  ) || null;
}
export function createMidiBinding(message, command, portId = '') {
  const binding = { id: 'midi-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7), type: message.type, channel: message.channel, number: message.number, command: String(command || '').trim(), portId: portId || '' };
  const errors = validateMidiBinding(binding);
  if (errors.length) throw new TypeError(errors.join('; '));
  return binding;
}
