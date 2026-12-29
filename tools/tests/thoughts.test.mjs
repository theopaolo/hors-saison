import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pick } from '../../src/systems/thoughts.js';

const all = [
  { id: 'cap', at: [0, 0], reach: 30 },
  { id: 'rocher', at: [20, 0], reach: 30 },
  { id: 'gants', when: 'rain', round: 1 },
  { id: 'soleil', when: 'golden' },
];
const come = (you, more = {}, told = []) => pick(all, you, { round: 0, now: new Set(['golden']), quiet: 100, told: (id) => told.includes(id), ...more }, () => 0)?.id;

test('the closest place comes first, and each thought once', () => {
  assert.equal(come({ x: 18, z: 0 }), 'rocher');
  assert.equal(come({ x: 18, z: 0 }, {}, ['rocher']), 'cap');
  assert.equal(come({ x: 18, z: 0 }, {}, ['rocher', 'cap']), 'soleil');
});
test('far from everything, a thought waits for its weather, its season and some quiet', () => {
  const far = { x: 900, z: 0 };
  assert.equal(come(far), 'soleil');
  assert.equal(come(far, { quiet: 40 }), undefined);
  assert.equal(come({ x: 0, z: 0 }, { quiet: 40 }), 'cap');
  assert.equal(come({ x: 0, z: 0 }, { quiet: 5 }), undefined);
  assert.equal(come(far, { now: new Set(['rain']) }), undefined);
  assert.equal(come(far, { now: new Set(['rain']), round: 1 }), 'gants');
});
