import * as THREE from 'three';
import { ARRIVAL } from '../story.js';
import { say as t } from '../language.js';
import { artUrl, createCutout } from '../world/paint.js';
import { calm } from '../world/acting.js';
import { isTalking, hurry } from '../ui/speech.js';
import { painted } from '../ui/painted.js';
import { $, el, show } from '../ui/dom.js';

// How the game begins: the letter at the rail, the woman who sells the tickets, the island, fifteen metres of pier with a suitcase,
// and the first book, chosen in the back of the van. The camera of the crossing is in render/passage.js.
const FOREVER = 1e8; // milliseconds: on the boat nothing you read goes away by itself
const LANDING = 13; // metres from the van
const WALK = 9; // seconds on the pier before the boat has gone

export function createArrival({ scene, world, props, car, foot, room, passage, narrative, notebook, finds, satchel, audio, weather, journal, checkpoint, hands, leaveVan }) {
  const iain = props.people.find((p) => p.id === 'iain');
  const quay = iain.position.clone(); // where he stands the rest of the time
  const { crossing } = passage;
  const sheet = el('article', { id: 'held', ariaLive: 'polite' });
  const title = el('div', { id: 'opening', ariaHidden: true });
  const pass = el('button', { id: 'pass', type: 'button', tabIndex: -1, textContent: ARRIVAL.skip, onclick: skip });
  document.body.append(sheet, title, pass);
  const ferry = createCutout('ferry', 11);
  ferry.visible = ferry.castShadow = false;
  scene.add(ferry);

  const out = new THREE.Vector3().subVectors(props.gangway, props.start.position).setY(0).normalize();
  const side = new THREE.Vector3(out.z, 0, -out.x);
  const at = (a, b, on = new THREE.Vector3()) => {
    on.copy(props.start.position).addScaledVector(out, a).addScaledVector(side, b);
    return on.setY(world.standAt(on.x, on.z));
  };

  let beats = []; // what is still to come on the boat
  let wait = 0; // seconds before the next one comes by itself. Infinity: it is up to you.
  let engine = null;
  let roar = 0; // how much of what you say it covers
  let ashore = -1; // seconds since you stepped off
  let written = false;
  let pending = null; // the answers you have not given yet: put the ring away and it comes back

  /* ---------- On the water ---------- */
  function page(i) {
    return () => {
      audio.hand(i ? 'page' : 'map');
      sheet.replaceChildren(el('p', { textContent: ARRIVAL.letter[i] }), el('small', { textContent: `${i + 1}` }));
      sheet.classList.remove('turned');
      void sheet.offsetWidth;
      show(sheet, true);
      sheet.classList.toggle('turned', i > 0);
      narrative.history('Ishbel', ARRIVAL.letter[i]);
      return Infinity;
    };
  }
  const speaks = (text, frame = 'passeuse-parle', portrait = 'passeuse') => () => {
    show($('aside'), false);
    crossing.frame = frame;
    narrative.say(text, ARRIVAL.name, `portrait-${portrait}`, FOREVER);
    return Infinity;
  };
  // Two answers, held out like everything else in the game
  const answers = ([one, two], then) => () => {
    show($('speech'), false);
    crossing.frame = 'passeuse-ecoute';
    const give = (text) => ({ name: text, run: () => { pending = null; narrative.chose(text); then?.(text); next(); } });
    pending = () => satchel.open([{ art: 'van-fiches', ...give(one) }, { art: 'livre-phares', ...give(two) }]);
    pending();
    return Infinity;
  };
  // What you say, by hand on the water. drowned: the engine takes the end of it.
  function mine(text, drowned) {
    const words = $('aside');
    words.replaceChildren(...[...text].map((letter, i, all) => {
      const node = el('span', { textContent: letter });
      node.style.setProperty('--i', i);
      node.style.setProperty('--left', drowned ? Math.max(0, 1 - (i / all.length) * 1.7).toFixed(2) : 1);
      return node;
    }));
    words.classList.toggle('drowned', !!drowned);
    words.classList.remove('manual');
    show(words, true);
  }
  const asks = (text) => () => {
    show($('speech'), false);
    crossing.frame = 'passeuse-ecoute';
    mine(text);
    narrative.chose(text);
    return 1.9;
  };
  function hands_over() {
    const ticket = finds.items.find((f) => f.id === 'billet');
    crossing.frame = 'passeuse-billet';
    show($('speech'), false);
    if (!ticket.found) {
      finds.take(ticket);
      notebook.add({ type: 'find', item: ticket });
      audio.cue('find');
      notebook.showCard(ticket, { x: innerWidth * 0.6, y: innerHeight * 0.5 });
    }
    return 0.7; // time stands still while you look at it
  }
  const near = (metres) => () => { crossing.near = metres / 625; return 0; };

  const SCRIPT = [
    () => 2.6,
    near(560), page(0), near(500), page(1), near(440), page(2),
    () => { show(sheet, false); audio.hand('fold'); crossing.wanted = true; crossing.frame = 'passeuse'; return 1.9; },
    near(380), speaks(ARRIVAL.greet), answers(ARRIVAL.why), near(320), speaks(ARRIVAL.ishbel), near(290), speaks(ARRIVAL.read, 'passeuse', 'passeuse-2'),
    answers(ARRIVAL.aloud, (text) => { roar = 1; mine(text, true); }),
    () => 2.5,
    () => { roar = 0; return 0.5; },
    near(250), speaks(ARRIVAL.good, 'passeuse-parle-2', 'passeuse-2'), asks(ARRIVAL.who), speaks(ARRIVAL.mother), hands_over,
    () => { show($('speech'), false); crossing.wanted = false; weather.toward('golden'); return 1.6; },
    // The hills, the village with its one window, then the pier. The title is written while it comes.
    near(0), () => 6,
    () => { title.innerHTML = painted('ui-titre', false); show(title, true); audio.cue('title'); written = true; return 6.5; },
    () => { show(title, false); return Infinity; },
  ];

  function next() {
    wait = 0;
    while (beats.length && wait === 0) wait = beats.shift()();
  }
  function begin() {
    journal.arrival = 'boat';
    car.state.asleep = true; // nobody at the wheel yet
    beats = [...SCRIPT];
    wait = 0;
    placeIain(true);
    passage.arrive();
    engine = audio.mixer.play('van/idle', { bus: 'van', loop: true, gain: 0, rate: 0.42, tone: 420 });
  }
  // The one key: the end of the sentence, or the next one
  function act() {
    if ($('speech').matches('.shown') && isTalking()) return hurry();
    if (pending) pending();
    else if (wait === Infinity && beats.length) next();
  }
  function skip() {
    if (passage.state.shot !== 'arrive') return;
    satchel.close();
    pending = null;
    const ticket = finds.items.find((f) => f.id === 'billet');
    if (!ticket.found) {
      finds.take(ticket);
      notebook.add({ type: 'find', item: ticket });
    }
    weather.show('golden');
    if (!written) audio.cue('title');
    land();
  }

  /* ---------- The pier ---------- */
  // While you are arriving he waits by the van, not further up the road
  function placeIain(here) {
    at(1.2, 3.2, iain.position);
    if (!here) iain.position.copy(quay);
    iain.mesh.position.copy(iain.position);
  }
  function land() {
    for (const node of [sheet, title, $('speech'), $('aside')]) show(node, false);
    beats = [];
    wait = Infinity;
    passage.end();
    car.state.asleep = false;
    journal.arrival = 'pier';
    foot.land(at(LANDING, 0.4), Math.atan2(out.x, out.z));
    foot.state.laden = true;
    ashore = 0;
    audio.mixer.play('step/plank', { gain: 0.4 });
    checkpoint(true);
  }
  function sail(dt) {
    ashore += dt;
    const far = 16 + ashore * 1.2 + ashore * ashore * 0.16; // metres from the end of the pier
    ferry.visible = far < 420;
    ferry.position.copy(props.gangway).addScaledVector(out, far).addScaledVector(side, far * 0.55).setY(-1.1 + (calm ? 0 : Math.sin(ashore * 0.9) * 0.12));
    if (ashore - dt < 1.2 && ashore >= 1.2) audio.mixer.play('van/horn', { bus: 'far', gain: 0.5, rate: 0.36, tone: 900 });
    if (ashore - dt < 2 && ashore >= 2 && !foot.state.moving) narrative.once('walk', () => narrative.aside(ARRIVAL.walk[hands()]));
    if (ashore > WALK && !narrative.busy && foot.state.active && !foot.state.room) narrative.once('boat_left', () => narrative.think(ARRIVAL.left));
  }

  /* ---------- The back of the van ---------- */
  function openVan() {
    journal.arrival = 'van';
    foot.state.laden = false;
    for (const node of [$('speech'), $('aside'), $('thought'), $('mark')]) show(node, false);
    foot.exitToCar();
    room.switchBulb(false);
    room.enter();
    room.light(false);
    room.rename('shelf', ARRIVAL.pick);
    setTimeout(() => { room.switchBulb(true); audio.hand('switch'); }, 700);
    setTimeout(() => { room.setCase(true); audio.hand('lie'); }, 1500);
    setTimeout(() => { if (choosing() && room.state.active) narrative.answer(narrative.day.start); }, 2900);
    // Once you have read it, you look up at the shelves
    setTimeout(() => {
      if (!choosing() || !room.state.active || room.touched || satchel.isOpen || document.querySelector('dialog[open]')) return;
      room.reach('shelf');
      setTimeout(() => room.touched?.id !== 'shelf' && narrative.aside(ARRIVAL.pick), 200); // under a pointer the name does not stay
    }, 7500);
  }
  // On the shelf in the van, while he waits outside: his book, then back to him with it
  const choosing = () => journal.arrival === 'van' && !iain.lent;
  const pick = () => narrative.choose(() => { room.rename('shelf', null); leaveVan(); });

  function restore() {
    if (journal.arrival === 'boat') return;
    const early = ['pier', 'keys'].includes(journal.arrival);
    foot.state.laden = early;
    room.setCase(!early);
    if (journal.arrival) placeIain(true);
    if (choosing()) room.rename('shelf', ARRIVAL.pick);
  }

  function update(dt, clock) {
    const boat = passage.state.shot === 'arrive';
    if (engine && audio.mixer.on) {
      const [gain, pitch] = boat ? [0.5 + roar * 0.75, 0.42 + roar * 0.07] : [0, 0.36];
      audio.mixer.glide(engine.gain, gain, boat ? 0.5 : 3);
      audio.mixer.glide(engine.rate, pitch, 0.6);
      if (!boat && ashore > 12) engine = engine.stop(1) ?? null;
    }
    if (boat) {
      if (wait !== Infinity && (wait -= dt) <= 0) next();
      if (!beats.length && written && crossing.left < 0.012) land();
    }
    if (ashore >= 0) sail(dt);
    if (journal.arrival === 'van' && iain.lent) journal.arrival = 'met';
    // Once you have driven off he goes back to where he always stands
    if (journal.arrival === 'met' && Math.hypot(car.state.position.x - quay.x, car.state.position.z - quay.z) > 90) {
      journal.arrival = null;
      ashore = -1;
      ferry.visible = false;
      placeIain(false);
    }
  }

  return { begin, act, skip, update, restore, openVan, pick, get choosing() { return choosing(); }, get running() { return passage.state.shot === 'arrive'; }, get beats() { return beats.length; } };
}
