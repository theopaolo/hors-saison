import { lerp, smoothstep } from './noise.js';
import roads from '../island/roads.json';

// The small lochs on the moor. Their water is in lochWater.js.
// Hollows found by hand on the map: where, radius in metres, how much longer than wide, which way.
const LOCHS = [
  { map: [316, 362], r: 28, long: 1.3, turn: 1.2 }, // the west moor, below the road
  { map: [336, 313], r: 32, long: 1.35, turn: 0.35 }, // at the foot of the green hill
  { map: [563.5, 476], r: 31, long: 1.2, turn: 1.9 }, // Glen Ardal, seen from the road that comes down
  { map: [450, 285], r: 16, long: 1.35, turn: 1.4 }, // under the cliffs
  { map: [611, 286], r: 13, long: 1.15, turn: 0.4 }, // two on the high moor
  { map: [665, 351], r: 13, long: 1.25, turn: 1.2 },
];

export const BANK = 1.12; // the top of the bank, as across() counts
// 0 in the middle, 1 on the shore, which wanders in and out
function across({ x, z, r, long, turn }, px, pz) {
  const [dx, dz, c, s] = [px - x, pz - z, Math.cos(turn), Math.sin(turn)];
  const [a, b] = [(dx * c + dz * s) / long, dz * c - dx * s];
  const way = Math.atan2(b, a);
  return Math.hypot(a, b) / (r * (1 + 0.1 * Math.sin(way * 2 + r) + 0.08 * Math.sin(way * 3 + r * 2) + 0.04 * Math.sin(way * 7 + r)));
}

// Below the pass a spur stood as high as the road and hid the south of the island. A corrie instead, from the verge down to the glen,
// and a knoll across the road from the ridge, so that the way up ends in a notch.
function carvePass(fromMap, change) {
  const road = [2, 3].flatMap((r) => roads.runs[r]).filter((_, i) => i % 2).map((i) => [roads.x[i], roads.z[i], roads.w[i]]);
  const verge = (x, z) => road.reduce((d, [a, b, w]) => Math.min(d, Math.hypot(x - a, z - b) - w), 999);
  const [top, knoll] = [fromMap(578, 356), fromMap(584, 342)];
  const [ridge] = fromMap(583, 0);
  const [bend] = fromMap(622, 0);
  const [, foot] = fromMap(0, 430);
  change(...fromMap(594, 394), 260, (x, z, y) => {
    const [dx, dz] = [x - top[0], z - top[1]];
    const [along, off] = [dx * 0.728 + dz * 0.686, dz * 0.728 - dx * 0.686]; // metres down the road, and away from it
    const much = smoothstep(0, 10, off) * smoothstep(-45, 0, along) * smoothstep(bend, bend - 20, x) * smoothstep(foot, foot - 60, z);
    if (!much) return y;
    // It climbs back to the ridge on the west side, and spurs with a sharp crest run down it
    const floor = 162 - 0.147 * along - 6 * smoothstep(0, 40, off) - 0.1 * off - 0.0004 * off * off + 0.0225 * Math.max(0, ridge - x) ** 1.75
      - 5 * Math.abs(Math.sin(along * 0.03 + off * 0.006)) * smoothstep(20, 90, off);
    if (floor > y) return y;
    return lerp(y, floor, much * smoothstep(1.5, lerp(16, 28, smoothstep(170, 290, along)), verge(x, z)));
  });
  // Steep on the side of the notch, a long back on the other, and a crag half way up where it looks down the road
  change(...knoll, 130, (x, z, y) => {
    const [dx, dz] = [x - knoll[0], z - knoll[1]];
    const far = Math.hypot(dx * (dx > 0 ? 0.6 : 1), dz);
    const [ahead, across] = [dx * 0.728 + dz * 0.686, dz * 0.728 - dx * 0.686];
    const crag = 9 * smoothstep(9, 0, ahead - 26 - 5 * Math.sin(across * 0.13)) * smoothstep(-60, 10, ahead) * smoothstep(38, 16, Math.abs(across + 4));
    return y + (30 * smoothstep(78, 0, far) + crag) * smoothstep(3, 40, verge(x, z));
  });
}

// Presses a bowl into the heights for each of them. Call it before anything is made of the heights.
export function pressLochs(fromMap, heightAt, change) {
  carvePass(fromMap, change);
  return LOCHS.map(({ map, ...rest }) => {
    const [x, z] = fromMap(...map);
    const loch = { ...rest, x, z };
    const reach = loch.r * loch.long * 1.3 + 22;
    let lowest = Infinity;
    for (let a = 0; a < 6.28; a += 0.13) {
      let d = loch.r * 0.6;
      while (across(loch, x + Math.cos(a) * d, z + Math.sin(a) * d) < 1.2) d += 1;
      lowest = Math.min(lowest, heightAt(x + Math.cos(a) * d, z + Math.sin(a) * d));
    }
    loch.level = lowest - 0.3;
    change(x, z, reach, (px, pz, y) => {
      const q = across(loch, px, pz);
      const off = (q - 1) * loch.r; // metres from the shore
      if (off < 0) return loch.level - Math.min(1.5, 0.03 - off * 0.16);
      const bank = loch.level + 0.15 - off * off * 0.016; // where the land falls away, it holds the water and then comes down to the slope
      return lerp(loch.level + off * 0.09, Math.max(y, bank), smoothstep(0, loch.r * 0.55, off));
    });
    return { ...loch, across: (px, pz) => across(loch, px, pz) };
  });
}
