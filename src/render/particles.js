import * as THREE from 'three';
import { fromMap, LAND_GLSL } from '../world/island.js';
import { seededRandom } from '../world/noise.js';
import { wind } from '../world/paint.js';
import { air, AIR_GLSL } from './air.js';
import puffsUrl from './puffs.webp';
import bitsUrl from './bits.webp';
import leavesUrl from './leaves.webp';

// What the wind carries: seeds, rain and its rings, spray, wheel spatter, smoke, and the cloud that pours over the Kettle.
// Everything is one painted card, many times. The GPU moves them, wrapped round the camera or fixed to a place.
// Each body sets at (world), across and along (half sides, world), uvAt (inside the painting), fade, and dark/lit colours.
const common = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uWind, uRain;
  uniform vec2 uBlown; // metres the air has travelled
  uniform vec3 uPale, uDark;
  varying vec2 vAt, vCard;
  varying vec4 vPaint; // dark tone rgb, fade
  varying vec3 vLit, vHere;
  ${LAND_GLSL}
  const vec2 WIND = vec2(0.62, 0.785); // it comes from the north-west
  vec4 pick(vec4 s) { return fract(sin(s * vec4(127.1, 311.7, 74.7, 269.5) + s.yzwx * 183.3) * 43758.5453); }
  // Nearest copy of a point that repeats every "span" metres, around a spot ahead of the camera
  vec2 around(vec2 cell, float span, float ahead) {
    vec2 look = normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-4);
    vec2 middle = cameraPosition.xz + look * span * ahead;
    return cell + floor((middle - cell) / span + 0.5) * span;
  }
  float rimOf(vec2 p, float span, float ahead) {
    vec2 look = normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-4);
    vec2 d = abs(p - cameraPosition.xz - look * span * ahead) / span;
    return 1.0 - smoothstep(0.38, 0.49, max(d.x, d.y));
  }
  vec3 right() { return vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); }
  vec3 upward() { return vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); }
  vec2 quarter(float s) { return vec2(mod(floor(s * 4.0), 2.0), floor(fract(s * 4.0) * 2.0)) * 0.5; }`;

const vertex = (body) => /* glsl */ `
  ${common}
  void main() {
    vec3 at = vec3(0.0), across = vec3(0.0), along = vec3(0.0), dark = uDark, lit = uPale;
    vec2 uvAt = uv;
    float fade = 1.0;
    ${body}
    vec3 here = at + across * position.x * 2.0 + along * position.y * 2.0;
    vAt = uvAt; vCard = uv; vPaint = vec4(dark, fade); vLit = lit; vHere = here;
    gl_Position = fade < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(here, 1.0);
  }`;

const fragment = (extra = '') => /* glsl */ `
  uniform sampler2D uMap;
  varying vec2 vAt, vCard;
  varying vec4 vPaint;
  varying vec3 vLit, vHere;
  ${LAND_GLSL}
  ${AIR_GLSL}
  void main() {
    vec4 paint = texture2D(uMap, vAt);
    float a = paint.a * vPaint.a;
    vec3 c = mix(vPaint.rgb, vLit, paint.r);
    ${extra}
    if (a < 0.004) discard;
    gl_FragColor = vec4(throughAir(c, vHere - cameraPosition), a);
    #include <colorspace_fragment>
  }`;

// Seeds, blades, flakes of bracken. Few enough that you follow one with your eyes.
const BIT = /* glsl */ `
  float speed = mix(0.75, 1.35, aSeed.z);
  vec2 cell = mod(aSeed.xy * 44.0 + uBlown * speed, 44.0);
  float sway = uTime * mix(1.2, 2.6, aSeed.w) + aSeed.x * 40.0;
  vec2 p = around(cell, 44.0, 0.42) + vec2(sin(sway * 0.7), cos(sway * 0.9)) * 0.7;
  float ground = max(landHeight(p), 0.0);
  at = vec3(p.x, ground + 0.25 + pow(aSeed.w, 1.6) * 4.2 + sin(sway) * 0.35, p.y);
  float turnBy = sway * mix(0.5, 1.6, aSeed.y);
  float size = mix(0.05, 0.12, aSeed.z);
  across = (right() * cos(turnBy) + upward() * sin(turnBy)) * size * mix(0.35, 1.0, abs(sin(sway * 0.8)));
  along = (upward() * cos(turnBy) - right() * sin(turnBy)) * size;
  float kind = floor(aSeed.y * 4.0);
  uvAt = vec2((kind + uv.x) * 0.25, uv.y);
  bool plant = kind == 1.0 || kind == 2.0;
  dark = plant ? vec3(0.14, 0.06, 0.025) : uDark;
  lit = plant ? vec3(0.62, 0.36, 0.13) : uPale;
  if (!plant) lit = mix(uDark, uPale, 0.7);
  // Close enough to have a shape, or not there at all
  float d = distance(at, cameraPosition);
  fade = (plant ? 0.9 : 0.5) * step(fract(aSeed.x * 7.3), 0.25 + uWind * 1.1) * (1.0 - uRain) * smoothstep(4.0, 7.0, d) * (1.0 - smoothstep(13.0, 19.0, d));`;

// Rain: hairlines, always about a pixel wide, that come and go in sheets. None near the lens or before a face.
const RAIN = /* glsl */ `
  float fall = mix(17.0, 24.0, aSeed.z);
  vec3 way = normalize(vec3(WIND.x * uWind * 14.0, -fall, WIND.y * uWind * 14.0));
  float y = mod(aSeed.y * 31.0 + aSeed.w * 97.0 - uTime * fall, 24.0);
  vec2 cell = mod(vec2(aSeed.x, fract(aSeed.y * 13.7)) * 60.0 + uBlown * 1.6, 60.0);
  vec2 p = around(cell, 60.0, 0.4);
  at = vec3(p.x, cameraPosition.y - 9.0 + y, p.y);
  float away = distance(at, cameraPosition);
  along = way * mix(0.45, 1.1, aSeed.z);
  across = normalize(cross(way, at - cameraPosition)) * away * 0.0011;
  dark = lit = mix(uDark, uPale, 0.75);
  fade = step(fract(aSeed.x * 9.1), uRain) * uRain * 0.55 * smoothstep(7.0, 14.0, away) * smoothstep(0.0, 3.0, at.y - max(landHeight(p), 0.0));
  fade *= 0.35 + 0.65 * smoothstep(-0.3, 0.8, sin(dot(p - uBlown, WIND) * 0.16 + sin(dot(p, vec2(-WIND.y, WIND.x)) * 0.09) * 1.7));`;

// Rings where drops land on the tarmac. The sea draws its own, in world/water.js.
const RING = /* glsl */ `
  float turn = uTime * mix(0.9, 1.5, aSeed.x) + aSeed.y * 7.0;
  vec4 r = pick(aSeed + floor(turn) * 0.171);
  float t = fract(turn);
  vec2 p = around(r.xy * 34.0, 34.0, 0.42);
  float ground = landHeight(p);
  float road = landLines(textureLod(uLines, linesUv(p), 0.0)).x;
  vec3 n = landNormal(textureLod(uRelief, gridUv(p), 0.0));
  at = vec3(p.x, ground + 0.05, p.y);
  float size = mix(0.03, 0.13, sqrt(t)) * mix(0.7, 1.3, r.z);
  across = normalize(cross(vec3(0.0, 0.0, 1.0), n)) * -size;
  along = normalize(cross(n, across)) * size;
  dark = lit = mix(uDark, uPale, 0.8);
  fade = uRain * (1.0 - t) * 0.4 * (1.0 - smoothstep(2.0, 2.6, road)) * rimOf(p, 34.0, 0.42);`;

// Spray thrown up where the swell meets the land, higher against rock than on sand
const SPRAY = /* glsl */ `
  float period = mix(3.6, 7.5, aSeed.x);
  float turn = uTime / period + aSeed.y;
  vec4 r = pick(aSeed + floor(turn) * 0.119);
  float t = fract(turn) * 2.6;
  float steep = aSpot.w;
  float high = mix(0.35, 3.4, steep) * (0.5 + uWind) * mix(0.5, 1.3, r.x);
  at = aSpot.xyz + vec3(r.y - 0.5, 0.0, r.z - 0.5) * 5.0;
  at.y = 0.15 + high * 4.0 * t * (1.0 - t) * 0.6 + high * 0.25;
  at.xz += WIND * t * t * (1.0 + uWind * 6.0);
  float size = mix(0.5, 1.7, steep) * mix(0.6, 1.25, t) * mix(0.7, 1.3, r.w);
  float a = (r.x - 0.5) * 1.2;
  across = (right() * cos(a) + upward() * sin(a)) * size;
  along = (upward() * cos(a) - right() * sin(a)) * size * 0.85;
  uvAt = quarter(r.z) + uv * 0.5;
  dark = uPale * 0.62;
  float d = distance(at, cameraPosition);
  fade = step(t, 1.0) * smoothstep(0.0, 0.14, t) * pow(max(1.0 - t, 0.0), 0.8) * mix(0.45, 0.85, steep) * (0.45 + uWind * 0.6) * (1.0 - smoothstep(260.0, 420.0, d)) * smoothstep(2.0, 6.0, d);`;

// Smoke from a chimney with somebody under it
const SMOKE = /* glsl */ `
  float t = fract(uTime * 0.085 + aSeed.x);
  at = aSpot.xyz + vec3(WIND.x, 0.0, WIND.y) * (t * 2.0 + t * t * (2.0 + uWind * 15.0)) + vec3(0.0, pow(t, 0.7) * mix(6.5, 2.6, uWind), 0.0);
  at.xz += vec2(sin(t * 9.0 + aSeed.y * 6.0), cos(t * 7.0 + aSeed.z * 6.0)) * 0.5 * t;
  float size = 0.34 + t * 2.3;
  float a = (aSeed.w - 0.5) * 1.4 + t * (aSeed.y - 0.5);
  across = (right() * cos(a) + upward() * sin(a)) * size;
  along = (upward() * cos(a) - right() * sin(a)) * size * 0.8;
  uvAt = quarter(aSeed.y) + uv * 0.5;
  dark = mix(uDark, uPale, 0.5);
  fade = smoothstep(0.0, 0.08, t) * pow(1.0 - t, 1.4) * 0.62;`;

// Dust, or in the rain dirty water, thrown by the back wheels
const WHEEL = /* glsl */ `
  float t = (uTime - aSpot.w) / mix(0.7, 1.5, aSeed.x);
  at = aSpot.xyz + aGo.xyz * t + vec3(WIND.x, 0.0, WIND.y) * uWind * t * 1.8;
  at.y += (1.0 - uRain) * t * 0.55 - uRain * t * t * 1.6;
  float size = aGo.w * mix(0.22, 1.0, sqrt(clamp(t, 0.0, 1.0)));
  float a = (aSeed.y - 0.5) * 1.6;
  across = (right() * cos(a) + upward() * sin(a)) * size * 1.5;
  along = (upward() * cos(a) - right() * sin(a)) * size * 0.8;
  uvAt = quarter(aSeed.z) + uv * 0.5;
  dark = mix(vec3(0.16, 0.1, 0.055), uDark, uRain);
  lit = mix(vec3(0.56, 0.42, 0.27), uPale, uRain * 0.8);
  fade = t < 0.0 || t > 1.0 ? 0.0 : (1.0 - t) * mix(0.55, 0.7, uRain);`;

// Cloud lying on the Kettle, pouring over the edge and thinning out on the way down
const SPILL = /* glsl */ `
  float t = fract(uTime * mix(0.012, 0.02, aSeed.x) * (0.6 + uWind) + aSeed.y);
  vec2 p = aSpot.xz + vec2(mix(150.0, -190.0, pow(t, 1.25)), (aSeed.z - 0.5) * 70.0 + t * 30.0);
  float size = mix(26.0, 62.0, aSeed.w) * mix(0.75, 1.15, t);
  float over = smoothstep(0.42, 0.62, t);
  at = vec3(p.x, max(landHeight(p), aSpot.y * (1.0 - over * 0.85)) + size * mix(0.34, 0.1, over), p.y);
  float a = (aSeed.x - 0.5) * 0.7;
  across = (right() * cos(a) + upward() * sin(a)) * size * 1.7;
  along = (upward() * cos(a) - right() * sin(a)) * size * 0.75;
  uvAt = quarter(aSeed.z) + uv * 0.5;
  dark = mix(uDark, uPale, 0.78);
  float d = distance(at, cameraPosition);
  fade = uSpill * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.6, t) * smoothstep(size * 1.2, size * 3.2, d) * (1.0 - smoothstep(800.0, 1300.0, d)) * 0.62;`;

// Low banks of mist sliding over the fields, long and flat
const BANK = /* glsl */ `
  vec2 cell = mod(aSeed.xy * 300.0 + uBlown * mix(0.5, 0.9, aSeed.z), 300.0);
  vec2 p = around(cell, 300.0, 0.4);
  float size = mix(14.0, 34.0, aSeed.w);
  float ground = max(landHeight(p), 0.0);
  at = vec3(p.x, ground + size * 0.09, p.y);
  across = right() * size;
  along = vec3(0.0, size * mix(0.13, 0.22, aSeed.z), 0.0);
  uvAt = quarter(aSeed.y) + uv * 0.5;
  lit = uMist; dark = mix(uMist, uDark, 0.1);
  float d = distance(at, cameraPosition);
  fade = clamp(uMistiness, 0.0, 1.0) * mix(0.22, 0.48, aSeed.x) * rimOf(p, 300.0, 0.4) * smoothstep(26.0, 62.0, d) * (1.0 - smoothstep(12.0, 40.0, ground - uMistFloor)) * smoothstep(-1.5, 1.0, landHeight(p)) * smoothstep(0.88, 0.97, landNormal(textureLod(uRelief, gridUv(p), 0.0)).y);`;

// Seen this large, the grain drawn in a puff would turn into scales: only its broad shape is kept
const broad = 'paint = textureLod(uMap, vAt, 3.6); a = paint.a * vPaint.a; c = mix(vPaint.rgb, vLit, paint.r);';
// Cards sink softly into the ground instead of being cut by it
const soft = (metres) => `a *= smoothstep(0.0, ${metres.toFixed(2)}, vHere.y - max(landHeight(vHere.xz), 0.0));`;

export function createParticles(scene, world, chimneys) {
  const rand = seededRandom(4711);
  const loader = new THREE.TextureLoader();
  const maps = Object.fromEntries(Object.entries({ puffs: puffsUrl, bits: bitsUrl, leaves: leavesUrl }).map(([k, url]) => [k, loader.load(url)]));
  const uniforms = {
    ...world.land, ...air, uTime: wind.uTime, uWind: wind.uWind, uBrush: wind.uBrush,
    uRain: { value: 0 }, uSpill: { value: 0 }, uMist: { value: new THREE.Color() }, uMistiness: { value: 0 }, uMistFloor: { value: 0 }, uBlown: { value: new THREE.Vector2() },
    uPale: { value: new THREE.Color() }, uDark: { value: new THREE.Color() },
  };

  function cards(count, map, body, { spots, header = '', extra, uniforms: own } = {}) {
    const geo = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    geo.index = plane.index;
    for (const name of ['position', 'uv']) geo.setAttribute(name, plane.attributes[name]);
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(rand), 4));
    if (spots) geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
    geo.instanceCount = count;
    const mat = new THREE.ShaderMaterial({
      vertexShader: header + vertex(body), fragmentShader: fragment(extra),
      uniforms: { ...uniforms, ...own, uMap: { value: maps[map] } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    scene.add(mesh);
    return mesh;
  }

  // The coast, one spot every dozen metres. w: how steep the land comes out of the water.
  const coast = [];
  for (let z = -1300; z < 1300; z += 8) {
    for (let x = -2050; x < 2050; x += 8) {
      const y = world.getTerrainHeight(x, z);
      if (y < -1.2 || y > 0.4 || rand() < 0.35) continue;
      const rise = Math.max(...[[9, 0], [-9, 0], [0, 9], [0, -9]].map(([a, b]) => world.getTerrainHeight(x + a, z + b)));
      if (rise > 0.5) coast.push(x, 0, z, THREE.MathUtils.smoothstep(rise, 1.2, 7));
    }
  }
  // The brink of the Kettle: the steepest step from west to east
  const brink = [];
  for (let k = 0; k < 64; k++) {
    const v = 236 + (k / 64) * 172;
    let [best, drop] = [548, 0];
    for (let u = 532; u < 584; u += 2) {
      const step = world.getTerrainHeight(...fromMap(u + 4, v)) - world.getTerrainHeight(...fromMap(u, v));
      if (step > drop) [best, drop] = [u + 4, step];
    }
    const [x, z] = fromMap(best, v);
    brink.push(x, world.getTerrainHeight(x, z), z, 0);
  }

  const spot = 'attribute vec4 aSpot;\n';
  const PUFFS = 9;
  cards(26, 'bits', BIT);
  const rain = cards(900, 'bits', RAIN, { extra: 'a = vPaint.a * (1.0 - abs(vCard.x - 0.5) * 2.0) * smoothstep(0.0, 0.5, vCard.y) * smoothstep(1.0, 0.7, vCard.y); c = vLit;' });
  const rings = cards(70, 'bits', RING, {
    extra: 'float ringR = length(vCard - 0.5) * 2.0; c = vLit; a = vPaint.a * smoothstep(0.62, 0.8, ringR) * smoothstep(1.0, 0.88, ringR) * (0.45 + 0.55 * step(0.3, airNoise(vCard * 7.0 + vHere.xz * 3.0)));',
  });
  cards(coast.length / 4, 'puffs', SPRAY, { spots: coast, header: spot, extra: 'a *= smoothstep(0.4, 0.8, paint.r);' });
  const smoke = cards(chimneys.length * PUFFS, 'puffs', SMOKE, { spots: chimneys.flatMap((c) => Array.from({ length: PUFFS }, () => [c.x, c.y, c.z, 0]).flat()), header: spot });
  smoke.geometry.attributes.aSeed.array.forEach((_, i, a) => i % 4 || (a[i] = ((i / 4) % PUFFS) / PUFFS));
  const spill = cards(64, 'puffs', SPILL, { spots: brink, header: `uniform float uSpill;\n${spot}`, extra: broad + soft(26) });

  const banks = cards(46, 'puffs', BANK, { header: 'uniform vec3 uMist; uniform float uMistiness, uMistFloor;\n', extra: `${broad} a *= pow(max(1.0 - length(vCard - 0.5) * 2.0, 0.0), 0.8) * 1.3; ${soft(2.2)}` });

  const SLOTS = 48;
  const wheel = cards(SLOTS, 'puffs', WHEEL, { spots: new Array(SLOTS * 4).fill(-99), header: `attribute vec4 aGo;\n${spot}`, extra: `a *= smoothstep(0.52, 0.86, paint.r); ${soft(0.3)}` });
  const from = wheel.geometry.attributes.aSpot;
  const go = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * 4), 4);
  wheel.geometry.setAttribute('aGo', go);
  let slot = 0;
  let rolled = 0;
  let turned = 0; // of the wheels, in radians. They stop while you read, the speed does not.

  function update(dt, elapsed, now, car) {
    uniforms.uRain.value = now.rain;
    uniforms.uSpill.value = now.spill;
    uniforms.uMistiness.value = now.mistDensity * 240;
    uniforms.uMistFloor.value = air.uAir.value[22];
    uniforms.uMist.value.copy(now.mist);
    uniforms.uBlown.value.x += 0.62 * dt * (0.5 + now.wind * 8);
    uniforms.uBlown.value.y += 0.785 * dt * (0.5 + now.wind * 8);
    uniforms.uPale.value.copy(now.cloudLight).lerp(now.sunColor, now.sunStrength * 0.3);
    uniforms.uDark.value.copy(now.cloudDark).lerp(now.horizon, 0.3);
    rain.visible = rings.visible = now.rain > 0.03;
    spill.visible = now.spill > 0.02;
    banks.visible = now.mistDensity > 0.0004;

    const speed = Math.abs(car.speed);
    rolled += Math.abs(car.wheelSpin - turned) * 0.42;
    turned = car.wheelSpin;
    if (speed < 2 || rolled < 0.55) return;
    rolled = 0;
    if (now.rain < 0.1 && car.onRoad && world.puddleAt(car.position.x, car.position.z)) return; // no dust out of a puddle
    const [s, c] = [Math.sin(car.yaw), Math.cos(car.yaw)];
    const loose = car.onRoad ? 0.5 : 1; // tarmac gives little dust
    for (const side of [-0.95, 0.95]) {
      const x = car.position.x + c * side + s * 1.5;
      const z = car.position.z - s * side + c * 1.5;
      from.setXYZW(slot, x + (Math.random() - 0.5) * 0.3, world.getTerrainHeight(x, z) + 0.18, z + (Math.random() - 0.5) * 0.3, elapsed);
      const back = 0.12 * car.speed;
      go.setXYZW(slot, s * back + c * side * 0.5 + Math.random() - 0.5, 0.35 + Math.random() * (0.4 + now.rain * 1.6), c * back - s * side * 0.5 + Math.random() - 0.5,
        (0.35 + speed * 0.05) * (now.rain > 0.3 ? 0.8 : loose));
      slot = (slot + 1) % SLOTS;
    }
    from.needsUpdate = go.needsUpdate = true;
  }

  // The chimneys that go out for a season: who is 'shop' or 'cafe'
  function hearth(who, open) {
    const index = chimneys.findIndex((c) => c[who]);
    if (index < 0) return;
    const points = smoke.geometry.attributes.aSpot;
    for (let i = 0; i < PUFFS; i++) points.setY(index * PUFFS + i, open ? chimneys[index].y : -100);
    points.needsUpdate = true;
  }
  return { update, hearth, cards };
}
