import * as THREE from 'three';
import roads from '../island/roads.json';
import { air, AIR_GLSL } from '../render/air.js';
import { calm, gustAt } from './acting.js';
import { fromMap, LAND_GLSL } from './island.js';
import { createLeaves, RUN } from './leaves.js';
import { clamp, seededRandom, smoothstep } from './noise.js';
import { wind } from './paint.js';
import { placeAt, PLACES } from './places.js';

// What nobody on Lossay explains: fireflies in the Dark Mile, a cold flame at the foot of the paths, a gust full of leaves, and a sea that lights up when you touch it.
// They use no words and no icon. Orange stays the colour of a house with somebody in it, so none of these lights is warm.
const EVENING = { first: 270, again: 80, over: 330 }; // metres from the middle of the wood
const HUSH = 16; // seconds after the horn before the last firefly dares again

/* ---------- Lights ---------- */
// Each body sets at (world), size (half a side, metres), wide (how much wider than high), shine, ink, kind
const [DOT, FLAME, POOL] = [0, 1, 2];
const vertex = (body) => /* glsl */ `
  attribute vec4 aSeed, aSpot;
  uniform float uTime, uOut; // uOut: how many are out, 0 to 1
  varying vec2 vCard;
  varying vec4 vInk; // colour, shine
  varying vec2 vKind; // what it is, its own time
  ${AIR_GLSL}
  ${LAND_GLSL}
  vec4 pick(vec4 s) { return fract(sin(s * vec4(127.1, 311.7, 74.7, 269.5) + s.yzwx * 183.3) * 43758.5453); }
  // One light: it comes on at once and takes its time to go. t: 0 to 1
  float flash(float t) { return smoothstep(0.0, 0.07, t) * (1.0 - smoothstep(0.16, 0.68, t)); }
  void main() {
    vec3 at = vec3(0.0), ink = vec3(1.0);
    float size = 0.3, wide = 1.0, shine = 0.0, kind = ${DOT}.0;
    ${body}
    float d = distance(at, cameraPosition);
    shine *= exp(-d * (0.004 + uAir[1].w * 0.9)); // the mist drinks them
    vCard = uv * 2.0 - 1.0; vInk = vec4(ink, shine); vKind = vec2(kind, uTime + aSeed.x * 40.0);
    vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    if (kind > 1.5) { // lies on the ground
      vec3 n = landNormal(textureLod(uRelief, gridUv(at.xz), 0.0));
      right = normalize(cross(vec3(0.0, 0.0, 1.0), n)) * -1.0;
      up = normalize(cross(n, right));
    } else size = clamp(size, d * 0.0085, kind < 0.5 ? d * 0.04 : 9.0); // far away it is still a point, and close to the lens it is no moon
    gl_Position = shine < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(at + (right * position.x * wide + up * position.y) * 2.0 * size, 1.0);
  }`;

// Added to the picture, in display values
const FRAGMENT = /* glsl */ `
  varying vec2 vCard, vKind;
  varying vec4 vInk;
  void main() {
    vec2 p = vCard;
    float r = length(p);
    vec3 c;
    if (vKind.x < 0.5) c = mix(vInk.rgb, vec3(1.0), 0.55) * smoothstep(0.13, 0.05, r) * 1.7 + vInk.rgb * (0.5 * exp(-r * r * 24.0) + 0.2 * exp(-r * r * 5.0));
    else if (vKind.x < 1.5) {
      // A drop with a long point, that leans and licks
      float y = (p.y + 0.42) / 1.25, t = vKind.y;
      p.x += (sin(p.y * 4.2 - t * 3.1) * 0.06 + sin(p.y * 9.0 - t * 5.3) * 0.025) * smoothstep(-0.4, 0.7, p.y);
      float w = 0.2 * (y < 0.0 ? sqrt(max(0.0, 1.0 - y * y * 38.0)) : pow(max(1.0 - y, 0.0), 1.5) * (1.0 + y));
      float body = smoothstep(w, w * 0.72, abs(p.x)) * step(0.004, w), heart = smoothstep(w * 0.62, w * 0.4, abs(p.x)) * step(0.004, w) * smoothstep(0.55, 0.2, y);
      r = length(vec2(p.x, p.y + 0.3));
      c = vInk.rgb * body * 0.8 + vec3(0.8, 1.0, 0.95) * heart * 0.95 + vInk.rgb * (0.3 * exp(-r * r * 9.0) + 0.1 * exp(-r * r * 3.0));
    } else c = vInk.rgb * 0.42 * exp(-r * r * 4.0);
    gl_FragColor = vec4(c * vInk.a * smoothstep(1.0, 0.7, r), 1.0);
  }`;

// They keep near their spot, and each one blinks when it likes. Stay a while without moving and they fall into step.
// The headlights ask, and the light runs from trunk to trunk. The horn puts them all out.
const FIREFLY = /* glsl */ `
  float slow = uTime * mix(0.55, 1.0, aSeed.x) * uStir, a = aSeed.y * 6.283;
  at = aSpot.xyz + vec3(sin(slow * 0.42 + a) + 0.45 * sin(slow * 1.1 + aSeed.z * 9.0), 0.3 * sin(slow * 0.7 + aSeed.w * 8.0), cos(slow * 0.35 + aSeed.z * 6.283) + 0.45 * cos(slow * 1.27 + a)) * 1.3;
  float t = fract(uTime / mix(2.8, 6.0, aSeed.z) + aSeed.w);
  at.y += 0.3 * smoothstep(0.0, 0.5, t); // it climbs while it shines
  // They make room for whoever goes through
  for (int i = 0; i < 2; i++) {
    vec2 off = at.xz - uMind[i].xy;
    float near = smoothstep(uMind[i].z, 0.0, length(off));
    at.xz += normalize(off + 1e-4) * near * uMind[i].z * 0.75;
    at.y += near * uMind[i].z * 0.3;
  }
  float far = distance(aSpot.xz, uFrom), shy = aSeed.x * 0.1;
  shine = mix(flash(t), flash(fract((uTime - far / 13.0) / 3.4 + shy)), smoothstep(aSeed.w * 0.7, aSeed.w * 0.7 + 0.3, uStep));
  float asked = (uTime - uAsked - far / 26.0) / 1.5 - shy;
  if (asked > 0.0 && asked < 3.0) shine = flash(fract(asked)) * (1.25 - floor(asked) * 0.25);
  float hushed = uTime - uHushed - far / 60.0;
  shine *= 1.0 - smoothstep(0.0, 0.12, hushed) * (1.0 - smoothstep(0.0, 1.5, hushed - 3.0 - ${HUSH - 5}.0 * aSeed.z));
  shine *= smoothstep(0.0, 0.12, uOut * 1.12 - aSeed.y) * (1.0 - smoothstep(150.0, 230.0, distance(at, cameraPosition)));
  ink = mix(vec3(0.74, 0.92, 0.24), vec3(0.93, 0.95, 0.4), aSeed.w);
  size = mix(0.26, 0.5, aSeed.x * aSeed.x);`;

// aSpot: which kind, how large, how far from the leader, metres over the ground
const WISP = /* glsl */ `
  float turn = uTime * mix(0.5, 0.9, aSeed.x) + aSeed.y * 6.283;
  at = uWisp.xyz + vec3(cos(turn) * aSpot.z, aSpot.w + (sin(uTime * 1.1 + aSeed.z * 6.0) * 0.12 + sin(uTime * 0.63) * 0.1) * step(0.01, aSpot.w), sin(turn) * aSpot.z);
  kind = aSpot.x;
  size = aSpot.y;
  ink = mix(vec3(0.34, 0.86, 0.8), vec3(0.42, 0.72, 0.95), aSeed.w);
  shine = uWisp.w * (0.86 + 0.14 * sin(uTime * 5.1 + aSeed.x * 9.0) * sin(uTime * 3.3));
  if (kind > 1.5) at.y = landHeight(at.xz) + 0.12;`;

// Mareel: the glitter of a warm autumn sea, in the shallows only. It follows the back of each swell.
const MAREEL = /* glsl */ `
  float turn = uTime / mix(1.1, 2.6, aSeed.x) + aSeed.y * 9.0, t = fract(turn);
  vec4 r = pick(aSeed + floor(turn) * 0.137);
  const float SPAN = 90.0;
  vec2 look = normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-4), middle = cameraPosition.xz + look * SPAN * 0.4, p = r.xy * SPAN;
  p += floor((middle - p) / SPAN + 0.5) * SPAN;
  float deep = -landHeight(p);
  float patches = smoothstep(0.38, 0.62, airNoise(p * 0.07 + uTime * 0.05) * 0.6 + airNoise(p * 0.3 - uTime * 0.2) * 0.4);
  at = vec3(p.x, swellAt(p) + 0.07, p.y);
  size = mix(0.14, 0.34, r.z);
  wide = 1.7;
  ink = mix(vec3(0.16, 0.62, 0.95), vec3(0.3, 0.9, 0.85), r.w);
  shine = uOut * flash(t) * patches * smoothstep(0.02, 0.2, deep) * smoothstep(3.2, 0.9, deep) * smoothstep(2.0, 5.0, distance(at, cameraPosition));`;

// Thrown one by one. aSpot: where from and when. aGo: which way, and how long it lasts, under 0 for those of the sea
const SPARK = /* glsl */ `
  float t = (uTime - aSpot.w) / abs(aGo.w);
  at = aSpot.xyz + aGo.xyz * (1.0 - exp(-t * abs(aGo.w) * 1.6)) / 1.6;
  at.xz += vec2(sin(uTime * 2.1 + aSeed.x * 9.0), cos(uTime * 1.7 + aSeed.y * 9.0)) * 0.12 * t * step(0.0, aGo.w);
  ink = aGo.w < 0.0 ? mix(vec3(0.16, 0.62, 0.95), vec3(0.3, 0.9, 0.85), aSeed.w) : mix(vec3(0.34, 0.86, 0.8), vec3(0.42, 0.72, 0.95), aSeed.w);
  size = aGo.w < 0.0 ? mix(0.07, 0.15, aSeed.z) : mix(0.16, 0.3, aSeed.z);
  shine = t < 0.0 || t > 1.0 ? 0.0 : smoothstep(0.0, 0.06, t) * pow(1.0 - t, 1.3) * (0.75 + 0.25 * sin(uTime * 9.0 + aSeed.x * 30.0));`;

// Leaves and bits of bracken in the gust. aSpot: where, and how much of it you see. aGo: heading, tilt, roll, half its length. leaves.js moves them.
const LEAF = /* glsl */ `
  vec3 stem = vec3(cos(aGo.x) * cos(aGo.y), sin(aGo.y), sin(aGo.x) * cos(aGo.y)), side = vec3(-sin(aGo.x), 0.0, cos(aGo.x)), top = cross(side, stem);
  vec3 n = cos(aGo.z) * top + sin(aGo.z) * side;
  at = aSpot.xyz;
  vec3 eye = normalize(cameraPosition - at);
  float d = distance(at, cameraPosition), size = aGo.w * aSpot.w * max(1.0, d / 28.0) * smoothstep(0.6, 3.2, d); // one that brushes the lens must not hide everything
  along = stem * size;
  across = (cos(aGo.z) * side - sin(aGo.z) * top + 0.22 * normalize(cross(stem, eye))) * size; // curled: even on its edge it has some width
  uvAt = vec2((floor(aSeed.x * 4.0) + uv.x) * 0.25, uv.y);
  // Lit on the side of the sun, and lit through when the sun is behind it
  float sun = dot(n * sign(dot(n, eye)), uAir[2].xyz) * uAir[2].w;
  vec3 ink = aSeed.w < 0.4 ? vec3(0.5, 0.3, 0.1) : aSeed.w < 0.75 ? vec3(0.36, 0.16, 0.065) : vec3(0.6, 0.46, 0.2);
  lit = ink * dot(uPale, vec3(0.36)) * (0.5 + 0.7 * max(sun, 0.0) + max(-sun, 0.0) * vec3(1.15, 1.0, 0.5));
  dark = lit * vec3(0.4, 0.36, 0.42);
  fade = step(0.01, aSpot.w);`;

// The spot along a path, `s` metres from the road
function along({ points, at }, s) {
  let i = 1;
  while (i < at.length - 1 && at[i] < s) i++;
  const k = clamp((s - at[i - 1]) / (at[i] - at[i - 1]), 0, 1);
  return [0, 1].map((c) => points[i - 1][c] + (points[i][c] - points[i - 1][c]) * k);
}
function nearest({ points, at }, x, z) {
  let [best, s] = [Infinity, 0];
  for (let i = 0; i < points.length; i += 2) {
    const d = Math.hypot(points[i][0] - x, points[i][1] - z);
    if (d < best) [best, s] = [d, at[i]];
  }
  return [best, s];
}
const PATHS = roads.paths.map((points) => {
  let long = 0;
  return { points, at: points.map((p, i) => (long += i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0)), get long() { return long; } };
});

export function createWonders({ scene, world, particles, weather, journal, car, foot, audio, passage }) {
  const rand = seededRandom(1997);
  const some = (a, b) => a + Math.random() * (b - a);
  const height = world.getTerrainHeight;
  const warm = () => !['january', 'thursday'].includes(journal.stage); // fireflies and mareel leave the winter to the northern lights
  const mind = [new THREE.Vector4(), new THREE.Vector4()];
  const shared = { ...world.land, ...air, uTime: wind.uTime, uBrush: wind.uBrush };

  function lights(spots, body, uniforms = {}, header = '') {
    const geo = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    geo.index = plane.index;
    for (const name of ['position', 'uv']) geo.setAttribute(name, plane.attributes[name]);
    geo.instanceCount = spots.length / 4;
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(spots.length).map(rand), 4));
    geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
    const mat = new THREE.ShaderMaterial({
      vertexShader: header + vertex(body), fragmentShader: FRAGMENT, uniforms: { ...shared, uOut: { value: 0 }, ...uniforms },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    return mesh;
  }

  /* ---------- Fireflies ---------- */
  const wood = fromMap(694, 276);
  const homes = [];
  const home = (x, z, y) => homes.push(x, height(x, z) + y, z, 0);
  // Along the road through the wood, low among the trunks, and fewer and fewer towards the road that goes round the island
  world.roadSamples.forEach((p, i) => {
    const far = Math.hypot(p.x - wood[0], p.z - wood[1]);
    if (far > 150) return;
    const n = world.roadNormalsXZ[i];
    for (let k = 0; k < (far < 85 ? 15 : 2); k++) {
      const side = (rand() < 0.5 ? -1 : 1) * (0.5 + rand() ** 1.4 * 26);
      home(p.x + n.x * side + rand() * 4 - 2, p.z + n.z * side + rand() * 4 - 2, 0.35 + rand() ** 1.7 * 3.4);
    }
  });
  // And a few by the two ruins with a rowan, and where the chapel stands
  for (const id of ['compagnie', 'sorti']) {
    const { x, z } = PLACES.find((p) => p.id === id);
    for (let k = 0; k < 18; k++) {
      const [a, r] = [rand() * 6.283, 6 + rand() * 20];
      home(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.4 + rand() * 1.6);
    }
  }
  const flies = lights(homes, FIREFLY, {
    uMind: { value: mind }, uFrom: { value: new THREE.Vector2() }, uStep: { value: 0 }, uStir: { value: calm ? 0.25 : 1 }, uAsked: { value: -99 }, uHushed: { value: -99 },
  }, 'uniform vec4 uMind[2];\nuniform vec2 uFrom;\nuniform float uStep, uStir, uAsked, uHushed;\n');
  const fly = flies.material.uniforms;
  let greeted = false; // once they are all out, the light runs through the wood by itself
  let quiet = 0; // seconds you have not moved

  // The road does not get dark by itself. In the wood it does, for as long as you are there: once a season for whoever drives past, then for whoever turns in.
  // It falls when you arrive, not when you wake up there, and it waits for the end of the rain.
  let evening = null; // nothing yet: whatever the weather has kept from the last time
  let away = false;
  function dusk({ x, z }) {
    evening ??= weather.passing;
    const far = Math.hypot(x - wood[0], z - wood[1]);
    const { darkness, rain } = weather.current;
    if (evening) {
      if (warm() && (foot.state.active || far < EVENING.over)) return;
      if (weather.passing) journal.evening = journal.stage;
      evening = false;
    } else if (far > (journal.evening === journal.stage ? EVENING.again : EVENING.first)) away = true;
    else if (away && rain < 0.3) [away, evening] = [false, warm() && darkness < 0.6];
  }

  function fireflies(dt, you, still) {
    const { darkness, rain } = weather.current;
    fly.uOut.value = warm() ? smoothstep(0.45, 0.84, darkness) * (1 - smoothstep(0.05, 0.4, rain)) : 0;
    const near = Math.hypot(you.x - wood[0], you.z - wood[1]) < 160;
    quiet = still ? quiet + dt : 0;
    fly.uStep.value = clamp(fly.uStep.value + (quiet > 7 ? dt / 9 : -dt / 2.5), 0, 1);
    if (still) fly.uFrom.value.set(you.x, you.z);
    if (fly.uOut.value < 0.3) greeted = false;
    else if (!greeted && near && fly.uOut.value > 0.9) {
      greeted = true;
      flash();
    }
    flies.visible = fly.uOut.value > 0.01;
  }
  const from = () => fly.uFrom.value.set(car.state.position.x, car.state.position.z);
  function flash() {
    from();
    fly.uAsked.value = wind.uTime.value + 0.25;
  }
  function horn() {
    from();
    fly.uHushed.value = wind.uTime.value;
  }

  /* ---------- Will-o’-the-wisp ---------- */
  // It waits by a footpath, a little way in from the road. Come closer and it goes on ahead, at your own pace, to the end of the path.
  // Some paths keep to the verge at first: it waits where they leave it.
  for (const p of PATHS) p.start = p.at.reduce((last, s, i) => (s < p.long / 2 && world.queryRoad(...p.points[i]).dist < 7 ? s : last), 0) + 18;
  const wisp = lights([
    FLAME, 0.78, 0, 1.3, FLAME, 0.42, 0.8, 1.6, FLAME, 0.32, 1.25, 0.95, POOL, 3.4, 0, 0,
  ], WISP, { uWisp: { value: new THREE.Vector4() } }, 'uniform vec4 uWisp;\n');
  const flame = wisp.material.uniforms.uWisp.value;
  const trip = { path: null, s: 0, led: 0, shine: 0 };
  const followed = new Set(); // until the light changes
  function lead(dt, you, speed) {
    const { darkness, rain } = weather.current;
    const eerie = smoothstep(0.6, 0.85, darkness) * (1 - smoothstep(0.05, 0.4, rain));
    if (eerie < 0.05) followed.clear();
    const found = PATHS.filter((p) => !followed.has(p)).map((p) => [p, ...nearest(p, you.x, you.z)]).sort((a, b) => a[1] - b[1])[0];
    const want = found && found[1] < 170 && found[0];
    if (want !== trip.path && trip.shine < 0.01) Object.assign(trip, { path: want || null, s: want && Math.max(want.start, foot.state.active ? found[2] + 16 : 0), led: 0 });
    const { path } = trip;
    let lost = false; // you went past it: it goes out, and comes on again in front of you
    if (path) {
      const [far, mine] = nearest(path, you.x, you.z);
      const goal = clamp(foot.state.active && far < 30 ? mine + 13 : trip.s, path.start, path.long - 0.5);
      lost = goal - trip.s > 22;
      if (lost && trip.shine < 0.01) trip.s = goal;
      const go = clamp((goal - trip.s) * 0.9, -1.2, speed * 1.2 + 1.6) * dt;
      trip.s += go;
      if (go > 0) trip.led += go;
      let [x, z] = along(path, trip.s);
      const [ax, az] = along(path, trip.s + 2);
      const aside = 1.9 * Math.sin(wind.uTime.value * 0.55); // from one side of the path to the other, or your own back would hide it
      const pace = Math.hypot(ax - x, az - z) || 1;
      [x, z] = [x - ((az - z) / pace) * aside, z + ((ax - x) / pace) * aside];
      flame.set(x, height(x, z), z, 0);
      const close = Math.hypot(x - you.x, z - you.z);
      if (trip.led > 50 && trip.s > path.long - 2 && close < 11 && trip.shine > 0.5) {
        // There. It has nothing else to show you.
        followed.add(path);
        trip.shine = 0;
        for (let k = 0; k < 34; k++) {
          const [a, out] = [k * 2.4, some(0.2, 1.5)];
          spark(x, flame.y + 1.2, z, Math.cos(a) * out, some(0.5, 3.4), Math.sin(a) * out, some(2.2, 6));
        }
      }
    }
    trip.shine = clamp(trip.shine + (want && want === path && !lost && !followed.has(path) ? dt / 2.5 : -dt / 1.2), 0, 1);
    flame.w = trip.shine * eerie;
    wisp.visible = flame.w > 0.01;
  }

  /* ---------- The sea ---------- */
  const mareel = lights(new Array(2600 * 4).fill(0), MAREEL);
  const SPARKS = 110;
  const sparks = lights(new Array(SPARKS * 4).fill(-99), SPARK, {}, 'attribute vec4 aGo;\n');
  const born = sparks.geometry.attributes.aSpot;
  const go = new THREE.InstancedBufferAttribute(new Float32Array(SPARKS * 4).fill(1), 4);
  sparks.geometry.setAttribute('aGo', go);
  let slot = 0;
  function spark(x, y, z, vx, vy, vz, life) {
    born.setXYZW(slot, x, y, z, wind.uTime.value);
    go.setXYZW(slot, vx, vy, vz, life);
    slot = (slot + 1) % SPARKS;
    born.needsUpdate = go.needsUpdate = true;
  }
  let waded = 0;
  function sea(you, speed, dt) {
    const { darkness, rain } = weather.current;
    const out = !warm() ? 0 : smoothstep(0.86, 0.97, darkness) * (1 - rain * 0.7);
    air.uAir.value[31] = out * (0.72 + 0.2 * Math.sin(wind.uTime.value * 0.23));
    mareel.material.uniforms.uOut.value = out;
    mareel.visible = out > 0.01;
    // Whatever you stir lights up
    if (out < 0.2 || !foot.state.active || !(foot.state.depth > 0.03) || height(you.x, you.z) > 0.1) return;
    waded += speed * dt;
    if (waded < 0.22) return;
    waded = 0;
    for (let k = 0; k < 3; k++) spark(you.x + some(-0.35, 0.35), Math.max(0, height(you.x, you.z)) + some(0.03, 0.12), you.z + some(-0.35, 0.35), some(-0.5, 0.5), 0, some(-0.5, 0.5), -some(0.7, 2.2));
  }

  /* ---------- The leaves ---------- */
  // Now and then a gust you see coming in the grass picks up all the dead leaves on its way. It crosses in front of you, and lets go of them further on.
  const LEAVES = 2000;
  const flight = createLeaves(LEAVES, height);
  const leaves = particles.cards(LEAVES, 'leaves', LEAF, { header: 'attribute vec4 aSpot, aGo;\nuniform vec4 uAir[8];\n', extra: 'if (a < 0.4) discard;' });
  leaves.material.depthWrite = true; // cut out of paper: they hide each other
  for (const [name, list] of [['aSpot', flight.at], ['aGo', flight.pose]]) leaves.geometry.setAttribute(name, new THREE.InstancedBufferAttribute(list, 4).setUsage(THREE.DynamicDrawUsage));
  leaves.visible = false;
  let next = some(150, 300); // seconds of dry daylight
  let sound = null;
  // Where you will be by then: further on along the road, for whoever drives on it
  function ahead({ x, z }, yaw, metres) {
    const [sx, sz] = [-Math.sin(yaw), -Math.cos(yaw)];
    const { index, dist } = world.queryRoad(x, z);
    const run = !foot.state.active && dist < 6 && world.roadRuns.find((r) => r.includes(index));
    if (!run) return [x + sx * metres, z + sz * metres];
    const i = run.indexOf(index);
    const [a, b] = [Math.max(0, i - 1), Math.min(run.length - 1, i + 1)].map((k) => world.roadSamples[run[k]]);
    const way = (b.x - a.x) * sx + (b.z - a.z) * sz > 0 ? 1 : -1;
    const there = world.roadSamples[run[clamp(i + way * Math.round(metres / 4), 0, run.length - 1)]]; // one every 4 metres
    return [there.x, there.z];
  }
  function raise(you, yaw, speed) {
    const pace = 5 + wind.uWind.value * 9; // of the gusts in the grass
    const [x, z] = ahead(you, yaw, 11 + Math.abs(speed) * (RUN / pace + 1.5));
    const from = [x - 0.92 * RUN, z - 0.39 * RUN];
    next = 0.5; // not the place, or no gust: look again
    if (height(x, z) < 1 || height(...from) < 1 || world.coverAt(x, z).wood > 0.4 || world.snowAt(x, z) || gustAt(...from) < 0.5) return;
    flight.start(x, z, pace);
    next = some(...(placeAt(you.x, you.z)?.id === 'bouilloire' ? [240, 400] : [480, 840]));
  }
  function gust(dt, you, yaw, speed) {
    const { rain, darkness } = weather.current;
    if (!flight.flying && !calm && rain < 0.2 && darkness < 0.7 && (next -= dt) < 0) raise(you, yaw, speed);
    leaves.visible = flight.flying;
    if (leaves.visible) {
      const { position: { x, y, z }, yaw: way } = car.state;
      flight.update(dt, { x, y, z, yaw: way, vx: -Math.sin(way) * car.state.speed, vz: -Math.cos(way) * car.state.speed }, foot.state.active ? you : null);
      leaves.geometry.attributes.aSpot.needsUpdate = leaves.geometry.attributes.aGo.needsUpdate = true;
    }
    const { mixer } = audio;
    if (!mixer.on) return;
    if (leaves.visible) sound ||= mixer.play('wind/heather', { bus: 'air', loop: true, gain: 0, rate: 1.25 });
    if (!sound) return;
    mixer.glide(sound.gain, leaves.visible ? 0.9 * flight.on(you.x, you.z) : 0, 0.3);
    if (!leaves.visible) sound = sound.stop(0.6) ?? null;
  }

  const last = new THREE.Vector3();
  function update(dt) {
    const { active, position, room, camYaw } = foot.state;
    if (!dt) return;
    if (room || passage.state.shot) {
      for (const mesh of [flies, wisp, mareel, sparks, leaves]) mesh.visible = false;
      flight.stop();
      sound = sound?.stop(0.6) ?? null;
      return;
    }
    sparks.visible = true;
    const you = active ? position : car.state.position;
    const speed = Math.min(12, Math.hypot(you.x - last.x, you.z - last.z) / dt); // you may have been carried off
    last.copy(you);
    const van = car.state.position;
    mind[0].set(van.x, van.z, 2.6 + Math.min(1.6, Math.abs(car.state.speed) * 0.12), 0);
    mind[1].set(position.x, position.z, active ? 1.5 : 0.001, 0);
    dusk(you);
    fireflies(dt, you, speed < 0.15);
    lead(dt, you, speed);
    sea(you, speed, dt);
    gust(dt, you, active ? camYaw : car.state.yaw, car.state.speed);
  }

  return { update, flash, horn, gust: () => (next = 0), get evening() { return evening ?? weather.passing; } };
}
