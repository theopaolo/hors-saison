import { ENDING, GIVEN, ROOM } from '../story.js';
import { say as t } from '../language.js';
import { canSleep as maySleep } from './journey.js';
import { $ } from '../ui/dom.js';

// What you do in the back of the van, how a night leads to the next Wednesday, and what becomes of the keys.
const DOZE = 3.4; // seconds from the pillow to closed eyes, then the picture goes up the hill
const NAP = 4.6; // with no letter to answer you only wake up later, and they stay closed a little

export function createHome({ room, passage, car, foot, people, narrative, cards, satchel, audio, weather, take, idle, here, closeBook, journal, checkpoint, write, finds, notebook }) {
  const given = (journal.gifts ||= []);
  let offered = false;
  let asked = false;
  let doze = 0;
  let through = false; // to the morning

  const round = () => GIVEN[['october', 'january', 'april'].indexOf(journal.stage)]; // nobody gives anything on the day with Roy
  const canSleep = () => maySleep(journal, narrative.complete);

  function give(id) {
    if (!id || given.includes(id)) return;
    if ((id === 'couverture' && !journal.met.una) || (id === 'linaigrette' && !journal.met.catriona)) return;
    if (id === 'photo' && people.find(p => p.id === 'iain').lent === 'moteurs') return;
    given.push(id);
    room.give(id);
  }

  // The books that are out leave a hole on the shelf. Calum's goes on to Una, who sends it back in the spring.
  const lent = () => people.filter((p) => p.lent && (!p.returned || (p.id === 'calum' && journal.collected && !['april', 'stay'].includes(journal.stage)))).map((p) => p.lent);

  /* ---------- Nights ---------- */
  const sleepLabel = () => journal.stage === 'stay' ? t('Fermer le livre', 'Close the book') : narrative.next.until;
  function sleep() {
    if (doze > 0) return;
    if (journal.stage === 'thursday' && journal.roy.joined && !narrative.complete) {
      return satchel.open([
        {art:'chien-face', name:t('Rester avec Roy', 'Stay with Roy'),run() {}},
        {art:'ui-roue', name:t('Ramener Roy chez lui', 'Take Roy home'),run() { journal.roy.early = true; sleep(); }},
      ]);
    }
    // Winter ends when you sleep on it, and Ishbel hears about it first
    if (journal.stage === 'thursday' && narrative.complete && !canSleep()) return write();
    checkpoint(true);
    room.lie(true);
    audio.hand('lie');
    doze = canSleep() ? DOZE : NAP;
    through = late(); // time runs while your eyes close
    document.body.classList.add('dozing');
  }

  // The season is not over: a few hours in daylight, and it is evening. After dark you sleep through to a morning with another sky.
  const late = () => weather.current.darkness > 0.7;
  function nap() {
    if (!through) return weather.show('dusk');
    room.light(false);
    weather.morning(journal.stage);
  }

  function night() {
    room.switchBulb(false);
    car.state.home = room.home ? 1 : 0;
    car.state.asleep = true;
    room.leave();
    passage.hill(narrative.next?.weather || 'golden', journal.end === 'stayed' ? () => closeBook(ENDING.stay.body) : wake);
  }

  function wake() {
    passage.end();
    car.state.home = 1;
    car.state.asleep = false;
    room.switchBulb(true);
    room.light(false);
    narrative.advance();
    if (journal.stage === 'stay') {
      journal.paper = journal.paper === 'delivered' ? 'next' : 'carried';
      if (!room.things.find((t) => t.id === 'tasse')?.spot) for (const key of ['right', 'corner', 'left', 'far', 'mid', 'near']) room.put('tasse', key);
      room.put('tasse-ishbel', room.beside('tasse')); // nobody saw who brought it
    } else round()?.morning.forEach(give);
    weather.show(narrative.day.weather);
    room.enter(true);
    checkpoint(true);
  }

  /* ---------- The keys or the ticket ---------- */
  const offer = () => satchel.open([
    { art: 'chambre-cles', name: ENDING.keep, run: () => { narrative.chose(ENDING.keep); journal.end = 'keys'; checkpoint(); if (!room.state.active) take.back(); } },
    { art: 'objet-billet', name: ENDING.go, run: () => { narrative.chose(ENDING.go); journal.end = 'ticket'; checkpoint(); if (!atPier()) narrative.aside(ENDING.pier); } },
  ]);
  const atPier = () => here()?.id === 'attente';

  // A few words for whoever drives next, then the island goes away
  function board() {
    if (!atPier() || foot.state.room) return narrative.aside(ENDING.pier);
    satchel.open(ENDING.advice.filter(a => a.art !== 'chien-assis' || journal.roy.rode).map(({ art, name }) => ({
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
          journal.end = 'aboard';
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
  function finishOrStay() {
    satchel.open([
      {art:'ui-carnet', name:sleepLabel(),run:sleep},
      {art:'ui-thermos', name:'Rester encore un peu',run() {}},
    ]);
  }
  const FIXED = {
    bed: sleep,
    front: take.seat,
    bulb: () => { room.switchBulb(); audio.hand('switch'); },
    kettle() {
      const pour = milk => { journal.milk = milk; room.boil(); audio.hand('kettle'); };
      satchel.open([
        {art:'cadeau-tasse', name:t('Avec du lait', 'Milk, please'), run:() => pour(true)},
        {art:'ui-thermos', name:t('Sans lait', 'No milk'), run:() => pour(false)},
      ]);
    },
    cards: take.cards,
    book: at => journal.stage === 'stay' ? finishOrStay() : take.book(at),
    pile: () => take.shelf(),
    shelf: () => take.shelf(),
    case: () => narrative.aside(t('Pas encore.', 'Not yet.')),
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
    if (target.id === 'bed' && journal.stage === 'stay') finishOrStay();
    else if (target.id === 'bed' && finger) satchel.open([{ art: 'chambre-oreiller', name: target.name, run: sleep }, { art: 'ui-thermos', name: 'Rester encore un peu', run() {} }]);
    else if (target.book) take.shelf(target.book);
    else if (target.find) { // you read its card again
      audio.hand('touch');
      notebook.showCard(target.find, at);
    } else if (!target.thing) FIXED[target.id](at);
    else if (journal.end === 'ticket' && target.thing.spot) { // on the last day, what you take down goes back to whoever gave it
      room.lift(target.thing);
      room.drop(null);
      audio.hand('put');
    } else if (target.id === 'lampe' && target.thing.spot) lamp(target.thing);
    else lift(target.thing);
    return true;
  }

  return {
    sleep, use, board, canSleep,
    get dozing() { return doze > 0; },
    // Every frame
    update(dt) {
      if (!car.state.asleep) car.state.home = room.bulb || room.things.some((t) => t.lit) ? 1 : 0; // the road sees the light you left on, or none
      if (doze <= 0 || (doze -= dt) > 0) return;
      document.body.classList.remove('dozing');
      if (canSleep()) night();
      else nap();
    },
    // A few times a second
    tick() {
      for (const p of people) if (p.served) give(round()?.[p.id]);
      for (const id of given) room.give(id); // the villagers hand you theirs while they talk, see gift in story.js
      const posted = Object.values(journal.mail).some((m) => m.type === 'bruyere');
      room.lay(finds.items.filter((f) => f.found && f.id !== 'flotteur' && !(posted && f.id === 'bruyere') && !(journal.compass && f.id === 'compas'))); // the float is on the roof, and Calum has the compass
      room.lend(lent());
      if (journal.stage === 'stay') room.rename('book',sleepLabel());
      room.rename('bed', canSleep() ? sleepLabel() : late() ? ROOM.night : ROOM.bed);
      if (journal.stage !== 'april' || journal.end || !narrative.complete || !idle()) return;
      if (!offered) {
        offered = true;
        narrative.answer(ENDING.offer);
        $('satchel').classList.add('mail');
      } else if (!asked && !journal.end) {
        asked = true;
        $('satchel').classList.remove('mail');
        offer();
      }
    },
    // What the satchel holds, besides the rest
    contents: () => [
      ...(['carried', 'next'].includes(journal.paper) ? [{
        art:'signe-lettre', name: journal.paper === 'next' ? t('Le nouveau numéro', 'This week’s paper') : t('Le journal d’Effie', 'Effie’s paper'),
        run:() => narrative.aside(t('Pour Effie, à Rubha an Iar.', 'For Effie at Rubha an Iar.')),
      }] : []),
      ...(canSleep() && !foot.state.active ? [{art:'chambre-oreiller',name:sleepLabel(),run:journal.stage === 'stay' && room.state.active ? finishOrStay : room.state.active ? sleep : take.back}] : []),
      ...(offered && !journal.end ? [{ art: 'chambre-cles', name: 'les clés', run: offer }] : []),
      ...(journal.end === 'ticket' ? [{ art: 'objet-billet', name: 'monter à bord', run: board }] : []),
    ],
  };
}
