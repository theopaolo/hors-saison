import { days, following, season } from './journey.js';
import { reply } from '../ui/post.js';
import { both, join, say as t, tr } from '../language.js';
import * as THREE from 'three';
import { artUrl } from '../world/paint.js';
import { PLACES } from '../world/places.js';
import { ARRIVAL, ASIDES, ATLAS, BEACH, BOOKS, HUTS, INSIDE, KNOCKS, LOOKS, LOST, NOTES, RADIO, ROUNDS, VILLAGERS, visit } from '../story.js';
import { $, el, show } from '../ui/dom.js';
import { hush, isAsking, isTalking, press, utter } from '../ui/speech.js';

const SIGN = { postbox: 'signe-lettre', weather: 'signe-releve', lighthouse: 'signe-registre' };
const TEACH = 3; // the key is shown under the first marks, then you know it

// Voices, handwritten asides, and the paper mark that floats over whatever is in reach
export function createNarrative(props, finds, notebook, names, cards, satchel, audio, sky, rooms, foot, onRound, { journal, scenes, settings, ready, checkpoint, radio, openVan }) {
  const { landmarks, people } = props;
  const mark = $('mark');
  const triggered = new Set();
  const timers = {};
  let speaker = null; // who is talking to your face
  let gestured = false; // what is on their card is something they do, not something they say
  let used = 0;
  let here = null; // the place you last walked or drove into
  let van = null; // where it is parked
  const lost = LOST.map((l) => ({ ...l, state: 'there', ...props.outside.lost[l.id] })); // there, carried, back
  const compass = finds.items.find((f) => f.id === 'compas');
  const looks = [...Object.entries(LOOKS).map(([id, text]) => ({ id, text, ...props.outside.looks[id] })), ...finds.looks].map((l) => ({ ...l, seen: false }));
  if (compass) Object.assign(looks.find((l) => l.id === 'compas-rendu'), { position: compass.position, lift: 0.9, reach: 2.8 });
  const villagers = VILLAGERS.map((v) => ({ ...v, met: -1, asked: new Set(), position: null }));
  for (const p of people) p.asked = new Set();
  const huts = Object.entries(HUTS).map(([id, rounds]) => ({ id, rounds, at: props.outside.huts[id], taken: new Set() })); // taken: in which rounds you had a cake
  const doors = Object.entries(rooms.rooms).map(([id, room]) => ({ id, position: room.door, knocked: false }));
  const steps = props.shut.map((h, i) => { // the doorsteps of those who are away
    const off = h.d / 2 + (h.porch ? 2.5 : 0.9);
    const [x, z] = [h.x - Math.sin(h.turn) * off, h.z - Math.cos(h.turn) * off];
    return { position: new THREE.Vector3(x, h.y, z), text: KNOCKS[i % KNOCKS.length], knocked: false };
  });
  const calls = []; // Ishbel's notes wait until you are back in the van and nobody is talking
  let round = season[journal.stage];
  const day = () => days[journal.stage];
  const calum = people.find(p => p.id === 'calum');
  const [iain, effie] = ['iain', 'effie'].map((id) => people.find((p) => p.id === id));
  const told = (id, when, art) => villagers.some((v) => v.id === id && v.rounds[when].asks.some((q) => q.art === art && v.asked.has(q)));
  const saw = (id) => looks.find((l) => l.id === id).seen;
  // What the papers found between the pages lead to. A question with one of these in its "after" waits for it.
  const ERRANDS = {
    poupe: () => iain.lent && saw('seonaid'),
    seonaid: () => iain.asked.has('0:objet-billet'),
    piquet: () => calum.lent && saw('piquet'),
    bocal: () => effie.lent && saw('bocal'),
    compas: () => !!compass?.found && !journal.compass,
    atlas: () => !!iain.lent,
    // The lamp in Una's window: Catriona speaks of it, then Una, and each asks you not to tell the other
    una: () => journal.atlas === 'given' && round < 2,
    vitrine: () => told('catriona', 0, 'objet-atlas'),
    carton: () => told('una', 0, 'signe-registre'),
    leeds: () => told('catriona', 0, 'objet-atlas'),
    retard: () => told('catriona', 2, 'signe-lettre'),
    feux: () => journal.atlas === 'given' && landmarks.some((l) => l.id === 'lighthouse' && l.done),
  };
  // Nothing is lost when a season ends: what you have not asked in the autumn can still be asked in the winter
  const asked = (rounds) => (rounds[round].asks || []).map((q) => [round, q]).concat(round ? (rounds[0].asks || []).filter((q) => q.after).map((q) => [0, q]) : []).filter(([, q]) => !q.after || ERRANDS[q.after]());
  function complete() {
    if (journal.stage === 'stay') return true;
    if (journal.stage === 'thursday') return ready();
    return people.every(p => p.served);
  }
  function dress() {
    round = season[journal.stage];
    rooms.stage = journal.stage;
    rooms.round = round;
    props.shopClosed = journal.stage === 'april';
    if (journal.compass === 'grave') finds.putBack('compas');
    onRound(round, journal.stage);
  }
  const questions = v => v.rounds.flatMap((r,i) => (r.asks || []).map(ask => ({ask, id:i + ':' + ask.art})));
  function snapshot() {
    return {
      people: Object.fromEntries(people.map(p => [p.id, {lent:p.lent, served:!!p.served, said:p.said, returned:p.returned,
        choice:p.winter.choices.indexOf(p.favour), visits:p.visits, usual:p.usual, asked:[...p.asked]}])),
      villagers: Object.fromEntries(villagers.map(v => [v.id, {met:v.met, asked:questions(v).filter(q => v.asked.has(q.ask)).map(q => q.id)}])),
      triggered: [...triggered], lost: Object.fromEntries(lost.map(l => [l.id, l.state])), looks: looks.filter(l => l.seen).map(l => l.id),
      read: landmarks.filter(l => l.done).map(l => l.id),
      rooms: Object.fromEntries(Object.entries(rooms.rooms).map(([id,r]) => [id, Object.fromEntries(r.looks.map(l => [l.name, [...l.seen]]))])),
      huts: Object.fromEntries(huts.map(h => [h.id, [...h.taken]])),
      calls: calls.map(({text,mail,place}) => ({text, mail, place:place?.id})),
    };
  }
  function restore(data) {
    dress();
    if (!data) return;
    for (const p of people) {
      const { choice, asked = [], ...state } = data.people[p.id];
      Object.assign(p, state, {favour:p.winter.choices[choice], asked:new Set(asked)});
    }
    for (const v of villagers) {
      const { asked = [], ...state } = data.villagers[v.id] || {};
      Object.assign(v, state);
      for (const q of questions(v)) if (asked.includes(q.id)) v.asked.add(q.ask);
    }
    data.triggered.forEach(id => triggered.add(id));
    for (const l of lost) {
      l.state = data.lost[l.id] || 'there';
      if (l.mesh) l.mesh.visible = l.state === 'there';
    }
    looks.forEach(l => l.seen=data.looks.includes(l.id));
    landmarks.forEach(l => l.done=data.read.includes(l.id));
    for (const [id,r] of Object.entries(rooms.rooms)) for (const l of r.looks) l.seen = new Set(data.rooms[id]?.[l.name]);
    for (const h of huts) h.taken = new Set(data.huts?.[h.id]);
    calls.push(...data.calls.map(({place,...call}) => ({...call, place:PLACES.find(p => p.id === place)})));
  }

  function fade(id, node, ms) {
    show(node, true);
    clearTimeout(timers[id]);
    timers[id] = setTimeout(() => show(node, false), ms);
  }

  function aside(text, ms = 4200) {
    $('aside').textContent = tr(text);
    $('aside').classList.toggle('manual', settings.manual);
    fade('aside', $('aside'), ms);
    if (settings.manual) clearTimeout(timers.aside);
  }

  // What goes through your head on a walk. It stays over you: placeMark.
  function think(text) {
    $('thought').firstChild.textContent = text;
    $('thought').classList.toggle('manual', settings.manual);
    fade('thought', $('thought'), 3000 + text.length * 58);
    if (settings.manual) clearTimeout(timers.thought);
    journal.history.push({text});
    checkpoint();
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
        announce(t('Carte de Lossay, nouveau nom, ', 'New name on the map of Lossay, ') + names.local(id) + '.');
      }, said + 900);
    });
  }
  $('satchel').addEventListener('animationend', () => $('satchel').classList.remove('noted'));

  // Somebody in front of you waits until you have read. Only Ishbel's cards go away by themselves.
  function say(text, name, portrait, then) {
    const box = $('speech');
    const held = box.classList.contains('shown') && box.classList.contains('written') === !portrait;
    gestured = /^\(.*\)$/s.test(text);
    if (gestured) text = bare(text);
    $('speaker').textContent = name;
    if (!portrait) speaker = null; // or her card would leave with the last person you walked away from
    box.classList.toggle('written', !portrait); // Ishbel is only a voice on cards
    box.classList.toggle('gesture', gestured);
    box.classList.toggle('teach', !!portrait && used < TEACH);
    if (portrait) $('portrait').src = artUrl(portrait) || artUrl(portrait.replace(/-2$/, '')); // not everybody is drawn twice
    const waits = !!portrait || settings.manual;
    utter(spoken(text), portrait ? then : settings.manual ? () => ({ word: t('Ranger', 'Put away'), leaves: true }) : null);
    // The next line is written on the paper already in front of you
    if (!held) {
      show(box, false);
      void box.offsetWidth; // restart the entrance
    }
    if (text) journal.history.push(gestured ? {text} : {name, text});
    clearTimeout(timers.speech);
    show(box, true);
    box.classList.toggle('manual', !portrait && settings.manual);
    if (!waits) fade('speech', box, 3500 + text.length * 48);
    checkpoint();
  }
  function dismiss() {
    if (speaker) press() || go(speaker);
    else if ($('speech').matches('.shown.manual')) press() || hush();
    else if ($('aside').matches('.shown.manual')) show($('aside'), false);
    else if ($('thought').matches('.shown.manual')) show($('thought'), false);
    else return false;
    return true;
  }
  const chose = (text) => journal.history.push({name:t('Moi', 'Me'), text});
  const history = (name, text) => journal.history.push({name, text});

  function answer(text) {
    audio.cue('note');
    say(text, 'Ishbel');
  }
  // A note is about a place, and waits for your next visit if you have left it. No place: it can wait.
  const start = () => { if (day().start && !calls.some((c) => c.text === day().start)) calls.unshift({ text: day().start }); };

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
      announce(t('Carnet, ', 'Notebook, ') + title + '.');
    });
  }

  function advance() {
    const next = following(journal);
    if (!complete() || !next) return;
    journal.stage = next;
    // Calum shows it to Ishbel on the day with Roy, then it goes back where he had put it
    if (journal.compass === 'calum' && next !== 'thursday') journal.compass = 'grave';
    if (next === 'stay') journal.end = 'stayed';
    if (next === 'april' && journal.reserved) {
      cards.returnUna();
      note('returned_una', {title:BOOKS[calum.lent].title, body:t('Le paquet porte le cachet de Leeds. Les timbres ont coûté plus cher à Una que le livre.', 'The parcel’s postmarked Leeds. Una spent more on stamps than the book cost.')});
    }
    for (const p of people) {
      p.served = false;
      p.said = 0;
      p.usual = false;
    }
    part();
    calls.length = 0;
    $('satchel').classList.remove('mail');
    dress();
    for (const l of looks) l.seen &&= l.id !== 'cabane';
    show($('aside'), false);
    note('day_' + next, day());
    const letter = reply(journal,next);
    if (letter) note('reply_'+next, { title:t('De la part d’Ishbel', 'From Ishbel'), body:letter });
    if (day().start) answer(day().start);
    if (letter) calls.push({ text:letter, mail:true });
    checkpoint();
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
  const now = () => [...(sky.rain > 0.5 ? ['rain', foot.state.room ? 'rainIn' : 'rainOut'] : []), sky.darkness > 0.75 && 'dusk', ...people.filter((p) => p.lent).flatMap((p) => [p.id, p.lent])];

  // A line in brackets is a gesture: you see it, nobody says it
  const bare = (text) => {
    const { fr, en } = both(text);
    return t(fr.replace(/^\((.*)\)$/s, '$1'), en.replace(/^\((.*)\)$/s, '$1'));
  };
  // Nobody says the same thing twice
  const unheard = (text) => {
    const seen = bare(text);
    return !journal.history.some((h) => h.text === text || h.text === seen);
  };

  /* ---------- A conversation ---------- */
  // turn(p) is what comes next with somebody, or null when there is nothing new: the talk ends there, and no mark hangs over them.
  // It only looks, whatever it changes waits for run: { run, word } a line or a scene, { replies } what you can say.
  const turn = (p) => (p.rounds ? villager(p) : reader(p));
  const LEAVE = t('J’y vais.', 'I’ll be off.');
  const GO_ON = t('Continuer', 'Go on');
  const line = (run, word = GO_ON) => ({ run, word });
  const scene = (word, run) => ({ word, run() { part(); run(); } });
  const pick = (replies) => ({ replies: [...replies.map((r) => ({ ...r, run() { chose(r.name); r.run(); } })), { name: LEAVE, leaves: true, run: part }] });
  // After the sentence. Your replies wait until you stand still: you may be walking away.
  const next = () => {
    const then = turn(speaker) || { word: LEAVE, leaves: true };
    return then.replies && foot.state.moving > 0.3 ? null : then;
  };
  const face = (p, smile) => `portrait-${p.id}${smile ? '-2' : ''}`;
  function talk(p, text, smile = false) {
    say(text, p.name, face(p, smile), next);
    speaker = p;
  }
  function go(p) {
    const now = turn(p);
    if (!now) return part();
    if (now.run) return now.run();
    say('', p.name, face(p, !p.rounds && leans(p)), next); // you come back to somebody: they wait for your question
    speaker = p;
  }
  function meet(p, position = null) {
    p.inside = position;
    for (const id of ['aside', 'thought']) show($(id), false); // they have the floor
    if (!p.rounds) audio.cue(`meet:${p.id}`);
    go(p);
  }
  function part() {
    speaker = null;
    hush();
  }

  // A thing they have lost, or a line that is only true today
  function news(p, early, last) {
    const key = l => p.id + '_' + p.sometimes.indexOf(l);
    const missing = lost.find(l => l.to === p.id && l.state === 'there');
    if (missing && (early || p.said === 1) && !triggered.has('hint_' + p.id)) {
      return line(() => {
        triggered.add('hint_' + p.id);
        talk(p, {
          iain:t('Oy ! La corde de mon sifflet a lâché cet été, tout au bout de la jetée. Si tu passes par là, tu peux y jeter un coup d’œil ?', 'Oy! The cord on my whistle snapped this summer, right at the end of the pier. If you’re out that way, could you have a look for it?'),
          effie:t('Je mettais mes bonnes lunettes pour aller lire le journal à mon mari, à la chapelle. Je les cherche depuis dimanche.', 'I wore my good specs to read him the paper by the chapel. Haven’t seen them since Sunday.'),
          calum:t('Si tu trouves une balle rouge sur la plage de Tràigh Bhàn, laisse-la. Je suis allé la chercher deux fois et, chaque fois, Roy l’a rapportée là-bas.', 'If you see a red ball at Tràigh Bhàn, leave it. He’s had me down there twice already.'),
        }[p.id], leans(p));
      });
    }
    const only = round < 2 && (p.usual || last) && p.sometimes.find((l) => !triggered.has(key(l)) && now().includes(l.when));
    return only && line(() => {
      p.usual = false;
      triggered.add(key(only));
      talk(p, only.say, leans(p, only.say));
    });
  }
  // Three questions at a time, those that lead somewhere first. When few are left you can also just stay.
  function hub(left, ask, stay) {
    const some = [...left].sort((a, b) => !!b.after - !!a.after).slice(0, 3).map((q) => ({ art: q.art, name: q.name, run: () => ask(q) }));
    if (stay && left.length < 3) some.push({ art: 'ui-thermos', name: 'Rester un peu.', run: stay });
    return some.length ? pick(some) : null;
  }
  // Once the visit is over: news, then whatever you ask, then the lines for whoever stays
  function linger(p) {
    const rounds = [p, p.winter, p.spring];
    const { asks = [], lines } = rounds[round];
    const id = ([when, q]) => `${when}:${q.art}`;
    const left = asked(rounds).filter((a) => !p.asked.has(id(a)));
    const usual = lines.find(unheard);
    return news(p, asks.some((q) => !q.after), !left.length && !usual) || hub(left.map(([, q]) => q), (q) => {
      p.asked.add(id(left.find((a) => a[1] === q)));
      if (q.after === 'compas') {
        journal.compass = 'calum';
        audio.hand('put');
      }
      p.usual = true;
      talk(p, q.reply, leans(p, q.reply));
    }, usual && (() => {
      p.usual = true;
      p.said++;
      talk(p, usual, leans(p, usual));
    }));
  }

  // What you look at tells you something, once
  function see(text) {
    audio.hand('touch', { gain: 1.4 });
    if (!foot.state.room) foot.stoop();
    aside(text, 2600 + text.length * 52);
    announce(text);
    journal.history.push({text});
  }
  // The door first, then a cake, then the money. Nobody is watching.
  function openHut(h) {
    h.at.open = true;
    audio.hand('hinge');
    see(h.rounds[round].see);
  }
  function chooseCake(h) {
    satchel.open([
      ...h.rounds[round].cakes.map((c) => ({ art: c.art, name: c.name, run() {
        h.taken.add(round);
        audio.hand('coins');
        see(c.text);
        checkpoint();
        setTimeout(() => (h.at.open = false), 2600);
      } })),
      { art: 'signe-cle', name: ASIDES.shut, run: () => (h.at.open = false) },
    ]);
  }
  function pocket(thing) {
    thing.state = 'carried';
    thing.mesh.visible = false;
    checkpoint();
    foot.stoop();
    audio.cue('find');
    $('satchel').classList.add('noted');
    aside(thing.found, 2600 + thing.found.length * 52);
    announce(thing.found);
    journal.history.push({text:thing.found});
  }
  // The first gesture of the game: out of the light of the van, with a book for the man who is waiting
  function choose(then) {
    scenes.openShelf({ reader:iain, choices:visit(iain, 0).choices, returned:journal.returned, verb:ARRIVAL.take, onLend(choice) {
      journal.held = choice.book;
      audio.hand('book');
      then();
    } });
  }
  // Something of theirs in your satchel comes first
  const theirs = (id) => lost.find((l) => l.to === id && l.state === 'carried');
  const giveBack = (thing, p) => line(() => {
    thing.state = 'back';
    audio.hand('put');
    if (thing.id === 'sifflet') audio.whistle();
    talk(p, thing.reply, p.rounds || leans(p, thing.reply));
  }, t('Rendre ce que j’ai trouvé', 'Give back what I found'));
  function knock(step) {
    step.knocked = true;
    audio.hand('rap');
    journal.history.push({text:step.text});
    setTimeout(() => aside(step.text, 2600 + step.text.length * 52), 900);
  }
  function enter(id) {
    if (rooms.active) return; // the key was pressed twice
    show($('aside'), false);
    part();
    audio.playHouseDoor(true, id, journal.stage);
    rooms.enter(id, foot);
  }
  function leave() {
    if (!rooms.active) return;
    show($('aside'), false);
    part();
    audio.playHouseDoor(false, rooms.active.id, journal.stage);
    rooms.leave(foot);
  }

  const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // Somebody you find indoors. A greeting, then whatever you ask, then the rest of their talk.
  function villager(v) {
    const { greet, asks, lines } = v.rounds[round];
    const says = (text, smile, first) => line(() => {
      first?.();
      talk(v, text, smile);
    });
    if (journal.stage === 'stay' && v.id === 'catriona' && v.met !== journal.stage) {
      if (journal.departure && !journal.erased) {
        return says(t('Tu peux tenir la règle ? Ça fait un trou quand je gomme dans le pli.', 'Hold the ruler, will you? I rub straight through if I catch the fold.'), true, () => {
          v.met = journal.stage;
          journal.erased = true;
          audio.hand('pencil');
        });
      }
      return says(t('J’ai ajouté une colonne au registre. Les habitués sont à gauche.', 'I’ve added a column. Regulars on the left.'), false, () => (v.met = journal.stage));
    }
    if (v.id === 'catriona' && calum.lent === 'abilene' && calum.returned && !journal.counted) {
      return says(t('Dis à Calum que ça fait trois mille. La génisse rousse, je l’ai mise dans les arrivées.', 'Tell Calum that makes three thousand. I put the red one under arrivals.'), true, () => (journal.counted = true));
    }
    if (v.id === 'catriona' && journal.watch.answered && !journal.drawn) {
      return says(t('Regarde les deux points, là. Celui de droite, c’est ta fenêtre.', 'Those two dots there. The one on the right is your window.'), false, () => (journal.drawn = true));
    }
    if (v.met !== journal.stage) {
      return says(greet, false, () => {
        v.met = journal.stage;
        journal.met[v.id] = true;
      });
    }
    if (v.id === 'una' && !journal.reserved && calum.lent) {
      if (journal.collected) return scene(t('Donner le livre', 'Hand over the book'), () => handOver(v));
      if (round === 0 && !journal.wanted) {
        return says(t('Calum a encore mon livre. Si tu y vas, dis-lui que je sais pour le coin de la page.', 'Calum’s still got my book. Tell him I know about the corner of the page.'), false, () => (journal.wanted = true));
      }
    }
    if (v.id === 'catriona' && ['carried', 'swapped'].includes(journal.atlas)) return line(() => swap(v), journal.atlas === 'carried' ? t('Donner l’atlas', 'Hand over the atlas') : GO_ON);
    const mine = theirs(v.id);
    if (mine) return giveBack(mine, v);
    const left = asked(v.rounds).map(([, q]) => q).filter(q => {
      if (v.asked.has(q)) return false;
      if (q.art === 'objet-billet' && (journal.stage === 'stay' || journal.end === 'keys')) return false;
      return !q.art.startsWith('cadeau-') || journal.gifts?.includes(q.art.slice(7));
    });
    // He cannot mend what he cannot reach, and says so once
    if (v.id === 'hector' && journal.radio === 'heard') {
      const near = apart(rooms.active.door, van.position) < 45;
      if (near || unheard(RADIO.far)) left.unshift({ art: 'van-radio', name: RADIO.ask, reply: near ? RADIO.reply : RADIO.far, mends: near });
    }
    const torch = v.id === 'catriona' && !journal.torchHint && lost.some(l => l.id === 'torche' && l.state === 'there');
    const chatter = torch ? t('Ma lampe est tombée à droite de la jetée. La nuit, sa lumière me montre jusqu’où va la marée.', 'I dropped my torch to the right of the pier. At night I can tell how far the tide’s come in.') : lines.find(unheard);
    return hub(left, (q) => {
      v.asked.add(q);
      if (q.gives === 'atlas') journal.atlas = 'carried';
      if (q.gift && !journal.gifts.includes(q.gift)) journal.gifts.push(q.gift); // it waits on the bed of the van
      if (q.mends) radio().mend();
      if (q.tape || q.mends) radio().give(q.tape || 'ete', 3200 + q.reply.length * 40); // once it is said
      if (q.art === 'objet-billet' && round === 2) journal.departure = true;
      talk(v, q.reply, q === asks.at(-1));
    }, chatter && (() => {
      if (torch) journal.torchHint = true;
      talk(v, chatter);
    }));
  }

  // Calum's book, that Una has been waiting for because of what he writes in the margins
  function handOver(una) {
    const book = calum.lent;
    scenes.openShelf({reader:una, returned:journal.returned, choices:[{book}], date:day().date, onLend() {
      journal.reserved = true;
      cards.lend('una',BOOKS[book].title,day().date);
      note('una_loan',{title:BOOKS[book].title, body:t('Una a posé le livre par terre, entre ses serre-livres. Elle a vendu l’étagère.', 'Una stood the book on the floor between her bookends. She’s sold the shelf.')});
      talk(una, book === 'canyon' ? t('Il a corné la page du cheval. Je n’ai pas eu à lui demander pourquoi.', 'He folded down the page with the horse. I didn’t have to ask him why.') : t('Il m’a encore laissé ses notes dans la marge. C’est pour ça que je passe après lui.', 'He’s left me his notes in the margin again. That’s why I like to go second.'),true);
    }});
  }
  // Six books each. She has nine, so one has to come back before the atlas goes in.
  function swap(catriona) {
    if (journal.atlas === 'carried') {
      journal.atlas = 'swapped';
      audio.hand('book');
      talk(catriona, ATLAS.back);
      return note('atlas', ATLAS.slip);
    }
    journal.atlas = 'given';
    cards.lend('catriona', ATLAS.title, day().date);
    audio.hand('put');
    talk(catriona, ATLAS.thanks, true);
  }

  function returned(p) {
    if (!p.lent || p.returned) return;
    p.returned = true;
    journal.returned.push(p.lent);
    audio.hand('book');
  }
  // Iain leans in for his stories. The others only show themselves once they have your book.
  const leans = (p, text = '') => (p.id === 'iain' ? /rocher|lanterne|grand-mère|rock|lantern|gran/.test(text) : !!p.lent);
  function reader(p) {
    const says = (text, first) => line(() => {
      first?.();
      talk(p, text, leans(p, text));
    });
    if ((p.said > 0 || p.served || journal.stage === 'stay') && theirs(p.id)) return giveBack(theirs(p.id), p);
    if (p === effie && ['carried', 'next'].includes(journal.paper)) {
      return says(journal.paper === 'next' ? t('J’ai trouvé ton onze vertical. C’était "embarcadère".', 'I got your eleven down. It was “landing stage”.')
        : t('Garde les mots croisés. J’ai fait les horizontales.', 'Keep the crossword. I’ve done the across clues.'), () => {
        journal.paper = 'delivered';
        audio.hand('page');
      });
    }
    if (p === effie && !journal.key && finds.items.some(f => f.id === 'cle' && f.found)) {
      return says(t('Ça, c’est le double. L’original est sur mon trousseau, avec l’autre double.', 'That’s the spare. The original’s on my ring, with the other spare.'), () => (journal.key = true));
    }
    if (journal.stage === 'stay' || journal.end === 'keys') {
      const text = {
        effie:t('Tu peux laisser ton manteau ici. Le crochet du milieu tient très bien.', 'Leave your coat here. The middle hook’s quite sound.'),
        iain:t('J’ai mis ton courrier avec le nôtre. Ça économise un élastique.', 'I put your post in with ours. Saves a rubber band.'),
        calum:journal.milk === false ? t('Je t’ai fait ton thé sans lait. J’ai regardé deux fois dans la tasse pour être sûr.', 'No milk. I checked twice.') : t('Tiens, voilà ton thé. Ne te fie pas à l’air que prend le chien, il a déjà eu le sien.', 'There’s your tea. The dog’s had his.'),
      }[p.id];
      return unheard(text) ? says(text) : null;
    }
    if (p === calum && round === 0 && journal.read && !journal.collected) {
      return says(t('Tu veux bien porter ce livre à Una, à Kilmoran ? Tu lui diras que j’avais un pouce propre et que c’est avec celui-là que j’ai tourné toutes les pages.', 'For Una in Kilmoran. I used my clean thumb.'), () => {
        returned(p);
        journal.collected = true;
      });
    }
    if (p === iain && journal.arrival === 'keys') return speaker !== p && unheard(p.lines[1]) ? says(p.lines[1]) : null; // he has all day, and you have not seen the van yet
    if (p === effie && p.lent && !foot.state.room) return null; // the rest is said in her kitchen
    if (journal.stage === 'thursday') return linger(p);
    const { greet, choices, lines } = visit(p, round);
    if (round === 1 && p === calum && journal.reserved) greet[0] = t('Una t’a dit si elle avait trouvé mon petit mot ? Je l’avais glissé juste avant la dernière page. C’est la seule que je suis sûr qu’elle lira.', 'Did Una find my note? I slipped it inside the last page. It’s the only one I know she’ll read.');
    if (round === 2 && p === iain) {
      const tape = journal.readings.iain;
      greet[1] = tape?.chair ? t('Elle a reconnu ta chaise. Sa réponse est sur la face B. Garde la cassette.', 'She knew your chair. Her reply’s on side B. Keep the tape.')
        : t('Elle m’a récité les horaires du retour. Garde la cassette, c’est sur la face B.', 'She gave me the return times. Keep the tape. It’s on side B.');
      if (journal.gifts?.includes('jumelles')) greet[2] = join(greet[2], t(' Tu as mes jumelles ?', ' Got my binoculars?'));
      greet.push(lines[0]);
    }
    if (round === 2 && p === effie) greet.push(lines.at(-1));
    if (round === 2 && p === calum && journal.milk !== undefined) {
      greet[1] = join(greet[1], journal.milk ? t(' Je t’ai mis un peu de lait de côté pour ton thé.', ' I saved you some milk for your tea.') : t(' Tu le prends toujours sans lait, ton thé ?', ' No milk, aye?'));
    }
    if (round === 2 && p === calum && journal.roy.mode === 'car' && !journal.roy.rode) {
      greet[0] = t('Qu’est-ce que vous avez bien pu faire tous les deux ce jeudi-là ? Roy a passé tout le vendredi à dormir.', 'Roy slept the whole of Friday. What did you two get up to?');
    }
    if (round === 2 && p === calum && !journal.roy.pebble && journal.roy.mode === 'beach') {
      greet[0] = t('Dimanche, Roy a fait le tour de la plage. Il reniflait chaque manteau posé sur le sable pour voir si c’était le tien.', 'Roy walked the whole beach on Sunday. Checked every coat.');
    }
    if (p.served) {
      if (p === calum && round === 1 && !journal.beam) {
        return says(t('Tiens, je t’ai gardé un bout de poutre. Si Iain te demande ce que c’est, tu lui diras que c’est du chêne espagnol.', 'That bit of beam’s for you. Spanish oak, if Iain asks.'), () => (journal.beam = true));
      }
      if (p === calum && journal.compass) {
        const text = journal.stage === 'january' && t('Demain, j’emporte le compas à l’hôpital. Je vais le garder dans ma poche, et on verra bien si je le montre à Ishbel.', 'I’m taking the compass to the hospital tomorrow. It’ll stay in my pocket, and we’ll see whether I show it to Ishbel.')
          || journal.stage === 'april' && journal.compass === 'grave' && t('J’ai montré le compas à Ishbel. Elle savait depuis longtemps que je l’avais posé là-bas. Elle l’essuyait chaque fois qu’elle passait devant la tombe. Je trouvais aussi qu’il restait bien propre.', 'I showed Ishbel the compass. She’s known for years that I put it there. She gave it a wipe every time she passed the grave. I did think it was keeping nice and clean.');
        if (text && unheard(text)) return says(text);
      }
      if (p === iain && round === 2 && !journal.listened) return scene(t('Écouter la cassette', 'Play the tape'), () => scenes.listen());
      return linger(p);
    }
    if (p.said < greet.length) {
      return says(greet[p.said], () => {
        if (round === 1) returned(p);
        if (round === 2 && p === iain && p.said === 1) journal.tape = true;
        p.said++;
        if (!choices && p.said === greet.length) finishVisit(p);
        if (p === iain && journal.arrival === 'pier' && p.said === greet.length) journal.arrival = 'keys'; // the van opens once he has asked for a book
      });
    }
    if (round === 0) {
      const lend = (choice) => {
        p.lent = choice.book;
        cards.lend(p.id, choice.name, day().date);
        audio.cue('lend:'+p.id);
        chose(choice.name);
        note('slip_'+p.id,p.slip);
        const reply = join(choice.reply, { // and what they give you, see GIVEN
          iain: t(' Et accroche mon affiche au fond du fourgon. Ça me fera de la réclame.', ' And stick my poster up in the back of the van. It’s free advertising.'),
          calum: t(' Prends la ficelle. Ça sert toujours.', ' Take that twine. Always comes in handy.'),
          effie: t(' Prends la lampe en sortant.', ' Take the lamp on your way out.'),
        }[p.id]);
        finishVisit(p);
        talk(p, reply, leans(p, reply));
      };
      const held = p === iain && choices.find((c) => c.book === journal.held); // the one you chose in the van, a minute ago
      if (held) return line(() => lend(held), t('Donner le livre', 'Hand over the book'));
      return scene(t('Montrer les livres', 'Show the books'), () => scenes.openShelf({reader:p,choices,returned:journal.returned,onLend:lend}));
    }
    return pick(choices.map((choice, i) => ({ art:choice.art, name:choice.name, run: () => grant(p, choice, i) })));
  }
  function finishVisit(p) {
    p.served = true;
    if (round === 0 && p === iain) calls.push({mail:true,text:t('Catriona fait ses devoirs dans la salle d’attente. Si tu vas à Kilmoran, demande à Una ce que je lui dois pour l’atlas.', 'Catriona does her homework in the waiting room. If you call at Kilmoran, ask Una what I owe her for the atlas.')});
    p.said = 0;
    if (complete()) {
      $('satchel').classList.add('mail');
      if (!ROUNDS[round + 1]) audio.cue('end');
    }
  }
  // What they asked of you in the winter: a page read aloud, a tape, a day with the dog
  function grant(p, choice, i) {
    function done(result) {
      journal.readings[p.id] = result;
      p.favour = choice;
      finishVisit(p);
      if (p === calum) {
        journal.roy.mode = i ? 'beach' : 'car';
        note('roy', {title:t('Pour jeudi','For Thursday'),body:choice.memory});
        talk(p, choice.reply, true);
      } else {
        const body = p === effie
          ? result.cut ? t('Le couteau à beurre a laissé une miette de pain entre les pages 140 et 141.', 'The butter knife left a breadcrumb between pages 140 and 141.') : t('Le coin de la page sent le thé.', 'The corner of the page smells of tea.')
          : result.chair ? t('Au début de la bande, on m’entend tirer ma chaise. Iain a tenu à garder ce bruit-là.', 'At the start of the tape you can hear me pull up my chair. Iain wanted to keep that bit.') : t('Face A. Premier départ à huit heures dix.', 'Side A. First sailing at ten past eight.');
        note('winter_'+p.id,{title:p.name,body});
        if (p === effie) talk(p, t('Le petit tableau est sec. Accroche-le au-dessus de ta bouilloire.', 'The little painting’s dry. Hang it above your kettle.'), true);
        else if (p.lent !== 'moteurs') talk(p, t('Garde la photo. Ma fille m’en a fait deux exemplaires.', 'Keep the print. My daughter did me two.'));
        if (p === iain && p.lent === 'moteurs') note('injector',{title:BOOKS.moteurs.title,body:t('Au dos du schéma de l’injecteur, la fille d’Iain a recopié la recette des scones.', 'Iain’s daughter copied the recipe for scones onto the back of the injector diagram.')});
      }
      checkpoint();
    }
    if (p === calum) return done({});
    part();
    if (p === effie) scenes.read({choice:i,done});
    else scenes.record({choice:i,done});
  }

  /* ---------- What is in reach ---------- */
  let action = null; // { art, name, at: Vector3, lift, run }, no run means it is too far to touch
  const markAt = new THREE.Vector3();
  let markedAt = null;

  // A room says something else in each round, or the same thing in all of them, or nothing
  const textOf = (l) => (l.text.length === 1 ? (round && l.seen.size ? null : l.text[0]) : l.text[round] === undefined ? l.text.at(-1) : l.text[round]);

  // Behind the back doors of the van. Always the same point, or the mark over it would be laid down again and again.
  const doorway = new THREE.Vector3();
  const back = ({ position, yaw }) => doorway.set(position.x + Math.sin(yaw) * 2.9, position.y, position.z + Math.cos(yaw) * 2.9);

  function look(pos, foot, car, sit) {
    van = car;
    const you = foot.state.room ? foot.state.position : pos;
    const dist = (p) => Math.hypot(you.x - p.x, you.z - p.z);
    if (calls.length && !foot.state.active && !$('speech').classList.contains('shown')) {
      const call = calls.shift();
      if (call.place && call.place !== here) triggered.delete(`place_${call.place.id}`);
      else if (call.place || call.mail || (!complete() && call.text === day().start)) answer(call.text);
    }
    // He reads faster than he says, but not while you are standing there
    if (round === 0 && calum.lent && effie.served && !journal.read && apart(pos, calum.position) > 300) {
      journal.read = true;
      calls.push({ mail:true, text:t('Pour Una, le livre que tu as laissé à Calum. Passe chez lui avant la librairie de Kilmoran.', 'Una wants the book you left with Calum. Call on him before the bookshop in Kilmoran.') });
    }
    if (speaker && (!foot.state.active || dist(speaker.inside || speaker.position) > (foot.state.room ? 2.6 : 5))) part(); // you walk away, that is an answer too
    action = null;
    const { room } = foot.state;
    const nearest = (offers) => (offers.find((o) => speaker && o[2].person === speaker) || offers.sort((a, b) => a[0] - b[0])[0])?.[2] || null;
    const talks = (p) => speaker === p || !!turn(p); // no mark over somebody who has nothing new to say
    if (room) {
      const spot = (at, name, art, lift, run, more) => ({ art, name, at, lift, run, ...more });
      const offers = [
        [dist(room.way), 0.75, spot(room.way, ASIDES.out, 'signe-cle', 2.2, leave)],
        ...room.folk.filter((w) => !w.away && dist(w.position) < 1.35).map((w) => {
          const p = villagers.find((o) => o.id === w.id) || people.find((o) => o.id === w.id);
          return talks(p) && [dist(w.position), 1.35, spot(w.mesh.position, t('Parler à ', 'Talk to ') + p.name, 'signe-parole', w.tall + 0.05, () => { foot.goBeside(w.mesh.position); meet(p, w.position); }, { person: p })];
        }),
        ...room.looks.filter((l) => !l.seen.has(round) && textOf(l) && (l.name !== 'atlas' || journal.atlas === 'given')).map((l) => [dist(l.position) + 0.25, 1.35, spot(l.position, ASIDES.see, 'signe-main', l.lift, () => { const text = textOf(l); l.seen.add(round); see(text); })]),
      ].filter((o) => o && o[0] < o[1]);
      action = nearest(offers);
    } else if (foot.state.active && !foot.state.seated) {
      // [how close it is, how close it has to be, what it offers]
      const find = finds.nearest(pos, 2.8);
      const offers = [
        find && [dist(find.position), 2.8, { art: 'signe-main', name: 'Ramasser', at: find.position, lift: 1.6, run: () => pickUp(find) }],
        ...people.filter(p => dist(p.position) < 3.4 && !p.indoors && !(journal.stage === 'thursday' && p === calum) && talks(p))
          .map((p) => [dist(p.position), 3.4, { art: 'signe-parole', name: t('Parler à ', 'Talk to ') + p.name, at: p.position, lift: 1.95, run: () => meet(p), person: p }]),
        ...lost.filter((l) => l.state === 'there' && l.position).map((l) => [dist(l.position), 2.2, { art: 'signe-main', name: ASIDES.take, at: l.position, lift: 1.2, run: () => pocket(l) }]),
        ...looks.filter((l) => !l.seen && l.position && (l.id !== 'compas-rendu' || journal.compass === 'grave')).map((l) => [dist(l.position), l.reach || 2.4, { art: 'signe-main', name: ASIDES.see, at: l.position, lift: l.lift, run() { l.seen = true; see(l.text); } }]),
        ...huts.filter((h) => !h.taken.has(round)).map((h) => [dist(h.at.position), 2.3, { art: h.at.open ? 'objet-coffret' : 'signe-main', name: h.at.open ? ASIDES.cake : ASIDES.hut, at: h.at.position, lift: h.at.lift, run: () => (h.at.open ? chooseCake(h) : openHut(h)) }]),
        ...doors.map((d) => {
          const shut = (d.id === 'lampe' && !people.find((p) => p.id === 'effie').lent) || (d.id === 'barrieres' && !calum.lent && !calum.indoors) || (d.id === 'cafe' && round === 1);
          if (shut) return d.id === 'lampe' || d.knocked ? null : [dist(d.position), 1.5, { art: 'signe-main', name: ASIDES.knock, at: d.position, lift: 2.2, run: () => knock(Object.assign(d, { text: INSIDE[d.id].shut })) }];
          return [dist(d.position) - 0.6, 2.9, { art: 'signe-cle', name: INSIDE[d.id].enter, at: d.position, lift: 2.2, run: () => enter(d.id) }];
        }),
        ...steps.filter((s) => !s.knocked).map((s) => [dist(s.position), 1.5, { art: 'signe-main', name: ASIDES.knock, at: s.position, lift: 2.1, run: () => knock(s) }]),
        ...landmarks.filter((l) => !l.done).map((l) => [dist(l.position), 5.5, { art: SIGN[l.id], name: l.prompt, at: l.position, lift: 2.2, run: () => finish(l) }]),
        [dist(props.beachSeat.position), props.beachSeat.radius, { art: 'ui-thermos', name: 'S’asseoir face à la mer', at: props.beachSeat.position, lift: 1.1, run: sit }],
        // Measured from the door, not from the middle of the car
        !['pier', 'keys'].includes(journal.arrival) && !(journal.held && !iain.lent && dist(iain.position) < 3.4) && [Math.max(0, dist(car.position) - 1.8), 2, { art: 'signe-cle', name: 'Remonter dans la fourgonnette', at: car.position, lift: 2.9, run: () => foot.exitToCar() }],
        journal.arrival === 'keys' && [dist(back(car)) - 1.5, 2.6, { art: 'signe-cle', name: ARRIVAL.doors, at: back(car), lift: 2.4, run: openVan }],
      ].filter((o) => o && o[0] < o[1]);
      action = nearest(offers);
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
      mark.setAttribute('aria-label', tr(action.name));
      mark.classList.toggle('far', !action.run);
      mark.classList.toggle('talking', !!speaker);
      mark.classList.toggle('teach', !!action.run && used < TEACH);
    }

  }

  function placeMark(camera) {
    if ($('thought').matches('.shown')) {
      markAt.copy(foot.state.position).setY(foot.state.position.y + (foot.state.seated ? 1.5 : 2.05)).project(camera);
      const half = $('thought').offsetWidth / 2 + 24;
      const [x, y] = [((markAt.x + 1) / 2) * innerWidth, ((1 - markAt.y) / 2) * innerHeight];
      $('thought').style.translate = `${THREE.MathUtils.clamp(x, half, innerWidth - half).toFixed(1)}px ${Math.max(y, $('thought').offsetHeight + 40).toFixed(1)}px`;
      if (!foot.state.active || foot.state.room) show($('thought'), false);
    }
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
    if (dismiss()) return true;
    if (!action?.run) return false;
    used++;
    action.run();
    checkpoint();
    return true;
  }
  mark.addEventListener('click', use);

  return {
    lost, looks, snapshot, restore, dismiss, think,
    part: () => !!speaker && (part(), true), // you stop the talk yourself
    knows: (id) => triggered.has(id),
    // Somebody talks, or something is within reach: no time to think
    get busy() { return !!action?.run || ['speech', 'aside', 'thought'].some((id) => $(id).matches('.shown')); },
    get season() { return round; },
    get action() { return action; },
    // What you have picked up for somebody, in the satchel until you see them
    carried: () => lost.filter((l) => l.state === 'carried').map((l) => ({ art: `objet-${l.id}`, name: l.name.toLowerCase(), run: () => aside(l.found, 2600 + l.found.length * 52) }))
      .concat(['carried', 'swapped'].includes(journal.atlas) ? [{ art: 'objet-atlas', name: ATLAS.name, run: () => aside(ATLAS.name) }] : [])
      .concat(journal.collected && !journal.reserved && round < 2 ? [{ art: `livre-${calum.lent}`, name: t('le livre de Calum, pour Una', 'Calum’s book, for Una'), run: () => aside(BOOKS[calum.lent].title) }] : []),
    get asking() { return isAsking(); },
    get speaker() { return isTalking() && speaker && !gestured ? speaker.id : null; },
    get day() { return day(); },
    get next() { return days[following(journal)]; },
    get complete() { return complete(); },
    beach: () => note(`beach_${round}`, BEACH[round]),
    aside, announce, chose, choose, say, history, start, advance, answer, once, note, arrive, look, placeMark, use,
  };
}
