import * as THREE from 'three';
import { loadIsland } from './world/island.js';
import { createHorizon, createSkyAndWater } from './world/skyAndWater.js';
import { createWorldProps } from './world/props.js';
import { createWaterline } from './world/waterline.js';
import { createLochs } from './world/lochWater.js';
import { createSheepFlocks } from './world/sheep.js';
import { createLocalTraffic } from './world/traffic.js';
import { createVan } from './vehicle/car.js';
import { createCameraRig } from './vehicle/rig.js';
import { VAN_ART } from './vehicle/van.js';
import { createRoom, ROOM_ART } from './vehicle/room.js';
import { createFootController } from './player/footController.js';
import { createHands } from './player/hands.js';
import { createWeatherSystem } from './systems/weather.js';
import { createSoundscape } from './systems/audio.js';
import { createNarrative } from './systems/narrative.js';
import { createFinds, FINDS } from './systems/finds.js';
import { createHome } from './systems/home.js';
import { createFlora } from './world/flora.js';
import { createPebbles } from './world/pebbles.js';
import { createRooms } from './world/rooms.js';
import { artNames, artTexture, artUrl, loadArt, loadBrush, wind } from './world/paint.js';
import { createNames, placeAt } from './world/places.js';
import { ASIDES, CARDS, LOST, ROUNDS } from './story.js';
import { createCards } from './ui/cards.js';
import { $, centreOf } from './ui/dom.js';
import { createMap } from './ui/map.js';
import { createNotebook } from './ui/notebook.js';
import { createPause } from './ui/pause.js';
import { createSatchel } from './ui/satchel.js';
import './ui/speech.js';
import { createCameraMode } from './ui/viewfinder.js';
import { createView } from './render/view.js';
import { createParticles } from './render/particles.js';
import { createPassage } from './render/passage.js';
import { createTracks } from './render/tracks.js';
import { createSplashes } from './render/splashes.js';

// The cover first: everything below keeps the page busy for a while
const board = new Image();
board.src = artUrl('ui-couverture');
await board.decode().catch(() => {});
await new Promise((seen) => requestAnimationFrame(() => setTimeout(seen)));

// 1. Renderer & Scene setup
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25)); // resize() has the last word
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// No tone mapping: colours reach the screen as they were picked

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.12, 14000);
const view = createView(renderer, scene, camera);

const hemiLight = new THREE.HemisphereLight();
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight();
sunLight.castShadow = true;
sunLight.shadow.mapSize.setScalar(matchMedia('(pointer: coarse)').matches ? 1024 : 2048);
const bounds = 70;
Object.assign(sunLight.shadow.camera, { near: 20, far: 420, left: -bounds, right: bounds, top: bounds, bottom: -bounds });
sunLight.shadow.bias = -0.0002; // of 400 m: more, and the light creeps in under everything that stands
sunLight.shadow.normalBias = 0.06;
sunLight.shadow.radius = 2.5;
sunLight.shadow.intensity = 0.68;
scene.add(sunLight, sunLight.target);

// 2. World
const CAST = artNames(/^(mouton|goeland|corbeau|macareux|phoque|vache|chien|marcheur|iain|calum|una|catriona|effie|becasseau|huitrier|crabe|loutre|lapin|chat|vol|linge|rideau|store|ombre)/); // every pose
const fonts = Promise.all(['46px "Reenie Beanie"', '700 20px Cabin'].map((f) => document.fonts.load(f)));
const [world] = await Promise.all([loadIsland(), fonts, loadBrush(), loadArt([
  ...CAST,
  ...VAN_ART,
  ...ROOM_ART,
  ...FINDS.map((it) => `objet-${it.id}`),
  ...LOST.map((it) => `objet-${it.id}`),
  'livre-convois', 'ui-feuillet', 'oyat', 'pre', 'mousse', 'varech', 'champignon',
])]);
scene.add(world.mesh, createHorizon());
const skyAndWater = createSkyAndWater(scene, world);
const flora = createFlora(scene, world);
createPebbles(scene, world);
const props = createWorldProps(scene, world, skyAndWater.sky);
createWaterline(scene, world, skyAndWater.sea);
createLochs(scene, world, skyAndWater.sky);
const finds = createFinds(scene, world, props.settle);
const car = createVan(scene, world, props.start);
const room = createRoom(car.bodyGroup, camera);
const particles = createParticles(scene, world, props.chimneys);
const tracks = createTracks(scene, world);
props.outside.prints(tracks);
const cameraRig = createCameraRig(camera, car, world);
const sheep = createSheepFlocks(scene, world);
const traffic = createLocalTraffic(scene, world);
const audio = createSoundscape({ world, props, sheep, camera });
const splashes = createSplashes(scene, skyAndWater.swell);
const foot = createFootController(camera, world, props.beachSeat, audio, scene, splashes);
const weather = createWeatherSystem(scene, sunLight, hemiLight, skyAndWater);
const rooms = createRooms(scene, world, skyAndWater.sky, props);
for (const [id, { x, z, turn, out }] of Object.entries(props.doors)) rooms.door(id, x, z, turn, out);
scene.traverse((o) => { // a lamp that disappears would have every shader built again
  if (!o.isLight) return;
  while (o.parent !== scene) o = o.parent;
  rooms.keep(o);
});
rooms.keep(sunLight.target, foot.scarf.mesh, splashes.mesh);
const passage = createPassage({ scene, camera, world, props, car, weather });
const notebook = createNotebook(audio);
const names = createNames();
const map = createMap(world, props.people, finds, names);
const cards = createCards(names, audio, props.people);
const pause = createPause({ audio, notebook, names, here: () => currentPlace() });

// 3. One key and a mouse
for (const img of document.querySelectorAll('img[data-art]')) img.src = artUrl(img.dataset.art);
document.body.style.cursor = `url("${artUrl('curseur')}") 8 6, auto`;

let gameStarted = false;
let parked = null; // what you get up for, once the van has stopped
const input = { forward: false, backward: false, left: false, right: false, handbrake: false, sprint: false, x: 0, y: 0 }; // hands.js works out x and y
const letter = $('letter-dialog');
const dialogs = [notebook.cardDialog, notebook.dialog, map.dialog, cards.dialog, pause.dialog, letter];
const isReading = () => dialogs.some((d) => d.open);

// In the van and out of the weather, at the wheel or in the back
const inside = () => !foot.state.active && !passage.state.shot && (room.state.active || cameraRig.getMode() === 'cockpit');
const getPlayerPosition = () => (foot.state.active ? foot.state.position : car.state.position);
const onIsland = () => foot.state.room?.door || getPlayerPosition(); // a room stands somewhere else: for the island you are at its door
const currentPlace = () => placeAt(onIsland().x, onIsland().z);

notebook.add({ type: 'note', title: ROUNDS[0].title, body: ROUNDS[0].body });

const take = {
  map(from) {
    audio.hand('map');
    map.open(from, car.state.position, foot.state.active && foot.state.position);
  },
  book(from) {
    audio.hand('page');
    notebook.open(from);
  },
  photo: () => viewfinder.raise(() => names.of(currentPlace())),
  cards(from) {
    audio.hand('box');
    cards.open(from, CARDS.find((c) => c.place && c.place === here?.id)?.id);
  },
  horn() {
    audio.playHorn();
    props.hail();
    if (sheep.nudgeWithHorn(car.state.position)) narrative.announce(ASIDES.horn);
  },
  wipers() {
    car.cycleWipers();
    audio.hand('switch');
  },
  window() {
    car.state.windowOpen = !car.state.windowOpen;
    audio.hand('window');
  },
  leave() {
    room.leave();
    parked = () => foot.enterFromCar(car.state);
  },
  back: () => (parked = () => {
    $('speech').classList.remove('shown');
    room.enter();
  }),
  seat() {
    if (!room.state.active) return cameraRig.toggleMode();
    room.leave();
    if (cameraRig.getMode() !== 'cockpit') cameraRig.toggleMode();
  },
  sit,
};

let watched = false; // you write about the beach once you have seen it
function sit() {
  const face = foot.isNearBeachSeat();
  foot.sit();
  audio.cue('sit');
  if (face) watched = true;
}

const eye = new THREE.Vector3();
const satchel = createSatchel({
  contents: () => [
    { art: 'ui-carte', name: 'la carte', run: take.map },
    { art: 'ui-fiches', name: 'les fiches d’Ishbel', run: take.cards },
    ...home.contents(),
    ...narrative.carried(),
    ...(foot.state.active ? [] : room.state.active ? [{ art: 'ui-roue', name: 'reprendre le volant', run: take.seat }] : [
      { art: 'ui-klaxon', name: 'klaxonner', run: take.horn },
      { art: 'ui-roue', name: cameraRig.getMode() === 'cockpit' ? 'voir la route de loin' : 's’asseoir au volant', run: take.seat },
      ...(narrative.complete && narrative.next ? [] : [{ art: 'chambre-oreiller', name: 'passer à l’arrière', run: take.back }]), // the letter leads there too
    ]),
    { art: 'ui-carnet', name: 'le carnet', run: take.book },
    ...(foot.state.room ? [] : foot.state.active ? [{ art: 'ui-thermos', name: 's’asseoir un moment', run: take.sit }] : [{ art: 'ui-bottes', name: 'descendre à pied', run: take.leave }]),
    { art: 'ui-photo', name: 'l’appareil photo', run: take.photo },
    ...(narrative.complete && narrative.next ? [{ art: 'signe-lettre', name: 'le mot d’Ishbel', run: readLetter }] : []),
  ],
  // Things come out around you
  centre() {
    if (inside()) return { x: innerWidth / 2, y: innerHeight / 2 };
    eye.copy(getPlayerPosition());
    eye.y += 1;
    eye.project(camera);
    return { x: ((eye.x + 1) / 2) * innerWidth, y: ((1 - eye.y) / 2) * innerHeight };
  },
  onToggle(open) {
    audio.hand(open ? 'satchel' : 'buckle');
    $('aside').classList.remove('shown');
    document.body.classList.toggle('rummaging', open);
    document.body.classList.add('learned');
  },
  onPick: () => audio.hand('touch'),
});

const narrative = createNarrative(props, finds, notebook, names, cards, satchel, audio, weather.current, rooms, foot, flora.season);
foot.state.onDeep = () => narrative.once('deep', () => narrative.aside(ASIDES.deep));
const viewfinder = createCameraMode({ renderer, view, camera, audio, notebook, narrative });

let lastLetter;
function readLetter() {
  const { day, next } = narrative;
  lastLetter = day;
  $('satchel').classList.remove('mail');
  if (!next) cards.fileMine();
  narrative.note(`letter_${day.date}`, day.letter);
  $('letter-title').textContent = day.letter.title;
  $('letter-body').textContent = day.letter.body;
  $('advance').textContent = !next ? 'Voir ma fiche' : room.state.active ? 'Dormir' : 'Passer à l’arrière';
  $('stay').textContent = next ? 'Rester encore un peu' : 'Replier le mot';
  audio.hand('page');
  letter.showModal();
}

function nextRound() {
  if (!narrative.complete || !narrative.next) return;
  letter.close();
  if (room.state.active) home.sleep();
  else take.back();
}
$('stay').addEventListener('click', () => letter.close());
$('advance').addEventListener('click', () => {
  if (narrative.next) return nextRound();
  const from = centreOf($('advance'));
  letter.close();
  audio.hand('box');
  cards.open(from, 'me');
});

const home = createHome({
  room, passage, car, foot, people: props.people, narrative, cards, satchel, audio, weather, take, closeBook,
  here: currentPlace,
  // Nothing in your hands and nobody talking
  idle: () => gameStarted && !foot.state.active && !passage.state.shot && !isReading() && !satchel.isOpen && !viewfinder.isRaised && lastLetter === narrative.day && Math.abs(car.state.speed) < 0.5 && !$('speech').classList.contains('shown'),
});

// The cover closes over the last picture, with a last line where Ishbel's was
let over = false;
function closeBook(line) {
  over = true;
  document.querySelector('.cover p').textContent = line;
  document.body.dataset.mode = 'title';
  $('title-screen').classList.remove('gone');
}

// Space uses what is in front of you. With nothing in reach, it opens the satchel.
let heldSince = 0;
function act() {
  if (over) return location.reload();
  if (passage.state.shot) return passage.state.at > 2 && passage.finish();
  if (notebook.cardDialog.open) return notebook.cardDialog.close();
  const reading = dialogs.find((d) => d.open);
  if (reading) return reading.close();
  if (viewfinder.isRaised) return viewfinder.shoot();
  if (satchel.isOpen) return satchel.confirm();
  if (foot.state.seated) {
    audio.cue('stand');
    return foot.standUp();
  }
  if (room.state.active ? home.use(room.touched, labelAt()) : narrative.use()) return;
  heldSince = performance.now();
  satchel.open();
}

function handleStartGame() {
  if (over) return location.reload();
  if (gameStarted) return;
  gameStarted = true;
  weather.show(narrative.day.weather);
  $('title-screen').classList.add('gone');
  audio.start();
  audio.cue('start');
  setTimeout(() => narrative.day === ROUNDS[0] && narrative.start(), 7000);
  setTimeout(() => !document.body.classList.contains('learned') && !foot.state.active && !input.y && Math.abs(car.state.speed) < 1 && narrative.aside(ASIDES.drive[hands.using]), 10000);
}

// Behind the shoulder of whoever looks at the cover
const cover = car.state.yaw + 1.15;
weather.show('golden', new THREE.Vector3(Math.sin(cover), 0.42, Math.cos(cover)).normalize());
$('start-btn').addEventListener('click', handleStartGame);
// The first touch of anything opens the sound, and the title gets its tune
for (const touch of ['pointerdown', 'keydown']) {
  window.addEventListener(touch, () => {
    audio.start();
    audio.cue('title');
  }, { once: true });
}
map.dialog.addEventListener('close', () => audio.hand('fold'));
await renderer.compileAsync(scene, camera); // or the first rain would stop the picture while its shaders are built
// Then once with everything in it, hidden or behind you: shapes and pictures reach the graphics card, and the shadows get their own shaders
const shown = [];
scene.traverse((o) => {
  shown.push([o, o.visible, o.frustumCulled]);
  o.visible = true;
  o.frustumCulled = false;
});
view.render();
for (const [o, visible, frustumCulled] of shown) Object.assign(o, { visible, frustumCulled });
$('start-btn').disabled = false;
canvas.classList.remove('asleep');
$('satchel').addEventListener('click', (e) => {
  e.currentTarget.blur();
  satchel.open();
});
window.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!gameStarted || isReading() || passage.state.shot || hands.using === 'touch') return;
  if (viewfinder.isRaised) viewfinder.lower();
  else if (satchel.isOpen) satchel.close();
  else if (room.held) room.drop(room.held.wasAt);
  else satchel.open();
});

const HELD = {
  arrowup: 'forward', w: 'forward', z: 'forward',
  arrowdown: 'backward', s: 'backward',
  arrowleft: 'left', a: 'left', q: 'left',
  arrowright: 'right', d: 'right',
  shift: 'sprint',
};
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (!gameStarted) {
    if (key === ' ' || key === 'enter') handleStartGame();
    return;
  }
  if (pause.dialog.open || letter.open) return; // native button navigation
  if (key === 'enter' && document.activeElement.matches('.stuck')) return; // opens the find it is on
  if (key === ' ' || key === 'enter') {
    e.preventDefault();
    if (!e.repeat) act();
    return;
  }
  if (key === 'escape') {
    if (isReading()) return; // dialogs close themselves
    e.preventDefault(); // or the pause menu closes on the key press that opened it
    back(true);
    return;
  }
  const dir = HELD[key];
  if (!dir) return;
  e.preventDefault();
  if (dir !== 'sprint' && !free()) choose(dir === 'left' || dir === 'forward' ? -1 : 1);
  else if (!isReading()) input[dir] = true;
});

// Out of whatever is open. menu: with nothing left to close, the pause.
function back(menu) {
  const reading = dialogs.find((d) => d.open);
  if (reading) reading.close();
  else if (satchel.isOpen) satchel.close();
  else if (viewfinder.isRaised) viewfinder.lower();
  else if (room.held) room.drop(room.held.wasAt);
  else if (room.state.lying && !home.dozing) room.lie(false);
  else if (menu && gameStarted && !passage.state.shot && !over) pause.open(narrative.day.title);
}
// Nothing open and nothing to choose from: sticks and arrows move you
const free = () => gameStarted && !isReading() && !satchel.isOpen && !room.state.active && !passage.state.shot;
let pointed = false; // in the back of the van: by the pointer, or by keys and stick
function choose(dir) {
  if (pause.dialog.open) pause.step(dir);
  else if (letter.open) (document.activeElement === $('stay') ? $('advance') : $('stay')).focus();
  else if (satchel.isOpen) satchel.step(dir);
  else if (cards.dialog.open) cards.turn(dir);
  else if (notebook.dialog.open) notebook.turn(dir);
  else if (room.state.active && !room.state.lying) {
    pointed = false;
    room.step(dir);
    audio.hand('touch');
  }
}

let stepped = 0; // a stick that stays pushed goes on to the next thing, at a walking pace
const hands = createHands(canvas, input, {
  free,
  walking: () => foot.state.active,
  act() {
    if (!gameStarted) handleStartGame();
    else if (pause.dialog.open || letter.open) document.activeElement.click();
    else act();
  },
  back,
  satchel: () => gameStarted && !isReading() && !passage.state.shot && !viewfinder.isRaised && (satchel.isOpen ? satchel.close() : satchel.open()),
  seat: () => free() && !foot.state.active && cameraRig.toggleMode(),
  horn: () => free() && !foot.state.active && take.horn(),
  step: choose,
  aim(x, y) {
    if (satchel.isOpen) return satchel.point(x, y);
    if (performance.now() - stepped < 340 || Math.hypot(x, y) < 0.6) return;
    stepped = performance.now();
    choose((Math.abs(x) > Math.abs(y) ? x : y) > 0 ? 1 : -1);
  },
  turn(dx, dy) {
    if (passage.state.shot) return;
    if (room.state.active) room.turn(dx, dy);
    else if (foot.state.active) foot.turn(dx, dy);
    else cameraRig.turn(dx, dy);
  },
});
$('speech').addEventListener('click', act);
$('corner').addEventListener('click', () => back(true));
window.addEventListener('keyup', (e) => {
  const key = e.key.toLowerCase();
  if (HELD[key]) input[HELD[key]] = false;
  // Holding Space works too: point, then let go
  if (key === ' ' && satchel.isOpen && satchel.hasChoice && performance.now() - heldSince > 300) satchel.confirm();
});
window.addEventListener('blur', () => Object.keys(input).forEach((k) => (input[k] = false)));

// Scroll towards the car to get in, away from it to get out
let scrolled = 0;
window.addEventListener('wheel', (e) => {
  if (!gameStarted || foot.state.active || room.state.active || passage.state.shot || isReading() || satchel.isOpen || viewfinder.isRaised) return;
  const want = e.deltaY < 0 ? 'cockpit' : 'exterior';
  scrolled = want === cameraRig.getMode() ? 0 : scrolled + Math.abs(e.deltaY);
  if (scrolled < 90) return;
  scrolled = 0;
  cameraRig.toggleMode();
}, { passive: true });

// In the cockpit you touch the dashboard itself
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
let touched = null;
let pressAt = null;
function follow(e) {
  pointed = true;
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  $('touch-name').style.translate = `${e.clientX}px ${e.clientY}px`;
}
canvas.addEventListener('pointermove', follow);
canvas.addEventListener('pointerdown', (e) => {
  follow(e); // a finger lands without moving first
  pressAt = e.button === 0 ? [e.clientX, e.clientY] : null;
});
canvas.addEventListener('pointerup', (e) => {
  const still = pressAt && Math.hypot(e.clientX - pressAt[0], e.clientY - pressAt[1]) < (e.pointerType === 'touch' ? 12 : 6);
  pressAt = null;
  if (!still || !gameStarted) return;
  const finger = e.pointerType === 'touch';
  if (finger) requestAnimationFrame(() => requestAnimationFrame(() => pointer.set(9, 9))); // a finger does not hover
  if (passage.state.shot) act();
  else if (viewfinder.isRaised) viewfinder.shoot();
  else if (foot.state.seated && finger) act();
  else if (room.state.active) home.use(room.point(pointer.x, pointer.y, finger), { x: e.clientX, y: e.clientY }, finger);
  else if (touched) take[touched.userData.touch.act]({ x: e.clientX, y: e.clientY });
});

// The shelves behind the driver lead to the room
const shelves = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.8, 0.1), new THREE.MeshBasicMaterial({ visible: false }));
shelves.position.set(0, 1.7, 0.5);
shelves.userData.touch = { name: 'Passer à l’arrière', act: 'back' };
car.bodyGroup.add(shelves);
car.touchables.push(shelves);

// Where the name of a thing is written: next to the pointer, or on the thing when keys chose it
const onScreen = { x: 0, y: 0 };
function labelAt() {
  const s = !pointed && room.touched && room.seen(room.touched);
  if (s) Object.assign(onScreen, { x: ((s.x + 1) / 2) * innerWidth, y: ((1 - s.y - s.h) / 2) * innerHeight });
  else Object.assign(onScreen, { x: ((pointer.x + 1) / 2) * innerWidth, y: ((1 - pointer.y) / 2) * innerHeight });
  return onScreen;
}
function feelRoom() {
  const reach = !satchel.isOpen && !isReading() && !room.state.lying;
  if (reach && pointed) room.point(pointer.x, pointer.y, hands.using === 'touch');
  const name = (reach && room.touched?.name) || '';
  if ($('touch-name').textContent !== name) $('touch-name').textContent = name;
  const { x, y } = labelAt();
  $('touch-name').style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

function feelDashboard(dt) {
  if (room.state.active) return feelRoom();
  const near = gameStarted && inside() && !satchel.isOpen && !viewfinder.isRaised && !isReading();
  let hit = null;
  if (near) {
    ray.setFromCamera(pointer, camera);
    hit = ray.intersectObjects(car.touchables, true)[0]?.object;
    while (hit && !hit.userData.touch) hit = hit.parent;
  }
  if (hit !== touched) {
    touched = hit || null;
    $('touch-name').textContent = touched ? touched.userData.touch.name : '';
  }
  const k = Math.min(1, dt * 14);
  for (const t of car.touchables) t.scale.setScalar(t.scale.x + ((t === touched ? 1.04 : 1) - t.scale.x) * k);
}

// Focus: metres, strength, most blur in front, most blur behind
const touchedAt = new THREE.Vector3();
const ahead = new THREE.Vector3();
function lookAtWhatMatters() {
  if (viewfinder.isRaised) view.focus(view.autofocus(), 45, 9, 4);
  else if (passage.state.shot) view.focus(camera.position.distanceTo(getPlayerPosition()), 20, 3, 0.4);
  else if (room.state.active) view.focus(room.state.lying ? 1.5 : 1.8, 5, 1.2, 1.5);
  else if (foot.state.room) view.focus(camera.position.distanceTo(getPlayerPosition()), 9, 0.6, 0.5);
  else if (foot.state.seated) view.focus(70, 60, 0.8, 0);
  else if (foot.state.active || cameraRig.getMode() !== 'cockpit' || !gameStarted) view.focus(camera.position.distanceTo(getPlayerPosition()), 26, 8, 0.6);
  else if (touched) view.focus(camera.position.distanceTo(touched.getWorldPosition(touchedAt)), 4, 1.5, 5);
  // Turned round towards the shelves, or facing the road
  else if (camera.getWorldDirection(touchedAt).dot(ahead.set(-Math.sin(car.state.yaw), 0, -Math.cos(car.state.yaw))) < 0.45) view.focus(1.7, 5, 1, 2.5);
  else view.focus(26, 30, 0.7, 1.1);
}

// Between two shots the last picture melts away. Out of doors the camera also walks over, softly at both ends.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const left = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fov: 42 }; // where it was, seen from you
const CUT = new Set(['cockpit', 'room', 'hill', 'sea', 'indoors', 'title-indoors']); // nobody can walk into these
let shot = 'title';
let stroll = 1; // seconds it takes
let walked = 1; // 0 to 1
let opening = false; // the first shot holds a while on the pier before it comes down to you
function changeShot() {
  const next = !gameStarted ? 'title' : passage.state.shot || (room.state.active && 'room') || (foot.state.room && 'indoors') || (foot.state.seated ? 'seat' : foot.state.active ? 'foot' : cameraRig.getMode());
  if (next === shot) return;
  walked = calm || [shot, next].some((s) => CUT.has(s)) ? 1 : 0;
  opening = shot === 'title';
  stroll = opening ? 7.5 : 1.3;
  shot = next;
  if (next === 'exterior' || next === 'cockpit') cameraRig.settle(); // from the everyday shot, then the picture composes itself
  left.position.subVectors(camera.position, getPlayerPosition());
  left.quaternion.copy(camera.quaternion);
  left.fov = camera.fov;
  const last = $('last-shot');
  Object.assign(last, { width: canvas.width, height: canvas.height });
  view.render(); // read back in the same frame
  last.getContext('2d').drawImage(canvas, 0, 0);
  last.classList.remove('melting');
  void last.offsetWidth; // restart the animation
  last.classList.add('melting');
}
function walkOver(dt) {
  if (walked === 1) return;
  const eager = opening && (input.y || satchel.isOpen);
  walked = Math.min(1, walked + (dt / stroll) * (eager ? 5 : 1));
  const k = THREE.MathUtils.smootherstep(walked, opening ? 0.3 : 0, 1);
  camera.position.lerpVectors(left.position.clone().add(getPlayerPosition()), camera.position, k);
  camera.quaternion.slerpQuaternions(left.quaternion, camera.quaternion.clone(), k);
  camera.fov = THREE.MathUtils.lerp(left.fov, camera.fov, k);
  camera.updateProjectionMatrix();
}

const MOST = matchMedia('(pointer: coarse)').matches ? 1.25 : 1.5; // a telephone has small pixels and a small card
let ratio = MOST;
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  // Upright on a telephone, the lens opens: every shot was composed for a wide picture
  camera.zoom = camera.userData.zoom = THREE.MathUtils.clamp(camera.aspect / 1.15, 0.52, 1);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, ratio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  view.resize();
}
window.addEventListener('resize', resize);
resize(); // it may have changed during the loading

// A slow machine paints fewer pixels, step by step, and the picture settles there.
// If the last step was no faster than the first, pixels were not the trouble (a screen held at 30, a busy processor): it gets them all back.
const LEAST = 0.7;
let slow = 0;
let took = 0; // seconds a frame, lately
let first = 0; // the same, with every pixel
let settled = false;
function easeOff(frame) {
  took += (Math.min(frame, 0.2) - took) * 0.05;
  slow = Math.max(0, slow + (took > 0.019 ? 1 : -1)); // the average: a screen that shows every other frame twice is slow too
  if (slow < 60 || settled) return;
  slow = 0;
  first ||= took;
  settled = ratio <= LEAST;
  if (settled && took < first * 0.9) return;
  ratio = settled ? MOST : Math.max(LEAST, renderer.getPixelRatio() * 0.8);
  resize();
}

// 4. Main Animation Loop
const clock = new THREE.Clock();
let elapsed = 0;
let lookTimer = -2.6; // the pier first, then its name
let place = null;
let here = null;
let placeSince = -99;
const PARKED = { handbrake: true };
let flow = 1; // the world nearly stops while you rummage in the satchel
let going = 1; // and you stop while you read. Both ease, or the road would jerk.

function animate() {
  requestAnimationFrame(animate);
  const frame = clock.getDelta();
  if (!CAST.length) easeOff(frame);
  else renderer.initTexture(artTexture(CAST.pop())); // one a frame, behind the title, or a new pose costs a couple of milliseconds the first time
  const soft = 1 - Math.exp(-frame * 14);
  flow += ((satchel.isOpen ? 0.1 : 1) - flow) * soft;
  going += ((isReading() ? 0 : 1) - going) * soft;
  const dt = Math.min(frame, 0.05) * flow;
  elapsed += dt;
  const mine = dt * going; // the day, the postman and the sheep wait too while you read

  hands.update(frame);
  if (foot.state.seated && Math.abs(input.y) > 0.3) foot.standUp();
  changeShot();
  let hurry = foot.state.seated || (room.state.active && room.state.lying) ? 8 : 1; // time runs faster sitting down
  if (gameStarted && going > 0.02) {
    if (passage.state.shot) {
      car.update(mine, PARKED, [], null);
      hurry = passage.update(mine, elapsed);
    } else if (room.state.active) {
      car.update(mine, PARKED, [], null);
      car.root.updateMatrixWorld(true);
      room.lookOut(mine);
    } else if (foot.state.active) {
      // Keep car parked gently with handbrake while player explores on foot
      car.update(mine, PARKED, sheep.sheepList, traffic.state.position);
      foot.update(mine, elapsed, input, car.state);
      if (rooms.active) rooms.frame(camera, foot.state, mine);
    } else {
      car.update(mine, parked ? PARKED : input, sheep.sheepList, traffic.state.position);
      if (parked && Math.abs(car.state.speed) < 0.5) {
        car.state.speed = 0;
        satchel.close(); // it may be open again, with the things of the van in it
        parked();
        parked = null;
      } else cameraRig.update(mine);
    }
    walkOver(Math.min(frame, 0.05));
  } else if (!gameStarted) {
    // Title: the car waits on the pier road, the island behind it
    const back = car.state.yaw + 0.5 + Math.sin(elapsed * 0.05) * 0.12;
    const cx = car.state.position.x + Math.sin(back) * 21;
    const cz = car.state.position.z + Math.cos(back) * 21;
    camera.position.set(cx, Math.max(world.getTerrainHeight(cx, cz) + 2.4, car.state.position.y + 3.6), cz);
    // Aim to one side so the title has room
    camera.lookAt(car.state.position.x - Math.cos(back) * 7.2, car.state.position.y + 4.2, car.state.position.z + Math.sin(back) * 7.2);
  }

  viewfinder.update(frame);

  const activePos = onIsland();

  weather.update(
    mine * hurry,
    activePos,
    inside() ? 'cockpit' : 'exterior',
    car.state.wipersMode,
    car.state.wiperSwipeTriggered
  );
  car.followWeather(weather.current.rain, weather.current.darkness);
  car.showRoom(inside(), room.state.active);
  room.update(dt, elapsed, weather.current, inside());
  home.update(mine);

  skyAndWater.update(dt, elapsed, camera.position, weather.current.wind);
  particles.update(dt, elapsed, weather.current, car.state);
  tracks.update(elapsed, car.state, foot.state);
  wind.uPress.value[0].set(car.state.position.x, car.state.position.z, 2.6, 0);
  wind.uPress.value[1].set(foot.state.position.x, foot.state.position.z, foot.state.active ? 0.9 : 0, 0);
  props.update(dt, elapsed, weather.current.wind, weather.current.darkness, camera, activePos, car.state);
  finds.update(elapsed);
  rooms.update(dt, foot.state.position, narrative.speaker);
  rooms.light(weather.current, sunLight, hemiLight, props.lighthouse.userData.light, elapsed);

  // Local blue utility van interacting politely at Passing Places!
  traffic.update(mine, car.state, weather.current.darkness, {
    onSpotted: () => {
      if (gameStarted) narrative.once('spot_traffic', () => narrative.announce(ASIDES.traffic));
    },
    onFriendlyPass: () => {
      if (!gameStarted) return;
      audio.playFriendlyTap();
      narrative.announce(ASIDES.wave);
    },
  });

  sheep.update(mine, activePos, camera, () => {
    if (gameStarted) narrative.once('first_sheep', () => narrative.announce(ASIDES.sheep));
  });

  audio.update(dt, elapsed, car.state, weather.current, inside() ? 'cockpit' : 'exterior', foot.state, world.getTerrainHeight(activePos.x, activePos.z), { place: here?.id, room: rooms.active, person: narrative.speaker, reading: isReading(), rummaging: satchel.isOpen, traffic: traffic.state });
  if (gameStarted) {
    if (input.y || satchel.isOpen || foot.state.active) lookTimer = Math.max(lookTimer, 0); // you did not wait for the end of the opening
    lookTimer += dt;
    if (lookTimer >= 0.12) {
      lookTimer = 0;
      here = currentPlace();
      if (here && here !== place && elapsed - placeSince > 8) {
        place = here;
        placeSince = elapsed;
        narrative.arrive(place);
      }
      home.tick();
      if (!isReading() && !satchel.isOpen && !viewfinder.isRaised && !passage.state.shot) {
        if (!room.state.active) narrative.look(activePos, foot, car.state, sit);
        if (narrative.complete && lastLetter !== narrative.day && !foot.state.active && Math.abs(car.state.speed) < 0.5 && !$('speech').classList.contains('shown')) {
          readLetter();
        }
      }
      if (watched && !foot.state.seated) {
        watched = false;
        narrative.beach();
      }
      if (!over) document.body.dataset.mode = passage.state.shot ? 'passage' : room.state.active ? 'room' : foot.state.seated ? 'seat' : foot.state.active ? 'foot' : cameraRig.getMode() === 'cockpit' ? 'cab' : 'drive';
    }
    narrative.placeMark(camera);
  }
  feelDashboard(dt);

  view.setMood(weather.current, weather.wet, room.state.active ? 2.8 : 2.4);
  lookAtWhatMatters();
  foot.walker.visible = foot.state.active && !viewfinder.isRaised; // you are the one holding the camera
  view.render(dt);
}

// Handle for the browser console
if (import.meta.env.DEV) window.hs = { cut: () => (walked = 1), room, home, passage, hands, input, narrative, take, audio, view, car, foot, weather, world, renderer, camera, cameraRig, finds, props, placeAt, notebook, cards, satchel, scene, names, sheep, traffic, tracks, splashes, rooms };

animate();
