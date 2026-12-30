import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, paler, piece, quads } from './builders.js';
import { seededRandom } from './noise.js';
import { artTexture, paint, softBox } from './paint.js';
import { IRON, PLAIN, STONE, WOOD } from './worn.js';

// What stands in a room, each a list of pieces around its own origin, on the floor and looking at you (+z). rooms.js puts them in place.
let rand = seededRandom(1889);
export const reseed = (n) => (rand = seededRandom(n));
const pick = (list) => list[Math.floor(rand() * list.length)];
// w, h, d, then where its foot is
export const b = (w, h, d, x = 0, y = 0, z = 0, ink = '#8a6a4c', what = WOOD, more) => grain(piece(box(w, h, d).translate(x, y + h / 2, z), what, ink, { warm: rand(), ...more }));
// The vein of the wood follows the longer side of the metres in uv (worn.js): here it is made to be the same one all over a face
export function grain(g) {
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i += 6) {
    const [u, v] = [[], []];
    for (let k = i; k < Math.min(i + 6, uv.count); k++) [u, v].forEach((list, a) => list.push(uv.getComponent(k, a)));
    const wide = (list) => Math.max(...list) - Math.min(...list);
    const along = wide(u) >= wide(v) ? 0 : 1;
    for (let k = i; k < Math.min(i + 6, uv.count); k++) uv.setComponent(k, along, uv.getComponent(k, along) + 40);
  }
  return g;
}
const round = (r0, r1, h, x, y, z, ink, what = PLAIN, n = 12, more) => piece(new THREE.CylinderGeometry(r1, r0, h, n).translate(x, y + h / 2, z), what, ink, { warm: rand(), ...more });
export const moved = (list, x, y, z, turn = 0) => list.map((g) => g.rotateY(turn).translate(x, y, z));

export const [PINE, OAK, DARK, CREAM, TEAL, BRICK, OAT] = ['#b08a5e', '#8a6545', '#4f3a30', '#e6dcc6', '#2f6a68', '#9c4a40', '#cdb98f'];

export const table = (w, d, ink = PINE, h = 0.74) => [
  b(w, 0.05, d, 0, h - 0.05, 0, ink), b(w - 0.12, 0.09, d - 0.12, 0, h - 0.14, 0, paler(ink, -0.0), WOOD, { dark: 0.3 }),
  ...[-1, 1].flatMap((s) => [-1, 1].map((t) => b(0.07, h - 0.05, 0.07, s * (w / 2 - 0.09), 0, t * (d / 2 - 0.09), ink, WOOD, { dark: (_, y) => (y < 0.1 ? 0.4 : 0) }))),
];
export const chair = (ink = OAK) => [
  b(0.42, 0.04, 0.4, 0, 0.43, 0, ink), ...[-0.18, 0.18].flatMap((x) => [b(0.04, 0.43, 0.04, x, 0, 0.17, ink), b(0.045, 0.95, 0.045, x, 0, -0.18, ink)]),
  ...[0.62, 0.78, 0.9].map((y) => b(0.36, 0.05, 0.025, 0, y, -0.18, ink)),
];
export const stool = (ink = OAK) => [round(0.17, 0.17, 0.05, 0, 0.42, 0, ink, WOOD), ...[0, 1, 2].map((k) => b(0.04, 0.44, 0.04, Math.cos(k * 2.1) * 0.12, 0, Math.sin(k * 2.1) * 0.12, ink))];
export const bench = (w, ink = '#6a8f86') => [b(w, 0.06, 0.4, 0, 0.4, 0, ink), ...[-1, 0, 1].map((s) => b(0.07, 0.41, 0.34, s * (w / 2 - 0.12), 0, 0, ink)), b(w, 0.12, 0.03, 0, 0.72, -0.19, ink), b(w, 0.12, 0.03, 0, 0.56, -0.19, ink)];

const SPINES = ['#2f6f6a', '#c9b58c', '#8d3f35', '#35506e', '#a08f4a', '#5c5d6b', '#5e2f42', '#ded3bb', '#41543f', '#7a6a58'];
// Books between two points of a shelf. full: how much of it they take
export function books(x0, x1, y, z, full = 0.92, deep = 0.17) {
  const out = [];
  for (let x = x0; x < x0 + (x1 - x0) * full;) {
    const w = 0.022 + rand() * 0.034;
    const h = 0.17 + rand() * 0.11;
    const g = box(w - 0.003, h, deep * (0.8 + rand() * 0.2)).translate(0, h / 2, 0);
    if (rand() < 0.06) g.rotateZ(-0.2).translate(0.02, 0, 0);
    out.push(piece(g.translate(x + w / 2, y, z), PLAIN, pick(SPINES), { dark: (_, v) => (v > y + h - 0.01 ? 0.25 : 0) }));
    if (rand() < 0.3) out.push(b(w - 0.002, 0.018, 0.005, x + w / 2, y + h * (0.6 + rand() * 0.2), z + deep / 2 + 0.002, '#e8dcc0', PLAIN));
    x += w;
  }
  return out;
}
// A case of shelves against the wall. fill(row): 0 to 1, how full each one is
export function shelves(w, h, rows, { ink = PINE, d = 0.24, fill = () => 0.92 } = {}) {
  const step = (h - 0.12) / rows;
  const parts = [b(0.035, h, d, -w / 2, 0, 0, ink), b(0.035, h, d, w / 2, 0, 0, ink), b(w, h, 0.02, 0, 0, -d / 2, '#54402f', WOOD), b(w + 0.05, 0.04, d + 0.02, 0, h, 0, ink)];
  for (let k = 0; k <= rows; k++) {
    const y = 0.08 + k * step;
    if (k < rows) parts.push(b(w, 0.03, d, 0, y, 0, ink));
    if (k < rows && fill(k)) parts.push(...books(-w / 2 + 0.03, w / 2 - 0.03, y + 0.03, 0.01, fill(k)));
  }
  parts.push(b(w, 0.08, d - 0.03, 0, 0, 0, ink, WOOD, { dark: 0.4 }));
  return parts;
}
// A pot-bellied stove with its pipe up to the roof. The fire itself is lit in rooms.js.
export const stove = (up = 2.6) => [
  b(0.78, 0.05, 0.78, 0, 0, 0, '#8d8a92', STONE), ...[-0.18, 0.18].flatMap((x) => [-0.16, 0.16].map((z) => b(0.05, 0.16, 0.05, x, 0.05, z, '#33323c', IRON))),
  piece(new THREE.LatheGeometry([[0.2, 0.2], [0.3, 0.26], [0.32, 0.5], [0.27, 0.74], [0.2, 0.8], [0.26, 0.84], [0.26, 0.88], [0, 0.89]].map((q) => new THREE.Vector2(...q)), 14), PLAIN, '#3a3a46'),
  round(0.075, 0.075, up - 0.88, 0, 0.88, -0.1, '#3a3a46', PLAIN, 10), round(0.1, 0.1, 0.05, 0, up - 0.1, -0.1, '#55535f', PLAIN, 10),
  b(0.26, 0.24, 0.03, 0, 0.38, 0.3, '#2a2a33', PLAIN), b(0.03, 0.03, 0.06, 0.15, 0.5, 0.33, '#b9a46a', PLAIN),
];
// The range of a croft kitchen, cream enamel, with a rail for the towels
export const range = () => [
  b(1.0, 0.86, 0.62, 0, 0, 0, CREAM, PLAIN, { dark: (_, y) => (y < 0.1 ? 0.7 : 0) }), b(1.06, 0.05, 0.68, 0, 0.86, 0, '#3a3a46', PLAIN),
  ...[[-0.25, 0.42, 0.44], [0.25, 0.42, 0.44]].map(([x, w, h]) => b(w, h, 0.03, x, 0.28, 0.31, '#d9ccb0', PLAIN, { dark: (vx, vy) => (vy < 0.3 ? 0.4 : 0) })),
  ...[-0.25, 0.25].map((x) => b(0.24, 0.025, 0.03, x, 0.66, 0.34, '#9a9a9e', PLAIN)), b(1.0, 0.025, 0.025, 0, 0.79, 0.38, '#b9a46a', PLAIN),
  round(0.09, 0.09, 1.7, -0.3, 0.9, -0.2, '#3a3a46', PLAIN, 10), ...[-0.24, 0.22].map((x) => round(0.17, 0.17, 0.02, x, 0.91, 0.02, '#23232b', PLAIN, 14)),
];
// Dresser: drawers below, plates and cups above. cups: how many hang, up: which of them stands the right way
export function dresser(w = 1.5, ink = TEAL) {
  const parts = [b(w, 0.88, 0.46, 0, 0, 0, ink, WOOD, { dark: (_, y) => (y < 0.08 ? 0.7 : 0) }), b(w + 0.06, 0.05, 0.52, 0, 0.88, 0, OAK), b(w, 1.0, 0.03, 0, 0.93, -0.2, '#1f4a4b', WOOD)];
  for (const s of [-1, 1]) parts.push(b(0.04, 1.02, 0.24, s * w / 2, 0.93, -0.1, ink), b(w / 2 - 0.08, 0.18, 0.02, s * w / 4, 0.64, 0.235, paler(ink, 0.12)), b(w / 2 - 0.08, 0.46, 0.02, s * w / 4, 0.1, 0.235, paler(ink, 0.08)), b(0.05, 0.03, 0.03, s * w / 4, 0.72, 0.26, '#c0a968', PLAIN), b(0.03, 0.05, 0.03, s * 0.08, 0.34, 0.26, '#c0a968', PLAIN));
  for (const y of [1.22, 1.56]) parts.push(b(w, 0.03, 0.22, 0, y, -0.1, ink));
  parts.push(b(w + 0.1, 0.06, 0.3, 0, 1.94, -0.09, ink));
  for (let k = 0; k < 5; k++) parts.push(piece(new THREE.CylinderGeometry(0.115, 0.07, 0.02, 14).rotateX(Math.PI / 2 - 0.16).translate(-w / 2 + 0.17 + k * (w - 0.34) / 4, 1.71, -0.14), PLAIN, k % 2 ? '#dfe6e2' : '#c5d4d6'));
  return parts;
}
export const cup = (x, y, z, ink = '#e8dfcc', upright = false) => [round(upright ? 0.034 : 0.044, upright ? 0.044 : 0.034, 0.075, x, y, z, ink, PLAIN, 10), piece(new THREE.TorusGeometry(0.024, 0.007, 5, 8).translate(x + 0.045, y + 0.038, z), PLAIN, ink)];
export const jar = (x, y, z, ink) => [round(0.06, 0.055, 0.13, x, y, z, ink, PLAIN, 10), round(0.045, 0.045, 0.025, x, y + 0.13, z, '#8a6545', WOOD, 10)];
// A cardboard box, taped, and one that is still open
export const carton = (w = 0.5, h = 0.36, d = 0.38, open = false) => [
  b(w, h, d, 0, 0, 0, '#b8966a', PLAIN, { dark: (_, y) => (y < 0.03 ? 0.4 : 0) }), ...(open ? [b(w - 0.03, 0.02, d - 0.03, 0, h - 0.01, 0, '#5b4632', PLAIN), b(w, 0.02, 0.16, 0, h, -d / 2 - 0.06, '#c7a678', PLAIN), ...books(-w / 2 + 0.05, w / 2 - 0.05, h - 0.1, 0, 0.9)] : [b(0.06, 0.006, d + 0.004, 0, h, 0, '#d9c39a', PLAIN), b(0.06, 0.1, 0.004, 0, h - 0.1, d / 2 + 0.002, '#d9c39a', PLAIN)]),
];
// A rug, a few stripes across
export const rug = (w, d, inks) => inks.flatMap((ink, k) => [b(w / inks.length + 0.001, 0.018, d, -w / 2 + (k + 0.5) * (w / inks.length), 0.002, 0, ink, PLAIN)]);
export const armchair = (ink = BRICK) => [
  piece(softBox(0.8, 0.36, 0.72, 0.07).translate(0, 0.26, 0), PLAIN, ink), piece(softBox(0.8, 0.72, 0.2, 0.08).rotateX(-0.12).translate(0, 0.72, -0.3), PLAIN, ink),
  ...[-0.4, 0.4].map((x) => piece(softBox(0.18, 0.56, 0.7, 0.07).translate(x, 0.36, 0.02), PLAIN, paler(ink, 0.08))), piece(softBox(0.6, 0.14, 0.56, 0.06).translate(0, 0.48, 0.05), PLAIN, paler(ink, 0.16)),
];
export const basket = (r = 0.3, ink = '#a08357') => [round(r * 0.85, r, 0.2, 0, 0, 0, ink, WOOD, 14, { dark: (_, y) => (y > 0.19 ? 0.7 : 0) }), piece(new THREE.TorusGeometry(r, 0.025, 6, 18).rotateX(Math.PI / 2).translate(0, 0.2, 0), WOOD, paler(ink, 0.2))];
export const clock = () => [b(0.3, 0.42, 0.12, 0, 0, 0, OAK), piece(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16).rotateX(Math.PI / 2).translate(0, 0.27, 0.065), PLAIN, '#efe6d0'), b(0.012, 0.09, 0.006, 0, 0.27, 0.08, '#2a2a33', PLAIN), piece(box(0.065, 0.012, 0.006).translate(0.03, 0.27, 0.08), PLAIN, '#2a2a33')];
export const peats = (n) => Array.from({ length: n }, (_, i) => piece(box(0.3, 0.1, 0.13).rotateY((rand() - 0.5) * 0.4).translate((i % 4) * 0.16 - 0.24, 0.05 + Math.floor(i / 4) * 0.1, (rand() - 0.5) * 0.1), WOOD, pick(['#4f3a33', '#5c4438', '#43322f'])));

/* ---------- The shop, the loom, the press ---------- */
const TINS = ['#a8432f', '#3f6f6a', '#c98f4a', '#e8dcc0', '#6b3b2a', '#35506e', '#7a8f5a', '#d9ab3f'];
// Shelves of tins, packets and jam, in rows. full: as in books()
export function goods(w, h, rows, full = []) {
  const parts = [];
  for (let k = 0; k < rows; k++) {
    const y = 0.11 + (k * (h - 0.12)) / rows;
    const end = -w / 2 + 0.05 + (w - 0.1) * (full[k] ?? 1);
    for (let x = -w / 2 + 0.05; x < end - 0.08;) {
      const [kind, ink, n] = [rand(), pick(TINS), 1 + Math.floor(rand() * 3)];
      const r = kind < 0.6 ? 0.042 + rand() * 0.014 : 0.06;
      const tall = kind < 0.6 ? 0.1 + rand() * 0.05 : 0.17 + rand() * 0.07;
      for (let i = 0; i < n && x < end - r * 2; i++) {
        if (kind < 0.6) parts.push(round(r, r, tall, x + r, y, 0.02, ink, PLAIN, 9), round(r + 0.001, r + 0.001, tall * 0.42, x + r, y + tall * 0.28, 0.02, '#f0e6d0', PLAIN, 9), ...(rand() < 0.35 ? [round(r, r, tall, x + r, y + tall + 0.002, 0.02, ink, PLAIN, 9)] : []));
        else parts.push(b(r * 1.8, tall, 0.09, x + r, y, 0.02, ink, PLAIN), b(r * 1.3, tall * 0.4, 0.004, x + r, y + tall * 0.34, 0.068, '#f0e6d0', PLAIN));
        x += r * 2 + 0.008;
      }
      x += rand() * 0.03;
    }
  }
  return parts;
}
// Drawers for screws, each with its label. The one for sundries does not shut.
export function drawers(cols = 6, rows = 4, ink = '#6b7f78') {
  const [cw, ch, d] = [0.19, 0.155, 0.32];
  const [w, h] = [cols * cw + 0.05, rows * ch + 0.05];
  const parts = [b(w, h, d, 0, 0, 0, paler(ink, -0.0), WOOD, { dark: 0.25 }), b(w + 0.05, 0.03, d + 0.03, 0, h, 0, OAK)];
  for (let i = 0; i < cols * rows; i++) {
    const [x, y] = [-w / 2 + 0.025 + cw * ((i % cols) + 0.5), 0.025 + ch * Math.floor(i / cols)];
    const out = i === cols * 2 - 2 ? 0.09 : 0;
    parts.push(b(cw - 0.016, ch - 0.016, 0.03 + out, x, y + 0.008, d / 2 + out / 2, paler(ink, 0.1 + rand() * 0.08), PLAIN), b(0.1, 0.045, 0.004, x, y + 0.082, d / 2 + 0.017 + out, '#f0e6d0', PLAIN), b(0.03, 0.022, 0.025, x, y + 0.035, d / 2 + 0.024 + out, '#c0a968', PLAIN));
    if (out) for (let k = 0; k < 4; k++) parts.push(piece(box(0.012, 0.07, 0.012).rotateZ((rand() - 0.5) * 1.4).translate(x - 0.05 + k * 0.033, y + ch, d / 2 + 0.05), PLAIN, '#a3a3a8'));
  }
  return parts;
}
// A corner of the counter belongs to the Crown: a grille, a scale, and a slate that says when
export const wicket = (ink = '#7f2b32') => [
  b(1.16, 0.92, 0.6, 0, 0, 0, ink, WOOD, { dark: (_, y) => (y < 0.08 ? 0.7 : 0) }), b(1.24, 0.05, 0.7, 0, 0.92, 0, OAK), b(0.9, 0.5, 0.02, 0, 0.2, 0.305, paler(ink, 0.08)),
  ...[-0.55, 0.55].map((x) => b(0.06, 0.92, 0.06, x, 0.97, 0.1, ink)), b(1.24, 0.16, 0.1, 0, 1.86, 0.1, ink), b(0.86, 0.022, 0.01, 0, 1.93, 0.155, '#f0c860', PLAIN), b(1.1, 0.04, 0.04, 0, 1.28, 0.1, OAK),
  ...Array.from({ length: 9 }, (_, k) => round(0.009, 0.009, 0.56, -0.44 + k * 0.11, 1.31, 0.1, '#b9a46a', PLAIN, 6)),
  // scale
  b(0.24, 0.05, 0.2, 0.32, 0.97, -0.12, '#43424d', PLAIN), round(0.02, 0.02, 0.1, 0.32, 1.02, -0.12, '#8d8a92', PLAIN, 8), round(0.11, 0.13, 0.015, 0.32, 1.12, -0.12, '#b9a46a', PLAIN, 14),
];
// A till made of a computer, and a computer made of what was left of others
export const terminal = (ink = '#cfc8b4') => [
  b(0.44, 0.12, 0.4, 0, 0, 0, ink, PLAIN, { dark: (_, y) => (y < 0.02 ? 0.5 : 0) }), b(0.13, 0.03, 0.01, 0.11, 0.06, 0.202, '#5f5650', PLAIN), b(0.03, 0.015, 0.012, -0.16, 0.05, 0.203, '#7fae5a', PLAIN),
  b(0.38, 0.32, 0.34, 0, 0.14, -0.01, paler(ink, 0.1), PLAIN), b(0.31, 0.235, 0.012, 0, 0.19, 0.162, '#26262f', PLAIN), b(0.27, 0.195, 0.006, 0, 0.21, 0.169, '#1f3a34', PLAIN),
  ...[[0.13, 0.345], [0.17, 0.31], [0.09, 0.275]].map(([w, y]) => b(w, 0.013, 0.004, -0.11 + w / 2, y, 0.174, '#8fd6a0', PLAIN)), b(0.05, 0.02, 0.004, 0.06, 0.235, 0.174, '#d9604f', PLAIN),
  b(0.42, 0.025, 0.15, 0, 0, 0.32, ink, PLAIN), ...[0, 1, 2].map((k) => b(0.38, 0.012, 0.03, 0, 0.025, 0.28 + k * 0.04, paler(ink, 0.35), PLAIN)),
];
const PAPERS = ['#f3ead9', '#f0c860', '#cfe0dc', '#d9806a', '#f3ead9', '#b8cfa8'];
export function notices(w, h, n = 9) {
  const parts = [b(w, h, 0.025, 0, 0, 0, '#b08a5e'), ...[0, h - 0.03].map((y) => b(w + 0.04, 0.04, 0.04, 0, y, 0, OAK)), ...[-1, 1].map((s) => b(0.04, h, 0.04, (s * w) / 2, 0, 0, OAK))];
  const cols = Math.ceil(Math.sqrt((n * w) / h));
  const rows = Math.ceil(n / cols);
  for (let i = 0; i < n; i++) {
    const [pw, ph] = [Math.min(0.2, (w / cols) * 0.76), Math.min(0.24, (h / rows) * 0.8) * (0.7 + rand() * 0.3)];
    const [x, y, t] = [-w / 2 + (w / cols) * ((i % cols) + 0.5) + (rand() - 0.5) * 0.03, 0.02 + (h / rows) * (Math.floor(i / cols) + 0.5), (rand() - 0.5) * 0.16];
    const lay = (g, ink) => piece(g.rotateZ(t).translate(x, y, 0.018), PLAIN, ink);
    parts.push(lay(box(pw, ph, 0.004), PAPERS[i % PAPERS.length]), ...[0, 1, 2].map((k) => lay(box(pw * (0.7 - 0.14 * (k % 2)), 0.008, 0.004).translate(0, ph * (0.24 - k * 0.2), 0.003), '#6f6268')), lay(new THREE.SphereGeometry(0.01, 6, 4).translate(0, ph * 0.42, 0.006), '#b2433a'));
  }
  return parts;
}

// The cloth of the day, the same on the loom, on the roll and on the shelf
const TWEED = ['#a8483c', '#4a4652', '#a8483c', '#8d3b38', '#c98f4a', '#4a4652', '#8d3b38', '#a8483c', '#4a4652', '#c98f4a', '#8d3b38', '#a8483c'];
const sheetOf = (x0, y0, x1, y1, z0, z1, ink, more) => piece(quads([[[x0, y0, z1], [x1, y1, z1], [x1, y1, z0], [x0, y0, z0]]]), PLAIN, ink, more);
// A pedal loom seen from its side: he sits on the left, the cloth comes towards him, the warp waits at the back (+x). It stands on the floor along z.
export function loom(deep = 1.7, ink = '#33594a') {
  const parts = [];
  const [z0, z1] = [-deep / 2, deep / 2];
  const bar = (w, h, x, y, z, more) => parts.push(b(w, h, 0.07, x, y, z, ink, PLAIN, more));
  const across = (r, x, y, i, n = 10, more = 0) => parts.push(piece(new THREE.CylinderGeometry(r, r, deep + more, n).rotateX(Math.PI / 2).translate(x, y, 0), PLAIN, i));
  for (const z of [z0 - 0.06, z1 + 0.06]) {
    bar(0.08, 0.86, -0.62, 0, z);
    bar(0.1, 1.52, 0.1, 0, z);
    bar(0.08, 0.98, 0.98, 0, z);
    bar(1.66, 0.07, 0.18, 0.13, z);
    bar(1.66, 0.07, 0.18, 0.74, z);
    parts.push(piece(box(1.0, 0.05, 0.06).rotateZ(-0.58).translate(0.54, 1.22, z), PLAIN, paler(ink, 0.1)));
    for (const [x, y, r] of [[0.1, 0.36, 0.17], [0.42, 0.42, 0.11]]) parts.push(piece(new THREE.CylinderGeometry(r, r, 0.03, 18).rotateX(Math.PI / 2).translate(x, y, z + 0.06), PLAIN, '#43424d'), piece(new THREE.CylinderGeometry(r * 0.76, r * 0.76, 0.034, 18).rotateX(Math.PI / 2).translate(x, y, z + 0.06), PLAIN, '#6d6b76'), piece(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 8).rotateX(Math.PI / 2).translate(x, y, z + 0.06), PLAIN, '#26262f'));
  }
  across(0.05, -0.62, 0.86, '#8d8a92');
  across(0.05, 0.98, 0.98, '#8d8a92');
  // From the roll below, over the breast beam to the reed, then only threads
  const n = TWEED.length;
  for (let k = 0; k < n; k++) {
    const [a, c] = [z0 + 0.08 + (k * (deep - 0.16)) / n, z0 + 0.08 + ((k + 1) * (deep - 0.16)) / n];
    parts.push(sheetOf(-0.63, 0.915, -0.1, 0.95, a, c, TWEED[k]), sheetOf(-0.6, 0.42, -0.675, 0.88, a, c, TWEED[k], { dark: 0.3 }));
    for (let x = -0.56; x < -0.12; x += 0.13) parts.push(sheetOf(x, 0.921 + (x + 0.63) * 0.066, x + 0.03, 0.923 + (x + 0.63) * 0.066, a, c, paler(TWEED[k], 0.22)));
    parts.push(piece(new THREE.CylinderGeometry(0.17, 0.17, c - a, 14).rotateX(Math.PI / 2).translate(-0.46, 0.42, (a + c) / 2), PLAIN, TWEED[k]), piece(new THREE.CylinderGeometry(0.25, 0.25, c - a, 16).rotateX(Math.PI / 2).translate(0.86, 0.5, (a + c) / 2), PLAIN, paler(TWEED[k], 0.12)));
    for (let t = 0; t < 4; t++) {
      const z = a + ((t + 0.5) * (c - a)) / 4;
      for (const up of [-0.05, 0.05]) parts.push(sheetOf(-0.1, 0.95, 0.2, 0.96 + up, z - 0.006, z + 0.006, TWEED[k]), sheetOf(0.2, 0.96 + up, 1.0, 1.035, z - 0.006, z + 0.006, TWEED[k]));
    }
    parts.push(sheetOf(0.86, 0.75, 1.03, 1.02, a, c, paler(TWEED[k], 0.1), { dark: 0.2 }));
  }
  for (const [x, i] of [[-0.46, '#8a6545'], [0.86, '#55535f']]) across(0.05, x, x < 0 ? 0.42 : 0.5, i, 8, 0.16);
  // Four shafts of white string
  for (let k = 0; k < 4; k++) {
    const [x, up] = [0.13 + k * 0.05, k % 2 ? 0.05 : -0.05];
    for (const y of [0.68, 1.26]) parts.push(b(0.022, 0.045, deep - 0.06, x, y + up, 0, '#8a6545'));
    for (let z = z0 + 0.06; z < z1 - 0.04; z += 0.055) parts.push(b(0.006, 0.55, 0.012, x, 0.72 + up, z, '#ddd5c2', PLAIN));
  }
  // On top: the board with his bobbins, a calculator, a clothes peg
  parts.push(b(0.36, 0.04, deep + 0.26, 0.12, 1.52, 0, OAK));
  ['#35506e', '#c98f4a', '#a8483c', '#e8dfcc', '#4a4652', '#6d7f58', '#a8483c'].forEach((i, k) => parts.push(...cone(0.1 + (k % 2) * 0.09, 1.56, z0 + 0.12 + k * 0.24, i)));
  return parts;
}
export const cone = (x, y, z, ink, h = 0.2) => [round(0.062, 0.035, h, x, y, z, ink, PLAIN, 10), round(0.02, 0.02, 0.03, x, y + h, z, '#e8dfcc', PLAIN, 8)];
// What strikes: it swings on the floor of the loom. rooms.js moves it, its foot is the axis.
export const batten = (deep = 1.7) => [
  ...[-1, 1].map((s) => b(0.05, 1.1, 0.05, 0, 0, s * (deep / 2 - 0.02), '#8a6545')), b(0.07, 0.09, deep - 0.02, 0, 0.84, 0, '#8a6545'), b(0.06, 0.07, deep - 0.02, 0, 1.08, 0, '#a5845e'),
  ...Array.from({ length: 40 }, (_, k) => b(0.012, 0.16, 0.008, 0, 0.93, -deep / 2 + 0.06 + (k * (deep - 0.12)) / 39, '#b9b6bc', PLAIN)),
];
// Bobbins on pegs, one hill after another
export function bobbins(cols, rows, inks) {
  const parts = [b(cols * 0.17 + 0.06, rows * 0.24 + 0.04, 0.03, 0, 0, -0.06, '#8a6545')];
  for (let i = 0; i < cols * rows; i++) {
    const [x, y] = [(i % cols - (cols - 1) / 2) * 0.17, 0.05 + Math.floor(i / cols) * 0.24];
    parts.push(...cone(x, y, 0.03, inks[Math.floor(rand() * inks.length)], 0.1 + rand() * 0.08), b(0.13, 0.015, 0.13, x, y - 0.015, 0.02, '#a5845e'));
  }
  return parts;
}
// gap: the number of the one that is empty, or 0
export function blankets(w, h, cols, rows, gap = 0) {
  const parts = [b(0.03, h, 0.36, -w / 2, 0, 0, PINE), b(0.03, h, 0.36, w / 2, 0, 0, PINE), b(w, h, 0.02, 0, 0, -0.18, '#6b5138'), b(w + 0.05, 0.035, 0.38, 0, h, 0, PINE)];
  const [cw, ch] = [w / cols, h / rows];
  for (let i = 0; i < cols * rows; i++) {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    if (!c) parts.push(b(w, 0.025, 0.36, 0, r * ch + 0.02, 0, PINE));
    if (c) parts.push(b(0.022, ch, 0.35, -w / 2 + c * cw, r * ch, 0, PINE));
    if (i + 1 === gap) continue;
    const ink = pick(['#a8483c', '#35506e', '#6d7f58', '#d9cfba', '#c98f4a', '#4a4652', '#80617f', '#3f7672']);
    for (let k = 0, n = 2 + Math.floor(rand() * 3); k < n; k++) {
      const [x, y] = [-w / 2 + (c + 0.5) * cw, r * ch + 0.045 + k * 0.062];
      parts.push(piece(softBox(cw - 0.07, 0.058, 0.3, 0.02).translate(x, y + 0.03, 0.01), PLAIN, paler(ink, k * 0.07)), ...[0, 1, 2, 3, 4].map((t) => b(0.01, 0.03, 0.006, x - cw * 0.28 + t * cw * 0.14, y - 0.004, 0.163, paler(ink, 0.3), PLAIN)));
    }
  }
  return parts;
}
export const bicycle = (r = 0.33) => [
  piece(new THREE.TorusGeometry(r, 0.02, 6, 28), PLAIN, '#26262f'), piece(new THREE.TorusGeometry(r - 0.028, 0.01, 5, 28), PLAIN, '#a9a6ac'),
  ...Array.from({ length: 9 }, (_, k) => piece(box(r * 1.9, 0.005, 0.005).rotateZ((k * Math.PI) / 9), PLAIN, '#c9c5c5')), piece(new THREE.CylinderGeometry(0.022, 0.022, 0.07, 8).rotateX(Math.PI / 2), PLAIN, '#8d8a92'),
];

// The big press: a cheek on each side, a beam across, a screw under it, a bed that slides out on its rails towards you. Black, with a little brass.
export function press(ink = '#33333d') {
  const parts = [];
  const add = (w, h, d, x, y, z, i = ink, more) => parts.push(b(w, h, d, x, y, z, i, PLAIN, more));
  for (const s of [-1, 1]) {
    const cheek = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.1, 0.12], [0.1, 0.12], [0.075, 0.5], [0.1, 0.95], [0.085, 1.4], [0.12, 1.66], [-0.12, 1.66], [-0.085, 1.4], [-0.1, 0.95], [-0.075, 0.5]].map((q) => new THREE.Vector2(...q))), { depth: 0.2, bevelEnabled: false });
    parts.push(piece(cheek.translate(s * 0.46, 0, -0.3), PLAIN, ink));
    for (const z of [-0.52, 0.14]) parts.push(piece(box(0.13, 0.13, 0.42).rotateX(z < 0 ? 0.42 : -0.42).translate(s * 0.46, 0.1, z), PLAIN, paler(ink, 0.05)), piece(new THREE.SphereGeometry(0.075, 9, 6).scale(1, 0.7, 1.3).translate(s * 0.46, 0.045, z + (z < 0 ? -0.17 : 0.17)), PLAIN, ink));
  }
  // The beam, a pediment on it, and the finial everybody polishes in passing
  add(1.2, 0.17, 0.28, 0, 1.6, -0.2);
  parts.push(piece(quads([[[-0.56, 1.77, -0.07], [0.56, 1.77, -0.07], [0.12, 2.0, -0.07], [-0.12, 2.0, -0.07]], [[0.56, 1.77, -0.33], [-0.56, 1.77, -0.33], [-0.12, 2.0, -0.33], [0.12, 2.0, -0.33]], [[0.56, 1.77, -0.07], [0.56, 1.77, -0.33], [0.12, 2.0, -0.33], [0.12, 2.0, -0.07]], [[-0.56, 1.77, -0.33], [-0.56, 1.77, -0.07], [-0.12, 2.0, -0.07], [-0.12, 2.0, -0.33]], [[-0.12, 2.0, -0.07], [0.12, 2.0, -0.07], [0.12, 2.0, -0.33], [-0.12, 2.0, -0.33]]]), PLAIN, ink));
  const brass = (g) => parts.push(piece(g, PLAIN, '#c9a24e'));
  brass(new THREE.LatheGeometry([[0.09, 2.0], [0.05, 2.03], [0.035, 2.07], [0.085, 2.13], [0.09, 2.18], [0.05, 2.24], [0.02, 2.3], [0, 2.33]].map((q) => new THREE.Vector2(...q)), 12).translate(0, 0, -0.2));
  brass(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 18).rotateX(Math.PI / 2).scale(1.7, 1, 1).translate(0, 1.87, -0.065));
  for (const s of [-1, 1]) brass(new THREE.SphereGeometry(0.045, 9, 7).translate(s * 0.46, 1.82, -0.2));
  // The screw and the plate that comes down
  parts.push(round(0.075, 0.06, 0.42, 0, 1.18, -0.2, '#55535f', PLAIN, 12), round(0.12, 0.12, 0.07, 0, 1.32, -0.2, ink, PLAIN, 14));
  for (const y of [1.21, 1.26, 1.44, 1.49]) parts.push(round(0.083, 0.083, 0.02, 0, y, -0.2, '#8d8a92', PLAIN, 12));
  add(0.72, 0.09, 0.52, 0, 1.05, -0.2);
  add(0.44, 0.06, 0.3, 0, 1.13, -0.2, paler(ink, 0.08));
  // The handle, dark all over except where the hands go
  parts.push(piece(new THREE.CylinderGeometry(0.022, 0.026, 0.5, 8).rotateZ(Math.PI / 2 - 0.1).translate(0.34, 1.37, 0.02), PLAIN, ink), piece(new THREE.CylinderGeometry(0.034, 0.03, 0.2, 9).rotateZ(Math.PI / 2 - 0.1).translate(0.68, 1.405, 0.02), PLAIN, '#a5703f'));
  // Rails, the bed run out towards you, a block locked in it, and the frame that carries the paper, folded back
  for (const s of [-1, 1]) add(0.06, 0.07, 1.42, s * 0.2, 0.78, 0.18, '#6d6b76');
  add(0.07, 0.8, 0.09, 0, 0, 0.8);
  add(0.36, 0.05, 0.3, 0, 0, 0.8);
  add(0.68, 0.07, 0.58, 0, 0.85, 0.46);
  add(0.56, 0.03, 0.46, 0, 0.92, 0.46, '#8a6545');
  add(0.24, 0.035, 0.18, 0, 0.93, 0.46, '#26232d');
  for (const [fx, fz, w, d] of [[-0.31, 0, 0.03, 0.56], [0.31, 0, 0.03, 0.56], [0, -0.27, 0.62, 0.03], [0, 0.27, 0.62, 0.03]]) parts.push(piece(box(w, 0.025, d).translate(fx, 0, fz).rotateX(-0.95).translate(0, 1.16, 0.9), PLAIN, '#43424d'));
  parts.push(piece(box(0.6, 0.006, 0.52).rotateX(-0.95).translate(0, 1.16, 0.9), PLAIN, '#efe6d0'));
  // The drum and its crank
  parts.push(piece(new THREE.CylinderGeometry(0.07, 0.07, 0.62, 12).rotateZ(Math.PI / 2).translate(0, 0.66, 0.12), PLAIN, '#6d6b76'), piece(box(0.03, 0.26, 0.04).rotateX(0.5).translate(0.36, 0.72, 0.17), PLAIN, ink), piece(new THREE.CylinderGeometry(0.022, 0.022, 0.13, 8).rotateZ(Math.PI / 2).translate(0.43, 0.83, 0.23), PLAIN, '#a5703f'));
  return parts;
}
// Every coat that has come in wet since the autumn, on what used to be a chair
export const coats = (h = 0.75, inks = ['#59603f', '#35506e', '#7f3d43', '#8a7a5c', '#4a525a']) => inks.flatMap((ink, k) => {
  const [n, r] = [inks.length, 0.38 - k * 0.026];
  const [y, x, z] = [0.46 + ((k + 0.35) * h) / n, (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.08];
  const side = k % 2 ? 1 : -1;
  const hang = 0.3 + rand() * 0.28;
  const lump = new THREE.IcosahedronGeometry(1, 1);
  const p = lump.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.22 * Math.sin(p.getX(i) * 5 + k * 2) * Math.cos(p.getZ(i) * 4 + k));
  return [
    piece(lump.scale(r, (0.85 * h) / n, r * 0.82).rotateY(k * 1.3).translate(x, y, z), PLAIN, ink),
    // A sleeve, and a tail that has slid off the seat
    piece(box(0.12, hang, 0.09, 1, 2, 1).rotateZ(side * -0.22).translate(x + side * r * 0.86, y - hang * 0.42, z + 0.14), PLAIN, paler(ink, 0.08)),
    piece(box(r * 0.9, hang * 0.8, 0.05, 2, 2, 1).rotateX(-0.12).translate(x - side * 0.08, y - hang * 0.36, z + r * 0.8), PLAIN, paler(ink, 0.03)),
  ];
});
// The bag that has been to every bedroom on the island
// Donnie's. Under its cloth it is a table for the sugar.
export function drums(covered = false) {
  const skin = (r, x, y, z, h, ink) => [round(r, r, h, x, y, z, ink, PLAIN, 18), round(r * 1.03, r * 1.03, 0.025, x, y + h, z, '#c9c5c5', PLAIN, 18), round(r * 0.96, r * 0.96, 0.006, x, y + h + 0.024, z, '#efe6d2', PLAIN, 18)];
  const lying = (r, h, z, ink) => piece(new THREE.CylinderGeometry(r, r, h, 22).rotateX(Math.PI / 2).translate(0, 0.3, z), PLAIN, ink);
  const big = [lying(0.29, 0.34, 0, '#7f2b32'), lying(0.3, 0.03, 0.17, '#c9a24e'), lying(0.265, 0.012, 0.19, '#efe6d2')];
  if (covered) return [...big, piece(new THREE.CylinderGeometry(0.46, 0.56, 0.42, 18, 1, true).translate(0, 0.52, -0.02), PLAIN, '#c9d2cc'), round(0.46, 0.46, 0.012, 0, 0.73, -0.02, '#dfe6e2', PLAIN, 18), ...[0, 1, 2, 3, 4, 5].map((k) => b(0.05, 0.4, 0.006, -0.36 + k * 0.145, 0.32, 0.535 - Math.abs(k - 2.5) * 0.055, '#b8574f', PLAIN))];
  return [...big, ...skin(0.17, -0.36, 0.42, 0.06, 0.13, '#7f2b32'), ...skin(0.15, 0.16, 0.62, -0.02, 0.15, '#7f2b32'), ...[-0.36, 0.16].map((x) => b(0.025, 0.6, 0.025, x, 0, 0, '#55535f', PLAIN)),
    b(0.02, 1.12, 0.02, 0.42, 0, -0.1, '#a3a3a8', PLAIN), piece(new THREE.CylinderGeometry(0.02, 0.22, 0.03, 18).rotateZ(0.16).translate(0.42, 1.13, -0.1), PLAIN, '#d9ab3f')];
}
export const fryer = () => [b(0.62, 0.3, 0.42, 0, 0, 0, '#b9bcbf', PLAIN), b(0.5, 0.02, 0.32, 0, 0.29, 0, '#6b4b2c', PLAIN), b(0.62, 0.2, 0.03, 0, 0.3, -0.2, '#a3a7ab', PLAIN), ...[-0.16, 0.16].map((x) => round(0.03, 0.03, 0.03, x, 0.1, 0.215, '#26262f', PLAIN, 10)),
  b(0.26, 0.12, 0.26, -0.1, 0.31, 0.02, '#8a8f94', PLAIN), piece(box(0.03, 0.03, 0.3).rotateX(0.35).translate(-0.1, 0.46, 0.27), PLAIN, '#26262f'), ...Array.from({ length: 16 }, (_, k) => piece(box(0.018, 0.018, 0.1).rotateY(rand() * 3).rotateX((rand() - 0.5) * 1.2).translate(-0.1 + (rand() - 0.5) * 0.2, 0.44 + (k % 4) * 0.012, 0.02 + (rand() - 0.5) * 0.18), PLAIN, k % 3 ? '#e3b04a' : '#c98a35'))];
export const pans = (n = 4) => [b(n * 0.27, 0.05, 0.03, 0, 0.3, -0.02, OAK), ...Array.from({ length: n }, (_, k) => [(k - (n - 1) / 2) * 0.26, 0.085 + (k % 3) * 0.022]).flatMap(([x, r], k) => [b(0.025, 0.2, 0.015, x, 0.12, 0.01, '#26262f', PLAIN), piece(new THREE.CylinderGeometry(r, r * 0.86, 0.05, 16).rotateX(Math.PI / 2).translate(x, 0.12 - r, 0.03), PLAIN, k % 2 ? '#8a5a3a' : '#33333d')])];
export const tortillas = (n = 9) => Array.from({ length: n }, (_, k) => round(0.115, 0.115, 0.011, (rand() - 0.5) * 0.02, k * 0.012, (rand() - 0.5) * 0.02, k % 2 ? '#e3b75a' : '#cf9c42', PLAIN, 14));
export const sauces = () => [['#b2332a', -0.09], ['#d9a02f', 0], ['#4d7a4a', 0.09]].flatMap(([ink, x]) => [round(0.034, 0.036, 0.15, x, 0, 0, ink, PLAIN, 10), round(0.008, 0.026, 0.055, x, 0.15, 0, ink, PLAIN, 8)]);

export const doctorbag = (ink = '#5b3a30') => [
  piece(softBox(0.42, 0.22, 0.2, 0.05).translate(0, 0.12, 0), PLAIN, ink), piece(new THREE.CylinderGeometry(0.1, 0.1, 0.4, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0, 0.21, 0), PLAIN, paler(ink, 0.08)),
  piece(new THREE.TorusGeometry(0.07, 0.012, 6, 12, Math.PI).translate(0, 0.3, 0), PLAIN, '#40272a'), b(0.06, 0.04, 0.02, 0, 0.2, 0.1, '#c9a24e', PLAIN),
  piece(new THREE.TorusGeometry(0.075, 0.008, 5, 16, 4.6).rotateX(0.2).translate(0.12, 0.2, 0.115), PLAIN, '#26262f'), piece(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 10).rotateX(Math.PI / 2).translate(0.19, 0.16, 0.125), PLAIN, '#c9c5c5'),
];
// The slab where the ink is rolled
export const inking = () => [...table(0.86, 0.5, DARK, 0.82), b(0.6, 0.03, 0.38, 0, 0.82, 0, '#d9d5cc', STONE), piece(new THREE.CircleGeometry(0.12, 14).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8).translate(-0.08, 0.852, 0.02), PLAIN, '#26232d'), piece(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 12).rotateZ(Math.PI / 2).translate(0.16, 0.888, 0.03), PLAIN, '#3a3038'), b(0.02, 0.02, 0.14, 0.16, 0.88, 0.12, '#a5703f'), round(0.045, 0.045, 0.05, 0.34, 0.82, -0.14, '#26232d', PLAIN, 10)];
// Engraved blocks on their shelves, on end, showing their faces here and there
export function blocks(w, h, rows) {
  const parts = shelves(w, h, rows, { ink: OAK, d: 0.2, fill: () => 0 });
  for (let k = 0; k < rows; k++) {
    const y = 0.11 + (k * (h - 0.12)) / rows;
    for (let x = -w / 2 + 0.04; x < w / 2 - 0.12;) {
      const face = rand() < 0.36;
      const [bw, bh] = [face ? 0.09 + rand() * 0.09 : 0.024, 0.09 + rand() * 0.1];
      parts.push(b(bw, bh, face ? 0.024 : 0.13, x + bw / 2, y, face ? 0.05 : 0, pick(['#c79b62', '#b58a55', '#d3ab74']), WOOD));
      if (face) parts.push(b(bw - 0.016, bh - 0.016, 0.004, x + bw / 2, y + 0.008, 0.064, '#2b2733', PLAIN), ...[0.3, 0.5, 0.66].map((t) => piece(box(bw * (0.3 + rand() * 0.4), 0.006, 0.003).rotateZ((rand() - 0.5) * 0.5).translate(x + bw / 2, y + bh * t, 0.068), PLAIN, '#efe0c0')));
      x += bw + (face ? 0.018 : 0.004);
    }
  }
  return parts;
}
export const offcuts = (r = 0.26, n = 26) => [...basket(r, '#a08357'), ...Array.from({ length: n }, (_, i) => {
  const [a, q] = [rand() * 6.3, Math.sqrt(rand()) * r * 0.78];
  const g = box(0.05 + rand() * 0.07, 0.022, 0.05 + rand() * 0.05).rotateY(rand() * 3).rotateX((rand() - 0.5) * 0.7).translate(Math.cos(a) * q, 0.19 + (1 - q / r) * 0.09 * rand(), Math.sin(a) * q);
  return piece(g, WOOD, i % 3 ? '#d3ab74' : '#2b2733');
})];
// Straight up to the room under the roof, along the back wall. w: how far it runs, h: how high
export function stairs(w = 1.7, h = 2.4, ink = PINE) {
  const n = 10;
  const parts = [];
  for (let k = 0; k < n; k++) parts.push(b(w / n + 0.05, 0.035, 0.7, -w / 2 + ((k + 0.5) * w) / n, ((k + 1) * h) / n - 0.035, 0, paler(ink, 0.1)), b(0.018, h / n, 0.68, -w / 2 + (k * w) / n, (k * h) / n, 0, ink, WOOD, { dark: 0.35 }));
  const long = Math.hypot(w, h);
  const lean = Math.atan2(h, w);
  for (const z of [-0.36, 0.36]) parts.push(grain(piece(box(long + 0.1, 0.22, 0.045).rotateZ(lean).translate(0, h / 2 - 0.02, z), WOOD, ink, { warm: rand() })));
  parts.push(grain(piece(box(long, 0.05, 0.05).rotateZ(lean).translate(-0.05, h / 2 + 0.86, 0.36), WOOD, ink, { warm: rand() })), b(0.07, 1.06, 0.07, -w / 2, 0, 0.36, ink), ...[0.25, 0.5, 0.75].map((t) => b(0.03, 0.8, 0.03, -w / 2 + t * w, t * h, 0.36, ink)));
  return parts;
}
// A sheet pinned on a string by two pegs is a drawing. The string itself:
export const line = (w) => [piece(box(w, 0.008, 0.008), PLAIN, '#c9b58c'), ...[-1, 1].map((s) => piece(box(0.03, 0.03, 0.05).translate((s * w) / 2, 0, -0.02), PLAIN, '#5f5650'))];
// The anglepoise she works under. glow: see things.js
export const anglepoise = (ink = '#7f2b32') => [
  round(0.09, 0.1, 0.03, 0, 0, 0, ink, PLAIN, 14), piece(box(0.018, 0.36, 0.018).rotateZ(0.42).translate(-0.07, 0.19, 0), PLAIN, '#8d8a92'), piece(box(0.018, 0.34, 0.018).rotateZ(-0.9).translate(-0.01, 0.46, 0), PLAIN, '#8d8a92'),
  piece(new THREE.CylinderGeometry(0.03, 0.085, 0.12, 12, 1, true).rotateZ(0.5).translate(0.14, 0.53, 0), PLAIN, ink), piece(new THREE.SphereGeometry(0.032, 8, 6).translate(0.115, 0.585, 0), PLAIN, ink),
];

// A drawing hung on a wall or stood on something. Lit like the rest of the room.
export function flat(name, w, x, y, z, { turn = 0, tilt = 0, u = [0, 1], on = 'wall' } = {}) {
  const map = artTexture(name);
  const h = w / (map.userData.aspect * (u[1] - u[0]));
  const g = new THREE.PlaneGeometry(w, h);
  for (let i = 0; i < 4; i++) g.attributes.uv.setX(i, u[0] + g.attributes.uv.getX(i) * (u[1] - u[0]));
  const mesh = new THREE.Mesh(g, paint({ map, alphaTest: 0.45, alphaToCoverage: true, side: THREE.DoubleSide }, { brushed: false }));
  mesh.position.set(x, on === 'wall' ? y : y + h / 2, z);
  mesh.rotation.set(0, turn, tilt);
  mesh.receiveShadow = true;
  if (on !== 'wall') mesh.castShadow = true;
  return mesh;
}
export { mergeGeometries };
