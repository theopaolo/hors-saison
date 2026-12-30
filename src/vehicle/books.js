import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../world/noise.js';

// The bookcase of the library, and every book in it: a cloth case with a round back, a block of pages, and what the binder put on the spine.
// A book is built standing on y = 0 with its spine at x = 0 looking along +X. It is as thick as z, and goes on to the right, towards -Z.
export const CASE = { back: -0.955, front: -0.8, from: 0.5, to: 1.5, rows: [1.0, 1.31, 1.67, 2.03], top: 2.39 };
const EDGE = -0.822; // where the spines stand, a finger behind the edge of the shelf

const CLOTH = ['#7d3b34', '#2f5561', '#8a7440', '#41553c', '#a3917a', '#2c3f5a', '#b5a98c', '#5f2f35', '#37474f', '#7a5142', '#6c7f7a', '#c9bd9e'];
const [PAGES, PALE, GOLD, DARK, BRICK] = ['#e6dab8', '#efe6cc', '#dccb9a', '#4a3a34', '#7a4431'];
const ROUND = 6; // facets of a spine
// Cut in planes like everything on the island: the side towards the windows is pale, the other one dark. One ink for each facet.
const FACET = [1.3, 1.12, 1, 1, 0.8, 0.6];

// The same dice every time
function dice(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The deeper in the case, the less light there is, and a shelf keeps it from what stands right under it
const buried = (p) => lerp(0.34, 1, smoothstep(CASE.back + 0.02, CASE.front + 0.01, p.x));

// Flat pieces, each with its ink, gathered in one mesh. shade: what the place itself takes from the light.
function pieces(shade = () => 1) {
  const [position, normal, color, uv] = [[], [], [], []];
  const place = new THREE.Matrix4();
  const turn = new THREE.Matrix3();
  const ink = new THREE.Color();
  const v = Array.from({ length: 4 }, () => new THREE.Vector3());
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  return {
    at(matrix) {
      turn.getNormalMatrix(place.copy(matrix));
      return this;
    },
    // Four corners, seen turning left. round: a normal for each, or it is flat. on: where they are on a picture.
    quad(corners, hex, k = 1, round, on) {
      corners.forEach((c, i) => v[i].set(...c));
      const flat = round ? null : n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])).normalize().applyMatrix3(turn).toArray();
      ink.set(hex).multiplyScalar(k);
      for (const c of v) c.applyMatrix4(place);
      for (const i of [0, 1, 2, 0, 2, 3]) {
        position.push(...v[i]);
        normal.push(...(flat || n.set(...round[i]).applyMatrix3(turn).normalize()));
        const deep = shade(v[i]);
        color.push(ink.r * deep, ink.g * deep, ink.b * deep);
        uv.push(...(on ? on[i] : PLAIN));
      }
    },
    box([x0, y0, z0], [x1, y1, z1], hex, k = 1) {
      this.quad([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], hex, k);
      this.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], hex, k * 1.08);
      this.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], hex, k * 0.6);
      this.quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], hex, k);
      this.quad([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], hex, k * 0.8);
    },
    mesh(material) {
      const geo = new THREE.BufferGeometry();
      for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['color', color, 3], ['uv', uv, 2]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
      return new THREE.Mesh(geo, material);
    },
  };
}

// The jackets of tools/draw/paper.py have the spine on their left. The paper of the shelfmark is the one spot without a drawing: cloth and pages take their white from it.
const BACK = 84 / 484;
const PLAIN = [0.024, 0.2];

// w: thick, h: high, d: deep. kind: how the spine is dressed. slip: a paper sticking out of the pages. jacket: a picture goes round it.
function bind(to, { w, h, d, ink, kind = 0, slip, jacket }) {
  const swell = Math.min(w * 0.3, 0.012); // how far the back is round
  const board = 0.0026;
  const arc = (i, off = 0) => {
    const a = ((i / ROUND) * 2 - 1) * -Math.PI / 2; // from the left, +Z, to the right
    return [-swell + Math.cos(a) * (swell + off), -w / 2 + Math.sin(a) * (w / 2 + off), [Math.cos(a) * w, 0, Math.sin(a) * swell * 2]];
  };
  const cloth = jacket ? '#ffffff' : ink;
  // A band round the back, from one height to another. off: how far it stands out.
  const band = (y0, y1, hex, off = 0, from = 0, to_ = ROUND) => {
    for (let i = from; i < to_; i++) {
      const [[ax, az, an], [bx, bz, bn]] = [arc(i, off), arc(i + 1, off)];
      const on = jacket && [[i, y0], [i + 1, y0], [i + 1, y1], [i, y1]].map(([u, y]) => [clamp((u / ROUND) * BACK, 0.006, 1), clamp(y / h, 0.01, 0.99)]);
      to.quad([[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]], hex, jacket ? lerp(1, FACET[i], 0.6) : FACET[i], [an, bn, bn, an], on);
      if (off < 0.001) continue;
      const [[cx, cz], [dx, dz]] = [arc(i), arc(i + 1)];
      to.quad([[ax, y1, az], [bx, y1, bz], [dx, y1, dz], [cx, y1, cz]], hex, 1.25);
      to.quad([[cx, y0, cz], [dx, y0, dz], [bx, y0, bz], [ax, y0, az]], hex, 0.5);
    }
  };
  band(0, h, cloth);
  // The boards, and the groove they turn on
  const hinge = -swell - 0.006;
  for (const [z, s] of [[0, 1], [-w, -1]]) {
    const wall = (x0, x1, hex, k, on) => to.quad(s > 0 ? [[x1, 0, z], [x0, 0, z], [x0, h, z], [x1, h, z]] : [[x0, 0, z], [x1, 0, z], [x1, h, z], [x0, h, z]], hex, k, null, on);
    wall(-swell, hinge, ink, 0.55);
    if (jacket && s < 0) wall(hinge, -d, cloth, 0.95, [[BACK, 0.01], [0.99, 0.01], [0.99, 0.99], [BACK, 0.99]]);
    else wall(hinge, -d, ink, s > 0 ? 1.08 : 0.72);
    const inner = z - s * board;
    const [a, b] = s > 0 ? [z, inner] : [inner, z];
    to.quad([[-d, h, a], [-swell, h, a], [-swell, h, b], [-d, h, b]], ink, 1.35);
    to.quad([[-d, 0, b], [-swell, 0, b], [-swell, 0, a], [-d, 0, a]], ink, 0.6);
    to.quad([[-d, 0, b], [-d, 0, a], [-d, h, a], [-d, h, b]], ink, 0.9);
  }
  // Head and tail of the back, then the pages, a little shorter than their case
  for (let i = 0; i < ROUND; i++) {
    const [[ax, az], [bx, bz]] = [arc(i), arc(i + 1)];
    to.quad([[ax, h, az], [bx, h, bz], [-swell, h, bz], [-swell, h, az]], ink, 1.2);
    to.quad([[-swell, 0, az], [-swell, 0, bz], [bx, 0, bz], [ax, 0, az]], ink, 0.6);
  }
  const [x0, x1, z0, z1, y0, y1] = [-d + 0.004, -swell, -w + board, -board, 0.003, h - 0.004];
  to.quad([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], PAGES);
  to.quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], PAGES, 0.7);
  to.quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], PAGES, 0.96);
  for (const t of [0.24, 0.4, 0.62, 0.8]) { // the leaves do not lie quite flat
    const z = lerp(z1, z0, t);
    to.quad([[x0 - 0.0004, y0, z - 0.0005], [x0 - 0.0004, y0, z + 0.0005], [x0 - 0.0004, y1, z + 0.0005], [x0 - 0.0004, y1, z - 0.0005]], '#a89a78');
    to.quad([[x0, y1 + 0.0004, z + 0.0005], [x1, y1 + 0.0004, z + 0.0005], [x1, y1 + 0.0004, z - 0.0005], [x0, y1 + 0.0004, z - 0.0005]], '#a89a78');
  }
  if (slip) {
    const [a, b, z] = [-d * 0.45, -d * 0.45 + 0.022, -w * 0.45];
    for (const s of [1, -1]) to.quad([[s > 0 ? a : b, y0, z], [s > 0 ? b : a, y0, z], [s > 0 ? b : a, h + 0.022, z], [s > 0 ? a : b, h + 0.026, z]], slip, s > 0 ? 1 : 0.8);
  }
  if (jacket) return;
  const pale = ink === '#c9bd9e' || ink === '#b5a98c' || ink === '#a3917a';
  const mark = pale ? DARK : GOLD;
  const flat = 0.0006;
  if (kind === 0) for (const t of [0.14, 0.2, 0.86]) band(h * (1 - t), h * (1 - t) + 0.0032, mark, flat);
  if (kind === 1) {
    band(h * 0.62, h * 0.84, pale ? BRICK : PALE, flat, 1, ROUND - 1);
    for (const t of [0.77, 0.72]) band(h * t, h * t + 0.0024, pale ? PALE : DARK, flat * 2, 2, ROUND - 2);
  }
  if (kind === 2) band(h * 0.38, h * 0.8, mark, flat, 2, ROUND - 2);
  if (kind === 3) {
    band(h * 0.12, h * 0.3, new THREE.Color(ink).multiplyScalar(0.55), flat);
    band(h * 0.7, h * 0.715, mark, flat, 1, ROUND - 1);
  }
  if (kind === 4) { // sewn on cords
    for (const t of [0.16, 0.36, 0.56, 0.76]) band(h * t, h * t + 0.005, ink, 0.0024);
    band(h * 0.6, h * 0.73, pale ? BRICK : DARK, flat, 1, ROUND - 1);
    band(h * 0.66, h * 0.672, GOLD, flat * 2, 2, ROUND - 2);
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const OUT = new THREE.Vector3(1, 0, 0);
const spot = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// Books side by side from z1 down to z0, in sets of one binding. The last of a set may lean on it.
function row(to, y, z1, z0, tall, roll) {
  let [z, last] = [z1, null];
  while (z > z0 + 0.02) {
    const ink = CLOTH[Math.floor(roll() * CLOTH.length)];
    if (ink === last) continue;
    last = ink;
    const one = { w: lerp(0.026, 0.052, roll()), h: tall * lerp(0.68, 0.95, roll()), d: lerp(0.105, 0.128, roll()), ink, kind: Math.floor(roll() * 5) };
    for (let i = [1, 1, 2, 3][Math.floor(roll() * 4)]; i > 0 && z - one.w > z0; i--) {
      to.at(spot(EDGE - roll() * 0.006, y, z));
      bind(to, one);
      z -= one.w + 0.0012;
    }
    if (z - one.w <= z0) return;
    if (roll() < 0.2 && z - 0.1 > z0) { // somebody has borrowed the next one
      const [w, h, a] = [lerp(0.022, 0.034, roll()), tall * lerp(0.7, 0.84, roll()), lerp(0.12, 0.2, roll())];
      z -= Math.sin(a) * h;
      to.at(spot(EDGE - 0.004, y, z).multiply(new THREE.Matrix4().makeRotationX(a)));
      bind(to, { w, h, d: 0.115, ink: CLOTH[Math.floor(roll() * CLOTH.length)], kind: 1 });
      z -= w * 1.03 + 0.004;
    }
  }
}

// What comes down when you want the room. The same books stand on the shelf or lie in a pile.
export const GAP = 0.2; // metres of shelf
const LOOSE = [
  [{ ink: '#2f5561', w: 0.04, h: 0.24 }, { ink: '#2f5561', w: 0.04, h: 0.24 }, { ink: '#c9bd9e', w: 0.03, h: 0.2, kind: 1 }, { ink: '#5f2f35', w: 0.046, h: 0.25, kind: 4, slip: PALE }, { ink: '#8a7440', w: 0.032, h: 0.22, kind: 3 }],
  [{ ink: '#a3917a', w: 0.03, h: 0.215, kind: 2 }, { ink: '#37474f', w: 0.044, h: 0.25, kind: 1 }, { ink: '#7d3b34', w: 0.03, h: 0.225 }, { ink: '#7d3b34', w: 0.03, h: 0.225 }, { ink: '#6c7f7a', w: 0.038, h: 0.21, kind: 3 }],
  [{ ink: '#41553c', w: 0.05, h: 0.255, kind: 4 }, { ink: '#b5a98c', w: 0.031, h: 0.21 }, { ink: '#b5a98c', w: 0.031, h: 0.21 }, { ink: '#2c3f5a', w: 0.04, h: 0.235, kind: 1, slip: '#c8553d' }, { ink: '#7a5142', w: 0.028, h: 0.19, kind: 2 }],
  [{ ink: '#2c3f5a', w: 0.036, h: 0.24, kind: 4 }, { ink: '#8a7440', w: 0.036, h: 0.22 }, { ink: '#8a7440', w: 0.036, h: 0.22 }, { ink: '#c9bd9e', w: 0.034, h: 0.2, kind: 3 }, { ink: '#5f2f35', w: 0.042, h: 0.245, kind: 1 }],
];

function standing(n, y, z) {
  const to = pieces(buried);
  let left = z + LOOSE[n].reduce((sum, b) => sum + b.w + 0.0012, 0) / 2;
  for (const b of LOOSE[n]) {
    to.at(spot(EDGE, y, left));
    bind(to, { d: 0.12, ...b });
    left -= b.w + 0.0012;
  }
  return to;
}

// Lying down, the widest at the bottom, some of them with their pages to you
function lying(n) {
  const roll = dice(40 + n);
  const to = pieces();
  let y = 0;
  for (const b of [...LOOSE[n]].sort((p, q) => q.h - p.h)) {
    const [d, away] = [0.15, roll() < 0.35];
    to.at(spot((roll() - 0.5) * 0.02, y, (roll() - 0.5) * 0.02)
      .multiply(new THREE.Matrix4().makeRotationAxis(UP, (roll() - 0.5) * 0.22 + (away ? Math.PI : 0)))
      .multiply(spot(d / 2, 0, -b.h / 2))
      .multiply(new THREE.Matrix4().makeRotationAxis(OUT, Math.PI / 2)));
    bind(to, { ...b, d });
    y += b.w;
  }
  return { to, tall: y };
}

// gaps: [shelf, z] of each place where books can come down. mine: ids of the books you lend, in the order they stand.
export function createBooks({ gaps, mine, material, jacket }) {
  const { back, front, from, to: end, rows, top } = CASE;
  const wood = pieces(buried);
  const side = 0.03;
  for (const z of [from, end - side]) wood.box([back, 0.79, z], [front, top + 0.02, z + side], '#8a6242');
  for (const z of [from, end - side]) wood.quad([[front + 0.001, 0.79, z + side], [front + 0.001, 0.79, z + side - 0.006], [front + 0.001, top + 0.02, z + side - 0.006], [front + 0.001, top + 0.02, z + side]], '#c49a62');
  for (const y of [...rows, top]) {
    wood.box([back, y - 0.024, from + side], [front - 0.004, y, end - side], '#8a6242');
    wood.quad([[front - 0.003, y - 0.006, end - side], [front - 0.003, y - 0.006, from + side], [front - 0.003, y, from + side], [front - 0.003, y, end - side]], '#c49a62');
  }
  wood.box([back, 2.28, from + side], [back + 0.04, top, end - side], '#3d2b26', 2); // the roof comes down behind it
  wood.box([back, 0.79, from + side], [front - 0.012, rows[0] - 0.024, end - side], '#46574f');

  // Books that stay where they are. The two lower shelves are full, the others keep what the gaps leave.
  const [left, right] = [end - side - 0.003, from + side + 0.003];
  row(wood, rows[0], left, right, 0.27, dice(7));
  row(wood, rows[1], left, right, 0.31, dice(21));
  const wide = [0.037, 0.034, 0.045, 0.032, 0.036, 0.04, 0.033, 0.036, 0.038];
  const high = [0.262, 0.25, 0.272, 0.24, 0.255, 0.246, 0.262, 0.236, 0.25];
  const line = mine.reduce((sum, _, i) => sum + wide[i % wide.length] + 0.0014, 0);
  for (const y of rows.slice(2)) {
    const holes = gaps.filter(([at]) => at === y).map(([, z]) => [z + GAP / 2, z - GAP / 2]);
    if (y === rows[3]) holes.push([left, left - line]);
    holes.sort((a, b) => b[0] - a[0]);
    let z = left;
    for (const [a, b] of [...holes, [right, right]]) {
      if (z - a > 0.03) row(wood, y, z, a, 0.3, dice(Math.round(z * 1000 + y * 100)));
      z = b;
    }
  }
  const root = new THREE.Group();
  root.add(wood.mesh(material));

  // The nine you lend stand at eye level, each on its own
  let z = left;
  const own = mine.map((id, i) => {
    const to = pieces((p) => buried({ x: p.x + EDGE }));
    bind(to.at(spot(0, 0, 0)), { w: wide[i % wide.length], h: high[i % high.length], d: 0.125, ink: TONE[id] || '#37474f', jacket: true });
    const mesh = to.mesh(jacket(id));
    mesh.position.set(EDGE + 0.004, rows[3], z);
    mesh.userData = { id, w: wide[i % wide.length], h: high[i % high.length] };
    z -= wide[i % wide.length] + 0.0014;
    root.add(mesh);
    return mesh;
  });

  const up = gaps.map(([y, at], i) => standing(i, y, at).mesh(material));
  const down = gaps.map((_, i) => {
    const { to, tall } = lying(i);
    const mesh = to.mesh(material);
    mesh.userData.tall = tall;
    return mesh;
  });
  root.add(...up, ...down);
  return { root, own, up, down };
}

// The cloth under each jacket of tools/draw/paper.py
const TONE = { convois: '#1a2c3d', harengs: '#1f4a50', moteurs: '#7e2e2a', abilene: '#7a2f30', canyon: '#4f2f42', roses: '#48603a', baleine: '#17303f', phares: '#222a4c', coeur: '#85263c' };
