import assert from 'node:assert/strict';
import test from 'node:test';
import { seededRandom } from '../../src/world/noise.js';
import { createLeaves } from '../../src/world/leaves.js';

// The gust full of leaves: see src/world/leaves.js
const flown = (van) => {
  const gust = createLeaves(300, () => 0, seededRandom(5));
  gust.start(0, 0, 7.3);
  const seen = [];
  for (let t = 0; t < 40 && gust.flying; t += 1 / 60) {
    gust.update(1 / 60, van, null);
    const up = gust.leaves.filter((l) => l.up && l.lain < 0.1);
    seen.push({ t, up: up.length, high: Math.max(0, ...up.map((l) => l.y)), leaves: up });
    assert.ok(gust.at.every(Number.isFinite) && gust.pose.every(Number.isFinite));
  }
  return seen;
};

test('they rise, most of them fly together, and all of them come down', () => {
  const seen = flown(null);
  const best = seen.reduce((a, b) => (b.up > a.up ? b : a));
  const high = Math.max(...seen.map((s) => s.high));
  console.log(`  ${best.up} in the air at ${best.t.toFixed(1)} s, up to ${high.toFixed(1)} m, over after ${seen.at(-1).t.toFixed(1)} s`);
  assert.ok(best.up > 180 && high > 4 && high < 16);
  assert.ok(seen.at(-1).t > 9 && seen.at(-1).t < 30);
});
test('nothing flies through the van', () => {
  const van = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0 };
  for (const { leaves } of flown(van)) assert.ok(leaves.every((l) => Math.abs(l.x) > 0.8 || Math.abs(l.z) > 2.3 || l.y > 2));
});
