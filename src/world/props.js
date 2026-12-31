import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as build from './builders.js';
import { createShelter } from './flora.js';
import { burrow } from './leftovers.js';
import { wornMesh } from './worn.js';
import { createTraces } from './traces.js';
import { createRocks, driftwood } from './rocks.js';
import { PEOPLE, SIGHTS } from '../story.js';
import { createAnimals } from './animals.js';
import { actor, calm, film, gustAt, oneOf, play, shoot, SHOT } from './acting.js';
import { createFlocks } from './flocks.js';
import { fromMap, LAND_GLSL } from './island.js';
import { seededRandom } from './noise.js';
import { air } from '../render/air.js';
import { isTalking } from '../ui/speech.js';
import { createWindows, looseGate, washing, windsock } from './smalls.js';
import { artTexture, createCutout, createShade, paint, CLOUD_GLSL, underClouds, wind } from './paint.js';

// How tall each card is, hat and fence post included
const TALL = { iain: 1.86, calum: 1.98 };

const EARSHOT = 45; // metres, for the horn of the van
const says = (who, ...acts) => acts.map((cues) => film(who, cues));
// Iain is drawn from both sides, for whatever he has only on one of them. back: who he is once he has turned round.
const iain = (who, back) => ({
  alone: says(who, '3 46', '3 18, 3-2 1, 3 30', '3 24, 3-2 9, 3 20'),
  gust: film(who, '3-vent 4, 3 2, 3-vent 6, 3-2 3, 3 6'),
  waits: says(who, '3 26, 3-2 1, 3 14', 'passe 2, . 7, passe 3, 3 22'),
  // His hands draw it: the swell, how small, how big, listen, over there, who knows
  tells: says(who, 'passe 2, 4 5, 4-2 4, 4 4, 4-2 5, 4 3, passe 2', 'passe 1, 5 13, passe 2, . 15, passe 2', 'passe 2, 2 9, passe 1, 2 11, passe 2', 'passe 1, 7 17, passe 2', 'passe 1, 6 10, passe 3', '. 8, passe 2, . 9, passe 2'),
  // The head, the shoulders, the feet, a little too far. Then he stays there for a while, whatever happens.
  turns: (folded, why) => [...film(who, `${folded ? '3-tourne' : 'tourne'} 1.5, tourne-2 1.5`), ...film(back, `cale 2, passe 2, ${why === 'sea' ? '3' : '.'} 22`)],
  calls: film(who, '3 3, passe 2, salut-2 2, salut 4, salut-2 3, salut 4, salut-2 3, salut 14, salut-2 3, salut 5, passe 3, 3 20'),
});
const IAIN = [iain('iain', 'iain-gauche'), iain('iain-gauche', 'iain')];
// Calum has a hand on his post, so he has one side only. He turns his head over it, and then his shoulders.
// ponytail: that side is the one the road sees, with the hill on the right. From the field behind him he looks away from it, he would need his other profile.
const CALUM = {
  alone: says('calum', '. 54', '. 22, cligne 1, . 34', '. 6, 4 44, . 12', '. 5, passe 3, 5 3, 6 3, 5 3, 6 3, 5 3, 6 3, 5 10, passe 3, . 30', '. 12, incline 2, 4 30, cligne 1, 4 14, . 8'),
  gust: film('calum', 'vent 4, . 2, vent 6, . 2, vent 3, . 8'),
  glance: film('calum', '. 3, 2 20, cligne 1, . 8'),
  nods: film('calum', '. 4, incline 2, 3 7, incline 3, . 26'), // the slightest one
  comes: film('calum', '2 6, tourne 1.5, tourne-2 1.5, face-bas 3, face 26'), // the eyes, the cap, the shoulders
  listens: says('calum', 'face 18, face-cligne 1, face 22', 'face 12, face-bas 4, face 26'),
  goes: film('calum', 'face-colline 5, retour 1.5, incline 2, . 24'),
};
// The door goes through these, a hand's width at a time
const EFFIE = {
  door: ['effie', 'effie-1-2', 'effie-2', 'effie-2-3', 'effie-3'],
  home: says('effie', '3 44', '3 20, 3-cligne 1, 3 30', '3 12, 3-boit 11, 3 26'),
};

// A painting of an open door, seen through a real hole in the wall. Whatever is orange in it is lit from inside.
const OPENING = [0.1, 0.02, 0.9, 0.945]; // where the painted frame stops, in the drawing: left, bottom, right, top
function createDoorway(names, tall) {
  const mats = Object.fromEntries(names.map((name) => {
    const mat = paint({ map: artTexture(name), alphaTest: 0.5, emissive: '#ffffff' }, { brushed: false });
    mat.onBeforeCompile = (shader) => {
      underClouds(shader, 0.85); // like the wall round it
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `
        vec3 hue = diffuseColor.rgb;
        float home = max(smoothstep(0.08, 0.56, hue.r - hue.b), smoothstep(0.93, 1.0, hue.r));
        float inside = step(0.13, vMapUv.x) * step(vMapUv.x, 0.87) * step(vMapUv.y, 0.9); // the frame stays in the dark
        totalEmissiveRadiance *= hue * (0.13 + 0.72 * home) + vec3(0.5, 0.42, 0.32) * smoothstep(0.2, 0.9, dot(hue, vec3(0.333))) * (1.0 - home) * inside; // white hair takes the lamp too
        diffuseColor.rgb *= 1.0 - 0.9 * home;`);
    };
    return [name, mat];
  }));
  const [l, b, r, t] = OPENING;
  const sheet = new THREE.PlaneGeometry(r - l, t - b).translate(0, (t - b) / 2, 0);
  const uv = sheet.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, l + uv.getX(i) * (r - l), b + uv.getY(i) * (t - b));
  const mesh = new THREE.Mesh(sheet);
  mesh.scale.set(tall * artTexture(names[0]).userData.aspect, tall, 1);
  mesh.show = (name) => (mesh.material = mats[name]);
  mesh.show(names[0]);
  return mesh;
}

// Lamplight on the grass in front of every lit window and door, draped over the land as one mesh.
// It multiplies what is already there, so the grass keeps its own colour. spots: { x, z, turn (the way the light goes), w }
function lampLight(spots, height) {
  const c = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 128);
  ctx.filter = 'blur(7px)';
  const fade = ctx.createLinearGradient(0, 128, 0, 14);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(1, '#000');
  ctx.fillStyle = fade;
  ctx.fill(new Path2D('M46 134H82L106 20H22Z'));
  const geo = mergeGeometries(spots.map(({ x, z, turn, w }) => {
    const [reach, wide, s, k] = [3.6, w * 1.5 + 1.6, Math.sin(turn), Math.cos(turn)];
    const sheet = new THREE.PlaneGeometry(wide, reach, 4, 4).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, reach / 2 + 0.05);
    const p = sheet.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [a, b] = [p.getX(i), p.getZ(i)];
      const [px, pz] = [x + a * k + b * s, z - a * s + b * k];
      p.setXYZ(i, px, height(px, pz) + 0.05, pz);
    }
    return sheet;
  }));
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  return new THREE.Mesh(geo, mat);
}

// In the rain every lit window also hangs upside down in the wet road, drawn out towards whoever looks. spots as above.
function wetGlow(spots, land) {
  const geo = new THREE.InstancedBufferGeometry();
  const sheet = new THREE.PlaneGeometry(1, 1, 1, 10);
  geo.index = sheet.index;
  for (const name of ['position', 'uv']) geo.setAttribute(name, sheet.attributes[name]);
  geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(({ x, z, turn, w }) => [x, z, turn, w])), 4));
  geo.instanceCount = spots.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...land, ...wind },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    vertexShader: /* glsl */ `
      attribute vec4 aSpot;
      varying vec3 vAt;
      varying vec2 vLandAt;
      uniform float uWet;
      ${LAND_GLSL}
      void main() {
        vec2 to = cameraPosition.xz - aSpot.xy;
        float far = length(to);
        to /= far;
        float high = max(cameraPosition.y - landHeight(aSpot.xy), 0.5);
        // Where the bottom and the top of the window (0.9 and 2.4 m) come back from a flat mirror, and a little further for the ripples
        float t = mix(far * 0.6 / (0.6 + high), far * 3.6 / (3.6 + high), uv.y);
        vec2 p = aSpot.xy + to * t + vec2(-to.y, to.x) * position.x * aSpot.w * mix(1.0, 1.25, uv.y);
        vAt = vec3(uv, dot(to, vec2(sin(aSpot.z), cos(aSpot.z))));
        vLandAt = p;
        gl_Position = uWet < 0.05 || vAt.z < 0.05 || far > 120.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p.x, landHeight(p) + 0.05, p.y, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vAt;
      varying vec2 vLandAt;
      ${LAND_GLSL}
      ${CLOUD_GLSL}
      void main() {
        // Cut into dabs lying across the view, no two alike, which tremble with the drops
        float row = vAt.y * 9.0 + pNoise(vec2(vAt.y * 7.0, 3.0)) * 3.0 + pNoise(vec2(vAt.x * 3.0, uTime * 2.2)) * 0.6;
        float own = pHash(vec2(floor(row) + 0.5, floor(uTime * 4.0) * 0.13));
        float dab = step(0.16, own) * smoothstep(0.5, 0.4, abs(vAt.x - 0.5 + (own - 0.5) * 0.34) * (0.85 + own * 0.9)) * smoothstep(0.0, 0.2, fract(row)) * smoothstep(1.0, 0.72, fract(row));
        float hard = mix(0.06, 1.0, smoothstep(2.9, 2.3, landLines(texture2D(uLines, linesUv(vLandAt))).x)); // tarmac shines, grass hardly
        // Added to what is on screen as it is, so these are display values
        gl_FragColor = vec4(vec3(0.7, 0.33, 0.06) * dab * hard * uWet * smoothstep(0.0, 0.12, vAt.y) * (1.0 - vAt.y * vAt.y) * smoothstep(0.05, 0.4, vAt.z), 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// Places everything on the island. Positions are in the units of Lossay's map (tools/island/map.jpg).
export function createWorldProps(scene, world, sky) {
  const rand = seededRandom(190012);
  const height = world.getTerrainHeight;
  const solid = (x, z, r) => world.block({ x, z, r });
  const clear = (x, z, r) => world.solids.push({ x, z, r }); // what is put down later keeps its distance, feet and wheels do not mind
  // A box w by d, its middle at a, b in the frame of whatever stands at x, z
  const boxed = (x, z, turn, w, d, a = 0, b = 0, more) => world.block({ x: x + a * Math.cos(turn) + b * Math.sin(turn), z: z - a * Math.sin(turn) + b * Math.cos(turn), w, d, turn, ...more });
  // The four walls of build.ruin(w, d), with the way in at the front
  function roofless(x, z, turn, w, d) {
    const half = w / 2 - 0.7;
    for (const [long, wide, a, b] of [[w, 0.55, 0, d / 2], [half, 0.55, -w / 2 + half / 2, -d / 2], [half, 0.55, w / 2 - half / 2, -d / 2], [0.55, d, -w / 2, 0], [0.55, d, w / 2, 0]]) boxed(x, z, turn, wide === d ? 0.95 : long, wide === d ? d : 0.95, a, b, { r: Math.hypot(long, wide) / 2 });
  }

  const place = (object, x, z, turn = 0, sink = 0) => {
    object.position.set(x, height(x, z) - sink, z);
    object.rotation.y = turn;
    scene.add(object);
    return object;
  };
  // Makes a thing solid as it stands, see wrap() in island.js
  function hard(object) {
    object.updateWorldMatrix(true, true);
    const made = [];
    object.traverse((o) => o.isMesh && made.push(...world.wrap([o.geometry], o.matrixWorld)));
    return (object.userData.solids = made);
  }
  // A spot next to the road, "off" metres to one side (negative for the other), and the turn that faces the road
  function beside(u, v, off, along = 0) {
    const i = world.roadNear(u, v);
    const [p, n, t] = [world.roadSamples[i], world.roadNormalsXZ[i], world.roadTangents[i]];
    const x = p.x + n.x * off + t.x * along;
    const z = p.z + n.z * off + t.z * along;
    return { x, z, i, turn: Math.atan2(n.x * Math.sign(off), n.z * Math.sign(off)) };
  }
  // Nearest spot around a point that passes the test
  function settle(x, z, ok, reach = 60) {
    for (let r = 0; r < reach; r += 1.5) {
      for (let a = 0; a < 6.28; a += r ? 2 / r : 7) {
        const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        if (ok(height(px, pz), px, pz)) return [px, pz];
      }
    }
    return [x, z];
  }
  const rocks = createRocks(world);
  scene.add(rocks.mesh);
  const walls = []; // the middle of every length, for whoever keeps clear of them
  const chimneys = [];
  const tufts = [];
  const plants = { fougere: [], ombelle: [], ronce: [], ajonc: [], bruyere: [], roseaux: [], prele: [] };
  // Grass left standing around the foot of something w by d
  function skirt(x, z, w, d, turn, dice = rand) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const around = 2 * (w + d);
    for (let k = 0; k < around; k += 0.34) {
      const [px, pz] = k < w ? [k - w / 2, -d / 2] : k < w + d ? [w / 2, k - w - d / 2] : k < 2 * w + d ? [w * 1.5 + d - k, d / 2] : [-w / 2, 2 * w + d * 1.5 - k];
      if (pz < 0 && Math.abs(px) < 1) continue; // the door
      const out = 1 + (0.1 + dice() * 0.35) / Math.max(w, d);
      tufts.push(x + (px * c + pz * s) * out, z + (pz * c - px * s) * out);
    }
  }
  const houses = []; // { x, z, turn, w, d }
  const spill = []; // see lampLight
  const late = []; // that of the café, which is dark in January
  const paths = []; // [x, z, the point of the road] from the doors, no wall may cross them
  const onPath = (x, z) => paths.some(([a, b, to]) => {
    const t = Math.min(1, Math.max(0, ((x - a) * (to.x - a) + (z - b) * (to.z - b)) / ((to.x - a) ** 2 + (to.z - b) ** 2)));
    return Math.hypot(x - a - (to.x - a) * t, z - b - (to.z - b) * t) < 3.4;
  });
  // The front of a house looks at the road, across a small forecourt: 4 m of grass at least, and a path worn to the door
  function home(u, v, off, { w = 8, d = 5.6, along = 0, smoke = false, ...look } = {}) {
    const near = beside(u, v, off, along);
    const room = Math.max(0, world.roadHalfWidths[near.i] + 4 + d / 2 - Math.abs(off));
    const s = beside(u, v, off + Math.sign(off) * room, along);
    const [c, k] = [Math.cos(s.turn), Math.sin(s.turn)];
    // It stands as high as its middle, or as its doorstep if the ground comes down to it from the road
    const step = [0, 0.7].flatMap((out) => [-0.8, 0, 0.8].map((a) => [a, -d / 2 - (look.porch ? 1.45 : 0) - out]));
    s.y = Math.max(height(s.x, s.z), ...step.map(([a, b]) => height(s.x + a * c + b * k, s.z - a * k + b * c) + 0.16));
    const sunk = s.y - 0.2;
    const ground = (x, z) => height(s.x + x * c + z * k, s.z - x * k + z * c) - sunk;
    const make = () => build.house(w, d, { ...look, ground });
    const built = place(look.work ? build.apart(u, make) : make(), s.x, s.z, s.turn);
    built.position.y = sunk;
    for (const o of built.userData.spill) {
      const turn = s.turn + o.turn;
      (look.work === 'cafe' ? late : spill).push({ x: s.x + Math.cos(turn) * o.x + Math.sin(turn) * o.out, z: s.z - Math.sin(turn) * o.x + Math.cos(turn) * o.out, turn, w: o.w });
    }
    skirt(s.x, s.z, w + 0.3, d + 0.3, s.turn, look.work && seededRandom(v));
    boxed(s.x, s.z, s.turn, w, d, 0, 0, { r: w * 0.56 });
    if (look.porch) boxed(s.x, s.z, s.turn, 1.9, 1.5, 0, -d / 2 - 0.7);
    built.updateMatrixWorld();
    world.wrap(built.userData.loose, built.matrixWorld);
    // You climb the doorsteps. The van does not.
    for (const o of built.userData.steps) {
      const at = { x: s.x + o.x * c + o.z * k, z: s.z - o.x * k + o.z * c, w: o.w, d: o.d, turn: s.turn };
      world.raise({ ...at, y: sunk + o.y, on: 'stone' });
      if (sunk + o.y > height(at.x, at.z) + 0.1) world.block({ ...at, low: true, water: true }, false);
    }
    if (look.shed) boxed(s.x, s.z, s.turn, 2.35, d * 0.66 + 0.1, w / 2 + 1.1, d * 0.08);
    world.mow(s.x, s.z, w * 0.5 + 3.4);
    const door = d / 2 + (look.porch ? 1.9 : 0.6);
    if (Math.abs(off) < 20) {
      paths.push([s.x - k * door, s.z - c * door, world.roadSamples[s.i]]);
      world.tread(...paths.at(-1));
    }
    houses.push({ x: s.x, z: s.z, turn: s.turn, w, d, porch: !!look.porch, y: s.y });
    if (look.lit || smoke) chimneys.push(new THREE.Vector3(s.x + c * (w / 2 - 0.4), s.y + (look.thatched ? 5.6 : 6.9), s.z - k * (w / 2 - 0.4)));
    if (look.shop) chimneys.at(-1).shop = true;
    if (look.work === 'cafe') chimneys.at(-1).cafe = true;
    return s;
  }

  /* ---------- Lossay Pier ---------- */
  const pierEnd = world.roadNear(846, 412);
  const pierRun = world.roadRuns.find((r) => r[0] === pierEnd || r.at(-1) === pierEnd);
  const inland = pierRun[0] === pierEnd ? pierRun : [...pierRun].reverse();
  const end = world.roadSamples[pierEnd];
  const out = new THREE.Vector3().subVectors(end, world.roadSamples[inland[4]]).setY(0).normalize();
  place(build.jetty(), end.x + out.x * 5, end.z + out.z * 5, Math.atan2(out.x, out.z)).position.y = end.y - 0.55;
  world.raise({ x: end.x + out.x * 15.5, z: end.z + out.z * 15.5, turn: Math.atan2(out.x, out.z), w: 9.5, d: 29, y: end.y + 0.05 });
  for (const a of [0, 7, 14, 21]) world.mow(end.x + out.x * a, end.z + out.z * a, 7);
  boxed(end.x + out.x * 5, end.z + out.z * 5, Math.atan2(out.x, out.z), 4.4, 2.9, -4.6, -2); // the waiting room
  for (const a of [8, 14.5, 21, 27.5]) world.block({ x: end.x + out.x * a + out.z * 4, z: end.z + out.z * a - out.x * 4, r: 0.3, low: true }, false); // the bollards
  // Creels, rope and boxes along its edges, on the deck
  const gear = [[6, -3.6], [7.8, -3.2], [10.2, -3.7], [16, 3.3], [17.6, 3.5], [22, -3.4], [26, 3.4]].map(([a, b]) => [end.x + out.x * a - out.z * b, end.z + out.z * a + out.x * b, 0.85 + rand() * 0.35, end.y + 0.05]);
  for (const [x, z] of gear) world.block({ x, z, r: 0.3, low: true }, false);
  // The van has just rolled off the ferry
  const start = { position: world.roadSamples[inland[1]], ahead: world.roadSamples[inland[5]] };

  /* ---------- Kilmoran. One lit bookshop, the rest is dark after the season. ---------- */
  home(792, 372, 11, { w: 10.5, d: 6, ink: '#d9ab52', door: '#35586a', trim: '#efe6d2', lit: true, shop: true });
  home(799, 374, 12, { door: '#8d3f35', lit: true, porch: true });
  home(785, 369, 11, { w: 8, thatched: true });
  home(777, 367, 13, { door: '#46607a', shed: 1 });
  home(797, 373, -12, { w: 7.4, door: '#5d4a3f' });
  home(788, 370, -11.5, { ink: '#dfe0d8', door: '#46607a', porch: true });
  home(780, 368, -13, { w: 9, shed: 1 });
  home(766, 364, 14, { door: '#8d3f35' });

  /* ---------- Glen Ardal, white houses thrown over a hillside ---------- */
  const croft = home(528, 462, 13, { w: 9.8, d: 6, door: '#3f7f7a', lit: true, shed: 1 });
  home(522, 452, 34, { w: 8, thatched: true });
  home(536, 474, -28, { w: 7.6, door: '#8d3f35', porch: true });
  home(538, 432, 30, { w: 7.2 });
  home(552, 497, 22, { w: 8.2, lit: true, thatched: true });
  home(520, 440, 62, { w: 7.4, shed: 1 });
  const box = beside(528, 462, 4.6, -7);
  hard(place(build.postbox(), box.x, box.z));

  /* ---------- Bealach na Gaoithe: the weather station, on the edge ---------- */
  const passNormal = world.roadNormalsXZ[world.roadNear(566, 338)];
  const pass = beside(566, 338, passNormal.x < 0 ? 8 : -8);
  const station = place(build.weatherStation((x, z) => height(pass.x + x, pass.z + z) - height(pass.x, pass.z), world.land), pass.x, pass.z);
  hard(station);

  const ravenAt = [pass.x, height(pass.x, pass.z) + 2.55, pass.z];

  /* ---------- Rubha an Iar: the lighthouse, and Effie's house below it ---------- */
  const [lhX, lhZ] = fromMap(204, 317.5);
  const [aim, lhY] = [0.4, Math.min(...[[-5, 0], [5, 0], [0, -5], [0, 5], [9, 3]].map(([a, b]) => height(lhX + a, lhZ + b))) + 0.7];
  const fromTower = (x, z) => [lhX + x * Math.cos(aim) + z * Math.sin(aim), lhZ - x * Math.sin(aim) + z * Math.cos(aim)];
  const light = place(build.lighthouse((x, z) => height(...fromTower(x, z)) - lhY), lhX, lhZ, aim);
  light.position.y = lhY;
  const keeper = fromTower(10.4, 1.8);
  clear(lhX, lhZ, 5.6);
  world.block({ x: lhX, z: lhZ, r: 5.1 }, false); // at the height of a knee: there is a way between it and the house
  boxed(...keeper, aim, 8.5, 5.6);
  boxed(...keeper, aim, 2.35, 3.8, 5.35, 0.45);
  world.mow(...keeper, 7.5);
  houses.push({ x: keeper[0], z: keeper[1], turn: aim, w: 8.5, d: 5.6 });
  skirt(...keeper, 8.8, 5.9, aim);
  const lastHouse = home(232, 320, 12, { w: 8.4, ink: '#efe9dc', trim: '#c9c1b6', lit: true, thatched: true, open: true });

  /* ---------- Four people at home. They come after all the others, which are known by their place in the list. ---------- */
  const work = {
    epicerie: home(254, 327, 12, { w: 9.6, d: 5.8, ink: '#efebe0', trim: '#2b2b34', roofing: build.TIMBER, roof: '#454955', lit: true, work: 'epicerie' }),
    gravure: home(462, 288, 13, { w: 8.4, d: 5.6, ink: '#efece4', trim: '#b9aba0', lit: true, work: 'gravure', shed: 1, door: '#3c3a45' }),
    tissage: home(546, 484, 14, { w: 8.6, d: 4.8, ink: '#94816c', trim: '#e4ddcd', what: build.TIMBER, roofing: build.TIMBER, roof: '#6c7680', smoke: true, work: 'tissage' }),
    baie: home(591, 516, 14, { w: 9.6, d: 5.8, ink: '#f0ece0', trim: '#c9bfae', roof: '#767380', lit: true, work: 'rhona' }),
    cafe: home(771, 366, -13, { w: 9.2, d: 5.6, ink: '#f1ead8', trim: '#2f6a70', roof: '#686b76', lit: true, work: 'cafe' }),
  };
  const cafe = work.cafe;
  const front = place(build.cafeFront(9.2, 5.6, (x, z) => height(cafe.x + x * Math.cos(cafe.turn) + z * Math.sin(cafe.turn), cafe.z - x * Math.sin(cafe.turn) + z * Math.cos(cafe.turn)) - cafe.y + 0.2), cafe.x, cafe.z, cafe.turn);
  front.position.y = cafe.y - 0.2;
  for (const part of front.children) if (part.name === 'open') hard(part);
  // Two sheep at the shop. They are not customers, they like the wall.
  for (const [art, a, b, tall] of [['mouton-couche', 2.3, 3.6, 0.74], ['mouton-couche-2', -3.1, 4.3, 0.78]]) {
    const s = work.epicerie;
    const { position: p } = place(createCutout(art, tall), s.x + a * Math.cos(s.turn) - b * Math.sin(s.turn), s.z - a * Math.sin(s.turn) - b * Math.cos(s.turn), 0, 0.02);
    world.block({ x: p.x, z: p.z, r: 0.4, low: true }, false);
  }
  const way = beside(546, 484, 5, -17);
  hard(place(build.roadBoard(), way.x, way.z, way.turn + Math.PI / 2, 0.04));

  /* ---------- Tràigh Bhàn ---------- */
  const [bx, bz] = fromMap(384, 290);
  let seatZ = bz;
  while (height(bx, seatZ) > 1.55 && seatZ > bz - 160) seatZ -= 1;
  const beachSeat = {
    position: new THREE.Vector3(bx, height(bx, seatZ), seatZ),
    lookTarget: new THREE.Vector3(bx - 130, 6, seatZ - 26),
    radius: 5.5,
  };
  const gaze = new THREE.Vector3().subVectors(beachSeat.lookTarget, beachSeat.position).setY(0).normalize();
  beachSeat.back = gaze.clone().negate();
  // A trunk the sea left there, across the view. It lies with the slope, half sunk.
  const log = place(driftwood(world.land), bx, seatZ, Math.atan2(gaze.z, -gaze.x), -0.1);
  const [far, near] = [1.7, -1.7].map((t) => height(bx + Math.sin(log.rotation.y) * t, seatZ + Math.cos(log.rotation.y) * t));
  log.rotation.order = 'YXZ';
  log.rotation.x = -Math.atan2(far - near, 3.4);
  hard(log);
  rocks.dab(bx, seatZ, log.rotation.y, 1.9, 5.4);
  beachSeat.perch = beachSeat.position.clone().addScaledVector(beachSeat.back, 0.42).setY(beachSeat.position.y + 0.27);
  for (const [name, ahead, side, scale, turn] of [['split', 5.2, 4.6, 0.42, 1], ['lone', 3.4, -4.6, 0.46, 2.6], ['tall', 17, 13, 0.8, 3.6]]) {
    rocks.add(name, bx + gaze.x * ahead - gaze.z * side, seatZ + gaze.z * ahead + gaze.x * side, { turn, scale, sink: 0.08 });
  }
  const boat = place(build.rowboat(), bx + 17, seatZ + 2, 1.9);
  boat.position.y += 0.2;
  hard(boat);
  const wet = (low, high) => (y, x, z) => y > low && y < high && world.coverAt(x, z).sand > 0.2;
  const animals = createAnimals(scene, world);
  for (const [art, dx, low, high, flip] of [['vache', -24, 0.08, 0.35, false], ['vache', -30, 0.02, 0.2, true], ['vache', 32, 0.5, 1.3, false], ['vache-brune', 46, 1.6, 2.6, true]]) {
    animals.cow(art, ...settle(bx + dx, seatZ - 8, wet(low, high), 90), flip, art === 'vache-brune');
  }

  /* ---------- Standing stones queuing at the end of the road ---------- */
  const queue = beside(478, 262, 6, 0);
  const [qt, qn] = [world.roadTangents[queue.i], world.roadNormalsXZ[queue.i]];
  for (let i = 0; i < 7; i++) {
    // The end of the queue stands further off, so that from the road nobody hides behind the next
    let [x, z] = [queue.x + qt.x * (i - 5) * 3.3 + qn.x * (5 - i) * 0.9, queue.z + qt.z * (i - 5) * 3.3 + qn.z * (5 - i) * 0.9];
    const road = world.queryRoad(x, z); // it bends here
    const off = Math.max(0, road.width + 1.4 - road.dist) * Math.sign(road.lateral);
    [x, z] = [x + world.roadNormalsXZ[road.index].x * off, z + world.roadNormalsXZ[road.index].z * off];
    rocks.add(`queue-${i}`, x, z, { turn: Math.atan2(qt.x, qt.z) + (rand() - 0.5) * 0.4, stand: 0.8 });
    skirt(x, z, 1, 0.7, 0);
  }

  /* ---------- The phone box, and the two sheep who use it ---------- */
  const call = beside(606, 512, 5.6, -4);
  place(build.phoneBox(), call.x, call.z, call.turn + Math.PI, 0.05);
  place(createCutout('moutons-cabine', 2.12), call.x, call.z, 0, -0.1);
  solid(call.x, call.z, 1);

  /* ---------- Two ruins: the chapel with nine small stones, and the house of the missing book ---------- */
  const chapel = beside(292, 392, 17);
  place(build.ruin(11, 6.4, 3), chapel.x, chapel.z, chapel.turn, 0.2);
  skirt(chapel.x, chapel.z, 11.8, 7.2, chapel.turn);
  skirt(chapel.x, chapel.z, 10, 5.4, chapel.turn);
  roofless(chapel.x, chapel.z, chapel.turn, 11, 6.4);
  const [rockX, rockZ] = fromMap(106, 296);
  const graves = [];
  for (let i = 0; i < 23; i++) {
    const nameless = i < 9;
    const x = chapel.x + (nameless ? -13 + (i % 5) * 1.7 : 5.6 + (i % 4) * 2.1) + rand() * 0.4; // up to the road, not on it
    const z = chapel.z + (nameless ? 5 + Math.floor(i / 5) * 2.1 : -5 + Math.floor((i - 9) / 4) * 2.6) + rand() * 0.4;
    // The nine without a name are the only ones turned towards the rock
    const turn = nameless ? Math.atan2(rockX - x, rockZ - z) : Math.PI / 2 + (rand() - 0.5) * 0.2;
    const s = nameless ? 0.6 : 0.95 + rand() * 0.4;
    if (nameless) graves.push([x, z]);
    rocks.add(`grave-${i % 4}`, x, z, { turn, scale: s, solid: false, stand: 0 });
    skirt(x, z, 0.5 * s, 0.2, turn);
  }

  const stillOut = beside(488, 350, 19, 8);
  place(build.ruin(8.4, 5.4, 2.6), stillOut.x, stillOut.z, stillOut.turn, 0.2);
  skirt(stillOut.x, stillOut.z, 9.2, 6.2, stillOut.turn);
  skirt(stillOut.x, stillOut.z, 7.4, 4.4, stillOut.turn);
  roofless(stillOut.x, stillOut.z, stillOut.turn, 8.4, 5.4);

  /* ---------- Dry-stone walls ---------- */
  const wallGeo = build.stoneSkin(4.4);
  const LENGTH = 4.4;
  const TOGETHER = 10; // lengths in one instanced mesh: they drop out of view together
  // clear: how far it keeps from the edge of the road
  function wall(points, gaps = () => false, clear = 1.6) {
    const mats = [];
    for (let i = 0; i < points.length - 1; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const [ya, yb] = [height(a[0], a[1]), height(b[0], b[1])];
      if (gaps(i) || Math.min(ya, yb) < 1.6 || Math.abs(ya - yb) > 3) continue;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const rq = world.queryRoad((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      if (rq.dist < rq.width + clear || onPath((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
      // Lies along the slope. Rotating +x by t about y points it to (cos t, -sin t).
      // Every other length is turned round, so its far side shows
      const about = i % 2 ? Math.PI : 0;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(a[1] - b[1], b[0] - a[0]) + about, Math.atan2(yb - ya, len) * (about ? -1 : 1), 'YXZ'));
      mats.push(new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (ya + yb) / 2 - 0.12, (a[1] + b[1]) / 2), q, new THREE.Vector3(len / 4.38, 0.96 + rand() * 0.1, 1)));
      walls.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      world.block({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: len, d: 0.62, turn: Math.atan2(a[1] - b[1], b[0] - a[0]), low: true, climb: 1.05 }, false);
      const [nx, nz] = [(a[1] - b[1]) / len, (b[0] - a[0]) / len];
      const beside = (t, off) => [a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off];
      for (let k = 0; k < 14; k++) tufts.push(...beside(rand(), (k % 2 ? 1 : -1) * (0.42 + rand() * 0.3)));
      // Bracken and thorn come in runs along a wall, then nothing for a while
      const run = Math.sin(a[0] * 0.041 + a[1] * 0.057);
      const [name, h] = run > 0.45 ? ['fougere', 1.1] : run < -0.62 ? ['ombelle', 1.7] : run > -0.1 && run < 0.02 ? ['ronce', 1.9] : run > 0.25 ? ['ajonc', 1.3] : [];
      if (name) for (let k = 0; k < (h > 1.5 ? 1 : 3); k++) {
        const at = beside(rand(), (rand() < 0.5 ? 1 : -1) * (0.75 + rand() * 0.6));
        const near = world.queryRoad(...at);
        if (near.dist > near.width + 1.2) plants[name].push([...at, h * (0.75 + rand() * 0.5)]);
      }
    }
    for (let from = 0; from < mats.length; from += TOGETHER) {
      const part = mats.slice(from, from + TOGETHER);
      const mesh = new THREE.InstancedMesh(wallGeo, build.wallMat(true), part.length);
      mesh.customDepthMaterial = build.manyDepth;
      part.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.computeBoundingSphere();
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
  // Follows a stretch of road between two points of the map
  function roadside(from, to, off) {
    const [a, b] = [fromMap(...from), fromMap(...to)];
    const far = (run, [x, z]) => Math.min(...run.map((i) => Math.hypot(world.roadSamples[i].x - x, world.roadSamples[i].z - z)));
    const run = [...world.roadRuns].sort((r, s) => far(r, a) + far(r, b) - far(s, a) - far(s, b))[0];
    const at = (q) => run.reduce((best, i, k) => (Math.hypot(world.roadSamples[i].x - q[0], world.roadSamples[i].z - q[1]) < Math.hypot(world.roadSamples[run[best]].x - q[0], world.roadSamples[run[best]].z - q[1]) ? k : best), 0);
    const [i, j] = [at(a), at(b)].sort((x, y) => x - y);
    return run.slice(i, j + 1).map((k) => {
      const d = off + Math.sign(off) * Math.max(0, world.roadHalfWidths[k] - 2.5);
      return [world.roadSamples[k].x + world.roadNormalsXZ[k].x * d, world.roadSamples[k].z + world.roadNormalsXZ[k].z * d];
    });
  }
  // Runs over the land between points of the map, with the wobble of something built by hand
  function field(...corners) {
    const pts = [];
    corners.map((c) => fromMap(...c)).forEach(([x, z], k, all) => {
      if (!k) return;
      const [x0, z0] = all[k - 1];
      const n = Math.max(2, Math.round(Math.hypot(x - x0, z - z0) / LENGTH));
      for (let i = k > 1 ? 1 : 0; i <= n; i++) pts.push([x0 + ((x - x0) * i) / n + Math.sin(i * 0.31 + k) * 1.1, z0 + ((z - z0) * i) / n + Math.cos(i * 0.23 + k) * 1.1]);
    });
    wall(pts, (i) => (i * 7) % 53 === 11, 4.8); // it stops at the wall along the road, and does not cross it
  }

  // Glen Ardal: eleven gates in one wall. Calum is right.
  const lane = roadside([540, 424], [530, 470], 5.6);
  const gateAt = [3, 6, 7, 10, 13, 16, 17, 20, 23, 26, 29].filter((i) => i < lane.length - 1);
  wall(lane, (i) => gateAt.includes(i));
  wall(roadside([540, 424], [530, 470], -5.6), (i) => i % 19 > 15);
  const gates = build.painted('barriere', 3.7, 1.63, gateAt.length);
  gateAt.forEach((i, k) => {
    const [a, b] = [lane[i], lane[i + 1]];
    const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const turn = Math.atan2(a[1] - b[1], b[0] - a[0]);
    gates.setMatrixAt(k, new THREE.Matrix4().makeRotationY(turn).setPosition(x, height(x, z) - 0.06, z));
    world.block({ x, z, w: 3.7, d: 0.24, turn, low: true, climb: 1.2 }, false);
  });
  scene.add(gates);
  field([500, 446], [506, 468], [522, 484], [546, 482]);
  field([546, 482], [556, 462], [548, 440]);
  field([506, 468], [490, 480], [476, 474]);
  field([522, 484], [516, 506]);
  field([548, 440], [562, 432]);
  // West road, walled on both sides all the way to the last house
  const west = [6, -6].map((off) => roadside([300, 338], [222, 320], off));
  const yard = ([x, z]) => Math.hypot(x - lastHouse.x, z - lastHouse.z) < 7.6; // Effie's door gives on the road
  wall(west[0], (i) => i % 43 > 40 || yard(west[0][i]) || yard(west[0][i + 1]));
  wall(west[1], (i) => i % 37 > 33 || yard(west[1][i]) || yard(west[1][i + 1]));
  for (const [a, b] of [[[286, 338], [282, 312]], [[262, 330], [260, 302]], [[270, 336], [262, 362]], [[244, 324], [232, 346]], [[240, 320], [240, 300]]]) field(a, b);
  // Above the beach
  wall(roadside([448, 298], [398, 293], -6.4), (i) => i % 31 > 27);
  field([420, 300], [428, 322], [452, 326]);
  field([398, 296], [392, 318]);
  // Around the village
  field([768, 380], [784, 386], [802, 390], [812, 384]);
  field([772, 350], [788, 354], [806, 360]);
  field([784, 386], [778, 404]);
  field([788, 354], [794, 336]);
  field([740, 366], [748, 384], [768, 380]);

  /* ---------- Loose stones, and the stacks out at sea ---------- */
  for (const [name, u, v, scale, turn] of [['needle', 321, 270, 5.6, 0.4], ['door', 448, 236, 5.4, 1.2], ['door', 181, 329, 5.8, 2.2]]) rocks.add(name, ...fromMap(u, v), { scale, turn, stand: 1 });
  const traces = createTraces(scene, world, { wall, roadside, beside, skirt, solid, boxed, roofless, settle, clear, busy: walls, reeds: plants.roseaux, stalks: plants.prele, rocks, graves, jetty: { end, out }, empty: stillOut }, sky);
  animals.hens(traces.hillman);
  rocks.scatter([...walls, [pass.x, pass.z], [box.x, box.z]], skirt);

  scene.add(createShelter(world, tufts, { ...plants, casier: gear }));

  /* ---------- Animals ---------- */
  const colony = (add, count, u, v, reach, apart, ok) => {
    const [cx, cz] = fromMap(u, v);
    for (let i = 0, n = 0; i < 900 && n < count; i++) {
      const [x, z] = [cx + (rand() - 0.5) * reach * 2, cz + (rand() - 0.5) * reach * 2];
      if (!ok(height(x, z), x, z) || world.queryRoad(x, z).dist < 7 || world.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 1) || animals.cast.some((a) => Math.hypot(x - a.x, z - a.z) < apart)) continue;
      add(x, z);
      n++;
    }
  };
  animals.puffins = [];
  colony((x, z) => animals.puffins.push(animals.puffin(x, z)), 10, 200, 313, 55, 2.5, (y) => y > 4 && y < 16);
  colony(animals.seal, 4, 372, 279, 60, 8, wet(0.05, 0.45));
  colony(animals.seal, 5, 106, 296, 60, 3, (y) => y > 0.1 && y < 2.5);
  // The edge of the water: small waders that run from every wave, oystercatchers, crabs, and one otter who has the whole north shore
  const shore = (low, high) => (y, x, z) => y > low && y < high && (world.isStrand(x, z) || world.coverAt(x, z).sand > 0.4);
  for (const [u, v, n] of [[381, 280, 8], [393, 281, 6], [846, 420, 7]]) {
    const [x, z] = settle(...fromMap(u, v), shore(0.2, 0.42), 90);
    for (let i = 0; i < n; i++) animals.sanderling(x, z, (i - n / 2) * 0.75 + rand() * 0.4, rand());
  }
  colony(animals.oystercatcher, 3, 388, 281, 60, 4, shore(0.3, 1.1));
  colony(animals.oystercatcher, 2, 844, 421, 60, 3, shore(0.3, 1.2));
  colony(animals.crab, 5, 847, 421, 55, 3, shore(0.12, 0.8));
  colony(animals.crab, 4, 380, 281, 80, 5, shore(0.12, 0.6));
  animals.otter(...settle(...fromMap(840, 422), shore(0.25, 0.6), 90));
  const lawn = (y, x, z) => y > 2.5 && world.getTerrainNormal(x, z).y > 0.95 && world.coverAt(x, z).moor < 0.4 && !world.blockedBy(x, z, 1);
  for (const [n, u, v, reach] of [[6, 806, 381, 34], [5, 399, 298, 30], [4, 214, 321, 26], [5, 548, 470, 30]]) {
    const warren = { holes: [], alarm: -99 };
    colony((x, z) => {
      const n = world.getTerrainNormal(x, z);
      warren.holes.push([x, z]);
      place(wornMesh(burrow(), world.land), x, z, Math.atan2(n.x, n.z)); // the mouth looks down the slope
      world.bare(x, z, 1.3, 0.75);
    }, 3, u, v, reach * 0.6, 0, (y, x, z) => lawn(y, x, z) && warren.holes.every((h) => Math.hypot(h[0] - x, h[1] - z) > 6));
    colony((x, z) => animals.rabbit(x, z, warren), n, u, v, reach, 1.6, (y, x, z) => lawn(y, x, z) && warren.holes.some((h) => Math.hypot(h[0] - x, h[1] - z) < 10) && warren.holes.every((h) => Math.hypot(h[0] - x, h[1] - z) > 1.5));
  }

  // Most gulls stay up there. A few have a place of their own: the edge of the jetty, the foot of the lighthouse, and the roof of a van that has stopped.
  for (let i = 0; i < 9; i++) {
    const [x, z] = fromMap(...[[204, 317], [380, 278], [842, 408]][i % 3]);
    animals.bird('goeland', 1.15, x + (rand() - 0.5) * 90, z + (rand() - 0.5) * 90, 26 + rand() * 44, 20 + rand() * 26);
  }
  animals.bird('corbeau', 0.8, pass.x, pass.z, 26, height(pass.x, pass.z) + 13, { perch: ravenAt });
  const onJetty = (a, b) => [end.x + out.x * a - out.z * b, end.y + 0.02, end.z + out.z * a + out.x * b];
  const gangway = end.clone().addScaledVector(out, 26);
  gangway.y = world.standAt(gangway.x, gangway.z);
  for (const [a, b] of [[25, -1.5], [27.2, 1.2], [19, 2.2]]) animals.bird('goeland', 0.62, end.x + out.x * 20, end.z + out.z * 20, 22 + rand() * 12, 13 + rand() * 6, { perch: onJetty(a, b), room: true });
  for (const turn of [0.5, 1.5, 5.4]) animals.bird('goeland', 0.62, lhX, lhZ, 24 + rand() * 12, 15 + rand() * 8, { perch: [lhX + Math.cos(turn) * 4.05, lhY + 2.0, lhZ + Math.sin(turn) * 4.05] });
  for (const seat of [[0.55, -1.0, 0], [-0.4, -1.15, 14], [0.05, -0.55, 31]]) animals.bird('goeland', 0.62, start.position.x, start.position.z, 30 + rand() * 14, 22 + rand() * 8, { seat });

  // Gordon, on the ridge of the café, which he considers his
  const ridge = [cafe.x + Math.cos(cafe.turn) * 1.6, cafe.y + 5.4, cafe.z - Math.sin(cafe.turn) * 1.6];
  animals.bird('goeland', 0.62, cafe.x, cafe.z, 22, cafe.y + 15, { perch: ridge });

  const flocks = createFlocks(scene, rand, beachSeat.position, gaze);

  /* ---------- People ---------- */
  // Iain waits on the quay, where you see him first thing
  const quay = world.roadSamples[inland[3]].clone();
  const uphill = new THREE.Vector3().subVectors(start.ahead, start.position).setY(0).normalize();
  quay.add(new THREE.Vector3(-uphill.z, 0, uphill.x).multiplyScalar(4.2));
  // Calum has a hand on one of his gates, the one nearest his door
  const mine = gateAt.map((i) => [(lane[i][0] + lane[i + 1][0]) / 2, (lane[i][1] + lane[i + 1][1]) / 2]).sort((a, b) => Math.hypot(a[0] - croft.x, a[1] - croft.z) - Math.hypot(b[0] - croft.x, b[1] - croft.z))[0];
  const verge = world.queryRoad(...mine);
  const [toRoad, along] = [world.roadNormalsXZ[verge.index].clone().multiplyScalar(-Math.sign(verge.lateral)), world.roadTangents[verge.index]];
  // Effie stays in her door, a wall's thickness behind the front of the house
  const [dx, dz] = [-Math.sin(lastHouse.turn), -Math.cos(lastHouse.turn)];
  const door = createDoorway([...EFFIE.door, 'effie-3-cligne', 'effie-3-boit'], 2.55);
  door.position.set(lastHouse.x + dx * 2.54, lastHouse.y - 0.18, lastHouse.z + dz * 2.54);
  door.rotation.y = lastHouse.turn + Math.PI;
  const lamps = lampLight(spill, height);
  scene.add(door, lamps, wetGlow(spill, world.land));
  const cafeLight = [lampLight(late, height), wetGlow(late, world.land)];
  cafeLight[0].material = lamps.material;
  scene.add(...cafeLight);

  const spots = {
    iain: [quay.x, quay.z],
    calum: [mine[0] + toRoad.x * 0.7 + along.x * 1.1, mine[1] + toRoad.z * 0.7 + along.z * 1.1],
    effie: [lastHouse.x + dx * 4.1, lastHouse.z + dz * 4.1],
  };
  const people = PEOPLE.map((p) => {
    const [x, z] = spots[p.id];
    const mesh = p.id === 'effie' ? door : place(createCutout(p.id, TALL[p.id]), x, z, 0, 0.02);
    return { ...p, mesh, position: new THREE.Vector3(x, height(x, z), z), said: 0, lent: null, side: 0, heard: 0, ...actor(), met: false, visits: 0, ajar: 0, timer: 0 };
  });

  /* ---------- Passing places. A sign keeps clear of houses, people and whatever people come to see. ---------- */
  const busy = [...houses.map((h) => [h.x, h.z, h.w / 2 + 6]), ...Object.values(spots).map((p) => [...p, 7]), [box.x, box.z, 5], [call.x, call.z, 7], [pass.x, pass.z, 8]];
  const signs = world.passingPlaces.map((i) => {
    const [p, n, t, wide] = [world.roadSamples[i], world.roadNormalsXZ[i], world.roadTangents[i], world.roadHalfWidths[i] + 1.4];
    for (const along of [0, 4, -4, 8, -8, 12, -12, 17, -17, 23, -23]) {
      for (const side of [wide, -wide]) {
        const [x, z] = [p.x + n.x * side + t.x * along, p.z + n.z * side + t.z * along];
        const road = world.queryRoad(x, z);
        if (road.dist > road.width + 0.9 && road.dist < road.width + 4 && !busy.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) return { x, z, turn: Math.atan2(t.x, t.z) };
      }
    }
  }).filter(Boolean);
  const posts = new THREE.InstancedMesh(...build.signPost(), signs.length);
  const plates = build.painted('panneau', 0.9, 0.9, signs.length * 2);
  signs.forEach(({ x, z, turn }, k) => {
    world.block({ x, z, r: 0.06 }, false);
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, height(x, z) - 0.1, z);
    posts.setMatrixAt(k, m);
    // Written on both sides
    for (const s of [0, 1]) plates.setMatrixAt(k * 2 + s, m.clone().multiply(new THREE.Matrix4().makeRotationY(s * Math.PI)).multiply(new THREE.Matrix4().setPosition(0, 1.62, 0.06)));
  });
  posts.castShadow = true;
  posts.customDepthMaterial = build.manyDepth;
  posts.frustumCulled = false;
  scene.add(posts, plates);

  animals.dog(spots.calum[0] - along.x * 1.7 + toRoad.x * 0.5, spots.calum[1] - along.z * 1.7 + toRoad.z * 0.5);
  const sea = { x: end.x + out.x * 60, z: end.z + out.z * 60 };

  const errand = (x, z) => new THREE.Vector3(x, height(x, z), z);
  const register = settle(lhX + 15, lhZ + 4, (y, x, z) => y > 2 && world.getTerrainNormal(x, z).y > 0.85 && !world.solids.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 0.6));
  const at = { postbox: errand(box.x, box.z), weather: errand(pass.x, pass.z), lighthouse: errand(...register) };
  const landmarks = SIGHTS.map((s) => ({ ...s, position: at[s.id], done: false }));

  const shade = createShade(scene, world);
  const right = new THREE.Vector3();
  // How far to the right of the screen something lies, seen from somebody
  const onRight = (from, x, z) => (x - from.x) * right.x + (z - from.z) * right.z;

  const breezy = (p) => gustAt(p.position.x, p.position.z) * wind.uWind.value > 0.2;
  // People turn round for a reason: somebody, the sea. The camera going round them is not one. So the side is chosen when the reason
  // changes, or when it has walked 40 degrees round them itself, and if it is straight ahead they stay as they are.
  function otherSide(p, why, { x, z }) {
    const from = Math.atan2(z - p.position.z, x - p.position.x);
    if (p.why === why && Math.abs(Math.sin((from - p.from) / 2)) < 0.34) return false;
    const at = onRight(p.position, x, z);
    [p.why, p.from] = [why, from];
    return Math.abs(at) > 0.5 && p.side !== +(at < 0);
  }
  // What each of them does with the drawings they have. idle: the last film is over. They may start another one before that.
  const habits = {
    // Talks with both hands. Then he folds them, and watches the crossing. When you go, there is one more thing.
    iain(p, dist, player, idle) {
      if (!p.film || dist > 120) p.side = +(onRight(p.position, sea.x, sea.z) < 0); // nobody is there to see him do it
      p.near = dist < (p.heard > 0 ? EARSHOT : p.met ? 16 : p.near ? 12 : 10);
      const mine = IAIN[p.side];
      if (idle || calm || (p.near && !p.turning)) { // at once for somebody. The sea can wait for the end of the sentence.
        p.turning = otherSide(p, p.near ? 'you' : 'sea', p.near ? player : sea) && dist < 120;
        if (p.turning) {
          p.side = 1 - p.side;
          return mine.turns(p.film?.[p.at][0].includes('-3'), p.why);
        }
      }
      if (dist < 4.5) p.met = true;
      if (!idle) return null;
      if (!p.near) return breezy(p) ? mine.gust : oneOf(mine.alone);
      if (p.met && dist > 6.5) {
        p.met = false;
        return mine.calls;
      }
      return oneOf(isTalking() ? mine.tells : mine.waits);
    },
    // Looks at the hill. If you come close, his eye comes round, then the rest of his face. Then he goes back to it.
    calum(p, dist, player, idle) {
      const now = p.film?.[p.at][0];
      if (p.faces) {
        if (!idle && !(calm && dist > 7)) return null;
        if (dist < 7 && Math.random() < (isTalking() ? 0.75 : 0.35)) return oneOf(CALUM.listens);
        p.faces = false;
        return CALUM.goes;
      }
      if ((dist < 6 || (p.heard > 0 && dist < EARSHOT)) && (idle || now === 'calum') && (!p.met || (idle && isTalking() && Math.random() < 0.4))) {
        p.met = p.faces = true;
        return CALUM.comes;
      }
      if (p.met && dist > 7 && (idle || calm)) {
        p.met = false;
        return CALUM.nods;
      }
      if (!idle) return null;
      if (dist < 6 && Math.random() < 0.35) return CALUM.glance;
      return breezy(p) ? CALUM.gust : oneOf(CALUM.alone);
    },
    // A hand on the door, then half a face. Every time you come back it is a hand's width more. She opens to whoever has lent her a book.
    effie(p, dist, dt) {
      if (p.lent) return p.mesh.show('effie');
      if (dist < 9 && !p.met) p.visits++;
      p.met = dist < (p.met ? 13 : 9);
      const want = p.met ? (p.lent ? 4 : Math.min(p.visits + 1, 3)) : Math.min(Math.max(p.visits - 1, 0), 2);
      if (want !== p.ajar && (p.timer -= dt) < 0) {
        p.ajar += Math.sign(want - p.ajar);
        p.timer = SHOT * 3;
        p.film = null;
      } else if (want === p.ajar) p.timer = SHOT * 7; // first she listens
      if (p.ajar < 4) return p.mesh.show(EFFIE.door[p.ajar]);
      if (!p.film || p.done) play(p, oneOf(EFFIE.home));
      p.mesh.show(shoot(p, dt));
    },
  };

  /* ---------- Small things that move ---------- */
  const yardOf = houses[4]; // across the road from the bookshop
  const line = [[1, 0.2], [-1, 0.2], [1, 1], [-1, 1], [0, 1.3]].map(([a, b]) => {
    const [c, k, x, z] = [Math.cos(yardOf.turn), Math.sin(yardOf.turn), a * (yardOf.w / 2 + 4), b * (yardOf.d / 2 + 3)];
    return [yardOf.x + x * c + z * k, yardOf.z - x * k + z * c];
  }).find(([x, z]) => world.queryRoad(x, z).dist > 7 && !walls.some(([a, b]) => Math.hypot(a - x, b - z) < 3.4) && !houses.some((h) => h !== yardOf && Math.hypot(h.x - x, h.z - z) < h.w / 2 + 3.4));
  if (line) {
    place(washing(), ...line, yardOf.turn + 0.35, 0.05);
    world.block({ x: line[0], z: line[1], w: 5.7, d: 0.2, turn: yardOf.turn + 0.35 }, false);
  }
  const sock = windsock();
  sock.position.set(2.2, 5.15, 0.8);
  station.add(sock);
  const windows = createWindows(scene, { effie: houses.find((h) => h.x === lastHouse.x), shadow: houses[1], second: houses[2] });
  const swing = looseGate(scene, gates, Math.max(0, gateAt.length - 3));
  let pause = 0;

  function update(dt, elapsed, windStrength, darkness, camera, player, van) {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    shade(camera);
    people.forEach((p, i) => {
      if (p.farewell) return p.mesh.show(p.farewell);
      const dist = Math.hypot(player.x - p.position.x, player.z - p.position.z);
      if (p.mesh === door) return habits.effie(p, dist, dt);
      p.heard -= dt;
      const next = habits[p.id](p, dist, player, !p.film || p.done);
      if (next) play(p, calm ? [[next.at(-1)[0], Infinity]] : next);
      p.mesh.show(shoot(p, dt));
      p.mesh.scale.y *= 1 + Math.sin(elapsed * 1.7 + i * 2) * 0.006; // breath
    });
    windows(dt, darkness, player);
    swing(dt, player);
    build.night.value = darkness;
    lamps.material.color.setRGB(1, 0.36, 0.06).multiplyScalar(0.4 + darkness * 1.2 + Math.sin(elapsed * 7) * 0.015);

    animals.update(dt, camera, player, van);
    flocks(dt, camera, air.uAir.value[11], darkness);
    traces.update(dt, elapsed, player, animals.cast);
    station.userData.spin.rotation.y += dt * (2.2 + windStrength * 7.5);

    const { beam, light: lamp } = light.userData;
    // Until the last keeper leaves, the beam hesitates on each pass.
    if (light.userData.automatic || pause <= 0) {
      const before = Math.floor(beam.rotation.y / Math.PI);
      beam.rotation.y += dt * 0.55;
      if (Math.floor(beam.rotation.y / Math.PI) > before) pause = 0.7;
    } else pause -= dt;
    beam.children.forEach((c) => c.material && (c.material.opacity = 0.03 + darkness * 0.26));
    lamp.intensity = 10 + darkness * 28;
  }

  const hail = () => { // the horn: whoever is close enough looks up, and hens run
    people.forEach((p) => (p.heard = 3));
    animals.startle();
  };

  // Where you can go in: the middle of the house, its turn (the front looks along -z), and how far out the doorstep is
  const [shop] = houses;
  const hut = { x: end.x + out.x * 3.3 - out.z * 2.4, z: end.z + out.z * 3.3 + out.x * 2.4, turn: Math.atan2(out.x, out.z) - Math.PI / 2, out: 0.8 };
  const doors = { attente: hut, allume: { ...shop, out: shop.d / 2 + 0.95 }, lampe: { x: lastHouse.x, z: lastHouse.z, turn: lastHouse.turn, out: 4.1 }, barrieres: { x: croft.x, z: croft.z, turn: croft.turn, out: 3.95 } };
  for (const [id, at] of Object.entries(work)) {
    const h = houses.find((o) => o.x === at.x);
    doors[id] = { x: h.x, z: h.z, turn: h.turn, out: h.d / 2 + 0.95 };
  }
  const shut = houses.filter((h) => h !== shop && h.x !== lastHouse.x && h.x !== croft.x && h.x !== keeper[0] && !Object.values(work).some((o) => o.x === h.x));

  return { cafe: { front, light: cafeLight }, gangway, phone: new THREE.Vector3(call.x,height(call.x,call.z),call.z), hail, animals, landmarks, people, beachSeat, start, settle, chimneys, houses, doors, shut, lighthouse: light, outside: traces.outside, update };
}
