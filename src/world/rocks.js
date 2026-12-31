import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fromMap, LAND_GLSL } from './island.js';
import { clamp, seededRandom } from './noise.js';
import { CLOUD_GLSL, lin, paint, wind } from './paint.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- Carving. A stone is a list of flat sides { n, pts }, and the planes { n, d } that cut it out of the block ---------- */

// What is left of a polygon behind a plane
function behind(pts, { n, d }) {
  const out = [];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    const [da, db] = [n.dot(a) - d, n.dot(b) - d];
    if (da < 1e-5) out.push(a);
    if (Math.abs(da) > 1e-5 && Math.abs(db) > 1e-5 && da * db < 0) out.push(a.clone().lerp(b, da / (da - db)));
  });
  return out.length > 2 ? out : [];
}

const planeOf = ({ n, pts }) => ({ n, d: n.dot(pts[0]) });
const flip = ({ n, d }) => ({ n: n.clone().negate(), d: -d });

// Sides of the solid that lies behind every plane
function convex(planes) {
  return planes.flatMap((p) => {
    const u = V(0, 0, 0).setComponent([p.n.x, p.n.y, p.n.z].map(Math.abs).reduce((m, v, i, all) => (v < all[m] ? i : m), 0), 1).cross(p.n).setLength(50);
    const [v, c] = [p.n.clone().cross(u), p.n.clone().multiplyScalar(p.d)];
    const square = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => c.clone().addScaledVector(u, a).addScaledVector(v, b));
    const pts = planes.reduce((left, q) => (q === p || !left.length ? left : behind(left, q)), square);
    return pts.length ? [{ ...p, pts }] : [];
  });
}

// Breaks a small convex piece out of a stone
function bite(stone, piece) {
  const cut = piece.map(planeOf);
  const rest = stone.sides.flatMap((side) => {
    if (!cut.reduce((left, q) => (left.length ? behind(left, q) : left), side.pts).length) return [side];
    const out = [];
    let left = side.pts;
    for (const q of cut) {
      const off = behind(left, flip(q));
      if (off.length) out.push({ ...side, pts: off });
      left = behind(left, q);
    }
    return out;
  });
  const scar = piece.flatMap((side) => {
    const pts = stone.planes.reduce((left, q) => (left.length ? behind(left, q) : left), side.pts);
    return pts.length ? [{ ...side, n: side.n.clone().negate(), pts: pts.reverse(), fresh: 1 }] : [];
  });
  return { ...stone, sides: [...rest, ...scar] };
}

// Planes that touch an egg, some of them cut deeper than others. size: half width, height above the ground, half depth.
// square: 2 is an egg, 1 a box. upright: sides nearly plumb. crown: planes across the top [slope along x, along z, where it meets the middle, 1 is h], or one at random.
// worn: how many of the sharp edges are cut down to a narrow side of their own. chips: pieces broken out of the edges.
function block(seed, [w, h, d], { cuts = 11, square = 1.7, deep = 0.3, chips = 3, worn = 0.4, upright, crown } = {}) {
  const rand = seededRandom(seed);
  const some = (reach) => V(rand() - 0.5, rand() - 0.5, rand() - 0.5).setLength(reach);
  const planes = [];
  for (let k = 0; planes.length < cuts && k < 900; k++) {
    const [y, a] = [upright ? rand() * 0.4 - 0.12 : rand() * 1.4 - 0.45, rand() * 6.283];
    const flat = Math.sqrt(1 - y * y);
    const n = V(Math.cos(a) * flat, y, Math.sin(a) * flat);
    if (planes.some((p) => p.n.dot(n) > 0.74)) continue;
    const reach = (Math.abs(n.x) ** square + Math.abs(n.y) ** square + Math.abs(n.z) ** square) ** (1 / square);
    planes.push({ n, d: reach * (1 - rand() * deep) });
  }
  planes.push({ n: V(0, -1, 0), d: 0.5 });
  for (const [x, z, top] of crown || [[rand() - 0.5, rand() - 0.5, 0.74 + rand() * 0.18]]) {
    const n = V(x * w, h, z * d).normalize();
    planes.push({ n, d: n.y * top });
  }
  const sides = convex(planes);
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 1; j < sides.length; j++) {
      const [a, b] = [sides[i], sides[j]];
      const shared = a.pts.filter((p) => b.pts.some((q) => q.distanceToSquared(p) < 1e-6));
      if (shared.length < 2 || a.n.dot(b.n) > 0.55 || rand() > worn) continue;
      const n = a.n.clone().multiplyScalar(0.5 + rand()).add(b.n).normalize();
      planes.push({ n, d: Math.max(n.dot(shared[0]), n.dot(shared[1])) - 0.02 - rand() * 0.07 });
    }
  }
  let stone = { sides: convex(planes) };
  stone.planes = stone.sides.map(planeOf);
  stone = moved(stone, new THREE.Matrix4().makeScale(w, h, d));
  // Each side has its own ink, that thins out in its own direction
  stone.sides.forEach((s) => Object.assign(s, { tone: rand() - 0.5, thin: some(1 / Math.max(w, h, d)) }));
  // Notches along the edges: two short cuts that meet inside the stone
  for (let k = 0, tries = 0; k < chips && tries < 60; tries++) {
    const side = stone.sides[Math.floor(rand() * stone.sides.length)];
    const i = Math.floor(rand() * side.pts.length);
    const [a, b] = [side.pts[i], side.pts[(i + 1) % side.pts.length]];
    const next = stone.sides.find((o) => o !== side && [a, b].every((p) => Math.abs(o.n.dot(p) - planeOf(o).d) < 1e-4));
    const size = Math.min(w, h, d) * (0.07 + rand() * 0.12);
    const at = a.clone().lerp(b, 0.2 + rand() * 0.6);
    if (side.fresh || !next || next.fresh || next.n.dot(side.n) > 0.8 || a.distanceTo(b) < size * 4 || at.y < h * 0.1) continue;
    const [out, along] = [side.n.clone().add(next.n).normalize(), b.clone().sub(a).normalize()];
    const across = out.clone().cross(along);
    at.addScaledVector(out, -size);
    stone = bite(stone, convex([1, -1].map((way) => {
      const n = out.clone().addScaledVector(along, way * (0.35 + rand() * 0.8)).addScaledVector(across, rand() - 0.5).normalize().negate();
      return { n, d: n.dot(at), tone: rand() - 0.5, thin: some(0) };
    })));
    k++;
  }
  return stone;
}

function moved(stone, matrix) {
  const turn = new THREE.Matrix3().getNormalMatrix(matrix);
  const sides = stone.sides.map((s) => ({ ...s, n: s.n.clone().applyMatrix3(turn).normalize(), pts: s.pts.map((p) => p.clone().applyMatrix4(matrix)) }));
  const planes = stone.planes.map((p) => {
    const at = p.n.clone().multiplyScalar(p.d).applyMatrix4(matrix);
    const n = p.n.clone().applyMatrix3(turn).normalize();
    return { n, d: n.dot(at) };
  });
  return { sides, planes };
}

// Metres from a point to a stone, below 0 inside
function outside(stone, p) {
  let most = -1e9;
  for (const { n, d } of stone.planes) most = Math.max(most, n.x * p.x + n.y * p.y + n.z * p.z - d);
  return most;
}

// Stones that touch become one shape. Every triangle knows the edge it lies against, so the shader can cut a bevel there,
// and every corner how much of the sky the other stones and the ground hide.
// cut: metres to the edge, a long fade across the side, open sky, the side's own tone (2 more where it broke lately). bevel: the normal between both sides, and how sharp the edge is (below 0 it is a crack).
function carve(stones, step = 0.45, ground = 0) {
  const [pos, nor, bevel, cut, at] = [[], [], [], [], V(0, 0, 0)];
  const reach = Math.max(...stones.flatMap((s) => s.sides.flatMap((q) => q.pts.map((p) => p.y))));
  function openSky(p, n) {
    let dark = 0;
    for (const [far, weight] of [[0.05, 0.2], [0.17, 0.3], [0.5, 0.5]]) {
      const h = far * reach;
      at.copy(p).addScaledVector(n, h);
      let room = at.y - ground + h * 0.25;
      for (const s of stones) room = Math.min(room, outside(s, at));
      dark += weight * clamp(1 - room / h, 0, 1);
    }
    return 1 - dark;
  }
  for (const stone of stones) {
    const top = Math.max(...stone.sides.flatMap((s) => s.pts.map((p) => p.y)));
    const others = stones.filter((s) => s !== stone);
    const sides = stone.sides.map((s) => ({ ...s, ...planeOf(s), mid: s.pts.reduce((sum, p) => sum.add(p), V(0, 0, 0)).divideScalar(s.pts.length) }));
    const holds = (s, p) => Math.abs(s.n.dot(p) - s.d) < 1e-3 && s.pts.every((a, i) => at.subVectors(s.pts[(i + 1) % s.pts.length], a).cross(p.clone().sub(a)).dot(s.n) > -1e-3);
    for (const s of sides) {
      s.pts.forEach((a, i) => {
        const b = s.pts[(i + 1) % s.pts.length];
        const length = a.distanceTo(b);
        if (length < 1e-4) return;
        const next = sides.find((o) => o !== s && holds(o, a.clone().lerp(b, 0.5)));
        const same = next ? next.n.dot(s.n) : 1;
        const sharp = same > 0.995 ? 0 : clamp((1 - same) * 2.2, 0.06, 1) * (s.n.dot(next.mid) < s.d ? 1 : -1);
        const lit = sharp * clamp(0.75 + (Math.sin(length * 91 + i * 7) * 0.5), 0.2, 1);
        const between = sharp ? s.n.clone().add(next.n).normalize() : s.n;
        const far = sharp ? at.subVectors(s.mid, a).cross(b.clone().sub(a)).length() / length : 9;
        const corner = (p, edge) => ({ p, edge });
        const lay = (tri) => {
          if (tri.every(({ p }) => p.y < ground - reach * 0.3 || others.some((o) => outside(o, p) < -0.01))) return;
          // Always split where the triangle is longest, at its middle: neighbours then split at the same point
          const lengths = tri.map(({ p }, k) => p.distanceTo(tri[(k + 1) % 3].p));
          const k = lengths.indexOf(Math.max(...lengths));
          if (lengths[k] > step) {
            const [u, v, w] = [tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]];
            const half = corner(u.p.clone().lerp(v.p, 0.5), (u.edge + v.edge) / 2);
            lay([u, half, w]);
            lay([half, v, w]);
            return;
          }
          for (const { p, edge } of tri) {
            pos.push(...p.toArray());
            nor.push(...s.n.toArray());
            bevel.push(...between.toArray(), lit);
            cut.push(edge, s.thin.dot(at.subVectors(p, s.mid)) * 0.36 + clamp((p.y - ground) / (top - ground), 0, 1) * 0.4 - 0.24, openSky(p, s.n), s.tone + (s.fresh ? 2 : 0));
          }
        };
        lay([corner(a, sharp ? 0 : 9), corner(b, sharp ? 0 : 9), corner(s.mid, far)]);
      });
    }
  }
  const geo = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', pos, 3], ['normal', nor, 3], ['bevel', bevel, 4], ['cut', cut, 4]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return mergeVertices(geo, 1e-4);
}

/* ---------- The kit ---------- */

const [q, e, one] = [new THREE.Quaternion(), new THREE.Euler(), V(1, 1, 1)];
// A stone set down at x, z, turned, then leaning towards the direction "to" by "lean"
function set(stone, x, z, turn = 0, lean = 0, to = 0, y = 0) {
  q.setFromAxisAngle(V(Math.cos(to), 0, -Math.sin(to)), lean).multiply(new THREE.Quaternion().setFromEuler(e.set(0, turn, 0)));
  return moved(stone, new THREE.Matrix4().compose(V(x, y, z), q, one));
}

// Something long and round cut in planes: a trunk, a branch, a root. Along y, from r0 to r1. Its far end is broken.
function limb(seed, length, r0, r1, around = 6) {
  const rand = seededRandom(seed);
  const planes = Array.from({ length: around }, (_, i) => {
    const a = ((i + (rand() - 0.5) * 0.6) / around) * 6.283;
    const [u, r] = [V(Math.cos(a), 0, Math.sin(a)), r0 * (0.86 + rand() * 0.24)];
    const n = u.clone().multiplyScalar(length).add(V(0, r - r1 * (0.8 + rand() * 0.4), 0)).normalize();
    return { n, d: n.dot(u) * r };
  });
  planes.push({ n: V(0, -1, 0), d: 0 });
  for (const way of [0, 2.4, 4.4]) planes.push({ n: V(Math.cos(way + rand()), 1.1 + rand() * 1.4, Math.sin(way + rand())).normalize(), d: 0, fresh: 1 });
  for (const p of planes.slice(-3)) p.d = p.n.y * (length + rand() * r1) + r1 * 0.2;
  const sides = convex(planes).map((s) => ({ ...s, tone: rand() - 0.5, thin: V(0, (rand() - 0.5) / length, 0) }));
  return { sides, planes: sides.map(planeOf) };
}

// Seed, half width, height, half depth, then where it stands in its group: x, z, turn, lean, and the direction it leans to
const NO_CHIPS = { chips: 0 };
const BOXY = { square: 1.4 };
const BED = { square: 1.35, upright: true, cuts: 7, worn: 0.6, chips: 3 };
const GROUPS = {
  tall: [[2, 1.1, 3.3, 0.95, 0, 0, 0.4, 0.05, 0, { crown: [[1.1, 0.5, 0.94]] }], [12, 1.15, 2, 1, 1.75, 0.45, 1.2, 0.16, -1.6, BOXY], [21, 1, 2.2, 0.9, 1.3, -1.1, 2, 0.1, -2, BOXY], [8, 1, 1.1, 0.9, 0.45, 1.45, 0.3], [15, 0.7, 0.85, 0.7, -0.95, 1.1, 1, 0.15, 1.5], [30, 0.42, 0.4, 0.4, 1.7, 1.75, 1, 0, 0, NO_CHIPS], [31, 0.3, 0.25, 0.3, -0.4, 2.05, 2, 0, 0, NO_CHIPS]],
  split: [[6, 0.95, 2.3, 1.1, -0.75, 0, 0.2, 0.22, -1.57, BOXY], [16, 0.85, 1.7, 1, 0.85, 0.1, 2.2, 0.3, 1.7], [9, 1.1, 0.75, 0.8, -0.2, 1.2, 0.9], [18, 0.6, 0.5, 0.55, 1.5, 1.15, 0.4, 0, 0, NO_CHIPS], [33, 0.35, 0.3, 0.3, 0.75, 1.7, 0, 0, 0, NO_CHIPS]],
  shelf: [[17, 1.7, 0.8, 1.2, 0, 0, 0.2, 0.1, 0, BOXY], [20, 1.3, 1.15, 1, -1.35, -0.6, 1.3, 0.14, 1.2, BOXY], [13, 1.2, 0.5, 0.9, 1.5, 0.75, 0.6], [19, 0.8, 0.42, 0.6, -0.9, 1.25, 2.1], [32, 0.4, 0.3, 0.35, 0.5, 1.5, 0, 0, 0, NO_CHIPS]],
  lone: [[14, 1.35, 1.75, 1.15, 0, 0, 0.5, 0.12, 0.6], [11, 0.75, 0.65, 0.7, 1.35, 0.7, 1.2], [34, 0.4, 0.32, 0.36, 0.7, 1.35, 0.4, 0, 0, NO_CHIPS]],
  teeth: [[5, 0.85, 2.3, 0.8, -1.3, 0, 0.3, 0.2, 1.3], [1, 0.95, 1.8, 0.9, 0.1, 0.35, 1.5, 0.26, 1.3], [10, 0.9, 1.2, 0.8, 1.4, 0.2, 0.7, 0.3, 1.3], [7, 1, 0.6, 0.8, -0.7, 1.2, 0], [35, 0.6, 0.4, 0.5, 2.2, 0.9, 1, 0, 0, NO_CHIPS]],
};
// Out at sea, ten to twenty times the size of a person
const STACKS = {
  needle: [[22, 1.35, 1.8, 1.2, 0, 0, 0.3, 0.02, 0, BED], [23, 1.1, 1.6, 1.02, -0.06, 0.04, 0.9, 0.05, 2, { ...BED, y: 1.45 }], [24, 1, 1.5, 0.84, 0.05, -0.03, 0.2, 0.06, 1, { ...BED, y: 2.7 }], [25, 0.8, 1.2, 0.7, 0.12, 0, 1.4, 0.08, 1.2, { ...BED, y: 3.9 }], [12, 1.1, 2.5, 1, 1.55, 0.3, 1.2, 0.12, -1.6, BOXY], [6, 0.9, 1.7, 0.9, -1.45, 0.5, 0.4, 0.16, 1.5, BOXY], [17, 1.6, 0.95, 1.2, 0.5, 1.5, 0.3, 0, 0, BOXY], [3, 0.6, 1.3, 0.6, 3.3, -0.3, 0.9, 0.12, 2]],
  door: [[26, 1.45, 2.2, 1.25, -0.9, 0, 0.9, 0.05, -1.5, BED], [27, 1.25, 2, 1.1, -0.85, 0, 0.5, 0.06, 1.5, { ...BED, y: 1.8 }], [28, 0.9, 1.3, 0.8, -1.05, 0.05, 0.1, 0.1, -1.5, { ...BED, y: 3.4 }], [5, 1.05, 2.4, 0.9, 1.35, 0.1, 2.3, 0.2, 1.4], [9, 1.3, 1.1, 1, 0.1, 0.9, 0.9, 0.1, 0, BOXY], [20, 1, 0.9, 0.8, 2.7, 0.8, 1.7], [15, 0.7, 1.3, 0.6, -3.2, 0.5, 0.2, 0.2, -1.4]],
};
// Half width, height, half depth, lean, and the cuts that make the head and the shoulders
const QUEUE = [
  [0.5, 2.7, 0.27, 0.05, [[-0.9, 0, 1], [0.25, 0.1, 0.97]]],
  [0.42, 3.1, 0.25, -0.04, [[0.35, 0, 0.97], [-1.2, 0, 1.03]]],
  [0.58, 2.2, 0.33, 0.02, [[0.15, -0.2, 0.92]]],
  [0.44, 3.5, 0.28, 0.07, [[-0.5, 0, 0.96], [1.7, 0, 1]]],
  [0.55, 2.7, 0.24, -0.06, [[0.8, 0, 0.98], [-0.8, 0.2, 1]]],
  [0.46, 2.4, 0.3, -0.12, [[-0.3, 0.3, 0.95], [-1.9, 0, 1.05]]],
  [0.38, 1.2, 0.27, 0.08, [[0.5, 0, 0.97], [-0.5, 0.1, 0.95]]],
];
const group = (list) => list.map(([seed, w, h, d, x, z, turn, lean, to, options]) => set(block(seed, [w, h, d], options), x, z, turn, lean, to, options?.y));

const UP = V(0, 1, 0);

// Every stone of the island is in one batch, drawn in one call: the few that are in view, each a copy of one of the kit
export function createRocks(world) {
  const slab = (seed, size, crown, chips) => block(seed, size, { square: 1.2, cuts: 7, deep: 0.28, upright: true, worn: 0.3, chips, crown });
  const shapes = {
    ...Object.fromEntries(Object.entries({ ...GROUPS, ...STACKS }).map(([name, list]) => [name, group(list)])),
    ...Object.fromEntries(QUEUE.map(([w, h, d, lean, crown], i) => [`queue-${i}`, [set(slab(41 + i, [w, h, d], crown, 3), 0, 0, 0, lean)]])),
    ...Object.fromEntries([0.68, 0.56, 0.8, 0.62].map((h, i) => [`grave-${i}`, [slab(51 + i, [0.27, h, 0.09], QUEUE[i * 2][4], 1)]])),
  };
  const kit = Object.fromEntries(Object.entries(shapes).map(([name, stones]) => [name, { geo: carve(stones, name in STACKS ? 0.7 : 0.45), wide: Math.max(...stones.flatMap((s) => s.sides.flatMap((side) => side.pts.map((p) => (p.y > -0.1 ? Math.hypot(p.x, p.z) : 0))))) }]));
  const all = Object.values(kit);
  const MOST = 420;
  const mesh = new THREE.BatchedMesh(MOST, all.reduce((n, k) => n + k.geo.attributes.position.count, 0), all.reduce((n, k) => n + k.geo.index.count, 0), carvedMat(world.land));
  mesh.name = 'rocks';
  mesh.colorTexture = null; // three 0.172 looks for it under this name, and without it builds the key of the program every frame
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mesh.frustumCulled = false; // each stone is tested on its own
  mesh.castShadow = mesh.receiveShadow = true;
  for (const k of all) k.id = mesh.addGeometry(k.geo);

  // The ground is darker around a stone, for the sky does not reach it. Dark paint that takes the haze like the stone does, or it stays as a stain where the stone has faded.
  const soft = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = soft.getContext('2d');
  const fade = ctx.createRadialGradient(32, 32, 14, 32, 32, 31);
  fade.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
  fade.addColorStop(0.5, 'rgba(255, 255, 255, 0.45)');
  fade.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
  const dabs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(soft), color: '#120c14', opacity: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }), MOST);
  dabs.count = 0;
  dabs.frustumCulled = false;
  mesh.add(dabs);

  const m = new THREE.Matrix4();
  const lie = (x, z, turn) => new THREE.Quaternion().setFromUnitVectors(UP, world.getTerrainNormal(x, z)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn));
  const dab = (x, z, turn, w, d) => dabs.setMatrixAt(dabs.count++, m.compose(V(x, world.getTerrainHeight(x, z) + 0.03, z), lie(x, z, turn), V(w, 1, d)));

  // scale: metres for one unit of the kit. shape: stretched along its own sides. solid: nothing else is put down there. stand: 1 is plumb whatever the slope, 0 square to the ground.
  function add(name, x, z, { turn = 0, scale = 1, shape = [1, 1, 1], sink = 0, solid = true, stand = 0.7 } = {}) {
    const { id, wide } = kit[name];
    const y = world.getTerrainHeight(x, z);
    const plumb = new THREE.Quaternion().setFromAxisAngle(UP, turn);
    mesh.setMatrixAt(mesh.addInstance(id), m.compose(V(x, y - sink, z), lie(x, z, turn).slerp(plumb, stand), V(...shape).multiplyScalar(scale)));
    if (y > -0.8) world.wrap([kit[name].geo], m); // and those you can wade to
    if (y < 0.3) return;
    if (solid) world.solids.push({ x, z, r: wide * scale * 0.86 }); // others keep clear of it
    dab(x, z, turn, wide * scale * 2.2, wide * scale * 2.2);
  }

  // Over the moor and all along the shore. busy: points to keep clear of. skirt: leaves grass standing round them.
  function scatter(busy, skirt) {
    const rand = seededRandom(51);
    const placed = [];
    const clear = (x, z, r) => {
      const road = world.queryRoad(x, z);
      return road.dist > road.width + r + 4.5 && world.coverAt(x, z).path > r + 4.5 && !world.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + r + 3) && !busy.some((b) => Math.hypot(x - b[0], z - b[1]) < r + 3.5);
    };
    const put = (names, x, z, scale, apart, options) => {
      if (placed.some((p) => Math.hypot(x - p[0], z - p[1]) < apart)) return 0;
      placed.push([x, z]);
      add(names[Math.floor(rand() * names.length)], x, z, { turn: rand() * 6.283, scale, shape: [0, 0, 0].map(() => 0.82 + rand() * 0.36), sink: scale * 0.08, ...options });
      return 1;
    };
    // Half of them where somebody drives by
    for (let n = 0, tries = 0; n < 130 && tries < 9000; tries++) {
      let [x, z] = [(rand() - 0.5) * 4100, (rand() - 0.5) * 2600];
      if (n % 2) {
        const i = Math.floor(rand() * world.roadSamples.length);
        const off = (rand() < 0.5 ? -1 : 1) * (9 + rand() * 40);
        [x, z] = [world.roadSamples[i].x + world.roadNormalsXZ[i].x * off, world.roadSamples[i].z + world.roadNormalsXZ[i].z * off];
      }
      const c = world.coverAt(x, z);
      const scale = 0.45 + rand() ** 1.6 * 1.05;
      if (world.getTerrainHeight(x, z) < 3 || c.sand > 0.2 || c.wood > 0.3 || c.moor * 0.7 + c.rock < rand() * 0.8 || world.getTerrainNormal(x, z).y < 0.89 || !clear(x, z, scale * 2.4)) continue;
      if (!put(['tall', 'split', 'shelf', 'lone', 'lone', 'teeth'], x, z, scale, 45)) continue;
      n++;
      skirt(x, z, scale * 3, scale * 3, rand());
    }
    // In the shallows, and fallen at the foot of the cliffs. Not on the beach, nor in front of the pier, nor among the seals.
    const [beach, pier, seals] = [fromMap(385, 266), fromMap(850, 414), fromMap(106, 296)];
    for (let n = 0, tries = 0; n < 210 && tries < 60000; tries++) {
      const [x, z] = [(rand() - 0.5) * 4150, (rand() - 0.5) * 2600];
      const y = world.getTerrainHeight(x, z);
      if (y < -3.6 || y > 1.6 || world.coverAt(x, z).sand > 0.25 || Math.hypot(x - beach[0], (z - beach[1]) * 1.8) < 250 || Math.hypot(x - pier[0], z - pier[1]) < 90 || (y > -0.4 && Math.hypot(x - seals[0], z - seals[1]) < 80)) continue;
      if (Math.sin(x * 0.011) + Math.sin(z * 0.017 + x * 0.004) < rand() * 2 - 1.2) continue; // they come in packs
      const scale = 0.9 + rand() ** 2 * 1.5 + Math.max(0, -y) * 0.35;
      if (y > 0.3 && !clear(x, z, scale * 2)) continue;
      n += put(['tall', 'split', 'split', 'shelf', 'shelf', 'shelf', 'lone', 'lone', 'teeth', 'teeth'], x, z, scale, scale * 5, { sink: scale * 0.15, stand: 1 });
    }
  }
  return { mesh, add, dab, scatter };
}

// Driftwood along z: a trunk with its far end broken off, stubs of branches, and what is left of the root
export function driftwood(land) {
  const lay = (stone, x, y, z, to, turn = 0) => moved(stone, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromUnitVectors(UP, V(...to).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(UP, turn)), one));
  // Two splinters out of the broken end
  const trunk = [[0.12, 0.5, 0.35], [-0.16, -0.4, 0.2]].reduce((left, [x, tilt, deep]) => bite(left, convex([1, -1].map((way) => {
    const n = V(way, tilt * way, -0.22).normalize();
    return { n, d: n.dot(V(x, 3.9 - deep, 0)), tone: way * 0.3, thin: V(0, 0, 0) };
  }))), limb(3, 3.9, 0.35, 0.25, 7));
  const wood = [
    lay(trunk, 0, 0, -1.75, [0, 0, 1]),
    lay(limb(4, 0.5, 0.45, 0.32, 8), 0, 0, -1.95, [0, 0, 1]),
    lay(limb(8, 0.55, 0.075, 0.035, 5), 0.05, 0.14, 1.15, [0.35, 1, 0.5]),
    lay(limb(9, 0.42, 0.07, 0.04, 5), -0.12, 0.1, 1.6, [-1, 0.45, 0.6]),
    ...[[0.15, 1, -0.3, 0.74], [0.85, 0.85, -0.15, 0.62], [-0.5, 0.9, -0.5, 0.6], [-0.95, 0.5, -0.2, 0.7], [1, 0.15, -0.3, 0.68], [-1, -0.05, -0.4, 0.62], [0.3, 0.5, -0.9, 0.4]].map(([x, y, z, length], i) => lay(limb(20 + i, length, 0.14, 0.03, 5), x * 0.18, y * 0.18, -1.8, [x, y, z], i)),
  ];
  const geo = carve(wood, 0.4, -0.12);
  // It dried crooked
  const [p, n] = [geo.attributes.position, geo.attributes.normal];
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    p.setXY(i, p.getX(i) + 0.085 * z * z - 0.17, p.getY(i) + Math.sin(z * 1.1) * 0.06);
    n.setZ(i, n.getZ(i) - n.getX(i) * 0.17 * z);
  }
  geo.normalizeNormals();
  const mesh = new THREE.Mesh(geo, carvedMat(land, true));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Seven flat stones, one on the other
export function cairn(land) {
  let y = 0;
  const pile = Array.from({ length: 7 }, (_, i) => {
    const [r, h] = [0.48 - i * 0.045, 0.3 - i * 0.02];
    const stone = set(block(60 + i, [r, h, r * 0.85], { cuts: 9, square: 1.4, chips: 0 }), Math.sin(i * 2.4) * 0.05, Math.cos(i * 2.4) * 0.05, i * 2.1, 0.05, i * 1.7, y);
    y += h * 0.86;
    return stone;
  });
  const mesh = new THREE.Mesh(carve(pile, 0.6), carvedMat(land));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* ---------- Ink ---------- */

// Flat inks per side, a pale line where two sides meet, and a long fade to dark where a stone touches the ground or another one
function carvedMat(land, wood = false) {
  const mat = paint({}, { brushed: false });
  if (wood) mat.defines.WOOD = '';
  mat.defines.CRAYON = 'grit';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind, land);
    shader.vertexShader = `attribute vec4 bevel, cut; varying vec3 vAt, vOwn; flat varying vec3 vFace; flat varying vec4 vBevel; varying vec4 vCut; varying float vFoot; flat varying float vSize, vBed;\n${LAND_GLSL}\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
      mat4 here = modelMatrix;
      #ifdef USE_BATCHING
        here = modelMatrix * batchingMatrix;
      #endif
      vOwn = position;
      vAt = (here * vec4(position, 1.0)).xyz;
      vec3 stretch = vec3(dot(here[0], here[0]), dot(here[1], here[1]), dot(here[2], here[2]));
      vFace = normalize(mat3(here) * (normal / stretch));
      vBevel = vec4(normalize(mat3(here) * (bevel.xyz / stretch)), bevel.w);
      vSize = sqrt(stretch.y);
      vCut = vec4(cut.x * vSize, cut.yzw);
      vFoot = vAt.y - max(landHeight(vAt.xz), -0.6);
      vBed = landHeight(here[3].xz);`
    );
    shader.fragmentShader = `uniform float uSnow;\nvarying vec3 vAt, vOwn; flat varying vec3 vFace; flat varying vec4 vBevel; varying vec4 vCut; varying float vFoot; flat varying float vSize, vBed;\n${LAND_GLSL}\n${CLOUD_GLSL}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', ROCK_COLOR)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(bent, 0.0)).xyz);\nvec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => `carved${wood}`;
  return mat;
}

const ROCK_COLOR = /* glsl */ `
  float away = length(vViewPosition);
  float rough = grainAt(vAt, vFace, away);
  float grit = mix(0.5, rough, 0.25); // a flat side takes the light in one piece
  vec3 flat0 = normalize(cross(vFace, vec3(0.03, 1.0, 0.02)));
  vec2 across = vec2(dot(vAt, flat0), dot(vAt, cross(flat0, vFace))); // metres along the side, and down it
  float wash = texture2D(uBrush, across * 0.13 + vCut.w).b;
  float slow = texture2D(uBrush, vAt.xz * 0.05 + vAt.y * 0.03).b;
  float fresh = step(1.0, vCut.w);
  float own = (vCut.w - fresh * 2.0) * 0.42;

  float tone = towards(vFace, uAir[2].xyz, own);
  float t = tone + vCut.y;
  vec3 broken = vec3(0.0), leaning = vec3(0.0);
  #ifndef WOOD
  // They fell from the cliff, so they are broken the way it is: planes within each side, see GROUND_COLOR in island.js
  broken = texture2D(uFacets, across * 0.1 / max(vSize * 0.9, 1.0) + vec2(own * 7.3, own * 4.1)).rgb - 0.5; // as big as the stone is
  leaning = (flat0 * broken.x + cross(flat0, vFace) * broken.y) * 0.75;
  t = mix(tone, towards(normalize(vFace + leaning), uAir[2].xyz, own * 0.8), 0.7) + vCut.y * 0.7 + (wash - 0.5) * 0.2 + dot(broken.xy, vec2(0.42, 0.3));
  #endif
  #ifdef WOOD
    // Silver where the sea has washed it, bone where it broke. Long cuts run down the trunk.
    vec3 cuts = texture2D(uStrokes, vec2(vOwn.z * 0.13, atan(vOwn.x, vOwn.y) * 0.16)).rgb - 0.5;
    float trunk = smoothstep(0.5, 0.36, length(vOwn.xy)) * smoothstep(1.95, 1.7, abs(vOwn.z));
    t += cuts.r * 0.36 * trunk;
    vec3 ink = mix(mix(${lin('#948c90')}, ${lin('#b9b0ab')}, clamp(t * 2.0, 0.0, 1.0)), mix(${lin('#b9ad9d')}, ${lin('#efe6d6')}, smoothstep(0.5, 1.0, t)), smoothstep(-0.02, 0.02, t - 0.5 + (rough - 0.5) * 0.07));
    ink = mix(ink, ink * vec3(1.0, 0.84, 0.6), fresh) * (1.0 + cuts.g * 0.9 * trunk);
  #else
    vec3 ink = stoneInk(t, rough);
    ink = mix(ink, ink * vec3(0.92, 0.76, 0.6), fresh * 0.7); // broken lately, still the colour of the inside
    ink *= mix(vec3(0.76, 0.78, 0.8), vec3(0.74, 0.72, 0.68), smoothstep(0.4, 0.6, t)); // as dark as the cliff
    ink *= 1.0 - 0.1 * smoothstep(-0.34, -0.46, broken.z + (wash - 0.5) * 0.3); // here and there a crack
    ink *= 1.0 + (texture2D(uStrokes, across * vec2(0.21, 0.13) + own).r - 0.5) * 0.16; // the brush that laid it
    // Lichen, in grey rounds and a few of ochre, on what the rain reaches
    float round1 = textureLod(uBrush, across * 0.31 + own, 1.5).b, round2 = textureLod(uBrush, across.yx * 0.47 + own * 3.0, 1.5).b;
    ink = mix(ink, mix(${lin('#8b9483')}, ${lin('#c9ccb4')}, smoothstep(0.3, 0.7, t)), smoothstep(0.62, 0.68, round1 + vFace.y * 0.08 + (rough - 0.5) * 0.12) * 0.45);
    ink = mix(ink, mix(${lin('#6b5c3f')}, ${lin('#a88a55')}, smoothstep(0.3, 0.7, t)), smoothstep(0.8, 0.86, round2 + vFace.y * 0.13 + (rough - 0.5) * 0.12) * 0.5);
  #endif

  // The edge between two sides is worn round. Where the light catches the brighter one, it leaves a thin pale line. A crack is black.
  float px = fwidth(vCut.x);
  vec3 other = normalize(2.0 * dot(vBevel.xyz, vFace) * vBevel.xyz - vFace);
  float next = towards(other, uAir[2].xyz, 0.0);
  float wide = (0.006 + 0.01 * vSize) * (0.2 + wash * 1.6);
  float line = smoothstep(wide + px, wide * 0.4, vCut.x) * min(1.0, 1.6 * wide / px) * step(0.0, vBevel.w) * smoothstep(0.04, 0.2, tone - next) * smoothstep(0.55, 0.7, tone) * (1.0 - 0.6 * uWet);
  ink = mix(ink, ${lin('#fffaf0')} * 1.1, line);
  float crack = vBevel.w < 0.0 ? smoothstep(0.16 * vSize, 0.0, vCut.x) : 0.0;
  vec3 bent = normalize(mix(vBevel.xyz, vFace, smoothstep(wide * 0.5, wide + mix(0.22, 0.03, min(1.0, abs(vBevel.w) * 2.0)) * vSize, vCut.x)) + leaning * 0.5);

  #ifndef WOOD
  // Stains without an edge, green here and there. Moss lies on what faces up, more of it on the stacks out of reach of the spray.
  ink = mix(ink, ink * vec3(0.72, 0.88, 0.72), smoothstep(0.52, 0.76, textureLod(uBrush, across * vec2(0.17, 0.08) + vCut.w, 3.0).b) * 0.7);
  float moss = smoothstep(0.0, 0.02, textureLod(uBrush, vAt.xz * 0.07 + vAt.y * 0.04, 2.5).b + vFace.y * 0.3 - 0.93 + (rough - 0.5) * 0.03 + 0.3 * smoothstep(5.0, 9.0, vAt.y) * step(vBed, 0.0));
  ink = mix(ink, mix(${lin('#4c5a43')}, ${lin('#939a5c')}, smoothstep(0.35, 0.6, wash)), moss * 0.85);
  #endif

  // Black gathers where stones touch and thins out over a long way. It rises from the foot too.
  #ifdef WOOD
    float open = smoothstep(-0.1, 0.55, vCut.z) * mix(0.3, 1.0, smoothstep(-0.05, 0.22, vFoot)) * (1.0 - crack * 0.85); // lying down, all of it is near the ground
    ink *= mix(vec3(2.25, 1.98, 1.7), vec3(1.0), smoothstep(0.3, 0.6, t)); // and the sand lights it from below
  #else
    float open = smoothstep(0.3, 1.0, vCut.z) * mix(0.2, 1.0, smoothstep(-0.05, 0.75 * vSize, vFoot)) * (1.0 - crack * 0.85);
  #endif
  open = mix(open, max(open, 0.62), fresh); // a chip is a scar, not a hole
  vec3 deepest = vec3(0.02, 0.028, 0.05);
  #ifndef WOOD
  // The ground sends some light back up, in its own colour: heather, sand, or snow
  vec3 cover = textureLod(uCover, gridUv(vAt.xz), 0.0).rgb;
  float far = textureLod(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * vAt.xz * 0.0045, 2.0).b;
  float sandy = smoothstep(0.42, 0.55, cover.b) * smoothstep(0.1, 0.4, vBed);
  float snowed = uSnow * smoothstep(100.0, 108.0, vBed + (far - 0.5) * 52.0);
  deepest = mix(mix(vec3(0.17, 0.155, 0.17), vec3(0.34, 0.27, 0.23), smoothstep(0.3, 0.6, cover.b)), vec3(0.27, 0.34, 0.45), snowed);
  // Moss climbs a little way up from the grass
  float climb = smoothstep(0.42, 0.3, vFoot / vSize + (wash - 0.5) * 1.3 + (rough - 0.5) * 0.12) * (1.0 - smoothstep(0.2, 0.4, cover.b)) * smoothstep(0.7, 1.2, vBed) * (1.0 - snowed);
  ink = mix(ink, mix(${lin('#4a5139')}, ${lin('#7d8250')}, smoothstep(0.35, 0.65, t)), climb * 0.75);
  #endif
  ink *= mix(deepest, vec3(1.0), smoothstep(0.0, 1.0, open + (rough - 0.5) * 0.05));
  #ifndef WOOD
  if (snowed > 0.0) {
    // Snow lies on what faces up, and has drifted against the foot
    float lies = max(smoothstep(0.52, 0.58, vFace.y + leaning.y * 0.4 + (wash - 0.5) * 0.4 + (rough - 0.5) * 0.12), smoothstep(0.14, 0.08, vFoot / vSize + (slow - 0.5) * 0.5 + (rough - 0.5) * 0.08));
    ink = mix(ink, mix(${lin('#a3b5c6')}, ${lin('#f8f5ea')}, smoothstep(0.2, 0.55, tone)), lies * snowed);
  }
  #endif

  // Whatever stands in the sea is black and wet up to where the swell reaches, with weed below
  float sea = smoothstep(0.7, 0.2, vBed);
  if (sea > 0.0) {
    float level = vAt.y + (wash - 0.5) * 1.1 + (rough - 0.5) * 0.1;
    ink = mix(ink, ink * vec3(0.3, 0.34, 0.42), smoothstep(1.7, 1.1, level) * sea);
    ink = mix(ink, mix(${lin('#2a2f1e')}, ${lin('#6f6a30')}, smoothstep(0.45, 0.6, wash)), smoothstep(0.75, 0.6, level) * smoothstep(0.3, 0.0, vBed) * 0.85);
  }
  // Rain darkens it, and the sky lies on what faces up
  ink *= mix(vec3(1.0), vec3(0.46, 0.5, 0.56), uWet);
  float graze = 1.0 - max(dot(vFace, normalize(-vAirRay)), 0.0);
  totalEmissiveRadiance += uAir[0].rgb * uWet * open * smoothstep(0.25, 0.9, vFace.y) * (0.16 + 0.6 * graze * graze * graze);
  #ifndef WOOD
  if (sandy > 0.0) {
    // The wind has piled sand against it, here more and there less. It has the ink and the light of the beach, see GROUND_COLOR.
    float pile = 0.06 + 0.26 * smoothstep(0.36, 0.7, textureLod(uBrush, vAt.xz * 0.19 + 0.6, 2.0).b) + (rough - 0.5) * 0.07;
    float lies = smoothstep(pile + 0.01, pile - 0.05, vFoot) * sandy;
    float shore = vAt.y - vFoot; // as wet as the beach it was blown from
    vec3 sand = mix(${lin('#d6c09a')}, ${lin('#e4d3ae')}, slow);
    sand = mix(sand, ${lin('#a8937c')}, smoothstep(1.02, 0.94, shore) * 0.55);
    sand = mix(sand, ${lin('#7f7672')}, smoothstep(0.5, 0.36, shore) * 0.8);
    ink = mix(ink, sand * (1.0 - 0.16 * uWet) * vec3(0.52, 0.5, 0.55), lies); // under the dabs of createRocks
    inShade = mix(1.0, smoothstep(-0.05, 0.12, dot(vFace, uAir[2].xyz)), lies); // behind the stone it lies in its shadow, like the beach there
    bent = normalize(mix(bent, vec3(0.0, 1.0, 0.0), lies * 0.9));
  }
  #endif
  diffuseColor.rgb = ink * cloudShade(vAt.xz);`;
