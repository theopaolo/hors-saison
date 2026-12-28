import * as THREE from 'three';
import { box, piece } from './builders.js';
import { LAND_GLSL } from './island.js';
import { stone } from './leftovers.js';
import { seededRandom } from './noise.js';
import { CLOUD_GLSL, lin, wind } from './paint.js';
import { air, AIR_GLSL } from '../render/air.js';
import { PLAIN } from './worn.js';

// The water of the burns (burns.js): a ribbon laid in each bed. Clear over the stones, brown with peat where it is deeper, white where it falls.
const VERTEX = /* glsl */ `
  attribute vec4 aFlow; // -1 to 1 across, metres along, how steep, how wide
  varying vec4 vFlow;
  varying vec3 vAt;
  void main() {
    vFlow = aFlow;
    vAt = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  varying vec4 vFlow;
  varying vec3 vAt;
  uniform vec3 uZenith, uHorizon, uCloudLight;
  ${LAND_GLSL}
  ${AIR_GLSL}
  ${CLOUD_GLSL}
  void main() {
    vec2 q = vec2(vFlow.x * vFlow.w, vFlow.y); // metres
    float fall = smoothstep(0.05, 0.3, vFlow.z), run = uTime * mix(0.55, 1.7, fall);
    float shore = texture2D(uBrush, vAt.xz * 0.16).b - 0.5;
    float edge = 1.0 - abs(vFlow.x) + shore * 0.7;
    float a = smoothstep(0.1, 0.24, edge);
    if (a < 0.02) discard;
    vec3 ray = vAt - cameraPosition;
    float dist = length(ray), up = clamp(-ray.y / dist, 0.0, 1.0);
    // Threads of current, drawn out along the bed
    float slip = texture2D(uBrush, vec2(q.x * 0.3 + shore * 0.2, (q.y - run) * 0.07)).b, fine = texture2D(uStrokes, vec2((q.y - run * 1.3) * 0.12, q.x * 0.5 + shore * 0.3)).r;
    float wave = slip * 0.6 + fine * 0.4;
    vec3 body = mix(${lin('#4d4a3c')}, ${lin('#20292c')}, smoothstep(0.3, 0.75, edge)) * (uHorizon * 0.75 + 0.06);
    float graze = pow(1.0 - up, 2.2);
    vec3 c = mix(body, mix(uZenith, uHorizon, 0.6), (0.1 + 0.52 * graze) * mix(0.45, 1.1, smoothstep(0.42, 0.58, wave)));
    // Light on the back of a ripple
    c = mix(c, uCloudLight, smoothstep(0.62, 0.66, wave) * 0.24 * smoothstep(70.0, 12.0, dist));
    // Foam: long torn pieces under each fall, a thread along the bank
    float white = fall * 0.62 - 0.05 + (fine - 0.5) * 0.9 + (slip - 0.5) * 0.7 + smoothstep(0.3, 0.12, edge) * 0.14;
    c = mix(c, foamInk(0.7), smoothstep(0.45, 0.5, white) * 0.9);
    gl_FragColor = vec4(hazed(c * cloudShade(vAt.xz), ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= a * mix(0.86, 1.0, fall);
  }`;

// lay(list, x, z, turn, options): puts pieces down, see traces.js
export function createBurns(scene, world, sky, { put, reeds }) {
  const rand = seededRandom(73);
  const [pos, flow, index] = [[], [], []];
  const height = world.getTerrainHeight;
  for (const line of world.burns) {
    let before = null;
    line.forEach((p, i) => {
      if (p.dry) return (before = null);
      const start = pos.length / 3;
      for (const s of [-1, 0, 1]) {
        const [x, z] = [p.x - p.uz * s * p.wide, p.z + p.ux * s * p.wide];
        pos.push(x, Math.max(height(x, z) + 0.05, height(p.x, p.z) + (s ? 0.07 : 0.1)), z);
        flow.push(s, p.along, p.falls, p.wide);
      }
      if (before !== null) for (const k of [0, 1]) index.push(before + k, before + k + 1, start + k + 1, before + k, start + k + 1, start + k);
      before = start;
      // Stones in it and along it, more where it is steep
      if (height(p.x, p.z) < 0.6) return;
      if (rand() < 0.3 + p.falls * 1.6) {
        const [side, size] = [(rand() < 0.5 ? -1 : 1) * p.wide * (0.45 + rand() * 0.75), 0.18 + rand() * 0.3 + p.falls * 0.5 * rand()];
        put([stone(size * 1.5, size, size * 1.1)], p.x - p.uz * side, p.z + p.ux * side, rand() * 3);
      }
      const [rx, rz] = [p.x - p.uz * (p.wide + 0.5 + rand() * 0.9) * (i % 2 ? 1 : -1), p.z + p.ux * (p.wide + 0.5 + rand() * 0.9) * (i % 2 ? 1 : -1)];
      if (p.falls < 0.14 && p.off > 4 && Math.sin(p.along * 0.09) > 0.25 && rand() < 0.5 && world.coverAt(rx, rz).sand < 0.3) reeds.push([rx, rz, 0.8 + rand() * 0.7]);
    });
    // Under the road it goes through a culvert: a slab on two stones, on each side
    line.forEach((p, i) => {
      const [a, b] = [line[i - 1], line[i + 1]];
      if (p.dry || !((a && a.dry) || (b && b.dry))) return;
      const turn = Math.atan2(p.ux, p.uz);
      const w = p.wide;
      const y = height(p.x, p.z);
      put([
        ...[-1, 1].map((s) => stone(0.7, 1.1, 0.8, '#c4bcb4').translate(s * (w * 0.62 + 0.3), 0.18, 0)),
        ...[-1, 1].map((s) => stone(0.8, 0.7, 0.7, '#b5adab').translate(s * (w * 0.62 + 0.85), 0.32, 0)),
        piece(box(w * 1.24 + 1.7, 0.2, 0.72), PLAIN, '#9b958f', { dark: (_, v) => (v < 0 ? 0.8 : 0) }).translate(0, 0.78, 0),
        piece(box(w * 1.3, 0.75, 0.06), PLAIN, '#1b1c22').translate(0, 0.34, (a && a.dry ? -1 : 1) * 0.3),
      ], p.x, p.z, turn, { level: true, y });
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 4));
  geo.setIndex(index);
  // After the ground and before the sky, like the sea near the shore
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...world.land, ...wind, ...air, uZenith: sky.uZenith, uHorizon: sky.uHorizon, uCloudLight: sky.uCloudLight },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide,
  }));
  mesh.name = 'ruisseaux';
  mesh.renderOrder = 1.4;
  mesh.frustumCulled = false;
  scene.add(mesh);
}
