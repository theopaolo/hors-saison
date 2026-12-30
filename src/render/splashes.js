import * as THREE from 'three';
import { air, AIR_GLSL } from './air.js';
import { wind } from '../world/paint.js';
import { RIPPLE_GLSL } from '../world/water.js';

// Water that boots, birds and rain throw about: drops that fly and fall back, and rings on whatever lies flat. The oldest make room for the new ones.
const COUNT = 420;
const [DROP, RING] = [0, 1];

export function createSplashes(scene, sea) {
  const geo = new THREE.InstancedBufferGeometry();
  const sheet = new THREE.PlaneGeometry(1, 1);
  geo.index = sheet.index;
  for (const name of ['position', 'uv']) geo.setAttribute(name, sheet.attributes[name]);
  const [from, go, more] = ['aFrom', 'aGo', 'aMore'].map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * 4).fill(-99), 4); // where and when, which way and what, size and floor
    geo.setAttribute(name, a);
    return a;
  });
  geo.instanceCount = COUNT;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air, uTime: wind.uTime }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aFrom, aGo, aMore;
      uniform float uTime;
      varying vec2 vAt;
      varying vec3 vHere;
      varying vec2 vWhat; // what it is, how much is left
      void main() {
        float t = uTime - aFrom.w, life = aMore.y;
        vAt = uv * 2.0 - 1.0;
        vWhat = vec2(aGo.w, 1.0 - t / life);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        if (aGo.w < 0.5) {
          vec3 way = aGo.xyz - vec3(0.0, 9.8 * t, 0.0), at = aFrom.xyz + aGo.xyz * t - vec3(0.0, 4.9 * t * t, 0.0);
          if (at.y < aMore.z) vWhat.y = -1.0;
          vec3 along = way * (0.012 + aMore.x * 0.3), across = normalize(cross(along, at - cameraPosition));
          vHere = at + along * position.y + across * position.x * aMore.x + right * 0.0;
        } else {
          vHere = aFrom.xyz + vec3(position.x, 0.0, -position.y) * 2.0 * aMore.x;
        }
        gl_Position = t < 0.0 || vWhat.y <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vHere, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt;
      varying vec3 vHere;
      varying vec2 vWhat;
      ${AIR_GLSL}
      ${RIPPLE_GLSL}
      void main() {
        float d = length(vAt), a;
        vec3 ink = seaFoam(0.7, vHere.y < 0.9 ? 0.0 : 9.0, vHere.xz); // a puddle has nothing in it that shines
        if (vWhat.x < 0.5) a = smoothstep(1.0, 0.7, d) * 0.9;
        else {
          // The crests of the sea (world/water.js), in the time and the room they have here
          vec2 p = vAt * 0.95 + (airNoise(vHere.xz * 3.0) - 0.5) * 0.12;
          vec4 stir = ripple(p, vec4(0.0, 0.0, 0.0, 0.1), (1.0 - vWhat.y) * 2.55, 0.0) * smoothstep(1.0, 0.75, d);
          float side = dot(stir.xy, normalize(normalize(cameraPosition.xz - vHere.xz) - normalize(uAir[2].xz) * 0.5)), px = max(fwidth(side), 0.001);
          float light = clamp((-side - 0.07) / px + 0.5, 0.0, 1.0) * 0.4 + clamp((-side - 0.15) / px + 0.5, 0.0, 1.0) * 0.45;
          a = max(light, clamp((side - 0.07) / px + 0.5, 0.0, 1.0) * 0.4);
          ink = mix(uAir[7].rgb * 0.6, ink, step(0.001, light));
        }
        if (a < 0.02) discard;
        gl_FragColor = vec4(hazed(ink, vHere - cameraPosition), a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  scene.add(mesh);

  let slot = 0;
  function put(x, y, z, vx, vy, vz, what, size, life, floor = -99) {
    from.setXYZW(slot, x, y, z, wind.uTime.value);
    go.setXYZW(slot, vx, vy, vz, what);
    more.setXYZW(slot, size, life, floor, 0);
    slot = (slot + 1) % COUNT;
    from.needsUpdate = go.needsUpdate = more.needsUpdate = true;
  }
  const some = (a) => (Math.random() - 0.5) * 2 * a;
  return {
    mesh,
    // A step or a dive. much: 0 to 1. deep water carries the ring of the sea instead (see world/water.js)
    splash(x, y, z, much, { open = false, yaw = null } = {}) {
      for (let k = 0; k < 3 + much * 9; k++) {
        const [vx, vz] = yaw === null ? [some(1), some(1)] : [-Math.sin(yaw) * 0.9 + some(0.8), -Math.cos(yaw) * 0.9 + some(0.8)];
        put(x + some(0.12), y + 0.02, z + some(0.12), vx * (0.6 + much), 0.7 + Math.random() * (0.8 + much * 1.5), vz * (0.6 + much), DROP, 0.012 + Math.random() * 0.018 * (1 + much), 0.8, y);
      }
      if (open) sea.ring(x, z, 0.16 + much * 0.2);
      else this.ring(x, y, z, 0.28 + much * 0.8);
    },
    // A wheel throws a low sheet of water to its side
    sheet(x, y, z, way, much, back) {
      const [dx, dz] = [-Math.sin(way), -Math.cos(way)];
      for (let k = 0; k < (back ? 3 : 2) + much * 6; k++) {
        const [out, up] = [0.5 + much * (1 + Math.random() * 3.4), 0.5 + much * (0.6 + Math.random() * 2)];
        put(x + dx * 0.12 + some(0.2), y, z + dz * 0.12 + some(0.2), dx * out + some(0.35), up, dz * out + some(0.35), DROP, 0.012 + Math.random() * 0.024 * (0.6 + much), 0.8, y);
      }
    },
    ring: (x, y, z, size) => put(x, y + 0.012, z, 0, 0, 0, RING, size, 1.1 + size),
    drip: (x, y, z, floor) => put(x, y, z, some(0.08), 0, some(0.08), DROP, 0.013, 1, floor),
  };
}
