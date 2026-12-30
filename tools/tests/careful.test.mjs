import { test } from 'node:test';
import assert from 'node:assert/strict';
import { danger, GIRTH, safeSpeed, SPINE, steer } from '../../src/vehicle/careful.js';

// A field with a house and a boulder in it, a cliff to the west, the sea to the east
const solids = [{ x: 0, z: -30, w: 12, d: 6 }, { x: 14, z: 5, r: 2 }];
const offSolid = (s, x, z) => {
  if (!s.w) return Math.hypot(x - s.x, z - s.z) - s.r;
  const [a, b] = [Math.abs(x - s.x) - s.w / 2, Math.abs(z - s.z) - s.d / 2];
  return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
};
const height = (x) => (x > 40 ? 5 - (x - 40) * 0.3 : 5);
const world = {
  offSolid, inBounds: (x, z) => Math.abs(x) < 90 && Math.abs(z) < 90,
  blockedBy: (x, z, pad) => solids.find((s) => offSolid(s, x, z) < pad),
  getTerrainHeight: height, getTerrainNormal: (x) => ({ y: x < -40 ? 0.5 : x > 40 ? 0.958 : 1 }),
};
const deep = ({ x, z, yaw }) => Math.max(...SPINE.map((d) => {
  const at = [x - Math.sin(yaw) * d, z - Math.cos(yaw) * d];
  return Math.max(...solids.map((s) => GIRTH - offSolid(s, ...at)));
}));

function drive(at, seconds, hands, bodies = []) {
  let speed = 0;
  let worst = 0; // the hardest stop, metres a second in one step
  for (let t = 0, dt = 1 / 60; t < seconds; t += dt) {
    const { x = 0, y = 1 } = hands(t);
    speed += (y * 15.8 - speed) * dt * 0.6;
    const bend = x * 0.12;
    const most = safeSpeed(world, at, speed, bend, bodies);
    const eased = Math.sign(speed) * Math.min(Math.abs(speed), most);
    worst = Math.max(worst, Math.abs(speed - eased));
    speed = eased;
    at = steer(world, at, bend * speed * dt, speed * dt);
    assert.ok(deep(at) < 0.02, `in a wall at ${at.x}, ${at.z}`);
    assert.ok(danger(world, at.x, at.z, at.yaw) < 1e-6, `where it could fall, at ${at.x}, ${at.z}`);
  }
  return { ...at, speed, worst };
}

test('straight at a house, it stops in front of it without a shock', () => {
  const end = drive({ x: 0, z: 40, yaw: 0 }, 20, () => ({}));
  assert.ok(end.speed < 0.6 && end.worst < 1.2, JSON.stringify(end));
  assert.ok(end.z < -20 && end.z > -26);
});

test('along a wall it slides and goes on', () => {
  const end = drive({ x: 8, z: -10, yaw: 0.08 }, 12, () => ({}));
  assert.ok(end.z < -40, JSON.stringify(end));
});

test('it stops for somebody, and may back away from them', () => {
  const sheep = [{ x: 0, z: 0, r: 0.45 }];
  const end = drive({ x: 0, z: 40, yaw: 0 }, 12, () => ({}), sheep);
  assert.ok(end.z - 1.45 - GIRTH > 0.3, 'the nose is short of the sheep');
  assert.ok(drive(end, 4, () => ({ y: -0.35 }), sheep).z > end.z + 3);
});

test('no way of driving gets it into a wall, down the cliff, into the sea or off the map', () => {
  let seed = 11;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 25; run++) {
    let hands = {};
    let next = 0;
    drive({ x: rand() * 40 - 20, z: 20 + rand() * 40, yaw: rand() * 6.28 }, 40, (t) => {
      if (t > next) [next, hands] = [t + 0.3 + rand() * 3, { x: rand() * 2 - 1, y: rand() < 0.75 ? 1 : -0.35 }];
      return hands;
    });
  }
});
