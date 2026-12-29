import * as THREE from 'three';
import { actor, calm, film, oneOf, play, shoot } from './acting.js';
import { box, paler, piece, quads } from './builders.js';
import * as f from './furniture.js';
import { clamp, lerp, seededRandom } from './noise.js';
import { createCutout, wind } from './paint.js';
import { air, AIR_GLSL } from '../render/air.js';
import { INSIDE, VILLAGERS } from '../story.js';
import { isTalking } from '../ui/speech.js';
import { PLAIN, STONE, WOOD, wornMesh } from './worn.js';

// Four places you can walk into. Each is a set with its front cut away, like a house in a picture book, and stands far above the island where nothing else is.
// Axes of a set: x to the right, z towards you, the floor at 0 and the back wall at -d / 2. Metres.
const UP = 1500;
const says = (who, ...acts) => acts.map((cues) => film(who, cues));
const rand = seededRandom(64);
const { b, grain, moved } = f;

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
    uniform float uTime, uRain, uVoisin, uKind;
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
        float rock = 0.055 - abs(p.x - 0.68) * 0.9 + airNoise(p.xx * 40.0) * 0.02;
        c = mix(c, uAir[7].rgb * 0.55 + uHorizon * 0.1, step(line, p.y) * step(p.y - line, rock));
        c += vec3(1.0, 0.62, 0.22) * smoothstep(0.022, 0.0, length((p - vec2(0.68, line + 0.062)) * vec2(1.0, 0.8))) * uVoisin * 2.0;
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

export function createRooms(scene, world, sky, props) {
  const view = { ...air, uZenith: sky.uZenith, uHorizon: sky.uHorizon, uTime: { value: 0 }, uRain: { value: 0 }, uVoisin: { value: 0 } };
  const rooms = {};

  // One set. walls(back width, height at x), sets: pieces by round, people, look: spots by name
  function build(id, spec) {
    const { w, d, h, rise = 0, at } = spec;
    const root = new THREE.Group();
    root.position.set(at * 40, UP, 0);
    root.visible = false;
    scene.add(root);
    const top = (x) => h + rise * (1 - Math.abs(x) / (w / 2));

    // Whatever is always there, and whatever is only there in one round
    const add = (pieces, round = null) => {
      const mesh = wornMesh(pieces, world.land);
      mesh.userData.round = round;
      root.add(mesh);
      return mesh;
    };
    const hang = (mesh, round = null) => {
      mesh.userData.round = round;
      root.add(mesh);
      return mesh;
    };
    const fixed = [];
    // Floor: boards across, or flags
    if (spec.flags) {
      for (let x = -w / 2, i = 0; x < w / 2; x += 0.62, i++) for (let z = -d / 2; z < d / 2; z += 0.5) fixed.push(piece(box(0.6, 0.04, 0.48).translate(Math.min(x + 0.31, w / 2 - 0.3), -0.02, z + 0.25), PLAIN, paler(spec.flags, rand() * 0.16)));
    } else for (let z = -d / 2; z < d / 2 - 0.01; z += 0.19) fixed.push(grain(piece(box(w, 0.04, 0.182).translate(0, -0.02, z + 0.095), WOOD, paler(spec.floor, rand() * 0.14), { warm: rand(), dark: (_, __, vz) => 0.4 * Math.max(0, 1 - (vz + d / 2) / 0.5) })));
    fixed.push(piece(box(w, 0.02, d).translate(0, -0.05, 0), PLAIN, '#1d2228'));
    fixed.push(...spec.wall(w, rise ? top : h).map((g) => g.translate(0, 0, -d / 2)));
    for (const s of [-1, 1]) fixed.push(...spec.wall(d, h).map((g) => g.rotateY(-s * Math.PI / 2).translate(s * w / 2, 0, 0)));
    // Beams, and the boards of the roof between them
    const slope = Math.hypot(w / 2, rise);
    const lean = Math.atan2(rise, w / 2);
    for (const s of rise ? [-1, 1] : [0]) {
      const long = rise ? slope : w;
      const over = (g) => (rise ? g.rotateZ(-s * lean).translate((s * w) / 4, h + rise / 2, 0) : g.translate(0, h, 0));
      for (let z = -d / 2; z < d / 2; z += 0.3) fixed.push(over(grain(piece(box(long, 0.03, 0.29).translate(0, 0.02, z + 0.15), WOOD, paler(spec.roof, rand() * 0.1), { dark: 0.45, warm: rand() }))));
      for (let z = -d / 2 + 0.5; z < d / 2; z += 1.1) fixed.push(over(b(long, 0.12, 0.09, 0, -0.1, z, spec.beam || spec.roof, WOOD, { dark: (_, y) => (y > -0.02 ? 0.5 : 0.1) })));
    }
    // Windows: the view, a frame, a sill
    for (const [x, y, ww, wh, kind] of spec.windows) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.ShaderMaterial({ ...PANE, uniforms: { ...view, uKind: { value: kind } }, fog: false }));
      pane.position.set(x, y + wh / 2, -d / 2 + 0.03);
      root.add(pane);
      const white = spec.frame || '#ece4d2';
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
    fixed.push(...moved([...boards(dw, dh, spec.doorInk || '#3f7f7a', 0.16), b(0.12, 0.04, 0.06, dw / 2 - 0.12, 0.98, 0.04, '#b9a46a', PLAIN)].map((g) => g.translate(dw / 2, 0, 0)), -w / 2 + 0.07, 0, dz - dw / 2, 1.3)); // back against the wall
    fixed.push(b(0.6, 0.02, 0.9, -w / 2 + 0.5, 0, dz, '#7b6a4e', PLAIN));
    add(fixed);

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
    sheet(outline(0.24), outline(0), spec.cut || '#cfc6b4', d / 2 + 0.004);
    sheet(outline(0.05), outline(0), '#f2ead8', d / 2 + 0.008);
    const paper = [sheet(far, outline(0.23), '#17303a', d / 2 + 0.002)];

    const room = {
      id, root, w, d, h, floor: UP, spec, paper,
      door: new THREE.Vector3(), // out on the island, where you come out again
      out: 0, // which way you look then
      centre: root.position.clone(),
      way: new THREE.Vector3(root.position.x - w / 2 + 0.5, UP, dz),
      blocks: spec.blocks || [],
      free(x, z, from) {
        const [a, c, a0, c0] = [x - root.position.x, z, from.x - root.position.x, from.z];
        if (Math.abs(a) > w / 2 - 0.36 || c < -d / 2 + 0.34 || c > d / 2 - 0.16) return false;
        return !room.blocks.some(([bx, bz, bw, bd]) => {
          const off = (px, pz) => Math.max(Math.abs(px - bx) - bw / 2, Math.abs(pz - bz) - bd / 2) - 0.24;
          return off(a, c) < 0 && off(a, c) < off(a0, c0) - 1e-5;
        });
      },
    };

    /* ---------- Who and what is in it ---------- */
    spec.fill({ add, hang, room });
    room.lights = spec.lights;
    for (const [x, y, z, size] of spec.lights.shine) { // what is lit is brighter than paper
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 9), new THREE.MeshBasicMaterial({ color: '#ffbf63', fog: false }));
      bulb.position.set(x, y, z);
      root.add(bulb);
    }
    room.looks = Object.entries(spec.looks).map(([name, [x, y, z]]) => ({ name, text: INSIDE[id].what[name], position: new THREE.Vector3(x, 0, z).add(root.position), lift: y, seen: new Set() }));
    room.folk = (spec.folk || []).map((who) => {
      const mesh = createCutout(who.poses.still, who.tall);
      mesh.position.set(who.x, who.y || 0, who.z).add(root.position);
      mesh.visible = false;
      scene.add(mesh);
      return { ...who, mesh, position: new THREE.Vector3(who.x, 0, who.talk ?? who.z + 0.7).add(root.position), ...actor() };
    });
    rooms[id] = room;
    return room;
  }

  /* ---------- The waiting room on the pier. Catriona works here. ---------- */
  build('attente', {
    at: 0, w: 5.2, d: 3.3, h: 2.45, floor: '#8b7a68', roof: '#6d6a66', frame: '#d9d2c3', doorInk: '#3f7f7a',
    wall: (w, h) => boards(w, h, '#6f8f8c'),
    windows: [[-0.95, 1.05, 1.15, 0.95, 0], [1.25, 1.05, 1.15, 0.95, 0]],
    blocks: [[0.15, -1.38, 3.3, 0.5], [2.2, 0.2, 0.7, 1.0], [2.25, -1.25, 0.6, 0.6]],
    lights: { lamp: [0.6, 1.8, 0.7], power: 2.2, reach: 6, ink: '#ff9d4d', key: [-0.55, 0.85, 0.75], shine: [[0.15, 2.06, -0.1, 0.055]] },
    looks: { horaire: [-2.25, 1.75, -1.2], perdus: [2.2, 1.15, 0.55], chauffage: [2.2, 1.2, -1.0], naufrage: [0.15, 2.0, -1.0] },
    fill({ add, hang, room }) {
      add([
        ...moved(f.bench(3.2, '#7d6a50'), 0.15, 0, -1.4),
        // The heater that eats coins, and its pipe
        ...moved([b(0.5, 0.62, 0.22, 0, 0, 0, '#cfc6b4', PLAIN), ...[0, 1, 2, 3, 4].map((k) => b(0.4, 0.03, 0.02, 0, 0.12 + k * 0.08, 0.115, '#4a3f42', PLAIN)), b(0.12, 0.12, 0.08, 0.14, 0.62, 0, '#b2433a', PLAIN)], 2.25, 0, -1.45),
        // Lost property: a crate on two others
        ...moved([b(0.7, 0.45, 0.9, 0, 0, 0, '#7a6248'), b(0.72, 0.05, 0.92, 0, 0.45, 0, '#8f7657')], 2.2, 0, 0.2),
        ...moved([b(0.62, 0.02, 0.5, 0, 0, 0, '#6b5642'), b(0.62, 0.24, 0.025, 0, 0, 0.25, '#a08357'), b(0.62, 0.24, 0.025, 0, 0, -0.25, '#a08357'), b(0.025, 0.24, 0.5, -0.31, 0, 0, '#a08357'), b(0.025, 0.24, 0.5, 0.31, 0, 0, '#a08357')], 2.2, 0.5, 0.32),
        ...[['#35506e', 0.2, -0.1], ['#7c2f30', 0.28, 0.02], ['#2b3a35', 0.14, 0.1]].map(([ink, lean, x]) => piece(new THREE.ConeGeometry(0.045, 0.75, 7).rotateX(Math.PI).rotateZ(lean).translate(2.2 + x, 0.98, 0.3), PLAIN, ink)),
        // Chart of the coast, buoys on a nail, a broom
        b(1.16, 0.03, 0.03, -0.0, 2.02, -1.6, '#5f5650'), b(0.03, 1.3, 0.03, -2.42, 0, -0.75, '#a08357'), b(0.05, 0.16, 0.26, -2.42, 0, -0.75, '#c2a56a', PLAIN),
        ...[['#b2433a', 1.62], ['#e8dfcc', 1.44], ['#2f6a70', 1.27]].map(([ink, y]) => piece(new THREE.IcosahedronGeometry(0.1, 1).translate(2.42, y, -0.55), PLAIN, ink)), b(0.02, 0.5, 0.02, 2.44, 1.5, -0.55, '#c9b58c', PLAIN),
      ]);
      add([...f.jar(-1.12, 0.46, -1.42, '#a9c0b6'), b(0.3, 0.02, 0.22, -0.92, 0.46, -1.36, '#e8dfcc', PLAIN)]);
      add([...moved(f.rug(0.9, 0.5, ['#9c4a40', '#d9ccb0', '#35506e', '#d9ccb0', '#9c4a40']), -0.35, 0, -0.85)]);
      hang(f.flat('van-marees', 0.44, -2.25, 1.45, -1.62));
      hang(f.flat('van-carte', 0.72, 0.15, 1.5, -1.61));
      hang(f.flat('cadeau-photo', 0.42, 0.15, 2.02, -1.6, { tilt: Math.PI }));
      hang(f.flat('van-nocturne', 0.34, 2.57, 1.55, 0.25, { turn: -Math.PI / 2 }));
      hang(f.flat('objet-flotteur', 0.26, 2.05, 0.74, 0.5, { on: 'floor' }));
      hang(f.flat('van-crayons', 0.13, -1.12, 0.46, -1.3, { on: 'floor' }));
      hang(f.flat('van-lampe', 0.26, 0.15, 2.22, -0.12));
      // Iain's recorder, wrapped in the tea towel.
      room.recorder = add([
        b(0.34, 0.13, 0.13, 1.13, 0.91, -0.77, '#d6d2b4', PLAIN),
        b(0.29, 0.17, 0.14, 1.13, 0.96, -0.76, '#303744', PLAIN),
        b(0.14, 0.08, 0.01, 1.1, 1, -0.685, '#a3a39b', PLAIN),
        ...[1.07, 1.13].map((x) => piece(new THREE.CircleGeometry(0.018, 8).translate(x, 1.04, -0.676), PLAIN, '#262731')),
        b(0.035, 0.02, 0.04, 1.22, 1.13, -0.73, '#c14938', PLAIN),
      ], 'january');
      // The postman faces the wall to sort his letters on the end of the bench.
      const cut = (ink, z, points) => piece(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))).translate(-1.64, 0, z), PLAIN, ink);
      add([
        cut('#333344', -0.84, [[-0.18, 0], [-0.23, 0.86], [0.2, 0.84], [0.22, 0.03], [0.05, 0], [0, 0.63], [-0.04, 0.02]]),
        cut('#bd8062', -0.83, [[-0.03, 1.33], [-0.06, 1.64], [0.19, 1.63], [0.21, 1.48], [0.25, 1.41], [0.17, 1.4], [0.12, 1.3]]),
        cut('#685850', -0.82, [[-0.06, 1.38], [-0.1, 1.59], [0.17, 1.59], [0.12, 1.47], [0.05, 1.47], [0.04, 1.38]]),
        cut('#293e58', -0.81, [[-0.09, 1.51], [-0.15, 1.67], [0.04, 1.73], [0.23, 1.66], [0.2, 1.59], [0.34, 1.51]]),
        cut('#415573', -0.8, [[-0.24, 0.66], [-0.3, 1.16], [-0.23, 1.31], [-0.02, 1.4], [0.22, 1.31], [0.34, 1.1], [0.43, 0.83], [0.28, 0.78], [0.22, 0.66]]),
        cut('#263951', -0.79, [[-0.33, 0.82], [-0.31, 1.21], [-0.22, 1.29], [-0.14, 1.12], [-0.19, 0.79]]),
        cut('#73312e', -0.78, [[-0.24, 1.31], [-0.18, 1.33], [0.25, 0.78], [0.18, 0.74]]),
        b(0.36, 0.24, 0.11, -1.47, 0.6, -0.73, '#ae4238', PLAIN),
        b(0.37, 0.1, 0.12, -1.47, 0.76, -0.72, '#c45441', PLAIN),
        ...[0, 1, 2].map((i) => b(0.26, 0.03, 0.16, -0.73 + i * 0.015, 0.46 + i * 0.03, -1.35, i === 1 ? '#b49566' : '#f2e8c7', PLAIN)),
      ], 'january');
      room.letter = hang(f.flat('van-postale', 0.21, -1.2, 0.79, -0.85, { tilt: -0.2 }), 'january');
      room.torch = hang(f.flat('objet-torche', 0.25, -0.74, 0.46, -1.23, { on: 'floor', tilt: -0.65 }));
    },
    folk: [{
      id: 'catriona', tall: 1.45, x: -0.35, z: -1.13, talk: -0.75,
      poses: { still: 'catriona', idle: says('catriona', '. 46, cligne 1, . 20', 'ecrit 8, ecrit-2 5, ecrit 9, ecrit-2 4, ecrit 12, . 20', '. 14, jumelles 60, jumelles-2 14, ecrit 10, ecrit-2 5, ecrit 12'), near: says('catriona', 'face 40, . 12', 'ecrit 9, ecrit-2 5, ecrit 6, face 24'), talks: says('catriona', 'parle 5, parle-2 5, face 6', 'parle 4, face 4, parle-2 6, face 5') },
    }, {
      id: 'iain', tall: 1.86, x: 1.12, z: -0.94, talk: -0.42, stage: 'january',
      poses: { still: 'iain-5', idle: says('iain', '5 36, passe 2, 5 19'), near: says('iain', '5 32, passe 2, 5 18'), talks: says('iain', '5 9, passe 3, 5 14') },
    }],
  });

  /* ---------- The bookshop of Kilmoran, going shelf by shelf ---------- */
  build('allume', {
    at: 1, w: 7.4, d: 4.4, h: 2.7, floor: '#a07c55', roof: '#d8cbb0', beam: '#7a5a40', frame: '#efe6d2', doorInk: '#35586a', cut: '#d9b765',
    wall: (w, h) => plaster(w, h, '#d9b465', { dado: '#3b6b6e' }),
    windows: [[-2.55, 0.95, 1.35, 1.2, 1.1]],
    blocks: [[-0.05, -1.95, 2.9, 0.5], [2.6, -1.95, 1.6, 0.5], [3.45, 0.2, 0.5, 2.4], [1.25, -0.35, 1.7, 0.75], [-2.6, -1.35, 1.0, 1.1], [-1.35, -1.5, 0.7, 0.7]],
    lights: { lamp: [0.9, 2.65, 1.2], power: 3.7, reach: 10, ink: '#ffb469', key: [-0.6, 0.8, 0.7], shine: [[1.25, 2.12, -0.3, 0.07], [-1.35, 0.5, -1.17, 0.07]] },
    looks: { voyages: [2.6, 1.9, -1.5], comptoir: [1.25, 1.25, 0.2], leeds: [-1.35, 2.25, -1.1], poele: [-2.5, 1.25, -0.6] },
    fill({ add, hang, room }) {
      const wall = (fill) => [
        ...moved(f.shelves(1.4, 2.25, 6, { fill }), -0.8 + 0.05, 0, -2.06), ...moved(f.shelves(1.4, 2.25, 6, { fill: (k) => fill(k + 1) }), 0.7, 0, -2.06),
        ...moved(f.shelves(2.2, 2.25, 6, { fill: (k) => fill(k + 2) }), 3.55, 0, 0.2, -Math.PI / 2),
      ];
      add(wall((k) => 0.7 + ((k * 7) % 4) * 0.08), 0);
      add(wall((k) => (k === 3 ? 0.3 : 0)), 1);
      add(wall(() => 0), 2);
      add(moved(f.shelves(1.5, 2.25, 6, { fill: () => 0 }), 2.6, 0, -2.06));
      add([
        b(0.5, 0.09, 0.02, 2.6, 2.12, -1.92, '#efe6d0', PLAIN),
        ...moved([b(1.7, 0.86, 0.62, 0, 0, 0, '#3b6b6e', WOOD, { dark: (_, y) => (y < 0.08 ? 0.7 : 0) }), b(1.82, 0.05, 0.74, 0, 0.86, 0, f.OAK), ...[-0.55, 0, 0.55].map((x) => b(0.48, 0.62, 0.02, x, 0.12, 0.315, '#4a7f80'))], 1.25, 0, -0.35),
        // Till, receipts, a pot of stamps
        ...moved([b(0.36, 0.2, 0.32, 0, 0, 0, '#43424d', PLAIN), piece(box(0.34, 0.16, 0.04).rotateX(-0.4).translate(0, 0.26, -0.08), PLAIN, '#55535f'), b(0.05, 0.03, 0.03, 0.2, 0.1, 0.1, '#b9a46a', PLAIN)], 1.8, 0.91, -0.42),
        b(0.22, 0.015, 0.3, 0.95, 0.91, -0.25, '#efe6d0', PLAIN), ...f.cup(0.65, 0.91, -0.35, '#c5d4d6', true),
        ...moved(f.stove(2.7), -1.35, 0, -1.55), ...moved(f.rug(1.7, 1.1, ['#9c4a40', '#cdb98f', '#2f5560', '#cdb98f', '#2f5560', '#cdb98f', '#9c4a40']), -1.3, 0, -0.3),
        ...moved(f.stool(), -0.6, 0, -0.75),
        // The step she warns everybody about
        b(0.75, 0.13, 1.3, -3.3, 0, 1.25, '#9b958f', STONE),
        b(0.02, 0.32, 0.02, -3.55, 2.2, 1.25, '#5f5650', PLAIN), piece(new THREE.CylinderGeometry(0.03, 0.07, 0.09, 10).translate(-3.55, 2.16, 1.25), PLAIN, '#c0a968'),
      ]);
      add(moved(f.armchair('#7a4a55'), -2.6, 0, -1.35, 0.5));
      add([...moved(f.carton(0.55, 0.4, 0.42), 2.2, 0, 1.3, 0.2), ...moved(f.carton(0.5, 0.34, 0.4, true), 2.15, 0.4, 1.28, -0.1)], 0);
      // January: everything is in boxes, and one of them is a chair
      add([[-0.4, 0.2, 0.1], [0.35, 1.45, -0.2], [1.0, 1.35, 0.25], [2.6, 1.2, 0.1], [2.7, -1.3, 0]].flatMap(([x, z, t], i) => [...moved(f.carton(0.56, 0.42, 0.44), x, 0, z, t), ...(i % 2 ? moved(f.carton(0.5, 0.34, 0.4, i === 3), x + 0.03, 0.42, z, t + 0.2) : [])]), 1);
      hang(f.flat('chambre-pile', 0.42, 0.4, 0.91, -0.3, { on: 'floor' }), 0);
      hang(f.flat('chambre-bouilloire', 0.3, -1.35, 0.89, -1.45, { on: 'floor' }));
      for (const r of [0, 1]) hang(f.flat('van-carte', 0.6, -1.42, 1.72, -2.16), r);
      hang(f.flat('van-lampe', 0.42, 1.25, 2.36, -0.32));
      hang(f.flat('ui-feuillet', 0.2, 1.45, 0.925, -0.2, { on: 'floor', tilt: 0.05 }), 2);
      add([b(0.22, 0.018, 0.018, 1.2, 0.925, -0.08, '#da9636', PLAIN), b(0.024, 0.018, 0.018, 1.32, 0.925, -0.08, '#ac473e', PLAIN)], 'stay');
      room.cat = [-2.58, 0.55, -1.08];
      room.bell = true;
    },
    folk: [{
      id: 'una', tall: 1.74, x: 1.15, z: -1.0, talk: 0.15,
      poses: { still: 'una', idle: says('una', '. 50, cligne 1, . 16, bois 12, . 14', 'tournevis 16, tournevis-2 9, tournevis 11, tournevis-2 7, . 12', '. 30, cligne 1, . 34'), near: says('una', '. 36, cligne 1, . 18', '. 20, bois 11, . 16'), talks: says('una', 'parle 6, parle-2 6, . 5', 'parle-2 5, parle 7, cligne 1, parle 5') },
      // In January she is on the floor with a roll of tape
      again: { round: 1, x: 0.3, z: 0.45, talk: 0.95, tall: 1.74, poses: { still: 'una-carton', idle: says('una', 'carton 16, carton-2 9, carton 8, carton-2 12', 'carton 30, carton-2 14'), near: says('una', '. 34, cligne 1, . 20', 'carton 9, carton-2 7, . 22'), talks: says('una', 'parle 6, parle-2 6, . 5', 'parle-2 6, parle 5') } },
    }],
  });

  /* ---------- Effie's kitchen. The lamp stands where the rock can see it. ---------- */
  build('lampe', {
    at: 2, w: 6.0, d: 4.0, h: 2.1, rise: 0.95, flags: '#8f8a86', roof: '#c9b48c', beam: '#6b4f3a', cut: '#e2d8c4', doorInk: '#3f7672',
    wall: (w, h) => plaster(w, h, '#e3d3b4', { dado: '#5f8a80', pattern: '#c98f7a' }),
    windows: [[-1.3, 1.0, 1.25, 1.0, 0]],
    blocks: [[0.75, -1.7, 1.2, 0.7], [2.3, -1.72, 1.5, 0.6], [-1.3, -1.72, 1.7, 0.5], [2.35, 0.1, 1.0, 1.2]],
    lights: { lamp: [-0.5, 1.7, 0.4], power: 2.6, reach: 7, ink: '#ffab58', key: [-0.5, 0.8, 0.8], shine: [[0.5, 0.48, -1.36, 0.05]] },
    looks: { fenetre: [-1.0, 2.15, -1.2], crochets: [-2.2, 2.15, -1.3], sucre: [2.2, 1.35, 0.75], tasses: [2.3, 2.1, -1.1] },
    fill({ add, hang, room }) {
      add([
        ...moved(f.range(), 0.75, 0, -1.68), ...moved(f.dresser(1.4), 2.25, 0, -1.72),
        // Eight cups upside down, and Ishbel's
        ...[...Array(9)].flatMap((_, k) => f.cup(1.68 + k * 0.142, 1.25, -1.8, k === 5 ? '#2f6a68' : '#e8dfcc', k === 5)),
        ...moved(f.table(1.6, 0.42, f.OAK, 0.72), -1.3, 0, -1.72),
        ...moved(f.table(0.95, 1.05, f.PINE), 2.35, 0, 0.1), ...moved(f.chair(), 2.35, 0, 1.0, Math.PI), ...moved(f.rug(1.9, 1.2, ['#5e2f42', '#cdb98f', '#5f8a80', '#cdb98f', '#5e2f42']), 0.4, 0, -0.1),
        ...[[2.15, 0.0], [2.5, -0.1], [2.3, 0.3], [2.6, 0.25]].flatMap(([x, z], i) => f.jar(x, 0.74, z, ['#dfe6e2', '#dfe6e2', '#dfe6e2', '#c9d9c4'][i])),
        // Three hooks, one of them worn
        b(0.9, 0.09, 0.025, -2.35, 1.6, -1.98, '#7a5a40'), ...[-0.3, 0, 0.3].map((x, i) => b(0.025, 0.08, 0.08, -2.35 + x, 1.58, -1.93, i === 1 ? '#d9c98e' : '#5f5650', PLAIN)),
        ...moved(f.basket(0.22), 1.55, 0, -1.15), ...moved(f.peats(8), 1.55, 0.02, -1.15), ...moved(f.clock(), 0.75, 1.62, -1.92),
        b(1.3, 0.04, 0.2, 0.75, 1.55, -1.9, '#7a5a40'),
        ...[-1.92, -0.68].flatMap((x, i) => [0, 1, 2].map((k) => b(0.09, 1.1, 0.02, x + k * 0.085 * (i ? 1 : -1), 0.98, -1.88 + k * 0.012, k % 2 ? '#b8574f' : '#c96a5c', PLAIN))), b(1.75, 0.03, 0.03, -1.3, 2.08, -1.87, '#7a5a40'),
      ]);
      hang(f.flat('cadeau-lampe-allumee', 0.22, -0.82, 0.985, -1.78, { on: 'floor' }));
      hang(f.flat('chambre-bouilloire', 0.34, 0.52, 0.91, -1.6, { on: 'floor' }));
      hang(f.flat('cadeau-tableau', 0.52, 2.98, 1.55, 0.3, { turn: -Math.PI / 2 }));
      hang(f.flat('van-frere', 0.22, 1.12, 1.6, -1.86, { on: 'floor' }));
      hang(f.flat('van-laine', 0.24, -1.75, 0.72, -1.62, { on: 'floor' }));
      hang(f.flat('cadeau-echarpe-pendue', 0.2, -2.35, 1.3, -1.9), 1);
      hang(f.flat('livre-convois', 0.24, 2.45, 0.74, 0.42, { on: 'floor' }), 0);
      add(f.cup(2, 0.74, 0.46, '#2f6a68', true), 'stay');
      room.specs = hang(f.flat('objet-lunettes', 0.24, 1.8, 0.755, 0.51, {on:'floor'}));
    },
    folk: [{
      id: 'effie', tall: 1.45, x: 0.1, z: -0.65, talk: 0.15,
      poses: { still: 'effie-fauteuil', idle: says('effie-fauteuil', '. 44, cligne 1, . 22', '. 12, regarde 40, . 14', 'livre 34, livre-2 9, livre 40', '. 10, boit 12, . 20'), near: says('effie-fauteuil', '. 34, cligne 1, . 16', '. 14, boit 11, . 18'), talks: says('effie-fauteuil', 'parle 5, parle-2 6, . 4', 'parle-2 6, parle 6, cligne 1, parle 4') },
    }],
  });

  /* ---------- Calum's. He is outside. He is always outside. ---------- */
  build('barrieres', {
    at: 3, w: 6.2, d: 4.0, h: 2.35, rise: 0.75, floor: '#7d6650', roof: '#a08a6a', beam: '#5b4636', cut: '#ddd5c4', doorInk: '#3f7f7a',
    wall: (w, h) => plaster(w, h, '#cfd0bd', { dado: '#7b6d4e' }),
    windows: [[0.9, 1.0, 1.15, 0.95, 2.2]],
    blocks: [[0.9, -1.0, 1.5, 0.8], [-1.0, -1.7, 1.2, 0.7], [2.55, -1.65, 1.0, 0.6], [2.6, 0.55, 0.9, 0.9], [-2.3, -1.6, 0.8, 0.6]],
    lights: { lamp: [-0.7, 1.2, 0.5], power: 2.4, reach: 7, ink: '#ff9d4d', key: [0.45, 0.85, 0.75], shine: [[-1.25, 0.48, -1.36, 0.05]] },
    looks: { table: [0.9, 1.25, -0.45], tablier: [-2.2, 2.15, -1.2], panier: [-0.35, 0.75, 0.1], laine: [2.45, 1.0, 0.9], westerns: [2.5, 2.15, -1.2] },
    fill({ add, hang, room }) {
      add([
        ...moved(f.range(), -1.0, 0, -1.68), ...moved(f.table(1.4, 0.75, f.PINE), 0.9, 0, -1.0), ...moved(f.chair(), 0.35, 0, -0.35, Math.PI * 0.9), ...moved(f.chair(), 1.45, 0, -0.35, Math.PI * 1.08),
        ...moved(f.shelves(1.0, 1.75, 4, { ink: f.OAK, fill: (k) => (k === 2 ? 0.55 : 0) }), 2.55, 0, -1.8),
        ...f.jar(2.3, 0.53, -1.78, '#a9a37e'), ...f.jar(2.55, 0.53, -1.78, '#7c5a48'), b(0.3, 0.16, 0.2, 2.75, 0.1, -1.78, '#4a525a', PLAIN),
        ...moved(f.basket(0.4, '#c2a56a'), -0.15, 0, -0.45), piece(new THREE.SphereGeometry(0.36, 10, 5, 0, 7, 0, 1.2).scale(1, 0.3, 1).translate(-0.15, 0.1, -0.45), PLAIN, '#b2433a'),
        // The old coat on the floor, with a hollow in it
        piece(new THREE.SphereGeometry(0.5, 11, 6, 0, 7, 0, 1.5).scale(1, 0.24, 0.72).rotateY(0.3).translate(-0.95, 0, 0.12), PLAIN, '#59603f'), piece(new THREE.SphereGeometry(0.3, 10, 5, 0, 7, 0, 1.5).scale(1, 0.2, 0.7).translate(-1.35, 0, 0.3), PLAIN, '#6d734c'),
        ...moved(f.armchair('#5f6b52'), 2.6, 0, 0.45, -0.7), ...moved(f.basket(0.24), 1.85, 0, 0.75),
        b(0.8, 0.09, 0.025, -2.35, 1.62, -1.98, '#7a5a40'), ...[-0.25, 0.05, 0.3].map((x) => b(0.025, 0.07, 0.08, -2.35 + x, 1.6, -1.93, '#5f5650', PLAIN)),
        // An apron with flowers, its pocket low on one side
        piece(quads([[[-2.78, 0.72, -1.9], [-2.34, 0.7, -1.9], [-2.42, 1.42, -1.9], [-2.7, 1.42, -1.9]], [[-2.68, 1.42, -1.9], [-2.44, 1.42, -1.9], [-2.5, 1.66, -1.91], [-2.62, 1.66, -1.91]]]), PLAIN, '#e0cdbb'),
        ...Array.from({ length: 26 }, (_, i) => piece(new THREE.CircleGeometry(0.018, 5).translate(-2.7 + (i % 5) * 0.075 + (Math.floor(i / 5) % 2) * 0.03, 0.8 + Math.floor(i / 5) * 0.12, -1.895), PLAIN, i % 3 ? '#c4606a' : '#6f8a5a')),
        piece(quads([[[-2.6, 0.86, -1.885], [-2.4, 0.84, -1.885], [-2.4, 1.04, -1.885], [-2.6, 1.06, -1.885]]]), PLAIN, '#cdb7a4'),
        ...moved(f.clock(), -1.0, 1.64, -1.92), b(1.2, 0.04, 0.2, -1.0, 1.58, -1.9, '#7a5a40'), ...moved(f.rug(1.6, 1.0, ['#7b6d4e', '#cdb98f', '#535537', '#cdb98f', '#7b6d4e']), 0.95, 0, 0.75),
        piece(new THREE.CylinderGeometry(0.12, 0.08, 0.02, 14).translate(0.7, 0.75, -0.95), PLAIN, '#dfe6e2'), ...f.cup(1.05, 0.74, -0.95, '#c5d4d6', true), ...f.cup(1.35, 0.74, -1.05, '#e8dfcc', true),
      ]);
      add([piece(quads([[[-2.33, 0.98, -1.9], [-2.27, 0.98, -1.9], [-2.28, 1.62, -1.9], [-2.32, 1.62, -1.9]]]), PLAIN, '#35506e')], 1);
      add([piece(quads([[[-2.33, 0.98, -1.9], [-2.27, 0.98, -1.9], [-2.28, 1.62, -1.9], [-2.32, 1.62, -1.9]]]), PLAIN, '#35506e'), ...f.cup(1.2, 0.74, -0.72, '#2f6a68', true)], 2);
      room.secateurs = add([
        ...[-1,1].map(side => piece(box(0.028,0.022,0.17).rotateY(0.24 * side).translate(0.62 + side * 0.027,0.775,-0.87), PLAIN, '#ac4432')),
        piece(box(0.046,0.02,0.11).translate(0.62,0.777,-1.0), PLAIN, '#776f62'),
      ]);
      hang(f.flat('chambre-bouilloire', 0.32, -0.76, 0.91, -1.6, { on: 'floor' }));
      hang(f.flat('van-laine', 0.34, 1.85, 0.16, 0.72, { on: 'floor' }));
      hang(f.flat('van-postale', 0.3, -1.45, 1.62, -1.84, { on: 'floor' }));
      hang(f.flat('cadeau-photo', 0.4, 2.0, 1.75, -1.96));
      hang(f.flat('van-poste', 0.4, 2.6, 1.81, -1.75, { on: 'floor', u: [0, 0.25] }));
    },
  });

  // The cat of the shop, on the chair of the customers
  const cat = createCutout('chat-dort', 0.44);
  cat.position.set(...rooms.allume.cat).add(rooms.allume.root.position);
  scene.add(cat);
  const cats = { ...actor(), acts: says('chat', 'dort 14, dort-2 12', 'dort 16, dort-2 13', 'dort 12, dort-2 14, assis 20, assis-2 5, assis 16, leche 7, assis 4, leche 7, assis 18, dort 12') };

  /* ---------- Coming in, going out ---------- */
  let active = null;
  const put = new Map(); // what of the island was visible
  const keep = new Set();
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

  function dress(room) {
    for (const o of room.root.children) if (o.userData.round != null) o.visible = o.userData.round === round || o.userData.round === stage;
    for (const who of room.folk) {
      const here = VILLAGERS.find((v) => v.id === who.id)?.rounds[round];
      who.away = who.stage ? who.stage !== stage : !!here && !here.greet;
      const now = who.again?.round === round ? { ...who, ...who.again } : who;
      who.acts = now.poses;
      who.mesh.position.set(now.x, who.y || 0, now.z).add(room.root.position);
      who.position.set(now.x, 0, now.talk).add(room.root.position);
      who.film = null;
      who.mesh.visible = !who.away;
    }
  }

  function enter(id, foot) {
    active = rooms[id];
    dress(active);
    active.root.visible = true;
    for (const o of scene.children) {
      if (keep.has(o) || o === active.root || active.folk.some((w) => w.mesh === o) || o === cat || o === foot.walker) continue;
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
    if (active === rooms.attente && stage === 'january' && !calm) {
      const sorted = Math.sin(elapsed * 2.1);
      active.letter.position.y = 0.75 + sorted * 0.09;
      active.letter.rotation.z = -0.3 + sorted * 0.24;
      active.recorder.rotation.z = 0.012 * Math.sin(elapsed * 5);
    }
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
    const { key, lamp: at, power, reach, ink } = active.lights;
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
    cat.visible = active === rooms.allume && round < 2;
    if (!active) return;
    if (!cats.film || cats.done) play(cats, calm ? [['chat-dort', Infinity]] : oneOf(cats.acts));
    cat.show(shoot(cats, dt));
    for (const w of active.folk) {
      if (w.away) continue;
      const near = Math.hypot(player.x - w.position.x, player.z - w.position.z) < 1.9;
      const talks = near && speaker === w.id && isTalking();
      if (!w.film || w.done || talks !== w.was || (near && !w.close)) play(w, calm ? [[w.acts.still, Infinity]] : oneOf(talks ? w.acts.talks : near ? w.acts.near : w.acts.idle));
      [w.was, w.close] = [talks, near];
      w.mesh.show(shoot(w, dt));
    }
  }

  return {
    rooms, door, enter, leave, frame, light, update,
    keep: (...list) => list.forEach((o) => keep.add(o)),
    set voisin(value) { view.uVoisin.value = value; },
    set stage(id) { stage = id; if (active) dress(active); },
    get stage() { return stage; },
    set round(n) { round = n; if (active) dress(active); },
    get round() { return round; },
    get active() { return active; },
  };
}
