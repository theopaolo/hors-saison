// The rooms of the game in the atelier, built by the game itself (src/world/rooms.js), with everything in them to pick up and move.
// It knows nothing of the server: interieurs.js gives it the rooms, and hears what was moved.
import * as THREE from 'three';
import { air } from '../../src/render/air.js';
import { createView } from '../../src/render/view.js';
import { days, season } from '../../src/systems/journey.js';
import { createWeatherSystem } from '../../src/systems/weather.js';
import { artNames, loadArt, loadBrush } from '../../src/world/paint.js';
import { createRooms, ROOMS_ART } from '../../src/world/rooms.js';
import { artOf, KINDS, shape, stand } from '../../src/world/things.js';
import { wornMesh } from '../../src/world/worn.js';

export const kinds = Object.fromEntries(Object.entries(KINDS).map(([what, { name, as, art, ground }]) => [what, { name, as, art, ground: !!ground }]));
// People, animals and plants are drawn for another material, and the rest of the interface is paper and strokes
export const drawings = artNames(/^(cadeau|chambre|livre|objet|van|portrait)-|^ui-(bottes|carnet|carte|croquis|feuillet|fiches|ile|photo|sacoche|thermos)$|^signe-/);

export async function createStage({ onpick, onhover, ondrop, onframe, reading }) {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#17303a');
  const camera = new THREE.PerspectiveCamera(27, 1, 0.12, 400);
  const view = createView(renderer, scene, camera);

  // The same lights as in main.js
  const [hemi, sun, lamp] = [new THREE.HemisphereLight(), new THREE.DirectionalLight(), new THREE.PointLight()];
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  Object.assign(sun.shadow.camera, { near: 20, far: 420 });
  Object.assign(sun.shadow, { bias: -0.0002, normalBias: 0.06, radius: 2.5, intensity: 0.68 });
  const frame = new THREE.Box3Helper(new THREE.Box3(), '#ff7a4d');
  Object.assign(frame.material, { fog: false, depthTest: false });
  frame.renderOrder = 9;
  scene.add(hemi, sun, sun.target, lamp, frame);

  await Promise.all([loadBrush(), loadArt([...artNames(/^(iain|calum|chien|una|catriona|effie-fauteuil|hector|agnes|murdo|rhona|donnie|poule|goeland-(pose|frite|crie)|chat)/), ...ROOMS_ART])]);

  // What the windows and the weather ask of the sky, without the sky
  const sky = { uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } };
  const weather = createWeatherSystem(scene, sun, hemi, { dress(now) {
    sky.uZenith.value.copy(now.zenith);
    sky.uHorizon.value.copy(now.horizon);
    const a = air.uAir.value;
    [now.horizon, now.haze, now.sunDir, now.sunColor, now.mist].forEach((v, i) => v.toArray(a, i * 4));
    [now.waterShallow, now.waterDeep].forEach((v, i) => v.toArray(a, 24 + i * 4));
    [a[11], a[19]] = [now.sunStrength, now.mistHeight];
  } });

  weather.update(0, new THREE.Vector3(), 'exterior');

  const data = {};
  let rooms = null;
  let room = null; // the one on stage
  let now = {}; // what was asked for last
  const nobody = { step() {}, walker: null };
  const eye = { position: new THREE.Vector3(), look: 0, nod: 0 };
  let spoilt = false; // something was tried on, and may not have been kept
  let picked = null; // { list, id }

  /* ---------- The room ---------- */
  async function show({ all, id, day, light, above }) {
    await loadArt(Object.values(all).flatMap((r) => r.things.map(artOf)).filter(Boolean));
    if (!rooms) {
      Object.assign(data, structuredClone(all));
      rooms = createRooms(scene, { land: {} }, sky, { data, apart: true });
      rooms.keep(hemi, sun, sun.target, lamp, frame);
    }
    const changed = spoilt || JSON.stringify(data[id]) !== JSON.stringify(all[id]);
    rooms.leave(nobody);
    if (changed) {
      data[id] = structuredClone(all[id]);
      rooms.build(id);
      spoilt = false;
    }
    rooms.stage = day;
    rooms.round = season[day];
    rooms.enter(id, nobody);
    room = rooms.active;
    if (now.id !== id || now.above !== above) fit();
    now = { all, id, day, light, above };
    for (const o of [...room.roof, ...room.paper]) o.visible = !above;
    weather.show(light || days[day].weather);
    weather.update(0, eye.position, 'exterior');
    select(picked);
    if (!running) tick();
  }

  // Where a thing, somebody or a text stands, in metres from the middle of the room
  const objectOf = ({ list, id }) => (list === 'things' ? room.own[id] : list === 'people' ? (rooms.pets[data[room.id].people[id]?.who] ? rooms.pets[data[room.id].people[id].who].mesh : room.folk.find((w) => w.spots.includes(data[room.id].people[id]))?.mesh) : null);
  const spotOf = ({ list, id }) => (list === 'looks' ? data[room.id].looks[id] : data[room.id][list][list === 'things' ? data[room.id].things.findIndex((t) => t.id === id) : id]?.at);

  // Something as it would be with other measures, before it is kept
  async function tryOn(it) {
    spoilt = true;
    if (artOf(it)) await loadArt([artOf(it)]);
    const old = room.own[it.id];
    const { drawn, pieces } = shape(it);
    old.children[0].removeFromParent();
    old.add(drawn || wornMesh(pieces, {}));
    old.children.unshift(old.children.pop()); // the bulb comes after
    stand(old, it);
    select(picked);
  }
  function tryInks(inks) {
    spoilt = true;
    rooms.leave(nobody);
    data[room.id].inks = inks;
    rooms.build(room.id);
    rooms.enter(room.id, nobody);
    room = rooms.active;
    for (const o of [...room.roof, ...room.paper]) o.visible = !now.above;
  }

  function select(target) {
    picked = target;
    const object = target && room && objectOf(target);
    frame.visible = !!object?.visible;
    if (!frame.visible) return;
    object.updateMatrixWorld(true);
    frame.box.setFromObject(object);
  }

  /* ---------- The camera, and the part of its picture you look at ---------- */
  const size = { w: 1, h: 1 };
  let part = { x: 0, y: 0, k: 1 }; // k: how many times larger, x and y: the corner, in pixels of the large picture
  const fit = () => (part = { x: 0, y: 0, k: 1 });
  function zoom(f, x = size.w / 2, y = size.h / 2) {
    const k = Math.min(12, Math.max(1, part.k * f));
    const r = k / part.k;
    part = { k, x: (part.x + x) * r - x, y: (part.y + y) * r - y };
    hold();
  }
  function hold() { // never past the edge
    part.x = Math.min(Math.max(part.x, 0), size.w * (part.k - 1));
    part.y = Math.min(Math.max(part.y, 0), size.h * (part.k - 1));
  }
  function aim() {
    camera.clearViewOffset();
    eye.position.copy(room.centre);
    if (now.above) {
      const steep = 1.02; // radians
      const tall = Math.tan((27 * Math.PI) / 360);
      const far = Math.max((room.w / 2 + 0.4) / (tall * camera.aspect), ((room.d * Math.sin(steep) + room.h * Math.cos(steep)) / 2 + 0.3) / tall) + room.d / 2;
      camera.position.copy(room.centre).add({ x: 0, y: room.h * 0.35 + Math.sin(steep) * far, z: Math.cos(steep) * far });
      camera.lookAt(room.centre.x, room.centre.y + room.h * 0.35, room.centre.z);
    } else rooms.frame(camera, eye, 1);
    if (part.k > 1) camera.setViewOffset(size.w * part.k, size.h * part.k, part.x, part.y, size.w, size.h);
    camera.updateMatrixWorld();
  }
  function resize() {
    const box = canvas.parentElement?.getBoundingClientRect();
    if (!box?.width || !box.height || (size.w === box.width && size.h === box.height)) return;
    Object.assign(size, { w: box.width, h: box.height });
    camera.aspect = size.w / size.h;
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    renderer.setSize(size.w, size.h, false);
    view.resize(1);
    hold();
  }

  const v = new THREE.Vector3();
  const onScreen = ([x, y, z]) => {
    v.set(x, y, z).add(room.centre).project(camera);
    return [((v.x + 1) / 2) * size.w, ((1 - v.y) / 2) * size.h];
  };

  let running = false;
  let before = 0;
  let painted = 0;
  function tick(t = performance.now()) {
    running = canvas.isConnected && !!room;
    if (!running) return;
    requestAnimationFrame(tick);
    if (t - painted < 30) return; // drawings change twelve times a second
    painted = t;
    const dt = Math.min(0.1, (t - before) / 1000);
    before = t;
    resize();
    rooms.update(dt, { x: 9999, z: 9999 }, null);
    aim();
    rooms.light(weather.current, sun, hemi, lamp, t / 1000);
    view.setMood(weather.current);
    view.focus(10, 0, 0, 0); // everything is sharp, one looks at details here
    view.render(dt);
    onframe(onScreen);
  }

  /* ---------- Picking up ---------- */
  const ray = new THREE.Raycaster();
  const at = new THREE.Vector2();
  const point = (x, y) => ray.setFromCamera(at.set((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), camera);
  const here = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const everything = () => [
    ...data[room.id].things.map((t) => ({ list: 'things', id: t.id })),
    ...data[room.id].people.map((_, id) => ({ list: 'people', id })).filter((p) => { const { when } = data[room.id].people[p.id]; return !when || when.includes(now.day); }),
  ].map((t) => ({ ...t, object: objectOf(t) })).filter((t) => t.object);
  function under(x, y) {
    point(x, y);
    let best = null;
    for (const t of everything()) {
      if (!t.object.visible) continue;
      const hit = ray.intersectObject(t.object, true)[0];
      if (hit && (!best || hit.distance < best.distance)) best = { list: t.list, id: t.id, distance: hit.distance };
    }
    return best && { list: best.list, id: best.id };
  }

  const down = new THREE.Vector3(0, -1, 0);
  // Is its foot on the other one?
  function rests(object, base) {
    const from = object.getWorldPosition(new THREE.Vector3());
    ray.set(from.add({ x: 0, y: 0.05, z: 0 }), down);
    return ray.intersectObject(base, true).some((hit) => hit.distance < 0.1);
  }
  // Whatever rests on it goes with it, even what is not there today
  function load(target) {
    const all = everything();
    const taken = [all.find((t) => t.list === target.list && t.id === target.id)];
    room.root.updateMatrixWorld(true);
    for (const base of taken) { // it grows on the way
      for (const t of all) {
        if (taken.includes(t)) continue;
        const from = t.object.getWorldPosition(new THREE.Vector3());
        const foot = base.object.getWorldPosition(new THREE.Vector3());
        if ((from.y > room.floor + 0.02 && rests(t.object, base.object)) || from.distanceTo(foot) < 0.01) taken.push(t);
      }
    }
    return taken;
  }
  // How a thing moves: along its wall, over the floor, or from one surface to the next
  function way(target, upright) {
    if (target.list === 'looks') return upright ? 'floor' : 'back';
    if (target.list === 'people') return upright ? 'back' : 'floor';
    const it = data[room.id].things.find((t) => t.id === target.id);
    const own = objectOf(target);
    const hung = !kinds[it.what].ground && (it.what === 'drawing' ? !it.stands : it.at[1] > 0.05 && !everything().some((t) => t.object !== own && rests(own, t.object)));
    if (hung && it.at[2] < -room.d / 2 + 0.25) return upright ? 'floor' : 'back';
    if (hung && Math.abs(it.at[0]) > room.w / 2 - 0.25) return upright ? 'floor' : 'side';
    if (it.what === 'lamp' || hung) return upright ? 'back' : 'floor';
    return upright ? 'back' : kinds[it.what].ground ? 'floor' : 'surface';
  }
  const plane = new THREE.Plane();
  const NORMALS = { floor: [0, 1, 0], back: [0, 0, 1], side: [1, 0, 0] };
  const spot = new THREE.Vector3();
  function onto(how, from, taken) {
    if (how === 'surface') {
      const others = everything().filter((t) => t.object.visible && t.list === 'things' && !taken.some((o) => o.object === t.object));
      const hit = others.flatMap((t) => ray.intersectObject(t.object, true)).filter((h) => h.face).sort((a, b) => a.distance - b.distance)[0];
      if (hit) {
        const top = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y > 0.7;
        return top ? spot.copy(hit.point) : null; // the side of a thing is no place to put something down
      }
    }
    const foot = how === 'surface' ? v.set(from.x, room.floor, from.z) : v.copy(from);
    return ray.ray.intersectPlane(plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(...NORMALS[how] || NORMALS.floor), foot), spot);
  }

  let drag = null;
  // Also called by the pins of the texts, which are not in the picture
  function grab(target, e) {
    const start = v.fromArray(spotOf(target)).add(room.centre).clone();
    const taken = target.list === 'looks' ? [] : load(target);
    const [x, y] = here(e);
    const [sx, sy] = onScreen(spotOf(target));
    const takes = new THREE.Box3(); // what it takes up around its foot, so that it stays inside the walls
    if (taken.length) takes.setFromObject(taken[0].object).translate(start.clone().negate());
    else takes.set(new THREE.Vector3(), new THREE.Vector3());
    drag = { target, taken, start, takes, ways: [way(target, false), way(target, true)], off: [sx - x, sy - y], from: [x, y], by: null, feet: taken.map((t) => t.object.position.clone()), look: target.list === 'looks' && [...spotOf(target)] };
  }
  function move(e) {
    let [x, y] = here(e);
    if (!drag.by && Math.hypot(x - drag.from[0], y - drag.from[1]) < 4) return;
    if (!now.above && Math.abs(y - drag.from[1]) < 8) y = drag.from[1]; // seen from the front a pixel is three centimetres deep
    drag.by ||= new THREE.Vector3();
    point(x + drag.off[0], y + drag.off[1]);
    const to = onto(drag.ways[+e.shiftKey], drag.start, drag.taken);
    if (to) {
      to.sub(room.centre);
      const { min, max } = drag.takes;
      const inside = (n, half, lo, hi) => Math.min(half - hi, Math.max(-half - lo, n));
      to.set(inside(to.x, room.w / 2 + 0.03, min.x, max.x), Math.min(3.4, Math.max(0, to.y)), inside(to.z, room.d / 2 + 0.03, min.z, max.z));
      drag.by.copy(to).add(room.centre).sub(drag.start);
    }
    shift(drag.by);
  }
  function shift(by) {
    spoilt = true;
    drag.taken.forEach((t, i) => t.object.position.copy(drag.feet[i]).add(by));
    if (drag.look) data[room.id].looks[drag.target.id] = drag.look.map((n, i) => n + by.getComponent(i));
    select(picked);
  }
  function drop() {
    const { taken, target, by } = drag;
    drag = null;
    if (by?.length()) ondrop(taken.length ? taken.map(({ list, id }) => ({ list, id })) : [target], by.toArray());
  }
  // The arrows of the keyboard do the same
  function nudge(target, by) {
    drag = { target, taken: target.list === 'looks' ? [] : load(target), look: target.list === 'looks' && [...spotOf(target)] };
    drag.feet = drag.taken.map((t) => t.object.position.clone());
    shift(new THREE.Vector3(...by));
    const moved = drag.taken.length ? drag.taken.map(({ list, id }) => ({ list, id })) : [target];
    drag = null;
    return moved;
  }

  canvas.tabIndex = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (!room || e.button) return;
    canvas.setPointerCapture(e.pointerId);
    const target = under(...here(e));
    const last = [e.clientX, e.clientY];
    let panned = false;
    if (target) {
      select(target); // the panel opens once you let go, or the picture would shrink under your hand
      if (!reading) grab(target, e);
    }
    canvas.onpointermove = (m) => {
      if (drag) return move(m);
      const [dx, dy] = [m.clientX - last[0], m.clientY - last[1]];
      if (!panned && Math.hypot(dx, dy) < 4) return;
      panned = true;
      part.x -= dx;
      part.y -= dy;
      hold();
      [last[0], last[1]] = [m.clientX, m.clientY];
    };
    canvas.onpointerup = canvas.onpointercancel = () => {
      canvas.onpointerup = canvas.onpointercancel = null;
      canvas.onpointermove = hover;
      if (target) onpick(target);
      if (drag) drop();
      else if (!target && !panned) onpick(null);
    };
  });
  function hover(e) {
    if (!room) return;
    const [x, y] = here(e);
    const target = under(x, y);
    canvas.style.cursor = target ? (reading ? 'pointer' : 'move') : part.k > 1 ? 'grab' : '';
    onhover(target, x, y);
  }
  canvas.onpointermove = hover;
  canvas.addEventListener('pointerleave', () => onhover(null));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), ...here(e));
  }, { passive: false });

  /* ---------- What nobody can walk to any more ---------- */
  function unreached(asked) { // asked: [{ list, id, x, z, reach }]
    const step = 0.1;
    const nowhere = { x: Infinity, z: Infinity }; // or a wall would let out whoever is already in it
    const key = (x, z) => `${Math.round(x / step)},${Math.round(z / step)}`;
    const first = [room.way.x - room.centre.x, room.way.z];
    const seen = new Map([[key(...first), first]]);
    for (const [x, z] of seen.values()) {
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const to = [x + dx, z + dz];
        if (!seen.has(key(...to)) && room.free(to[0] + room.centre.x, to[1], nowhere)) seen.set(key(...to), to);
      }
    }
    return asked.filter((p) => ![...seen.values()].some(([x, z]) => Math.hypot(x - p.x, z - p.z) < p.reach));
  }

  /* ---------- A small picture of each kind ---------- */
  let pictures = null;
  function portraits() {
    if (pictures) return pictures;
    const [table, lens] = [new THREE.Scene(), new THREE.PerspectiveCamera(20, 1, 0.01, 100)];
    table.background = new THREE.Color('#fffaf0');
    table.fog = scene.fog;
    const day = new THREE.DirectionalLight('#fff3dc', 2.2);
    table.add(day, day.target, new THREE.HemisphereLight('#ffe9cf', '#8a6a55', 1.7));
    const ratio = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(112, 112, false);
    pictures = {};
    for (const what of Object.keys(KINDS).filter((k) => k !== 'drawing')) {
      const { drawn, pieces } = shape({ id: what, what, at: [0, 0, 0] });
      const object = drawn || wornMesh(pieces, {});
      object.position.y += 1500; // as high as the rooms, or the sea would be over it
      table.add(object);
      object.updateMatrixWorld(true);
      const ball = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
      lens.position.copy(ball.center).add(new THREE.Vector3(0.45, 0.5, 1).setLength(ball.radius * 6));
      lens.lookAt(ball.center);
      day.position.copy(ball.center).add({ x: -3, y: 5, z: 5 });
      day.target.position.copy(ball.center);
      renderer.setRenderTarget(null);
      renderer.render(table, lens);
      pictures[what] = canvas.toDataURL('image/webp');
      table.remove(object);
      object.geometry.dispose();
    }
    renderer.setPixelRatio(ratio);
    renderer.setSize(size.w, size.h, false);
    return pictures;
  }

  return { canvas, show, select, tryOn, tryInks, grab, moveGrabbed: move, drop, nudge, zoom, unreached, portraits, onScreen, get size() { return size; }, get room() { return room; }, spotOf };
}
