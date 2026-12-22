export function parseCommand(input) {
  const raw = String(input || '').trim();
  const value = raw.toLowerCase();
  if (!value) return { type: 'empty', raw };
  let match;
  if ((match = value.match(/^(?:fixture|fixtures|fi)\s+(\d+)(?:\s+(?:thru|through|t)\s+(\d+))?$/))) return { type: 'selectFixtures', from: Number(match[1]), to: Number(match[2] || match[1]), raw };
  if ((match = value.match(/^group\s+(.+)$/))) return { type: 'selectGroup', name: match[1].trim(), raw };
  if ((match = value.match(/^(?:at\s+)?(dim|dimmer|pan|tilt)\s+(-?\d+(?:\.\d+)?)$/))) return { type: 'setAttribute', attribute: match[1].startsWith('dim') ? 'dim' : match[1], value: Number(match[2]), raw };
  if ((match = value.match(/^at\s+(-?\d+(?:\.\d+)?)$/))) return { type: 'setAttribute', attribute: 'dim', value: Number(match[1]), raw };
  if ((match = value.match(/^color\s+(.+)$/))) return { type: 'setColor', name: match[1].trim(), raw };
  if ((match = value.match(/^patch\s+(\d+)\s+(.+?)\s+at\s+(\d+)(?:\s+u(?:niverse)?\s*(\d+))?$/))) return { type: 'patch', quantity: Number(match[1]), profile: match[2].trim(), address: Number(match[3]), universe: Number(match[4] || 1), raw };
  if ((match = value.match(/^(?:move|position)\s+(?:fixture\s+)?(\d+)\s+(?:to\s+)?(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)$/))) return { type: 'moveFixture', id: Number(match[1]), x: Number(match[2]), y: Number(match[3]), raw };
  const simple = { 'full': 'full', 'at full': 'full', 'zero': 'zero', 'at 0': 'zero', 'clear': 'clearProgrammer', 'clear programmer': 'clearProgrammer', 'clear selection': 'clearSelection', 'select none': 'clearSelection', 'go': 'go', 'back': 'back', 'release': 'release', 'blackout': 'blackout', 'layout reset': 'layoutReset', 'beams on': 'beamsOn', 'beams off': 'beamsOff', 'undo': 'undo', 'redo': 'redo' };
  if (simple[value]) return { type: simple[value], raw };
  return { type: 'unknown', raw };
}
