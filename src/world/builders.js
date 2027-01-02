import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cairn } from './rocks.js';
import { seededRandom } from './noise.js';
import { artTexture, lin, paint, PHONE, SOFT, softBox } from './paint.js';

// Things people made, each built around its own origin. props.js decides where they stand.
const whitewashMat = paint({ color: '#efe9da' });
const woodMat = paint({ color: '#6f5f58' });
let rand = seededRandom(190012);
// What is added later throws its own dice, so that nothing already standing changes
export function apart(seed, make) {
  const before = rand;
  rand = seededRandom(seed);
  const made = make();
  rand = before;
  return made;
}
const once = {};
// many: for instanced meshes. One material for both kinds makes three look for its program again at every change, every frame.
export const wallMat = (many = false) => (once[`wall${many}`] ||= paint({ map: artTexture('mur') }, { stone: true }));
export const manyDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); // and for their shadows

/* ---------- One material for everything built ---------- */
// Pieces cut out of maison.webp: x, y, width and height in pixels (CELLS in tools/draw/built.py)
const SHEET = [2048, 2048];
const CELLS = {
  lamp: [0, 0, 384, 480], shelves: [388, 0, 384, 480], cat: [776, 0, 384, 480], empty: [1164, 0, 384, 480], drawn: [1552, 0, 384, 480],
  door: [0, 484, 320, 640], glazed: [324, 484, 320, 640], shop: [648, 484, 720, 550],
  louvre: [1372, 484, 256, 256], sign: [1632, 484, 256, 256], kiosk: [1372, 744, 512, 116], ring: [1372, 864, 256, 256], board: [1632, 864, 256, 256],
  notices: [0, 1132, 384, 480], shopdoor: [388, 1132, 320, 640], stores: [712, 1132, 960, 118], engraver: [712, 1254, 640, 190], tweed: [1356, 1254, 330, 420], post: [1690, 1132, 256, 256],
  cakes: [1700, 1400, 320, 220], nurse: [1700, 1630, 320, 130], onfoot: [712, 1460, 560, 300], eggs: [1356, 1680, 330, 92], bandb: [1950, 1136, 96, 96],
  chip: [0, 1780, 900, 180], chips: [904, 1780, 900, 180], aboard: [1808, 1780, 236, 264], easter: [0, 1964, 420, 80],
};
// What a piece is made of. Drawn pieces come from the sheet, the shader draws the others, crisp from any distance.
const [DRAWN, LIME, SLATE, THATCH, BOARDS, LIT, PLAIN, GLOW] = [0, 1, 2, 3, 4, 5, 6, 7];
export const TIMBER = BOARDS; // walls or roof of boards, or of iron with the same furrows
export const night = { value: 0 }; // 0 day, 1 dark: how far lamplight carries

const MADE_GLSL = /* glsl */ `
  // The same cut as in the drawings (plane in tools/draw/brush.py): a clean edge, then grain that thins out over reach
  float cut(vec2 q, vec2 way, float at, float reach, float rough) {
    float off = dot(q, way) - at;
    return clamp((max(0.0, 1.0 - off / reach) * 1.1 - rough) / 0.35 + 0.5, 0.0, 1.0) * clamp(off / fwidth(off) + 0.5, 0.0, 1.0) * step(off, reach);
  }
  // A line drawn at every whole number of v. wide: in the same unit
  float ruled(float v, float wide) {
    float w = fwidth(v);
    float d = abs(fract(v - 0.5) - 0.5);
    return smoothstep(wide + w, wide, d) * min(1.0, wide / w * 1.5);
  }
  float toss(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }`;

const MADE_INK = /* glsl */ `
  int what = int(vMade.x + 0.5);
  vec2 m = vMapUv; // metres, on whatever is not drawn
  vec3 ink = diffuseColor.rgb;
  if (what == ${LIME}) {
    ink *= 1.0 - 0.34 * uNight; // white walls would outshine their own windows
    // Old lime: one plane in its own shade, one paler, and the damp that climbs from the grass
    ink *= mix(vec3(1.0), vec3(0.83, 0.85, 0.92), 0.8 * cut(m, vec2(0.9, -0.44), vSeed * 5.0 - 3.6, 3.6, rough));
    ink *= mix(vec3(1.0), vec3(1.13, 1.1, 1.04), 0.8 * cut(m, vec2(-0.82, 0.57), 2.6 - vSeed * 2.0, 2.4, rough));
    float damp = smoothstep(0.55, 0.0, vMade.z + (wash - 0.5) * 1.2 - 0.05 + (rough - 0.5) * 0.5);
    ink = mix(ink, dot(ink, vec3(0.33)) * ${lin('#8d9478')} * 1.5, damp * 0.75);
  } else if (what == ${SLATE}) {
    // One dark plane. A course shows here and there, and a few slates that were changed
    float row = floor(m.y / 0.3);
    vec2 tile = vec2(m.x / 0.34 + toss(vec2(row, vSeed * 90.0)) * 0.6 + mod(row, 2.0) * 0.5, m.y / 0.3);
    float own = toss(floor(tile) + vSeed * 40.0);
    float near = smoothstep(0.35, 0.1, fwidth(tile.x));
    ink *= 1.0 + 0.24 * cut(m, vec2(0.8, -0.6), vSeed * 5.0 - 4.0, 3.2, rough) - 0.2 * cut(m, vec2(-0.7, -0.7), vSeed * 2.0 - 0.4, 3.0, rough);
    ink *= 1.0 + near * (0.34 * step(0.9, own) + 0.16 * step(0.8, own) - 0.24 * step(own, 0.08));
    float shown = smoothstep(0.42, 0.5, toss(vec2(row, floor(m.x * 0.8 + row * 0.37))));
    ink *= 1.0 - 0.42 * near * shown * ruled(tile.y, 0.055);
    ink *= 1.0 - 0.36 * near * step(0.8, own) * ruled(tile.x, 0.04);
    ink = mix(ink, ${lin('#6d7348')}, 0.75 * smoothstep(0.7, 0.78, wash * 0.75 + rough * 0.22 + vMade.w * 0.2) * near);
  } else if (what == ${THATCH}) {
    // One soft cap of straw, held down by ropes
    float bed = texture2D(uStrokes, vec2(m.y * 0.1 + 0.3, m.x * 0.16)).r - 0.5;
    float straw = texture2D(uStrokes, vec2(m.y * 0.22, m.x * 0.5)).g - 0.5;
    ink *= 1.0 + bed * 0.22 + straw * 0.5 * smoothstep(30.0, 8.0, length(vViewPosition)) + (rough - 0.5) * 0.12;
    float rope = max(ruled(m.x / 0.95, 0.032), ruled(m.y / 0.82 + 0.3, 0.032) * step(m.y, 2.6) * step(0.5, m.y));
    float back = max(ruled(m.x / 0.95 + 0.05, 0.02), ruled(m.y / 0.82 + 0.34, 0.02) * step(m.y, 2.6) * step(0.5, m.y));
    ink = mix(ink, ${lin('#4a3b38')}, rope * 0.9);
    ink = mix(ink, ink * 1.5, back * 0.5 * (1.0 - rope));
  } else if (what == ${BOARDS}) {
    float board = m.x / 0.19;
    ink *= 0.9 + 0.24 * toss(vec2(floor(board), 3.0 + vSeed * 9.0)) + 0.14 * cut(m, vec2(0.8, 0.6), 0.4 - vSeed, 1.8, rough);
    ink *= 1.0 - 0.6 * ruled(board, 0.055);
    ink *= 1.0 + 0.35 * ruled(board + 0.1, 0.03);
  } else if (what == ${PLAIN}) {
    ink *= 1.0 + 0.1 * cut(m, vec2(0.7, 0.7), 0.05, 0.6, rough);
  }
  // Shade gathers under the eaves and in every reveal
  ink *= mix(vec3(1.0), vec3(0.5, 0.51, 0.66), clamp((vMade.y * 1.35 - rough) / 0.55 + 0.35, 0.0, 1.0) * min(1.0, vMade.y * 2.0));
  diffuseColor.rgb = ink;`;

// What is lit inside, and what its light falls on, does not care about the sun
const MADE_LIGHT = /* glsl */ `
  float home = what == ${LIT} ? max(smoothstep(0.08, 0.5, drawn.r - drawn.b), smoothstep(0.9, 0.97, drawn.r)) : what == ${GLOW} ? 1.0 : 0.0;
  totalEmissiveRadiance = ink * home * (0.9 + 0.3 * uNight) + vMade.w * step(3.5, vMade.x) * vec3(1.0, 0.47, 0.13) * (0.35 + 0.5 * uNight);
  if (what == ${LIME}) totalEmissiveRadiance = ink * 0.05 + vMade.w * vec3(1.0, 0.47, 0.13) * (0.4 + 0.5 * uNight); // the ground sends some light back up
  diffuseColor.rgb *= 1.0 - home;`;

function builtMat(many = false) {
  if (once[`built${many}`]) return once[`built${many}`];
  const mat = paint({ map: artTexture('maison'), vertexColors: true });
  const brushed = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    brushed(shader);
    shader.uniforms.uNight = night;
    shader.vertexShader = `attribute vec4 made;\nvarying vec4 vMade;\nvarying float vSeed;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = made; vSeed = fract(dot(modelMatrix[3].xz, vec2(0.137, 0.291)));');
    shader.fragmentShader = `varying vec4 vMade;\nvarying float vSeed;\nuniform float uNight;\n${shader.fragmentShader}`
      .replace('void main() {', `${MADE_GLSL}\nvoid main() {`)
      .replace('#include <map_fragment>', `vec4 drawn = texture2D(map, vMapUv);\nif (vMade.x < 0.5 || abs(vMade.x - ${LIT}.0) < 0.5) diffuseColor.rgb *= drawn.rgb;`)
      .replace('#include <alphamap_fragment>', MADE_INK)
      .replace('#include <emissivemap_fragment>', MADE_LIGHT);
  };
  mat.customProgramCacheKey = () => 'made';
  return (once[`built${many}`] = mat);
}

const mix = (hex, to, k) => `#${new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString()}`;
export const paler = (hex, k = 0.3) => mix(hex, '#fffaf0', k);

// Any geometry, cut into flat facets, with its ink and what it is made of. cell: a drawing laid over it, or over each of its sides.
// dark, warm: how much shade or lamplight has gathered there (0 to 1), or a function of x, y and z.
export function piece(geo, what, ink = '#ffffff', { cell, dark = 0, warm = 0, smooth = false, own = false } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!smooth) {
    g.deleteAttribute('normal');
    g.computeVertexNormals();
  }
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
  const [cx, cy, cw, ch] = CELLS[cell] || [];
  const [made, color, c] = [[], [], new THREE.Color(ink)];
  const at = (v, ...q) => (typeof v === 'function' ? v(...q) : v);
  for (let i = 0; i < p.count; i++) {
    const q = [p.getX(i), p.getY(i), p.getZ(i)];
    const [ax, ay, az] = [0, 1, 2].map((k) => Math.abs(n.getComponent(i, k)));
    if (cell) uv.setXY(i, (cx + uv.getX(i) * cw) / SHEET[0], 1 - (cy + (1 - uv.getY(i)) * ch) / SHEET[1]);
    else if (what !== THATCH && !own) uv.setXY(i, ax > Math.max(ay, az) ? q[2] : q[0], ay > Math.max(ax, az) ? q[2] : q[1]);
    made.push(what, at(dark, ...q), 9, at(warm, ...q));
    color.push(c.r, c.g, c.b);
  }
  g.setAttribute('made', new THREE.Float32BufferAttribute(made, 4));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}
export const box = (w, h, d, ...segments) => new THREE.BoxGeometry(w, h, d, ...segments);
const mesh = (parts, mat = builtMat()) => {
  const m = new THREE.Mesh(mergeGeometries(parts), mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};

// Four corners each, turning left seen from outside
export function quads(list) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flat()), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(list.length * 12), 2));
  return g;
}

/* ---------- Houses ---------- */
const FOOT = -2; // walls go on underground, for the slopes
const DEEP = 0.27; // how thick a wall looks in a window
const STONE = '#a9a29b';
const STEP = { high: 0.06, deep: 0.75, out: 0.675 }; // the doorstep: its top, and how far it comes out of the wall

// The marks, and others between them, never more than step apart
const spread = (marks, step) => [...marks].sort((a, b) => a - b).flatMap((v, i, all) => {
  const n = i ? Math.ceil((v - all[i - 1]) / step - 1e-6) : 0;
  return i ? Array.from({ length: n }, (_, k) => all[i - 1] + ((v - all[i - 1]) * (k + 1)) / n) : [v];
});

// A wall facing +z with real holes in it. holes: { x, y (its foot), w, h, cell, ink, lit, open }, x to the right seen from outside
function wall(w, h, holes, { ink, trim, what = LIME }, eaves) {
  const xs = spread([-w / 2, w / 2, ...holes.flatMap((o) => [o.x - o.w / 2, o.x + o.w / 2])], 1.6);
  const ys = spread([FOOT, 0, h - 0.5, h, ...holes.flatMap((o) => [o.y, o.y + o.h])], 1.2);
  const face = [];
  for (let i = 1; i < xs.length; i++) {
    for (let j = 1; j < ys.length; j++) {
      const [x, y] = [(xs[i] + xs[i - 1]) / 2, (ys[j] + ys[j - 1]) / 2];
      if (holes.some((o) => Math.abs(x - o.x) < o.w / 2 && y > o.y && y < o.y + o.h)) continue;
      face.push([[xs[i - 1], ys[j - 1], 0], [xs[i], ys[j - 1], 0], [xs[i], ys[j], 0], [xs[i - 1], ys[j], 0]]);
    }
  }
  const parts = [piece(quads(face), what, ink, { dark: (x, y) => (eaves ? Math.max(0, (y - h + 0.5) / 0.5) * 0.8 : 0) })];
  for (const o of holes) {
    const [l, r, b, t] = [o.x - o.w / 2, o.x + o.w / 2, o.y, o.y + o.h];
    parts.push(piece(quads([
      [[l, b, 0], [l, b, -DEEP], [l, t, -DEEP], [l, t, 0]], [[r, b, -DEEP], [r, b, 0], [r, t, 0], [r, t, -DEEP]],
      [[l, t, 0], [l, t, -DEEP], [r, t, -DEEP], [r, t, 0]], [[l, b, -DEEP], [l, b, 0], [r, b, 0], [r, b, -DEEP]],
    ]), LIME, paler(ink, 0.2), { dark: (x, y, z) => (o.lit ? 0 : 0.2 - (z / DEEP) * 0.7), warm: (x, y, z) => (o.lit ? 0.12 - (z / DEEP) * 0.6 : 0) }));
    if (!o.open) parts.push(piece(new THREE.PlaneGeometry(o.w, o.h).translate(o.x, b + o.h / 2, -DEEP), o.lit ? LIT : DRAWN, o.ink, { cell: o.cell }));
    // A painted band runs round it, and its edge takes the light
    const band = (bw, bh, x, y) => parts.push(piece(box(bw, bh, 0.07).translate(x, y, 0.025), PLAIN, trim));
    band(0.13, t - Math.max(b, FOOT), l - 0.065, (t + b) / 2);
    band(0.13, t - Math.max(b, FOOT), r + 0.065, (t + b) / 2);
    band(o.w + 0.34, 0.16, o.x, t + 0.08);
    if (b > 0.2) parts.push(piece(box(o.w + 0.36, 0.1, DEEP + 0.16).translate(o.x, b - 0.05, 0.08 - DEEP / 2), PLAIN, STONE, { warm: (x, y) => (o.lit && y > b - 0.05 ? 0.9 : 0), dark: (x, y) => (y < b - 0.05 ? 0.5 : 0) }));
    else if (what === LIME) parts.push(piece(box(o.w + 0.5, 0.5, STEP.deep).translate(o.x, b - 0.24, STEP.out - STEP.deep / 2), PLAIN, STONE, { warm: o.open ? 0.4 : 0 }));
  }
  return parts;
}

const SIDES = { front: [Math.PI, 0], back: [0, 0], right: [Math.PI / 2, 1], left: [-Math.PI / 2, 1] };

// Four walls, front on -z, and a chamfer down each corner: a thin pale line, or a worn corner when round is given
function block(w, d, H, look) {
  const C = look.round ?? 0.07;
  const parts = [];
  for (const [side, [turn, end]] of Object.entries(SIDES)) {
    const [long, out] = end ? [d, w / 2] : [w, d / 2];
    parts.push(...wall(long - C * 2, H, look[side] || [], look, !end || look.round).map((g) => g.translate(0, 0, out).rotateY(turn)));
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) parts.push(piece(new THREE.PlaneGeometry(C * 1.42, H - FOOT, 1, 4), look.what ?? LIME, paler(look.ink, look.round ? 0 : 0.3), { dark: (_, y) => (look.round ? Math.max(0, (y - (H - FOOT) / 2 + 0.5) / 0.5) * 0.8 : 0) }).rotateY(Math.atan2(x, z)).translate(x * (w / 2 - C / 2), (H + FOOT) / 2, z * (d / 2 - C / 2)));
  }
  return parts;
}

// The same with a pitched roof, its ridge along x. The gables stand proud of the slates.
function gabled(w, d, H, rise, look) {
  const parts = block(w, d, H, look);
  const over = 0.26;
  const [run, lean] = [Math.hypot(d / 2 + over, rise * (1 + (2 * over) / d)), Math.atan2(rise, d / 2)];
  for (const s of [-1, 1]) {
    const peak = quads([0, 0.33, 0.66].map((k) => {
      const [a, b, ya, yb] = [(d / 2) * (1 - k), k > 0.5 ? 0 : (d / 2) * (0.67 - k), H + rise * k, k > 0.5 ? H + rise : H + rise * (k + 0.33)];
      return [[-a, ya, 0], [a, ya, 0], [b, yb, 0], [-b, yb, 0]];
    }));
    parts.push(piece(peak, look.what ?? LIME, look.ink).translate(0, 0, w / 2 - 0.005).rotateY((s * Math.PI) / 2));
    const lay = (g) => g.translate(0, 0, run / 2).rotateX(lean).rotateY(s < 0 ? Math.PI : 0).translate(0, H + rise, 0);
    parts.push(lay(piece(box(w + (look.skew ? -0.1 : 0.3), 0.16, run, 8, 1, 3).translate(0, 0.07, 0), look.roofing ?? SLATE, look.roof ?? '#6e6b78', { dark: (x, y) => (y < 0 ? 0.95 : 0), warm: (x, y, z) => (look.roofing === BOARDS ? 0 : z / run + 0.5) })));
    if (look.skew) for (const x of [-1, 1]) parts.push(lay(piece(box(0.3, 0.3, run + 0.04).translate(x * (w / 2 - 0.09), 0.08, 0), PLAIN, paler(look.ink, 0.35), { dark: (_, y) => (y < 0 ? 0.6 : 0) })));
  }
  parts.push(piece(box(w + (look.skew ? -0.5 : 0.32), 0.15, 0.32, 8, 1, 1).translate(0, H + rise + 0.13, 0), PLAIN, '#7b7886'));
  return parts;
}

// Straw over everything, rounded like a loaf. It hangs over the walls on all sides, with a stone on the end of each rope.
function thatch(w, d, H, rise) {
  const [W, D, N, half] = [w / 2 + 0.44, d / 2 + 0.48, 56, w / 2 - 1.5];
  // From the ridge down to the eaves, round the lip, and back under it: [how far out, height]
  const rows = [0, 0.12, 0.3, 0.5, 0.7, 0.86, 0.96].map((r) => [r, H + 0.12 + rise * (1 - (Math.hypot(r, 0.24) - 0.24) / 0.79)]).concat([[1, H - 0.02], [1.005, H - 0.16], [0.97, H - 0.28], [0.84, H - 0.24]]);
  const [pos, uv, index, stones] = [[], [], [], []];
  let [round, before] = [0, null];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const bend = (v, size) => Math.sign(v) * Math.abs(v) ** 0.42 * size;
    const [x, z] = [bend(Math.cos(a), W), bend(Math.sin(a), D)];
    const ridge = Math.max(-half, Math.min(half, x));
    if (before) round += Math.hypot(x - before[0], z - before[1]);
    before = [x, z];
    rows.forEach(([r, y], k) => {
      pos.push(ridge + (x - ridge) * r, y, z * r);
      uv.push(round, r * Math.hypot(D, rise));
      if (i && k) {
        const at = i * rows.length + k;
        index.push(at, at - rows.length, at - 1, at - 1, at - rows.length, at - rows.length - 1);
      }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  const straw = piece(g, THATCH, '#a08a62', { smooth: true, dark: (x, y) => Math.max(0, (H + 0.16 - y) * 2.2) });
  // Every other rope ends in a stone, at the exact spot where the shader draws it
  const lip = (i, axis) => pos[(i * rows.length + 8) * 3 + axis];
  for (let u = 0.95, i = 0; u < round - 0.5; u += 1.9) {
    while (uv[(i + 1) * rows.length * 2] < u) i++;
    const f = (u - uv[i * rows.length * 2]) / (uv[(i + 1) * rows.length * 2] - uv[i * rows.length * 2]);
    const at = (axis) => lip(i, axis) + (lip(i + 1, axis) - lip(i, axis)) * f;
    const size = 0.085 + rand() * 0.03;
    stones.push(piece(new THREE.DodecahedronGeometry(size).scale(1, 1.25, 0.9).rotateY(u * 3).translate(at(0) * 1.01, H - 0.26, at(2) * 1.01), PLAIN, ['#8d8a92', '#a39c94', '#74727e'][Math.floor(rand() * 3)]));
  }
  return [straw, ...stones];
}

// Stack, cope, and pots that do not match
function chimney(x, y, ink, tall = 1.5) {
  const lean = (rand() - 0.5) * 0.08;
  const parts = [
    piece(box(0.72, tall, 0.92, 1, 2, 1), LIME, ink, { dark: (_, v) => (v > tall * 0.4 ? 0.8 : 0) }),
    piece(box(0.92, 0.15, 1.12).translate(0, tall / 2 + 0.05, 0), PLAIN, '#8b8790', { dark: (_, v) => (v < tall / 2 ? 0.7 : 0) }),
  ];
  for (const s of [-1, 1]) {
    const high = 0.34 + rand() * 0.24;
    parts.push(piece(new THREE.CylinderGeometry(0.11, 0.15, high, 8).translate(0, tall / 2 + 0.12 + high / 2, s * 0.24), PLAIN, s < 0 ? '#a5634a' : '#b88a68', { dark: (_, v) => (v > tall / 2 + 0.1 + high ? 0.4 : 0) }));
  }
  return parts.map((g) => g.rotateZ(lean).translate(x, y, 0));
}

// front is on -z. ground(x, z): height of the land around it, seen from its own origin.
// lit: somebody is home. open: the door is somebody else's drawing. shop: the bookshop of Kilmoran. work: one of WORK.
export function house(w, d, { ink = '#efe9dc', door = '#5b6f6a', trim = '#c3bcb4', lit = false, thatched = false, porch = false, shed = 0, shop = false, open = false, work, what, roofing, roof, ground = () => 0 } = {}) {
  const H = thatched ? 2.55 : work === 'tissage' ? 2.45 : 2.85;
  const rise = d * (thatched ? 0.36 : work === 'tissage' ? 0.3 : 0.47);
  const dim = () => (rand() < 0.5 ? 'empty' : 'drawn');
  const pane = (x, cell, more) => ({ x, y: 0.95, w: 1.02, h: 1.27, cell, lit: !['empty', 'drawn'].includes(cell), ...more });
  const entry = open ? { x: 0, y: 0.05, w: 1.16, h: 2.2, open, lit } : { x: 0, y: 0.05, w: 1.02, h: 2.08, cell: shop ? 'glazed' : 'door', lit: shop, ink: shop ? '#ffffff' : door };
  const off = w * (porch ? 0.34 : 0.29);
  const look = {
    ink, trim, what, roofing, roof, skew: what !== BOARDS, round: thatched ? 0.4 : undefined,
    front: shop ? [{ x: off + 0.1, y: 0.72, w: 2.3, h: 1.62, cell: 'shop', lit: true }, entry, { x: -off - 0.1, y: 0.72, w: 2.3, h: 1.62, cell: 'shop', lit: true }] : [pane(-off, lit ? 'cat' : dim()), ...(porch ? [] : [entry]), pane(off, lit ? 'shelves' : dim())],
    back: [pane(-off, dim()), pane(off, lit ? 'lamp' : dim())],
    left: [pane(0, lit ? 'lamp' : dim(), { w: 0.86, h: 1.07, y: 1.1 })],
    right: shed ? [] : [pane(0.4, lit ? 'shelves' : dim(), { w: 0.86, h: 1.07, y: 1.1 })],
    ...WORK[work]?.look(w, dim),
  };
  const parts = thatched ? [...block(w, d, H, look), ...thatch(w, d, H, rise)] : gabled(w, d, H, rise, look);
  if (what !== BOARDS) for (const s of [-1, 1]) parts.push(...chimney(s * (thatched ? w / 2 - 1.5 : w / 2 - 0.4), H + rise + (thatched ? 0.25 : 0.42), ink, thatched ? 1.2 : 1.5));
  const spill = Object.entries(SIDES).flatMap(([side, [turn, end]]) => look[side].filter((o) => o.lit).map((o) => ({ x: o.x, out: end ? w / 2 : d / 2, turn, w: o.w, door: o.y < 0.2 })));
  const loose = work ? WORK[work].around(w, d, ground, H, rise) : []; // what leans on the walls, and stops you
  if (porch) {
    // Its ridge runs out from the house, and the door is in its gable
    const nib = gabled(1.5, 1.9, 2.25, 0.8, { ink, trim, right: [entry], left: [], front: [], back: [] });
    parts.push(...nib.map((g) => g.rotateY(Math.PI / 2).translate(0, 0, -d / 2 - 0.7)));
  }
  if (shed) {
    // Boards and rusty iron against the far gable
    const [sw, sd] = [2.3, d * 0.66];
    const lean = block(sw, sd, 1.9, { ink: '#5f6b70', trim: '#4a525a', what: BOARDS, front: [{ x: 0.1, y: 0.05, w: 0.95, h: 1.75, cell: 'door', ink: mix(door, '#55504e', 0.5) }] });
    lean.push(piece(box(2.62, 0.09, sd + 0.4, 1, 1, 1), BOARDS, '#8a5546', { dark: (_, y) => (y < 0 ? 0.9 : 0) }).rotateZ(-0.24).translate(0.04, 2.24, 0));
    parts.push(...lean.map((g) => g.translate(w / 2 + sw / 2 - 0.05, 0, d * 0.08)));
  }
  if (shop) {
    // A board over the road, a lamp to read it by, and two crates of books nobody has taken in
    const [z, x] = [-d / 2, -1.15];
    for (const s of [-1, 1]) parts.push(piece(new THREE.PlaneGeometry(0.8, 0.8).rotateY((s * Math.PI) / 2).translate(x + s * 0.035, 2.42, z - 0.62), DRAWN, '#ffffff', { cell: 'sign' }));
    parts.push(piece(box(0.05, 0.84, 0.84).translate(x, 2.42, z - 0.62), PLAIN, '#24333f'), piece(box(0.05, 0.05, 1.15).translate(x, 2.9, z - 0.55), PLAIN, '#2c2f3c'));
    parts.push(piece(new THREE.CylinderGeometry(0.05, 0.2, 0.2, 8).translate(0, 2.62, z - 0.3), PLAIN, '#2c2f3c'), piece(new THREE.SphereGeometry(0.09, 8, 6).translate(0, 2.52, z - 0.3), GLOW, '#ffd08a'), piece(box(0.04, 0.04, 0.34).translate(0, 2.74, z - 0.16), PLAIN, '#2c2f3c'));
    for (const cx of [1.25, 2.0]) {
      loose.push(piece(box(0.66, 0.34, 0.4).translate(cx, 0.17, z - 0.3), BOARDS, '#a08a6c'));
      for (let k = 0; k < 7; k++) loose.push(piece(box(0.066, 0.2 + rand() * 0.1, 0.24).rotateZ((rand() - 0.5) * 0.16).translate(cx - 0.25 + k * 0.083, 0.4, z - 0.3), PLAIN, ['#2f6f6a', '#cdb98f', '#8d3f35', '#35506e', '#b9a14e', '#5c5d6b'][Math.floor(rand() * 6)]));
    }
    // The foot of the wall in the colour of the door
    for (const s of [-1, 1]) parts.push(piece(box(w / 2 - 0.72, 0.5 - FOOT, 0.06, 4, 1, 1).translate(s * (w / 4 + 0.33), (0.5 + FOOT) / 2, z - 0.02), LIME, '#3b6b6e'), piece(box(0.06, 0.5 - FOOT, d - 0.1).translate(s * (w / 2 + 0.02), (0.5 + FOOT) / 2, 0), LIME, '#3b6b6e'));
  }

  // Doorsteps. Where the ground falls away, more of them go down to the grass. { x, z, w, d, y }, for whoever climbs them.
  const steps = [];
  for (const o of look.what && look.what !== LIME ? [] : porch ? [entry] : look.front.filter((o) => o.y < 0.2)) {
    const wall = -d / 2 - (porch ? 1.45 : 0);
    const add = (out, deep, y, wide) => steps.push({ x: -o.x, z: wall - out + deep / 2, w: wide, d: deep, y });
    add(STEP.out, STEP.deep, STEP.high, o.w + 0.5);
    for (let k = 1; k < 5; k++) {
      const [out, y] = [STEP.out + k * 0.32, STEP.high - k * 0.2];
      if (y < ground(-o.x, wall - out) + 0.06) break;
      add(out, 0.36, y, o.w + 0.5 + k * 0.24);
      parts.push(piece(box(o.w + 0.5 + k * 0.24, 0.7, 0.36).translate(-o.x, y - 0.35, wall - out + 0.18), PLAIN, STONE));
    }
  }
  parts.push(...loose);
  // Nothing in it is quite straight: walls lean in, the ridge sags, corners wander
  const geo = mergeGeometries(parts);
  const [pos, made] = [geo.attributes.position, geo.attributes.made];
  const lopsided = rand() * 6;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const high = Math.max(0, y) / H;
    const sag = Math.min(1, Math.max(0, y - H + 0.4)) * 0.15 * (1 - Math.min(1, Math.abs(x) / (w / 2)) ** 2) * (thatched ? 1.5 : 1);
    pos.setXYZ(i, x * (1 - high * 0.02) + Math.sin(lopsided + z * 0.4) * 0.05 * high, y - sag + Math.sin(x * 0.8 + lopsided) * 0.03 * high, z * (1 - high * 0.025) + Math.sin(lopsided * 2 + x * 0.5) * 0.05 * high);
    made.setZ(i, y - ground(x, z));
  }
  const built = new THREE.Mesh(geo, builtMat());
  built.castShadow = built.receiveShadow = true;
  Object.assign(built.userData, { spill, steps, loose });
  return built;
}

const LAP = 4.4; // metres of wall in one drawing, which holds both sides and the top (2.6 m)

// Dry stone, built from the drawing: every painted stone is pushed out by its own amount.
// The middle row of the drawing is the top of the wall. height is a number, or a function of x for a wall that has fallen.
export function stoneSkin(length, height = 1.05, start = 0) {
  const relief = artTexture('mur-relief').image;
  const out = (u, v) => relief.data[(Math.floor((v - Math.floor(v)) * relief.height) * relief.width + Math.floor((u - Math.floor(u)) * relief.width)) * 4] / 255 - 0.5;
  const fallen = typeof height !== 'number';
  const tall = (x) => (fallen ? height(Math.round(x / 0.46) * 0.46) + Math.sin(Math.round(x / 0.46) * 12.9) * 0.05 : height); // what is left ends in whole stones
  const TOP = 0.25; // half the width of the top
  const coarse = PHONE ? 1.7 : 1; // the drawing keeps its joints, only the bumps are fewer
  const cols = Math.round(length / (0.14 * coarse));
  const highest = Math.max(...Array.from({ length: cols + 1 }, (_, c) => tall(-length / 2 + (c / cols) * length)));
  const down = Math.round(highest / (0.13 * coarse));
  // One side, the top, the other side: [side, how far down it from 0 to 1] or [0, how far across it from -1 to 1]
  const rows = [
    ...Array.from({ length: down + 1 }, (_, k) => [-1, 1 - k / down]),
    ...[-1, -0.5, 0, 0.5, 1].map((t) => [0, t]),
    ...Array.from({ length: down + 1 }, (_, k) => [1, k / down]),
  ];
  const R = rows.length;
  const [pos, uv, crest, index] = [[], [], [], []];
  for (let c = 0; c <= cols; c++) {
    const x = -length / 2 + (c / cols) * length;
    const h = tall(x);
    const u = (x + length / 2 + start) / LAP;
    rows.forEach(([side, t], r) => {
      // Courses stay level however low the wall is
      const v = 0.5 + (side ? side * (TOP + highest - h * (1 - t)) : t * TOP) / 2.6;
      const bump = out(u, v) * 0.15;
      if (side) pos.push(x, h * (1 - t), side * (TOP + h * t * 0.12 + bump));
      else pos.push(x, h + bump * 1.2 - t * t * 0.03, t * (TOP + out(u, 0.5 + (t * (TOP + highest - h)) / 2.6) * 0.15));
      uv.push(u, v);
      crest.push(side ? 0 : fallen ? 0.6 : 1);
      if (c < cols && r < R - 1) {
        const a = c * R + r;
        index.push(a, a + 1, a + R + 1, a, a + R + 1, a + R);
      }
    });
  }
  // Both ends are closed, front to back
  for (const c of [0, cols]) {
    for (let r = 0; r < R / 2 - 1; r++) {
      const at = (k) => c * R + k;
      const base = pos.length / 3;
      for (const k of [r, r + 1, R - r - 2, R - r - 1]) {
        pos.push(...pos.slice(at(k) * 3, at(k) * 3 + 3));
        uv.push(0.3 + pos.at(-1) / LAP, pos.at(-2) / 2.6);
        crest.push(0);
      }
      index.push(...(c ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((k) => base + k));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // The next length of wall carries on where this one ends
  const n = g.attributes.normal;
  for (let r = 0; r < R; r++) {
    const [a, b] = [r, cols * R + r];
    const sum = [0, 1, 2].map((k) => n.getComponent(a, k) + n.getComponent(b, k));
    n.setXYZ(a, ...sum);
    n.setXYZ(b, ...sum);
  }
  g.normalizeNormals();
  // Only the top breaks up against the sky, and moss grows there. What has fallen is ragged enough and gets the moss alone.
  g.setAttribute('ball', new THREE.Float32BufferAttribute(Array.from(n.array, (v, i) => v * crest[Math.floor(i / 3)]), 3));
  return g;
}

// Gives any shape the same painted stones, measured in metres on its own sides. round: how many drawings go round a tower
function clad(geo, round = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
  for (let i = 0; i < p.count; i++) {
    const [ax, ay, az] = [0, 1, 2].map((k) => Math.abs(n.getComponent(i, k)));
    const up = ay > Math.max(ax, az);
    uv.setXY(i, round && !up ? uv.getX(i) * round : (ax > az ? p.getZ(i) : p.getX(i)) / LAP, 0.05 + (up ? p.getZ(i) : p.getY(i)) / 2.6);
  }
  g.setAttribute('ball', new THREE.BufferAttribute(new Float32Array(p.count * 3), 3));
  return g;
}

// Stone walls without a roof, broken down unevenly
export function ruin(w, d, height, gables = true) {
  const parts = [];
  const crumble = (v) => 0.6 + Math.sin(v * 0.62 + w) * 0.24 + Math.sin(v * 1.9 + d) * 0.09 + Math.sin(v * 4.7) * 0.05;
  const UNDER = 1.3; // it goes on underground, for the slopes
  const run = (length, tall, x, z, turn, start) => parts.push(stoneSkin(length, (v) => tall(v) + UNDER, start).rotateY(turn).translate(x, -UNDER, z));
  run(w, (x) => height * crumble(x), 0, d / 2, 0, 0);
  const half = w / 2 - 0.7;
  run(half, (x) => height * crumble(x + 4) * 0.92, -w / 2 + half / 2, -d / 2, 0, 1.3);
  run(half, (x) => height * crumble(x + 9) * 0.92, w / 2 - half / 2, -d / 2, 0, 2.9);
  const peak = (z) => (gables ? Math.max(0, 1 - Math.abs(z) / (d / 2)) * d * 0.4 : 0);
  run(d, (z) => height * 0.88 + peak(z) + Math.sin(z * 5) * 0.06, -w / 2, 0, Math.PI / 2, 0.6);
  run(d, (z) => height * crumble(z + 9) + peak(z) * 0.3, w / 2, 0, Math.PI / 2, 3.3);
  const mesh = new THREE.Mesh(mergeGeometries(parts), wallMat());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// A drawing standing in the field, seen from both sides
export function painted(name, w, h, count) {
  const map = artTexture(name);
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), paint({ map, side: THREE.DoubleSide, ...SOFT }), count);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  mesh.name = name;
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- Four houses where somebody works, or used to ---------- */
// x to the right seen from the road, as in wall(). Whatever leans on them is in the same mesh: ground() gives it its feet.
const facing = (g, x, y, z) => g.rotateY(Math.PI).translate(-x, y, z);
const plate = (cell, w, h, x, y, z) => [piece(facing(new THREE.PlaneGeometry(w, h), x, y, z - 0.045), DRAWN, '#ffffff', { cell }), piece(box(w, h, 0.07).translate(-x, y, z), PLAIN, '#5a4a44')];
const slab = (w, h, d, x, y, z, ink, what = PLAIN, more) => piece(box(w, h, d).translate(-x, y + h / 2, z), what, ink, { dark: (_, v) => (v < y + 0.04 ? 0.6 : 0), ...more });
const pole = (r, h, x, y, z, ink, n = 8) => piece(new THREE.CylinderGeometry(r, r, h, n).translate(-x, y + h / 2, z), PLAIN, ink);
const seat = (w, x, y, z, ink) => [slab(w, 0.06, 0.38, x, y + 0.42, z, ink), slab(w, 0.13, 0.04, x, y + 0.66, z + 0.18, ink), ...[-1, 1].flatMap((s) => [slab(0.07, 0.42, 0.34, x + s * (w / 2 - 0.15), y, z, ink), slab(0.05, 0.8, 0.05, x + s * (w / 2 - 0.15), y, z + 0.19, ink)])];
const wheel = (r, x, y, z) => [
  piece(new THREE.TorusGeometry(r, 0.024, 6, 26).translate(-x, y, z), PLAIN, '#26262f'), piece(new THREE.TorusGeometry(r - 0.035, 0.012, 5, 26).translate(-x, y, z), PLAIN, '#a9a6ac'),
  ...Array.from({ length: 7 }, (_, k) => piece(box(r * 1.92, 0.008, 0.008).rotateZ((k * Math.PI) / 7).translate(-x, y, z), PLAIN, '#c9c5c5')),
];
// Half a barrel, and what the wind has left in it
function barrel(x, y, z) {
  const parts = [piece(new THREE.CylinderGeometry(0.34, 0.27, 0.42, 12).translate(-x, y + 0.2, z), BOARDS, '#7a5f4a'), ...[0.1, 0.32].map((v) => piece(new THREE.CylinderGeometry(0.335, 0.325, 0.045, 12).translate(-x, y + v, z), PLAIN, '#3c3a45')), pole(0.31, 0.02, x, y + 0.4, z, '#4a3a36', 12)];
  for (let k = 0; k < 11; k++) parts.push(piece(new THREE.ConeGeometry(0.05, 0.28 + rand() * 0.2, 4).rotateZ((rand() - 0.5) * 0.9).translate(-x + (rand() - 0.5) * 0.42, y + 0.54, z + (rand() - 0.5) * 0.42), PLAIN, k % 4 ? '#6d7348' : '#8a5a78'));
  return parts;
}

const WORK = {
  // Post, parcels, paraffin. The name on the board is the one every island gives to the only shop it has.
  epicerie: {
    look: (w, dim) => ({
      front: [{ x: -w * 0.35, y: 0.95, w: 1.0, h: 1.25, cell: dim() }, { x: -w * 0.13, y: 0.05, w: 1.06, h: 2.12, cell: 'shopdoor', lit: true }, { x: w * 0.12, y: 0.78, w: 1.24, h: 1.5, cell: 'notices', lit: true }, { x: w * 0.31, y: 0.78, w: 1.24, h: 1.5, cell: 'notices', lit: true }],
      back: [{ x: -w * 0.3, y: 0.95, w: 1.0, h: 1.25, cell: dim() }, { x: w * 0.3, y: 0.95, w: 1.0, h: 1.25, cell: 'lamp', lit: true }],
      left: [], right: [{ x: 0, y: 1.1, w: 0.86, h: 1.07, cell: 'shelves', lit: true }],
    }),
    around(w, d, ground) {
      const z = -d / 2;
      const at = (x, out) => ground(-x, z - out);
      const parts = [...plate('stores', 3.9, 0.48, w * 0.215, 2.56, z - 0.36), ...[-1, 1].map((s) => piece(box(0.05, 0.05, 0.36).translate(-w * 0.215 + s * 1.7, 2.45, z - 0.17), PLAIN, '#26262f'))];
      // The post hangs over the door, red on its iron
      const [px, py] = [-w * 0.23, 2.35];
      for (const s of [-1, 1]) parts.push(piece(new THREE.PlaneGeometry(0.66, 0.66).rotateY((s * Math.PI) / 2).translate(-px + s * 0.035, py, z - 0.55), DRAWN, '#ffffff', { cell: 'post' }));
      parts.push(piece(box(0.05, 0.7, 0.7).translate(-px, py, z - 0.55), PLAIN, '#7f2b32'), piece(box(0.05, 0.05, 1.05).translate(-px, py + 0.42, z - 0.5), PLAIN, '#26262f'));
      // A box for the letters, on a post, with the plate that says when. Nobody has changed it since the summer.
      const lx = -w * 0.35;
      const ly = at(lx, 0.9);
      parts.push(slab(0.12, 1.0, 0.12, lx, ly - 0.2, z - 0.9, '#3c3a45'), slab(0.36, 0.56, 0.3, lx, ly + 0.8, z - 0.9, '#b23a33'), slab(0.4, 0.06, 0.34, lx, ly + 1.36, z - 0.9, '#8f2f2f'), slab(0.24, 0.035, 0.02, lx, ly + 1.2, z - 1.06, '#26262f'), slab(0.16, 0.16, 0.02, lx, ly + 0.92, z - 1.06, '#f0e6d0'));
      parts.push(...seat(1.7, w * 0.3, at(w * 0.3, 0.55), z - 0.55, '#6d5a4c'), ...barrel(w * 0.09, at(w * 0.09, 0.6), z - 0.6), ...barrel(-w * 0.045, at(-w * 0.045, 0.6), z - 0.6));
      // Gas bottles, a crate of empties
      for (const k of [0, 1]) parts.push(pole(0.16, 0.6, w * 0.45 - k * 0.38, at(w * 0.45, 0.35), z - 0.35, k ? '#b23a33' : '#c9762f', 12), pole(0.09, 0.12, w * 0.45 - k * 0.38, at(w * 0.45, 0.35) + 0.6, z - 0.35, '#55535f'));
      // A fence down one side
      for (let k = 0; k < 9; k++) {
        const fz = z + 0.4 - k * 0.42;
        const fy = ground(-(w / 2 + 0.7), fz);
        parts.push(slab(0.045, 0.95, 0.1, w / 2 + 0.7, fy - 0.1, fz, '#d9d2c3', PLAIN, { dark: 0 }));
        if (k < 8) for (const r of [0.25, 0.65]) parts.push(slab(0.04, 0.07, 0.46, w / 2 + 0.74, (fy + ground(-(w / 2 + 0.7), fz - 0.42)) / 2 + r, fz - 0.21, '#bdb5a8'));
      }
      return parts;
    },
  },
  // Donnie's café. What changes with the season is in cafeFront.
  cafe: {
    look: (w, dim) => ({
      front: [{ x: -w * 0.3, y: 0.85, w: 1.7, h: 1.36, cell: 'lamp', lit: true }, { x: 0, y: 0.05, w: 1.06, h: 2.08, cell: 'door', ink: '#c4513f' }, { x: w * 0.3, y: 0.85, w: 1.7, h: 1.36, cell: 'shelves', lit: true }],
      back: [{ x: -w * 0.28, y: 0.95, w: 1.0, h: 1.25, cell: dim() }, { x: w * 0.28, y: 0.95, w: 1.0, h: 1.25, cell: dim() }],
      left: [], right: [{ x: 0.3, y: 1.1, w: 0.86, h: 1.07, cell: dim() }],
    }),
    around(w, d, ground, H, rise) {
      const z = -d / 2;
      const at = (x, out) => ground(-x, z - out);
      const parts = [-1, 1].map((s) => piece(box(0.05, 0.05, 0.36).translate(s * 1.6, 2.72, z - 0.19), PLAIN, '#26262f'));
      // The foot of the wall, in the blue he had left
      for (const s of [-1, 1]) parts.push(piece(box(w / 2 - 0.75, 0.45 - FOOT, 0.05, 4, 1, 1).translate(s * (w / 4 + 0.35), (0.45 + FOOT) / 2, z - 0.02), LIME, '#2f6a70'));
      // Where the smell of chips comes out
      parts.push(pole(0.11, H + 1.9, w / 2 + 0.2, 0, 0.9, '#8d8a92', 10), pole(0.17, 0.07, w / 2 + 0.2, H + 2.0, 0.9, '#55535f', 10), pole(0.13, 0.05, w / 2 + 0.2, 1.4, 0.9, '#55535f', 10));
      // A table for two, for the three days when one can sit outside
      const [tx, tz] = [w * 0.3, z - 1.35];
      const ty = at(tx, 1.35);
      parts.push(slab(1.5, 0.06, 0.62, tx, ty + 0.72, tz, '#8a7a66'), ...[-0.6, 0.6].flatMap((s) => [slab(0.08, 0.74, 0.5, tx + s, ty - 0.05, tz, '#6d5a4c')]), ...[-0.62, 0.62].map((s) => slab(1.5, 0.05, 0.24, tx, ty + 0.42, tz + s, '#8a7a66')), slab(0.07, 0.05, 1.4, tx - 0.6, ty + 0.36, tz, '#6d5a4c'), slab(0.07, 0.05, 1.4, tx + 0.6, ty + 0.36, tz, '#6d5a4c'));
      parts.push(...barrel(-w * 0.45, at(-w * 0.45, 0.55), z - 0.55));
      for (const k of [0, 1]) parts.push(pole(0.16, 0.6, w / 2 + 0.4, at(w * 0.5, 0) - 0.02, -0.5 - k * 0.4, k ? '#b23a33' : '#c9762f', 12), pole(0.09, 0.12, w / 2 + 0.4, at(w * 0.5, 0) + 0.58, -0.5 - k * 0.4, '#55535f'));
      return parts;
    },
  },
  // White, low, with two eyes in the roof
  gravure: {
    look: (w, dim) => ({
      front: [{ x: -w * 0.3, y: 0.95, w: 1.02, h: 1.27, cell: 'lamp', lit: true }, { x: 0, y: 0.05, w: 1.02, h: 2.08, cell: 'glazed', lit: true, ink: '#c9a184' }, { x: w * 0.3, y: 0.95, w: 1.02, h: 1.27, cell: 'shelves', lit: true }],
      back: [{ x: 0.6, y: 0.95, w: 1.02, h: 1.27, cell: dim() }], left: [{ x: 0, y: 1.1, w: 0.86, h: 1.07, cell: 'lamp', lit: true }], right: [],
    }),
    around(w, d, ground, H, rise) {
      const z = -d / 2;
      const at = (x, out) => ground(-x, z - out);
      const parts = [...plate('engraver', 1.2, 0.356, w * 0.15, 1.78, z - 0.06)];
      for (const s of [-1, 1]) { // the dormers
        const [x, fz, y] = [s * w * 0.27, z + 0.55, H + 0.1];
        parts.push(piece(box(1.24, 1.12, 1.7).translate(-x, y + 0.56, fz + 0.85), LIME, '#efece4'), piece(facing(new THREE.PlaneGeometry(0.78, 0.86), x, y + 0.62, fz - 0.02), s < 0 ? LIT : DRAWN, '#ffffff', { cell: s < 0 ? 'lamp' : 'drawn' }));
        for (const [bw, bh, bx, by] of [[0.94, 0.09, 0, 1.08], [0.98, 0.1, 0, 0.16], [0.09, 0.9, -0.43, 0.62], [0.09, 0.9, 0.43, 0.62]]) parts.push(piece(box(bw, bh, 0.09).translate(-x + bx, y + by, fz - 0.03), PLAIN, '#c3bcb4'));
        const front = quads([[[-0.62, 0, 0], [0.62, 0, 0], [0, 0.52, 0], [0, 0.52, 0]]]);
        parts.push(piece(facing(front, x, y + 1.1, fz), LIME, '#efece4'));
        for (const t of [-1, 1]) parts.push(piece(box(0.92, 0.09, 2.1).rotateZ(t * -0.7).translate(-x + t * 0.35, y + 1.37, fz + 0.87), SLATE, '#6e6b78', { dark: (_, v) => (v < y + 1.12 ? 0.4 : 0) }));
      }
      // A fish box from the harbour. It holds firewood, and says PETERHEAD like the others.
      const fx = -w * 0.14;
      const fy = at(fx, 0.45);
      parts.push(slab(0.86, 0.3, 0.5, fx, fy, z - 0.45, '#3f77a3'), slab(0.78, 0.04, 0.42, fx, fy + 0.27, z - 0.45, '#26384a'));
      for (let k = 0; k < 6; k++) parts.push(piece(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 6).rotateZ(Math.PI / 2 + (rand() - 0.5) * 0.3).translate(-fx + (rand() - 0.5) * 0.1, fy + 0.34 + Math.floor(k / 3) * 0.09, z - 0.6 + (k % 3) * 0.14), PLAIN, ['#8a6545', '#a5845e', '#6f5140'][k % 3]));
      parts.push(...seat(1.3, w * 0.3, at(w * 0.3, 0.5), z - 0.5, '#5a6b66'), ...barrel(w * 0.44, at(w * 0.44, 0.55), z - 0.55));
      return parts;
    },
  },
  // Rhona's: the last house before the grass. Whoever drove past used to stop here, bleeding.
  rhona: {
    look: (w, dim) => ({
      front: [{ x: -w * 0.33, y: 0.95, w: 1.02, h: 1.27, cell: 'lamp', lit: true }, { x: -w * 0.06, y: 0.05, w: 1.02, h: 2.08, cell: 'door', ink: '#d0a045' }, { x: w * 0.2, y: 0.95, w: 1.02, h: 1.27, cell: 'cat', lit: true }, { x: w * 0.37, y: 0.95, w: 1.02, h: 1.27, cell: dim() }],
      back: [{ x: -w * 0.18, y: 0.7, w: 2.5, h: 1.5, cell: 'lamp', lit: true }, { x: w * 0.28, y: 0.95, w: 1.02, h: 1.27, cell: dim() }],
      left: [{ x: 0.3, y: 1.1, w: 0.86, h: 1.07, cell: dim() }], right: [],
    }),
    around(w, d, ground) {
      const z = -d / 2;
      const at = (x, out) => ground(-x, z - out);
      const parts = [...plate('nurse', 0.62, 0.252, w * 0.055, 1.72, z - 0.03)];
      // Boots in a row, for all the feet that have been through here
      [['#7f3d43', 0], ['#59684f', 0.2], ['#35506e', 0.42], ['#d9ab3f', 0.6]].forEach(([ink, x], k) => {
        const [bx, tall] = [w * 0.055 + x, k === 3 ? 0.2 : 0.32];
        const y = at(bx, 0.3);
        for (const s of [-0.045, 0.045]) parts.push(slab(0.075, tall, 0.11, bx + s, y, z - 0.24, ink), slab(0.075, 0.08, 0.2, bx + s, y, z - 0.29, ink));
      });
      parts.push(...seat(1.6, w * 0.285, at(w * 0.285, 0.55), z - 0.55, '#7d8f8a'), ...barrel(-w * 0.19, at(-w * 0.19, 0.6), z - 0.55));
      // A henhouse with a ramp. It has been empty since the Hillman.
      const [hx, hz] = [-(w / 2 + 1.7), z + 0.4];
      const hy = ground(-hx, hz) + 0.45;
      parts.push(slab(1.3, 0.8, 0.95, hx, hy, hz, '#8f9a78', BOARDS), slab(0.34, 0.46, 0.02, hx + 0.2, hy + 0.05, hz - 0.485, '#26262f'));
      for (const s of [-1, 1]) {
        parts.push(piece(box(0.82, 0.05, 1.16).rotateZ(s * -0.5).translate(-hx + s * 0.35, hy + 0.98, hz), BOARDS, '#8a5546'));
        for (const t of [-1, 1]) parts.push(slab(0.07, 0.75, 0.07, hx + s * 0.55, hy - 0.7, hz + t * 0.38, '#6d5a4c'));
      }
      parts.push(piece(box(0.28, 0.03, 1.0).rotateX(-0.5).translate(-hx - 0.2, hy - 0.2, hz - 0.92), PLAIN, '#a08357'));
      return parts;
    },
  },
  // Two sheds put end to end, of boards that have turned grey on the side of the rain
  tissage: {
    look: (w, dim) => ({
      front: [{ x: -w * 0.33, y: 0.85, w: 1.5, h: 1.2, cell: 'shelves', lit: true }, { x: 0, y: 0.05, w: 1.02, h: 2.08, cell: 'door', ink: '#3f6a55' }, { x: w * 0.3, y: 0.85, w: 1.5, h: 1.2, cell: 'lamp', lit: true }],
      back: [{ x: 0, y: 0.95, w: 1.3, h: 1.1, cell: 'lamp', lit: true }], left: [{ x: 0, y: 1.0, w: 0.9, h: 1.0, cell: dim() }], right: [{ x: 0, y: 1.0, w: 0.9, h: 1.0, cell: 'lamp', lit: true }],
    }),
    around(w, d, ground, H, rise) {
      const z = -d / 2;
      const at = (x, out) => ground(-x, z - out);
      const parts = [...wheel(0.34, w * 0.13, 1.72, z - 0.1), ...seat(1.5, w * 0.31, at(w * 0.31, 0.5), z - 0.5, '#6d5a4c')];
      // The end of a piece, out to air on the bench
      ['#a8483c', '#4a4652', '#a8483c', '#c98f4a', '#4a4652', '#a8483c'].forEach((ink, k) => parts.push(slab(0.12, 0.025, 0.4, w * 0.31 - 0.32 + k * 0.121, at(w * 0.31, 0.5) + 0.48, z - 0.5, ink, PLAIN, { dark: 0 }), slab(0.12, 0.3, 0.02, w * 0.31 - 0.32 + k * 0.121, at(w * 0.31, 0.5) + 0.19, z - 0.7, ink, PLAIN, { dark: 0.15 })));
      // Bobbins as tall as a child, empty since the mill on the mainland shut
      for (const [x, h, ink] of [[-w * 0.17, 0.62, '#b08a5e'], [-w * 0.1, 0.5, '#9a7550']]) {
        const y = at(x, 0.42);
        parts.push(pole(0.21, 0.06, x, y, z - 0.42, ink, 12), pole(0.1, h, x, y + 0.05, z - 0.42, paler(ink, 0.15), 10), pole(0.21, 0.06, x, y + h, z - 0.42, ink, 12));
      }
      parts.push(piece(new THREE.CylinderGeometry(0.1, 0.1, 1.5, 9).translate(w * 0.3, H + rise * 0.75, 0.9), PLAIN, '#55535f'), piece(new THREE.ConeGeometry(0.2, 0.18, 9).translate(w * 0.3, H + rise * 0.75 + 0.86, 0.9), PLAIN, '#3c3a45'));
      return parts;
    },
  },
};

// A cupboard by the road, red, with a gable of shingles: cakes, a box for the money, and nobody. The door is apart, and swings (userData.door).
export function cakeHut(ground = () => 0) {
  const red = '#b8322f';
  const g = new THREE.Group();
  const parts = [];
  const low = Math.min(...[-0.6, 0.6].flatMap((x) => [-0.35, 0.35].map((z) => ground(x, z)))) - 0.15;
  const board = (w, h, d, x, y, z, ink = red, what = PLAIN, more) => parts.push(slab(w, h, d, x, y, z, ink, what, more));
  for (const s of [-1, 1]) board(0.07, 1.5 - low, 0.62, s * 0.58, low, 0);
  board(1.2, 1.4, 0.04, 0, 0.1, 0.3, '#8f2626', PLAIN, { dark: 0.35 });
  for (const y of [0.1, 0.62, 1.44]) board(1.2, 0.06, 0.62, 0, y, 0, y > 1 ? red : '#a32c2a', PLAIN, { dark: (_, v) => (v < y + 0.03 ? 0.7 : 0.1) });
  // Below: what somebody is giving away
  board(0.42, 0.26, 0.36, 0.3, 0.16, -0.03, '#8d8a92');
  board(0.42, 0.24, 0.36, -0.26, 0.16, -0.03, '#9c2f34');
  board(0.26, 0.13, 0.01, -0.26, 0.2, -0.22, '#f3ead9');
  parts.push(piece(new THREE.CylinderGeometry(0.14, 0.09, 0.025, 14).rotateX(1.2).translate(-0.3, 0.42, -0.08), PLAIN, '#e6ebe6'), piece(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10).translate(0.18, 0.46, 0), PLAIN, '#6d6b76'));
  // Above: the boxes, and the chest
  for (const [x, z, h, ink] of [[0.32, 0.1, 0.15, '#74412f'], [0.0, 0.12, 0.15, '#d9a761'], [-0.34, 0.1, 0.17, '#e3b877'], [0.13, -0.13, 0.13, '#d9a03f']]) {
    board(0.26, h, 0.2, x, 0.68, z, '#cfd6d4');
    board(0.22, h * 0.6, 0.206, x, 0.69, z, ink);
    board(0.28, 0.025, 0.22, x, 0.68 + h, z, '#3f6fae');
  }
  board(0.2, 0.09, 0.13, -0.24, 0.68, -0.14, '#5b3a30');
  parts.push(piece(new THREE.CylinderGeometry(0.065, 0.065, 0.2, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(0.24, 0.77, -0.14), PLAIN, '#7a4d3a'));
  for (const x of [-0.32, -0.16]) board(0.018, 0.16, 0.136, x, 0.68, -0.14, '#d9ab3f');
  // Gable and roof
  const [top, peak, out] = [1.5, 2.12, 0.78];
  for (const s of [-1, 1]) parts.push(piece(quads([[[-0.72, 0, 0], [0.72, 0, 0], [0, peak - top, 0], [0, peak - top, 0]]]).rotateY(s > 0 ? Math.PI : 0).translate(0, top, s > 0 ? -0.36 : 0.36), BOARDS, '#c08a42'));
  for (const s of [-1, 1]) {
    const lean = Math.atan2(peak - top, 0.72);
    for (let k = 0; k < 4; k++) parts.push(piece(box(0.27, 0.035, out + 0.14).rotateZ(-s * lean).translate(s * (0.1 + k * 0.215), peak - 0.035 - k * 0.215 * Math.tan(lean) + 0.02, 0), PLAIN, ['#b07a3a', '#a06c34', '#bd8747', '#96622f'][k], { dark: (_, v) => (v < top ? 0.3 : 0) }));
  }
  for (let k = 0; k < 7; k++) parts.push(piece(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 10).rotateX(Math.PI / 2).translate(-0.6 + k * 0.2, top + 0.02, -0.375), PLAIN, k % 2 ? '#b57f3c' : '#a87436'));
  const sign = new THREE.CircleGeometry(0.22, 26).scale(1.25, 0.82, 1);
  parts.push(piece(facing(sign.clone(), 0, 1.72, -0.405), DRAWN, '#ffffff', { cell: 'cakes' }), piece(new THREE.CylinderGeometry(0.235, 0.235, 0.03, 26).rotateX(Math.PI / 2).scale(1.25, 0.82, 1).translate(0, 1.72, -0.385), PLAIN, '#2c2d38'));
  // The door, hinged on the left. The card inside it says what everything costs.
  const leaf = [slab(1.1, 1.34, 0.05, 0.55, 0.12, 0, red), slab(0.9, 0.5, 0.012, 0.55, 0.78, -0.03, '#a32c2a'), slab(0.9, 0.42, 0.012, 0.55, 0.22, -0.03, '#a32c2a'), slab(0.05, 0.2, 0.02, 1.0, 0.72, -0.04, '#a9a6ac'), slab(0.13, 0.022, 0.03, 0.94, 0.84, -0.07, '#c9c5c5'), slab(0.24, 0.34, 0.008, 0.3, 0.86, 0.03, '#f3ead9'), ...[0, 1, 2, 3].map((k) => slab(0.16 - (k % 2) * 0.04, 0.012, 0.004, 0.3, 1.12 - k * 0.06, 0.037, '#6f6268'))];
  const door = mesh(leaf);
  door.position.set(0.56, 0, -0.33);
  g.add(mesh(parts), door);
  g.userData.door = door;
  return g;
}

// Seven metres of white wall and a lamp nobody has to light. It is a machine, and it keeps better time than the ferry.
export function beacon() {
  const g = new THREE.Group();
  const white = '#ece6d9';
  const tower = piece(new THREE.CylinderGeometry(0.78, 1.12, 5.2, 4, 4).rotateY(Math.PI / 4).translate(0, 2.2, 0), LIME, white, { warm: 0 });
  const parts = [tower, slab(2.3, 0.7, 2.3, 0, -0.6, 0, '#a9a29b'), slab(1.5, 0.14, 1.5, 0, 4.78, 0, '#c9c1b6', PLAIN, { dark: (_, v) => (v < 4.85 ? 0.8 : 0) }), slab(0.62, 1.5, 0.06, 0, 0.1, -1.03, '#3f7f7a'), slab(0.78, 0.1, 0.1, 0, 1.6, -1.0, white), slab(0.22, 0.12, 0.02, 0, 1.22, -1.07, '#f0c860')];
  for (const x of [-0.68, 0.68]) for (const z of [-0.68, 0.68]) parts.push(slab(0.045, 0.62, 0.045, x, 4.92, z, white));
  for (const y of [5.2, 5.5]) for (const s of [-1, 1]) parts.push(slab(1.4, 0.04, 0.04, 0, y, s * 0.68, white), slab(0.04, 0.04, 1.4, s * 0.68, y, 0, white));
  parts.push(pole(0.34, 0.12, 0, 4.92, 0, '#343a4e', 12), pole(0.4, 0.07, 0, 5.84, 0, '#343a4e', 12), piece(new THREE.ConeGeometry(0.42, 0.26, 12).translate(0, 6.02, 0), PLAIN, '#3f6a68'), pole(0.02, 0.5, 0, 6.1, 0, '#343a4e', 6));
  for (let k = 0; k < 6; k++) parts.push(piece(box(0.03, 0.82, 0.03).translate(Math.cos(k * 1.047) * 0.32, 5.44, Math.sin(k * 1.047) * 0.32), PLAIN, '#343a4e'));
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 12).translate(0, 5.44, 0), new THREE.MeshBasicMaterial({ color: '#ffe9b0', fog: false }));
  g.add(mesh(parts), lamp);
  g.userData.lamp = lamp;
  return g;
}
// The front of the café, by season: its board before and after Gordon sat on it, the slate on the road, and the shutters
export function cafeFront(w, d, ground = () => 0) {
  const z = -d / 2;
  const group = new THREE.Group();
  const add = (name, parts) => { const o = mesh(parts); o.name = name; group.add(o); };
  add('before', plate('chip', 3.7, 0.74, 0, 2.6, z - 0.38));
  add('after', plate('chips', 3.7, 0.74, 0, 2.6, z - 0.38));
  const [ax, az] = [-1.75, z - 1.7];
  const lean = (g, s) => g.translate(0, 0.42, 0).rotateX(s * 0.2).translate(-ax, ground(-ax, az), az + s * -0.19);
  add('open', [lean(piece(box(0.72, 0.8, 0.04), PLAIN, '#8a6545'), 1), lean(piece(box(0.72, 0.8, 0.04), PLAIN, '#6b4b36'), -1), lean(piece(new THREE.PlaneGeometry(0.66, 0.74).rotateY(Math.PI).translate(0, 0, -0.024), DRAWN, '#ffffff', { cell: 'aboard' }), 1)]);
  const shutters = [...plate('easter', 0.66, 0.126, 0, 1.52, z - 0.1)];
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const x = s * w * 0.3 + t * 0.455;
    shutters.push(piece(box(0.89, 1.52, 0.05).translate(-x, 1.53, z - 0.13), BOARDS, '#2f6a70'), ...[-0.48, 0.48].map((v) => slab(0.8, 0.09, 0.03, x, 1.5 + v, z - 0.165, '#24525a')));
  }
  add('shut', shutters);
  return group;
}
export function footSign() {
  return mesh([slab(0.1, 1.5, 0.1, -0.42, -0.3, 0.05, '#7d7069'), slab(0.1, 1.5, 0.1, 0.42, -0.3, 0.05, '#7d7069'), ...plate('onfoot', 1.12, 0.6, 0, 1.12, -0.02)]);
}

// What the hens of the Hillman have done today, in boxes, and a post that says there is a room
export function eggStand(ground = () => 0) {
  const y = Math.min(ground(-0.45, 0), ground(0.45, 0), ground(0, 0));
  const parts = [slab(0.1, 2.15, 0.1, 0.62, y - 0.2, 0.05, '#7d7069'), ...plate('bandb', 0.42, 0.42, 0.62, 1.72, -0.03)];
  for (const s of [-0.4, 0.4]) for (const t of [-0.17, 0.17]) parts.push(slab(0.06, 0.85 - y, 0.06, s, y - 0.1, t, '#7d7069'));
  parts.push(slab(0.98, 0.05, 0.46, 0, 0.72, 0, '#94897f'), slab(0.98, 0.42, 0.04, 0, 0.77, 0.21, '#8f9a78'), slab(1.12, 0.04, 0.6, 0, 1.2, 0, '#8a5546'));
  for (const s of [-0.47, 0.47]) parts.push(slab(0.04, 0.44, 0.44, s, 0.76, 0, '#8f9a78'));
  parts.push(...plate('eggs', 0.86, 0.24, 0, 0.6, -0.25));
  // Four boxes, and one left open because it is empty
  for (const [x, k] of [[-0.3, 2], [-0.02, 1], [0.27, 0]]) {
    for (let i = 0; i < k; i++) parts.push(slab(0.24, 0.07, 0.17, x, 0.77 + i * 0.085, -0.04, i % 2 ? '#a5a09a' : '#8f8a86'), slab(0.12, 0.035, 0.005, x, 0.79 + i * 0.085, -0.128, '#f3ead9'));
    if (!k) parts.push(slab(0.24, 0.04, 0.17, x, 0.77, -0.04, '#8f8a86'), slab(0.24, 0.17, 0.015, x, 0.8, 0.05, '#a5a09a'), slab(0.12, 0.035, 0.005, x, 0.773, -0.128, '#f3ead9'));
  }
  return mesh(parts);
}

// By the road: which way, and how far. It is weighed down with a stone.
export function roadBoard() {
  const parts = [];
  const lean = (g, s) => g.translate(0, 0.62, 0).rotateX(s * 0.2).translate(0, 0, s * -0.26);
  parts.push(lean(piece(box(0.94, 1.2, 0.04), PLAIN, '#d9d5cc'), 1), lean(piece(box(0.94, 1.2, 0.04), PLAIN, '#8d8078'), -1), lean(piece(new THREE.PlaneGeometry(0.9, 1.15).rotateY(Math.PI).translate(0, 0, -0.024), DRAWN, '#ffffff', { cell: 'tweed' }), 1));
  parts.push(piece(new THREE.DodecahedronGeometry(0.16).scale(1.3, 0.8, 1).translate(0.1, 0.1, 0), PLAIN, '#8d8a92'));
  return mesh(parts);
}

/* ---------- Small things by the road ---------- */
// Red kiosk, open on the road side (+z)
export function phoneBox() {
  const red = '#b23a33';
  const parts = [piece(box(1.3, 0.3, 1.3).translate(0, 0, 0), PLAIN, '#6b6872'), piece(box(1.18, 0.12, 1.18).translate(0, 0.2, 0), PLAIN, mix(red, '#201820', 0.45))];
  const bar = (w, h, d, x, y, z, more) => parts.push(piece(box(w, h, d).translate(x, y, z), PLAIN, red, more));
  for (const x of [-0.53, 0.53]) for (const z of [-0.53, 0.53]) parts.push(piece(softBox(0.15, 2.3, 0.15, 0.035).translate(x, 1.35, z), PLAIN, red, { smooth: true }));
  // Eight rows of panes on three sides, narrow at the edges
  for (let k = 0; k < 4; k++) {
    const turn = (k * Math.PI) / 2;
    const side = (g) => parts.push(piece(g, PLAIN, red).translate(0, 0, 0.53).rotateY(turn));
    side(box(1.0, 0.2, 0.09).translate(0, 2.36, 0));
    parts.push(piece(new THREE.PlaneGeometry(0.94, 0.213).translate(0, 2.66, 0.625).rotateY(turn), DRAWN, '#ffffff', { cell: 'kiosk' }));
    if (!k) continue;
    side(box(1.0, 0.34, 0.09).translate(0, 0.4, 0));
    for (let r = 1; r < 8; r++) side(box(1.0, 0.032, 0.05).translate(0, 0.57 + r * 0.211, 0));
    for (const x of [-0.29, 0.29]) side(box(0.032, 1.7, 0.05).translate(x, 1.41, 0));
  }
  // Fascia, cornices, and the shallow dome
  bar(1.24, 0.09, 1.24, 0, 2.5, 0, { dark: (_, y) => (y < 2.5 ? 0.7 : 0) });
  bar(1.22, 0.28, 1.22, 0, 2.66, 0);
  bar(1.3, 0.09, 1.3, 0, 2.84, 0, { dark: (_, y) => (y < 2.84 ? 0.7 : 0) });
  const dome = new THREE.PlaneGeometry(1.2, 1.2, 6, 6).rotateX(-Math.PI / 2);
  const p = dome.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, 2.88 + 0.24 * Math.sqrt(Math.max(0, 1 - (p.getX(i) / 0.6) ** 4) * Math.max(0, 1 - (p.getZ(i) / 0.6) ** 4)));
  parts.push(piece(dome, PLAIN, red));
  // The lamp in its ceiling, pale: nobody lives here
  parts.push(piece(box(0.5, 0.04, 0.5).translate(0, 2.42, 0), GLOW, '#f4efd8'));
  parts.push(piece(box(0.44, 0.6, 0.12).translate(0.1, 1.45, -0.46), PLAIN, '#24262f'));
  const g = new THREE.Group();
  const glass = new THREE.Mesh(
    mergeGeometries([1, 2, 3].map((k) => new THREE.PlaneGeometry(1, 1.7).translate(0, 1.41, 0.53).rotateY((k * Math.PI) / 2))),
    new THREE.MeshBasicMaterial({ color: '#dff0ec', transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })
  );
  g.add(mesh(parts), glass);
  return g;
}

// The post of a passing place, and the back of its plate
export const signPost = () => [mergeGeometries([
  ...[0, 1, 2, 3, 4].map((k) => piece(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 7).translate(0, 0.21 + k * 0.42, 0), PLAIN, k % 2 ? '#e6e0d3' : '#2b2c36')),
  piece(box(0.86, 0.86, 0.07).translate(0, 2.07, 0), PLAIN, '#6f6c74'),
]), builtMat(true)];

export function postbox() {
  const red = '#b23a33';
  const ring = (r0, r1, h, y, ink, more) => piece(new THREE.CylinderGeometry(r1, r0, h, 14).translate(0, y + h / 2, 0), PLAIN, ink, more);
  return mesh([
    ring(0.4, 0.38, 0.4, -0.12, '#2b2c36'), ring(0.33, 0.33, 1.12, 0.28, red), ring(0.33, 0.42, 0.07, 1.4, red, { dark: 0.4 }), ring(0.42, 0.42, 0.08, 1.47, red),
    ring(0.42, 0.2, 0.13, 1.55, mix(red, '#201820', 0.12)), piece(box(0.4, 0.07, 0.06).translate(0, 1.27, 0.31), PLAIN, '#1d1b26'), piece(box(0.44, 0.04, 0.12).translate(0, 1.33, 0.31), PLAIN, paler(red, 0.15)),
    piece(box(0.24, 0.2, 0.04).translate(0, 0.98, 0.32), PLAIN, '#e8e0cc'), piece(box(0.03, 0.75, 0.03).translate(0.17, 0.75, 0.29), PLAIN, mix(red, '#201820', 0.4)),
  ]);
}

// Bollard of cast iron, a mushroom worn by ropes
const bollard = () => piece(new THREE.LatheGeometry([[0.3, 0], [0.27, 0.1], [0.19, 0.22], [0.17, 0.46], [0.3, 0.56], [0.31, 0.64], [0.2, 0.74], [0, 0.77]].map((q) => new THREE.Vector2(...q)), 12), PLAIN, '#343a4e', { dark: (_, y) => (y < 0.2 ? 0.5 : 0) });

// Jetty running out along +z, with a shelter and some fishing gear
export function jetty() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(clad(softBox(9.5, 13.4, 28, 0.3)), wallMat());
  body.position.set(0, -6.1, 11); // down to the bottom of the sea
  body.name = 'jetty';
  body.castShadow = body.receiveShadow = true;
  const parts = [];
  for (let i = 0; i < 4; i++) parts.push(bollard().translate(4.0, 0.6, 3 + i * 6.5));
  // Long dressed stones along both edges
  for (const s of [-1, 1]) for (let z = -2.6; z < 24; z += 2.25) parts.push(piece(softBox(0.62, 0.3, 2.2, 0.07).translate(s * 4.5, 0.55 + Math.sin(z * 7) * 0.015, z + 1.1), PLAIN, ['#9b958f', '#a8a197', '#8d8890'][Math.floor(rand() * 3)], { smooth: true }));

  // A hut of tarred boards to wait for the ferry in, with a window on the water
  const [w, d, H] = [4.4, 2.9, 2.5];
  const look = { ink: '#4b5a63', trim: '#d9d2c3', what: BOARDS };
  const win = (x, cell) => ({ x, y: 1.0, w: 1.0, h: 1.05, cell });
  const hut = block(w, d, H, { ...look, front: [win(-1.1, 'empty')], back: [win(-1.0, 'empty'), win(1.0, 'drawn')], right: [{ x: -0.3, y: 0.05, w: 0.98, h: 2.02, cell: 'door', ink: '#3f7f7a' }] });
  hut.push(piece(box(w + 0.6, 0.12, d + 0.7, 8, 1, 3), SLATE, '#565b6c', { dark: (_, y) => (y < 0 ? 0.9 : 0) }).rotateX(0.13).translate(0, H + 0.17, 0));
  hut.push(piece(box(w + 0.62, 0.2, 0.06), PLAIN, '#d9d2c3').translate(0, H + 0.33, -d / 2 - 0.36));
  // The roof slopes and the walls stop level: boards close what is left between them
  const [top, back, front] = [(z) => H + 0.13 - z * 0.131, 0.95, -d / 2];
  hut.push(piece(quads([
    [[w / 2, H - 0.05, front], [-w / 2, H - 0.05, front], [-w / 2, top(front), front], [w / 2, top(front), front]],
    [[w / 2, H - 0.05, back], [w / 2, H - 0.05, front], [w / 2, top(front), front], [w / 2, top(back), back]],
    [[-w / 2, H - 0.05, front], [-w / 2, H - 0.05, back], [-w / 2, top(back), back], [-w / 2, top(front), front]],
  ]), BOARDS, '#4b5a63', { dark: 0.6 }));
  hut.push(piece(new THREE.PlaneGeometry(0.86, 0.86).rotateY(Math.PI).translate(-1.2, 1.5, -d / 2 - 0.05), DRAWN, '#ffffff', { cell: 'ring' }));
  hut.push(piece(box(0.98, 0.72, 0.05).translate(0.12, 1.55, -d / 2 - 0.02), DRAWN, '#ffffff', { cell: 'board' }));
  for (const x of [-0.5, 0.7]) hut.push(piece(box(0.1, 0.44, 0.34).translate(x + 0.9, 0.22, -d / 2 - 0.3), PLAIN, '#5f5a5a'));
  hut.push(piece(box(1.8, 0.09, 0.44).translate(1, 0.47, -d / 2 - 0.3), PLAIN, '#a08a6c'));
  parts.push(...hut.map((p) => p.translate(-4.6, 0.02, -2)));
  g.add(body, mesh(parts));
  return g;
}

export function weatherStation(ground, land) {
  const g = new THREE.Group();
  const white = '#e6e0d3';
  const parts = [
    piece(box(1.1, 0.95, 1.1).translate(0, 1.75, 0), DRAWN, '#ffffff', { cell: 'louvre' }),
    piece(box(1.24, 0.1, 1.24).translate(0, 1.24, 0), PLAIN, white, { dark: (_, y) => (y < 1.24 ? 0.8 : 0) }),
    piece(new THREE.ConeGeometry(1.06, 0.36, 4).rotateY(Math.PI / 4).translate(0, 2.42, 0), PLAIN, '#6a7080'),
  ];
  for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) parts.push(piece(box(0.11, 2.2, 0.11).translate(x, 0.15, z), PLAIN, white));
  for (const s of [-1, 1]) parts.push(piece(box(0.05, 1.3, 0.07).rotateZ(s * 0.72).translate(0, 0.72, s * 0.45), PLAIN, '#bdb5a8'));
  // The mast, on a foot of stones
  parts.push(piece(new THREE.CylinderGeometry(0.045, 0.1, 6.6, 7).translate(2.2, 3.05, 0.8), PLAIN, white), piece(box(0.9, 0.035, 0.035).translate(2.2, 5.6, 0.8), PLAIN, white), piece(box(0.5, 0.26, 0.03).translate(2.72, 5.6, 0.8), PLAIN, '#b23a33'));
  for (let i = 0; i < 5; i++) parts.push(piece(new THREE.DodecahedronGeometry(0.24).scale(1, 0.7, 1).rotateY(i * 2).translate(2.2 + Math.cos(i * 1.26) * 0.24, ground(2.2, 0.8) + 0.06, 0.8 + Math.sin(i * 1.26) * 0.24), PLAIN, i % 2 ? '#8d8a92' : '#77757f'));
  const spin = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    spin.push(piece(box(0.92, 0.04, 0.04).translate(0.46, 0, 0).rotateY(-a), PLAIN, '#4a4452'), piece(new THREE.SphereGeometry(0.16, 8, 6).translate(0.92, 0, 0).rotateY(-a), PLAIN, '#b23a33'));
  }
  const cups = mesh(spin);
  cups.position.set(2.2, 6.4, 0.8);
  // A cairn, one stone for everybody who came up here
  const stones = cairn(land);
  stones.position.set(-2.8, ground(-2.8, -1.2) + 0.05, -1.2);
  g.add(mesh(parts), cups, stones);
  g.userData.spin = cups;
  return g;
}

export function rowboat() {
  const g = new THREE.Group();
  const hullMat = paint({ color: '#4d86ab' });
  hullMat.side = THREE.DoubleSide;
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(0.85, 0.7, 2.1), hullMat);
  hull.position.y = 0.45;
  hull.castShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 5, 20).rotateX(Math.PI / 2).scale(0.87, 1.4, 2.13), whitewashMat);
  rim.position.y = 0.45;
  const bench = new THREE.Mesh(softBox(1.35, 0.08, 0.32), woodMat);
  bench.position.y = 0.36;
  g.add(hull, rim, bench);
  return g;
}

// The tower stands on a base of masonry, cut in fourteen planes. ground: see house().
export function lighthouse(ground) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(clad(new THREE.CylinderGeometry(4.5, 5.2, 3.2, 28, 2), 7), wallMat());
  base.position.y = 0.4;
  base.castShadow = base.receiveShadow = true;

  // Wide at the foot, like an oak. The drawing goes once round it.
  const N = 14;
  const outline = Array.from({ length: 13 }, (_, i) => new THREE.Vector2(2.35 + 1.45 * (1 - i / 12) ** 2.2, 1.9 + (i / 12) * 17.8));
  const tower = new THREE.LatheGeometry(outline, N).toNonIndexed();
  tower.computeVertexNormals();
  const shaft = new THREE.Mesh(tower, paint({ map: artTexture('phare') }));
  shaft.castShadow = shaft.receiveShadow = true;

  const [iron, white] = ['#343a4e', '#ece6d9'];
  const disc = (r0, r1, h, y, ink, more) => piece(new THREE.CylinderGeometry(r1, r0, h, N).translate(0, y + h / 2, 0), PLAIN, ink, more);
  const under = (_, y) => (y < 20.05 ? 0.8 : 0);
  const parts = [disc(3.98, 3.86, 0.3, 1.95, white), disc(2.4, 2.75, 0.35, 19.4, white, { dark: 0.45 }), disc(3.35, 3.35, 0.22, 19.95, iron, { dark: under }), disc(2.15, 2.15, 0.75, 20.1, white)];
  // Gallery: brackets, posts, two rails
  for (let k = 0; k < N; k++) {
    const turn = ((k + 0.5) / N) * Math.PI * 2;
    const add = (geo, ink, more) => parts.push(piece(geo, PLAIN, ink, more).rotateY(turn));
    add(box(0.14, 0.5, 0.7).translate(0, 19.7, 2.75), iron, { dark: 0.4 });
    add(box(0.07, 1.1, 0.07).translate(0, 20.7, 3.2), white);
    // Glazing bars of the lantern
    add(box(0.09, 2.3, 0.09).translate(0, 22, 2.02), iron);
  }
  for (const y of [20.75, 21.25]) parts.push(piece(new THREE.TorusGeometry(3.2, 0.035, 4, N * 2).rotateX(Math.PI / 2).translate(0, y, 0), PLAIN, white));
  // The lantern: pale and hot in the middle, amber towards its edges
  for (const [h, y, ink] of [[0.7, 20.85, '#ffb75a'], [0.9, 21.55, '#ffe9b0'], [0.7, 22.45, '#ffb75a']]) parts.push(piece(new THREE.CylinderGeometry(1.95, 1.95, h, N, 1, true).translate(0, y + h / 2, 0), GLOW, ink));
  parts.push(disc(2.3, 2.3, 0.16, 23.1, iron, { dark: (_, y) => (y < 23.2 ? 0.5 : 0) }));
  parts.push(piece(new THREE.LatheGeometry([[2.3, 23.24], [2.05, 23.7], [1.45, 24.15], [0.6, 24.45], [0.24, 24.5], [0.24, 24.8], [0, 24.95]].map((q) => new THREE.Vector2(...q)), N), PLAIN, '#3f6a68'));
  parts.push(piece(new THREE.SphereGeometry(0.24, 8, 6).translate(0, 25.05, 0), PLAIN, iron), piece(box(0.05, 1.3, 0.05).translate(0, 25.7, 0), PLAIN, iron), piece(box(0.75, 0.2, 0.03).translate(0.2, 26.1, 0), PLAIN, iron));
  // The door at the foot, and small windows up the stair
  const set = (geo, turn, r, y, what, ink, more) => parts.push(piece(geo, what, ink, more).translate(0, y, r).rotateY(turn));
  set(box(1.5, 2.6, 0.5), 2.4, 3.55, 3.4, PLAIN, white);
  set(new THREE.PlaneGeometry(1.05, 2.15), 2.4, 3.82, 3.3, DRAWN, '#3f7f7a', { cell: 'door' });
  for (const [turn, y, r] of [[1.1, 7.6, 3.02], [2.9, 7.2, 3.05], [0.2, 13.2, 2.52], [2.2, 12.6, 2.55], [4.4, 9.8, 2.75], [3.6, 16.6, 2.38], [5.6, 15.4, 2.42]]) {
    set(box(0.78, 1.16, 0.3), turn, r, y, PLAIN, white, { dark: (_, v) => (v < 0 ? 0.35 : 0) });
    set(box(0.46, 0.84, 0.1), turn, r + 0.12, y, PLAIN, '#232634');
  }

  // The keeper's house, no lower than the ground at its door
  const up = Math.max(0, ...[-0.8, 0, 0.8].flatMap((x) => [-2.8, -3.5].map((z) => ground(x + 10.4, z + 1.8) - 0.04)));
  const keeper = house(8.5, 5.6, { door: '#3f7f7a', shed: 1, ground: (x, z) => ground(x + 10.4, z + 1.8) - up });
  keeper.position.set(10.4, up, 1.8);
  g.add(base, shaft, mesh(parts), keeper);

  const beamGroup = new THREE.Group();
  beamGroup.position.set(0, 22, 0);
  // Beam fades out along its length (texture v is 1 at the lamp)
  const fade = new THREE.DataTexture(new Uint8Array(64 * 4).map((_, i) => 255 * (Math.floor(i / 4) / 63) ** 2), 1, 64);
  fade.minFilter = fade.magFilter = THREE.LinearFilter;
  fade.needsUpdate = true;
  const beamMat = new THREE.MeshBasicMaterial({
    alphaMap: fade,
    color: '#ffe4a8',
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    forceSinglePass: true, // light on light: the order does not matter
  });
  // Light has no outline: it thins out where the cone turns away
  beamMat.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vThick;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\nvThick = abs(dot(normalize(normalMatrix * normal), normalize(mvPosition.xyz)));');
    shader.fragmentShader = `varying float vThick;\n${shader.fragmentShader}`.replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\ndiffuseColor.a *= smoothstep(0.0, 0.7, vThick);');
  };
  for (const dir of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(13, 155, 20, 1, true), beamMat);
    cone.rotation.z = dir * (Math.PI / 2);
    cone.position.x = dir * 77;
    beamGroup.add(cone);
  }
  const lhLight = new THREE.PointLight('#ffd68a', 18, 95, 1.6);
  beamGroup.add(lhLight);
  g.add(beamGroup);
  Object.assign(g.userData, { beam: beamGroup, light: lhLight });
  return g;
}
