import test from 'node:test';
import assert from 'node:assert/strict';
import { auditFixturePatch, createFixtureChannelTestSequence } from '../src/core/fixtureAudit.js';

const rgb = {
  id: 'test-rgb-profile',
  name: 'Test RGB',
  channels: 3,
  verified: true,
  attributes: {
    red: { offset: 0 },
    green: { offset: 1 },
    blue: { offset: 2 },
  },
  channelMap: [
    { channel: 1, function: 'Red' },
    { channel: 2, function: 'Green' },
    { channel: 3, function: 'Blue' },
  ],
};

test('patch audit reports address collisions for both affected fixtures', () => {
  const result = auditFixturePatch([
    { id: 1, name: 'A', uni: 1, addr: 10, profileId: rgb.id, personalityConfirmed: true },
    { id: 2, name: 'B', uni: 1, addr: 12, profileId: rgb.id, personalityConfirmed: true },
  ], [rgb]);
  assert.equal(result.summary.errors, 2);
  assert.ok(result.issues.some(issue => issue.code === 'address-overlap' && issue.fixtureId === 1));
  assert.ok(result.issues.some(issue => issue.code === 'address-overlap' && issue.fixtureId === 2));
});

test('patch audit distinguishes blocking structure errors from personality review warnings', () => {
  const result = auditFixturePatch([
    { id: 1, name: 'Unconfirmed', uni: 1, addr: 1, profileId: rgb.id },
    { id: 2, name: 'Missing', uni: 1, addr: 10, profileId: 'does-not-exist' },
    { id: 3, name: 'Overflow', uni: 1, addr: 511, profileId: rgb.id },
  ], [rgb]);
  assert.equal(result.summary.errors, 2);
  assert.ok(result.issues.some(issue => issue.code === 'operator-unconfirmed'));
  assert.ok(result.issues.some(issue => issue.code === 'missing-profile'));
  assert.ok(result.issues.some(issue => issue.code === 'universe-overflow'));
  assert.equal(result.summary.readyForOperatorReview, false);
});

test('patch audit flags unresolved personality channels and duplicate fixture IDs', () => {
  const unresolved = { ...rgb, channelMap: [{ channel: 2, function: 'Unknown / unresolved' }] };
  const result = auditFixturePatch([
    { id: 1, name: 'A', uni: 1, addr: 1, profileId: unresolved.id },
    { id: 1, name: 'B', uni: 1, addr: 10, profileId: unresolved.id },
  ], [unresolved]);
  assert.ok(result.issues.some(issue => issue.code === 'duplicate-fixture-id'));
  assert.ok(result.issues.some(issue => issue.code === 'unresolved-channels'));
});

test('channel test sequence requires confirmation and pulses one channel at a time', () => {
  const fixture = { id: 7, name: 'Test bar', uni: 2, addr: 100 };
  assert.throws(() => createFixtureChannelTestSequence(fixture, rgb), /confirmation/i);
  const frames = createFixtureChannelTestSequence(fixture, rgb, { operatorConfirmed: true });
  assert.equal(frames.length, 4);
  assert.equal(frames[0].address, 100);
  assert.equal(frames[0].label, 'Red');
  assert.equal(frames[0].slots[99], 255);
  assert.equal(frames[0].slots[100], 0);
  assert.equal(frames[1].slots[100], 255);
  assert.equal(frames[2].slots[101], 255);
  assert.equal(frames[3].label, 'ALL CHANNELS OFF');
  assert.equal(frames[3].slots.some(value => value !== 0), false);
});

test('channel test sequence rejects a footprint that crosses the universe boundary', () => {
  assert.throws(
    () => createFixtureChannelTestSequence({ id: 1, uni: 1, addr: 511 }, rgb, { operatorConfirmed: true }),
    /footprint/i,
  );
});
