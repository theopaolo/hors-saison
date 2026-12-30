import * as THREE from 'three';
import { box, paler, piece, quads } from './builders.js';
import { seededRandom } from './noise.js';
import { softBox } from './paint.js';
import { FILM, IRON, NET, PEAT, PLAIN, ROPE, STONE, TURF, WOOD } from './worn.js';

// Things left on the land, each a list of pieces around its own origin, -z towards the road. traces.js decides where they lie.
const rand = seededRandom(1997);
const pick = (list) => list[Math.floor(rand() * list.length)];
const drum = (r0, r1, h, n = 8) => new THREE.CylinderGeometry(r1, r0, h, n);
const wheel = (r, w, n = 14) => drum(r, r, w, n).rotateX(Math.PI / 2); // its axle along z
const SILVER = '#94897f';
const TAR = '#4a443f';
// A bar from a to b
function bar(a, b, wide, thick, what, ink, more) {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const g = piece(box(wide, from.distanceTo(to), thick), what, ink, more);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray());
}
export const stone = (w, h, d, ink = '#ffffff') => {
  const g = new THREE.DodecahedronGeometry(1).scale(w / 2, h / 2, d / 2);
  return piece(g, STONE, ink, { warm: 0.3 + rand() * 0.4 });
};

/* ---------- The telephone line ---------- */
const ARM = 6.95; // height of the arm
export const PINS = [[-0.72, ARM + 0.27, 0], [0.72, ARM + 0.27, 0], [0, 7.72, 0]];
export const pole = () => [
  piece(drum(0.15, 0.1, 8.9, 7).translate(0, 3.1, 0), WOOD, '#6f655e'),
  piece(box(1.75, 0.12, 0.1).translate(0, ARM, 0.1), WOOD, '#7d7168'),
  bar([-0.5, ARM - 0.05, 0.12], [0, ARM - 0.75, 0.06], 0.05, 0.04, WOOD, '#5f5650'),
  bar([0.5, ARM - 0.05, 0.12], [0, ARM - 0.75, 0.06], 0.05, 0.04, WOOD, '#5f5650'),
  ...PINS.map(([x, y, z]) => piece(drum(0.075, 0.05, 0.2, 6).translate(x, y - 0.1, z + (x ? 0.1 : 0)), PLAIN, '#efe9da')),
];

// A hooded crow, sitting. Looks along +x.
export const crow = () => {
  const [grey, black] = ['#8f9197', '#23252f'];
  return [
    piece(new THREE.OctahedronGeometry(1, 1).scale(0.2, 0.12, 0.11).rotateZ(0.75).translate(0, 0.17, 0), PLAIN, grey),
    piece(new THREE.OctahedronGeometry(1, 1).scale(0.085, 0.08, 0.075).translate(0.14, 0.36, 0), PLAIN, black),
    piece(new THREE.ConeGeometry(0.03, 0.12, 4).rotateZ(-Math.PI / 2).translate(0.25, 0.35, 0), PLAIN, black),
    piece(box(0.3, 0.05, 0.19).rotateZ(0.95).translate(-0.08, 0.12, 0), PLAIN, black),
    piece(box(0.22, 0.02, 0.09).rotateZ(1.15).translate(-0.17, -0.06, 0), PLAIN, black),
  ];
};

/* ---------- Boats ---------- */
// Clinker planks between a keel and a gunwale. Bow on +x, y = 0 under the keel.
export function hull(L, B, D, { ink = '#3f6f86', band = '#e9e1cf', inside = '#8c7a68', keel = '#2d3340' } = {}) {
  const N = 9;
  const PLANKS = 5;
  const at = (i, k, s, inner = 0) => {
    const t = i / N;
    const wide = (B / 2) * Math.min(1, 0.62 + t * 1.3) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.42) / 0.58) ** 2.4));
    const sheer = D * (1 + 0.5 * Math.max(0, t - 0.35) ** 2 * 2 + 0.12 * (1 - t) ** 2);
    const foot = D * 0.55 * Math.max(0, (t - 0.72) / 0.28) ** 2;
    const a = (k / PLANKS) * Math.PI * 0.5;
    return [L * (t - 0.5) + 0.06 * L * Math.sin(a) * t, foot + (sheer - foot) * (1 - Math.cos(a) ** 0.85) + inner, s * Math.max(0.02, (wide - inner) * Math.sin(a) ** 0.72)];
  };
  const parts = [];
  for (const s of [-1, 1]) {
    for (let k = 0; k < PLANKS; k++) {
      const [out, in2] = [[], []];
      for (let i = 0; i < N; i++) {
        const [a, b, c, d] = [at(i, k, s), at(i + 1, k, s), at(i + 1, k + 1, s), at(i, k + 1, s)];
        out.push(s > 0 ? [a, b, c, d] : [b, a, d, c]);
        const [e, f, g, h] = [at(i, k, s, 0.05), at(i + 1, k, s, 0.05), at(i + 1, k + 1, s, 0.05), at(i, k + 1, s, 0.05)];
        in2.push(s > 0 ? [f, e, h, g] : [e, f, g, h]);
      }
      const low = D * (k / PLANKS);
      parts.push(piece(quads(out), PLAIN, k === PLANKS - 1 ? band : k === 0 ? keel : ink, { dark: (x, y) => 0.5 * Math.max(0, 1 - (y - low) / (D * 0.16)), warm: k * 0.13 }));
      parts.push(piece(quads(in2), WOOD, inside, { dark: 0.35, warm: k * 0.17 }));
    }
    for (let i = 0; i < N; i++) parts.push(bar(at(i, PLANKS, s), at(i + 1, PLANKS, s), 0.09, 0.07, PLAIN, paler(band, 0.4)));
  }
  // The flat stern, and two thwarts
  const stern = Array.from({ length: PLANKS }, (_, k) => [at(0, k, -1), at(0, k, 1), at(0, k + 1, 1), at(0, k + 1, -1)]);
  parts.push(piece(quads(stern.map(([a, b, c, d]) => [b, a, d, c])), PLAIN, ink), piece(quads(stern), WOOD, inside, { dark: 0.4 }));
  for (const t of [0.3, 0.58]) parts.push(piece(box(L * 0.06, 0.05, B * 0.86).translate(L * (t - 0.5), D * 0.72, 0), WOOD, SILVER));
  parts.push(piece(box(L * 0.8, 0.1, 0.07).translate(-L * 0.08, -0.02, 0), WOOD, keel));
  return parts;
}

// The small fishing boats of the island: a hull, a wheelhouse forward, a gallows aft
export function fishingBoat() {
  const parts = hull(6.6, 2.4, 1.25, { ink: '#2f6a70', band: '#e9e1cf', keel: '#7f3a33' });
  const [house, dark] = ['#e9e1cf', '#222a38'];
  parts.push(piece(box(2.2, 0.06, 1.9).translate(0.4, 1.12, 0), WOOD, SILVER));
  parts.push(piece(box(1.35, 1.35, 1.25).translate(0.75, 1.8, 0), PLAIN, house, { dark: (_, y) => (y < 1.2 ? 0.4 : 0) }), piece(box(1.6, 0.1, 1.5).translate(0.72, 2.52, 0), PLAIN, '#7f3a33', { dark: (_, y) => (y < 2.5 ? 0.8 : 0) }));
  for (const s of [-1, 1]) parts.push(piece(box(0.85, 0.5, 0.04).translate(0.78, 2.05, s * 0.64), PLAIN, dark));
  parts.push(piece(box(0.04, 0.5, 0.95).translate(1.44, 2.05, 0), PLAIN, dark), piece(box(0.05, 1.7, 0.05).translate(0.2, 3.3, 0), WOOD, SILVER), piece(box(0.9, 0.05, 0.05).translate(0.6, 3.95, 0), WOOD, SILVER));
  for (const s of [-1, 1]) parts.push(bar([-2.4, 1.2, s * 0.75], [-2.4, 2.4, s * 0.6], 0.07, 0.07, IRON, '#6a7680'));
  parts.push(bar([-2.4, 2.4, -0.62], [-2.4, 2.4, 0.62], 0.08, 0.08, IRON, '#6a7680'));
  return parts;
}
// Legs that hold a boat upright on the grass, and the rollers it came up on
export const props = () => [
  ...[-1, 1].flatMap((s) => [-1.3, 1.2].map((x) => bar([x, -0.3, s * 1.7], [x, 0.95, s * 1.05], 0.12, 0.12, WOOD, TAR))),
  ...[-2, -0.4, 1.4].map((x) => piece(drum(0.1, 0.1, 2.6, 7).rotateX(Math.PI / 2).translate(x, -0.02, 0), WOOD, TAR)),
];

/* ---------- Peat ---------- */
// A bank n metres long. Turf on top, sloping down at the back into the moor, the black cut in front.
const bankTall = (n, x) => 0.95 * Math.min(1, (n / 2 - Math.abs(x)) / 1.6) + 0.02;
const bankEdge = (x) => Math.sin(x * 0.45) * 0.35 + Math.floor(x / 5.2) % 2 * 0.55; // somebody else's piece begins a step further
// How high its turf is over the ground, seen from its middle
export const bankAt = (n, x, z) => {
  const back = (z - bankEdge(x)) / 5;
  return back < 0 || back > 1 ? 0 : Math.max(0, bankTall(n, x) * (1 - back) - 0.12 * back);
};
export function peatBank(n) {
  const [top, face, lip] = [[], [], []];
  const [tall, edge] = [(x) => bankTall(n, x), bankEdge];
  for (let x = -n / 2; x < n / 2 - 0.1; x += 1.3) {
    const [a, b] = [x, Math.min(x + 1.3, n / 2)];
    const row = (q, y, z) => [q, y(q), z(q)];
    const [h, e] = [tall, edge];
    top.push([row(a, h, e), row(b, h, e), row(b, () => -0.12, (q) => e(q) + 5), row(a, () => -0.12, (q) => e(q) + 5)]);
    lip.push([row(a, (q) => h(q) - 0.2, (q) => e(q) - 0.05), row(b, (q) => h(q) - 0.2, (q) => e(q) - 0.05), row(b, h, e), row(a, h, e)]);
    face.push([row(a, () => -0.3, (q) => e(q) - 0.12), row(b, () => -0.3, (q) => e(q) - 0.12), row(b, (q) => h(q) - 0.2, e), row(a, (q) => h(q) - 0.2, e)]);
  }
  const back = (list) => list.map(([a, b, c, d]) => [b, a, d, c]); // they face -z
  return [piece(quads(back(top)), TURF), piece(quads(back(lip)), WOOD, '#6d4a34'), piece(quads(back(face)), PEAT, '#3a2b2a')];
}
const brick = () => piece(box(0.42, 0.13, 0.18), PEAT, pick(['#4f3a33', '#5c4438', '#43322f']));
// Five peats leaning on each other to dry, one across the top
export const rudhan = () => [
  ...[0, 1, 2, 3].map((k) => brick().rotateZ(1.18).translate(0.13, 0.17, 0).rotateY((k * Math.PI) / 2 + rand() * 0.3)),
  brick().rotateY(rand() * 3).translate(0, 0.42, 0),
];
// The stack at the roadside, built like a wall in herringbone, its top rounded with loose ones
export function peatStack(n) {
  const parts = [];
  const H = 1.5;
  for (const s of [-1, 1]) {
    for (let r = 0; r < 9; r++) {
      const [y, z] = [0.08 + r * 0.17, s * (0.82 - r * 0.035)];
      for (let x = -n / 2 + r * 0.05; x < n / 2 - r * 0.05; x += 0.34) parts.push(piece(box(0.4, 0.13, 0.2), PEAT, pick(['#4f3a33', '#5c4438', '#3d2e2c', '#67493a']), { dark: r < 1 ? 0.5 : 0.1 }).rotateZ((r % 2 ? 1 : -1) * 0.55).translate(x + 0.17, y, z));
    }
  }
  parts.push(piece(box(n - 0.3, H, 1.45).translate(0, H / 2, 0), PEAT, '#2c2122'));
  for (let i = 0; i < n * 9; i++) parts.push(brick().rotateY(rand() * 3).rotateZ((rand() - 0.5) * 0.6).translate((rand() - 0.5) * (n - 0.6), H + 0.05 + rand() * 0.28, (rand() - 0.5) * 0.9));
  return parts;
}
export const spade = () => [bar([0, -0.25, 0], [0.22, 1.35, 0.08], 0.05, 0.05, WOOD, '#c0a981'), piece(box(0.2, 0.34, 0.05).translate(0, 0.02, 0), IRON, '#5d6670'), bar([0.1, 1.33, 0.08], [0.34, 1.36, 0.08], 0.05, 0.05, WOOD, '#c0a981')];

/* ---------- Fields ---------- */
export const bale = () => [
  piece(new THREE.LatheGeometry([[0.01, -0.62], [0.4, -0.63], [0.6, -0.52], [0.66, -0.2], [0.67, 0.2], [0.6, 0.52], [0.4, 0.63], [0.01, 0.62]].map((q) => new THREE.Vector2(...q)), 11).rotateX(Math.PI / 2).rotateZ(rand() * 3).translate(0, 0.58, 0), FILM, '#262b38', { warm: rand() }),
];

// A small grey tractor of the fifties, down to its axles in the grass. Nose on +x.
export function tractor() {
  const [grey, dark, tyre] = ['#848e90', '#4a3f40', '#2e2c33'];
  const parts = [
    piece(softBox(1.35, 0.42, 0.5, 0.12).translate(0.62, 1.13, 0), IRON, grey, { warm: 0.3 }),
    piece(box(1.5, 0.42, 0.34).translate(0.4, 0.75, 0), IRON, dark),
    piece(box(0.1, 0.66, 0.46).translate(1.32, 1.0, 0), IRON, grey, { warm: 0.7 }),
    piece(box(0.02, 0.44, 0.3).translate(1.38, 1.0, 0), PLAIN, '#23232b'),
    piece(box(0.75, 0.42, 0.5).translate(-0.6, 0.72, 0), IRON, dark),
    piece(wheel(0.11, 1.5, 8).translate(-0.75, 0.55, 0), IRON, dark),
    bar([0.95, 0.42, -0.6], [0.95, 0.42, 0.6], 0.09, 0.09, IRON, dark),
    bar([0.35, 1.3, 0.18], [0.35, 1.95, 0.18], 0.06, 0.06, IRON, dark),
    bar([-0.05, 1.2, 0], [-0.33, 1.52, 0], 0.05, 0.05, IRON, dark),
    piece(new THREE.TorusGeometry(0.21, 0.02, 5, 12).rotateY(Math.PI / 2).rotateZ(0.7).translate(-0.34, 1.53, 0), IRON, dark),
    piece(drum(0.12, 0.24, 0.1, 9).translate(-0.86, 1.22, 0), IRON, grey), bar([-0.7, 0.9, 0], [-0.86, 1.2, 0], 0.07, 0.03, IRON, dark),
  ];
  for (const s of [-1, 1]) {
    parts.push(piece(wheel(0.64, 0.28, 16).translate(-0.75, 0.55, s * 0.76), PLAIN, tyre), piece(wheel(0.4, 0.3, 12).translate(-0.75, 0.55, s * 0.76), IRON, '#7c5a48'), piece(wheel(0.14, 0.36, 8).translate(-0.75, 0.55, s * 0.76), IRON, dark));
    parts.push(piece(wheel(0.33, 0.14, 12).translate(0.95, 0.33, s * 0.66), PLAIN, tyre), piece(wheel(0.18, 0.16, 10).translate(0.95, 0.33, s * 0.66), IRON, '#7c5a48'));
    // Mudguards
    for (let k = 0; k < 5; k++) parts.push(piece(box(0.32, 0.03, 0.3).rotateZ(1.25 - k * 0.42).translate(-0.75 + Math.sin(-1.25 + k * 0.42) * 0.72, 0.55 + Math.cos(-1.25 + k * 0.42) * 0.72, s * 0.7), IRON, grey, { warm: 0.2 }));
  }
  return parts;
}

// A saloon on its sills. Its last passengers are hens. Nose on +x.
export function henCar() {
  const [paint, glass, chrome] = ['#8fb0ae', '#1f2733', '#b9b9b2'];
  const parts = [];
  // Outline of half the body from the sill up, at each station along it: [x, sill, waist, half width]
  const body = [[-2.0, 0.28, 0.78, 0.62], [-1.86, 0.14, 0.86, 0.72], [-1.0, 0.1, 0.92, 0.77], [0.5, 0.1, 0.92, 0.78], [1.55, 0.12, 0.84, 0.74], [1.95, 0.2, 0.74, 0.66]];
  const faces = [];
  for (let i = 0; i < body.length - 1; i++) {
    const [p, q] = [body[i], body[i + 1]];
    for (const s of [-1, 1]) {
      const side = ([x, lo, hi, w], k) => [[x, lo, s * w * 0.93], [x, (lo + hi) / 2, s * w], [x, hi, s * w * 0.9], [x, hi + 0.03, 0]][k];
      for (let k = 0; k < 3; k++) faces.push(s > 0 ? [side(p, k), side(q, k), side(q, k + 1), side(p, k + 1)] : [side(q, k), side(p, k), side(p, k + 1), side(q, k + 1)]);
    }
  }
  const cap = ([x, lo, hi, w], front) => (front ? [[x, lo, w * 0.93], [x, lo, -w * 0.93], [x, hi, -w * 0.9], [x, hi, w * 0.9]] : [[x, lo, -w * 0.93], [x, lo, w * 0.93], [x, hi, w * 0.9], [x, hi, -w * 0.9]]);
  faces.push(cap(body[0]), cap(body.at(-1), true));
  parts.push(piece(quads(faces), IRON, paint, { warm: 0.45, dark: (_, y) => (y < 0.2 ? 0.6 : 0) }));
  // The cabin: a smaller box, leaning in on every side, all of it glass but the corners and the roof
  const cabin = (a, b, w0, c, d, w1, y0, y1) => [
    [[a, y0, w0], [b, y0, w0], [d, y1, w1], [c, y1, w1]], [[b, y0, -w0], [a, y0, -w0], [c, y1, -w1], [d, y1, -w1]],
    [[b, y0, w0], [b, y0, -w0], [d, y1, -w1], [d, y1, w1]], [[a, y0, -w0], [a, y0, w0], [c, y1, w1], [c, y1, -w1]],
  ];
  parts.push(piece(quads(cabin(-1.25, 0.72, 0.66, -0.85, 0.22, 0.55, 0.9, 1.36)), PLAIN, glass));
  for (const s of [-1, 1]) for (const [x0, x1, wide] of [[-1.27, -0.86, 0.14], [-0.3, -0.34, 0.07], [0.74, 0.23, 0.09]]) parts.push(bar([x0, 0.9, s * 0.67], [x1, 1.37, s * 0.56], wide, 0.05, IRON, paint, { warm: 0.6 }));
  parts.push(piece(softBox(1.25, 0.1, 1.18, 0.045).translate(-0.32, 1.39, 0), IRON, paint, { warm: 0.6 }));
  for (const s of [-1, 1]) {
    for (const x of [-1.22, 1.22]) parts.push(piece(drum(0.33, 0.33, 0.03, 12).rotateX(Math.PI / 2).translate(x, 0.24, s * 0.765), PLAIN, '#201d26'), stone(0.5, 0.3, 0.3).translate(x * 0.8, 0.02, s * 0.6));
    parts.push(piece(drum(0.1, 0.1, 0.05, 9).rotateZ(Math.PI / 2).translate(1.95, 0.56, s * 0.48), PLAIN, s > 0 ? '#e6e0cf' : '#201d26'));
  }
  parts.push(piece(box(0.05, 0.1, 1.42).translate(2.0, 0.3, 0), IRON, chrome), piece(box(0.03, 0.17, 0.62).translate(1.97, 0.56, 0), PLAIN, '#2a2b34'));
  // A plank up to where the back window was
  parts.push(bar([-3.1, 0.03, -0.3], [-1.35, 0.95, -0.3], 0.3, 0.04, WOOD, SILVER));
  for (let k = 1; k < 7; k++) parts.push(piece(box(0.03, 0.03, 0.3).translate(-3.1 + k * 0.25, 0.07 + k * 0.1315, -0.3), WOOD, TAR));
  return parts;
}
export const hen = (ink) => [
  piece(new THREE.OctahedronGeometry(1, 1).scale(0.19, 0.13, 0.12).translate(0, 0.2, 0), PLAIN, ink),
  piece(new THREE.ConeGeometry(0.1, 0.22, 5).rotateZ(0.7).translate(-0.17, 0.3, 0), PLAIN, ink),
  piece(new THREE.OctahedronGeometry(0.065).scale(1, 1.5, 1).translate(0.15, 0.36, 0), PLAIN, ink),
  piece(box(0.07, 0.05, 0.02).translate(0.15, 0.46, 0), PLAIN, '#b23a33'), piece(new THREE.ConeGeometry(0.02, 0.06, 4).rotateZ(-Math.PI / 2).translate(0.23, 0.36, 0), PLAIN, '#cfae62'),
];

/* ---------- By the road ---------- */
// Poured concrete, open towards the road, with a bench inside
export function busShelter() {
  const [grey, w, d, h] = ['#bdb6aa', 3.3, 1.7, 2.25];
  const block = (a, b, c, x, y, z, more) => piece(box(a, b, c, 1, 3, 1).translate(x, y, z), PLAIN, grey, more);
  const deep = (_, y, z) => 0.55 * Math.min(1, Math.max(0, (y - 1.2) / 1.1)) + (z < 0.6 ? 0.2 : 0);
  return [
    block(w, h + 1, 0.16, 0, h / 2 - 0.5, d / 2, { dark: (x, y, z) => (z < d / 2 ? deep(x, y, 0) : 0) }),
    // Both ends have a window without glass, to see the bus coming
    ...[-1, 1].flatMap((s) => [[2.05, d, 0.02, 0], [0.42, d, h - 0.21, 0], [0.8, 0.5, 1.45, -d / 2 + 0.25], [0.8, 0.42, 1.45, d / 2 - 0.21]].map(([tall, deepness, y, z]) => block(0.16, tall, deepness, s * (w / 2 - 0.08), y, z, { dark: (x, v) => (Math.abs(x) < w / 2 - 0.1 ? deep(x, v, 0) : 0) }))),
    block(0.75, h + 1, 0.16, w / 2 - 0.4, h / 2 - 0.5, -d / 2),
    piece(box(w + 0.5, 0.17, d + 0.5).translate(0, h + 0.06, -0.05), PLAIN, paler(grey, 0.12), { dark: (_, y) => (y < h ? 0.85 : 0) }),
    piece(box(w - 0.4, 0.08, 0.42).translate(0, 0.5, d / 2 - 0.3), WOOD, '#6a8f86'),
    piece(box(0.4, 0.52, 0.04).translate(-0.7, 1.5, d / 2 - 0.11), PLAIN, '#ece3cf'),
    piece(box(w + 0.6, 0.6, d + 0.7).translate(0, -0.26, -0.1), PLAIN, '#a19a90'),
  ];
}

export const bench = () => [
  ...[-0.75, 0.75].flatMap((x) => [bar([x, -0.3, -0.2], [x, 0.44, -0.2], 0.09, 0.09, WOOD, SILVER), bar([x, -0.3, 0.2], [x, 0.95, 0.32], 0.09, 0.09, WOOD, SILVER), piece(box(0.08, 0.07, 0.5).translate(x, 0.41, 0), WOOD, SILVER)]),
  ...[-0.17, 0.0, 0.17].map((z) => piece(box(1.85, 0.05, 0.13).translate(0, 0.47, z), WOOD, paler(SILVER, 0.2), { warm: z + 0.5 })),
  ...[0.68, 0.87].map((y) => piece(box(1.85, 0.13, 0.04).translate(0, y, 0.2 + (y - 0.4) * 0.17), WOOD, paler(SILVER, 0.12), { warm: y })),
];

const churn = () => piece(new THREE.LatheGeometry([[0.01, 0], [0.17, 0], [0.175, 0.44], [0.1, 0.56], [0.1, 0.62], [0.135, 0.66], [0.12, 0.71], [0.01, 0.72]].map((q) => new THREE.Vector2(...q)), 10), PLAIN, '#7d888d');
// Stones and a slab, at the height of a lorry
export const churnStand = () => [
  ...Array.from({ length: 14 }, (_, i) => stone(0.5 + rand() * 0.14, 0.34, 0.42, '#c4bcb4').translate(-0.55 + (i % 4) * 0.37 + (i > 7 ? 0.1 : 0), 0.1 + Math.floor(i / 8) * 0.3, i % 8 > 3 ? 0.24 : -0.24)),
  piece(box(1.6, 0.11, 0.95).translate(0, 0.66, 0), PLAIN, '#8b857d'),
  churn().translate(-0.36, 0.71, 0.05), churn().translate(0.04, 0.71, -0.12), churn().rotateZ(Math.PI / 2 + 0.05).translate(0.98, 0.89, 0.1),
];
export const letterbox = () => [
  bar([0, -0.4, 0], [0.03, 1.1, 0], 0.1, 0.1, WOOD, SILVER),
  piece(box(0.32, 0.3, 0.44).translate(0.03, 1.24, 0), PLAIN, '#b23a33', { warm: 0.4 }),
  ...[-1, 1].map((s) => piece(box(0.24, 0.03, 0.54).rotateZ(s * -0.55).translate(0.03 + s * 0.1, 1.44, 0), PLAIN, '#7c2f30', { dark: 0.1 })),
  piece(box(0.2, 0.03, 0.02).translate(0.03, 1.3, -0.23), PLAIN, '#201a22'),
];

// Five bars and a brace between two old posts, hanging a little
export function gate(w = 3) {
  const [l, r] = [-w / 2, w / 2];
  return [
    piece(box(0.2, 2, 0.2).translate(l - 0.18, 0.4, 0), WOOD, TAR), piece(box(0.2, 1.9, 0.2).translate(r + 0.2, 0.35, 0), WOOD, TAR),
    ...[0.22, 0.42, 0.63, 0.86, 1.12].map((y) => bar([l, y, 0], [r, y - 0.1, 0.12], 0.08, 0.045, WOOD, SILVER, { warm: y })),
    ...[l, r].map((x, i) => bar([x, 0.14 - i * 0.1, i * 0.12], [x, 1.2 - i * 0.1, i * 0.12], 0.09, 0.07, WOOD, SILVER)),
    bar([l, 0.24, 0.03], [r * 0.2, 1.1, 0.09], 0.07, 0.04, WOOD, SILVER),
  ];
}
// Along the road over the pass, so that the plough finds it under the snow
export const stake = () => [piece(drum(0.075, 0.06, 2.9, 6).translate(0, 0.85, 0), PLAIN, '#ddd5c5'), piece(drum(0.065, 0.065, 0.42, 6).translate(0, 2.1, 0), PLAIN, '#b2433a')];
export const post = (h = 1.15) => [piece(box(0.12, h + 0.7, 0.11).rotateZ((rand() - 0.5) * 0.16).rotateX((rand() - 0.5) * 0.16).rotateY(rand()).translate(0, h / 2 - 0.35, 0), WOOD, SILVER, { warm: rand() })];

// Lies in the road, level with it. w: across the road. Along z, two and a half metres.
export const cattleGrid = (w) => [
  piece(box(w, 0.02, 2.4, 6, 1, 3).translate(0, 0.05, 0), PLAIN, '#23262f'),
  ...Array.from({ length: 10 }, (_, k) => piece(box(w, 0.05, 0.1, 6, 1, 1).translate(0, 0.085, -1.05 + k * 0.233), PLAIN, '#8b9296')),
  ...[-1.32, 1.32].map((z) => piece(box(w + 0.3, 0.06, 0.26, 6, 1, 1).translate(0, 0.07, z), PLAIN, '#a8a197')),
  // White rails on either side, sloping down
  ...[-1, 1].flatMap((s) => [
    ...[-1.2, 0, 1.2].map((z) => piece(box(0.09, 1.3, 0.09).translate(s * (w / 2 + 0.12), 0.35, z), PLAIN, '#e6e0d3')),
    ...[0.5, 0.95].map((y) => piece(box(0.06, 0.09, 2.5).translate(s * (w / 2 + 0.12), y, 0), PLAIN, '#e6e0d3')),
  ]),
];

/* ---------- The quay, and what the sea brings ---------- */
// A rope through points. ink: tarred hemp, or the blue and green of nylon
export function rope(points, r = 0.032, ink = '#a98f63') {
  const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
  const long = curve.getLength();
  const g = new THREE.TubeGeometry(curve, Math.max(4, Math.ceil(long / 0.14)), r, 5);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * long) / (r * 5));
  return piece(g, ROPE, ink, { own: true, smooth: true, dark: (_, y) => (y < 0.02 ? 0.4 : 0) });
}
// Wound up by somebody who does it every evening, or dropped by somebody else
export function coil(r = 0.34, turns = 5, ink, neat = true) {
  const points = [];
  for (let k = 0; k <= turns * 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    const wide = neat ? r * (1 - (k / (turns * 9)) * 0.22) : r * (0.8 + 0.35 * Math.sin(k * 1.7));
    points.push([Math.cos(a) * wide + (neat ? 0 : Math.sin(k * 0.6) * 0.09), 0.035 + (k / 9) * (neat ? 0.052 : 0.03), Math.sin(a) * wide * (neat ? 1 : 0.8)]);
  }
  points.push([r * 1.5, 0.04, r * 0.5], [r * 2.3, 0.03, r * 0.2]);
  return [rope(points, 0.03, ink)];
}
export const floater = (r, ink) => piece(new THREE.IcosahedronGeometry(r, 1), PLAIN, ink, { dark: (_, y) => (y < -r * 0.4 ? 0.5 : 0) });
// A net thrown down in a heap, its floats still on it
export function netHeap(w, d, h, ink, floats = 7) {
  const [rings, sides] = [6, 15];
  const at = (i, k) => {
    const [t, a] = [i / rings, (k / sides) * Math.PI * 2];
    const wob = 1 + 0.16 * Math.sin(k * 2.3 + i) + 0.1 * Math.sin(k * 5.1);
    return [Math.cos(a) * t * w * 0.5 * wob, i === rings ? -0.04 : h * (Math.cos(t * 1.45) + 0.16 * Math.sin(k * 1.9 + i * 2.4) * t), Math.sin(a) * t * d * 0.5 * wob];
  };
  const faces = [];
  for (let i = 0; i < rings; i++) for (let k = 0; k < sides; k++) faces.push([at(i + 1, k), at(i, k), at(i, k + 1), at(i + 1, k + 1)]);
  const parts = [piece(quads(faces), NET, ink, { warm: rand() })];
  for (let k = 0; k < floats; k++) {
    const [x, y, z] = at(2 + (k % 4), Math.floor(k * 2.4) % sides);
    parts.push(floater(0.075, k % 4 === 1 ? '#c4513f' : '#d9c79c').translate(x, y + 0.05, z));
  }
  parts.push(rope([at(5, 1), at(3, 3), at(4, 6), at(5, 8), [w * 0.62, 0.03, d * 0.3], [w * 0.8, 0.03, d * 0.05]].map(([x, y, z]) => [x, y + 0.03, z]), 0.022, '#5f8f92'));
  return parts;
}
export const fishBox = (ink = '#5b7f8c') => [
  piece(box(0.8, 0.03, 0.46).translate(0, 0.02, 0), PLAIN, ink, { dark: 0.6 }), ...[-1, 1].flatMap((s) => [piece(box(0.8, 0.24, 0.03).translate(0, 0.14, s * 0.22), PLAIN, ink), piece(box(0.03, 0.24, 0.44).translate(s * 0.39, 0.14, 0), PLAIN, paler(ink, 0.1)), piece(box(0.02, 0.05, 0.16).translate(s * 0.407, 0.19, 0), PLAIN, '#20303a')]),
  piece(box(0.84, 0.03, 0.05).translate(0, 0.265, 0.225), PLAIN, paler(ink, 0.2)), piece(box(0.84, 0.03, 0.05).translate(0, 0.265, -0.225), PLAIN, paler(ink, 0.2)), piece(box(0.4, 0.07, 0.004).translate(0, 0.13, 0.238), PLAIN, '#e6e0d0'),
];
export const drumOil = (ink = '#35506e') => [
  piece(drum(0.29, 0.29, 0.88, 14).translate(0, 0.44, 0), IRON, ink, { warm: 0.3 }), ...[0.02, 0.3, 0.58, 0.87].map((y) => piece(drum(0.305, 0.305, 0.03, 14).translate(0, y, 0), IRON, ink, { warm: 0.6 })), piece(drum(0.04, 0.04, 0.03, 8).translate(0.14, 0.89, 0.05), PLAIN, '#23232b'),
];
export const tyre = () => piece(new THREE.TorusGeometry(0.3, 0.11, 7, 14), PLAIN, '#26262e');
export const anchor = () => [
  bar([0, 0.1, 0], [1.3, 0.2, 0], 0.08, 0.08, IRON, '#4a4a55'), piece(new THREE.TorusGeometry(0.52, 0.05, 6, 12, Math.PI * 0.9).rotateZ(Math.PI * 0.55).rotateX(1.35).translate(0.5, 0.14, 0), IRON, '#4a4a55'),
  bar([1.15, 0.05, -0.45], [1.15, 0.35, 0.45], 0.06, 0.06, IRON, '#4a4a55'), piece(new THREE.TorusGeometry(0.09, 0.022, 5, 10).translate(1.4, 0.2, 0), IRON, '#4a4a55'),
];
export const pallet = () => [...[-0.5, 0, 0.5].map((x) => piece(box(0.1, 0.09, 0.95).translate(x, 0.05, 0), WOOD, SILVER)), ...[0, 1, 2, 3, 4, 5].map((k) => piece(box(1.15, 0.025, 0.12).translate(0, 0.11, -0.42 + k * 0.168), WOOD, paler(SILVER, rand() * 0.2), { warm: rand() }))];
// Two wheels and a box, for the luggage of the ferry
export const barrow = () => [
  piece(box(1.3, 0.05, 0.75).translate(0, 0.55, 0), WOOD, '#8a6a4c'), ...[-1, 1].flatMap((s) => [piece(box(1.3, 0.2, 0.03).translate(0, 0.68, s * 0.37), WOOD, '#3f7f7a'), piece(wheel(0.3, 0.05, 14).translate(0.1, 0.3, s * 0.44), IRON, '#4a3f42'), bar([-0.65, 0.55, s * 0.3], [-1.35, 0.72, s * 0.3], 0.05, 0.05, WOOD, '#8a6a4c'), bar([-0.5, 0.52, s * 0.3], [-0.55, 0, s * 0.3], 0.05, 0.05, WOOD, '#8a6a4c')]),
  piece(box(0.55, 0.36, 0.4).rotateY(0.2).translate(0.2, 0.76, 0), PLAIN, '#7a4a3a'), piece(box(0.12, 0.03, 0.03).rotateY(0.2).translate(0.2, 0.96, 0), PLAIN, '#2a2a33'),
];
export const bottle = (ink = '#5f8f78') => [piece(new THREE.LatheGeometry([[0, 0], [0.045, 0.005], [0.045, 0.17], [0.016, 0.22], [0.016, 0.28], [0, 0.28]].map((q) => new THREE.Vector2(...q)), 9).rotateZ(1.35).translate(0.1, 0.05, 0), PLAIN, ink), piece(box(0.1, 0.03, 0.04).translate(0.0, 0.055, 0), PLAIN, '#efe6d0'), piece(drum(0.014, 0.014, 0.04, 6).rotateZ(1.35).translate(-0.17, 0.11, 0), WOOD, '#b08a5e')];
export const boot = (ink = '#3f5a4b') => [piece(box(0.13, 0.36, 0.17).rotateZ(0.12).translate(0, 0.2, 0), PLAIN, ink, { dark: (_, y) => (y > 0.36 ? 0.9 : 0) }), piece(softBox(0.3, 0.11, 0.12, 0.05).translate(0.09, 0.055, 0), PLAIN, paler(ink, 0.06)), piece(box(0.32, 0.025, 0.13).translate(0.08, 0.01, 0), PLAIN, '#201d26')];
export const lightBulb = () => [piece(new THREE.SphereGeometry(0.055, 9, 7).translate(0, 0.06, 0), PLAIN, '#e9efe9'), piece(drum(0.025, 0.022, 0.06, 8).rotateZ(1.2).translate(0.07, 0.04, 0), IRON, '#a39a82')];
export const plank = (long, ink = SILVER) => piece(box(long, 0.045, 0.19), WOOD, ink, { warm: rand() });
// Bones of the whale of 1958: a drum with its two wings, and a rib
export const vertebra = (s = 1) => {
  const bone = '#f4ecd8';
  // A blade of bone, wide where it leaves the body and thin at its end
  const blade = (long, w0, w1, thick) => new THREE.CylinderGeometry(w1 * s, w0 * s, long * s, 6).scale(1, 1, thick).translate(0, (long * s) / 2, 0);
  return [
    piece(new THREE.LatheGeometry([[0, -0.2], [0.17, -0.2], [0.27, -0.17], [0.2, 0], [0.26, 0.17], [0.16, 0.2], [0, 0.17]].map(([r, y]) => new THREE.Vector2(r * s, y * s)), 11).rotateX(1.25).translate(0, 0.2 * s, 0), PLAIN, bone, { dark: (_, y) => (y < 0.06 * s ? 0.5 : 0) }),
    ...[-1, 1].map((k) => piece(blade(0.72, 0.17, 0.1, 0.32).rotateZ(-k * 1.36).translate(k * 0.12 * s, 0.24 * s, 0), PLAIN, bone)),
    piece(blade(0.62, 0.17, 0.09, 0.4).rotateY(Math.PI / 2).rotateX(-0.45).translate(0, 0.34 * s, -0.02 * s), PLAIN, bone),
  ];
};
export const rib = (r = 1.3) => piece(new THREE.TorusGeometry(r, 0.06, 7, 16, 1.9).rotateZ(0.35), PLAIN, '#e4d9c1', { smooth: true, dark: (_, y) => (y < 0.15 ? 0.5 : 0) });
// Where rabbits go: a dark mouth that looks up at you from any side, a low bank behind it, and the earth they threw out
export const burrow = () => [
  piece(new THREE.SphereGeometry(0.36, 12, 5, 0, 7, 0, 1.4).scale(1.05, 0.36, 0.62).translate(0, -0.03, -0.2), PEAT, '#6b5442'),
  piece(new THREE.CircleGeometry(0.19, 14).scale(1.15, 0.85, 1).rotateX(-1.1).translate(0, 0.075, 0.03), PLAIN, '#120f14'),
  piece(new THREE.SphereGeometry(0.38, 11, 4, 0, 7, 0, 1.3).scale(1.05, 0.13, 0.8).translate(0.05, -0.02, 0.44), PEAT, '#8d7257'),
  ...[[-0.36, 0.42], [0.42, 0.62], [0.12, 0.84], [-0.2, 0.72], [0.36, 0.16]].map(([x, z], i) => piece(new THREE.DodecahedronGeometry(0.035 + (i % 3) * 0.012).scale(1.2, 0.7, 1).translate(x, 0.015, z), PEAT, '#8d7257')),
];
// Knitted for a small hand
export const mitten = () => [piece(softBox(0.12, 0.2, 0.09, 0.04).translate(0, 0.1, 0), PLAIN, '#e8dfcc'), piece(softBox(0.05, 0.1, 0.05, 0.02).rotateZ(-0.5).translate(0.085, 0.09, 0), PLAIN, '#e8dfcc'), piece(box(0.125, 0.05, 0.095).translate(0, 0.0, 0), PLAIN, '#a8393a'), piece(box(0.124, 0.02, 0.094).translate(0, 0.12, 0), PLAIN, '#a8393a')];
export const barkBoat = (ink) => [piece(new THREE.OctahedronGeometry(1).scale(0.12, 0.03, 0.045).translate(0, 0.02, 0), WOOD, '#5b4632'), piece(box(0.006, 0.12, 0.006).translate(0, 0.08, 0), WOOD, '#8a6a4c'), piece(quads([[[0.005, 0.05, 0], [0.08, 0.05, 0], [0.006, 0.14, 0], [0.005, 0.14, 0]], [[0.08, 0.05, 0], [0.005, 0.05, 0], [0.005, 0.14, 0], [0.006, 0.14, 0]]]), PLAIN, ink)];
export const saucer = () => piece(drum(0.07, 0.09, 0.02, 14).translate(0, 0.01, 0), PLAIN, '#e6ebe6');
export { bar };
