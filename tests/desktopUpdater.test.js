import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_UPDATER_STATUS, createUpdaterErrorStatus } from '../src/core/desktopUpdater.js';

test('desktop updater starts in a stable checking state', () => {
  assert.deepEqual(INITIAL_UPDATER_STATUS, {
    state: 'checking',
    currentVersion: '—',
    message: 'Checking update status…',
  });
});

test('updater failures preserve known release metadata and expose the error', () => {
  const current = { state: 'available', currentVersion: '1.2.3', latestVersion: '1.2.4' };
  assert.deepEqual(createUpdaterErrorStatus(current, new Error('network unavailable')), {
    ...current,
    state: 'error',
    message: 'network unavailable',
  });
});

test('updater failures handle non-Error values safely', () => {
  assert.equal(createUpdaterErrorStatus(null, 'offline').message, 'offline');
  assert.equal(createUpdaterErrorStatus(null, null).message, 'Unknown updater error');
});
