import * as THREE from 'three';
import { clamp, lerp, smoothstep } from './noise.js';
import { CLOUD_GLSL, lin, paint, wind } from './paint.js';
import { BANK, pressLochs } from './lochs.js';
import { carveBurns } from './burns.js';
import roads from '../island/roads.json';
import heightUrl from '../island/height.bin?url';
import coverUrl from '../island/cover.webp';
import linesUrl from '../island/lines.webp';

// Lossay, baked by tools/island/build.py. One map unit is 5 m, and the map's (480, 360) is the origin.
const [NX, NZ] = roads.size;
export const CELL = roads.cell;
export const X0 = (-(NX - 1) * CELL) / 2;
export const Z0 = -1325;
const [LOW, HIGH] = roads.range;
const SPAN_X = (NX - 1) * CELL;
const SPAN_Z = 2650;
// Lazy beds: where a slope was dug in ridges for potatoes and barley, and nobody has lived since. Where, and how wide.
const BEDS = [[396, 344, 62], [309, 402, 66], [518, 452, 60]];
const LINE_RANGE = 16; // metres covered by the distance fields in lines.png
export const ROAD_HALF_WIDTH = 2.45;
// What stops you is what stands between the shin and the shoulder. Its outline is how far it reaches in each of these directions.
const [SHIN, SHOULDER] = [0.35, 1.5];
const WAYS = Array.from({ length: 24 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)]);
const PUDDLE = 0.66; // how low a dip has to be to keep its water in dry weather. Lower: more of them.

export const fromMap = (u, v) => [(u - 480) * 5, (v - 360) * 5];

// Reads one channel (blue) of a tiling picture the way a shader does with textureLod: u, v in tiles, lod: how many times it was halved
function tileOf(image) {
  const at = {};
  const read = (lod) => {
    const n = image.width >> lod;
    const ctx = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, 0, 0, n, n);
    return { n, px: ctx.getImageData(0, 0, n, n).data };
  };
  return (u, v, lod) => {
    const { n, px } = (at[lod] ||= read(lod));
    const wrap = (t) => ((t % n) + n) % n;
    const [x, y] = [u * n - 0.5, v * n - 0.5];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const c = (a, b) => px[(wrap(b) * n + wrap(a)) * 4 + 2] / 255;
    return lerp(lerp(c(i, j), c(i + 1, j), x - i), lerp(c(i, j + 1), c(i + 1, j + 1), x - i), y - j);
  };
}

async function pixels(url) {
  const blob = await (await fetch(url)).blob();
  // No colour management, these pixels are numbers
  const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  return ctx.getImageData(0, 0, bitmap.width, bitmap.height);
}

// 16-bit heights: row differences, all the high bytes and then all the low ones
async function readHeights() {
  const stream = (await fetch(heightUrl)).body.pipeThrough(new DecompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  const heights = new Float32Array(NX * NZ);
  for (let z = 0, i = 0; z < NZ; z++) {
    for (let x = 0, code = 0; x < NX; x++, i++) {
      code = (code + bytes[i] * 256 + bytes[i + heights.length]) & 0xffff;
      heights[i] = LOW + (code / 65535) * (HIGH - LOW);
    }
  }
  return heights;
}

function dataTexture(data, w, h, mipmaps = true) {
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = mipmaps;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export async function loadIsland() {
  const [heights, coverPx, linesPx] = await Promise.all([readHeights(), pixels(coverUrl), pixels(linesUrl)]);

  /* ---------- Heights ---------- */
  function getTerrainHeight(x, z) {
    const gx = clamp((x - X0) / CELL, 0, NX - 1.001);
    const gz = clamp((z - Z0) / CELL, 0, NZ - 1.001);
    const i = Math.floor(gz) * NX + Math.floor(gx);
    const fx = gx % 1;
    return lerp(lerp(heights[i], heights[i + 1], fx), lerp(heights[i + NX], heights[i + NX + 1], fx), gz % 1);
  }
  function getTerrainNormal(x, z) {
    const e = 2;
    return new THREE.Vector3(getTerrainHeight(x - e, z) - getTerrainHeight(x + e, z), 2 * e, getTerrainHeight(x, z - e) - getTerrainHeight(x, z + e)).normalize();
  }
  // Calls to(x, z, height) for every point of the grid within r, and takes the height it gives back
  function change(x, z, r, to) {
    for (let gz = Math.ceil((z - r - Z0) / CELL); gz <= (z + r - Z0) / CELL; gz++) {
      for (let gx = Math.ceil((x - r - X0) / CELL); gx <= (x + r - X0) / CELL; gx++) heights[gz * NX + gx] = to(X0 + gx * CELL, Z0 + gz * CELL, heights[gz * NX + gx]);
    }
  }
  const lochs = pressLochs(fromMap, getTerrainHeight, change);
  const burns = carveBurns(fromMap, getTerrainHeight, change);
  const inBounds = (x, z) => x > X0 + 30 && x < X0 + SPAN_X - 30 && z > Z0 + 30 && z < Z0 + SPAN_Z - 30;

  // rgb: slope and a shallow slice of the height, which is all the sea needs
  const relief = new Uint8Array(NX * NZ * 4);
  for (let z = 0; z < NZ; z++) {
    for (let x = 0; x < NX; x++) {
      const i = z * NX + x;
      const nx = heights[z * NX + Math.max(x - 1, 0)] - heights[z * NX + Math.min(x + 1, NX - 1)];
      const nz = heights[Math.max(z - 1, 0) * NX + x] - heights[Math.min(z + 1, NZ - 1) * NX + x];
      const k = 127 / Math.hypot(nx, 2 * CELL, nz);
      relief.set([128 + nx * k, 128 + nz * k, clamp((heights[i] + 12) / 16, 0, 1) * 255, 255], i * 4);
    }
  }
  const heightTexture = new THREE.DataTexture(heights, NX, NZ, THREE.RedFormat, THREE.FloatType);
  heightTexture.needsUpdate = true;
  const land = {
    uSpring: { value: 0 }, // see turf()
    uHeight: { value: heightTexture },
    uRelief: { value: dataTexture(relief, NX, NZ) },
    uCover: { value: dataTexture(coverPx.data, NX, NZ) },
    uLines: { value: dataTexture(linesPx.data, linesPx.width, linesPx.height) },
    // x, z, which way is down, metres
    uBeds: { value: BEDS.map(([u, v, r]) => { const [x, z] = fromMap(u, v); const n = getTerrainNormal(x, z); return new THREE.Vector4(x, z, Math.atan2(n.z, n.x), r); }) },
  };

  const texel = (image, x, z) => {
    const px = clamp(Math.floor(((x - X0) / SPAN_X) * image.width), 0, image.width - 1);
    const pz = clamp(Math.floor(((z - Z0) / SPAN_Z) * image.height), 0, image.height - 1);
    return (pz * image.width + px) * 4;
  };
  // What grows here, 0 to 1 each, and metres to the nearest footpath, up to 16
  function coverAt(x, z) {
    const i = texel(coverPx, x, z);
    const j = texel(linesPx, x, z);
    return { rock: coverPx.data[i] / 255, moor: coverPx.data[i + 1] / 255, sand: coverPx.data[i + 2] / 255, wood: linesPx.data[j + 2] / 255, path: (linesPx.data[j + 1] / 255) * LINE_RANGE };
  }

  // A planted tree kills the grass around it
  function dropNeedles(x, z) {
    for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) linesPx.data[texel(linesPx, x + dx, z + dz) + 2] = 255;
  }

  // Calls mark(index, distance) for every pixel of the lines around a point
  function within(x, z, r, mark) {
    const step = SPAN_X / linesPx.width;
    const [cx, cz] = [(x - X0) / step - 0.5, (z - Z0) / step - 0.5];
    for (let pz = Math.ceil(cz - r / step); pz <= cz + r / step; pz++) {
      for (let px = Math.ceil(cx - r / step); px <= cx + r / step; px++) mark((pz * linesPx.width + px) * 4, Math.hypot(px - cx, pz - cz) * step);
    }
  }
  // Nothing wild grows around a house: the fourth channel is 0 where somebody mows
  const mow = (x, z, r) => within(x, z, r, (i, d) => d < r && (linesPx.data[i + 3] = 0));
  // A path worn between two points, like those of the map. A bit wider than it should be, or it would fall between two pixels.
  function tread(x, z, to) {
    const n = Math.ceil(Math.hypot(to.x - x, to.z - z) * 2);
    for (let k = 0; k <= n; k++) within(lerp(x, to.x, k / n), lerp(z, to.z, k / n), 6, (i, d) => (linesPx.data[i + 1] = Math.min(linesPx.data[i + 1], ((d * 0.62) / LINE_RANGE) * 255)));
  }

  // Earth where nothing grows, the same brown as under the spruce: peat cuttings, the shores of a loch
  const bare = (x, z, r, much = 1) => within(x, z, r, (i, d) => (linesPx.data[i + 2] = Math.max(linesPx.data[i + 2], 255 * much * Math.min(1, (r - d) / 1.6))));
  for (const loch of lochs) {
    within(loch.x, loch.z, loch.r * loch.long * 1.4, (i) => {
      const at = i / 4;
      const off = (loch.across(X0 + ((at % linesPx.width) + 0.5) * (SPAN_X / linesPx.width), Z0 + (Math.floor(at / linesPx.width) + 0.5) * (SPAN_Z / linesPx.height)) - 1) * loch.r;
      if (off < 3) linesPx.data[i + 2] = Math.max(linesPx.data[i + 2], 255 * clamp((3 - off) / 2.4, 0, 1));
    });
  }

  /* ---------- Roads ---------- */
  const roadSamples = roads.x.map((x, i) => new THREE.Vector3(x, roads.y[i], roads.z[i]));
  const roadHalfWidths = roads.w;
  const roadTangents = roadSamples.map(() => new THREE.Vector3());
  const segments = [];
  for (const run of roads.runs) {
    run.forEach((id, k) => {
      const a = roadSamples[run[Math.max(k - 1, 0)]];
      const b = roadSamples[run[Math.min(k + 1, run.length - 1)]];
      if (roadTangents[id].lengthSq() === 0) roadTangents[id].subVectors(b, a).normalize();
      if (k) segments.push([run[k - 1], id]);
    });
  }
  const roadNormalsXZ = roadTangents.map((t) => new THREE.Vector3(-t.z, 0, t.x).normalize());
  const BUCKET = 30;
  const buckets = new Map();
  const key = (cx, cz) => cx * 4096 + cz;
  segments.forEach(([a], s) => {
    const cx = Math.floor(roadSamples[a].x / BUCKET);
    const cz = Math.floor(roadSamples[a].z / BUCKET);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const k = key(cx + dx, cz + dz);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(s);
      }
    }
  });

  function queryRoad(x, z) {
    const out = { dist: 999, width: ROAD_HALF_WIDTH, index: -1, lateral: 0 };
    let best = Infinity;
    for (const s of buckets.get(key(Math.floor(x / BUCKET), Math.floor(z / BUCKET))) || []) {
      const [i, j] = segments[s];
      const a = roadSamples[i];
      const b = roadSamples[j];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const t = clamp(((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz || 1), 0, 1);
      const dx = x - a.x - abx * t;
      const dz = z - a.z - abz * t;
      const d = dx * dx + dz * dz;
      if (d >= best) continue;
      best = d;
      out.width = lerp(roadHalfWidths[i], roadHalfWidths[j], t);
      out.index = i;
      out.lateral = dx * roadNormalsXZ[i].x + dz * roadNormalsXZ[i].z;
    }
    if (best < Infinity) out.dist = Math.sqrt(best);
    return out;
  }

  // Index of the road sample closest to a point of the map
  function roadNear(u, v) {
    const [x, z] = fromMap(u, v);
    let best = 0;
    let bestDist = Infinity;
    roadSamples.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestDist) [best, bestDist] = [i, d];
    });
    return best;
  }

  function getSurfaceType(x, z) {
    const rq = queryRoad(x, z);
    if (rq.dist <= rq.width + 0.4) return 'road';
    return coverAt(x, z).sand > 0.4 || isStrand(x, z) ? 'beach' : 'grass';
  }
  // The flat shore where the map has no sand: shingle, gravel and weed. The same words are in GROUND_COLOR.
  const isStrand = (x, z) => getTerrainHeight(x, z) < 2 && getTerrainNormal(x, z).y > 0.9 && coverAt(x, z).sand < 0.4;

  /* ---------- Water ---------- */
  const shallows = new Map(); // points of the burns, by squares of 8 m
  for (const line of burns) {
    for (const p of line) {
      if (p.dry) continue;
      const k = `${Math.floor(p.x / 8)},${Math.floor(p.z / 8)}`;
      if (!shallows.has(k)) shallows.set(k, []);
      shallows.get(k).push(p);
    }
  }
  // The point of a burn you stand in, if there is one. more: metres on each side
  function burnAt(x, z, more = 0) {
    const [i, j] = [Math.floor(x / 8), Math.floor(z / 8)];
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        for (const p of shallows.get(`${i + a},${j + b}`) || []) if (Math.hypot(x - p.x, z - p.z) < p.wide * 0.6 + more) return p;
      }
    }
    return null;
  }
  // How deep the water is over the ground, 0 on dry land. The sea without its waves.
  function depthAt(x, z) {
    const y = getTerrainHeight(x, z);
    if (y < 0) return -y;
    for (const l of lochs) if (y < l.level && l.across(x, z) < BANK) return l.level - y;
    return burnAt(x, z) ? 0.13 : 0;
  }
  // Puddles lie where the brush says. The shader reads the same picture (puddle in GROUND_COLOR).
  let still = null; // the brush is loaded after this
  function puddleAt(x, z) {
    if ((linesPx.data[texel(linesPx, x, z)] / 255) * LINE_RANGE > 2.4) return false; // the verge drinks it
    still ||= tileOf(wind.uBrush.value.image);
    return (1 - still(x * 0.043 + 0.1, z * 0.043 + 0.1, 1)) * 0.75 + (1 - still(z * 0.011, x * 0.011, 4)) * 0.25 > PUDDLE - 0.09 * wind.uWet.value;
  }
  // Where the shader lays snow in January (held in GROUND_COLOR), without its grain. A road is swept: ask for that first.
  function snowAt(x, z) {
    const y = getTerrainHeight(x, z);
    if (!wind.uSnow.value || y < 40) return false;
    still ||= tileOf(wind.uBrush.value.image);
    const far = still((0.6 * x + 0.8 * z) * 0.0045, (0.6 * z - 0.8 * x) * 0.0045, 3);
    const mid = still((0.8 * x - 0.6 * z) * 0.031, (0.6 * x + 0.8 * z) * 0.031, 3);
    return y + (far - 0.5) * 52 + (mid - 0.5) * 20 - smoothstep(0.16, 0.42, 1 - getTerrainNormal(x, z).y) * 46 > SNOWLINE + 2.5;
  }

  /* ---------- What nobody walks or drives through ---------- */
  // Circles { x, z, r }, boxes { x, z, w, d, turn } as wide as the thing itself, or outlines { x, z, r, hull }, see wrap().
  // low: you see over it. climb: how high it is, for whoever steps over. water: only the van minds. gone: it is not there today.
  const solids = [];
  const squares = new Map();
  const TILE = 16;
  // listed: false for walls and gates. There are hundreds of them, and only feet, wheels and the camera want to know.
  function block(s, listed = true) {
    if (s.w) {
      s.r ??= Math.hypot(s.w, s.d) / 2;
      [s.c, s.k] = [Math.cos(s.turn || 0), Math.sin(s.turn || 0)];
    }
    if (listed) solids.push(s);
    const reach = (s.w ? Math.hypot(s.w, s.d) / 2 : s.r) + 1.3;
    for (let i = Math.floor((s.x - reach) / TILE); i <= (s.x + reach) / TILE; i++) {
      for (let j = Math.floor((s.z - reach) / TILE); j <= (s.z + reach) / TILE; j++) {
        const k = i * 4096 + j;
        if (!squares.has(k)) squares.set(k, []);
        squares.get(k).push(s);
      }
    }
    return s;
  }
  // Metres from a point to the side of a solid, below 0 inside
  function offSolid(s, x, z) {
    const [dx, dz] = [x - s.x, z - s.z];
    if (s.hull) return s.hull.reduce((far, d, i) => Math.max(far, dx * WAYS[i][0] + dz * WAYS[i][1] - d), -Infinity);
    if (!s.w) return Math.hypot(dx, dz) - s.r;
    const [a, b] = [Math.abs(dx * s.c - dz * s.k) - s.w / 2, Math.abs(dx * s.k + dz * s.c) - s.d / 2];
    return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0);
  }
  // What stands closest, if it is less than pad (at most 1.2 m) from a point
  function blockedBy(x, z, pad, mind = () => true) {
    let best;
    for (const s of squares.get(Math.floor(x / TILE) * 4096 + Math.floor(z / TILE)) || []) {
      const off = s.gone ? Infinity : offSolid(s, x, z);
      if (off < pad && mind(s)) [best, pad] = [s, off];
    }
    return best;
  }

  // Makes solid whatever a drawing puts between the shin and the shoulder. Triangles that touch are one thing, and each thing gets its outline:
  // how far it reaches in 24 directions. shapes: geometries, set down by the matrix m. Returns the solids.
  function wrap(shapes, m = new THREE.Matrix4()) {
    const heaps = new Map(); // by squares of 25 cm
    const v = new THREE.Vector3();
    const corner = [0, 0, 0];
    const cut = new Float64Array(12); // x and z of both ends of each side of a triangle, as far as it lies in between
    for (const { attributes: { position }, index } of shapes) {
      const [xs, zs, up] = [0, 1, 2].map(() => new Float64Array(position.count));
      let top = 0;
      for (let i = 0; i < position.count; i++) {
        v.fromBufferAttribute(position, i).applyMatrix4(m);
        xs[i] = v.x;
        zs[i] = v.z;
        up[i] = v.y - standAt(v.x, v.z);
        if (up[i] > top) top = up[i];
      }
      if (top < SHIN) continue;
      for (let i = 0, n = index ? index.count : position.count; i < n; i += 3) {
        for (let k = 0; k < 3; k++) corner[k] = index ? index.getX(i + k) : i + k;
        const tall = Math.max(up[corner[0]], up[corner[1]], up[corner[2]]);
        if (tall < SHIN || Math.min(up[corner[0]], up[corner[1]], up[corner[2]]) > SHOULDER) continue;
        let ends = 0;
        for (let k = 0; k < 3; k++) {
          const a = corner[k];
          const b = corner[(k + 1) % 3];
          const ha = up[a];
          const hb = up[b];
          if (Math.max(ha, hb) < SHIN || Math.min(ha, hb) > SHOULDER) continue;
          for (let end = 0; end < 2; end++) {
            const t = ha === hb ? end : (clamp(end ? hb : ha, SHIN, SHOULDER) - ha) / (hb - ha);
            cut[ends++] = xs[a] + (xs[b] - xs[a]) * t;
            cut[ends++] = zs[a] + (zs[b] - zs[a]) * t;
          }
        }
        let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
        for (let e = 0; e < ends; e += 2) {
          x0 = Math.min(x0, cut[e]);
          x1 = Math.max(x1, cut[e]);
          z0 = Math.min(z0, cut[e + 1]);
          z1 = Math.max(z1, cut[e + 1]);
        }
        [x0, x1, z0, z1] = [Math.floor(x0 * 4) - 1, Math.floor(x1 * 4), Math.floor(z0 * 4) - 1, Math.floor(z1 * 4)];
        let heap = heaps.get(x0 * 65536 + z0) || { hull: new Float64Array(24).fill(-Infinity), squares: [], tall: 0 };
        for (let x = x0; x <= x1; x++) {
          for (let z = z0; z <= z1; z++) {
            const other = heaps.get(x * 65536 + z);
            if (!other || other === heap) continue;
            const [big, small] = other.squares.length > heap.squares.length ? [other, heap] : [heap, other];
            for (let k = 0; k < 24; k++) if (small.hull[k] > big.hull[k]) big.hull[k] = small.hull[k];
            for (const key of small.squares) heaps.set(key, big), big.squares.push(key);
            big.tall = Math.max(big.tall, small.tall);
            heap = big;
          }
        }
        for (let e = 0; e < ends; e += 2) {
          for (let k = 0; k < 24; k++) {
            const far = cut[e] * WAYS[k][0] + cut[e + 1] * WAYS[k][1];
            if (far > heap.hull[k]) heap.hull[k] = far;
          }
        }
        heap.tall = Math.max(heap.tall, tall);
        for (let x = x0; x <= x1; x++) {
          for (let z = z0; z <= z1; z++) {
            const key = x * 65536 + z;
            if (heaps.get(key) !== heap) heaps.set(key, heap), heap.squares.push(key);
          }
        }
      }
    }
    return [...new Set(heaps.values())].map(({ hull: far, tall }) => {
      const [x, z] = [(far[0] - far[12]) / 2, (far[6] - far[18]) / 2]; // the middle, between what is farthest on each side
      const hull = WAYS.map(([a, b], k) => Math.max(0.03, far[k] - x * a - z * b));
      return block({ x, z, hull, r: Math.max(...hull), low: tall < 1.6 }, false);
    });
  }

  /* ---------- What you stand on that is not the land ---------- */
  // { x, z, w, d, turn }, and y, how high it is, or up(a, b), how high over the land. on: what boots hear there.
  const floors = new Map(); // by the same squares as the solids
  function raise(f) {
    const [r, made] = [Math.hypot(f.w, f.d) / 2, { on: 'wood', ...f, c: Math.cos(f.turn), k: Math.sin(f.turn) }];
    for (let i = Math.floor((f.x - r) / TILE); i <= (f.x + r) / TILE; i++) {
      for (let j = Math.floor((f.z - r) / TILE); j <= (f.z + r) / TILE; j++) {
        const key = i * 4096 + j;
        if (!floors.has(key)) floors.set(key, []);
        floors.get(key).push(made);
      }
    }
  }
  function floorAt(x, z) {
    let best = null;
    const here = floors.get(Math.floor(x / TILE) * 4096 + Math.floor(z / TILE));
    if (!here) return best;
    for (const f of here) {
      const [dx, dz] = [x - f.x, z - f.z];
      const [a, b] = [dx * f.c - dz * f.k, dx * f.k + dz * f.c];
      if (Math.abs(a) > f.w / 2 || Math.abs(b) > f.d / 2) continue;
      const land = getTerrainHeight(x, z);
      const y = f.up ? land + f.up(a, b) : f.y;
      if (y > land + 0.02 && !(best?.y > y)) best = { y, on: f.on };
    }
    return best;
  }
  // Where feet and wheels go
  const standAt = (x, z) => floorAt(x, z)?.y ?? getTerrainHeight(x, z);

  // Where two roads meet
  const seen = new Set();
  const crossings = roads.runs.flatMap((run) => [...new Set(run)].filter((id) => seen.has(id) || !seen.add(id))).map((id) => roadSamples[id]);
  land.uLane = { value: laneTexture(segments, roadSamples, crossings, linesPx.width, linesPx.height) };

  const loop = roads.loop.map((i) => roadSamples[i]);
  return {
    land,
    mesh: createGround(land),
    solids,
    block,
    offSolid,
    blockedBy,
    wrap,
    raise,
    floorAt,
    standAt,
    isStrand,
    depthAt,
    burnAt,
    puddleAt,
    snowAt,
    burns,
    getTerrainHeight,
    getTerrainNormal,
    getSurfaceType,
    inBounds,
    coverAt,
    dropNeedles,
    mow,
    tread,
    bare,
    lochs,
    queryRoad,
    roadNear,
    roadRuns: roads.runs,
    roadSamples,
    roadTangents,
    roadNormalsXZ,
    roadHalfWidths,
    passingPlaces: roads.bays,
    loop, // the round the post van drives
  };
}

// r: which side of the road's middle, in metres, so a line can be drawn down the crown. g: 1 where the road runs along x. b: metres to the nearest crossing.
function laneTexture(segments, samples, crossings, w, h) {
  const REACH = 14;
  const lane = new Uint16Array(w * h * 4).fill(THREE.DataUtils.toHalfFloat(REACH));
  const best = new Float32Array(w * h).fill(REACH * REACH);
  const step = SPAN_X / w;
  for (const [i, j] of segments) {
    const [a, b] = [samples[i], samples[j]];
    const [ux, uz] = [b.x - a.x, b.z - a.z];
    const len = Math.hypot(ux, uz) || 1;
    const cx = Math.floor((a.x - X0) / step);
    const cz = Math.floor((a.z - Z0) / step);
    for (let pz = Math.max(0, cz - 8); pz <= Math.min(h - 1, cz + 8); pz++) {
      for (let px = Math.max(0, cx - 8); px <= Math.min(w - 1, cx + 8); px++) {
        const [dx, dz] = [X0 + (px + 0.5) * step - a.x, Z0 + (pz + 0.5) * step - a.z];
        const t = clamp((dx * ux + dz * uz) / (len * len), 0, 1);
        const d = (dx - ux * t) ** 2 + (dz - uz * t) ** 2;
        const k = pz * w + px;
        if (d >= best[k]) continue;
        best[k] = d;
        lane[k * 4] = THREE.DataUtils.toHalfFloat((dz * ux - dx * uz) / len);
        lane[k * 4 + 1] = THREE.DataUtils.toHalfFloat((ux / len) ** 2);
      }
    }
  }
  for (const { x, z } of crossings) {
    for (let pz = Math.floor((z - Z0 - REACH) / step); pz * step < z - Z0 + REACH; pz++) {
      for (let px = Math.floor((x - X0 - REACH) / step); px * step < x - X0 + REACH; px++) {
        const k = (pz * w + px) * 4 + 2;
        const d = Math.hypot(X0 + (px + 0.5) * step - x, Z0 + (pz + 0.5) * step - z);
        lane[k] = Math.min(lane[k], THREE.DataUtils.toHalfFloat(d)); // positive half floats sort like whole numbers
      }
    }
  }
  const tex = new THREE.DataTexture(lane, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/* ---------- Shared by everything that stands on the ground ---------- */
const SNOWLINE = 102; // metres, more or less
export const LAND_GLSL = /* glsl */ `
  uniform float uSpring;
  uniform highp sampler2D uHeight;
  uniform sampler2D uRelief, uCover, uLines, uLane, uBrush, uStrokes, uFacets;
  const vec2 LAND_0 = vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)});
  const vec2 LAND_SPAN = vec2(${SPAN_X.toFixed(1)}, ${SPAN_Z.toFixed(1)});
  const ivec2 LAND_MAX = ivec2(${NX - 1}, ${NZ - 1});
  float heightTexel(ivec2 i) { return texelFetch(uHeight, clamp(i, ivec2(0), LAND_MAX), 0).r; }
  float landHeight(vec2 p) {
    vec2 g = (p - LAND_0) / ${CELL.toFixed(1)};
    ivec2 i = ivec2(floor(g));
    vec2 f = fract(g);
    return mix(mix(heightTexel(i), heightTexel(i + ivec2(1, 0)), f.x), mix(heightTexel(i + ivec2(0, 1)), heightTexel(i + ivec2(1, 1)), f.x), f.y);
  }
  // Texel centres sit on the grid points
  vec2 gridUv(vec2 p) { return ((p - LAND_0) / ${CELL.toFixed(1)} + 0.5) / vec2(${NX}.0, ${NZ}.0); }
  vec3 landNormal(vec4 relief) { vec2 n = relief.xy * 2.0 - 1.0; return normalize(vec3(n.x, sqrt(max(0.02, 1.0 - dot(n, n))), n.y)); }
  vec2 landLines(vec4 lines) { return lines.xy * ${LINE_RANGE.toFixed(1)}; }
  vec2 linesUv(vec2 p) { return (p - LAND_0) / LAND_SPAN; }
  // 1 where a puddle lies. Without the crumbs of GROUND_COLOR along its rim.
  float puddleAt(vec2 p, float wet) {
    float low = (1.0 - textureLod(uBrush, p * 0.043 + 0.1, 1.0).b) * 0.75 + (1.0 - textureLod(uBrush, p.yx * 0.011, 4.0).b) * 0.25;
    return smoothstep(0.012, 0.0, ${PUDDLE.toFixed(3)} - 0.09 * wet - low) * smoothstep(2.6, 2.3, landLines(textureLod(uLines, linesUv(p), 0.0)).x);
  }

  // Four inks, printed one over the other. t runs from the darkest to the palest. rough: grain, 0 to 1, eats into the edges.
  vec3 four(vec3 a, vec3 b, vec3 c, vec3 d, float t, float rough) {
    t += (rough - 0.5) * 0.16;
    return mix(mix(a, b, smoothstep(0.16, 0.26, t)), mix(c, d, smoothstep(0.7, 0.8, t)), smoothstep(0.42, 0.52, t));
  }
  vec3 four(vec3 a, vec3 b, vec3 c, vec3 d, float t) { return four(a, b, c, d, t, 0.5); }
  // Big shapes of colour, wider than a field: 0 is wet and green, 1 bleached
  float bleach(vec2 p) { return smoothstep(0.34, 0.66, textureLod(uBrush, p * 0.0037 + 0.2, 4.0).b); }
  // Meadow by the sea and around houses, moor above, and the straw that bleaches both
  vec3 turf(float moor, float dry, float tone, float rough) {
    // In spring the straw goes back into the ground, and green comes up through the rust of the moor
    dry *= 1.0 - 0.45 * uSpring;
    moor *= 1.0 - 0.32 * uSpring;
    vec3 meadow = mix(
      four(${lin('#33504a')}, ${lin('#4f6e4c')}, ${lin('#77894e')}, ${lin('#a9a964')}, tone, rough),
      four(${lin('#4c5140')}, ${lin('#76753f')}, ${lin('#a4964f')}, ${lin('#cdb872')}, tone, rough), dry);
    vec3 heath = mix(
      four(${lin('#303846')}, ${lin('#5a4442')}, ${lin('#8a5a42')}, ${lin('#b28a5a')}, tone, rough),
      four(${lin('#46434c')}, ${lin('#7a5644')}, ${lin('#ab8049')}, ${lin('#d3b271')}, tone, rough), dry);
    return mix(meadow * mix(vec3(1.0), vec3(1.04, 1.12, 0.84), uSpring), heath, moor);
  }
  // Stone. t: 0 turns its back to the light, 1 looks at it. Calm on either side, one jump in the middle, and only there does the crayon show.
  vec3 stoneInk(float t, float rough) {
    vec3 shade = mix(${lin('#3a4d5a')}, ${lin('#c0c9bb')}, clamp(t * 2.4, 0.0, 1.0));
    vec3 light = mix(${lin('#a39d94')}, ${lin('#f7f6f2')}, smoothstep(0.5, 0.92, t));
    return mix(shade, light, smoothstep(-0.02, 0.02, t - 0.5 + (rough - 0.5) * 0.07));
  }
  // How much a side looks at the light: the sun and the sky over it, or in the shade what the sky sends from the other side.
  // A side is on one side of the jump or on the other, so it stays in one ink. own: a little lighter or darker than its neighbours, around 0.
  float towards(vec3 face, vec3 sun, float own) {
    float t = 0.42 * dot(face, normalize(sun + vec3(0.0, 0.8, 0.0))) + own - 0.03;
    return t > 0.0 ? 0.5 + max(t, 0.09) : 0.41 * smoothstep(-0.75, 0.75, dot(face, normalize(vec3(sun.z - sun.x * 0.6, 0.7, -sun.x - sun.z * 0.6))) + own * 2.0);
  }
  // A carved surface: xy how the plane leans, z its edges, pale on a ridge and dark in a crack, around 0
  vec3 facet(vec2 q) { return texture2D(uFacets, q).rgb - 0.5; }`;

// The road, for the ground and for the water that stands on it (puddles.js)
export const PUDDLES_NEAR = 'smoothstep(180.0, 130.0, away)'; // where puddles.js draws them. Further off they are one pale ink.
export const ROAD_GLSL = /* glsl */ `
  // far: metres to the middle of the road. x: the same with a sign for the side, y: with an edge that wanders, z: 1 in the tracks of the wheels.
  // lane: see laneTexture(). worn: strokes that run along it.
  vec3 roadAt(vec2 p, float far, float slow, float rough, out vec3 lane, out vec3 worn) {
    lane = texture2D(uLane, linesUv(p)).rgb;
    // Where two roads meet the sign flips: there, fall back on the plain distance
    float side = abs(lane.x) < far - 1.3 ? far : lane.x;
    float along = lane.y > 0.5 ? p.x : p.y;
    side += (slow - 0.5) * 1.2;
    worn = texture2D(uStrokes, vec2(along * 0.045, side * 0.1)).rgb;
    return vec3(side, far + (worn.r - 0.5) * 0.5 + (slow - 0.5) * 0.9 + (rough - 0.5) * 0.3, smoothstep(0.42, 0.26, abs(abs(side) - 0.9) + (rough - 0.5) * 0.12));
  }
  // How far the water is from filling a hollow, 0 and below where it stands, and how wide its rim is: about a pixel, or it turns into steps
  vec2 dryAt(vec2 p, float track, float slow, float rough) {
    float low = (1.0 - textureLod(uBrush, p * 0.043 + 0.1, 1.0).b) * 0.75 + (1.0 - slow) * 0.25 + track * 0.045;
    float rim = clamp(fwidth(low) * 1.6, 0.012, 0.08);
    return vec2(${PUDDLE.toFixed(3)} - 0.09 * uWet - low - (rough - 0.5) * 0.02 * smoothstep(0.04, 0.012, rim), rim);
  }`;

/* ---------- Ground: nested grids that follow the camera, each twice as coarse as the last ---------- */
function createGround(land) {
  const N = 160;
  const LEVELS = 5;
  const pos = [];
  const index = [];
  for (let level = 0; level < LEVELS; level++) {
    const hole = level ? N / 4 - 2 : 0;
    const base = pos.length / 3;
    for (let z = 0; z <= N; z++) for (let x = 0; x <= N; x++) pos.push(x - N / 2, level, z - N / 2);
    for (let z = 0; z < N; z++) {
      for (let x = 0; x < N; x++) {
        const inside = Math.max(Math.abs(x + 0.5 - N / 2), Math.abs(z + 0.5 - N / 2)) < hole;
        if (inside) continue;
        const a = base + z * (N + 1) + x;
        index.push(a, a + N + 1, a + N + 2, a, a + N + 2, a + 1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(index);

  const mat = paint({}, { brushed: false });
  mat.defines.CRAYON = 'grit';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind, land);
    shader.vertexShader = `varying vec3 vLand;\n${LAND_GLSL}\n${shader.vertexShader}`
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `
        float cell = ${CELL.toFixed(1)} * exp2(position.y);
        // Grid lines fall on the height samples
        const vec2 OFF = vec2(${((X0 % CELL) + CELL) % CELL}.0, ${((Z0 % CELL) + CELL) % CELL}.0);
        vec2 eye = cameraPosition.xz - OFF;
        vec2 xz = floor(eye / (2.0 * cell) + 0.5) * 2.0 * cell + OFF + position.xz * cell;
        ivec2 g = ivec2(round((xz - LAND_0) / ${CELL.toFixed(1)}));
        int stride = int(exp2(position.y) + 0.5);
        float y = heightTexel(g);
        // Near its rim a grid takes the shape of the coarser one, so they meet without a crack
        ivec2 odd = ivec2(mod(abs(position.xz), 2.0) + 0.5) * stride;
        float rim = max(abs(position.x), abs(position.z)) / ${(N / 2).toFixed(1)};
        y = mix(y, 0.5 * (heightTexel(g - odd) + heightTexel(g + odd)), smoothstep(0.78, 0.94, rim));
        // Where a finer grid lies on top, get out of its way
        if (position.y > 0.5) {
          vec2 inner = floor(eye / cell + 0.5) * cell + OFF;
          vec2 d = abs(xz - inner) / (${(N / 4).toFixed(1)} * cell);
          if (max(d.x, d.y) < 0.97) y -= cell * 0.6;
        }
        vec3 transformed = vec3(xz.x, y, xz.y);
        vLand = transformed;`
      );
    shader.fragmentShader = `varying vec3 vLand;\nuniform float uSnow;\nuniform vec4 uBeds[${BEDS.length}];\n${LAND_GLSL}\n${CLOUD_GLSL}\n${ROAD_GLSL}\n${SEABED}\n${shader.fragmentShader}`
      .replace('void main() {', `${STRAND}\nvoid main() {`) // after the air, which it reads
      .replace('#include <color_fragment>', GROUND_COLOR)
      .replace(
        '#include <normal_fragment_begin>',
        /* glsl */ `
        // Each plane takes the light its own way
        vec3 normal = normalize((viewMatrix * vec4(normalize(n + lean), 0.0)).xyz);
        vec3 nonPerturbedNormal = normal;`
      );
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'ground';
  mesh.renderOrder = 1; // the dearest shader, drawn once everything standing on it has hidden its share
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// Bottom of the sea: pale sand, slabs, and weed. The water in front of it is in render/air.js
const SEABED = /* glsl */ `
  vec3 seabed(vec2 p, float y, vec3 mid, vec3 far, float slow, float eaten, float rough, float sand) {
    vec3 slab = facet(p * 0.045);
    vec3 bed = stoneInk(0.6 + slab.x * 0.5 + (mid.b - 0.5) * 0.6, rough) * (1.0 + slab.z * 0.8);
    bed = mix(bed, mix(${lin('#7f7672')}, ${lin('#ccd0c0')}, smoothstep(-0.08, -0.45, y)), max(smoothstep(0.42, 0.5, sand + eaten * 0.2), smoothstep(0.46, 0.5, far.b * 0.5 + slow * 0.5 + eaten * 0.2)));
    vec3 weed = mix(${lin('#2c3b34')}, ${lin('#5c6a3a')}, smoothstep(0.62, 0.8, mid.b));
    return mix(bed, weed, smoothstep(0.53, 0.56, mid.b * 0.6 + slow * 0.4 + eaten * 0.25) * smoothstep(-0.5, -1.4, y));
  }`;

// The flat shore: shell sand and gravel, with stones that the sea has sorted into bars
const STRAND = /* glsl */ `
  // The nearest of the stones that lie on a jittered grid. xy: from its middle, z: room to the next one, w: a number of its own
  vec4 cobble(vec2 p) {
    vec2 i = floor(p), f = p - i, to = vec2(0.0), id = i;
    float best = 9.0, next = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(x, y);
      float h = pHash(i + g + 17.0);
      vec2 d = f - g - 0.5 - (vec2(h, fract(h * 57.3)) - 0.5) * 0.7;
      float turn = h * 40.0, far = length(mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * d * vec2(0.84, 1.2));
      if (far < best) { next = best; best = far; to = d; id = i + g; } else next = min(next, far);
    }
    return vec4(to, next - best, pHash(id + 3.0));
  }
  // One bed of stones: rgb their ink, a: 0 in the gaps
  vec4 stones(vec2 p, float size, float wet, float rough) {
    vec4 c = cobble(p / size);
    float own = fract(c.w * 91.7);
    vec3 ink = c.w < 0.34 ? ${lin('#8d959c')} : c.w < 0.56 ? ${lin('#b9b2a5')} : c.w < 0.72 ? ${lin('#6b7078')} : c.w < 0.84 ? ${lin('#a08079')} : c.w < 0.94 ? ${lin('#dcd6c6')} : ${lin('#566258')};
    // Two planes: one looks at the light
    float face = dot(normalize(c.xy + 1e-4), normalize(uAir[2].xz)) * length(c.xy) * 2.2 + (own - 0.5) * 0.5;
    ink *= mix(0.68, 1.16, smoothstep(-0.06, 0.06, face + (rough - 0.5) * 0.12));
    return vec4(ink * mix(1.0, 0.66, wet), smoothstep(0.05, 0.2, c.z));
  }
  vec3 strand(vec2 p, float y, vec3 mid, vec3 far, float slow, float rough, float eaten, vec2 chip, float closeUp, float away) {
    float wet = smoothstep(1.0, 0.45, y + (slow - 0.5) * 0.6);
    // Shell sand and grit, paler where it is dry
    vec3 sand = four(${lin('#8f877e')}, ${lin('#ada294')}, ${lin('#c6bba4')}, ${lin('#ddd2b8')}, 0.5 + (far.b - 0.5) * 0.9 + (mid.b - 0.5) * 0.7, rough);
    sand = mix(sand, sand * vec3(0.66, 0.7, 0.76), wet);
    // Bars run along the water, with the big stones at the top
    float bar = mid.b * 0.42 + slow * 0.4 + texture2D(uBrush, p * 0.075).b * 0.18 + 0.16 * smoothstep(1.2, 1.9, y) + eaten * 0.12;
    float near = smoothstep(90.0, 34.0, away);
    vec3 grey = mix(${lin('#7c838a')}, ${lin('#a39d92')}, smoothstep(0.4, 0.6, texture2D(uBrush, p * 0.21).b)) * mix(1.0, 0.68, wet); // from afar they are one tone
    vec4 small = near > 0.0 ? stones(p, 0.17, wet, rough) : vec4(grey, 1.0);
    vec4 big = near > 0.0 ? stones(p.yx + 3.7, 0.46, wet, rough) : vec4(grey, 1.0);
    vec3 gap = mix(${lin('#5d5a58')}, ${lin('#34363e')}, wet);
    vec3 shingle = mix(gap, small.rgb, small.a);
    float large = smoothstep(0.53, 0.57, bar) * big.a;
    shingle = mix(shingle, big.rgb, large);
    shingle = mix(grey, shingle, near);
    vec3 c = mix(sand, shingle, smoothstep(0.44, 0.49, bar + (small.a - 0.5) * 0.05 * near));
    // Single stones on the sand
    c = mix(c, small.rgb, small.a * step(0.86, fract(small.r * 733.1)) * near * smoothstep(0.36, 0.44, bar));
    // Weed holds on to what does not move, below the half tide
    vec2 q = p + (texture2D(uBrush, p * 0.05).rb - 0.5) * 5.0; // the straps lie the way the last wave left them
    vec2 strap = vec2(texture2D(uStrokes, q * vec2(0.55, 0.9)).r, texture2D(uStrokes, q.yx * vec2(1.1, 0.6) + 0.4).g);
    float weed = smoothstep(0.6, 0.66, mid.b * 0.5 + (1.0 - slow) * 0.36 + eaten * 0.3 + (strap.x - 0.5) * 0.24 + 0.13 * smoothstep(0.9, 0.2, y)) * smoothstep(1.1, 0.75, y);
    vec3 frond = mix(${lin('#29292a')}, ${lin('#4e4a30')}, smoothstep(0.42, 0.6, strap.x));
    frond = mix(frond, ${lin('#7d7545')}, smoothstep(0.66, 0.78, strap.y) * 0.8);
    return mix(c, frond, weed * 0.94);
  }`;

const GROUND_COLOR = /* glsl */ `
  vec2 p = vLand.xz;
  float away = length(vViewPosition);
  vec3 cover = texture2D(uCover, gridUv(p)).rgb;
  vec3 linesHere = texture2D(uLines, linesUv(p)).rgb;
  vec2 lines = linesHere.xy * ${LINE_RANGE.toFixed(1)};
  vec3 n = landNormal(texture2D(uRelief, gridUv(p)));
  vec3 mid = texture2D(uBrush, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.031).rgb;
  vec3 far = texture2D(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * p * 0.0045).rgb;
  float slow = textureLod(uBrush, p.yx * 0.011, 4.0).b;
  float steep = 1.0 - n.y;
  float closeUp = smoothstep(70.0, 15.0, away);
  float rough = grainAt(vLand, n, away);
  float grit = rough; // for the light
  float eaten = (rough - 0.5) * 0.3 + (mid.g - 0.5) * 0.3; // how borders between two inks are broken up
  // Under water the short way out: one look at the shadow, and none of what follows
  if (vLand.y < -0.12) {
    crayon = rough;
    vec3 coord = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
    float open = max(coord.x, coord.y) < 1.0 && min(coord.x, coord.y) > 0.0 ? texture2DCompare(directionalShadowMap[0], coord.xy, coord.z - 0.0006) : 1.0;
    vec3 up = normalize((viewMatrix * vec4(n, 0.0)).xyz);
    vec3 lit = getGradientIrradiance(up, directionalLights[0].direction) * directionalLights[0].color * inked(mix(0.32, 1.0, open)) + getHemisphereLightIrradiance(hemisphereLights[0], up);
    gl_FragColor = vec4(throughAir(seabed(p, vLand.y, mid, far, slow, eaten, rough, cover.b) * cloudShade(p) * lit * RECIPROCAL_PI, vAirRay), 1.0);
    #include <colorspace_fragment>
    return;
  }
  float tuft = texture2D(uBrush, p * 0.34).r - 0.5; // a few blades, pale ones first
  tuft *= tuft > 0.0 ? 0.34 : 0.14;
  vec2 chip = vec2(texture2D(uStrokes, p * 0.31).b, texture2D(uStrokes, p.yx * 0.23 + 0.3).b) * closeUp;

  // The land is cut in wide planes that follow its shape
  vec3 plane = facet(p * 0.011) * 0.5 + facet(p.yx * 0.0031 + 0.4) * 0.6;
  float moor = smoothstep(0.38, 0.52, cover.g + (mid.b - 0.5) * 0.5 + (far.b - 0.5) * 0.5 + eaten * 0.5);
  float tone = 0.45 + (far.b - 0.5) * 1.0 + (mid.b - 0.5) * 0.5 + (far.g - 0.5) * 0.14 + dot(plane.xy, vec2(-0.35, -0.2)) + tuft * closeUp;
  vec3 ground = turf(moor, bleach(p), tone, rough);
  // Dead bracken on the slopes
  float slope = smoothstep(0.54, 0.6, far.b * 0.6 + mid.b * 0.4 + eaten * 0.25) * (1.0 - moor) * smoothstep(0.02, 0.08, steep);
  ground = mix(ground, four(${lin('#4a3340')}, ${lin('#734739')}, ${lin('#9c6a44')}, ${lin('#c29a62')}, tone, rough), slope * (0.8 - 0.35 * uSpring));
  ground *= 1.0 + plane.z * 0.5 * smoothstep(700.0, 60.0, away);
  ground *= 1.0 + gustAt(p) * 0.3 * (0.4 + uWind);

  // Under the spruce nothing grows, the floor is needles
  float needles = smoothstep(0.42, 0.58, linesHere.b + eaten * 0.5);
  float broad = needles > 0.0 || lines.x < 7.0 ? textureLod(uBrush, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.031, 3.5).b : 0.5; // mid.b without its scales
  if (needles > 0.0) {
    // They lie every way, a few pale ones on top. None in the dark planes, which they would speckle.
    float fallen = texture2D(uBrush, mat2(0.5, 0.87, -0.87, 0.5) * p * 1.15).r + texture2D(uBrush, mat2(0.26, -0.97, 0.97, 0.26) * p * 1.4 + 0.3).r - 1.0;
    vec3 litter = four(${lin('#2c2f3a')}, ${lin('#523a3c')}, ${lin('#754f3f')}, ${lin('#967455')}, 0.35 + (broad - 0.5) + fallen * 0.22 * closeUp, mix(0.5, rough, 0.4));
    litter = mix(litter, ${lin('#a07a50')}, smoothstep(0.28, 0.5, fallen) * smoothstep(0.33, 0.45, broad) * closeUp * 0.42);
    grit = mix(grit, 0.5, needles * 0.6);
    ground = mix(ground, litter, needles);
  }

  // Rock wherever it is too steep for anything else, cut in the same planes, only sharper
  vec3 lean = vec3(plane.x, 0.0, plane.y) * 0.4;
  float isRock = smoothstep(0.252, 0.266, steep + (cover.r - 0.35) * 0.16 + eaten * 0.14);
  if (isRock > 0.0) {
    // Below the cliff the ledges come every ten metres. Grass has closed over most of them, and left a few outcrops.
    // The cliff itself keeps all its rock, up to its rim: there the slope is read a little further down.
    vec3 whole = landNormal(textureLod(uRelief, gridUv(p), 3.0));
    vec2 down = normalize(whole.xz + 1e-4);
    float sheer = 1.0 - min(whole.y, min(landNormal(textureLod(uRelief, gridUv(p + down * 16.0), 2.0)).y, landNormal(textureLod(uRelief, gridUv(p + down * 34.0), 2.0)).y));
    float outcrop = textureLod(uBrush, p * vec2(0.0052, 0.0061) + 0.37, 3.0).b + (mid.b - 0.5) * 0.2 + eaten * 0.12;
    isRock *= max(smoothstep(0.17, 0.21, sheer), smoothstep(0.5, 0.54, outcrop));
  }
  if (isRock > 0.0) {
    // The cliff unrolled: metres along it, and up. Which way it runs comes from the shape of the whole hill, and it turns at a black corner.
    vec3 hill = landNormal(textureLod(uRelief, gridUv(p), 3.0));
    vec2 broad = abs(hill.xz);
    bool alongX = broad.y > broad.x;
    vec2 q = vec2(alongX ? p.x : p.y, vLand.y);
    vec3 ahead = alongX ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
    // Cut in a few planes, some of them broken smaller, and gathered in great blocks that each turn their own way
    float lod = max(log2(sqrt(length(dFdx(vLand)) * length(dFdy(vLand))) * 6.0), 1.5); // by hand: at a corner the jump would blur it
    vec3 cut = textureLod(uFacets, q * vec2(0.0078, 0.0046) + (alongX ? 0.0 : 0.43), lod).rgb - 0.5;
    vec3 chipped = (textureLod(uFacets, q * vec2(0.031, 0.024) + 0.2, lod + 2.0).rgb - 0.5) * smoothstep(160.0, 40.0, away);
    float row = q.x / 34.0 + cut.x * 0.6 + q.y * 0.004;
    float id = pHash(vec2(floor(row), alongX ? 3.0 : 8.0));
    float gap = min(fract(row), 1.0 - fract(row)) * 34.0; // metres to the crack between two blocks. It comes and goes.
    gap = min(gap + 14.0 * smoothstep(0.42, 0.66, textureLod(uBrush, vec2(id, q.y * 0.006), 3.0).b), 60.0 * abs(broad.x - broad.y) / (broad.x + broad.y + 1e-3));
    vec2 turn = cut.xy * 2.6 + chipped.xy * 0.7 + vec2((id - 0.5) * 1.6, 0.0);
    vec3 look = normalize(mix(n, hill, 0.75) + ahead * turn.x + vec3(0.0, turn.y, 0.0)); // from the hill, so that a block does not change its mind half way
    float side = towards(look, uAir[2].xyz, (id - 0.5) * 0.34 + cut.x * 0.42 - 0.1);
    float worn = textureLod(uBrush, q * vec2(0.021, 0.013), 2.0).b - 0.5;
    vec3 rock = stoneInk(side + worn * 0.3, rough) * 0.76;
    rock = mix(rock, rock * vec3(0.72, 0.88, 0.72), smoothstep(0.5, 0.74, textureLod(uBrush, q * vec2(0.03, 0.012) + 0.3, 3.0).b) * 0.8);
    // Pale where a lit plane has an edge, black in the cracks, and the black thins out over a few metres. Both come and go.
    float edge = cut.z + chipped.z * 0.35;
    rock = mix(rock, ${lin('#fffaf0')}, smoothstep(0.36, 0.46, edge + worn * 0.3) * smoothstep(0.6, 0.75, side) * 0.6);
    float thin = alongX ? fwidth(p.x) : fwidth(p.y); // seen from the side a crack is less than a pixel wide
    float tight = min(mix(1.0, smoothstep(0.1, 0.5 + id + thin, gap), 0.4 * smoothstep(2.0, 0.5, thin)) * (0.4 + 0.6 * smoothstep(-thin, 9.0, gap)), (0.5 + 0.5 * smoothstep(-0.48, -0.36, edge + worn * 0.4)) * (1.0 + min(edge, 0.0)));
    rock *= mix(vec3(0.03, 0.04, 0.065), vec3(1.0), tight);
    // Moss lies on the ledges
    float ledge = smoothstep(0.0, 0.03, look.y * 0.55 + n.y * 0.5 + (textureLod(uBrush, p * 0.05, 2.0).b - 0.5) * 0.7 + (textureLod(uBrush, p * 0.0055 + 0.3, 3.0).b - 0.5) * 0.9 - 0.95 + (rough - 0.5) * 0.05); // whole faces of it stay bare
    rock = mix(rock, mix(${lin('#3f5240')}, ${lin('#8b9455')}, smoothstep(0.42, 0.58, side)), ledge * 0.9);
    rock *= mix(vec3(1.0), vec3(0.46, 0.5, 0.56), uWet);
    ground = mix(ground, rock, isRock * (1.0 - needles));
    grit = mix(rough, 0.5, isRock * 0.75);
    lean = mix(lean, ahead * turn.x + vec3(0.0, turn.y, 0.0), isRock);
  }

  // Lazy beds are only a shape in the ground: the low sun finds them, and flat light loses them
  for (int i = 0; i < ${BEDS.length}; i++) {
    vec2 d = p - uBeds[i].xy;
    float inside = smoothstep(1.0, 0.8, length(d) / uBeds[i].w + (slow - 0.5) * 0.9) * smoothstep(300.0, 90.0, away) * smoothstep(5.0, 10.0, lines.x) * (1.0 - isRock);
    if (inside <= 0.0) continue;
    vec2 down = vec2(cos(uBeds[i].z), sin(uBeds[i].z)), side = vec2(-down.y, down.x);
    float field = dot(d, down) / 31.0 + (slow - 0.5) * 0.7; // each family had its strip, and began where it liked
    float ridge = (dot(d, side) / 3.8 + pHash(vec2(floor(field), float(i))) + sin(dot(d, down) * 0.05) * 0.25) * 6.2832;
    inside *= smoothstep(0.0, 0.06, min(fract(field), 1.0 - fract(field)));
    lean += vec3(side.x, 0.0, side.y) * cos(ridge) * 0.5 * inside;
    ground *= 1.0 + sin(ridge) * 0.12 * inside;
  }

  // Sand: one pale ink, a darker one where the tide has been, and ripples you only see at your feet
  float isSand = smoothstep(0.42, 0.5, cover.b + eaten * 0.2);
  if (isSand > 0.0) {
    vec3 comb = texture2D(uStrokes, vec2(p.x * 0.045 + p.y * 0.012, p.y * 0.09 - p.x * 0.02)).rgb;
    float shore = vLand.y + (mid.b - 0.5) * 0.5 + (rough - 0.5) * 0.12;
    vec3 sand = four(${lin('#c2a884')}, ${lin('#d6c09a')}, ${lin('#e4d3ae')}, ${lin('#f0e4c8')}, 0.5 + (slow - 0.5) * 0.9 + (far.b - 0.5) * 0.6 + (comb.r - 0.5) * 0.12, rough);
    sand *= 1.0 + (comb.g - 0.5) * 0.3 * closeUp;
    // Ripples left by the ebb, in fields, lit from one side
    float combed = smoothstep(0.5, 0.62, mid.b * 0.5 + far.b * 0.5) * smoothstep(1.35, 1.1, vLand.y) * smoothstep(60.0, 22.0, away);
    if (combed > 0.0) {
      float wave = dot(p, vec2(5.2, 7.4)) + (texture2D(uBrush, p * 0.11).b - 0.5) * 9.0;
      sand *= 1.0 + sin(wave) * 0.085 * combed;
      lean += vec3(0.57, 0.0, 0.82) * cos(wave) * 0.3 * combed;
    }
    // Broken shells, white and mauve
    float shells = smoothstep(0.985, 1.0, chip.y + 0.09 * smoothstep(0.5, 0.7, mid.b));
    sand = mix(sand, mix(${lin('#8d6f86')}, ${lin('#fbf5e8')}, step(0.4, chip.x)), shells * 0.85);
    sand = mix(sand, ${lin('#a8937c')}, smoothstep(1.02, 0.94, shore) * 0.55);
    sand = mix(sand, ${lin('#7f7672')}, smoothstep(0.5, 0.36, shore) * 0.8);
    float tide = smoothstep(0.5, 0.0, abs(vLand.y - 1.15 - (mid.b - 0.5) * 1.1)) * smoothstep(0.42, 0.62, slow);
    sand = mix(sand, mix(${lin('#4a3a3c')}, ${lin('#7d6a45')}, chip.x), smoothstep(1.0 - tide * 0.6, 1.06 - tide * 0.6, max(chip.x, chip.y)));
    ground = mix(ground, sand, isSand);
    lean *= 1.0 - isSand * 0.85;
  }
  // The flat shore without sand: gravel, bars of pebbles, weed lower down
  float isStrand = smoothstep(2.15, 1.85, vLand.y + eaten * 1.6 + (slow - 0.5) * 0.9) * smoothstep(0.16, 0.08, steep + eaten * 0.03) * (1.0 - isSand);
  if (isStrand > 0.0) {
    ground = mix(ground, strand(p, vLand.y, mid, far, slow, rough, eaten, chip, closeUp, away), isStrand);
    lean *= 1.0 - isStrand * 0.8;
    grit = mix(grit, 0.5, isStrand * 0.4);
  }
  // What the last tides left: a dark thread along the top of each, and what it was made of
  float beached = max(isSand, isStrand);
  if (beached > 0.0) {
    float level = vLand.y + (slow - 0.5) * 0.5 + (mid.b - 0.5) * 0.34;
    vec3 lines = abs(vec3(level) - vec3(0.86, 1.22, 1.74)) / vec3(0.05, 0.07, 0.09);
    // It lies in tufts, with bare sand between them
    float tufts = texture2D(uBrush, p * 0.19).b * 0.6 + texture2D(uStrokes, p.yx * vec2(0.7, 0.42)).g * 0.4;
    float wrack = max(max(1.0 - lines.x, 1.0 - lines.y), 1.0 - lines.z) * 0.62 + (tufts - 0.5) * 1.9 + (chip.x - 0.5) * 0.4 + (far.g - 0.5) * 0.8;
    vec3 bits = mix(${lin('#3a3230')}, ${lin('#7b6640')}, smoothstep(0.5, 0.62, texture2D(uStrokes, p * 0.8).r));
    ground = mix(ground, bits, smoothstep(0.52, 0.64, wrack) * step(0.001, 1.0 - min(lines.x, min(lines.y, lines.z)) * 0.5) * beached * 0.86 * smoothstep(200.0, 40.0, away));
    // Wet from the last wave: darker, and the sky lies in it
    float swash = smoothstep(0.55, 0.3, level + (rough - 0.5) * 0.06) * smoothstep(-0.05, 0.05, vLand.y);
    float glance = pow(1.0 - clamp(normalize(cameraPosition - vLand).y, 0.0, 1.0), 2.5);
    ground *= 1.0 - 0.22 * swash * beached;
    totalEmissiveRadiance += (uAir[0].rgb * 0.5 + uAir[1].rgb * 0.3) * swash * beached * mix(0.05, 0.62, glance);
  }
  // Dark wet band around the cliffs, with weed along its top
  float washed = smoothstep(2.3, 1.9, vLand.y + eaten * 2.0) * (1.0 - isSand) * (1.0 - isStrand);
  ground = mix(ground, mix(${lin('#2b3144')}, ${lin('#4a4c33')}, smoothstep(0.9, 1.6, vLand.y + eaten)), washed * 0.85);
  float under = smoothstep(0.02, -0.12, vLand.y);
  if (under > 0.0) {
    ground = mix(ground, seabed(p, vLand.y, mid, far, slow, eaten, rough, cover.b), under);
    lean *= 1.0 - under;
  }

  // Footpaths, worn and pale
  float path = smoothstep(0.95, 0.7, lines.y + eaten * 1.2) * (1.0 - isSand);
  ground = mix(ground, four(${lin('#6b5648')}, ${lin('#8f7558')}, ${lin('#b39a72')}, ${lin('#cdb98f')}, 0.5 + (mid.b - 0.5) + tuft * 0.5, rough), path * 0.92);

  // Single-track road: a worn verge, tarmac, two darker tracks, grass on the crown
  float onRoad = 0.0;
  if (lines.x < 7.0) {
    vec3 lane, worn;
    vec3 road = roadAt(p, lines.x, slow, rough, lane, worn);
    float side = road.x, edge = road.y, track = road.z;

    vec3 verge = four(${lin('#5f5650')}, ${lin('#7b6e5c')}, ${lin('#9a8b72')}, ${lin('#bdaf90')}, 0.5 + (broad - 0.5) * 0.9 + (worn.r - 0.5) * 0.2 + tuft * 0.3, mix(0.5, rough, 0.7));
    float trodden = smoothstep(3.5, 3.1, edge + eaten * 1.6 + tuft + (mid.b - 0.5) * 1.4) * 0.9 * (1.0 - needles * 0.6);
    ground = mix(ground, verge, trodden);
    grit = mix(grit, 0.5, trodden * 0.4);

    // Quiet planes of ink with dry strokes at their ends, laid along the road. A regular grain looks like leather: only a few stones of the tar show.
    float along = lane.y > 0.5 ? p.x : p.y;
    float wash = textureLod(uBrush, vec2(along * 0.017, side * 0.05 + 0.3), 4.0).b;
    float blade = texture2D(uBrush, vec2(side, along) * 0.3).r - 0.5;
    float stroke = texture2D(uBrush, vec2(side * 0.31, along * 0.11) + 0.4).r - 0.5;
    vec3 tar = four(${lin('#505965')}, ${lin('#686c73')}, ${lin('#817f7e')}, ${lin('#96928a')}, 0.52 + (wash - 0.5) * 0.7 + (worn.r - 0.5) * 0.12 + stroke * 0.15, mix(0.5, rough, 0.45));
    tar *= 1.0 + 0.22 * smoothstep(0.88, 0.97, rough) * closeUp;
    // The grass of the crown points along the road, and thins out blade by blade
    float crown = smoothstep(0.34, 0.24, abs(side) + (rough - 0.5) * 0.16 + (worn.r - 0.5) * 0.3 - blade * 0.2) * smoothstep(0.44, 0.52, slow * 0.6 + mid.b * 0.4 + blade * 0.12) * smoothstep(6.0, 11.0, lane.z); // no grass where roads cross
    tar *= 1.0 - 0.2 * track;
    tar = mix(tar, turf(moor * 0.5, 0.2, tone, rough), crown * 0.85);
    onRoad = smoothstep(2.55, 2.4, edge);
    // Rain: the tarmac turns dark, and the hollows and the wheel tracks hold a piece of sky
    {
      vec2 dry = dryAt(p, track, slow, rough);
      float puddle = smoothstep(dry.y, 0.0, dry.x) * onRoad;
      tar *= 1.0 - 0.3 * smoothstep(0.05, 0.0, dry.x); // the rim is damp
      float graze = pow(1.0 - clamp(normalize(cameraPosition - vLand).y, 0.0, 1.0), 2.0);
      tar *= 1.0 - 0.34 * uWet;
      tar *= 1.0 - puddle * 0.75;
      totalEmissiveRadiance += (uAir[0].rgb * 0.45 + uAir[1].rgb * 0.35) * (puddle * mix(0.12, 0.72, graze) * (1.0 - ${PUDDLES_NEAR}) + onRoad * uWet * graze * 0.09);
    }
    ground = mix(ground, tar, onRoad);
    grit = mix(grit, 0.5, onRoad * 0.75);
    // Gravel pushed aside by the wheels
    float loose = smoothstep(0.3, 0.6, abs(abs(side) - 0.9)) * smoothstep(3.8, 2.4, lines.x) * smoothstep(0.42, 0.6, mid.b);
    ground = mix(ground, mix(${lin('#6e6265')}, ${lin('#d2c6b0')}, step(0.75, chip.y)), smoothstep(1.02 - loose * 0.5, 1.06 - loose * 0.5, chip.y));
    lean *= 1.0 - onRoad;
  }

  // A few small stones and dead leaves, where the ground is bare enough to see them
  float bare = smoothstep(0.56, 0.68, mid.b * 0.6 + slow * 0.4) * (1.0 - onRoad) * (1.0 - isSand) * (1.0 - isRock);
  ground = mix(ground, mix(${lin('#7c4a3c')}, ${lin('#cdb98f')}, step(0.7, chip.x)), smoothstep(1.0 - bare * 0.45, 1.04 - bare * 0.45, chip.x) * 0.9);

  ground *= 1.0 - 0.16 * uWet * (1.0 - onRoad);
  // Winter begins on the tops. Snow holds where the ground is flat enough, and its lower edge is torn by the wind.
  if (uSnow > 0.0 && vLand.y > 40.0) {
    float held = vLand.y + (far.b - 0.5) * 52.0 + (mid.b - 0.5) * 20.0 + (rough - 0.5) * 7.0 - smoothstep(0.16, 0.42, steep) * 46.0;
    float snow = smoothstep(${SNOWLINE.toFixed(1)}, ${(SNOWLINE + 5).toFixed(1)}, held) * uSnow * (1.0 - 0.85 * onRoad);
    ground = mix(ground, four(${lin('#8fa3b8')}, ${lin('#bccad4')}, ${lin('#e3e8e6')}, ${lin('#f8f5ea')}, 0.62 + (mid.b - 0.5) * 0.5 + dot(plane.xy, vec2(-0.35, -0.2)), rough), snow);
    grit = mix(grit, 0.5, snow * 0.88); // smooth, or it looks like leather
  }
  ground *= mix(vec3(1.0), vec3(0.14, 0.17, 0.25), underVans(p, rough));
  diffuseColor.rgb = ground * cloudShade(p);`;
