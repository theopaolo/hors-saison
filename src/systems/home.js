import { ENDING, GIVEN, ROOM, ROUNDS } from '../story.js';
import { $ } from '../ui/dom.js';

// What you do in the back of the van, how a night leads to the next Wednesday, and what becomes of the keys.
const DOZE = 3.4; // seconds with your eyes on the lamp before the picture goes up the hill

export function createHome({ room, passage, car, foot, people, narrative, cards, satchel, audio, weather, take, idle, here, closeBook }) {
  const given = new Set();
  let end = null; // then 'keys', 'stayed' and the book, or 'ticket' and the sea
  let offered = false;
  let asked = false;
  let doze = 0;

  const round = () => GIVEN[ROUNDS.indexOf(narrative.day)];
  const canSleep = () => narrative.complete && (!!narrative.next || end === 'keys' || end === 'stayed');

  function give(id) {
    if (!id || given.has(id)) return;
    given.add(id);
    room.give(id);
  }

  /* ---------- Nights ---------- */
  function sleep() {
    if (!canSleep()) return room.lie(true);
    room.lie(true);
    audio.hand('lie');
    doze = DOZE;
  }

  function night() {
    room.switchBulb(false);
    car.state.home = room.home ? 1 : 0;
    car.state.asleep = true;
    room.leave();
    passage.hill(narrative.next?.weather || 'golden', end === 'stayed' ? () => closeBook(ENDING.stay.body) : wake);
  }

  function wake() {
    passage.end();
    car.state.home = 1;
    car.state.asleep = false;
    room.switchBulb(true);
    room.light(false);
    if (end === 'keys') {
      end = 'stayed';
      narrative.note('stay', ENDING.stay);
      if (!room.things.find((t) => t.id === 'tasse')?.spot) for (const key of ['right', 'corner', 'left', 'far', 'mid', 'near']) room.put('tasse', key);
      room.put('tasse-ishbel', room.beside('tasse')); // nobody saw who brought it
      weather.show('golden');
    } else {
      narrative.advance();
      round().morning.forEach(give);
      weather.show(narrative.day.weather);
    }
    room.enter(true);
  }

  /* ---------- The keys or the ticket ---------- */
  const offer = () => satchel.open([
    { art: 'chambre-cles', name: ENDING.keep, run: () => (end = 'keys') },
    { art: 'objet-billet', name: ENDING.go, run: () => { end = 'ticket'; if (!atPier()) narrative.aside(ENDING.pier); } },
  ]);
  const atPier = () => here()?.id === 'attente';

  // A few words for whoever drives next, then the island goes away
  function board() {
    if (!atPier()) return narrative.aside(ENDING.pier);
    satchel.open(ENDING.advice.map(({ art, name }) => ({
      art,
      name,
      run(from) {
        cards.file({ ...ENDING.card, hand: name, face: art });
        audio.hand('box');
        cards.open(from, ENDING.card.id);
        cards.dialog.addEventListener('close', () => {
          car.state.home = room.home ? 1 : 0;
          car.state.asleep = true;
          room.leave();
          foot.state.active = false; // you are the one looking
          end = 'aboard';
          audio.cue('end');
          passage.sea(() => closeBook(name));
        }, { once: true });
      },
    })));
  }

  /* ---------- Hands ---------- */
  const lift = (thing) => {
    audio.hand('touch');
    room.lift(thing);
  };
  function lamp(thing) {
    satchel.open([
      { art: thing.lit ? 'cadeau-lampe' : 'cadeau-lampe-allumee', name: thing.lit ? 'Souffler' : 'Allumer', run: () => { room.light(!thing.lit); audio.hand('switch'); } },
      { art: 'signe-main', name: 'Déplacer', run: () => lift(thing) },
    ]);
  }
  const FIXED = {
    bed: sleep,
    bulb: () => { room.switchBulb(); audio.hand('switch'); },
    kettle: () => { room.boil(); audio.hand('kettle'); },
    cards: take.cards,
    book: take.book,
    pile() {},
  };

  // Returns true if something was done. finger: nobody saw the name of it before touching
  function use(target, at, finger) {
    if (doze > 0) return true;
    if (room.state.lying) {
      room.lie(false);
      return true;
    }
    if (room.held) {
      if (!target?.ring) return false;
      const { key } = target.ring;
      const thing = room.held;
      room.drop(key);
      audio.hand(key.startsWith('gap') ? 'books' : 'put');
      if (thing.id === 'lampe') room.light(room.inWindow(key) || weather.current.darkness > 0.3); // in a window it is for the others
      return true;
    }
    if (!target) return false;
    if (target.id === 'bed' && finger && canSleep()) satchel.open([{ art: 'chambre-oreiller', name: target.name, run: sleep }, { art: 'ui-thermos', name: 'Rester encore un peu', run() {} }]);
    else if (!target.thing) FIXED[target.id](at);
    else if (end === 'ticket' && target.thing.spot) { // on the last day, what you take down goes back to whoever gave it
      room.lift(target.thing);
      room.drop(null);
      audio.hand('put');
    } else if (target.id === 'lampe' && target.thing.spot) lamp(target.thing);
    else lift(target.thing);
    return true;
  }

  return {
    sleep, use,
    get dozing() { return doze > 0; },
    // Every frame
    update(dt) {
      if (doze > 0 && (doze -= dt) <= 0) night();
    },
    // A few times a second
    tick() {
      for (const p of people) if (p.served) give(round()[p.id]);
      room.rename('bed', !canSleep() ? ROOM.bed : `Dormir${narrative.next ? ` jusqu’au ${narrative.next.date.replace(/ \d+$/, '')}` : ''}`);
      if (!narrative.complete || narrative.next || !idle()) return;
      if (!offered) {
        offered = true;
        narrative.answer(ENDING.offer);
        $('satchel').classList.add('mail');
      } else if (!asked && !end) {
        asked = true;
        $('satchel').classList.remove('mail');
        offer();
      }
    },
    // What the satchel holds, besides the rest
    contents: () => [
      ...(offered && !end ? [{ art: 'chambre-cles', name: 'les clés', run: offer }] : []),
      ...(end === 'ticket' ? [{ art: 'objet-billet', name: 'monter à bord', run: board }] : []),
    ],
  };
}
