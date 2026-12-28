import * as THREE from 'three';
import { artUrl } from '../world/paint.js';
import { ASIDES, BEACH, INSIDE, KNOCKS, LOOKS, LOST, NOTES, ROUNDS, VILLAGERS, visit } from '../story.js';
import { $, el, show } from '../ui/dom.js';
import { hurry, isTalking } from '../ui/speech.js';

const SIGN = { postbox: 'signe-lettre', weather: 'signe-releve', lighthouse: 'signe-registre' };
const TEACH = 3; // the key is shown under the first marks, then you know it

// Voices, handwritten asides, and the paper mark that floats over whatever is in reach
export function createNarrative(props, finds, notebook, names, cards, satchel, audio, sky, rooms, foot, onRound) {
  const { landmarks, people } = props;
  const mark = $('mark');
  const triggered = new Set();
  const timers = {};
  let speaker = null; // who is talking to your face
  let used = 0;
  let here = null; // the place you last walked or drove into
  const lost = LOST.map((l) => ({ ...l, state: 'there', ...props.outside.lost[l.id] })); // there, carried, back
  const looks = Object.entries(LOOKS).map(([id, text]) => ({ id, text, seen: false, ...props.outside.looks[id] }));
  const villagers = VILLAGERS.map((v) => ({ ...v, said: 0, met: -1, asked: new Set(), position: null }));
  const doors = Object.entries(rooms.rooms).map(([id, room]) => ({ id, position: room.door, knocked: false }));
  const steps = props.shut.map((h, i) => { // the doorsteps of those who are away
    const off = h.d / 2 + (h.porch ? 2.5 : 0.9);
    const [x, z] = [h.x - Math.sin(h.turn) * off, h.z - Math.cos(h.turn) * off];
    return { position: new THREE.Vector3(x, h.y, z), text: KNOCKS[i % KNOCKS.length], knocked: false };
  });
  const calls = []; // Ishbel's notes wait until you are back in the van and nobody is talking
  let round = 0;
  const complete = () => people.every((p) => p.served);

  function fade(id, node, ms) {
    show(node, true);
    clearTimeout(timers[id]);
    timers[id] = setTimeout(() => show(node, false), ms);
  }

  function aside(text, ms = 4200) {
    $('aside').textContent = text;
    fade('aside', $('aside'), ms);
  }

  // Screen readers still get the cues carried by gestures, pencil sounds and the map.
  function announce(text) {
    $('status').textContent = text;
  }

  // {id} in a line is a place name. Hearing it is how you learn it.
  function spoken(text) {
    return text.split(/\{(\w+)\}/).map((part, i) => {
      if (i % 2 === 0) return part;
      if (names.learn(part)) learned(part);
      return el('em', { textContent: names.local(part) });
    });
  }

  // Once the name has been said, not before: speech.js has given its word a moment to appear
  function learned(id) {
    setTimeout(() => {
      const said = parseFloat($('words').querySelector('em')?.style.getPropertyValue('--t')) * 1000 || 0;
      setTimeout(() => {
        $('satchel').classList.add('noted');
        announce(`Carte de Lossay, nouveau nom, ${names.local(id)}.`);
      }, said + 900);
    });
  }
  $('satchel').addEventListener('animationend', () => $('satchel').classList.remove('noted'));

  function say(text, name, portrait, ms = 3500 + text.length * 48) {
    const box = $('speech');
    const held = box.classList.contains('shown') && box.classList.contains('written') === !portrait;
    $('speaker').textContent = name;
    $('words').replaceChildren(...spoken(text));
    if (!portrait) speaker = null; // or her card would leave with the last person you walked away from
    box.classList.toggle('written', !portrait); // Ishbel is only a voice on cards
    box.classList.toggle('teach', !!portrait && used < TEACH);
    if (portrait) $('portrait').src = artUrl(portrait);
    // The next line is written on the paper already in front of you
    if (!held) {
      show(box, false);
      void box.offsetWidth; // restart the entrance
    }
    fade('speech', box, ms);
  }

  function answer(text) {
    audio.cue('note');
    say(text, 'Ishbel');
  }
  // A note is about a place, and waits for your next visit if you have left it. No place: it can wait.
  const start = () => calls.unshift({ text: ROUNDS[round].start });

  function once(id, fn) {
    if (triggered.has(id)) return;
    triggered.add(id);
    fn();
  }

  function write(place) {
    const node = $('place');
    show(node, false);
    node.replaceChildren(el('span', { textContent: names.of(place) }));
    node.classList.toggle('printed', !names.knows(place.id));
    void node.offsetWidth; // write it again from the left
    fade('place', node, 4600);
  }

  function arrive(place) {
    here = place;
    write(place);
    audio.cue(`arrive:${place.id}`);
    if (NOTES.places[place.id]) once(`place_${place.id}`, () => calls.push({ text: NOTES.places[place.id], place }));
  }

  function note(id, { title, body }) {
    once(`note_${id}`, () => {
      notebook.add({ type: 'note', title, body });
      $('satchel').classList.add('noted');
      announce(`Carnet, ${title}.`);
    });
  }

  function advance() {
    if (!complete() || !ROUNDS[round + 1]) return;
    round++;
    for (const p of people) {
      p.served = false;
      p.said = 0;
    }
    speaker = null;
    rooms.round = round;
    onRound(round);
    for (const l of looks) l.seen &&= l.id !== 'cabane'; // Catriona goes there every morning
    show($('speech'), false);
    note(ROUNDS[round].date, ROUNDS[round]);
    answer(ROUNDS[round].start);
  }

  function pickUp(find) {
    finds.take(find);
    notebook.add({ type: 'find', item: find });
    audio.cue('find');
    notebook.showCard(find, { x: markAt.x, y: markAt.y });
  }

  function finish(lm) {
    lm.done = true;
    audio.cue(`read:${lm.id}`);
    note(lm.id, lm);
    notebook.open(markAt); // what you have just read, in your own hand
  }

  // What a "sometimes" line can wait for: the weather, somebody you have seen, a book you have left somewhere
  const now = () => [sky.rain > 0.5 && 'rain', sky.darkness > 0.75 && 'dusk', ...people.filter((p) => p.lent).flatMap((p) => [p.id, p.lent])];

  // The usual lines in turn, and between two of them one that is only true today
  function nextLine(p, lines) {
    if (round > 0) return lines[p.said++ % lines.length];
    const only = p.usual && p.sometimes.find((l) => !triggered.has(l) && now().includes(l.when));
    p.usual = !only;
    if (!only) return lines[p.said++ % lines.length];
    triggered.add(only);
    return only.say;
  }

  // What you look at tells you something, once
  function see(text) {
    audio.hand('touch', { gain: 1.4 });
    if (!foot.state.room) foot.stoop();
    aside(text, 2600 + text.length * 52);
    announce(text);
  }
  function pocket(thing) {
    thing.state = 'carried';
    thing.mesh.visible = false;
    foot.stoop();
    audio.cue('find');
    $('satchel').classList.add('noted');
    aside(thing.found, 2600 + thing.found.length * 52);
    announce(thing.found);
  }
  // Something of theirs in your satchel comes first
  const theirs = (id) => lost.find((l) => l.to === id && l.state === 'carried');
  function giveBack(thing, talk) {
    thing.state = 'back';
    audio.hand('put');
    talk(thing.reply);
  }
  function knock(step) {
    step.knocked = true;
    audio.hand('rap');
    setTimeout(() => aside(step.text, 2600 + step.text.length * 52), 900);
  }
  function enter(id) {
    if (rooms.active) return; // the key was pressed twice
    show($('aside'), false);
    speaker = null;
    show($('speech'), false);
    audio.playHouseDoor(true, id);
    rooms.enter(id, foot);
  }
  function leave() {
    if (!rooms.active) return;
    show($('aside'), false);
    speaker = null;
    show($('speech'), false);
    audio.playHouseDoor(false, rooms.active.id);
    rooms.leave(foot);
  }

  // Somebody you find indoors. A greeting, then whatever you ask, then the rest of their talk.
  function chat(v, position) {
    if (speaker === v && isTalking()) return hurry();
    v.position = position;
    const { greet, asks, lines } = v.rounds[round];
    const talk = (text, smile = false) => {
      say(text, v.name, `portrait-${v.id}${smile ? '-2' : ''}`);
      speaker = v;
    };
    if (v.met !== round) {
      [v.met, v.said] = [round, 0];
      return talk(greet);
    }
    const mine = theirs(v.id);
    if (mine) return giveBack(mine, (text) => talk(text, true));
    const left = asks.filter((q) => !v.asked.has(q));
    const chatter = () => talk(lines[v.said++ % lines.length]);
    if (!left.length) return chatter();
    satchel.open([
      ...left.map((q) => ({ art: q.art, name: q.name, run() { v.asked.add(q); talk(q.reply, q === asks.at(-1)); } })),
      ...(left.length < 3 ? [{ art: 'ui-thermos', name: 'Rester un peu.', run: chatter }] : []),
    ]);
  }

  function meet(p, position = null) {
    if (speaker === p && isTalking()) return hurry(); // let them finish first
    p.inside = position;
    const talk = (text) => {
      // Iain leans in for his stories. The others only show themselves once they have your book.
      say(text, p.name, `portrait-${p.id}${(p.id === 'iain' ? /rocher|lanterne|grand-mère/.test(text) : p.lent) ? '-2' : ''}`);
      if (speaker !== p) audio.cue(`meet:${p.id}`);
      speaker = p;
    };
    const { greet, choices, lines } = visit(p, round);
    if (p.said > 0 && theirs(p.id)) return giveBack(theirs(p.id), talk);
    if (p.served) return talk(nextLine(p, lines));
    const finishVisit = () => {
      p.served = true;
      p.said = 0;
      if (complete()) {
        $('satchel').classList.add('mail');
        if (!ROUNDS[round + 1]) audio.cue('end');
      }
    };
    if (p.said < greet.length) {
      talk(greet[p.said++]);
      if (!choices && p.said === greet.length) finishVisit();
      return;
    }
    satchel.open(choices.map((choice) => ({
      art: choice.art,
      name: choice.name,
      run() {
        if (choice.book) {
          p.lent = choice.book;
          cards.lend(p.id, choice.name, ROUNDS[round].date);
          audio.cue(`lend:${p.id}`);
          note(`slip_${p.id}`, p.slip);
        } else {
          p.favour = choice;
          note(`winter_${p.id}`, { title: p.name, body: choice.memory });
        }
        talk(choice.reply);
        finishVisit();
      },
    })));
  }

  /* ---------- What is in reach ---------- */
  let action = null; // { art, name, at: Vector3, lift, run }, no run means it is too far to touch
  const markAt = new THREE.Vector3();
  let markedAt = null;

  // A room says something else in each round, or the same thing in all of them, or nothing
  const textOf = (l) => (l.text.length === 1 ? (round && l.seen.size ? null : l.text[0]) : l.text[round] === undefined ? l.text.at(-1) : l.text[round]);

  function look(pos, foot, car, sit) {
    const you = foot.state.room ? foot.state.position : pos;
    const dist = (p) => Math.hypot(you.x - p.x, you.z - p.z);
    if (calls.length && !foot.state.active && !$('speech').classList.contains('shown')) {
      const call = calls.shift();
      if (call.place && call.place !== here) triggered.delete(`place_${call.place.id}`);
      else if (call.place || (!complete() && call.text === ROUNDS[round].start)) answer(call.text);
    }
    if (speaker && dist(speaker.inside || speaker.position) > 8) {
      show($('speech'), false);
      speaker = null;
    }
    action = null;
    const { room } = foot.state;
    if (room) {
      const spot = (at, name, art, lift, run, more) => ({ art, name, at, lift, run, ...more });
      const offers = [
        [dist(room.way), 0.75, spot(room.way, ASIDES.out, 'signe-cle', 2.2, leave)],
        ...room.folk.filter((w) => !w.away).map((w) => {
          const v = villagers.find((o) => o.id === w.id);
          const p = v || people.find((o) => o.id === w.id);
          return [dist(w.position), 1.35, spot(w.mesh.position, `Parler à ${p.name}`, 'signe-parole', w.tall + 0.05, () => { foot.goBeside(w.mesh.position); if (v) chat(v, w.position); else meet(p, w.position); }, { person: p })];
        }),
        ...room.looks.filter((l) => !l.seen.has(round) && textOf(l)).map((l) => [dist(l.position) + 0.25, 1.35, spot(l.position, ASIDES.see, 'signe-main', l.lift, () => { const text = textOf(l); l.seen.add(round); see(text); })]),
      ].filter((o) => o[0] < o[1]).sort((a, b) => a[0] - b[0]);
      if (offers.length) action = offers[0][2];
    } else if (foot.state.active && !foot.state.seated) {
      // [how close it is, how close it has to be, what it offers]
      const find = finds.nearest(pos, 2.8);
      const offers = [
        find && [dist(find.position), 2.8, { art: 'signe-main', name: 'Ramasser', at: find.position, lift: 1.6, run: () => pickUp(find) }],
        ...people.map((p) => [dist(p.position), 3.4, { art: 'signe-parole', name: `Parler à ${p.name}`, at: p.position, lift: 1.95, run: () => meet(p), person: p }]),
        ...lost.filter((l) => l.state === 'there' && l.position).map((l) => [dist(l.position), 2.2, { art: 'signe-main', name: ASIDES.take, at: l.position, lift: 1.2, run: () => pocket(l) }]),
        ...looks.filter((l) => !l.seen && l.position).map((l) => [dist(l.position), l.reach || 2.4, { art: 'signe-main', name: ASIDES.see, at: l.position, lift: l.lift, run() { l.seen = true; see(l.text); } }]),
        ...doors.map((d) => {
          const shut = (d.id === 'lampe' && !people.find((p) => p.id === 'effie').lent) || (d.id === 'barrieres' && !people.find((p) => p.id === 'calum').lent);
          if (shut) return d.id === 'lampe' || d.knocked ? null : [dist(d.position), 1.5, { art: 'signe-main', name: ASIDES.knock, at: d.position, lift: 2.2, run: () => knock(Object.assign(d, { text: INSIDE[d.id].shut })) }];
          return [dist(d.position) - 0.6, 1.0, { art: 'signe-cle', name: INSIDE[d.id].enter, at: d.position, lift: 2.2, run: () => enter(d.id) }];
        }),
        ...steps.filter((s) => !s.knocked).map((s) => [dist(s.position), 1.5, { art: 'signe-main', name: ASIDES.knock, at: s.position, lift: 2.1, run: () => knock(s) }]),
        ...landmarks.filter((l) => !l.done).map((l) => [dist(l.position), 5.5, { art: SIGN[l.id], name: l.prompt, at: l.position, lift: 2.2, run: () => finish(l) }]),
        [dist(props.beachSeat.position), props.beachSeat.radius, { art: 'ui-thermos', name: 'S’asseoir face à la mer', at: props.beachSeat.position, lift: 1.1, run: sit }],
        // Measured from the door, not from the middle of the car
        [Math.max(0, dist(car.position) - 1.8), 2, { art: 'signe-cle', name: 'Remonter dans la fourgonnette', at: car.position, lift: 2.9, run: () => foot.exitToCar() }],
      ].filter((o) => o && o[0] < o[1]);
      offers.sort((a, b) => a[0] - b[0]);
      if (offers.length) action = offers[0][2];
    }
    // Errands show from further away, so you know where to stop
    if (!action && !foot.state.seated && !room) {
      const lm = landmarks.find((l) => !l.done && dist(l.position) < 60);
      if (lm) action = { art: SIGN[lm.id], name: lm.prompt, at: lm.position, lift: 2.2 };
    }
    if (action && action.at !== markedAt) {
      markedAt = action.at;
      show(mark, false);
      void mark.offsetWidth; // laid down again over the next thing, it does not jump there
    }
    show(mark, !!action);
    foot.state.company = (!room && action?.person?.position) || null;
    if (action) {
      if (mark.dataset.art !== action.art) {
        mark.dataset.art = action.art;
        mark.querySelector('img').src = artUrl(action.art);
      }
      mark.setAttribute('aria-label', action.name);
      mark.classList.toggle('far', !action.run);
      mark.classList.toggle('talking', !!speaker && speaker === action.person && $('speech').classList.contains('shown'));
      mark.classList.toggle('teach', !!action.run && used < TEACH);
    }

  }

  function placeMark(camera) {
    if (!action) return;
    markAt.copy(action.at);
    markAt.y += action.lift;
    markAt.project(camera);
    const behind = markAt.z > 1;
    const lim = THREE.MathUtils.clamp;
    markAt.x = lim(((markAt.x + 1) / 2) * innerWidth, 60, innerWidth - 60);
    markAt.y = lim(((1 - markAt.y) / 2) * innerHeight, 90, innerHeight - 200);
    mark.style.visibility = behind ? 'hidden' : '';
    mark.style.translate = `${markAt.x.toFixed(1)}px ${markAt.y.toFixed(1)}px`;
  }

  function use() {
    if (!action?.run) return false;
    used++;
    action.run();
    return true;
  }
  mark.addEventListener('click', use);

  return {
    lost, looks,
    // What you have picked up for somebody, in the satchel until you see them
    carried: () => lost.filter((l) => l.state === 'carried').map((l) => ({ art: `objet-${l.id}`, name: l.name.toLowerCase(), run: () => aside(l.found, 2600 + l.found.length * 52) })),
    get speaker() { return isTalking() && speaker ? speaker.id : null; },
    get day() { return ROUNDS[round]; },
    get next() { return ROUNDS[round + 1]; },
    get complete() { return complete(); },
    beach: () => note(`beach_${round}`, BEACH[round]),
    aside, announce, start, advance, answer, once, note, arrive, look, placeMark, use,
  };
}
