import * as THREE from 'three';
import { LAND_GLSL } from './island.js';
import { BANK } from './lochs.js';
import { CLOUD_GLSL, lin, wind } from './paint.js';
import { SKY_GLSL } from './skyAndWater.js';
import { RAIN_GLSL } from './water.js';
import { AIR_GLSL } from '../render/air.js';

// Still water on the moor: dark, and holding the sky and the hills
const VERTEX = /* glsl */ `
  varying vec3 vAt;
  void main() {
    vAt = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

// vec4 shoreIn(vec3 from, vec3 dir). After the sky, LAND_GLSL and CLOUD_GLSL.
export const SHORE_GLSL = /* glsl */ `
  float gapAt(vec3 from, vec3 dir, float t) { vec3 at = from + dir * t; return (at.y - landHeight(at.xz)) / t; }
  // The hills on the other side, upside down: walk along the mirrored ray until it meets the ground. a: 1 where it does, less where it only grazes a crest.
  vec4 shoreIn(vec3 from, vec3 dir) {
    float t = 5.0, last = 0.0, near = 1.0, crest = 0.0, much = 0.0;
    for (int i = 0; i < 24; i++) {
      float gap = gapAt(from, dir, t);
      if (gap < 0.0) {
        for (int k = 0; k < 4; k++) {
          float m = (t + last) * 0.5;
          if (gapAt(from, dir, m) < 0.0) t = m; else last = m;
        }
        much = 1.0;
        break;
      }
      if (gap < near) { near = gap; crest = t; }
      last = t;
      t *= 1.2;
    }
    if (much == 0.0) {
      // The crest lies between two steps. Without its soft edge it would be a staircase.
      if (near > 0.03) return vec4(0.0);
      float step = 0.09;
      for (int k = 0; k < 4; k++) {
        float a = gapAt(from, dir, crest * (1.0 - step)), b = gapAt(from, dir, crest * (1.0 + step));
        if (min(a, b) < near) { crest *= a < b ? 1.0 - step : 1.0 + step; near = min(a, b); }
        step *= 0.5;
      }
      much = smoothstep(uFine * 2.5, 0.0, near);
      if (much <= 0.0) return vec4(0.0);
      t = crest;
    }
    vec2 p = from.xz + dir.xz * t;
    vec3 n = landNormal(textureLod(uRelief, gridUv(p), 1.0)), cover = textureLod(uCover, gridUv(p), 1.0).rgb;
    float broad = textureLod(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * p * 0.0045, 1.0).b - 0.5;
    vec3 land = turf(smoothstep(0.38, 0.52, cover.g + broad * 0.5), bleach(p), 0.4 + broad, 0.5);
    float side = towards(n, uAir[2].xyz, 0.0);
    land = mix(land, stoneInk(side, 0.5) * 0.7, smoothstep(0.22, 0.3, 1.0 - n.y));
    return vec4(hazed(land * cloudShade(p) * (uZenith * 0.55 + uHorizon * 0.3 + uSunColor * uSunStrength * 0.5 * smoothstep(0.1, 0.45, dot(n, uAir[2].xyz))), dir * (t + length(from - cameraPosition))), much);
  }`;

// The picture of whoever stands by the water, upside down. puddles.js paints it, and the lochs hold it too.
export const MOST = 3; // of them in one picture, the nearest
export const mirror = { uMirror: { value: null }, uMirrorAt: { value: new THREE.Vector3() }, uFeet: { value: Array.from({ length: MOST }, () => new THREE.Vector2(1e5, 0)) } };
export const STANDING_GLSL = /* glsl */ `
  #define MOST ${MOST}
  uniform sampler2D uMirror;
  uniform vec3 uMirrorAt; // one pixel of the scene, and 1 if there is anybody
  uniform vec2 uFeet[MOST]; // where they stand
  // Whoever stands by the water. A puddle on tarmac is no mirror: what touches it is clear, and the further a thing is from it, the more the ripples
  // smear it, up and down above all, and let the sky through. rough: how much they lean, in radians.
  vec4 standing(vec2 on, vec2 p, float away, float ripple, float rough) {
    float beside = 99.0;
    for (int i = 0; i < 2; i++) beside = min(beside, length(max(abs(byVan(p, i)) - vec2(1.0, 2.4), 0.0)));
    for (int i = 0; i < MOST; i++) beside = min(beside, distance(p, uFeet[i]));
    float high = beside / (beside + away); // 0 where it touches, towards 1 for what is much further from the water than you are
    float tall = rough * (0.16 + high * 2.4); // never quite sharp
    on += vec2(0.5, 1.0) * ripple * tall * 1.6;
    float lod = log2(max(tall * 0.36 * float(textureSize(uMirror, 0).y), 1.0));
    vec4 sum = vec4(0.0);
    float all = 0.0;
    for (int i = -3; i <= 3; i++) {
      float k = float(i) / 3.0, w = 1.0 - k * k * 0.7;
      sum += textureLod(uMirror, on + vec2(0.0, k * tall), lod) * w;
      all += w;
    }
    sum /= all;
    return vec4(sum.rgb / max(sum.a, 0.004), smoothstep(0.0, 0.8, sum.a) * mix(0.95, 0.8, smoothstep(0.02, 0.3, high)));
  }`;

// What lies on the bed goes brown, then it is gone. The sheet above it only holds the sky, so that whatever grows in the water can be drawn in between.
const PEAT = /* glsl */ `
  varying vec3 vAt;
  uniform vec3 uHorizon;
  ${LAND_GLSL}
  ${AIR_GLSL}
  void main() {
    float deep = vAt.y - landHeight(vAt.xz);
    if (deep < 0.0) discard;
    vec3 body = mix(${lin('#4a3a30')}, ${lin('#10161c')}, smoothstep(0.05, 0.9, deep)) * (uHorizon * 0.8 + 0.05);
    gl_FragColor = vec4(hazed(body, vAt - cameraPosition), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= 1.0 - exp(-deep * 3.4);
  }`;

const FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  const float LOW = 0.25; // radians. Up to here the mirror is true, and the sun is in its place.
  ${SKY_GLSL}
  ${LAND_GLSL}
  ${CLOUD_GLSL}
  ${SHORE_GLSL}
  ${STANDING_GLSL}
  ${RAIN_GLSL}
  // Ripples drawn as short lines, always nearly level on the screen. They lie still in the world: eight ways to lie, and the two nearest to your sight melt into each other.
  // size: 1 is a line of 1.2 by 0.16 metres. It grows with the distance like the crayon grain, so that it stays a few pixels high.
  float lines(vec2 p, vec2 to, float size, float run) {
    float turn = atan(to.y, to.x) / 0.7853982, k = floor(turn), next = smoothstep(0.3, 0.7, turn - k), sum = 0.0;
    for (int i = 0; i < 2; i++) {
      float much = i == 0 ? 1.0 - next : next, way = (k + float(i)) * 0.7853982;
      if (much <= 0.0) continue;
      vec2 a = vec2(cos(way), sin(way));
      sum += much * pNoise(vec2(a.x * p.y - a.y * p.x, dot(a, p)) * vec2(0.8, 6.0) * size - vec2(0.0, uTime * run));
    }
    return sum;
  }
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
    // Short lines across your sight, that comb the edge of whatever it holds
    vec2 to = normalize(look.xz);
    float oct = max(log2(length(vec2(dot(dFdx(p), to), dot(dFdy(p), to))) / 0.012), 0.0);
    float comb = mix(lines(p, to, exp2(-floor(oct)), 0.6), lines(p, to, exp2(-floor(oct) - 1.0), 0.6), fract(oct)) - 0.5;
    shake += comb * mix(0.014, 0.035, paw);
    // The rain comes over it in sheets. Water that is beaten holds light, and hardly a shape any more.
    float sheet = smoothstep(0.32, 0.68, pNoise((p - vec2(0.92, 0.39) * uTime * 5.0) * vec2(0.045, 0.07))), beaten = uWet * mix(0.6, 0.95, sheet);
    shake = shake * (1.0 - 0.85 * beaten) + comb * 0.09 * beaten;
    vec3 dir = normalize(vec3(look.x, max(-look.y, 0.0) + abs(shake) + paw * 0.09, look.z) + vec3(-look.z, 0.0, look.x) * shake * 0.5);
    vec4 shore = shoreIn(vAt, dir);
    // The clouds stand low in the sky, and at your feet you would only meet the empty top of it: it comes down to meet you
    float el = asin(dir.y);
    el = min(el, LOW) + max(el - LOW, 0.0) * 0.42;
    float lost = uWet * mix(mix(0.3, 0.7, sheet), 1.0, smoothstep(0.02, 0.15, el)); // what stands high melts first, so that no hill or cloud has an edge
    vec3 mirror = shore.a < 1.0 && lost < 0.99 ? skyAt(vec3(normalize(dir.xz) * cos(el), sin(el)).xzy) : vec3(0.0);
    // Peat drinks the blue of it, and leaves the clouds
    mirror *= mix(vec3(0.42, 0.56, 0.72), vec3(0.88, 0.91, 0.93), smoothstep(0.12, 0.62, dot(mirror, vec3(0.3, 0.5, 0.2)) / (dot(uCloudLight, vec3(0.3, 0.5, 0.2)) + 0.05)));
    vec3 grey = mix(uHorizon, uZenith, clamp(el * 1.6 + 0.1, 0.0, 1.0)) * vec3(0.72, 0.8, 0.88) * mix(0.66, 1.36, sheet) * (1.0 + comb * 0.26);
    mirror = mix(mix(mirror, shore.rgb * vec3(0.8, 0.86, 0.9), shore.a), grey, lost);
    // The sun breaks up on every ripple between you and the shore
    float across = dot(normalize(dir.xz), normalize(vec2(-uSunDir.z, uSunDir.x))), low = asin(dir.y) - asin(uSunDir.y);
    float glint = dot(dir.xz, uSunDir.xz) > 0.0 ? exp(-across * across * 420.0 - abs(low) * 7.0) * uSunStrength * (1.0 - shore.a) : 0.0;
    if (glint > 0.01) mirror += uSunColor * glint * smoothstep(0.62, 0.7, lines(p + 3.0, to, 1.7 * exp2(-floor(oct)), 1.7));
    float hold = mix(0.34, 0.92, pow(1.0 - clamp(-look.y, 0.0, 1.0), 2.0)) * mix(1.0, 0.86, paw);
    vec2 on = gl_FragCoord.xy * uMirrorAt.xy;
    if (uMirrorAt.z > 0.0 && textureLod(uMirror, vec2(1.0 - on.x, on.y), 5.0).a > 0.0) {
      vec4 there = standing(vec2(1.0 - on.x, on.y), p, dist, comb * 2.0 * (1.0 - 0.75 * beaten), 0.02 + 0.05 * paw + 0.09 * beaten);
      mirror = mix(mirror, sRGBTransferEOTF(vec4(there.rgb, 1.0)).rgb * vec3(0.62, 0.7, 0.78), there.a);
      hold = mix(hold, max(hold, 0.7), there.a);
    }
    vec3 c = mirror * mix(0.6, 1.0, smoothstep(0.02, 0.32, deep)); // black under the bank
    // A thread of light round whoever stands in it
    for (int i = 0; i < MOST; i++) {
      float off = distance(p, uFeet[i]);
      if (off > 1.0) continue;
      off += (pNoise(p * 5.0 + uTime * 0.4) - 0.5) * 0.12;
      float ring = smoothstep(0.045 + pixel, 0.0, abs(off - 0.36 - 0.03 * sin(uTime * 1.7)));
      c = mix(c, uCloudLight * 0.7, ring * 0.16);
    }
    if (uWet > 0.02) {
      vec3 drop = rainOn(p, ray, normalize(-to - normalize(uSunDir.xz) * 0.5), pixel, uWet * mix(0.35, 1.0, sheet));
      c = mix(c, c * 0.45, drop.y * 0.5);
      c = mix(c, uCloudLight * 0.9, max(drop.x * 0.42, drop.z * 0.6));
      hold = mix(hold, 0.9, max(max(drop.x, drop.y) * 0.5, drop.z * 0.7));
    }
    gl_FragColor = vec4(hazed(c, ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= hold * smoothstep(0.0, 0.12 + pixel * 0.1, deep);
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
  // Blended, and still among the solid things: after the ground, before the sky, like the sea near the shore. The plants of lochPlants.js come at 1.45, 1.55 and 1.6.
  for (const [name, fragmentShader, uniforms, order] of [['tourbe', PEAT, {}, 1.42], ['lochs', FRAGMENT, mirror, 1.5]]) {
    const mat = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { ...sky, ...world.land, ...wind, ...uniforms }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, depthWrite: name === 'lochs' });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.renderOrder = order;
    scene.add(mesh);
  }
}
