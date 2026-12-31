import { clamp, smoothstep } from './noise.js';

// A gust that takes the leaves with it. This file only weighs and pushes them: wonders.js says when, and draws them.
// Each leaf is on its own. The air pushes hard on its flat side and hardly at all on its edge, and it keeps turning, so it glides, stalls and swerves.
const { sin, cos, exp, hypot } = Math;
const [WX, WZ] = [0.92, 0.39]; // the way of the gusts in the grass, see gustAt in paint.js
export const RUN = 42; // metres the gust comes from, before the point where it crosses
const TICK = 1 / 40;
const G = 9.8;

export function createLeaves(count, height, random = Math.random) {
  const some = (a, b) => a + random() * (b - a);
  const bell = () => (random() + random() + random()) / 1.5 - 1; // -1 to 1, mostly near 0
  const at = new Float32Array(count * 4); // x, y, z, how much of it you see
  const pose = new Float32Array(count * 4); // heading, tilt, roll, half its length
  let leaves = [];
  let [cx, cz, pace, time, front, force] = [0, 0, 8, 0, 0, 0];

  // speed: that of the gust in the grass, metres a second
  function start(x, z, speed) {
    [cx, cz, pace, time, front, force] = [x, z, speed, 0, -RUN, 1];
    // They lie in drifts, so they rise in puffs. The further the gust goes, the more of them it has.
    const drifts = Array.from({ length: 14 }, (_, i) => [6 - RUN + i * 4 + some(-2, 2), bell() * 8]);
    leaves = Array.from({ length: count }, (_, i) => {
      const [s, off] = drifts[i % drifts.length];
      const [a, b] = [s + bell() * 5, off + bell() * 5];
      return {
        x: x + WX * a - WZ * b, y: 0, z: z + WZ * a + WX * b, vx: 0, vy: 0, vz: 0,
        late: some(0, 26), up: false, lain: 0, seen: 0,
        flat: G / some(0.9, 1.7), edge: G / some(2.6, 4), // drag: how fast it falls lying on the air, and on its edge
        head: some(0, 6.28), roll: some(0, 6.28), beat: some(0, 6.28), veer: some(-1.6, 1.6),
        spin: random() < 0.55 ? some(1.2, 3) * (random() < 0.5 ? -1 : 1) : 0, // the others rock from side to side
        size: some(0.06, 0.115) * (random() < 0.12 ? 1.35 : 1),
      };
    });
    at.fill(0);
  }

  const air = [0, 0, 0];
  // behind: metres since the front went by. 0 to 1
  const hard = (behind) => force * smoothstep(-4, 2, behind) * exp(-Math.max(0, behind - 22) / 34);
  const since = (x, z) => front - (x - cx) * WX - (z - cz) * WZ;
  // A front that lifts, a wind that drops behind it, and eddies of two sizes that travel along (the ABC flow: air that goes round, without ever piling up)
  function blow(x, h, z) {
    const behind = since(x, z);
    const push = hard(behind);
    const low = smoothstep(0, 5, h);
    const lift = 5 * force * exp(-((Math.max(0, behind - 14) / 11) ** 2)) * smoothstep(-3, 3, behind) * (1 - smoothstep(1.5, 7, h));
    const [a, b] = [x - WX * front * 0.92, z - WZ * front * 0.92];
    let [u, v, w] = [0, 0, 0];
    for (const [k, much, late] of [[0.4, 2.1, 0.5], [1.25, 1.25, 1.3]]) {
      const [p, q, r] = [a * k + late, h * k + time * late, b * k - time * late * 0.6];
      u += much * (sin(r) + 0.8 * cos(q));
      v += much * (0.9 * sin(p) + cos(r));
      w += much * (0.8 * sin(q) + 0.9 * cos(p));
    }
    const wild = 0.12 + push;
    const along = pace * push * (0.5 + 0.55 * low); // slower near the ground: the flight draws out into a long scarf
    air[0] = WX * along + u * wild;
    air[1] = lift + v * wild * low;
    air[2] = WZ * along + w * wild;
  }

  // vans: { x, y, z, yaw, vx, vz } or null. Its nose throws them up and aside, and its wake drags them along.
  function shove(l, van) {
    const [dx, dz] = [l.x - van.x, l.z - van.z];
    const far = hypot(dx, dz);
    if (far > 5 || l.y - van.y > 4) return;
    const [k, fast] = [(1 - far / 5) ** 0.7, hypot(van.vx, van.vz)];
    const out = (k * (1 + fast * 0.55)) / (far + 0.3);
    air[0] += dx * out + van.vx * k * 0.6;
    air[1] += k * (0.5 + fast * 0.8);
    air[2] += dz * out + van.vz * k * 0.6;
    // Nothing goes through the bodywork
    const [s, c] = [sin(van.yaw), cos(van.yaw)];
    if (Math.abs(dx * c - dz * s) < 1.15 && Math.abs(dx * s + dz * c) < 2.7 && l.y < van.y + 2.5) l.y = van.y + 2.5;
  }

  function tick(dt, van, you) {
    time += dt;
    front += pace * dt;
    force = 1 - smoothstep(24, 64, front);
    for (const l of leaves) {
      if (l.lain > 3) continue;
      const ground = Math.max(0, height(l.x, l.z)) + 0.05;
      if (!l.up) {
        if (since(l.x, l.z) < l.late) continue;
        Object.assign(l, { up: true, y: ground, vy: some(0.5, 3) });
      }
      blow(l.x, l.y - ground, l.z);
      if (van) shove(l, van);
      if (you) {
        const [dx, dz] = [l.x - you.x, l.z - you.z];
        const near = clamp(1.4 - hypot(dx, dz), 0, 1);
        air[0] += dx * near * 6;
        air[2] += dz * near * 6;
      }
      const [wx, wy, wz] = [air[0] - l.vx, air[1] - l.vy, air[2] - l.vz];
      const wind = Math.min(12, hypot(wx, wy, wz));
      l.beat += (2.2 + wind * 0.9) * dt;
      l.head += l.veer * (0.4 + wind * 0.25) * dt;
      l.roll += (l.spin ? l.spin * (0.6 + wind * 0.55) : cos(l.beat) * (2.6 + wind * 0.5)) * dt;
      l.tilt = 0.55 * sin(l.beat * 0.43 + l.veer * 5);
      // Its flat side, as in the shader
      const [ch, sh, ct, st, cr, sr] = [cos(l.head), sin(l.head), cos(l.tilt), sin(l.tilt), cos(l.roll), sin(l.roll)];
      const [nx, ny, nz] = [-st * ch * cr - sh * sr, ct * cr, -st * sh * cr + ch * sr];
      const face = (l.flat - l.edge) * (wx * nx + wy * ny + wz * nz);
      l.vx += (l.edge * wx + face * nx) * dt;
      l.vy += (l.edge * wy + face * ny - G) * dt;
      l.vz += (l.edge * wz + face * nz) * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.z += l.vz * dt;
      if (l.y < ground) {
        l.y = ground;
        l.vy = Math.abs(l.vy) * 0.25;
        l.vx *= 0.9;
        l.vz *= 0.9;
        l.lain += dt;
      }
      l.seen = Math.min(1, l.seen + dt * 5, (3 - l.lain) * 1.5);
    }
  }

  let owed = 0;
  function update(dt, van, you) {
    for (owed = Math.min(owed + dt, 0.1); owed >= TICK; owed -= TICK) tick(TICK, van, you);
    leaves.forEach((l, i) => { // between two ticks they go straight on
      at.set([l.x + l.vx * owed, l.y + l.vy * owed, l.z + l.vz * owed, l.up ? Math.max(0, l.seen) : 0], i * 4);
      pose.set([l.head, l.tilt ?? 0, l.roll, l.size], i * 4);
    });
  }

  return {
    at, pose, start, update,
    stop() { leaves = []; },
    // How hard it blows on somebody, 0 to 1
    on: (x, z) => (leaves.length ? hard(since(x, z)) : 0),
    get flying() { return leaves.length > 0 && time < 30 && leaves.some((l) => l.lain < 3); },
    get leaves() { return leaves; },
  };
}
