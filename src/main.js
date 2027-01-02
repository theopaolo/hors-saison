import './app.js';
import { say as t, tr } from './language.js';
import { berth, cardDue, newJournal, notYet, owesLetter } from './systems/journey.js';
import { createArrival } from './systems/arrival.js';
import { openAlbum } from './systems/save.js';
import { createScenes } from './ui/scenes.js';
import { createPost } from './ui/post.js';
import { createRadio } from './systems/radio.js';
import { createRoy } from './systems/roy.js';
import { createSeasons } from './world/seasons.js';
import * as THREE from 'three';
import { fromMap, loadIsland } from './world/island.js';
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
import { createRoof } from './vehicle/roof.js';
import { createFootController } from './player/footController.js';
import { createHands } from './player/hands.js';
import { createWeatherSystem } from './systems/weather.js';
import { createSoundscape } from './systems/audio.js';
import { createNarrative } from './systems/narrative.js';
import { createFinds, TO_FIND } from './systems/finds.js';
import { createThoughts } from './systems/thoughts.js';
import { createHome } from './systems/home.js';
import { createFlora } from './world/flora.js';
import { createPebbles } from './world/pebbles.js';
import { createPuddles } from './world/puddles.js';
import { createRooms, ROOMS_ART } from './world/rooms.js';
import { gustAt } from './world/acting.js';
import { artNames, artTexture, artUrl, loadArt, loadBrush, PHONE, wind } from './world/paint.js';
import { createNames, placeAt } from './world/places.js';
import { POINTS } from './points.js';
import { ASIDES, CARDS, ENVELOPE, LOST, ROUNDS } from './story.js';
import { createCards } from './ui/cards.js';
import { createCover } from './ui/cover.js';
import { $, centreOf } from './ui/dom.js';
import { createMap } from './ui/map.js';
import { createNotebook } from './ui/notebook.js';
import { createPause } from './ui/pause.js';
import { createSatchel } from './ui/satchel.js';
import { hush, isAsking, step as stepReplies } from './ui/speech.js';
import { createCameraMode } from './ui/viewfinder.js';
import { createView } from './render/view.js';
import { beatOf, createPace } from './render/pace.js';
import { createParticles } from './render/particles.js';
import { createPassage } from './render/passage.js';
import { createTracks } from './render/tracks.js';
import { createUnseen } from './render/unseen.js';
import { createSplashes } from './render/splashes.js';
import { createWonders } from './world/wonders.js';

// The cover first: everything below keeps the page busy for a while
const albumReady = openAlbum().catch(error => { console.warn('Lossay', error); });
document.title = tr(document.title);
const description = document.querySelector('meta[name=description]');
description.content = tr(description.content);
for (const node of document.querySelectorAll('kbd, .cover h1 span, #start-btn, #start-btn small')) {
  node.firstChild.data = tr(node.firstChild.data);
}
for (const node of document.querySelectorAll('[aria-label]')) node.ariaLabel = tr(node.ariaLabel);
const board = new Image();
board.src = artUrl('ui-couverture');
await board.decode().catch(() => {});
await new Promise((seen) => requestAnimationFrame(() => setTimeout(seen)));

// How fast this screen is, felt while the game loads
let pace = null; // the one in use, of these two: see travelling()
const paces = [];
let beat = 0;
const beats = [];
requestAnimationFrame(function feel(t) {
  beats.push(t);
  if (!pace) requestAnimationFrame(feel);
});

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
const CAST = artNames(/^(passeuse|mouton|goeland|corbeau|macareux|phoque|vache|chien|marcheur|iain|calum|una|catriona|effie|hector|agnes|murdo|rhona|donnie|poule|becasseau|huitrier|crabe|loutre|lapin|chat|vol|linge|rideau|store|ombre)/); // every pose
const fonts = Promise.all(['46px "Reenie Beanie"', '700 20px Cabin'].map((f) => document.fonts.load(f)));
const [world] = await Promise.all([loadIsland(), fonts, loadBrush(), loadArt([
  ...CAST,
  ...VAN_ART,
  ...ROOM_ART,
  ...TO_FIND.map((it) => it.art),
  ...POINTS.filter((p) => p.kind === 'objet').map((p) => p.art),
  ...LOST.map((it) => `objet-${it.id}`),
  ...ROOMS_ART,
  'oyat', 'pre', 'mousse', 'varech', 'champignon', 'ferry', 'objet-piquet', 'objet-bocal', 'hillman', 'hillman-verre',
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
const splashes = createSplashes(scene, skyAndWater.swell);
const tracks = createTracks(scene, world, splashes.sheet);
props.outside.prints(tracks);
const cameraRig = createCameraRig(camera, car, world);
const sheep = createSheepFlocks(scene, world);
const traffic = createLocalTraffic(scene, world);
const audio = createSoundscape({ world, props, sheep, camera });
const foot = createFootController(camera, world, props.beachSeat, audio, scene, splashes);
const weather = createWeatherSystem(scene, sunLight, hemiLight, skyAndWater);
const rooms = createRooms(scene, world, skyAndWater.sky);
for (const [id, { x, z, turn, out }] of Object.entries(props.doors)) rooms.door(id, x, z, turn, out);
scene.traverse((o) => { // a lamp that disappears would have every shader built again
  if (!o.isLight) return;
  while (o.parent !== scene) o = o.parent;
  rooms.keep(o);
});
rooms.keep(sunLight.target, splashes.mesh);
const leaveOut = createUnseen(scene, world, camera);
const puddles = createPuddles(renderer, scene, world, skyAndWater.sky);
const passage = createPassage({ scene, camera, world, props, car, weather });
const album = await albumReady;
const saved = album?.saved;
const journal = album?.journal || newJournal();
const notebook = createNotebook(audio);
const names = createNames();
const map = createMap(world, props.people, finds, names, journal, rooms);
const wonders = createWonders({ scene, world, particles, weather, journal, car, foot, audio, passage });
const cards = createCards(names, audio, props.people);
const pause = createPause({ audio, notebook, names, here: () => currentPlace(), journal,
  onReset: restart, onLanguage: switchLanguage, onQuality: resize });
const scenes = createScenes({audio, journal, settings:pause.settings});
const post = createPost({audio, journal, notebook, room, settings:pause.settings});

// 3. One key and a mouse
for (const img of document.querySelectorAll('img[data-art]')) img.src = artUrl(img.dataset.art);
document.body.style.cursor = `image-set(url("${artUrl('curseur')}") 2x) 2 2, auto`;

let gameStarted = false;
let parked = null; // what you get up for, once the van has stopped
const input = { forward: false, backward: false, left: false, right: false, handbrake: false, sprint: false, x: 0, y: 0 }; // hands.js works out x and y
const letter = $('letter-dialog');
const dialogs = [notebook.cardDialog, notebook.dialog, map.dialog, cards.dialog, pause.dialog, letter, post.dialog, scenes.dialog];
const isReading = () => dialogs.some((d) => d.open);

// In the van and out of the weather, at the wheel or in the back
const inside = () => !foot.state.active && !passage.state.shot && (room.state.active || cameraRig.getMode() === 'cockpit');
const getPlayerPosition = () => (foot.state.active ? foot.state.position : car.state.position);
const onIsland = () => foot.state.room?.door || getPlayerPosition(); // a room stands somewhere else: for the island you are at its door
const currentPlace = () => placeAt(onIsland().x, onIsland().z);

if (saved) {
  for (const entry of album.entries) {
    if (entry.type === 'find') {
      entry.item = finds.items.find(item => item.id === entry.id);
      if (!entry.item) continue;
      finds.take(entry.item);
    }
    notebook.entries.push(entry);
  }
  for (const id of saved.names) names.known.add(id);
  Object.assign(cards.lent, saved.lent);
  if (journal.reserved && ['april','stay'].includes(journal.stage)) cards.returnUna();
  for (const thing of saved.things) {
    room.put(thing.id, thing.spot);
    if (thing.lit) room.light(true);
  }
  const print = album.entries[journal.pinned];
  if (print?.dataUrl) {
    journal.pinned = notebook.entries.indexOf(print);
    room.pin(print.dataUrl);
  }
} else notebook.add({ type: 'note', title: ROUNDS[0].title, body: ROUNDS[0].body });

const filed = (journal.filed ||= []);
// Puts in the box the cards that are due, and returns them
function fileCards(at) {
  const fresh = CARDS.filter((c) => !filed.includes(c.id) && cardDue(c, journal, cards.lent, at));
  filed.push(...fresh.map((c) => c.id));
  fresh.forEach(cards.file);
  return fresh;
}
CARDS.filter((c) => filed.includes(c.id)).forEach(cards.file);
fileCards();
if (journal.mine) cards.fileMine();

const take = {
  map(from) {
    audio.hand('map');
    map.open(from, car.state.position, foot.state.active && onIsland());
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
  shelf: (first) => (arrival.choosing ? arrival.pick() : scenes.openShelf({returned:journal.returned, first})),
  flash() {
    car.flash();
    wonders.flash();
    audio.hand('switch');
    traffic.answer(car.state);
  },
  horn() {
    audio.playHorn();
    car.smile();
    wonders.horn();
    traffic.answer(car.state, true);
    if (journal.stage === 'april' && currentPlace()?.id === 'compagnie' && props.people.find(p => p.id === 'effie').served && !journal.horn) {
      journal.horn = true;
      audio.mixer.play('van/horn',{gain:0.12,rate:0.94,at:audio.mixer.now+0.78,tone:700});
      narrative.note('chapel', {title:names.of(currentPlace()), body:t('J’avais coupé le moteur pour ne pas réveiller le mari d’Effie.', 'I had turned off the engine so I wouldn’t wake Effie’s husband.')});
    }
    props.hail();
    if (sheep.nudgeWithHorn(car.state.position)) narrative.announce(ASIDES.horn);
  },
  wipers() {
    car.cycleWipers();
    audio.hand('switch');
  },
  radio: () => radio.touch(),
  window() {
    car.state.windowOpen = !car.state.windowOpen;
    audio.hand('window');
  },
  leave() {
    room.leave();
    parked = () => foot.enterFromCar(car.state);
  },
  back: () => (parked = () => {
    hush();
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
  narrative.once('bench', () => narrative.aside(t('Je m’assois cinq minutes, et le soir tombe.', 'I sit down for five minutes and evening falls.')));
}

const eye = new THREE.Vector3();
const letterToRead = () => (needsLetter() ? [{ art: 'signe-lettre', name: 'le mot d’Ishbel', run: readLetter }] : []);
// At the wheel, what you need on the road comes first. The rest is one step further, in the satchel.
const atTheWheel = () => [
  { art: 'ui-roue', name: cameraRig.getMode() === 'cockpit' ? 'voir la route de loin' : 's’asseoir au volant', run: take.seat },
  { art: 'van-phare', name:t('Appel de phares', 'Flash headlights'), run:take.flash },
  { art: 'ui-klaxon', name: 'klaxonner', run: take.horn },
  { art: 'ui-bottes', name: 'descendre à pied', run: take.leave },
  { art: 'ui-sacoche', name: t('la sacoche', 'the satchel'), run: () => satchel.open(useful(kept())) },
  ...(!home.canSleep() ? [{ art: 'chambre-oreiller', name: 'passer à l’arrière', run: take.back }] : []),
  ...home.contents(),
  { art: 'ui-carte', name: 'la carte', run: take.map },
  { art: 'van-radio', name: 'La radio', run: take.radio },
  ...letterToRead(),
];
const kept = () => [
  { art: 'ui-fiches', name: 'les fiches d’Ishbel', run: take.cards },
  ...(journal.tape ? [{art:'portrait-iain-2', name:t('Écouter la face B', 'Play side B'), run:scenes.listen}] : []),
  ...narrative.carried(),
  { art: 'chambre-pile', name:t('le rayon', 'the bookshelf'), run:take.shelf },
  { art: 'ui-carnet', name: 'le carnet', run: take.book },
  { art: 'ui-photo', name: 'l’appareil photo', run: take.photo },
];
const withheld = () => notYet(journal, narrative.knows);
const useful = (things) => things.filter(({ art }) => !withheld().includes(art));
const satchel = createSatchel({
  contents: () => useful(!foot.state.active && !room.state.active ? atTheWheel() : [
    { art: 'ui-carte', name: 'la carte', run: take.map },
    ...home.contents(),
    ...(extraAction() ? [extraAction()] : []),
    ...(room.state.active ? [{ art: 'ui-roue', name: 'reprendre le volant', run: take.seat }, { art: 'van-radio', name: 'La radio', run: take.radio }] : []),
    ...kept(),
    ...(foot.state.room ? [] : foot.state.active ? [{ art: 'ui-thermos', name: 's’asseoir un moment', run: take.sit }] : [{ art: 'ui-bottes', name: 'descendre à pied', run: take.leave }]),
    ...(foot.state.active ? [] : letterToRead()),
  ]),
  // Things come out around you
  centre() {
    if (inside() || passage.state.shot) return { x: innerWidth / 2, y: innerHeight / 2 };
    eye.copy(getPlayerPosition());
    eye.y += 1;
    eye.project(camera);
    return { x: ((eye.x + 1) / 2) * innerWidth, y: ((1 - eye.y) / 2) * innerHeight };
  },
  onToggle(open) {
    if (open) narrative.part();
    audio.hand(open ? 'satchel' : 'buckle');
    $('aside').classList.remove('shown');
    document.body.classList.toggle('rummaging', open);
    document.body.classList.add('learned');
  },
  onPick: () => audio.hand('touch'),
});

const narrative = createNarrative(props, finds, notebook, names, cards, satchel, audio, weather.current, rooms, foot, (round, stage) => { flora.season(round); particles.hearth('shop', stage !== 'april'); particles.hearth('cafe', round !== 1); },
  {journal, scenes, settings:pause.settings, ready:() => roy.ready, checkpoint, radio:() => radio, openVan:() => arrival.openVan()});
const radio = createRadio({ audio, journal, narrative, satchel, car, foot, world, checkpoint });
Object.assign(car.state, { radio: radio.state, tapes: journal.tapes });
const roy = createRoy({scene, world, car, foot, props, audio, narrative, journal, camera, cameraRig, room});
const given = (id) => () => narrative.lost.find((l) => l.id === id).state === 'back';
const roof = createRoof({ car, world, foot, journal, audio, narrative, checkpoint, had: {
  flotteur: () => finds.items.find((f) => f.id === 'flotteur').found,
  fanion: given('sifflet'), geranium: given('lunettes'), moulin: given('torche'),
  chaise: () => journal.met.una && narrative.season > 0,
  poutre: () => journal.beam,
  antenne: () => journal.radio === 'fixed',
} });
const seasons = createSeasons({scene, camera, world, car, foot, props, rooms, weather, room, passage, journal, narrative});
narrative.restore(saved?.visits);
const arrival = createArrival({ scene, world, props, car, foot, room, passage, narrative, notebook, finds, satchel, audio, weather, journal, checkpoint, hands: () => hands.using, leaveVan: take.leave });
if (saved) arrival.restore();
foot.state.onDeep = () => narrative.once('deep', () => narrative.aside(ASIDES.deep));
const thoughts = createThoughts({ sky: weather.current, foot, cast: props.animals.cast, flock: sheep.sheepList, narrative, fromMap });
const viewfinder = createCameraMode({ renderer, view, camera, audio, notebook, narrative, checkpoint });

let lastLetter;
const PILLOW = t('L’oreiller est prêt.', 'Your pillow’s waiting.');
const needsLetter = () => narrative.complete && !journal.end && owesLetter(journal);
function readLetter() {
  const { day, next } = narrative;
  lastLetter = day;
  $('satchel').classList.remove('mail');
  if (!next) {
    cards.fileMine();
    journal.mine = true;
  }
  narrative.note('letter_' + journal.stage, day.letter);
  $('letter-title').textContent = day.letter.title;
  $('letter-body').textContent = day.letter.body;
  $('advance').textContent = !next ? tr('Voir ma fiche') : t('Écrire à Ishbel', 'Write to Ishbel');
  $('stay').textContent = tr(next ? 'Rester encore un peu' : 'Replier le mot');
  audio.hand('page');
  letter.showModal();
}
function posted() {
  checkpoint();
  if (!room.state.active && !foot.state.active) take.back();
  else narrative.aside(PILLOW);
}
// A season is ready to turn. The satchel says so once, and nothing opens by itself: you may still have things to do.
function remind() {
  if (journal.stage === 'january' && home.canSleep()) narrative.once('pillow', () => narrative.aside(PILLOW));
  else if (['october', 'thursday'].includes(journal.stage) && needsLetter()) {
    if (lastLetter !== narrative.day) $('satchel').classList.add('mail');
    narrative.once('letter_ready_' + journal.stage, () => narrative.aside(ENVELOPE.ready));
  }
}
$('stay').addEventListener('click', () => letter.close());
$('advance').addEventListener('click', () => {
  const from = centreOf($('advance'));
  letter.close();
  if (narrative.next) return post.write(posted);
  audio.hand('box');
  cards.open(from, 'me');
});

const home = createHome({
  room, passage, car, foot, journal, checkpoint, people: props.people, narrative, cards, satchel, audio, weather, take, closeBook, write: () => readLetter(), finds, notebook,
  here: currentPlace,
  // Nothing in your hands and nobody talking
  idle: () => gameStarted && !foot.state.active && !passage.state.shot && !isReading() && !satchel.isOpen && !viewfinder.isRaised && lastLetter === narrative.day && Math.abs(car.state.speed) < 0.5 && !$('speech').classList.contains('shown'),
});

function extraAction() {
  const pos = foot.state.position;
  if (!foot.state.active || foot.state.room || foot.state.seated) return;
  if (journal.end === 'ticket' && pos.distanceTo(props.gangway) < 4) {
    return {art:'objet-billet',name:t('Monter à bord','Board the ferry'),run:home.board};
  }
  if (journal.stage === 'april' && !journal.paper && pos.distanceTo(props.landmarks.find(l => l.id === 'lighthouse').position) < 6) {
    return {art:'signe-lettre',name:t('Descendre le journal à Effie', 'Take Effie her paper'),run() {
      journal.paper = 'carried';
      audio.hand('fold');
      narrative.aside(t('Sur le pli du journal, on lit "pour Effie".', 'On the fold of the paper, it says “For Effie”.'));
    }};
  }
  if (!journal.called && pos.distanceTo(props.phone) < 5) {
    return {art:'signe-parole',name:t('Appeler le continent','Ring the mainland'),run() {
      journal.called = true;
      audio.hand('switch');
      const body = t('J’ai pris nos places au bord de l’allée. Tu te lèves toujours avant la fin pour voir qui a fait la musique.', 'I got us aisle seats. You always get up before the end to see who did the music.');
      narrative.aside(body, 8200);
      narrative.note('phone',{title:names.local('bureau'),body});
    }};
  }
  return roof.action() || roy.action();
}
$('extra').onclick = () => act();

let saving, warned = false;
function saveFailed() {
  if (warned) return false;
  warned = true;
  narrative.aside(t('Sauvegarde indisponible. Garde cette fenêtre ouverte.', 'Saving is unavailable. Keep this window open.'),10000);
  return false;
}
function checkpoint(immediate = false) {
  clearTimeout(saving);
  if (immediate) return saveNow();
  saving = setTimeout(saveNow, 50);
}
// False if the game could not be written
async function saveNow() {
  if (!gameStarted || (journal.finished && over) || (!journal.finished && (home.dozing || passage.state.shot || journal.end === 'aboard'))) return true;
  if (!album) return saveFailed();
  const walker = foot.state;
  const van = car.state;
  try {
    await album.save({
      car:{xyz:van.position.toArray(),yaw:van.yaw, windowOpen:van.windowOpen, wipersMode:van.wipersMode},
      back:room.state.active, lying:room.state.lying, cockpit:cameraRig.getMode() === 'cockpit',
      walker:walker.active && {xyz:walker.position.toArray(),yaw:walker.yaw,door:walker.room?.id},
      visits:narrative.snapshot(), weather:weather.snapshot(), names:[...names.known], lent:cards.lent,
      things:room.things.map(({id,spot,lit,wasAt}) => ({id,spot:room.held?.id === id ? wasAt : spot,lit})),
    },notebook);
    warned = false;
    return true;
  } catch (error) {
    console.warn(error);
    return saveFailed();
  }
}
setInterval(saveNow, 2000);
window.addEventListener('pagehide',saveNow);
document.addEventListener('visibilitychange',() => { if (document.hidden) saveNow(); });
async function restart() {
  try {
    await album?.clear();
    location.reload();
  } catch { refused(); }
}
// Asked for by hand: say why nothing happens, where it can be read
function refused() {
  pause.dialog.close();
  warned = false;
  saveFailed();
}
async function switchLanguage(lang) {
  if (!await saveNow()) return refused();
  const url = new URL(location.href);
  url.searchParams.set('lang',lang);
  try { localStorage.setItem('lossay.language',lang); } catch {}
  location.replace(url);
}
$('language').textContent = t('English','Français');
$('language').onclick = () => switchLanguage(t('en','fr'));
$('restart').textContent = t('Recommencer','Start again');
$('restart').onclick = () => pause.open(narrative.day.title, 'erase');
$('options').textContent = t('Réglages','Settings');
$('options').onclick = () => pause.open(narrative.day.title, 'settings');
$('options').hidden = false;
$('credits').textContent = t('Crédits', 'Credits');
$('credits').onclick = () => pause.open(narrative.day.title, 'credits');
$('credits').hidden = false;
$('install').textContent = t('Installer', 'Install'); // app.js shows it
$('reread').textContent = t('Relire les dialogues','Dialogue history');
$('reread').onclick = () => pause.open(narrative.day.title, 'history');

let over = !!journal.finished;
function coverLabel() {
  const btn = $('start-btn');
  if (over) {
    document.querySelector('.cover p').textContent = journal.finished;
    btn.firstChild.data = t('Mon carnet', 'My notebook');
    btn.querySelector('small').textContent = t('Feuilleter les souvenirs','Look through the album');
    $('restart').hidden = $('reread').hidden = false;
  } else if (saved) {
    btn.firstChild.data = t('Continuer','Continue');
    btn.querySelector('small').textContent = narrative.day.date;
  }
}
coverLabel();
function closeBook(line) {
  journal.finished = line;
  saveNow();
  post.credits(line, () => {
    over = true;
    gameStarted = false;
    passage.end();
    coverLabel();
    document.body.dataset.mode = 'title';
    $('title-screen').classList.remove('gone');
  });
}

// Space uses what is in front of you. With nothing in reach, it opens the satchel.
let heldSince = 0;
function act() {
  if (scenes.dialog.open) return scenes.confirm();
  if (post.dialog.open) return post.confirm();
  if (notebook.cardDialog.open) return notebook.cardDialog.close();
  if (arrival.running && !satchel.isOpen) return arrival.act();
  if (passage.state.shot && !arrival.running) return passage.state.at > 2 && passage.finish();
  const reading = dialogs.find((d) => d.open);
  if (reading) return reading.close();
  if (viewfinder.isRaised) return viewfinder.shoot();
  if (satchel.isOpen) return satchel.confirm();
  if (narrative.dismiss()) return;
  if (foot.state.seated) {
    audio.cue('stand');
    return foot.standUp();
  }
  const extra = extraAction();
  if (extra) return extra.run();
  if (room.state.active ? home.use(room.touched, labelAt()) : narrative.use()) return;
  heldSince = performance.now();
  satchel.open();
}

// A telephone gives its whole screen to the game, lying on its side, and stays awake
function takeTheScreen() {
  if (!PHONE) return;
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
  const wake = () => document.hidden || navigator.wakeLock?.request('screen').catch(() => {});
  wake();
  document.addEventListener('visibilitychange', wake); // it is lost behind another application
}

function handleStartGame() {
  if (over) return take.book(centreOf($('start-btn')));
  if (gameStarted) return;
  gameStarted = true;
  takeTheScreen();
  view.render();
  cover.hold();
  document.body.dataset.mode = saved ? 'drive' : 'crossing';
  weather.restore(saved?.weather,narrative.day.weather);
  seasons.update(0); // who is at home, before you walk in
  if (saved) {
    const {xyz,yaw,windowOpen,wipersMode} = saved.car;
    car.state.position.fromArray(xyz);
    Object.assign(car.state,{yaw,windowOpen,wipersMode});
    car.root.position.copy(car.state.position);
    if (saved.cockpit !== (cameraRig.getMode() === 'cockpit')) cameraRig.toggleMode();
    if (saved.walker) {
      foot.enterFromCar(car.state);
      if (saved.walker.door) rooms.enter(saved.walker.door,foot);
      foot.state.position.fromArray(saved.walker.xyz);
      foot.state.yaw = foot.state.camYaw = saved.walker.yaw;
    } else if (saved.back) room.enter(saved.lying);
  }
  if (narrative.knows('spot_traffic')) traffic.wander();
  audio.start();
  if (!saved) arrival.begin();
  checkpoint();
  $('title-screen').classList.add('gone');
  audio.cue('start');
}

// Behind the shoulder of whoever looks at the cover
const shoulder = car.state.yaw + 1.15;
weather.show('golden', new THREE.Vector3(Math.sin(shoulder), 0.42, Math.cos(shoulder)).normalize());
const cover = createCover(renderer, board);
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
  if (!gameStarted || isReading() || passage.state.shot || home.dozing || hands.using === 'touch') return;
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
  if (!gameStarted && !isReading()) {
    if (key === 'escape') {
      e.preventDefault();
      return back(true);
    }
    if (e.target.closest('button')) return;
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
  const shortcut = pause.shortcut(key);
  if (shortcut && !isReading() && !satchel.isOpen && !passage.state.shot && !home.dozing && !room.held) {
    if (e.repeat || (viewfinder.isRaised && shortcut !== 'photo')) return;
    e.preventDefault();
    if (shortcut === 'photo' && viewfinder.isRaised) return viewfinder.lower();
    if (foot.state.active && ['horn','seat','leave','flash','radio'].includes(shortcut)) {
      if (shortcut === 'leave' && !foot.state.room && foot.state.position.distanceTo(car.state.position) < 4) foot.exitToCar();
      return;
    }
    take[shortcut]({x:innerWidth/2,y:innerHeight/2});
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
  if (reading === pause.dialog && !menu) pause.back();
  else if (reading) reading.close();
  else if (satchel.isOpen) satchel.close();
  else if (viewfinder.isRaised) viewfinder.lower();
  else if (menu && arrival.running) arrival.skip();
  else if (narrative.part()) return;
  else if (room.held) room.drop(room.held.wasAt);
  else if (room.state.lying && !home.dozing) room.lie(false);
  else if (menu && !gameStarted) pause.open(narrative.day.title, 'settings');
  else if (menu && !passage.state.shot && !over) pause.open(narrative.day.title);
}
// Nothing open and nothing to choose from: sticks and arrows move you
const free = () => gameStarted && !isReading() && !satchel.isOpen && !isAsking() && !room.state.active && !passage.state.shot;
let pointed = false; // in the back of the van: by the pointer, or by keys and stick
function choose(dir) {
  if (scenes.dialog.open) scenes.step(dir);
  else if (post.dialog.open) post.step(dir);
  else if (pause.dialog.open) pause.step(dir);
  else if (letter.open) (document.activeElement === $('stay') ? $('advance') : $('stay')).focus();
  else if (satchel.isOpen) satchel.step(dir);
  else if (isAsking()) {
    stepReplies(dir);
    audio.hand('touch');
  }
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
  settings: pause.settings,
  feel: pause.feel,
  walking: () => foot.state.active,
  act() {
    if (!gameStarted && !isReading()) handleStartGame();
    else if (pause.dialog.open || letter.open) document.activeElement.click();
    else act();
  },
  back,
  satchel: () => gameStarted && !isReading() && !passage.state.shot && !home.dozing && !viewfinder.isRaised && (satchel.isOpen ? satchel.close() : satchel.open()),
  seat: () => free() && !foot.state.active && cameraRig.toggleMode(),
  horn: () => free() && !foot.state.active && take.horn(),
  flash: () => free() && !foot.state.active && take.flash(),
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
$('speech').addEventListener('click', () => isAsking() || act()); // between two replies a click does nothing
$('aside').addEventListener('click', act); // only when it waits for you, see .manual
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
let press = null; // the finger or the button that went down last, and may only be a tap
const slid = (e) => Math.hypot(e.clientX - press.x, e.clientY - press.y) >= (e.pointerType === 'touch' ? 12 : 6);
function follow(e) {
  pointed = true;
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  $('touch-name').style.translate = `${e.clientX}px ${e.clientY}px`;
}
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'touch') return follow(e);
  // A finger that slides is driving or looking round: it does not name what it passes over
  if (press?.id !== e.pointerId || !slid(e)) return;
  press = null;
  pointer.set(9, 9);
});
canvas.addEventListener('pointerdown', (e) => {
  follow(e); // a finger lands without moving first
  press = e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
});
canvas.addEventListener('pointerup', (e) => {
  if (press?.id !== e.pointerId) return;
  const still = !slid(e);
  press = null;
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
// Seen from outside, the whole van is the way in. The mirror is the way out.
const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.6, 4.9), shelves.material);
hull.position.set(0, 1.5, 0);
hull.userData.touch = { name: '', act: 'seat' }; // no name, or it would follow your pointer along the road
car.bodyGroup.add(hull);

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
  const name = tr((reach && room.touched?.name) || '');
  if ($('touch-name').textContent !== name) $('touch-name').textContent = name;
  const { x, y } = labelAt();
  $('touch-name').style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
}

function feelDashboard(dt) {
  if (room.state.active) return feelRoom();
  const near = gameStarted && !foot.state.active && !passage.state.shot && !satchel.isOpen && !viewfinder.isRaised && !isReading();
  let hit = null;
  if (near) {
    ray.setFromCamera(pointer, camera);
    hit = ray.intersectObjects(inside() ? car.touchables : [hull], true)[0]?.object;
    while (hit && !hit.userData.touch) hit = hit.parent;
  }
  if (hit !== touched) {
    touched = hit || null;
    $('touch-name').textContent = touched ? tr(touched.userData.touch.name) : '';
    canvas.style.cursor = touched === hull ? 'pointer' : '';
  }
  const k = Math.min(1, dt * 14);
  for (const t of car.touchables) t.scale.setScalar(t.scale.x + ((t === touched ? 1.04 : 1) - t.scale.x) * k);
}

// Focus: metres, strength, most blur in front, most blur behind
const touchedAt = new THREE.Vector3();
const ahead = new THREE.Vector3();
function lookAtWhatMatters() {
  if (viewfinder.isRaised) view.focus(view.autofocus(), 45, 9, 4);
  else if (arrival.running) view.focus(camera.position.distanceTo(getPlayerPosition()), 60, passage.crossing.aboard ? 0 : 1.4, 0.2);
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
const CUT = new Set(['title', 'cockpit', 'room', 'hill', 'sea', 'arrive', 'indoors']); // nobody can walk into these, or out of them
let shot = 'title';
let walked = 1; // 0 to 1
function changeShot() {
  const next = !gameStarted ? 'title' : passage.state.shot || (room.state.active && 'room') || (foot.state.room && 'indoors') || (foot.state.seated ? 'seat' : foot.state.active ? 'foot' : cameraRig.getMode());
  if (next === shot) return;
  walked = calm || [shot, next].some((s) => CUT.has(s)) ? 1 : 0;
  const opening = shot === 'title';
  shot = next;
  if (next === 'cockpit' && hands.using !== 'pad') narrative.once('dash', () =>
    narrative.aside(t('Sur le tableau de bord, touche la carte, le volant ou la manivelle.', 'Try the map, the wheel or the window handle on the dashboard.')));
  if (next === 'exterior' || next === 'cockpit') setTimeout(() => !input.y && !foot.state.active && Math.abs(car.state.speed) < 1 && narrative.once('drive', () => narrative.aside(ASIDES.drive[hands.using])), 2500);
  if (next === 'exterior' || next === 'cockpit') cameraRig.settle(); // from the everyday shot, then the picture composes itself
  if (opening) { // the cover fades by itself, straight onto the place where you are
    camera.clearViewOffset();
    resize(); // the camera has the whole screen again
    return;
  }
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
  walked = Math.min(1, walked + dt / 1.3);
  const k = THREE.MathUtils.smootherstep(walked, 0, 1);
  camera.position.lerpVectors(left.position.clone().add(getPlayerPosition()), camera.position, k);
  camera.quaternion.slerpQuaternions(left.quaternion, camera.quaternion.clone(), k);
  camera.fov = THREE.MathUtils.lerp(left.fov, camera.fov, k);
  camera.updateProjectionMatrix();
}

// Now and then the van goes down into a hole and the camera with it, once: a puddle on the road, anything on the moor. On foot the gusts that cross the grass push it, once the wind is up. The rest of the time it is still.
// In the cab it already moves with the body. In parts of the height of the picture, so that a long lens shakes no more than a wide one.
const TREMBLE = { hole: 0.0035, wind: 0.007 };
let smooth = 60; // metres before the next hole that counts
let knock = 0;
let since = 9; // seconds after it
function tremble(dt) {
  const { speed, onRoad, yaw, position: { x, z } } = car.state;
  const pace = foot.state.active ? 0 : Math.abs(speed) / 15.8;
  since += dt;
  smooth -= pace * 15.8 * dt;
  if (smooth < 0 && pace > 0.3 && (!onRoad || world.puddleAt(x - Math.sin(yaw) * 1.4, z - Math.cos(yaw) * 1.4))) {
    smooth = (onRoad ? 90 : 30) * (1 + 1.6 * Math.random());
    knock = pace * (onRoad ? 1 : 1.6) * (0.5 + 0.5 * Math.random());
    since = 0;
  }
  if (calm || !pause.settings.shake || inside() || passage.state.shot || foot.state.room) return;
  const tall = 2 * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360);
  const dip = knock * TREMBLE.hole * tall * Math.exp(-since * 5) * Math.sin(since * 14);
  const gust = foot.state.active ? Math.max(0, weather.current.wind - 0.3) * gustAt(camera.position.x, camera.position.z) * TREMBLE.wind * tall : 0;
  camera.rotateX(dip + gust * 0.6 * Math.sin(elapsed * 3.1) * Math.sin(elapsed * 1.3));
  camera.rotateY(gust * Math.sin(elapsed * 2.3) * Math.sin(elapsed * 0.9 + 1));
}

// On a telephone people are small, and with too few pixels they lose their faces. At the wheel there is no face to look at and everything moves: there it gets fewer pixels, and a pace of its own.
const travelling = () => PHONE && (shot === 'exterior' || shot === 'cockpit') && !viewfinder.isRaised;
let onTheWay = false;
const COARSE = matchMedia('(pointer: coarse)').matches; // a tablet has small pixels and a small card
const most = () => Math.min(devicePixelRatio, PHONE ? (onTheWay ? 1.5 : 2) : COARSE ? 1.25 : 1.5);
const least = () => (PHONE ? (onTheWay ? 0.8 : 1) : 0.7);
// Pixels of the world to a CSS pixel, on a canvas that has most. Three quarters pass for all of them under the grain, but never less than one: where pixels are large, it would show.
const dense = () => Math.max(most() * 0.75, Math.min(most(), 1));
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  // Upright on a tablet, the lens opens: every shot was composed for a wide picture
  camera.zoom = camera.userData.zoom = THREE.MathUtils.clamp(camera.aspect / 1.15, 0.52, 1);
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(most());
  renderer.setSize(window.innerWidth, window.innerHeight);
  const quality = pause.settings.quality;
  view.resize(quality === 'high' ? 1 : quality === 'low' ? least() / most() : dense() * (pace?.share ?? 1) / most(), onTheWay ? 2 : 4);
}
window.addEventListener('resize', resize);
resize(); // it may have changed during the loading

// A telephone takes the graphics card back from a page it has hidden for long. What was on it is gone, see letGo() in paint.js: the page starts again, and so does the game, where it was saved.
if (PHONE) canvas.addEventListener('webglcontextlost', () => {
  const again = () => document.hidden || location.reload();
  if (gameStarted) again();
  document.addEventListener('visibilitychange', again);
});

// 4. Main Animation Loop
const clock = new THREE.Clock();
let elapsed = 0;
let painted = 0; // when the last picture was
let lookTimer = -2.6; // the place first, then its name
let missing = Infinity; // things the ring still leaves out
let place = null;
let here = null;
let placeSince = -99;
const PARKED = { handbrake: true };
const cows = props.animals.cast.filter((a) => a.who?.startsWith('vache'));
let flow = 1; // the world nearly stops while you rummage in the satchel
let going = 1; // and you stop while you read. Both ease, or the road would jerk.

function animate(now = 0) {
  requestAnimationFrame(animate);
  const reading = gameStarted && isReading();
  if (now - painted < Math.max(pace?.hold ?? 0, reading ? 30 : 0)) return; // behind a paper the world hardly moves: thirty pictures a second, for the battery
  painted = now;
  const frame = clock.getDelta();
  if (!CAST.length) {
    beat ||= beatOf(beats);
    pace = paces[+onTheWay] ||= createPace(beat, least() / dense(), resize, PHONE);
    if (gameStarted && !reading) pace.feel(frame); // the title costs more than the island
  }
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
  if (travelling() !== onTheWay) {
    onTheWay = !onTheWay;
    pace = paces[+onTheWay];
    resize();
  }
  let hurry = foot.state.seated || (room.state.active && room.state.lying) ? 8 : 1; // time runs faster sitting down
  const standing = props.people.filter((p) => p.mesh.visible);
  if (gameStarted && going > 0.02) {
    if (passage.state.shot) {
      car.update(mine, PARKED);
      hurry = passage.update(mine, elapsed);
    } else if (room.state.active) {
      car.update(mine, PARKED);
      car.root.updateMatrixWorld(true);
      room.lookOut(mine);
    } else if (foot.state.active) {
      // Keep car parked gently with handbrake while player explores on foot
      car.update(mine, PARKED);
      foot.update(mine, elapsed, input, car.state, traffic.state, [[sheep.sheepList, 0.75], [standing.filter((p) => p.id !== 'effie').map((p) => p.position), 0.45], [cows, 1.3]]); // she stays in her door
      if (rooms.active) rooms.frame(camera, foot.state, mine);
    } else {
      car.update(mine, parked ? PARKED : input, [[sheep.sheepList, 0.75], [standing.map((p) => p.position), 0.45], [props.animals.roy.indoors ? [] : [props.animals.roy], 0.45], [cows, 1.3]], traffic.state);
      if (parked && Math.abs(car.state.speed) < 0.5) {
        car.state.speed = 0;
        satchel.close(); // it may be open again, with the things of the van in it
        parked();
        parked = null;
      } else cameraRig.update(mine);
    }
    if (car.state.bump) audio.hand('books',{gain:0.22 + car.state.bump * 0.65, rate:0.65});
    walkOver(Math.min(frame, 0.05));
    tremble(mine);
  } else if (!gameStarted) {
    // Title: the car waits on the pier road, under the hill
    const back = car.state.yaw + 0.62 + Math.sin(elapsed * 0.05) * 0.09;
    const cx = car.state.position.x + Math.sin(back) * 24.5;
    const cz = car.state.position.z + Math.cos(back) * 24.5;
    camera.position.set(cx, Math.max(world.getTerrainHeight(cx, cz) + 1.6, car.state.position.y + 2.7), cz);
    camera.lookAt(car.state.position.x - Math.cos(back) * 2.6, car.state.position.y + 3.3, car.state.position.z + Math.sin(back) * 2.6);
    cover.frame(camera);
  }

  viewfinder.update(frame);

  const activePos = onIsland();

  weather.update(
    mine * hurry,
    activePos,
    inside() ? 'cockpit' : 'exterior',
    car.state.wipersMode,
    car.state.wiperSwipeTriggered,
    { stage: journal.stage, resting: gameStarted && (foot.state.seated || (room.state.active && room.state.lying)), evening: gameStarted && !passage.state.shot && wonders.evening }
  );
  car.followWeather(weather.current.rain, weather.current.darkness, weather.current.sunDir);
  car.showRoom(inside(), room.state.active);
  car.sit(camera.position, !inside() && !foot.state.active && !car.state.asleep);
  room.update(dt, elapsed, weather.current, inside());
  home.update(mine);
  if (gameStarted) arrival.update(mine, elapsed);
  if (gameStarted && !isReading()) seasons.update(mine);

  skyAndWater.update(dt, elapsed, camera.position, weather.current.wind);
  particles.update(dt, elapsed, weather.current, car.state);
  tracks.update(elapsed, car.state, foot.state);
  wind.uPress.value[0].set(car.state.position.x, car.state.position.z, 2.6, 0);
  wind.uVans.value[0].set(car.state.position.x, car.state.position.z, Math.sin(car.state.yaw), Math.cos(car.state.yaw));
  wind.uPress.value[1].set(foot.state.position.x, foot.state.position.z, foot.state.active ? 0.9 : 0, 0);
  if (gameStarted && !isReading()) wonders.update(mine);
  props.update(dt, elapsed, weather.current.wind, weather.current.darkness, camera, activePos, car.state);
  if (gameStarted && !isReading()) roy.update(mine);
  roof.update(mine, weather.current.wind);
  finds.update(elapsed);
  rooms.update(dt, foot.state.position, narrative.speaker);
  rooms.light(weather.current, sunLight, hemiLight, props.lighthouse.userData.light, elapsed);

  // Local blue utility van interacting politely at Passing Places!
  traffic.update(mine, car.state, weather.current.darkness, {
    onSpotted: () => {
      if (gameStarted) narrative.once('spot_traffic', () => narrative.announce(ASIDES.traffic));
    },
    onThanks: () => {
      if (!gameStarted) return;
      audio.playFriendlyTap();
      narrative.announce(ASIDES.wave);
    },
    onLevel: () => gameStarted && car.wave(), // your turn
    onAnswer: () => audio.playFriendlyTap(1),
  }, {
    you: { position: activePos, walker: foot.state.active && !foot.state.room ? foot.state.position : null, driving: !foot.state.active && !room.state.active },
    camera, flock: sheep.sheepList,
    home: berth(journal, weather.current, activePos.distanceTo(rooms.rooms.attente.door)),
  });
  // His cap dries at Rhona's while his van is outside, and nobody sorts the post in the waiting room at night
  rooms.out[traffic.state.parked === 'baie' ? 'delete' : 'add']('casquette');
  rooms.out[weather.current.darkness > 0.92 ? 'add' : 'delete']('facteur-de-dos');

  sheep.update(mine, activePos, camera, () => {
    if (gameStarted) narrative.once('first_sheep', () => narrative.announce(ASIDES.sheep));
  }, [car.state, traffic.state]);

  audio.update(dt, elapsed, car.state, weather.current, inside() ? 'cockpit' : 'exterior', foot.state, world.getTerrainHeight(activePos.x, activePos.z), { place: here?.id, room: rooms.active, person: narrative.speaker, reading: isReading() || home.dozing, rummaging: satchel.isOpen, traffic: traffic.state, radio: radio.heard });
  if (gameStarted) radio.update(dt, { inside: inside(), busy: !!narrative.speaker || isReading() || home.dozing });
  if (gameStarted) {
    if (input.y || satchel.isOpen || foot.state.active) lookTimer = Math.max(lookTimer, 0); // you did not wait for the name
    lookTimer += dt;
    if (lookTimer >= 0.12) {
      const sinceLook = lookTimer;
      lookTimer = 0;
      here = currentPlace();
      if (here && here !== place && elapsed - placeSince > 8 && !arrival.running) {
        place = here;
        placeSince = elapsed;
        narrative.arrive(place);
      }
      home.tick();
      const left = withheld().length;
      if (left < missing && missing < Infinity) $('satchel').classList.add('noted'); // something has joined it
      missing = left;
      for (const card of fileCards(here?.id)) {
        $('satchel').classList.add('noted');
        narrative.announce(t('Boîte à fiches, ', 'Card box, ') + card.name + '.');
      }
      if (!isReading() && !satchel.isOpen && !viewfinder.isRaised && !passage.state.shot) {
        if (!room.state.active) narrative.look(activePos, foot, car.state, sit);
        const special = extraAction();
        thoughts.update(sinceLook, !special && !narrative.busy);
        const action = special || (narrative.action?.run && foot.state.active && !foot.state.seated && narrative.action);
        $('extra').hidden = !action || room.state.active;
        $('mark').classList.toggle('covered', !!special);
        if (action) $('extra').lastChild.textContent = tr(action.name);
        if (!foot.state.active && Math.abs(car.state.speed) < 0.5 && !$('speech').classList.contains('shown')) {
          if (journal.stage === 'april' && needsLetter() && lastLetter !== narrative.day) readLetter();
          else remind();
        }
      }
      if (watched && !foot.state.seated) {
        watched = false;
        narrative.beach();
      }
      if (!over) document.body.dataset.mode = arrival.running ? 'crossing' : passage.state.shot ? 'passage' : room.state.active ? 'room' : foot.state.seated ? 'seat' : foot.state.active ? 'foot' : cameraRig.getMode() === 'cockpit' ? 'cab' : 'drive';
    }
    narrative.placeMark(camera);
  }
  feelDashboard(dt);

  view.setMood(weather.current, weather.wet, room.state.active ? 2.8 : 2.4);
  lookAtWhatMatters();
  foot.walker.visible = foot.state.active && !foot.state.close && !viewfinder.isRaised; // you are the one holding the camera
  leaveOut();
  if (!foot.state.room) puddles(camera, [...(inside() ? [] : [car.root]), traffic.root, foot.walker, props.animals.roy.mesh, ...props.people.map((p) => p.mesh)]);
  view.render(dt);
  if (!gameStarted) cover.render(dt);
}

// Handle for the browser console
if (import.meta.env.DEV) window.hs = { cover, arrival, roof, radio, journal, checkpoint:saveNow, scenes, post, pause, roy, seasons, map, act, viewfinder, cut: () => (walked = 1), room, home, passage, hands, input, narrative, take, audio, view, car, foot, weather, world, renderer, camera, cameraRig, finds, props, placeAt, notebook, cards, satchel, scene, names, sheep, traffic, tracks, splashes, rooms, wonders };

animate();
