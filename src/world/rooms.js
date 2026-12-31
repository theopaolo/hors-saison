import * as THREE from 'three';
import { actor, calm, film, oneOf, play, shoot } from './acting.js';
import { box, paler, piece, quads } from './builders.js';
import * as f from './furniture.js';
import { clamp, lerp, seededRandom } from './noise.js';
import { createCutout, wind } from './paint.js';
import { air, AIR_GLSL } from '../render/air.js';
import { INSIDE, VILLAGERS } from '../story.js';
import furnished from './rooms.json';
import { artOf, shape, stand } from './things.js';
import { PLAIN, WOOD, wornMesh } from './worn.js';

// The places you can walk into. Each is a set with its front cut away, like a house in a picture book, and stands far above the island where nothing else is.
// Axes of a set: x to the right, z towards you, the floor at 0 and the back wall at -d / 2. Metres.
// The walls, the windows and the light are here. The inks, the things, who is there and what you can look at are in rooms.json, which the atelier writes.
const UP = 1500;
const says = (who, ...acts) => acts.map((cues) => film(who, cues));
let rand = seededRandom(64);
const { b, grain, moved } = f;
export const ROOMS_ART = Object.values(furnished).flatMap((r) => r.things.map(artOf)).filter(Boolean);

/* ---------- Walls ---------- */
// Boards side by side, no two of the same tone. h: a height, or a function of x for a gable
function boards(w, h, ink, step = 0.17) {
  const parts = [];
  for (let x = -w / 2; x < w / 2 - 0.01; x += step) {
    const wide = Math.min(step, w / 2 - x);
    const [l, r] = typeof h === 'number' ? [h, h] : [h(x), h(x + wide)];
    const own = paler(ink, rand() * 0.09);
    const g = quads([[[x + 0.006, 0, 0], [x + wide - 0.006, 0, 0], [x + wide - 0.006, r, 0], [x + 0.006, l, 0]]]);
    parts.push(piece(g, WOOD, own, { warm: rand(), dark: (_, y) => 0.42 * Math.max(0, 1 - y / 0.35) + 0.3 * Math.max(0, (y - Math.min(l, r) + 0.5) / 0.5) }));
    grain(parts.at(-1));
  }
  parts.push(piece(quads([[[-w / 2, 0, -0.01], [w / 2, 0, -0.01], [w / 2, typeof h === 'number' ? h : h(w / 2), -0.01], [-w / 2, typeof h === 'number' ? h : h(-w / 2), -0.01]]]), PLAIN, '#1d2228'));
  return parts;
}
// Plaster above a painted dado, a small flower printed on it if there is a pattern
function plaster(w, h, ink, { dado, pattern } = {}) {
  const top = typeof h === 'number' ? () => h : h;
  const parts = [];
  const N = 8;
  for (let k = 0; k < N; k++) {
    const [x0, x1] = [-w / 2 + (w * k) / N, -w / 2 + (w * (k + 1)) / N];
    parts.push(piece(quads([[[x0, 0, 0], [x1, 0, 0], [x1, top(x1), 0], [x0, top(x0), 0]]]), PLAIN, ink, { dark: (x, y) => 0.22 * Math.max(0, (y - top(x) + 0.25) / 0.25) }));
  }
  if (pattern) {
    for (let y = dado ? 1.05 : 0.15, r = 0; y < 3; y += 0.19, r++) {
      for (let x = -w / 2 + (r % 2 ? 0.1 : 0.2); x < w / 2; x += 0.2) if (y < top(x) - 0.1) parts.push(piece(new THREE.PlaneGeometry(0.03, 0.045).rotateZ(0.785).translate(x, y, 0.004), PLAIN, pattern));
    }
  }
  if (dado) {
    parts.push(...boards(w, 0.92, dado, 0.12).map((g) => g.translate(0, 0, 0.012)), b(w, 0.05, 0.035, 0, 0.92, 0.02, paler(dado, 0.15)));
  }
  parts.push(b(w, 0.1, 0.02, 0, 0, 0.02, paler(dado || ink, 0.05), PLAIN, { dark: 0.3 }));
  return parts;
}
// What you see through a window: the sky of the hour, the sea or a hill, and the rain on the glass
const PANE = {
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    uniform vec3 uZenith, uHorizon;
    uniform float uTime, uRain, uVoisin, uKind, uVeil;
    ${AIR_GLSL}
    void main() {
      vec2 p = vAt;
      // Drops run down it and bend what is behind
      vec2 g = vec2(p.x * 26.0, p.y * 7.0 + uTime * (0.25 + 0.5 * airHash(vec2(floor(p.x * 26.0), 3.0))));
      float drop = smoothstep(0.42, 0.1, length((fract(g) - 0.5) * vec2(1.0, 0.45 + 0.4 * airHash(floor(g))))) * step(0.72, airHash(floor(g) + 7.0)) * uRain;
      p += drop * vec2(0.03, -0.06);
      float cloud = airNoise(vec2(p.x * 3.0 + uTime * 0.012, p.y * 7.0)) * 0.6 + airNoise(p * vec2(9.0, 16.0) + uTime * 0.02) * 0.4;
      vec3 c = mix(uHorizon, uZenith, smoothstep(0.35, 1.1, p.y + (cloud - 0.5) * 0.3));
      c = mix(c, uHorizon * 1.12, smoothstep(0.56, 0.62, cloud) * 0.5);
      float line = 0.4;
      if (uKind < 0.5) { // the sea, and a rock with somebody on it
        c = mix(c, mix(uAir[7].rgb, uAir[6].rgb, smoothstep(line, 0.0, p.y) * 0.8), step(p.y, line));
        c = mix(c, uHorizon, step(p.y, line) * step(0.7, airNoise(vec2(p.x * 22.0, p.y * 90.0 - uTime * 0.4))) * 0.4);
        if (uKind < -0.5) { // the south bay: a long point, and a small light at the end of it
          float land = 0.012 + 0.075 * smoothstep(0.52, 1.0, p.x) + airNoise(p.xx * 14.0) * 0.012 * smoothstep(0.42, 0.6, p.x);
          c = mix(c, uAir[1].rgb * vec3(0.5, 0.56, 0.42) + uHorizon * 0.12, step(line, p.y) * step(p.y - line, land) * step(0.42, p.x));
          vec2 q = p - vec2(0.47, line + 0.01);
          c = mix(c, vec3(0.92, 0.89, 0.82), step(abs(q.x), 0.0065) * step(0.0, q.y) * step(q.y, 0.062));
          float beat = mod(uTime, 6.0);
          c += vec3(1.0, 0.85, 0.5) * smoothstep(0.03, 0.0, length((q - vec2(0.0, 0.066)) * vec2(1.0, 0.6))) * step(beat, 1.0) * sin(beat * 3.14159) * 1.6;
          float fence = step(abs(fract(p.x * 5.0 + 0.2) - 0.5), 0.028) * step(p.y, 0.2 + 0.012 * sin(p.x * 21.0)) + step(abs(p.y - 0.15 + 0.01 * cos(p.x * 31.4)), 0.004);
          c = mix(c, uHorizon * 0.95, uVeil * smoothstep(0.02, 0.3, p.y));
          c = mix(c, vec3(0.26, 0.23, 0.24), min(1.0, fence) * (1.0 - uVeil * 0.35));
        }
        float rock = uKind < -0.5 ? -1.0 : 0.055 - abs(p.x - 0.68) * 0.9 + airNoise(p.xx * 40.0) * 0.02;
        c = mix(c, uAir[7].rgb * 0.55 + uHorizon * 0.1, step(line, p.y) * step(p.y - line, rock));
        c += vec3(1.0, 0.62, 0.22) * smoothstep(0.022, 0.0, length((p - vec2(0.68, line + 0.062)) * vec2(1.0, 0.8))) * uVoisin * 2.0 * step(-0.5, uKind);
      } else { // a hill and a wall
        float hill = line + 0.2 * sin(p.x * 2.4 + uKind * 2.0) + airNoise(p.xx * 6.0 + uKind) * 0.06;
        c = mix(c, mix(uAir[1].rgb, uZenith, 0.3) * vec3(0.55, 0.62, 0.5), smoothstep(hill + 0.006, hill, p.y));
        c = mix(c, uHorizon * vec3(0.32, 0.36, 0.2), smoothstep(0.24 + 0.02 * airNoise(p.xx * 30.0), 0.23, p.y));
      }
      c = mix(c, uHorizon * 1.1, drop * 0.35);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
};

/* ---------- The sets ---------- */
// door: where it is along the left wall. windows: x, foot, width, height, and what you see (0 is the sea, more is a hill). lamp, key: where the light comes from
const SETS = {
  // The waiting room on the pier. Catriona works here.
  attente: {
    at: 0, w: 5.2, d: 3.3, h: 2.45,
    windows: [[-0.95, 1.05, 1.15, 0.95, 0], [1.25, 1.05, 1.15, 0.95, 0]],
    lights: { lamp: [0.6, 1.8, 0.7], power: 2.2, reach: 6, ink: '#ff9d4d', key: [-0.55, 0.85, 0.75] },
  },
  // The bookshop of Kilmoran, going shelf by shelf. The step by the door is the one she warns everybody about.
  allume: {
    at: 1, w: 7.4, d: 4.4, h: 2.7,
    windows: [[-2.55, 0.95, 1.35, 1.2, 1.1]],
    lights: { lamp: [0.9, 2.65, 1.2], power: 3.7, reach: 10, ink: '#ffb469', key: [-0.6, 0.8, 0.7] },
  },
  // Effie's kitchen. The lamp stands where the rock can see it.
  lampe: {
    at: 2, w: 6.0, d: 4.0, h: 2.1, rise: 0.95, flags: true,
    windows: [[-1.3, 1.0, 1.25, 1.0, 0]],
    lights: { lamp: [-0.5, 1.7, 0.4], power: 2.6, reach: 7, ink: '#ffab58', key: [-0.5, 0.8, 0.8] },
  },
  // Calum's. He is outside, unless it pours or it is night.
  barrieres: {
    at: 3, w: 6.2, d: 4.0, h: 2.35, rise: 0.75,
    windows: [[0.9, 1.0, 1.15, 0.95, 2.2]],
    lights: { lamp: [-0.7, 1.2, 0.5], power: 2.4, reach: 7, ink: '#ff9d4d', key: [0.45, 0.85, 0.75] },
  },
  // The shop. Groceries on the left, the post on the right, repairs by the door.
  epicerie: {
    at: 4, w: 7.4, d: 4.2, h: 2.5,
    windows: [[1.5, 0.95, 1.0, 1.15, 1.7]],
    lights: { lamp: [0.3, 2.1, 0.7], power: 3.4, reach: 9, ink: '#ffc27a', key: [-0.5, 0.85, 0.75] },
  },
  // Where Agnes engraves. The press was there first, the house was arranged around it.
  gravure: {
    at: 5, w: 7.2, d: 4.2, h: 2.62,
    windows: [[1.78, 0.98, 1.2, 1.1, 0]],
    lights: { lamp: [1.5, 1.7, 0.5], power: 3, reach: 8, ink: '#ffc98a', key: [-0.5, 0.85, 0.8] },
  },
  // Murdo's shed, orange boards and two neon tubes. The loom takes up most of it.
  tissage: {
    at: 6, w: 7, d: 4.4, h: 2.3, rise: 0.85,
    windows: [[0.35, 1.0, 1.3, 0.95, 2.6]],
    lights: { lamp: [-0.6, 2.2, 0.8], power: 2.8, reach: 9, ink: '#ffd9a4', key: [0.5, 0.9, 0.7] },
  },
  // Rhona's sitting room, all window. A hen has the armchair.
  baie: {
    at: 7, w: 7.2, d: 4.2, h: 2.5,
    windows: [[0.5, 0.82, 2.4, 1.28, -1]],
    lights: { lamp: [-0.9, 2.0, 0.7], power: 3, reach: 8, ink: '#ffb66a', key: [0.3, 0.85, 0.8] },
  },
  // Donnie's café, between the last customers and the first ones. The window is where Gordon does business.
  cafe: {
    at: 8, w: 7.4, d: 4.4, h: 2.6,
    windows: [[-1.55, 0.95, 1.6, 1.12, 0]],
    lights: { lamp: [0.8, 2.1, 0.8], power: 3.3, reach: 9, ink: '#ffb866', key: [-0.5, 0.85, 0.8] },
  },
};
const TALL = { catriona: 1.45, iain: 1.86, calum: 1.98, una: 1.74, effie: 1.45, hector: 1.76, agnes: 1.5, murdo: 1.85, rhona: 1.66, donnie: 1.78 };
const ROUND = '. 3, 2 3, 3 3, 4 3'; // one turn of Murdo's pedals
const turns = (n) => Array.from({ length: n }, () => ROUND).join(', ');
const ACTS = {
  catriona: { still: 'catriona', idle: says('catriona', '. 46, cligne 1, . 20', 'ecrit 8, ecrit-2 5, ecrit 9, ecrit-2 4, ecrit 12, . 20', '. 14, jumelles 60, jumelles-2 14, ecrit 10, ecrit-2 5, ecrit 12'), near: says('catriona', 'face 40, . 12', 'ecrit 9, ecrit-2 5, ecrit 6, face 24'), talks: says('catriona', 'parle 5, parle-2 5, face 6', 'parle 4, face 4, parle-2 6, face 5') },
  iain: { still: 'iain-5', idle: says('iain', '5 36, passe 2, 5 19'), near: says('iain', '5 32, passe 2, 5 18'), talks: says('iain', '5 9, passe 3, 5 14') },
  // Any other day he is only there for the roof: the arms folded, and his stories
  abri: { still: 'iain-3', idle: says('iain', '3 46', '3 18, 3-2 1, 3 30', '3 24, 3-2 9, 3 20'), near: says('iain', '3 26, 3-2 1, 3 14', 'passe 2, . 7, passe 3, 3 22'), talks: says('iain', 'passe 2, 4 5, 4-2 4, 4 4, 4-2 5, 4 3, passe 2', 'passe 1, 5 13, passe 2, . 15, passe 2', '. 8, passe 2, . 9, passe 2') },
  // His hands over the stove
  calum: { still: 'calum-chez', idle: says('calum-chez', '. 5, 2 4, . 4, 2 4, . 5, 2 4, . 34', '. 40, cligne 1, . 22', '. 4, 2 4, . 5, 2 4, . 18, cligne 1, . 30'), near: says('calum-chez', 'face 36, face-cligne 1, face 24', 'face 5, face-2 4, face 4, face-2 4, face 28'), talks: says('calum-chez', 'face 18, face-cligne 1, face 20', 'face 6, face-2 4, face 5, face-2 4, face 16') },
  una: { still: 'una', idle: says('una', '. 50, cligne 1, . 16, bois 12, . 14', 'tournevis 16, tournevis-2 9, tournevis 11, tournevis-2 7, . 12', '. 30, cligne 1, . 34'), near: says('una', '. 36, cligne 1, . 18', '. 20, bois 11, . 16'), talks: says('una', 'parle 6, parle-2 6, . 5', 'parle-2 5, parle 7, cligne 1, parle 5') },
  // In January she is on the floor with a roll of tape
  cartons: { still: 'una-carton', idle: says('una', 'carton 16, carton-2 9, carton 8, carton-2 12', 'carton 30, carton-2 14'), near: says('una', '. 34, cligne 1, . 20', 'carton 9, carton-2 7, . 22'), talks: says('una', 'parle 6, parle-2 6, . 5', 'parle-2 6, parle 5') },
  effie: { still: 'effie-fauteuil', idle: says('effie-fauteuil', '. 44, cligne 1, . 22', '. 12, regarde 40, . 14', 'livre 34, livre-2 9, livre 40', '. 10, boit 12, . 20'), near: says('effie-fauteuil', '. 34, cligne 1, . 16', '. 14, boit 11, . 18'), talks: says('effie-fauteuil', 'parle 5, parle-2 6, . 4', 'parle-2 6, parle 6, cligne 1, parle 4') },
  hector: { still: 'hector', idle: says('hector', 'tape 7, tape-2 4, tape 5, tape-2 3, tape 8, . 26', '. 34, cligne 1, . 20', 'tape 4, tape-2 4, tape 4, tape-2 4, tape 30, tape-2 3, . 18'), near: says('hector', '. 30, cligne 1, . 20', '. 14, tape 6, tape-2 4, tape 6, . 16'), talks: says('hector', 'parle 6, parle-2 6, . 4', 'parle-2 7, cligne 1, parle 6') },
  rhona: { still: 'rhona', idle: says('rhona', '. 40, cligne 1, . 24', '. 14, the 26, the-2 12, the 18, . 12', '. 30, cligne 1, . 8, cligne 1, . 26'), near: says('rhona', '. 32, cligne 1, . 18', 'the 20, the-2 10, the 14'), talks: says('rhona', 'parle 6, parle-2 7, . 5', 'parle-2 6, cligne 1, parle 6, . 3') },
  donnie: { still: 'donnie', idle: says('donnie', 'hache 3, hache-2 2, hache 2, hache-2 2, hache 2, hache-2 2, hache 9, . 26', '. 34, cligne 1, . 20', 'hache 4, hache-2 2, hache 3, hache-2 2, hache 24, . 14'), near: says('donnie', '. 30, cligne 1, . 18', '. 12, tend 16, cligne 1, . 16'), talks: says('donnie', 'parle 6, tend 5, parle-2 6, . 4', 'parle-2 6, cligne 1, parle 7, tend 4') },
  // She looks up last
  agnes: { still: 'agnes', idle: says('agnes', '. 16, grave 7, grave-2 7, grave 9, . 12, grave-2 8', 'grave 12, grave-2 6, . 20, grave 8', '. 30, leve 16, cligne 1, leve 10, . 12'), near: says('agnes', 'leve 34, cligne 1, leve 22', 'leve 14, . 16, grave 7, leve 20'), talks: says('agnes', 'parle 6, leve 5, parle-2 6', 'parle-2 8, cligne 1, parle 5, leve 6') },
  murdo: { still: 'murdo-face', idle: says('murdo', turns(8), turns(12)), near: says('murdo', 'face 34, cligne 1, face 18', 'face 20, cligne 1, face 30'), talks: says('murdo', 'parle 6, parle-2 7, face 4', 'parle-2 6, parle 6, cligne 1, parle-2 5') },
};

// Those who say nothing. Each has one drawing, so there is one of them on the island.
export const PETS = {
  chat: { still: 'chat-dort', tall: 0.44, acts: says('chat', 'dort 14, dort-2 12', 'dort 16, dort-2 13', 'dort 12, dort-2 14, assis 20, assis-2 5, assis 16, leche 7, assis 4, leche 7, assis 18, dort 12') },
  // On the old coat, beside his basket. wide: what you walk round.
  roy: { still: 'chien', tall: 0.72, wide: 0.9, acts: says('chien', '. 15, souffle 12', '. 15, souffle 12, . 15, souffle 12', '. 15, souffle 12, oreille 7') },
  // Doctor Fraser. In April she has got up.
  poule: { still: 'poule-assise', tall: 0.74, acts: says('poule', 'assise 40, dort 2, assise 26, dort 2, assise 18', 'dort 50, assise 14, dort 30', 'assise 24, dort 1, assise 3, dort 1, assise 30') },
  // Gordon does nothing for a long time, and then he has a chip
  gordon: { still: 'goeland-pose', tall: 0.52, acts: says('goeland', 'pose 40, frite 14, pose 22', 'pose 12, pose-2 3, pose 3, pose-2 12, pose 18', 'pose 26, crie 2, pose 1, crie 3, pose 20') },
  dehors: { still: 'poule', tall: 0.58, acts: says('poule', '. 16, regarde 12, . 10', '. 8, picore 3, picore-2 3, picore 3, picore-2 4, . 14', 'regarde 22, . 9, picore 4, picore-2 3, . 12') },
};

// data: rooms.json, or what the atelier has made of it. apart: every thing is a mesh of its own, to be picked up and moved.
export function createRooms(scene, world, sky, { data = furnished, apart = false } = {}) {
  const view = { ...air, uZenith: sky.uZenith, uHorizon: sky.uHorizon, uTime: { value: 0 }, uRain: { value: 0 }, uVoisin: { value: 0 }, uVeil: { value: 0 } };
  const rooms = {};

  // One set, built again if it was there already
  function build(id) {
    const spec = SETS[id];
    const { inks, things, people, looks } = data[id];
    const { w, d, h, rise = 0, at } = spec;
    const was = rooms[id];
    rand = seededRandom(64);
    if (was) {
      scene.remove(was.root, ...was.folk.map((who) => who.mesh));
      was.root.traverse((o) => o.geometry?.dispose());
    }
    const root = new THREE.Group();
    root.position.set(at * 40, UP, 0);
    root.visible = false;
    scene.add(root);
    const top = (x) => h + rise * (1 - Math.abs(x) / (w / 2));

    // when: the days it is there, or always
    const add = (object, when) => {
      object.userData.when = when;
      root.add(object);
      return object;
    };
    const wall = (width, high) => (inks.dado ? plaster(width, high, inks.wall, inks) : boards(width, high, inks.wall));
    const fixed = [];
    const above = [];
    // Floor: boards across, or flags
    if (spec.flags) {
      for (let x = -w / 2, i = 0; x < w / 2; x += 0.62, i++) for (let z = -d / 2; z < d / 2; z += 0.5) fixed.push(piece(box(0.6, 0.04, 0.48).translate(Math.min(x + 0.31, w / 2 - 0.3), -0.02, z + 0.25), PLAIN, paler(inks.floor, rand() * 0.16)));
    } else for (let z = -d / 2; z < d / 2 - 0.01; z += 0.19) fixed.push(grain(piece(box(w, 0.04, 0.182).translate(0, -0.02, z + 0.095), WOOD, paler(inks.floor, rand() * 0.14), { warm: rand(), dark: (_, __, vz) => 0.4 * Math.max(0, 1 - (vz + d / 2) / 0.5) })));
    fixed.push(piece(box(w, 0.02, d).translate(0, -0.05, 0), PLAIN, '#1d2228'));
    fixed.push(...wall(w, rise ? top : h).map((g) => g.translate(0, 0, -d / 2)));
    for (const s of [-1, 1]) fixed.push(...wall(d, h).map((g) => g.rotateY(-s * Math.PI / 2).translate(s * w / 2, 0, 0)));
    // Beams, and the boards of the roof between them
    const slope = Math.hypot(w / 2, rise);
    const lean = Math.atan2(rise, w / 2);
    for (const s of rise ? [-1, 1] : [0]) {
      const long = rise ? slope : w;
      const over = (g) => (rise ? g.rotateZ(-s * lean).translate((s * w) / 4, h + rise / 2, 0) : g.translate(0, h, 0));
      for (let z = -d / 2; z < d / 2; z += 0.3) above.push(over(grain(piece(box(long, 0.03, 0.29).translate(0, 0.02, z + 0.15), WOOD, paler(inks.roof, rand() * 0.1), { dark: 0.45, warm: rand() }))));
      for (let z = -d / 2 + 0.5; z < d / 2; z += 1.1) above.push(over(b(long, 0.12, 0.09, 0, -0.1, z, inks.beam || inks.roof, WOOD, { dark: (_, y) => (y > -0.02 ? 0.5 : 0.1) })));
    }
    // Windows: the view, a frame, a sill
    for (const [x, y, ww, wh, kind] of spec.windows) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.ShaderMaterial({ ...PANE, uniforms: { ...view, uKind: { value: kind } }, fog: false }));
      pane.position.set(x, y + wh / 2, -d / 2 + 0.03);
      root.add(pane);
      const white = inks.frame;
      for (const [bw, bh, bx, by] of [[ww + 0.18, 0.09, 0, wh], [0.09, wh, -ww / 2 - 0.045, 0], [0.09, wh, ww / 2 + 0.045, 0], [0.035, wh, 0, 0], [ww, 0.035, 0, wh * 0.52]]) fixed.push(b(bw, bh, 0.06, x + bx, y + by, -d / 2 + 0.05, white, PLAIN));
      fixed.push(b(ww + 0.3, 0.05, 0.24, x, y - 0.05, -d / 2 + 0.12, white, PLAIN));
    }
    // The door you came by, on the left, half open on the day
    const [dw, dh, dz] = [0.95, 2.02, spec.door ?? d / 2 - 0.95];
    const day = new THREE.Mesh(new THREE.PlaneGeometry(dw, dh), new THREE.ShaderMaterial({ ...PANE, uniforms: { ...view, uRain: { value: 0 }, uKind: { value: 1.4 } }, fog: false }));
    day.rotation.y = Math.PI / 2;
    day.position.set(-w / 2 + 0.03, dh / 2, dz);
    root.add(day);
    fixed.push(...moved([b(0.1, dh, 0.08, -dw / 2 - 0.05, 0, 0, '#d9d2c3', PLAIN), b(0.1, dh, 0.08, dw / 2 + 0.05, 0, 0, '#d9d2c3', PLAIN), b(dw + 0.3, 0.12, 0.09, 0, dh, 0, '#d9d2c3', PLAIN)], -w / 2 + 0.06, 0, dz, Math.PI / 2));
    fixed.push(...moved([...boards(dw, dh, inks.door, 0.16), b(0.12, 0.04, 0.06, dw / 2 - 0.12, 0.98, 0.04, '#b9a46a', PLAIN)].map((g) => g.translate(dw / 2, 0, 0)), -w / 2 + 0.07, 0, dz - dw / 2, 1.3)); // back against the wall
    fixed.push(b(0.6, 0.02, 0.9, -w / 2 + 0.5, 0, dz, '#7b6a4e', PLAIN));
    add(wornMesh(fixed, world.land));
    const roof = [add(wornMesh(above, world.land))];

    // The paper all round the hole, and the thickness of what was cut
    const outline = (out, y0 = -0.05) => [[-w / 2 - out, y0 - out], [w / 2 + out, y0 - out], [w / 2 + out, h + out * 0.8], ...(rise ? [[0, h + rise + out]] : []), [-w / 2 - out, h + out * 0.8]];
    const sheet = (outer, inner, ink, z) => {
      const shape = new THREE.Shape(outer.map((q) => new THREE.Vector2(...q)));
      shape.holes.push(new THREE.Path(inner.map((q) => new THREE.Vector2(...q))));
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color: ink, fog: false, side: THREE.DoubleSide }));
      mesh.position.z = z;
      root.add(mesh);
      return mesh;
    };
    const far = [[-70, -50], [70, -50], [70, 50], [-70, 50]];
    roof.push(sheet(outline(0.24), outline(0), inks.cut, d / 2 + 0.004), sheet(outline(0.05), outline(0), '#f2ead8', d / 2 + 0.008));
    const paper = [sheet(far, outline(0.23), '#17303a', d / 2 + 0.002)];

    const room = {
      id, root, w, d, h, floor: UP, spec, paper, roof, // what the atelier lifts off to look in from above
      own: {}, // the things that have a mesh of their own, by id
      door: new THREE.Vector3(), // out on the island, where you come out again
      out: 0, // which way you look then
      centre: root.position.clone(),
      way: new THREE.Vector3(root.position.x - w / 2 + 0.5, UP, dz),
      solids: [], // { when, at: [x, z, w, d] }
      blocks: [], // those of today
      free(x, z, from) {
        const [a, c, a0, c0] = [x - root.position.x, z, from.x - root.position.x, from.z];
        if (Math.abs(a) > w / 2 - 0.36 || c < -d / 2 + 0.34 || c > d / 2 - 0.16) return false;
        const past = ({ x: px, z: pz }) => Math.hypot(x - px, z - pz) < Math.min(0.5, Math.hypot(from.x - px, from.z - pz) - 1e-5);
        if (room.folk.some((who) => !who.away && past(who.mesh.position))) return false;
        return !room.blocks.some(([bx, bz, bw, bd]) => {
          const off = (px, pz) => Math.max(Math.abs(px - bx) - bw / 2, Math.abs(pz - bz) - bd / 2) - 0.24;
          return off(a, c) < 0 && off(a, c) < off(a0, c0) - 1e-5;
        });
      },
    };

    /* ---------- Who and what is in it ---------- */
    // Things of the same days are one mesh, unless the code has to find one of them again
    const heaps = new Map();
    for (const it of things) {
      const { drawn, pieces, glow } = shape(it);
      const alone = apart || !!it.code;
      const object = stand(new THREE.Group(), it);
      if (it.solid) {
        const size = new THREE.Box3();
        for (const g of pieces) size.union(new THREE.Box3().setFromBufferAttribute(g.clone().applyMatrix4(object.matrix).attributes.position));
        room.solids.push({ id: it.id, when: it.when, at: [(size.min.x + size.max.x) / 2, (size.min.z + size.max.z) / 2, size.max.x - size.min.x, size.max.z - size.min.z] });
      }
      if (drawn) object.add(drawn);
      else if (alone) object.add(wornMesh(pieces, world.land));
      else {
        const days = String(it.when);
        if (!heaps.has(days)) heaps.set(days, { when: it.when, pieces: [] });
        heaps.get(days).pieces.push(...pieces.map((g) => g.applyMatrix4(object.matrix)));
      }
      if (glow) { // what is lit is brighter than paper
        const [x, y, z, r] = glow;
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), new THREE.MeshBasicMaterial({ color: '#ffbf63', fog: false }));
        bulb.position.set(x, y, z);
        object.add(bulb);
      }
      if (object.children.length) add(object, it.when);
      if (alone) {
        room.own[it.id] = object;
        object.userData.id = it.id;
      }
    }
    for (const { when, pieces } of heaps.values()) add(wornMesh(pieces, world.land), when);
    room.looks = Object.entries(looks).map(([name, [x, y, z]]) => ({ name, text: INSIDE[id].what[name], position: new THREE.Vector3(x, 0, z).add(root.position), lift: y, seen: new Set() }));
    // Somebody may stand elsewhere on another day, doing something else. Whose lines are not in story.js is an animal.
    room.folk = [...new Set(people.map((p) => p.who))].filter((who) => !PETS[who]).map((who) => {
      const mesh = createCutout(ACTS[who].still, TALL[who]);
      mesh.visible = false;
      scene.add(mesh);
      return { id: who, tall: TALL[who], spots: people.filter((p) => p.who === who), mesh, position: new THREE.Vector3(), ...actor() };
    });
    room.pets = people.filter((p) => PETS[p.who]);
    rooms[id] = room;
    return room;
  }
  for (const id of Object.keys(SETS)) build(id);

  // The cat of the shop, on the chair of the customers, and the hen
  const pets = Object.fromEntries(Object.entries(PETS).map(([id, { still, tall, acts }]) => {
    const mesh = createCutout(still, tall);
    mesh.visible = false;
    scene.add(mesh);
    return [id, { still, mesh, ...actor(), acts }];
  }));

  /* ---------- Coming in, going out ---------- */
  let active = null;
  const put = new Map(); // what of the island was visible
  const keep = new Set();
  const out = new Set(); // who is out of doors, seasons.js keeps it
  let round = 0;
  let stage = 'october';
  let swayed = 0;

  // Where each door is on the island, and which way you look when you come out of it. turn: of the house, its front looks along -z.
  function door(id, x, z, turn, out) {
    const room = rooms[id];
    room.door.set(x - Math.sin(turn) * out, 0, z - Math.cos(turn) * out);
    room.door.y = world.standAt(room.door.x, room.door.z);
    room.out = turn;
  }

  const today = (when) => !when || when.includes(stage);
  function dress(room) {
    for (const o of room.root.children) o.visible = today(o.userData.when) && !out.has(o.userData.id);
    const lying = room.pets.filter((p) => PETS[p.who].wide && today(p.when) && !out.has(p.who)).map(({ who, at: [x, , z] }) => [x, z, PETS[who].wide, 0.2]);
    room.blocks = [...room.solids.filter((o) => today(o.when) && !out.has(o.id)).map((o) => o.at), ...lying];
    for (const who of room.folk) {
      const here = VILLAGERS.find((v) => v.id === who.id)?.rounds[round];
      const spot = who.spots.find((p) => today(p.when));
      who.away = !spot || out.has(who.id) || (!!here && !here.greet);
      const { at: [x, y, z], talk, acts } = spot || who.spots[0];
      who.acts = ACTS[acts || who.id];
      who.mesh.position.set(x, y, z).add(room.root.position);
      who.position.set(x, 0, z + talk).add(room.root.position);
      who.film = null;
      who.close = false;
      who.mesh.visible = !who.away;
    }
  }

  function enter(id, foot) {
    active = rooms[id];
    dress(active);
    active.root.visible = true;
    for (const o of scene.children) {
      if (keep.has(o) || o === active.root || active.folk.some((w) => w.mesh === o) || Object.values(pets).some((p) => p.mesh === o) || o === foot.walker) continue;
      put.set(o, o.visible);
      o.visible = false;
    }
    foot.step(active, active.way, 0);
    swayed = 0;
  }
  function leave(foot) {
    const room = active;
    if (!room) return;
    active = null;
    room.root.visible = false;
    for (const w of room.folk) w.mesh.visible = false;
    for (const [o, visible] of put) o.visible = visible;
    put.clear();
    foot.step(null, room.door, room.out);
  }

  // Murdo stops when somebody comes near, out of politeness and because nobody can hear anything
  const weaving = () => rooms.tissage.folk.some((w) => !w.away && !w.close);

  const look = new THREE.Vector3();
  // The set in the middle of the picture, whatever its shape. The eye goes a little way with you.
  function frame(camera, state, dt) {
    const { w, h, d, spec, root } = active;
    const fov = 27;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    const tall = Math.tan((fov * Math.PI) / 360) / camera.zoom;
    const rise = spec.rise || 0;
    const far = Math.max((w / 2 + 0.55) / (tall * camera.aspect), ((h + rise) / 2 + 0.5) / tall) + d / 2;
    const x = state.position.x - root.position.x;
    swayed += (x - swayed) * Math.min(1, dt * 2.2);
    const turn = clamp(state.look, -0.22, 0.22) + swayed * 0.022;
    camera.position.set(root.position.x + Math.sin(turn) * far, UP + (h + rise) * 0.5 + 0.55 + state.nod * 1.2, Math.cos(turn) * far);
    look.set(root.position.x + swayed * 0.05, UP + (h + rise) * 0.5 - 0.06, 0);
    camera.lookAt(look);
  }

  // After the weather has had its say: no mist indoors, the light of the window, and one lamp
  function light(now, sun, hemi, lamp, elapsed) {
    view.uTime.value = elapsed;
    view.uRain.value = now.rain;
    view.uVeil.value = [0.93, 0.72, 0][round] ?? 0; // over Rhona's bay
    if (active === rooms.attente && stage === 'january' && !calm) {
      const sorted = Math.sin(elapsed * 2.1);
      const { lettre, magnetophone } = active.own;
      lettre.children[0].position.y = sorted * 0.09 - 0.04;
      lettre.children[0].rotation.z = -0.3 + sorted * 0.24;
      magnetophone.children[0].position.y = 0.014 * Math.sin(elapsed * 5);
    }
    // The loom strikes twice for every turn of the pedals
    if (active === rooms.tissage) active.own.battant.children[0].rotation.z = weaving() && !calm ? 0.11 * Math.sin(elapsed * Math.PI * 4) - 0.05 : 0.06;
    const reachOf = active ? 6 : 70;
    if (sun.shadow.camera.right !== reachOf) {
      Object.assign(sun.shadow.camera, { left: -reachOf, right: reachOf, top: reachOf, bottom: -reachOf });
      sun.shadow.camera.updateProjectionMatrix();
      if (!active) { // the lamp goes back to the lighthouse
        lamp.position.set(0, 0, 0);
        lamp.color.set('#ffd68a');
        [lamp.distance, lamp.decay] = [95, 1.6];
      }
    }
    if (!active) return;
    for (const o of put.keys()) { // rain, birds: whoever shows itself again every frame
      if (o.visible) put.set(o, true);
      o.visible = false;
    }
    const { key, lamp: at, power, reach, ink } = active.spec.lights;
    const day = 1 - now.darkness * 0.72;
    const a = air.uAir.value;
    a[3] = a[7] = 0;
    wind.uWet.value = wind.uCloudShade.value = 0;
    sun.position.set(...key).multiplyScalar(150).add(active.root.position);
    sun.target.position.copy(active.root.position);
    sun.target.updateMatrixWorld();
    sun.color.copy(now.horizon).lerp(now.sunColor, 0.4);
    sun.intensity = 0.5 + 1.25 * day;
    hemi.color.set('#ffe9cf').lerp(now.hemiSky, 0.35 * day);
    hemi.groundColor.set('#7a5a48');
    hemi.intensity = 0.85 + 0.75 * day;
    lamp.position.set(...at).add(active.root.position);
    lamp.parent.worldToLocal(lamp.position);
    lamp.color.set(ink);
    lamp.intensity = power * (0.75 + 0.5 * now.darkness) * (1 + 0.04 * Math.sin(elapsed * 9) * Math.sin(elapsed * 3.1));
    lamp.distance = reach;
    lamp.decay = 1.3;
  }

  function update(dt, player, speaker) {
    for (const [id, pet] of Object.entries(pets)) {
      const spot = active?.pets.find((p) => p.who === id && today(p.when) && !out.has(id));
      pet.mesh.visible = !!spot;
      if (!spot) continue;
      pet.mesh.position.set(...spot.at).add(active.root.position);
      if (!pet.film || pet.done) play(pet, calm ? [[pet.still, Infinity]] : oneOf(pet.acts));
      pet.mesh.show(shoot(pet, dt));
    }
    if (!active) return;
    for (const w of active.folk) {
      if (w.away) continue;
      const near = Math.hypot(player.x - w.position.x, player.z - w.position.z) < 1.9;
      const talks = near && speaker === w.id;
      if (!w.film || w.done || talks !== w.was || (near && !w.close)) play(w, calm ? [[w.acts.still, Infinity]] : oneOf(talks ? w.acts.talks : near ? w.acts.near : w.acts.idle));
      [w.was, w.close] = [talks, near];
      w.mesh.show(shoot(w, dt));
    }
  }

  return {
    rooms, out, build, door, enter, leave, frame, light, update, pets,
    keep: (...list) => list.forEach((o) => keep.add(o)),
    set voisin(value) { view.uVoisin.value = value; },
    set stage(id) { stage = id; if (active) dress(active); },
    get stage() { return stage; },
    set round(n) { round = n; if (active) dress(active); },
    get round() { return round; },
    get active() { return active; },
  };
}
