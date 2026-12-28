import { clamp, lerp } from './noise.js';
import roads from '../island/roads.json';

// The burns: small streams that find their own way down. Points of the map, from the spring to the water, found by walking down the steepest slope.
// wide: metres, at the foot. Their water is drawn by burnWater.js.
const BURNS = [
  // Off the green hill, under the beach road and across the sand
  { wide: 1.5, map: [[420, 318.8], [412, 314], [404, 309.2], [396, 302.8], [388, 299.6], [381.6, 296.4], [377, 291], [374, 285], [371.4, 280.4], [370.6, 276.5]] },
  // From the pass down to the loch of the glen, and out of it again to the south
  { wide: 1.7, map: [[584, 410.5], [587.4, 415.5], [588.6, 421.2], [587.4, 429.2], [581.6, 436.4], [573.6, 440], [566.2, 444.4], [561.4, 451], [557.6, 458], [558.4, 465], [560.6, 470.6]] },
  { wide: 1.9, map: [[561.6, 482.4], [559, 489.6], [557.2, 496.4], [557.6, 504], [563, 512], [571, 518], [579, 523], [586.4, 528.4], [591.2, 536.4], [596, 542.8], [604, 549.2], [611, 551.2], [615.6, 553.4]] },
  // The west moor, down to the north shore
  { wide: 1.3, map: [[299.4, 333], [296, 328], [293.4, 322.6], [293.8, 315.6], [288.8, 307.6], [285.6, 301.2], [280.8, 293.2], [278, 287.4]] },
  // Behind Kilmoran, the one the children dam up
  { wide: 1.2, map: [[801.6, 398], [799.4, 404], [801, 410], [805.2, 416.4], [804.2, 424.4], [804.6, 432.4], [808.4, 440.4], [810.2, 448.4], [810.4, 451.2]] },
];
const STEP = 1.5; // metres between two samples
const SPREAD = 7; // how far from the water the ground gives way

const verges = roads.x.map((x, i) => [x, roads.z[i], roads.w[i]]);
const verge = (x, z) => verges.reduce((d, [a, b, w]) => Math.min(d, Math.hypot(x - a, z - b) - w), 999);

const curve = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

// Presses the beds into the heights. Gives back, for each burn, points a step apart: { x, z, wide, along, falls (how steep), dry (under a road) }
export function carveBurns(fromMap, heightAt, change) {
  return BURNS.map(({ map, wide }, n) => {
    const pts = map.map((p) => fromMap(...p));
    const at = (i) => pts[clamp(i, 0, pts.length - 1)];
    const line = [];
    let along = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const long = Math.hypot(at(i + 1)[0] - at(i)[0], at(i + 1)[1] - at(i)[1]);
      const steps = Math.max(1, Math.round(long / STEP));
      for (let k = 0; k < steps; k++) {
        const t = k / steps;
        const [x, z] = [0, 1].map((a) => curve(at(i - 1)[a], at(i)[a], at(i + 1)[a], at(i + 2)[a], t));
        const [ux, uz] = [(at(i + 1)[0] - at(i)[0]) / long, (at(i + 1)[1] - at(i)[1]) / long];
        // It wanders
        const off = (Math.sin(along * 0.13 + n * 2) * 1.6 + Math.sin(along * 0.31 + n) * 0.8) * Math.min(1, along / 12);
        line.push({ x: x - uz * off, z: z + ux * off, along });
        along += long / steps;
      }
    }
    line.forEach((p) => {
      p.off = verge(p.x, p.z); // metres to the edge of the road
      p.dry = p.off < 1.4;
      p.wide = wide * lerp(0.55, 1, p.along / along) * (0.85 + 0.25 * Math.sin(p.along * 0.21 + n));
    });
    // The bed only ever goes down
    let bed = Infinity;
    for (const p of line) p.bed = bed = Math.min(bed - 0.002, heightAt(p.x, p.z) - 0.5);
    line.forEach((p, i) => {
      if (i % 2 || p.off < 3) return;
      const much = clamp((p.off - 3) / 5, 0, 1);
      change(p.x, p.z, SPREAD, (x, z, y) => {
        const d = Math.hypot(x - p.x, z - p.z);
        if (d > SPREAD) return y;
        const bank = p.bed + 0.02 + Math.max(0, d - 1.2) ** 1.35 * 0.13;
        return Math.min(y, lerp(y, bank, much));
      });
    });
    line.forEach((p, i) => {
      const [a, b] = [line[Math.max(0, i - 3)], line[Math.min(line.length - 1, i + 3)]];
      const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      p.falls = Math.max(0, heightAt(a.x, a.z) - heightAt(b.x, b.z)) / long;
      [p.ux, p.uz] = [(b.x - a.x) / long, (b.z - a.z) / long];
    });
    return line;
  });
}
