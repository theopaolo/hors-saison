import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { actor, calm, film, gustAt, oneOf, play, shoot, SHOT } from './acting.js';
import { artTexture, CLOUD_GLSL, paint, SOFT, wind } from './paint.js';

// Small things that move because of the wind, or because somebody is at home.
const WAY = 'vec3(0.62, 0.0, 0.785)'; // where the wind goes

// Anything held at one end. body: GLSL that moves "p" (world), with "held" (0 where it is tied, 1 at the loose end).
function blown(options, body) {
  const mat = paint({ side: THREE.DoubleSide, ...options }, { brushed: false });
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind);
    shader.vertexShader = `attribute float held;\n${CLOUD_GLSL}\n${shader.vertexShader}`.replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
      vec3 p = (modelMatrix * vec4(position, 1.0)).xyz;
      float gust = gustAt(modelMatrix[3].xz);
      ${body}
      transformed = (inverse(modelMatrix) * vec4(p, 1.0)).xyz;`);
  };
  mat.customProgramCacheKey = () => body;
  return mat;
}
const hold = (g, at) => {
  const p = g.attributes.position;
  return g.setAttribute('held', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => at(p.getX(i), p.getY(i), p.getZ(i))), 1));
};
const stick = (w, h, d, x, y, z) => hold(new THREE.BoxGeometry(w, h, d).translate(x, y, z), () => 0);

// What hangs on the line in the drawing: from, to, and how long, in parts of it
const CLOTHES = [[0, 0.25, 0.93], [0.25, 0.5, 0.84], [0.5, 0.752, 0.8], [0.782, 0.96, 0.66]];
export function washing() {
  const g = new THREE.Group();
  const [LONG, HIGH] = [5.6, 1.95];
  const sag = (x) => HIGH - 0.17 * (1 - (x / (LONG / 2)) ** 2);
  const sheets = CLOTHES.map(([a, b, long], i) => {
    const [w, h] = [(b - a) * 4.4, long * 1.32];
    const x = -2.0 + i * 1.32;
    const sheet = new THREE.PlaneGeometry(w, h, 5, 6).translate(x, -h / 2, 0);
    const uv = sheet.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, a + uv.getX(k) * (b - a), 1 - (1 - uv.getY(k)) * long);
    hold(sheet, (_, y) => -y);
    const p = sheet.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + sag(p.getX(k)));
    return sheet;
  });
  const cloth = new THREE.Mesh(mergeGeometries(sheets), blown({ map: artTexture('linge'), ...SOFT }, /* glsl */ `
    float lift = held * (0.1 + uWind * (0.35 + 0.95 * gust));
    float flap = sin(uTime * 7.0 + position.x * 2.2 - held * 4.0) * 0.07 * held * (0.3 + uWind * 2.0 * gust) + sin(uTime * 2.3 + position.x * 1.1) * 0.05 * held;
    p += ${WAY} * (lift * 0.8 + flap);
    p.y += held * (1.0 - sqrt(max(1.0 - pow(min(lift / max(held, 0.01) * 0.8, 0.95), 2.0), 0.05)));`));
  const rope = Array.from({ length: 8 }, (_, i) => {
    const [x0, x1] = [i, i + 1].map((k) => -LONG / 2 + (k * LONG) / 8);
    return new THREE.BoxGeometry(Math.hypot(x1 - x0, sag(x1) - sag(x0)) + 0.01, 0.018, 0.018).rotateZ(Math.atan2(sag(x1) - sag(x0), x1 - x0)).translate((x0 + x1) / 2, (sag(x0) + sag(x1)) / 2, 0);
  });
  const posts = new THREE.Mesh(mergeGeometries([...[-1, 1].map((s) => new THREE.BoxGeometry(0.09, HIGH + 0.5, 0.09).rotateZ(s * -0.05).translate(s * (LONG / 2 + 0.02), (HIGH - 0.4) / 2, 0)), ...rope]), paint({ color: '#6f5f58' }));
  cloth.castShadow = posts.castShadow = true;
  cloth.name = 'linge';
  g.add(cloth, posts);
  return g;
}

// The sock on the mast of the station hangs, fills, and points. And the line that slaps the mast.
export function windsock() {
  const [LONG, RINGS, SIDES] = [1.5, 9, 9];
  const sock = new THREE.CylinderGeometry(0.1, 0.25, LONG, SIDES, RINGS, true).translate(0, LONG / 2, 0).toNonIndexed(); // along y, until the wind has it
  hold(sock, (_, y) => y / LONG);
  const p = sock.attributes.position;
  const color = new Float32Array(p.count * 3);
  const [red, white, c] = [new THREE.Color('#c4513f'), new THREE.Color('#ece6d9'), new THREE.Color()];
  for (let i = 0; i < p.count; i += 3) {
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / LONG;
    c.copy(Math.floor(y * 4.5) % 2 ? white : red);
    for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3);
  }
  sock.setAttribute('color', new THREE.BufferAttribute(color, 3));
  sock.computeVertexNormals();
  const cloth = new THREE.Mesh(sock, blown({ vertexColors: true }, /* glsl */ `
    float fill = clamp(0.12 + uWind * 0.8 + gust * (0.3 + uWind * 0.4), 0.0, 1.0);
    float down = mix(1.42, 0.06, fill) + held * (1.0 - fill) * 0.35 + sin(uTime * 5.0 - held * 5.0) * 0.12 * held * (0.3 + uWind);
    float swing = sin(uTime * 1.3) * 0.16 + sin(uTime * 3.1 - held * 3.0) * 0.14 * held;
    vec3 way = normalize(${WAY} + vec3(-0.785, 0.0, 0.62) * swing), side = vec3(-way.z, 0.0, way.x);
    vec3 along = way * cos(down) - vec3(0.0, sin(down), 0.0), over = normalize(cross(side, along));
    float round = mix(0.55 + 0.45 * fill, 0.3 + 0.7 * fill, held); // an empty sock is flat
    p = modelMatrix[3].xyz + along * position.y + side * position.x + over * position.z * round;
    objectNormal = normalize(side * normal.x + over * normal.z);`));
  const line = hold(new THREE.PlaneGeometry(0.022, 5, 1, 16).translate(0, -2.4, 0), (_, y) => Math.sin(((y + 4.9) / 5) * Math.PI));
  const halyard = new THREE.Mesh(line, blown({ color: '#d9d2c3' }, /* glsl */ `
    vec3 eyeRight = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    p = modelMatrix[3].xyz + eyeRight * position.x + vec3(0.0, position.y, 0.0);
    p += ${WAY} * max(held, 0.0) * (0.05 + uWind * (0.18 + 0.3 * gust) + sin(uTime * 13.0 + position.y * 3.0) * 0.05 * uWind);`));
  cloth.castShadow = true;
  cloth.frustumCulled = halyard.frustumCulled = false;
  halyard.position.set(0.09, 0, 0);
  const g = new THREE.Group();
  g.add(cloth, halyard);
  return g;
}

// One gate out of the row, which somebody left on the string. In a strong wind it goes and comes back. The posts stay where they are.
export function looseGate(scene, gates, k) {
  const { width: w, height: h } = gates.geometry.parameters;
  const cut = (u0, u1, x) => { // the part of the drawing between u0 and u1, and what it turns about
    const g = new THREE.PlaneGeometry(w * (u1 - u0), h).translate(w * ((u0 + u1) / 2 - 0.5) - x, h / 2, 0);
    const { uv } = g.attributes;
    for (let i = 0; i < 4; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    return g;
  };
  const [LEFT, RIGHT] = [0.052, 0.945]; // where the posts end
  const hinge = w * (RIGHT - 0.5);
  const posts = new THREE.Mesh(mergeGeometries([cut(0, LEFT, 0), cut(RIGHT, 1, 0)]), gates.material);
  const leaf = new THREE.Mesh(cut(LEFT, RIGHT, hinge), gates.material);
  for (const m of [posts, leaf]) {
    m.castShadow = true;
    m.customDepthMaterial = gates.customDepthMaterial;
  }
  leaf.position.x = hinge;
  posts.add(leaf);
  posts.name = 'portail';
  const at = new THREE.Matrix4();
  gates.getMatrixAt(k, at);
  at.decompose(posts.position, posts.quaternion, posts.scale);
  gates.setMatrixAt(k, new THREE.Matrix4().makeScale(0, 0, 0));
  scene.add(posts);

  const { x, z } = posts.position;
  let [open, speed] = [0, 0];
  return (dt, player) => {
    if (calm || Math.hypot(player.x - x, player.z - z) > 120) return;
    const push = Math.max(0, wind.uWind.value - 0.3) * (0.3 + gustAt(x, z)) * 1.6;
    speed += (push - open * 2.4 - speed * 0.9) * dt;
    open += speed * dt;
    if (open < 0) [open, speed] = [0, -speed * 0.35]; // against its post
    leaf.rotation.y = open;
  };
}

/* ---------- Windows ---------- */
// One drawing out of a strip, hung in a window. at: the pane, which is house.w etc. of props.js, x from the middle of the front.
function pane(name, count, options) {
  const map = artTexture(name).clone();
  map.repeat.x = 1 / count;
  map.needsUpdate = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateY(Math.PI), paint({ map, alphaTest: 0.4, ...options(map) }, { brushed: false }));
  mesh.name = name;
  mesh.show = (k) => (map.offset.x = k / count);
  return mesh;
}
function hang(mesh, house, y0, x, y, w, h) {
  const [s, c, out] = [Math.sin(house.turn), Math.cos(house.turn), -(house.d / 2 - 0.225)];
  mesh.position.set(house.x + x * c + out * s, y0 - 0.2 + y + h / 2, house.z - x * s + out * c);
  mesh.rotation.y = house.turn;
  mesh.scale.set(w, h, 1);
  return mesh;
}
const lit = (map) => ({ emissive: '#ffffff', emissiveMap: map, color: '#1c1410' });

// Effie's lace. A draught comes in with every gust, and somebody lifts it when you stand in the road.
const LACE = ['0 30', '0 4, 1 3, 2 4, 1 3, 0 2, 3 3, 0 26'].map((cues) => film('', cues));
const DRAUGHT = film('', '1 2, 2 3, 3 2, 2 3, 1 2, 3 3, 0 14');
// Somebody at the back of the shop: comes, stands, pours, goes. Most of the time there is only the lamp.
const NOBODY = film('', '0 90');
const EVENING = ['1 4, 2 22, 3 4, 2 3, 3 20, 2 9, 1 4, 0 60', '1 4, 2 16, 4 26, 2 6, 1 4, 0 80', '1 5, 0 70'].map((cues) => film('', cues));
const number = (frame) => +frame.slice(1);

// home: { effie, shadow, second } the houses, height: the ground
export function createWindows(scene, home, height) {
  const lace = hang(pane('rideau', 4, (map) => ({ emissive: '#a8703a', emissiveMap: map })), home.effie, height(home.effie.x, home.effie.z), -home.effie.w * 0.29, 0.98, 1.0, 0.72);
  const blind = hang(pane('store', 5, lit), home.shadow, height(home.shadow.x, home.shadow.z), home.shadow.w * 0.34, 0.95, 1.02, 1.27);
  const late = hang(pane('store', 5, lit), home.second, height(home.second.x, home.second.z), home.second.w * 0.29, 0.95, 1.02, 1.27);
  late.visible = false;
  scene.add(lace, blind, late);
  const [a, b] = [actor(), actor()];
  let on = 0; // seconds since somebody found the switch

  return (dt, darkness, player) => {
    const { x, z } = lace.position;
    const near = Math.hypot(player.x - x, player.z - z);
    if (near < 160 && !calm) {
      if (!a.film || a.done) play(a, near < 14 && Math.random() < 0.4 ? DRAUGHT : gustAt(x, z) * wind.uWind.value > 0.18 ? DRAUGHT : oneOf(LACE));
      lace.show(number(shoot(a, dt)));
    }
    if (!calm) {
      if (!b.film || b.done) play(b, darkness > 0.15 && Math.random() < 0.5 ? oneOf(EVENING) : NOBODY);
      blind.show(number(shoot(b, dt)));
    }
    blind.material.emissiveIntensity = 0.8 + darkness * 0.3;
    // The second house: a bulb that hesitates, twice
    on = darkness > 0.7 ? on + dt : darkness < 0.4 ? 0 : on;
    late.visible = on > SHOT * 8;
    late.material.emissiveIntensity = on < SHOT * 10 || (on > SHOT * 13 && on < SHOT * 15) ? 0.35 : 1.05;
  };
}
