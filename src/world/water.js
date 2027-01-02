import * as THREE from 'three';
import { LAND_GLSL } from './island.js';
import { airNoise, lerp, smoothstep } from './noise.js';
import { CLOUD_GLSL, wind } from './paint.js';
import { air, AIR_GLSL } from '../render/air.js';
import seaUrl from '../render/sea.webp';

// The sea is drawn in two goes with the same net. Where nothing shows through it goes first, and saves painting the ground under it.
// Elsewhere it is only a surface: what lies below gets its colour from throughSea() in render/air.js, and ripples, light and foam go on top.

// Waves have a steep side and a long soft back. In a wave, 0 is the crest, then comes the back, and the steep side is just before 1.
export const WAVES_GLSL = /* glsl */ `
  uniform sampler2D uShore;
  uniform float uTime;
  ${LAND_GLSL}
  ${AIR_GLSL}
  vec2 shoreAt(vec2 p) { return textureLod(uShore, gridUv(p), 0.0).xy; } // metres to the land, and height of the bottom
  float stormy() { return smoothstep(0.55, 1.05, uAir[6].w); }
  // Out at sea they run before the wind. x: where in the wave, y: how high it stands here, 0 to 1. size: metres from crest to crest
  vec2 roller(vec2 p, float size) {
    vec2 q = vec2(dot(p, vec2(-0.785, 0.62)), dot(p, vec2(0.62, 0.785))) / size; // along the crest, and with the wind
    float at = uTime * 0.9 / sqrt(size) - q.y - airNoise(vec2(q.x * 0.5, q.y * 0.35)) * 2.0 - airNoise(q * vec2(1.9, 1.1) + 9.0) * 0.35;
    float id = floor(at + 0.32);
    return vec2(fract(at), smoothstep(0.25, 0.72, airNoise(vec2(q.x * 0.7 + id * 7.3, id * 3.1 + uTime * 0.03))));
  }
  // Near land they turn to face it, stand up as the bottom rises, and break. off: metres to the land
  vec2 breaker(vec2 p, float off) {
    float at = uTime * 0.125 + off / 21.0 + airNoise(p * 0.013) * 1.5 + airNoise(p * 0.06) * 0.16;
    float id = floor(at + 0.32);
    return vec2(fract(at), 0.35 + 0.65 * smoothstep(0.2, 0.6, airNoise(p * 0.017 + id * 5.7)));
  }
  // How much of each there is. s: what shoreAt() says
  vec2 which(vec2 s) { return vec2(smoothstep(8.0, 40.0, s.x) * smoothstep(-1.5, -4.5, s.y), smoothstep(-7.0, -2.4, s.y) * smoothstep(1.0, 9.0, s.x)); }
  float stand(float f) { return max(pow(max(f - 0.7, 0.0) / 0.3, 1.7), pow(max(1.0 - f / 0.66, 0.0), 1.7)); }
  float seaAt(vec2 p) {
    float away = distance(p, cameraPosition.xz);
    float y = swellAt(p) * smoothstep(600.0, 200.0, away); // flat far out, or a wave would hide the horizon
    vec2 s = shoreAt(p), here = which(s) * smoothstep(440.0, 180.0, away);
    if (here.x > 0.0) { vec2 w = roller(p, 34.0); y += (stand(w.x) - 0.25) * w.y * here.x * mix(0.16, 2.3, stormy()); }
    if (here.y > 0.0) { vec2 w = breaker(p, s.x); y += stand(w.x) * w.y * here.y * mix(0.85, 1.4, stormy()); }
    return y;
  }`;

// What the surface of the sea is drawn with. dx, dy: one pixel, in metres on the water. Set them first.
export const MARKS_GLSL = /* glsl */ `
  uniform sampler2D uSea;
  uniform vec3 uSunDir, uSunColor, uHorizon, uZenith, uCloudLight;
  uniform float uSunStrength;
  vec2 dx, dy;
  // The tile, printed twice as large with every doubling of the distance, so that its marks keep their size on the page
  vec3 marks(vec2 p, mat2 m, vec2 shift, float oct) {
    float k = exp2(-floor(oct)), next = smoothstep(0.4, 0.6, fract(oct));
    vec2 q = (m * p + shift) * k, qx = m * dx * k, qy = m * dy * k;
    vec3 a = vec3(0.0), b = a;
    if (next < 1.0) a = textureGrad(uSea, q, qx, qy).rgb;
    if (next > 0.0) b = textureGrad(uSea, q * 0.5 + 0.31, qx * 0.5, qy * 0.5).rgb;
    return mix(a, b, next);
  }
  // Slow noise out of the brush, cheaper than working it out. One unit is about one patch.
  float soft(vec2 q) { return clamp((textureLod(uBrush, q * 0.13, 4.0).b - 0.5) * 1.5 + 0.5, 0.0, 1.0); }
  // Cuts along f = 0 with scissors: one pixel of the edge is half covered
  float cut(float f) { return clamp(f / max(fwidth(f), 0.001) + 0.5, 0.0, 1.0); }
  vec4 page = vec4(0.0); // colours times their cover
  void lay(vec3 ink, float k) { page = vec4(ink * k, k) + page * (1.0 - k); }`;

// What a boot, a bird or a seal does to the surface: a few crests that run out from it, the first one wide and the next ones closer and closer.
// at: x, z, when, how strong. pixel: metres, 0 where it does not matter. Far away or seen flat, big rings are drawn a little larger and their crests wider, like the waves, and small ones are lost.
// Gives how the water leans at p (xy), how high it stands (z), and how freshly it was stirred there (w).
export const RIPPLE_GLSL = /* glsl */ `
  vec4 ripple(vec2 p, vec4 at, float now, float pixel) {
    float age = now - at.z, life = 2.2 + at.w * 3.5, own = 0.15 + at.w * 0.5, big = clamp(pixel * 1.3, 1.0, 1.8), size = max(own, min(pixel / big * 2.5, 4.0));
    vec2 d = (p - at.xy) / big;
    float r = length(d), front = age * (0.26 + at.w * 0.6) + 0.1;
    if (age < 0.0 || age > life || r > front + size) return vec4(0.0);
    float left = 1.0 - age / life, x = (front - r) / size;
    float high = smoothstep(-0.5, 0.15, x) * exp(-max(x, 0.0) * mix(1.0, 0.45, left)) * left * sqrt(left) / sqrt(0.7 + r * 1.5) * (0.35 + at.w * 1.2) * smoothstep(9.0, 5.0, size / own);
    float turn = 6.2832 * x * (1.0 + max(x, 0.0) * 0.14);
    return vec4(d / max(r, 0.01) * sin(turn) * high, cos(turn) * high, smoothstep(0.2 + age * 0.2, 0.05, r) * left * left * (0.6 + at.w));
  }`;

// Rain on water. After AIR_GLSL. Where a drop lands it throws up a short stroke, and near you a ring or two run out from it. A ring is not an outline: it is pale on its back
// and dark where it leans to you, thick in the middle and thin at the ends, so it never closes. No drop falls twice in the same place.
// ray: from the eye. lit: which way the pale side looks, flat. pixel: metres. much: 0 to 1. Gives the pale of the rings, their dark, and the strokes.
export const RAIN_GLSL = /* glsl */ `
  vec3 rainOn(vec2 p, vec3 ray, vec2 lit, float pixel, float much) {
    vec3 sum = vec3(0.0);
    float near = smoothstep(0.034, 0.012, pixel);
    if (near > 0.0) for (int i = 0; i < 2; i++) {
      float cell = i == 0 ? 0.7 : 1.9;
      vec2 g = p / cell + float(i) * 17.3, id = floor(g);
      float h = airHash(id + 3.0), turn = uTime * mix(0.7, 1.1, h) / (0.6 + cell * 0.5) + h * 9.0, t = fract(turn);
      vec2 r = vec2(airHash(id + floor(turn) * 0.37), airHash(id.yx + floor(turn) * 0.61 + 5.0));
      float strong = fract(r.x * 57.0 + r.y * 13.0);
      if (strong > much * 0.62) continue;
      vec2 d = (fract(g) - mix(vec2(0.36), vec2(0.64), r)) * cell;
      d *= 1.0 + 0.16 * (airNoise(p * 6.0) - 0.5);
      float off = length(d), size = 0.045 + cell * 0.03, x = (t * cell * 0.36 - off) / size;
      float high = smoothstep(-0.5, 0.15, x) * exp(-max(x, 0.0) * 0.9) * (1.0 - t) * sqrt(1.0 - t) * mix(0.5, 1.0, fract(strong * 23.0));
      float side = dot(d / max(off, 0.001), lit) * sin(6.2832 * x) * high, soft = clamp(pixel * 2.5 / size, 0.03, 0.2);
      sum.xy = max(sum.xy, smoothstep(vec2(-soft), vec2(soft), vec2(-side, side) - 0.13) * near);
    }
    // The strokes stand up: they are laid out in turns round the eye and in shares of the distance, so that far ones are drawn like near ones
    float away = length(ray.xz), high = -ray.y;
    for (int i = 0; i < 2; i++) {
      float turns = i == 0 ? 130.0 : 420.0, rows = i == 0 ? 9.0 : 14.0;
      vec2 g = vec2(atan(ray.z, ray.x) / 6.2832 * turns, log(away) * rows);
      g.y += airHash(vec2(floor(g.x), 7.0 + float(i))) * 9.0; // or they stand in rows
      vec2 id = floor(g);
      float h = airHash(id + 11.0 + float(i) * 31.0), turn = uTime * mix(1.4, 2.4, h) + h * 9.0, t = fract(turn) * 3.0;
      if (t > 1.0) continue;
      vec2 r = vec2(airHash(id + floor(turn) * 0.37), airHash(id.yx + floor(turn) * 0.61 + 5.0));
      if (fract(r.x * 91.0) > much) continue;
      vec2 d = (fract(g) - vec2(mix(0.2, 0.8, r.x), 0.12 + 0.3 * r.y)) / vec2(turns / 6.2832, rows) * vec2(away, high); // metres to the side, and up
      float tall = mix(0.05, 0.13, r.y) * 4.0 * t * (1.0 - t) + pixel * 0.5, wide = max(0.011, pixel * 0.55);
      float stroke = smoothstep(wide, wide * 0.4, abs(d.x)) * smoothstep(-pixel, 0.0, d.y) * smoothstep(tall, tall * 0.4, d.y);
      float foot = smoothstep(1.0, 0.5, length(d / vec2(0.045, 0.014 + pixel * 0.4))) * (1.0 - t); // the hole it came out of
      sum.z = max(sum.z, max(stroke * step(0.3, fract(r.y * 37.0)), foot * 0.7) * mix(0.35, 1.0, fract(r.x * 19.0)) * (i == 0 ? 1.0 : 0.7));
    }
    return sum;
  }`;

const WATER_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  ${WAVES_GLSL}
  void main() {
    vWorldPos = vec3(cameraPosition.x + position.x, 0.0, cameraPosition.z + position.z);
    vWorldPos.y = seaAt(vWorldPos.xz);
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorldPos, 1.0);
  }`;

const RINGS = 24; // a run through the shallows leaves four a second
const WATER_FRAGMENT = /* glsl */ `
  #define RINGS ${RINGS}
  uniform vec4 uRings[RINGS]; // where something came up: x, z, when, how strong
  uniform float uStirred; // when the last one did
  ${RIPPLE_GLSL}
  varying vec3 vWorldPos;
  ${WAVES_GLSL}
  ${CLOUD_GLSL.replace('float uTime, ', 'float ')}
  ${RAIN_GLSL}
  ${MARKS_GLSL}
  // The ink of one wave. x: the line of its crest, y: the dark side, z: the pale back, w: how much foam hangs there. px: one pixel, in waves
  vec4 drawn(vec2 w, float px, float torn) {
    float line = min(w.y * 0.012, px * 1.1) * smoothstep(0.3, 0.62, soft(vWorldPos.xz * 0.8));
    return vec4(
      clamp((line - min(w.x, 1.0 - w.x)) / px + 0.5, 0.0, 1.0) * smoothstep(0.1, 0.4, w.y) * step(0.0001, line),
      smoothstep(0.68, 0.97, w.x) * smoothstep(0.0, 0.3, w.y),
      smoothstep(0.6, 0.0, w.x) * w.y,
      smoothstep(0.3, 0.85, w.y + torn) * max(smoothstep(0.62, 0.0, w.x), smoothstep(0.88, 1.0, w.x)));
  }
  void main() {
    vec2 p = vWorldPos.xz;
    vec2 land = shoreAt(p);
    float depth = vWorldPos.y - land.y;
    vec3 ray = vWorldPos - cameraPosition;
    float dist = length(ray);
    vec3 view = -ray / dist;
    // The bottom shows until it is too deep, less when you look along the water
    float body = max(smoothstep(4.5, 7.5, depth), 1.0 - exp(-depth * 1.8 * smoothstep(0.42, 0.08, view.y)));
    #ifdef FAR
      if (body < 0.97) discard;
    #else
      if (body >= 0.97) discard;
    #endif
    dx = dFdx(p);
    dy = dFdy(p);
    float pixel = sqrt(length(dx) * length(dy));
    float oct = max(log2(pixel / 0.016), 0.0);
    float storm = stormy();
    float mood = soft(p * 0.013 + uTime * 0.02);
    float calm = smoothstep(200.0, 1400.0, dist);

    // A wide band of teal goes with the land, however fast the bottom falls
    lay(seaInk(min(depth, 0.8 + land.x * mix(0.034, 0.12, storm))), smoothstep(0.0, 0.97, body));
    // Beds of weed, pools of sand and the shade of clouds, some way down, so they slide under the surface as you move
    vec2 below = p - view.xz / max(view.y, 0.25) * min(depth, 5.0) * 0.6;
    float near = smoothstep(1.2, 3.0, depth) * mix(smoothstep(1500.0, 300.0, dist), 1.0, smoothstep(190.0, 90.0, land.x));
    float bed = texture2D(uSea, below * vec2(0.0085)).b;
    lay(uAir[7].rgb * vec3(0.4, 0.45, 0.62), smoothstep(0.62, 0.64, bed) * mix(1.0, 0.45, smoothstep(0.64, 1.0, bed)) * 0.7 * near);
    lay(uAir[6].rgb * vec3(1.5, 1.35, 1.2), smoothstep(0.3, 0.28, bed) * 0.5 * near * smoothstep(170.0, 60.0, land.x));
    float patches = mix(1.0, mix(0.54, 1.27, smoothstep(0.44, 0.62, pNoise((mat2(0.62, -0.785, 0.785, 0.62) * below - vec2(uTime * (1.6 + uWind * 5.0), 0.0)) * vec2(0.0034, 0.0062)))), uCloudShade); // cloudShade(), short
    lay(uAir[7].rgb * 0.7, clamp(1.0 - patches, 0.0, 1.0) * smoothstep(0.5, 4.0, depth));

    // No ring is a perfect circle: the sea under it moves
    vec4 stir = vec4(0.0);
    bool stirred = uTime - uStirred < 6.0;
    float fine = smoothstep(0.4, 0.05, pixel); // the small irregularities are lost far away
    if (stirred) {
      vec2 at = p + (vec2(soft(p * 0.9), soft(p.yx * 0.9 + 5.0)) - 0.5) * 0.3 * fine;
      float wide = max(length(dx), length(dy));
      for (int i = 0; i < RINGS; i++) stir += ripple(at, uRings[i], uTime, wide);
    }

    // Waves
    vec2 here = which(land);
    vec4 wave = vec4(0.0), surf = vec4(0.0);
    if (here.x > 0.0 && storm + calm > 0.02) {
      // The far ones are drawn larger too
      float lod = max(log2(length(vec2(dot(dx, vec2(0.62, 0.785)), dot(dy, vec2(0.62, 0.785)))) / 34.0 / 0.05), 0.0);
      float size = 34.0 * exp2(floor(lod));
      wave = drawn(roller(p, size), length(vec2(dot(dx, vec2(0.62, 0.785)), dot(dy, vec2(0.62, 0.785)))) * 1.4 / size, 0.0) * here.x * mix(0.25, 1.0, storm) * smoothstep(1.0, 0.8, fract(lod));
    }
    if (here.y > 0.0) surf = drawn(breaker(p, land.x), pixel / 21.0 * 1.5, 0.0) * here.y * smoothstep(1.2, 0.5, pixel);
    lay(uAir[7].rgb * 0.3, max(wave.y * 0.9, surf.y * 0.6));

    // The sky lies on it the flatter you look, most where the sun comes through and on the back of the waves
    float graze = pow(1.0 - max(view.y, 0.0), 4.0);
    float sunny = smoothstep(0.75, 1.15, patches);
    float dark = max(wave.y, surf.y);
    vec3 sky = mix(uHorizon, uZenith, clamp(view.y * 2.0 + 0.45, 0.0, 1.0));
    lay(sky, 0.03 + graze * mix(mix(0.12, 0.32, sunny), 0.16, storm) * mix(0.4, 1.0, smoothstep(60.0, 260.0, land.x)) * (1.0 - dark * 0.8) + max(wave.z, surf.z) * 0.16);

    // Under the sun it turns to light: cut dabs that lie across the road to the sun, and close up in the middle of it
    vec2 to = normalize(uSunDir.xz);
    float toSun = max(dot(normalize(ray.xz), to), 0.0);
    float path = max(pow(max(normalize(view + uSunDir).y, 0.0), mix(190.0, 90.0, storm)), (pow(toSun, 500.0) * 0.75 + pow(toSun, 50.0) * 0.4) * smoothstep(0.7, 1.0, graze)) * uSunStrength * mix(0.25, 1.0, sunny) * (1.0 - dark * 0.7);
    vec3 light = mix(uSunColor, vec3(1.0), 0.3);
    lay(light, path * path * 0.16);
    if (path > 0.02) {
      float dabs = marks(p, mat2(-to.y, to.x * 1.3, to.x, to.y * 1.3) * 0.11, vec2(0.0, uTime * 0.012), oct + 0.4).r;
      lay(light * (1.05 + path * 0.3), cut(dabs - mix(0.44, 0.15, smoothstep(0.0, 1.1, path)) - 0.05 * sin(uTime * 1.6 + soft(p * 0.7) * 25.0)) * smoothstep(0.02, 0.08, path));
    }

    // Ripples: few, thin, coming and going
    float line = cut(marks(p, mat2(0.94, 0.34, -0.34, 0.94) * 0.12, uTime * vec2(0.003, 0.008), oct + 0.5).r - 0.99 + mood * 0.42);
    lay(mix(sky, uCloudLight, 0.4), line * mix(0.42, 0.1, calm));

    if (stirred) {
      // Two strokes for each crest, thick in the middle and thin at the ends: dark where it leans to you, light on its back
      float side = dot(stir.xy, normalize(normalize(view.xz) - to * 0.5));
      float frayed = ((soft(p * 1.7 + 3.0) - 0.5) * 0.09 + (marks(p, mat2(0.94, 0.34, -0.34, 0.94) * 0.3, vec2(0.0), oct).r - 0.5) * 0.07) * fine;
      vec3 crest = foamInk(clamp(patches, 0.0, 1.0));
      lay(uAir[7].rgb * 0.6, cut(side - 0.09 - frayed) * 0.36);
      lay(crest, cut(-side - 0.1 - frayed) * 0.36);
      lay(crest, cut(-side - 0.2 - frayed) * 0.85);
    }

    #ifndef FAR
      if (uWet > 0.02 && pixel < 0.06) {
        vec3 drop = rainOn(p, ray, normalize(normalize(view.xz) - to * 0.5), pixel, uWet * 0.8) * smoothstep(0.06, 0.03, pixel);
        lay(uAir[7].rgb * 0.6, drop.y * 0.3);
        lay(seaFoam(0.8, depth, p), max(drop.x * 0.4, drop.z * 0.6));
      }
    #endif

    // Foam: lace along the land that comes and goes with the breakers, their white fronts, and what the wind tears off the crests
    float gentle = smoothstep(0.16, 0.08, abs(land.y) / max(abs(land.x), 1.0)); // on sand the swell runs a long way up
    float shore = land.x + vWorldPos.y * 20.0 * gentle * smoothstep(9.0, 3.0, land.x) + (soft(p * 0.4) - 0.5) * 2.2 + (soft(p * 1.3) - 0.5) * 0.6;
    float lap = fract(uTime * 0.125 + airNoise(p * 0.013) * 1.5 + 0.2);
    float edge = mix(1.9, 0.3, smoothstep(0.0, 0.3, lap) * smoothstep(1.0, 0.3, lap));
    float want = mix(0.85, 0.28, smoothstep(0.0, 0.7, shore - edge)) * smoothstep(5.0, 0.6, shore - edge);
    float torn = max(surf.w * mix(mix(0.1, 0.4, storm), 0.55, smoothstep(27.0, 13.0, land.x)), wave.w * mix(0.25, 0.62, storm));
    float f = -1.0;
    if (want > 0.01) f = want - 1.0 + marks(p, mat2(0.1), vec2(sin(uTime * 0.2), cos(uTime * 0.17)) * 0.012, oct).g;
    // Where it was stirred, lace that drifts apart
    if (stir.w > 0.01) f = max(f, min(stir.w * 0.95 + max(stir.z, 0.0) * 0.5, 0.7) - 1.0 + marks(p, mat2(0.42, 0.1, -0.1, 0.42), vec2(sin(uTime * 0.2), cos(uTime * 0.17)) * 0.012, oct).g);
    if (torn > 0.01) {
      // Small sharp pieces, stretched down the wave
      mat2 m = mat2(-0.785, 0.62 * 0.5, 0.62, 0.785 * 0.5) * 0.25;
      f = max(f, torn - 1.0 + marks(p, m, vec2(0.0), max(oct - 1.5, 0.0)).g * 0.62 + marks(p, m * 3.1, vec2(0.4), oct).g * 0.38);
    }
    lay(seaFoam(clamp(patches, 0.0, 1.0), depth, p), max(cut(f), max(wave.x * mix(0.1, 0.8, storm), surf.x * 0.75)));
    #ifndef FAR // drawn without blending: what the edge cuts off would come out black, at the foot of the cliffs
      page *= clamp((shore - edge) / max(fwidth(shore - edge), 0.001) + 0.5, 0.0, 1.0);
    #endif

    gl_FragColor = vec4(hazed(page.rgb / max(page.a, 0.001), ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= page.a;
  }`;

// A net of rings round the eye: close together as far as waves are seen as shapes, then wider and wider
function net() {
  const SPOKES = 288;
  const pos = [0, 0, 0];
  const index = [];
  for (let i = 0, r = 1.5; r < 13000; i++, r += r < 200 ? Math.min(r * 0.045, 2.2) : r * 0.12) {
    for (let k = 0; k < SPOKES; k++) {
      const a = (k / SPOKES) * Math.PI * 2;
      pos.push(Math.cos(a) * r, 0, -Math.sin(a) * r);
      const [b, c, d] = [1 + i * SPOKES + k, 1 + i * SPOKES + ((k + 1) % SPOKES), SPOKES];
      if (i) index.push(b - d, b, c, b - d, c, c - d);
      else index.push(0, b, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo;
}

// How far each point of the map is from the waterline, in metres and below 0 inland, next to the height of the bottom
function shoreMap({ data: heights, width: w, height: h }, cell) {
  const n = w * h;
  // The nearest point of the waterline known so far, relative to each point, in cells
  const [dx, dz, far] = [new Float32Array(n).fill(1e5), new Float32Array(n), new Float32Array(n).fill(1e12)]; // far is squared
  const tell = (i, x, z) => {
    const d = x * x + z * z;
    if (d >= far[i]) return;
    dx[i] = x;
    dz[i] = z;
    far[i] = d;
  };
  for (let z = 0, i = 0; z < h; z++) {
    for (let x = 0; x < w; x++, i++) {
      const here = heights[i];
      const crossed = (j, a, c) => {
        if (heights[j] < 0 === here < 0) return;
        const k = here / (here - heights[j]);
        tell(i, a * k, c * k);
      };
      if (x > 0) crossed(i - 1, -1, 0);
      if (x < w - 1) crossed(i + 1, 1, 0);
      if (z > 0) crossed(i - w, 0, -1);
      if (z < h - 1) crossed(i + w, 0, 1);
    }
  }
  // Down the map and up again, asking the neighbours
  for (const way of [1, -1]) {
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        const i = way > 0 ? r * w + c : n - 1 - r * w - c;
        if (c > 0) tell(i, dx[i - way] - way, dz[i - way]);
        if (r === 0) continue;
        const up = i - w * way;
        tell(i, dx[up], dz[up] - way);
        if (c > 0) tell(i, dx[up - way] - way, dz[up - way] - way);
        if (c < w - 1) tell(i, dx[up + way] + way, dz[up + way] - way);
      }
    }
  }
  // Rounded a little, for the breakers are parallel to it
  let off = new Float32Array(n);
  for (let i = 0; i < n; i++) off[i] = Math.min(Math.sqrt(far[i]) * cell, 400) * (heights[i] < 0 ? 1 : -1);
  for (let k = 0; k < 6; k++) {
    const step = k % 2 ? w : 1;
    const next = off.slice();
    for (let i = step; i < n - step; i++) next[i] = off[i] * 0.5 + (off[i - step] + off[i + step]) * 0.25;
    off = next;
  }
  const half = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    half[i * 2] = THREE.DataUtils.toHalfFloat(off[i]);
    half[i * 2 + 1] = THREE.DataUtils.toHalfFloat(heights[i]);
  }
  const tex = new THREE.DataTexture(half, w, h, THREE.RGFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  tex.userData.off = off;
  return tex;
}

// sky: the uniforms of the sky, so both share the colours of the day
// uniforms: what WAVES_GLSL and MARKS_GLSL need. ring(x, z, strength): for whatever comes up to the surface
export function createWater(scene, world, sky) {
  const sea = new THREE.TextureLoader().load(seaUrl);
  sea.wrapS = sea.wrapT = THREE.RepeatWrapping;
  sea.anisotropy = 4;
  const { uZenith, uHorizon, uCloudLight, uSunColor, uSunDir, uSunStrength } = sky;
  const uniforms = {
    ...air, ...world.land, ...wind, uZenith, uHorizon, uCloudLight, uSunColor, uSunDir, uSunStrength, uSea: { value: sea },
    uShore: { value: shoreMap(world.land.uHeight.value.image, 4) }, uRings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) }, uStirred: { value: -99 },
  };
  const geo = net();
  const shaders = { vertexShader: WATER_VERTEX, fragmentShader: WATER_FRAGMENT, uniforms };
  // Blended, but kept among the solid things: it goes after the ground and before the sky
  const near = new THREE.ShaderMaterial({ ...shaders, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor });
  for (const [mat, order] of [[new THREE.ShaderMaterial({ ...shaders, defines: { FAR: '' } }), 0.5], [near, 1.5]]) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'water';
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  // seaAt() of WAVES_GLSL near the eye, for whatever floats: the same words, so that it rides the waves you see
  const { off } = uniforms.uShore.value.userData;
  const { width: w, height: h } = uniforms.uShore.value.image;
  const stand = (f) => Math.max((Math.max(f - 0.7, 0) / 0.3) ** 1.7, Math.max(1 - f / 0.66, 0) ** 1.7);
  const wave = (at) => at - Math.floor(at);
  function levelAt(x, z) {
    const a = air.uAir.value;
    const [t, high, now] = [a[15], a[27], wind.uTime.value];
    const storm = smoothstep(0.55, 1.05, high);
    let y = (Math.sin(x * 0.042 + t * 1.12 + z * 0.022) * 0.55 + Math.cos(z * 0.058 - t * 0.9 + x * 0.018) * 0.38) * high * 0.22;
    const [gx, gz] = [Math.min(Math.max((x + ((w - 1) * 4) / 2) / 4, 0), w - 1.001), Math.min(Math.max((z + 1325) / 4, 0), h - 1.001)];
    const [i, u, v] = [Math.floor(gz) * w + Math.floor(gx), gx % 1, gz % 1];
    const land = lerp(lerp(off[i], off[i + 1], u), lerp(off[i + w], off[i + w + 1], u), v);
    const deep = world.getTerrainHeight(x, z);
    const far = smoothstep(8, 40, land) * smoothstep(-1.5, -4.5, deep);
    if (far > 0) {
      const [qx, qy] = [(z * 0.62 - x * 0.785) / 34, (x * 0.62 + z * 0.785) / 34];
      const at = (now * 0.9) / Math.sqrt(34) - qy - airNoise(qx * 0.5, qy * 0.35) * 2 - airNoise(qx * 1.9 + 9, qy * 1.1 + 9) * 0.35;
      const id = Math.floor(at + 0.32);
      y += (stand(wave(at)) - 0.25) * smoothstep(0.25, 0.72, airNoise(qx * 0.7 + id * 7.3, id * 3.1 + now * 0.03)) * far * lerp(0.16, 2.3, storm);
    }
    const near = smoothstep(-7, -2.4, deep) * smoothstep(1, 9, land);
    if (near > 0) {
      const at = now * 0.125 + land / 21 + airNoise(x * 0.013, z * 0.013) * 1.5 + airNoise(x * 0.06, z * 0.06) * 0.16;
      const id = Math.floor(at + 0.32);
      y += stand(wave(at)) * (0.35 + 0.65 * smoothstep(0.2, 0.6, airNoise(x * 0.017 + id * 5.7, z * 0.017 + id * 5.7))) * near * lerp(0.85, 1.4, storm);
    }
    return y;
  }
  let next = 0;
  return { uniforms, levelAt, ring(x, z, strength) {
    uniforms.uRings.value[next++ % RINGS].set(x, z, (uniforms.uStirred.value = wind.uTime.value), strength);
  } };
}
