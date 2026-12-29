import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, paler, piece } from './builders.js';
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
