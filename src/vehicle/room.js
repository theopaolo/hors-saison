import * as THREE from 'three';
import { artTexture } from '../world/paint.js';
import { clamp, lerp } from '../world/noise.js';
import { ROOM } from '../story.js';

// The back of the library: a bed under the two back windows, a counter, a wall of books. What people give you finds its place here.
// Same axes as the van: +X is the driver's side, +Z the back doors, metres.
export const ROOM_ART = [
  'mur-comptoir', 'mur-livres', 'plafond', 'rideau', 'tiroirs', 'comptoir', 'drap', 'couverture', 'oreiller', 'livres-1', 'livres-2', 'livres-3', 'pile', 'bouilloire', 'caisse',
].map((n) => `chambre-${n}`).concat([
  'lampe', 'lampe-allumee', 'couverture', 'linaigrette', 'figure', 'jumelles', 'tableau', 'photo', 'echarpe', 'echarpe-pendue', 'tasse', 'tasse-ishbel',
].map((n) => `cadeau-${n}`), 'ui-rond', 'van-fiches', 'van-carnet', 'chambre-valise');

const FLOOR = 0.79;
const COUNTER = 1.53;
const BED = 1.23;
const SILL = 1.5;
const ROW = 1.67; // the shelf with gaps in it
const EYE = new THREE.Vector3(-0.1, 2.14, -0.22);
const PILLOW = new THREE.Vector3(-0.52, 1.56, 1.72);

// w: metres. fits: which places take it.
const GIFTS = {
  lampe: { w: 0.18, fits: 'top' },
  figure: { w: 0.135, fits: 'top' },
  linaigrette: { w: 0.16, fits: 'top' },
  jumelles: { w: 0.2, fits: 'top' },
  tasse: { w: 0.115, fits: 'top' },
  'tasse-ishbel': { w: 0.115, fits: 'top' },
  tableau: { w: 0.42, fits: 'wall' },
  photo: { w: 0.33, fits: 'wall' },
  echarpe: { w: 0.28, fits: 'hook', hung: 'echarpe-pendue', wide: 0.25 },
  couverture: { w: 0.36, fits: 'bed' },
};

// Where things go. win: seen from outside at night. gap: which books have to come down.
const SPOTS = {
  left: { fits: 'top', at: [0.52, SILL + 0.018, 2.16], win: true },
  right: { fits: 'top', at: [-0.32, SILL + 0.018, 2.16], win: true },
  corner: { fits: 'top', at: [-0.62, SILL + 0.018, 2.16], win: true },
  near: { fits: 'top', at: [0.74, COUNTER, 0.55] },
  mid: { fits: 'top', at: [0.76, COUNTER, 0.92] },
  far: { fits: 'top', at: [0.76, COUNTER, 1.28] },
  gap1: { fits: 'top', at: [-0.86, ROW, 0.72], gap: 0 },
  gap2: { fits: 'top', at: [-0.86, ROW, 1.0], gap: 1 },
  gap3: { fits: 'top', at: [-0.86, ROW, 1.28], gap: 2 },
  wall1: { fits: 'wall', at: [0.94, 2.06, 0.62] },
  wall2: { fits: 'wall', at: [0.94, 2.06, 1.14] },
  hook: { fits: 'hook', at: [-0.925, 2.27, 1.72] },
  bed: { fits: 'bed', at: [0.1, BED + 0.04, 1.75] },
};

// Light of the room: the day in the windows, the bulb, and a paraffin lamp. Its edge is laid with the same crayon as everywhere.
const light = {
  uIn: { value: new THREE.Matrix4() }, uEven: { value: new THREE.Color() }, uDay: { value: new THREE.Color() },
  uBulb: { value: new THREE.Color() }, uFlame: { value: new THREE.Color() }, uFlameAt: { value: new THREE.Vector3(0, -9, 0) },
};
const BULB = new THREE.Vector3(0, 2.24, 1.2);
function lit(options, flat = false) {
  const mat = new THREE.MeshBasicMaterial(options);
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light, { uGrain: THREE.ShaderLib.toon.uniforms.uGrain });
    shader.vertexShader = `uniform mat4 uIn; varying vec3 vAt, vFace;\n${shader.vertexShader}`.replace('#include <project_vertex>', `#include <project_vertex>
      vAt = (uIn * modelMatrix * vec4(transformed, 1.0)).xyz;
      vFace = mat3(uIn) * mat3(modelMatrix) * normal;`);
    shader.fragmentShader = /* glsl */ `uniform vec3 uEven, uDay, uBulb, uFlame, uFlameAt; uniform sampler2D uGrain; varying vec3 vAt, vFace;
      float pool(vec3 from, float reach, float grain) {
        vec3 to = from - vAt;
        float d = length(to);
        float k = 1.0 / (1.0 + d * d / (reach * reach)) * ${flat ? '0.92' : 'mix(0.3, 1.0, smoothstep(-0.25, 0.9, dot(normalize(vFace) * (gl_FrontFacing ? 1.0 : -1.0), to / d)))'};
        float s = k + (grain - 0.5) * 0.16;
        return mix(k, 0.2 * smoothstep(0.07, 0.13, s) + 0.25 * smoothstep(0.22, 0.3, s) + 0.25 * smoothstep(0.42, 0.52, s) + 0.3 * smoothstep(0.66, 0.78, s), 0.55);
      }
      ${shader.fragmentShader}`.replace('#include <opaque_fragment>', /* glsl */ `
      vec3 side = abs(vFace);
      float grain = texture2D(uGrain, (side.y > max(side.x, side.z) ? vAt.xz : side.x > side.z ? vAt.zy : vAt.xy) * 2.6).r;
      vec3 shine = uEven + uDay * pool(vec3(0.0, 1.95, 2.3), 1.5, grain) + uBulb * pool(vec3(${BULB.toArray().map((v) => v.toFixed(2))}), 1.25, grain) + uFlame * pool(uFlameAt, 0.95, grain);
      float most = max(shine.r, max(shine.g, shine.b));
      outgoingLight *= shine * (most > 0.8 ? (0.8 + 0.26 * (1.0 - exp((0.8 - most) * 2.4))) / most : 1.0); // paper never burns out
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `room${flat}${!!options.map}`;
  return mat;
}

export function createRoom(body, camera) {
  const root = new THREE.Group();
  root.visible = false;
  body.add(root);

  /* ---------- The walls of the set ---------- */
  const add = (mesh, [x, y, z], [rx, ry, rz] = [0, 0, 0], parent = root) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };
  const sheet = (name, w, h) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), lit({ map: artTexture(name), alphaTest: 0.5, alphaToCoverage: true }));
  const H = Math.PI / 2;
  add(sheet('chambre-mur-comptoir', 2.5, 1.85), [0.955, 1.715, 1.03], [0, -H, 0]);
  add(sheet('chambre-mur-livres', 2.5, 1.85), [-0.955, 1.715, 1.03], [0, H, 0]);
  add(sheet('van-fond', 2.1, 1.85), [0, 1.675, 2.262], [0, Math.PI, 0]);
  add(sheet('van-plancher', 2.0, 2.9), [0, FLOOR, 0.9], [-H, 0, 0]);
  // The roof comes round at the sides, like the van
  const roof = new THREE.PlaneGeometry(1.94, 2.5, 24, 1);
  for (let i = 0; i < roof.attributes.position.count; i++) {
    const over = Math.max(0, Math.abs(roof.attributes.position.getX(i)) - 0.67) / 0.3;
    roof.attributes.position.setZ(i, 0.3 * (1 - Math.sqrt(Math.max(0, 1 - over * over))));
  }
  roof.computeVertexNormals();
  add(new THREE.Mesh(roof, lit({ map: artTexture('chambre-plafond') })), [0, 2.6, 1.03], [H, 0, 0]);
  // Drawn behind the seats while you are in the back: the cab is a set for the driver's eye only
  const curtain = add(sheet('chambre-rideau', 1.92, 1.85), [0, 1.715, -0.21]);

  const box = (color, [x0, y0, z0], [x1, y1, z1]) => add(new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), lit({ color })), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  box('#4b5b53', [0.585, FLOOR, 0.06], [0.95, COUNTER - 0.03, 1.45]);
  box('#7d5a3a', [0.55, COUNTER - 0.03, 0.03], [0.95, COUNTER - 0.001, 1.48]);
  add(sheet('chambre-tiroirs', 1.38, 0.7), [0.582, 1.145, 0.755], [0, -H, 0]);
  const top = add(sheet('chambre-comptoir', 1.45, 0.4), [0.75, COUNTER, 0.755], [-H, 0, -H]);
  top.material.alphaTest = 0;
  box('#4b5b53', [-0.95, FLOOR, 0.82], [-0.56, 0.985, 1.53]); // over the wheel
  box('#7d5a3a', [-0.95, 0.985, 0.8], [-0.545, 1.0, 1.53]);
  box('#8a6540', [-0.93, SILL - 0.02, 2.08], [0.93, SILL + 0.015, 2.27]);
  box('#5d4530', [-0.95, FLOOR, 1.53], [0.95, 1.08, 2.26]);

  // The cloth goes over the mattress and hangs in front
  const cloth = new THREE.PlaneGeometry(1.92, 1.25, 40, 34);
  {
    const p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, down] = [p.getX(i), 0.625 - p.getY(i)];
      const fold = 0.012 * Math.sin(x * 9 + down * 5) * Math.sin(down * 7 + x * 3) + 0.008 * Math.sin(x * 21 + 2);
      const turn = clamp((down - 0.7) / 0.1, 0, 1) * H; // the edge of the mattress is round
      const hang = Math.max(0, down - 0.8);
      p.setXYZ(i, x, down < 0.7 ? 0.02 * Math.sin(down * 4.4) + fold : -0.064 * (1 - Math.cos(turn)) - hang + 0.004, down < 0.7 ? 0.7 - down : -0.064 * Math.sin(turn) - fold * 1.6 * Math.min(1, hang * 5));
    }
    cloth.computeVertexNormals();
  }
  const bed = add(new THREE.Mesh(cloth, lit({ map: artTexture('chambre-drap'), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide })), [0, BED, 1.55]);
  bed.scale.x = -1; // its picture is seen from the front

  // Flat drawings that turn towards whoever looks
  const stand = (name, w, [x, y, z], turned = true) => {
    const map = artTexture(name);
    const h = w / map.userData.aspect;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), lit({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }, true));
    mesh.scale.set(w, h, 1);
    mesh.userData = { w, h, turned };
    return add(mesh, [x, y, z]);
  };
  const pillow = stand('chambre-oreiller', 0.62, [-0.6, BED - 0.01, 1.98], false);
  pillow.rotation.set(-0.35, Math.PI, 0);
  const kettle = stand('chambre-bouilloire', 0.24, [0.8, COUNTER, 0.24]);
  const cards = stand('van-fiches', 0.27, [0.79, COUNTER, 1.36]);
  const book = stand('van-carnet', 0.19, [-0.28, BED + 0.01, 1.66]);
  const crate = stand('chambre-caisse', 0.56, [0.24, BED - 0.01, 1.66], false);
  crate.rotation.y = Math.PI;
  const rows = [0, 1, 2].map((i) => {
    const mesh = stand(`chambre-livres-${i + 1}`, 0.22, [-0.935, ROW, [0.72, 1.0, 1.28][i]], false);
    mesh.rotation.y = H;
    return mesh;
  });
  const pile = stand('chambre-pile', 0.32, [-0.72, 1.0, 1.12]);
  // Your suitcase, against the foot of the bed. It never quite gets unpacked.
  const luggage = stand('chambre-valise', 0.5, [0.16, FLOOR + 0.005, 1.34], false);
  luggage.rotation.set(-0.1, Math.PI, 0);
  luggage.visible = false;
  const bulb = stand('van-lampe', 0.2, [BULB.x, BULB.y - 0.13, BULB.z]);
  bulb.material = new THREE.MeshBasicMaterial({ map: artTexture('van-lampe'), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });

  // Dark under what stands, or it floats
  const dab = new THREE.MeshBasicMaterial({ map: artTexture('van-lueur'), color: '#120c14', transparent: true, depthWrite: false });
  const under = new THREE.PlaneGeometry(1, 1).rotateX(-H);
  const shade = (mesh) => {
    const spot = new THREE.Mesh(under, dab);
    spot.scale.set(mesh.userData.w * 1.6, 1, 0.13);
    mesh.userData.shade = spot;
    root.add(spot);
  };
  for (const mesh of [kettle, cards, pile]) shade(mesh);

  /* ---------- What you were given ---------- */
  const things = [];
  function give(id) {
    if (things.some((t) => t.id === id)) return;
    const { w, fits, hung, wide } = GIFTS[id];
    const mesh = stand(`cadeau-${id}`, w, [0, 0, 0]);
    shade(mesh);
    const own = new THREE.MeshBasicMaterial({ alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }); // lit from within
    things.push({ id, name: ROOM[id], mesh, inks: [mesh.material, own], fits, hung, wide, spot: null, lit: false, from: new THREE.Vector3(), left: 0 });
    settle();
  }

  const isFree = (key) => !things.some((t) => t.spot === key);
  let held = null;

  // Everything where it belongs, books included
  function settle() {
    const waiting = things.filter((t) => !t.spot && t !== held);
    crate.visible = waiting.length > 0;
    for (const t of things) {
      const { mesh } = t;
      const spot = SPOTS[t.spot];
      const hangs = !!(spot && t.hung);
      const map = artTexture(`cadeau-${hangs ? t.hung : t.id}${t.lit ? '-allumee' : ''}`);
      mesh.material = t.inks[+t.lit];
      mesh.material.map = map;
      const w = hangs ? t.wide : GIFTS[t.id].w;
      Object.assign(mesh.userData, { w, h: w / map.userData.aspect, turned: !spot || spot.fits === 'top' });
      mesh.visible = !(spot?.fits === 'bed');
      if (spot) {
        t.home = new THREE.Vector3(...spot.at);
        if (spot.fits === 'wall') t.home.y -= mesh.userData.h / 2;
        if (spot.fits === 'hook') t.home.y -= mesh.userData.h - 0.02;
        if (!mesh.userData.turned) mesh.rotation.set(0, spot.at[0] > 0 ? -H : H, 0);
      } else if (t !== held) {
        const i = waiting.indexOf(t);
        t.home = new THREE.Vector3(0.24 + (waiting.length < 2 ? 0 : ((i % 3) - 1) * 0.15), BED + 0.08 + Math.floor(i / 3) * 0.05, 1.7 + Math.floor(i / 3) * 0.08);
      }
      mesh.userData.shade.visible = !!spot && spot.fits === 'top';
    }
    const out = Object.values(SPOTS).filter((s) => s.gap !== undefined && !isFree(Object.keys(SPOTS).find((k) => SPOTS[k] === s))).map((s) => s.gap);
    rows.forEach((mesh, i) => (mesh.visible = !out.includes(i)));
    pile.visible = pile.userData.shade.visible = out.length > 0;
    pile.userData.h = (0.34 / artTexture('chambre-pile').userData.aspect) * [1, 0.55, 0.8, 1][out.length];
    bed.material.map = artTexture(isFree('bed') ? 'chambre-drap' : 'chambre-couverture');
  }

  /* ---------- Where you are, where you look ---------- */
  const state = { active: false, lying: false };
  const eye = EYE.clone();
  const gaze = { yaw: 0, pitch: -0.24 }; // from the back windows, + towards the counter
  const want = { yaw: 0, pitch: -0.24 };
  function enter(lying = false) {
    Object.assign(state, { active: true, lying });
    Object.assign(want, lying ? { yaw: 0.62, pitch: 0.02 } : { yaw: 0.04, pitch: -0.24 });
    if (lying && things.some(t => t.id === 'tasse-ishbel')) {
      const cups = things.filter(t => t.id.startsWith('tasse') && t.spot);
      if (cups.length === 2) {
        const [first, second] = cups.map(t => t.home);
        const mid = first.clone().lerp(second, 0.5).sub(PILLOW);
        want.yaw = Math.atan2(mid.x, mid.z);
        want.pitch = Math.atan2(mid.y + 0.06, Math.hypot(mid.x, mid.z));
      }
    }
    Object.assign(gaze, want);
    eye.copy(lying ? PILLOW : EYE);
    touched = null;
    settle();
  }
  function lie(on) {
    state.lying = on;
    Object.assign(want, on ? { yaw: 0.62, pitch: 0.02 } : { yaw: 0.04, pitch: -0.24 });
  }
  function leave() {
    if (held) drop(null);
    state.active = state.lying = false;
  }
  function turn(dx, dy) {
    want.yaw = clamp(want.yaw - dx * 0.0032, state.lying ? -0.5 : -1.75, state.lying ? 1.5 : 1.75);
    want.pitch = clamp(want.pitch - dy * 0.0026, -0.95, 0.6);
  }

  /* ---------- Touching ---------- */
  const ring = (key) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: artTexture('ui-rond'), color: '#fff3dc', transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    mesh.renderOrder = 9;
    root.add(mesh);
    return { key, mesh, at: new THREE.Vector3(...SPOTS[key].at).add(new THREE.Vector3(0, { top: 0.11, wall: 0, hook: -0.12, bed: 0 }[SPOTS[key].fits], 0)) };
  };
  const rings = Object.keys(SPOTS).map(ring);
  const FIXED = [
    { id: 'bed', name: ROOM.bed, at: new THREE.Vector3(-0.1, BED - 0.02, 1.64), size: [0.84, 0.22] },
    { id: 'front', name: ROOM.front, at: new THREE.Vector3(0.2, 1.55, -0.2), size: [0.7, 0.6] },
    { id: 'bulb', name: ROOM.bulb, at: BULB, size: [0.1, 0.1] },
    { id: 'kettle', name: ROOM.kettle, mesh: kettle },
    { id: 'cards', name: ROOM.cards, mesh: cards },
    { id: 'book', name: ROOM.book, mesh: book },
    { id: 'pile', name: ROOM.pile, mesh: pile },
    { id: 'shelf', name: ROOM.shelf, at: new THREE.Vector3(-0.9, 2.02, 1.0), size: [0.42, 0.24] },
    { id: 'case', name: ROOM.case, mesh: luggage },
  ];
  let bulbOn = true;
  let touched = null; // its id

  // Everything in reach, in the space of the room: middle, half width, half height
  function targets() {
    if (held) return rings.filter((r) => SPOTS[r.key].fits === held.fits && isFree(r.key)).map((r) => ({ id: `spot:${r.key}`, name: '', at: r.at, size: [0.11, 0.11], ring: r }));
    const of = ({ mesh }) => ({ at: mesh.position.clone().add({ x: 0, y: mesh.userData.h / 2, z: 0 }), size: [mesh.userData.w / 2, mesh.userData.h / 2] });
    return [
      ...things.map((t) => (t.spot === 'bed' ? { id: t.id, name: t.name, thing: t, at: new THREE.Vector3(0.62, 1.05, 1.47), size: [0.3, 0.14] } : { id: t.id, name: t.name, thing: t, ...of(t) })),
      ...FIXED.filter((f) => !f.mesh || f.mesh.visible).map((f) => ({ ...f, ...(f.mesh ? of(f) : {}) })),
    ];
  }

  const v = new THREE.Vector3();
  const edge = new THREE.Vector3();
  // Where a target is on screen: middle, half width and height, all from -1 to 1
  function seen({ at, size }) {
    v.copy(at).applyMatrix4(body.matrixWorld);
    const far = v.distanceTo(camera.position);
    v.project(camera);
    if (v.z > 1) return null;
    const tall = camera.zoom / (far * Math.tan((camera.fov * Math.PI) / 360));
    return { x: v.x, y: v.y, w: (size[0] * tall) / camera.aspect, h: size[1] * tall, far };
  }
  // The smallest thing under the pointer wins, or the bed would take everything that lies on it
  function under_(px, py, finger) {
    const pad = finger ? 0.05 : 0.015;
    let best = null;
    for (const t of targets()) {
      const s = seen(t);
      if (!s) continue;
      const [ox, oy] = [Math.abs(px - s.x) - s.w - pad / camera.aspect, Math.abs(py - s.y) - s.h - pad];
      if (ox > 0 || oy > 0) continue;
      if (!best || s.w * s.h < best.area) best = { t, area: s.w * s.h };
    }
    return best?.t || null;
  }
  const point = (px, py, finger) => {
    const t = under_(px, py, finger);
    touched = t?.id;
    return t;
  };
  const current = () => (touched && targets().find((t) => t.id === touched)) || null; // it may have moved, or changed its name

  // With keys or a stick: from one thing to the next, and the head follows
  function step(dir) {
    const all = targets().map((t) => [Math.atan2(t.at.x - EYE.x, t.at.z - EYE.z) + (t.at.y - 1.6) * 0.02, t]).sort((a, b) => b[0] - a[0]).map(([, t]) => t);
    const at = all.findIndex((t) => t.id === touched);
    return face(all[at < 0 ? (dir > 0 ? 0 : all.length - 1) : (at + dir + all.length) % all.length]);
  }
  function face(target) {
    touched = target.id;
    edge.copy(target.at).sub(eye);
    want.yaw = Math.atan2(edge.x, edge.z) * 0.8;
    want.pitch = clamp(Math.atan2(edge.y, Math.hypot(edge.x, edge.z)) * 0.8, -0.9, 0.5);
    return target;
  }

  function lift(thing) {
    held = thing;
    thing.wasAt = thing.spot;
    thing.spot = null;
    touched = null;
    settle();
  }
  function drop(key) {
    const thing = held;
    if (!thing) return;
    thing.spot = key;
    thing.from.copy(thing.mesh.position);
    thing.left = 1;
    held = null;
    touched = null;
    settle();
  }

  /* ---------- Every frame ---------- */
  const place = new THREE.Vector3();
  const q = new THREE.Quaternion();
  let bright = 1; // the bulb takes a moment
  let flame = 0;
  let steam = 0;
  const wisps = Array.from({length: 5}, () => {
    const wisp = new THREE.Sprite(new THREE.SpriteMaterial({color:0xfff3d9, transparent:true, depthWrite:false}));
    wisp.visible = false;
    root.add(wisp);
    return wisp;
  });
  const print = add(new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.21), lit({color:'#fff2d6'})), [0.94, 1.97, 0.21], [0, -H, 0.07]);
  const image = add(new THREE.Mesh(new THREE.PlaneGeometry(0.252,0.168), new THREE.MeshBasicMaterial()), [0,0.007,0.003], [0,0,0], print);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.024,0.058,0.015),lit({color:'#a27940'})), [0.052,0.105,0.008], [0,0,-0.1], print);
  print.visible = false;
  function pin(url) {
    image.material.map?.dispose();
    image.material.map = new THREE.TextureLoader().load(url);
    image.material.map.colorSpace = THREE.SRGBColorSpace;
    image.material.needsUpdate = true;
    print.visible = true;
  }

  // The body is parked, so its matrix is the one of this frame
  function lookOut(dt) {
    const k = 1 - Math.exp(-dt * 9);
    gaze.yaw = lerp(gaze.yaw, want.yaw, k);
    gaze.pitch = lerp(gaze.pitch, want.pitch, k);
    // You lean over what you look at, and step back from the wall you turn to
    const to = state.lying ? PILLOW : place.set(EYE.x - Math.sin(gaze.yaw) * 0.3, EYE.y + Math.min(0, gaze.pitch) * 0.12, EYE.z + Math.max(0, Math.cos(gaze.yaw)) * 0.12 + 0.3 * (1 - Math.cos(gaze.yaw)));
    eye.lerp(to, 1 - Math.exp(-dt * 3));
    camera.position.copy(eye).applyMatrix4(body.matrixWorld);
    v.set(Math.sin(gaze.yaw) * Math.cos(gaze.pitch), Math.sin(gaze.pitch), Math.cos(gaze.yaw) * Math.cos(gaze.pitch)).multiplyScalar(5).add(eye).applyMatrix4(body.matrixWorld);
    camera.lookAt(v);
    if (camera.fov !== 56) {
      camera.fov = 56;
      camera.updateProjectionMatrix();
    }
  }

  // now: weather.current. watched: somebody in the van can see all this
  function update(dt, clock, now, watched) {
    root.visible = watched;
    curtain.visible = state.active;
    steam = Math.max(0, steam - dt);
    if (!watched) return;
    const lamp = things.find((t) => t.id === 'lampe');
    const at = current();
    const dark = now.darkness;
    light.uIn.value.copy(root.matrixWorld).invert();
    if (!state.active) eye.copy(camera.position).applyMatrix4(light.uIn.value); // you look round from the wheel
    light.uDay.value.copy(now.horizon).multiplyScalar(0.95 * (1 - dark * 0.72));
    light.uEven.value.copy(now.hemiSky).multiplyScalar(0.5 * (1 - dark * 0.62)).add({ r: 0.05, g: 0.045, b: 0.05 });
    bright += ((bulbOn ? 1 : 0) - bright) * (1 - Math.exp(-dt * 14));
    light.uBulb.value.set('#ffc98a').multiplyScalar(bright * (0.3 + dark * 0.55));
    flame += ((lamp?.lit ? 1 : 0) - flame) * (1 - Math.exp(-dt * 6));
    light.uFlame.value.set('#ff9d45').multiplyScalar(flame * (0.45 + dark * 0.95) * (1 + 0.05 * Math.sin(clock * 9) * Math.sin(clock * 3.1)));

    for (const mesh of [kettle, cards, book, pile, bulb]) if (mesh.userData.turned) mesh.rotation.y = Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z);
    book.rotation.x = -0.62;
    bulb.material.color.setScalar(0.42 + 0.58 * bright);
    for (const t of things) {
      const { mesh } = t;
      if (t === held) {
        // In your hand, low on the right
        q.copy(camera.quaternion).premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert());
        place.set(0.2, -0.3 - mesh.userData.h * 0.25, -0.72).applyQuaternion(q).add(eye);
        mesh.position.lerp(place, 1 - Math.exp(-dt * 12));
        mesh.rotation.set(0, Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z), -0.06);
      } else {
        t.left = Math.max(0, t.left - dt / 0.38);
        const k = t.left * t.left * (3 - 2 * t.left);
        mesh.position.lerpVectors(t.home, t.from, k);
        mesh.position.y += Math.sin(k * Math.PI) * 0.06;
        if (mesh.userData.turned) mesh.rotation.set(0, Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z), t.spot ? 0 : 0.08);
      }
      if (t.id === 'lampe') light.uFlameAt.value.copy(mesh.position).add({ x: 0, y: mesh.userData.h * 0.45, z: -0.06 });
    }
    if (luggage.userData.fall) { // put down, not switched on
      luggage.userData.fall = Math.max(0, luggage.userData.fall - dt / 0.3);
      luggage.position.y = FLOOR + 0.005 + luggage.userData.fall ** 2 * 0.3;
    }
    for (const mesh of [kettle, cards, pile, luggage, ...things.map((t) => t.mesh)]) {
      const on = at && (at.mesh === mesh || at.thing?.mesh === mesh);
      const lift = (mesh.userData.lift = lerp(mesh.userData.lift || 0, on ? 1 : 0, 1 - Math.exp(-dt * 14)));
      mesh.scale.set(mesh.userData.w * (1 + lift * 0.045), mesh.userData.h * (1 + lift * 0.045), 1);
      mesh.material.color.setScalar(1 + lift * 0.16);
      if (mesh.userData.shade) {
        mesh.userData.shade.position.set(mesh.position.x, mesh.position.y + 0.003, mesh.position.z);
        mesh.userData.shade.rotation.y = mesh.rotation.y;
      }
    }
    pillow.material.color.setScalar(at?.id === 'bed' ? 1.12 : 1);
    for (const r of rings) {
      const open = held && SPOTS[r.key].fits === held.fits && isFree(r.key);
      const on = at?.ring === r;
      r.mesh.material.opacity = lerp(r.mesh.material.opacity, open ? (on ? 1 : 0.7 + 0.2 * Math.sin(clock * 2.6)) : 0, 1 - Math.exp(-dt * 10));
      r.mesh.visible = r.mesh.material.opacity > 0.01;
      r.mesh.position.copy(r.at);
      r.mesh.quaternion.copy(camera.quaternion).premultiply(root.getWorldQuaternion(new THREE.Quaternion()).invert());
      r.mesh.scale.setScalar((SPOTS[r.key].fits === 'bed' ? 0.34 : 0.19) * (on ? 1.12 : 1));
    }
    wisps.forEach((w,i) => {
      w.visible = steam > 0;
      if (!w.visible) return;
      const age = (clock * 0.55 + i / wisps.length) % 1;
      w.position.copy(kettle.position);
      w.position.x += Math.sin(clock * 2 + age * 5) * 0.024;
      w.position.y += 0.19 + age * 0.36;
      w.scale.set(0.012 + age * 0.03,0.07,1);
      w.material.opacity = 0.21 * Math.sin(age * Math.PI) * Math.min(1,steam);
    });
  }

  // The free place closest to something, for what belongs next to it
  function beside(id) {
    const spot = SPOTS[things.find((t) => t.id === id)?.spot];
    if (!spot) return null;
    const far = (key) => Math.hypot(...SPOTS[key].at.map((v, i) => v - spot.at[i]));
    return Object.keys(SPOTS).filter((key) => SPOTS[key].fits === spot.fits && isFree(key)).sort((a, b) => far(a) - far(b))[0];
  }

  // Seen from outside at night: is somebody home?
  const home = () => things.some((t) => t.id === 'lampe' && t.lit && SPOTS[t.spot]?.win);

  settle(); // you may look round from the wheel before you ever come here
  return {
    state, things, give, pin, enter, leave, lie, turn, point, step, reach: (id) => face(targets().find((t) => t.id === id)), seen, update, lookOut, lift, drop, settle,
    get touched() { return current(); },
    get held() { return held; },
    get home() { return home(); },
    get bulb() { return bulbOn; },
    targets,
    // The lamp in the lid of the van, or nothing at all
    switchBulb: (on = !bulbOn) => (bulbOn = on),
    light: (on) => {
      const lamp = things.find((t) => t.id === 'lampe');
      if (!lamp) return;
      lamp.lit = on;
      settle();
    },
    beside,
    inWindow: (key) => !!SPOTS[key]?.win,
    rename: (id, name) => (FIXED.find((f) => f.id === id).name = name ?? ROOM[id]), // nothing: its own name again
    setCase(on) {
      if (on && !luggage.visible && state.active) luggage.userData.fall = 1;
      luggage.visible = on;
    },
    boil: () => (steam = 20),
    get steam() { return steam; },
    // Straight to a place, for what others have put there while you were out on the road
    put(id, key) {
      give(id);
      const thing = things.find((t) => t.id === id);
      if (thing.spot || !key || !isFree(key)) return;
      thing.spot = key;
      thing.left = 0;
      settle();
    },
    remove(id) {
      const i = things.findIndex((t) => t.id === id);
      if (i < 0) return;
      const [{ mesh }] = things.splice(i, 1);
      root.remove(mesh, mesh.userData.shade);
      settle();
    },
  };
}
