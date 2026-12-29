import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { fromMap } from './island.js';
import { calm } from './acting.js';
import { paint, wind } from './paint.js';
import { air } from '../render/air.js';

// Seals and fish seen through the surface, near the shore. They are ordinary solid things below y = 0: render/air.js puts the water in front of them.

// Where they live, in map units, and the water they like there
const HAUNTS = [
  [851, 420, 3], // along the jetty
  [376, 276, 2.5], // off the beach
  [186, 318, 3], // under the lighthouse
  [110, 303, 4], // round the skerry
];
const SHOAL = 9;
export const surface = { ring() {}, level: () => 0 }; // for whoever else goes in or comes up, see animals.js

// A body turned on a lathe along z, nose at -z. ribs: [z, radius]. flat: how much wider than tall.
const body = (ribs, sides, flat) => new THREE.LatheGeometry(ribs.map(([z, r]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2).scale(flat, 1, 1).toNonIndexed();
// A fin: a flat leaf from a to b
function fin([ax, ay, az], [bx, by, bz], wide) {
  const g = new THREE.CircleGeometry(0.5, 7).rotateX(-Math.PI / 2).scale(wide, 1, 1).toNonIndexed();
  const [from, to] = [new THREE.Vector3(ax, ay, az), new THREE.Vector3(bx, by, bz)];
  const m = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0));
  return g.scale(1, 1, from.distanceTo(to)).applyMatrix4(m.setPosition(from.add(to).multiplyScalar(0.5)));
}

const seal = () => mergeGeometries([
  body([[-1, 0.001], [-0.98, 0.05], [-0.9, 0.1], [-0.76, 0.155], [-0.6, 0.16], [-0.42, 0.2], [-0.1, 0.29], [0.25, 0.27], [0.6, 0.15], [0.85, 0.06], [0.92, 0.001]], 9, 1.12),
  fin([0.24, -0.08, -0.28], [0.62, -0.16, 0.06], 0.17), fin([-0.24, -0.08, -0.28], [-0.62, -0.16, 0.06], 0.17),
  fin([0.03, 0, 0.8], [0.2, 0, 1.18], 0.17), fin([-0.03, 0, 0.8], [-0.2, 0, 1.18], 0.17),
]);
const fish = () => mergeGeometries([
  body([[-0.5, 0.001], [-0.42, 0.05], [-0.2, 0.1], [0.05, 0.09], [0.3, 0.035], [0.36, 0.02]], 6, 0.75),
  fin([0, 0, 0.32], [0.1, 0, 0.56], 0.1), fin([0, 0, 0.32], [-0.1, 0, 0.56], 0.1),
]);

// They bend like swimmers: the head leads, the tail follows. bend: metres at the tail, beat: per second
function shoal(geo, color, count, bend, beat) {
  const mat = paint({ color, side: THREE.DoubleSide }, { brushed: false });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = wind.uTime;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      float tail = position.z + 0.6;
      transformed.x += sin(uTime * ${beat.toFixed(1)} + float(gl_InstanceID) * 2.4 - position.z * 2.6) * ${bend.toFixed(2)} * tail * tail;`);
  };
  mat.customProgramCacheKey = () => `swim${beat}`;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  return mesh;
}

export function createSwimmers(scene, world, ring, level) {
  Object.assign(surface, { ring, level });
  const seals = shoal(seal(), '#1d2539', HAUNTS.length * 2, 0.1, 2.6);
  const fishes = shoal(fish(), '#1b2b3a', HAUNTS.length * SHOAL, 0.12, 9);
  scene.add(seals, fishes);
  // Each haunt is an oval along the shore, over water of the right depth
  const height = world.getTerrainHeight;
  const homes = HAUNTS.map(([u, v, deep]) => {
    const [x0, z0] = fromMap(u, v);
    let [x, z, miss] = [x0, z0, Infinity];
    for (let a = 0; a < 6.28; a += 0.3) {
      for (let r = 0; r < 60; r += 3) {
        const [px, pz] = [x0 + Math.cos(a) * r, z0 + Math.sin(a) * r];
        const off = Math.abs(height(px, pz) + deep) + r * 0.02;
        if (off < miss) [x, z, miss] = [px, pz, off];
      }
    }
    const n = world.getTerrainNormal(x, z).setY(0).normalize();
    return { x, z, n };
  });

  const m = new THREE.Object3D();
  m.rotation.order = 'YXZ';
  // Somewhere on the oval, at an angle. Never through the ground, never out of the water.
  function put(home, a, long, wide, sink, nod = 0) {
    const [s, c] = [Math.sin(a) * long, Math.cos(a) * wide];
    m.position.set(home.x - home.n.z * s + home.n.x * c, 0, home.z + home.n.x * s + home.n.z * c);
    m.position.y = Math.min(Math.max(-sink, height(m.position.x, m.position.z) + 0.35), -0.25);
    const [ds, dc] = [Math.cos(a) * long, -Math.sin(a) * wide];
    m.rotation.set(nod, Math.atan2(home.n.z * ds - home.n.x * dc, -home.n.x * ds - home.n.z * dc), 0);
  }
  const DIVE = 34; // seconds under
  const LOOK = 11; // seconds with the head out
  const up = seals.instanceMatrix.array.length / 16;
  const out = new Array(up).fill(false);
  const bob = new Array(up).fill(0); // when the next small ring leaves it
  let splash = 0;

  return (time, eye) => {
    if (calm) time = 40;
    const rough = air.uAir.value[27] > 0.85; // they stay down in a storm
    homes.forEach((home, h) => {
      const near = Math.hypot(eye.x - home.x, eye.z - home.z) < 260;
      for (let k = 0; k < 2; k++) {
        const i = h * 2 + k;
        const t = time + i * 17.3 + k * 9;
        const [turn, at] = [Math.floor(t / (DIVE + LOOK)), t % (DIVE + LOOK)];
        const rise = (rough ? 0 : 1) * THREE.MathUtils.smoothstep(at, DIVE - 2, DIVE + 1) * (1 - THREE.MathUtils.smoothstep(at, DIVE + LOOK - 2, DIVE + LOOK));
        put(home, (turn * DIVE + Math.min(at, DIVE)) * 0.045 * (k ? 1 : -1) + i, 17 + k * 6, 4 + k * 2, 0.95 + Math.sin(t * 0.3) * 0.25, rise * 1.15);
        if (k === 0) m.rotation.y += Math.PI;
        // Upright, with only the head in the air
        m.position.y += rise * (level(m.position.x, m.position.z) - 0.62 - m.position.y) + rise * Math.sin(time * 1.4 + i) * 0.04;
        m.updateMatrix();
        seals.setMatrixAt(i, m.matrix);
        // A ring when it comes up or goes down, and small ones as long as the head bobs
        const [was, now] = [out[i], rise > 0.8];
        if (near && !calm && (was !== now || (now && time > bob[i]))) {
          ring(m.position.x, m.position.z, was !== now ? 1 : 0.55);
          bob[i] = time + 2.3;
        }
        out[i] = now;
      }
      for (let k = 0; k < SHOAL; k++) {
        const t = time * 0.09 + h * 2;
        // They keep together, and none of them keeps its place
        put(home, t + k * 0.05 + Math.sin(time * 0.31 + k * 2.1) * 0.05, 11 + Math.sin(k * 4.7) * 0.9 + Math.sin(time * 0.23 + k) * 0.5, 5 + Math.cos(k * 3.1) * 0.9, 0.6 + (k % 4) * 0.14);
        m.scale.setScalar(0.62 + (k % 3) * 0.13);
        m.updateMatrix();
        m.scale.setScalar(1);
        fishes.setMatrixAt(h * SHOAL + k, m.matrix);
        // Now and then one of them takes something at the surface
        if (near && !calm && k === Math.floor(time / 7) % SHOAL && time - splash > 7) {
          splash = time;
          ring(m.position.x, m.position.z, 0.6);
        }
      }
    });
    seals.instanceMatrix.needsUpdate = fishes.instanceMatrix.needsUpdate = true;
  };
}
