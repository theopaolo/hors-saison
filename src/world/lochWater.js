import * as THREE from 'three';
import { LAND_GLSL } from './island.js';
import { BANK } from './lochs.js';
import { CLOUD_GLSL, lin, wind } from './paint.js';
import { SKY_GLSL } from './skyAndWater.js';

// Still water on the moor: dark, and holding the sky and the hills
const VERTEX = /* glsl */ `
  varying vec3 vAt;
  void main() {
    vAt = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

// vec4 shoreIn(vec3 from, vec3 dir). After the sky, LAND_GLSL and CLOUD_GLSL.
export const SHORE_GLSL = /* glsl */ `
  // The hills on the other side, upside down: walk along the mirrored ray until it meets the ground. a: 1 where it does.
  vec4 shoreIn(vec3 from, vec3 dir) {
    float t = 5.0, last = 0.0;
    for (int i = 0; i < 24; i++) {
      vec3 at = from + dir * t;
      if (landHeight(at.xz) > at.y) {
        for (int k = 0; k < 4; k++) {
          float m = (t + last) * 0.5;
          vec3 q = from + dir * m;
          if (landHeight(q.xz) > q.y) t = m; else last = m;
        }
        vec2 p = from.xz + dir.xz * t;
        vec3 n = landNormal(textureLod(uRelief, gridUv(p), 1.0)), cover = textureLod(uCover, gridUv(p), 1.0).rgb;
        float broad = textureLod(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * p * 0.0045, 1.0).b - 0.5;
        vec3 land = turf(smoothstep(0.38, 0.52, cover.g + broad * 0.5), bleach(p), 0.4 + broad, 0.5);
        float side = towards(n, uAir[2].xyz, 0.0);
        land = mix(land, stoneInk(side, 0.5) * 0.7, smoothstep(0.22, 0.3, 1.0 - n.y));
        return vec4(hazed(land * cloudShade(p) * (uZenith * 0.55 + uHorizon * 0.3 + uSunColor * uSunStrength * 0.5 * smoothstep(0.1, 0.45, dot(n, uAir[2].xyz))), dir * (t + length(from - cameraPosition))), 1.0);
      }
      last = t;
      t *= 1.2;
    }
    return vec4(0.0);
  }`;

const FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  ${SKY_GLSL}
  ${LAND_GLSL}
  ${CLOUD_GLSL}
  ${SHORE_GLSL}
  void main() {
    vec2 p = vAt.xz;
    float deep = vAt.y - landHeight(p);
    if (deep < 0.0) discard;
    vec3 ray = vAt - cameraPosition;
    float dist = length(ray);
    vec3 look = ray / dist;
    float pixel = sqrt(length(dFdx(p)) * length(dFdy(p)));
    // Along the crests, and with the wind
    vec2 q = vec2(dot(p, vec2(-0.39, 0.92)), dot(p, vec2(0.92, 0.39)));
    // The wind walks over the water in patches: there the mirror is broken, elsewhere it hardly trembles
    vec2 drift = p - vec2(0.92, 0.39) * uTime * (0.5 + uWind * 2.0);
    float paw = pNoise(drift * vec2(0.035, 0.06)) * 0.7 + pNoise(drift * 0.17 + 7.0) * 0.3;
    paw = smoothstep(0.0, 0.05 + pixel * 0.2, paw - mix(0.74, 0.2, smoothstep(0.15, 0.95, uWind)));
    float shake = (pNoise(vec2(q.x * 0.22, q.y * 2.0 - uTime * 0.7)) - 0.5) * mix(0.01, 0.055, paw) * smoothstep(0.8, 0.1, pixel);
    vec3 dir = normalize(vec3(look.x, max(-look.y, 0.0) + abs(shake) + paw * 0.09, look.z) + vec3(-look.z, 0.0, look.x) * shake * 0.5);
    vec4 shore = shoreIn(vAt, dir);
    vec3 mirror = mix(shore.a < 1.0 ? skyAt(dir) : vec3(0.0), shore.rgb, shore.a);
    // Peat water: nearly black when you look down into it, brown over the edge
    vec3 body = mix(${lin('#4a3a30')}, ${lin('#141a20')}, smoothstep(0.05, 0.7, deep)) * (uHorizon * 0.8 + 0.05);
    float graze = pow(1.0 - clamp(-look.y, 0.0, 1.0), 3.0);
    // Peat keeps some of the light: the sky in it is always a tone darker than the sky
    vec3 c = mix(body, mirror * vec3(0.8, 0.86, 0.9), mix(0.22, 0.84, graze) * mix(1.0, 0.8, paw));
    c *= mix(0.45, 1.0, smoothstep(0.02, 0.32, deep)); // and it is black under the bank
    // Rain
    if (uWet > 0.05 && pixel < 0.07) {
      float ring = 0.0;
      for (int i = 0; i < 2; i++) {
        vec2 g = p * 1.3 + float(i) * 17.3, id = floor(g);
        float h = pHash(id + 3.0), t = fract(uTime * (0.7 + h * 0.5) + h * 9.0);
        float r = length(fract(g) - 0.3 - 0.4 * vec2(h, fract(h * 57.0))) / 1.3;
        ring = max(ring, clamp((0.013 - abs(r - t * 0.26)) / pixel + 0.5, 0.0, 1.0) * (1.0 - t));
      }
      c = mix(c, uCloudLight, ring * 0.6 * uWet * smoothstep(0.07, 0.02, pixel));
    }
    gl_FragColor = vec4(hazed(c, ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= smoothstep(0.0, 0.05 + pixel * 0.1, deep);
  }`;

// One flat sheet for all of them, up to the top of the bank and no further: past it the land may fall below the water. sky: the uniforms of the sky.
export function createLochs(scene, world, sky) {
  const pos = [];
  for (const { x, z, level, across } of world.lochs) {
    const bank = (k) => {
      const [c, s] = [Math.cos((k / 64) * Math.PI * 2), Math.sin((k / 64) * Math.PI * 2)];
      const wide = BANK / across(x + c, z + s);
      return [x + c * wide, level, z + s * wide];
    };
    for (let k = 0; k < 64; k++) pos.push(x, level, z, ...bank(k + 1), ...bank(k));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Blended, and still among the solid things: after the ground, before the sky, like the sea near the shore
  const mat = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sky, ...world.land, ...wind }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'lochs';
  mesh.renderOrder = 1.5;
  scene.add(mesh);
}
