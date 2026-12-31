import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { artTexture, paint, underClouds } from '../world/paint.js';
import { valueNoise2D } from '../world/noise.js';

// A van takes half of the shade of the clouds: it is what you follow with your eyes
const SHADED = 0.45;

// Bodies are lofted from cross-sections, then the flat elevations painted in tools/draw/van.py are pressed onto them.

// The painted sheet: which stretch of metres each panel covers, and where it sits. Same numbers as van.py.
const PX = 208;
const TOP = 2.85;
const SHEET = 4036;
const CELLS = { right: [0, 1040], left: [1040, 1040], back: [2080, 458], front: [2538, 458], top: [2996, 1040] };
const inCell = (name, x) => (CELLS[name][0] + THREE.MathUtils.clamp(x, 0.01, 0.99) * CELLS[name][1]) / SHEET;
const upright = (y) => 1 - ((TOP - y) * PX) / 512;

// sections: [z, half width, bottom, top, shoulder radius] from nose to tail
export function lofted(sections) {
  const rings = sections.map(([z, w, b, t, r]) => {
    const half = [[w * 0.985, b], [w, b + (t - r - b) * 0.35], [w, b + (t - r - b) * 0.7], [w * 0.985, t - r]];
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * Math.PI * 0.5;
      half.push([w * 0.985 - r + Math.cos(a) * r, t - r + Math.sin(a) * r]);
    }
    half.push([(w - r) * 0.5, t + 0.025]);
    return [...half, [0, t + 0.035], ...half.reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]);
  });
  const n = rings[0].length;
  const index = [];
  const quad = (a, b, c, d) => index.push(a, b, c, a, c, d);
  for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k + 1 < n; k++) quad(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k);
  const last = (rings.length - 1) * n;
  for (let k = 0; k < (n - 1) / 2; k++) {
    quad(k, n - 1 - k, n - 2 - k, k + 1); // nose
    quad(last + n - 1 - k, last + k, last + k + 1, last + n - 2 - k); // tail
  }
  const welded = new THREE.BufferGeometry();
  welded.setAttribute('position', new THREE.Float32BufferAttribute(rings.flat(2), 3));
  welded.setIndex(index);
  welded.computeVertexNormals();
  const geo = welded.toNonIndexed();

  // Each face takes the panel it looks towards
  const p = geo.attributes.position;
  const uv = [];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    const n1 = b.fromBufferAttribute(p, i + 1).sub(a).cross(c.fromBufferAttribute(p, i + 2).sub(a));
    const [x, y, z] = n1.toArray().map(Math.abs);
    const right = n1.x > 0;
    const back = n1.z > 0;
    const side = x > y && x > z;
    const end = !side && z > y * 0.8;
    for (let k = i; k < i + 3; k++) {
      const [px, py, pz] = [p.getX(k), p.getY(k), p.getZ(k)];
      if (side) uv.push(inCell(right ? 'right' : 'left', (right ? 2.5 - pz : pz + 2.5) / 5), upright(py));
      else if (end) uv.push(inCell(back ? 'back' : 'front', (back ? px + 1.1 : 1.1 - px) / 2.2), upright(py));
      else uv.push(inCell('top', (pz + 2.5) / 5), 1 - (px + 1.1) / 2.46);
    }
  }
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

// Paint for a painted body that moves: the grain of its shade goes where it goes, or it would boil while driving
export function bodywork(options) {
  const mat = paint(options, { brushed: false });
  Object.assign(mat.defines, { CRAYON_AT: 'vOwn', CRAYON_N: 'vOwnN' });
  const own = 'varying vec3 vOwn, vOwnN;\n';
  mat.onBeforeCompile = (shader) => {
    underClouds(shader, SHADED);
    shader.vertexShader = own + shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvOwn = position; vOwnN = normal;');
    shader.fragmentShader = own + shader.fragmentShader;
  };
  return mat;
}

// Small solid parts, tinted by hand and merged into one mesh
export function kit() {
  const parts = [];
  const m = new THREE.Matrix4();
  const colour = new THREE.Color();
  return {
    add(geometry, hex, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], scale = 1) {
      const geo = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      for (const name of Object.keys(geo.attributes)) if (!['position', 'normal'].includes(name)) geo.deleteAttribute(name);
      const s = Array.isArray(scale) ? new THREE.Vector3(...scale) : new THREE.Vector3(scale, scale, scale);
      geo.applyMatrix4(m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), s));
      const p = geo.attributes.position;
      const c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const worn = 0.84 + 0.32 * valueNoise2D(p.getX(i) * 9 + p.getZ(i) * 7, p.getY(i) * 9 + 40);
        colour.set(hex).multiplyScalar(worn).toArray(c, i * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
      parts.push(geo);
      return this;
    },
    mesh(shadow = true) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), solid());
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      return mesh;
    },
  };
}

let shared = null;
const solid = () => (shared ??= paint({ vertexColors: true }, { clouds: SHADED }));

// A tube through a few points
export const pipe = (points, r, sides = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), points.length * 5, r, sides);

// Fat, soft-shouldered tyre around X
export const tyre = (r) =>
  new THREE.LatheGeometry([[0.5, -0.1], [0.82, -0.115], [0.96, -0.09], [1, -0.045], [1, 0.045], [0.96, 0.09], [0.82, 0.115], [0.5, 0.1]].map(([k, y]) => new THREE.Vector2(k * r, y)), 26).rotateZ(Math.PI / 2);

// Flat painting standing in the scene, w metres wide
export function cutout(name, w) {
  const map = artTexture(name);
  const h = w / map.userData.aspect;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), paint({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }, { brushed: false }));
  mesh.userData.height = h;
  mesh.receiveShadow = true;
  return mesh;
}
