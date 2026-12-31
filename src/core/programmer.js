const isSafeAttribute = attribute => typeof attribute === 'string' && /^[a-z][a-zA-Z0-9_]*$/.test(attribute) && !['constructor', 'prototype', '__proto__'].includes(attribute);

export function createProgrammer() {
  return { values: {}, order: [], undo: [], redo: [], mode: 'LIVE' };
}

export function setProgrammerValue(programmer, fixtureIds, attribute, value) {
  if (!isSafeAttribute(attribute)) throw new Error(`Unsupported programmer attribute: ${attribute}`);
  const values = { ...programmer.values };
  const order = [...programmer.order];
  const undo = [...programmer.undo, programmer.values].slice(-50);
  for (const id of fixtureIds) {
    const key = String(id);
    values[key] = { ...(values[key] || {}), [attribute]: value };
    if (!order.includes(key)) order.push(key);
  }
  return { ...programmer, values, order, undo, redo: [] };
}

export function clearProgrammer(programmer, fixtureIds = null) {
  if (!fixtureIds) return { ...programmer, values: {}, order: [], undo: [...programmer.undo, programmer.values].slice(-50), redo: [] };
  const values = { ...programmer.values };
  for (const id of fixtureIds) delete values[String(id)];
  return { ...programmer, values, order: programmer.order.filter(id => values[id]), undo: [...programmer.undo, programmer.values].slice(-50), redo: [] };
}

export function clearProgrammerAttribute(programmer, fixtureId, attribute) {
  if (!isSafeAttribute(attribute)) throw new Error(`Unsupported programmer attribute: ${attribute}`);
  const key = String(fixtureId);
  const current = programmer.values[key];
  if (!current || !Object.hasOwn(current, attribute)) return programmer;
  const nextFixtureValues = { ...current };
  delete nextFixtureValues[attribute];
  const values = { ...programmer.values };
  if (Object.keys(nextFixtureValues).length) values[key] = nextFixtureValues;
  else delete values[key];
  return {
    ...programmer,
    values,
    order: programmer.order.filter(id => values[id]),
    undo: [...programmer.undo, programmer.values].slice(-50),
    redo: [],
  };
}

export function undoProgrammer(programmer) {
  if (!programmer.undo.length) return programmer;
  const previous = programmer.undo[programmer.undo.length - 1];
  return { ...programmer, values: previous, undo: programmer.undo.slice(0, -1), redo: [...programmer.redo, programmer.values] };
}

export function redoProgrammer(programmer) {
  if (!programmer.redo.length) return programmer;
  const next = programmer.redo[programmer.redo.length - 1];
  return { ...programmer, values: next, redo: programmer.redo.slice(0, -1), undo: [...programmer.undo, programmer.values] };
}

export function programmerFixtureValues(programmer, fixtureId) {
  return programmer.values[String(fixtureId)] || {};
}

export function mergeProgrammerIntoFixtures(fixtures, programmer, fixtureIds = null) {
  const ids = fixtureIds ? new Set(fixtureIds.map(String)) : null;
  return fixtures.map(fixture => {
    const changes = programmer.values[String(fixture.id)];
    return changes && (!ids || ids.has(String(fixture.id))) ? { ...fixture, ...changes } : fixture;
  });
}
