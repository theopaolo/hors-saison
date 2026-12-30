// The score at play. The notes are written and rendered by tools/sound/score.py, this file only decides when.
// Music is an event: something in the world calls it, it says its phrase, then it owes you a long silence.
//   whole pieces   title, beach, dusk, end
//   driving        mist, golden, rain: four bars at a time, laid in layers while you drive (pulse, low, tune, colour)
//   small ones     arriving, meeting, lending, a note from Ishbel, a find, a few notes on the moor, one under the spruce
import { soundNames } from './mixer.js';
import score from './score.json'; // lengths and phrase ends, written by score.py

const LEVEL = { whole: 0.65, cells: 0.5, small: 0.26 };
// One note of these stands 3 dB above the others
const SOFTER = { 'moor-3': 0.67, 'moor-7': 0.75, 'find-2': 0.67, 'note-1': 0.74, 'note-2': 0.75, 'note-3': 0.73, 'lend-iain': 0.84, 'meet-effie-2': 0.86 };
const TALKING = 0.4; // what is left of it while somebody speaks or you read
const MINUTE = 60;
const between = (a, b) => a + Math.random() * (b - a);
const file = (name) => `music/${name}`;

export function createMusic(mixer) {
  let on = null; // the piece playing now, one at a time
  let rest = 45; // seconds of silence still owed
  let busy = 0; // the clock when the last small phrase is over
  let scene = {};
  let mood = null;
  let moving = 0; // seconds of steady driving, or of walking
  let still = 0;
  let roundOver = false;
  let ducked = false;
  let voice = [0, 0]; // from when to when something is being said, or about to be
  let desk = null;
  const heard = {}; // when each thing was last played
  const decks = {};
  const played = new Set();

  // Whole pieces have the chapel in them. Cells and small phrases are dry, and ring in the same chapel here.
  function open() {
    if (desk || !mixer.ctx) return;
    const { ctx, buses } = mixer;
    const chapel = new ConvolverNode(ctx, { disableNormalization: true });
    const furnish = () => mixer.load(file('room')).then((buffer) => (chapel.buffer = buffer)).catch(() => setTimeout(furnish, 8000));
    furnish();
    chapel.connect(new GainNode(ctx, { gain: 0.5 })).connect(buses.music.in);
    desk = {};
    for (const [name, gain] of Object.entries(LEVEL)) {
      desk[name] = new GainNode(ctx, { gain });
      desk[name].connect(buses.music.in);
      if (name !== 'whole') desk[name].connect(chapel);
      buses[name] = { in: desk[name] };
    }
  }

  const since = (name) => mixer.now - (heard[name] ?? -Infinity);
  // One of a family, all of them before any comes back
  function deal(family, all = Object.keys(score).filter((k) => k.startsWith(family))) {
    if (!decks[family]?.length) decks[family] = all.sort(() => Math.random() - 0.5);
    return decks[family].pop();
  }

  function small(name, after = 0.15) {
    heard[name] = mixer.now;
    const at = mixer.now + after;
    busy = at + score[name].length;
    voice = [at, at + score[name].length * 0.7];
    rest = Math.max(rest, 25);
    mixer.play(file(name), { bus: 'small', gain: (SOFTER[name] || 1) * (mood === 'night' ? 0.6 : 1), at, pan: between(-0.2, 0.2), late: 8 });
  }

  function whole(name, after = 0.1) {
    heard[name] = mixer.now;
    const me = (on = { name });
    mixer.load(file(name)).then(() => {
      if (on !== me) return;
      me.from = mixer.now + after;
      me.over = me.from + score[name].length;
      voice = [me.from, me.over - 3];
      me.handle = mixer.play(file(name), { bus: 'whole', at: me.from });
    }).catch(() => unheard(me));
  }

  function drive(name, { at = 0, dark = false } = {}) {
    heard[name] = mixer.now;
    mixer.glide(desk.cells.gain, LEVEL.cells * (ducked ? TALKING : 1), 0.1);
    const me = (on = { name, dark, half: 0, halves: 5 + Math.floor(Math.random() * 4) });
    const cells = (m) => Promise.all(soundNames(new RegExp(`^music/${m}/`)).map(mixer.load));
    cells(name).then(() => on === me && (me.next = Math.max(at, mixer.now + 0.4))).catch(() => unheard(me));
    if (name === 'mist' && !dark) cells('golden').catch(() => {}); // the sun may come out on any phrase
  }

  // The network did not bring it. Another time.
  function unheard(me) {
    if (on !== me) return;
    delete heard[me.name];
    [on, rest] = [null, 60];
  }

  // Lets the phrase finish. It rings, and the silence starts after it.
  function leave() {
    if (!on || on.leaving) return;
    on.leaving = true;
    if (on.halves) return on.half ? null : finish(); // the next bar line gets the last chord
    if (!on.from) return finish();
    const end = score[on.name].ends.slice(0, -1).find((e) => on.from + e > mixer.now + 0.3);
    if (!end) return;
    on.handle.gain.setTargetAtTime(0, on.from + end, 0.8);
    on.over = on.from + end + 4;
  }

  function finish() {
    voice[1] = Math.min(voice[1], mixer.now);
    on.handle?.stop(1);
    if (!on.halves) mixer.forget(file(on.name));
    rest = on.name === 'title' ? 40 : between(85, 180);
    on = null;
  }

  // The next four bars, just before they are due
  function lay() {
    const { half, middle, lead, pan } = score[on.name];
    const at = on.next;
    voice = [voice[1] > at - 1 ? voice[0] : at, at + (on.leaving || on.half >= on.halves ? 3 : half)];
    // late: it only joins for the last two bars
    const cell = (name, late) => mixer.play(file(`${on.name}/${name}`), {
      bus: 'cells', gain: between(0.8, 1.1), pan: pan[name],
      ...(late ? { at: at + middle - 0.04, offset: lead + middle - 0.04, fade: 0.04 } : { at: at - lead + between(0, 0.012) }),
    });
    if (on.leaving || on.half >= on.halves) {
      cell('fin');
      if (on.turn) return drive(on.turn, { at: at + 2.8 });
      if (on.then) small(on.then, at - mixer.now);
      on.over = at + 6;
      on.next = Infinity;
      return;
    }
    const road = scene.speed > 6 && !scene.place; // the open road, nobody around
    const sings = on.half > 1 && (on.half - 2) % 6 < 4; // four halves of tune, two without
    const side = on.half % 2 ? 'b' : 'a';
    const chance = (p) => Math.random() < p;
    const cast = () => [
      !on.dark && (road || on.half === 0) && ['pulse', `pulse-${side}${chance(0.5) ? 1 : 2}`, chance(0.25)],
      (on.half > 0 || on.dark) && ['low', `low-${side}`],
      sings && (road || on.dark) && ['tune', `tune-${side}${chance(0.5) ? 1 : 2}`, chance(0.2)],
      chance(sings ? 0.35 : 0.7) && ['colour', `colour-${side}`, chance(0.3)],
    ].filter(Boolean);
    // The same players on the same notes do not come back
    let mix = cast();
    for (let i = 0; i < 20 && played.has(on.name + mix); i++) mix = cast();
    played.add(on.name + mix);
    on.pulse = null;
    for (const [role, name, late] of mix) {
      const handle = cell(name, late);
      if (role === 'pulse') on.pulse = handle;
    }
    on.half++;
    on.next = at + half;
  }

  const CUES = {
    title: () => heard.title === undefined && whole('title'),
    // You drive off with the tune still going
    start: () => (rest = 40),
    arrive(id) {
      const name = `arrive-${id}`;
      if (id === 'mile') return leave(); // it has its own note, once it is quiet
      if (!score[name] || since(name) < 8 * MINUTE || mixer.now < busy) return;
      if (!on) small(name, 0.3);
      else if (on.halves && on.half > 1) {
        on.then = name;
        leave();
      }
    },
    meet(id) {
      leave();
      const n = (heard[`meet-${id}`] = (heard[`meet-${id}`] || 0) + 1);
      const name = `meet-${id}-${2 - (n % 2)}`;
      if (!on && since(name) > 4 * MINUTE && mixer.now > busy) small(name);
    },
    lend: (id) => small(`lend-${id}`, 0.5),
    note: () => !on && mixer.now > busy && since('note') > 75 && ((heard.note = mixer.now), small(deal('note'), 0.4)),
    find: () => small(deal('find')),
    sit() {
      if (on && on.name !== 'beach') {
        on.handle?.stop(3);
        if (on.halves) mixer.glide(desk.cells.gain, 0, 3);
        on = null;
      }
      if (scene.place === 'vaches' && since('beach') > 30 * MINUTE) whole('beach', 3);
      else if (mixer.now > busy) small(deal('moor'), 4);
    },
    stand: () => on?.name === 'beach' && leave(),
    end: () => (roundOver = true),
  };

  // What the weather sounds like
  function look({ rain, darkness, sunStrength }) {
    if (darkness > 0.96) return 'night';
    if (darkness > 0.75) return 'dusk';
    if (rain > 0.5) return 'rain';
    return sunStrength > 0.8 ? 'golden' : 'mist';
  }

  // Silence is over: what is there to say here?
  function begin() {
    if (scene.seated || moving < 6) return;
    if (roundOver) {
      roundOver = false;
      return whole('end');
    }
    if (scene.onFoot && scene.place) return; // somebody lives here
    if (mood === 'dusk' && since('dusk') > 30 * MINUTE) return whole('dusk');
    // At night you are left alone. One tune for the drive home, and a few notes a long way apart when you walk.
    if (mood === 'night') {
      rest = between(110, 260);
      if (scene.onFoot) small(deal('moor'));
      else if (since('home') > 9 * MINUTE) {
        heard.home = mixer.now;
        drive(deal('dark', ['mist', 'rain']), { dark: true });
      }
      return;
    }
    // In the dark, the other two without their pulse
    if (!scene.onFoot) return mood === 'dusk' ? drive(deal('dark', ['mist', 'rain']), { dark: true }) : drive(mood);
    small(deal('moor'));
    rest = between(40, 110);
  }

  function update(dt, now) {
    scene = now;
    open();
    if (!desk) return;
    if (scene.radio) { // somebody else plays
      leave();
      rest = Math.max(rest, 30);
    }
    const quiet = !!(scene.person || scene.reading);
    if (quiet !== ducked) {
      ducked = quiet;
      for (const name of ['whole', 'cells']) mixer.glide(desk[name].gain, LEVEL[name] * (quiet ? TALKING : 1), quiet ? 0.8 : 4);
    }

    const goes = scene.onFoot ? !scene.seated : scene.speed > 4;
    moving = goes && !quiet ? moving + dt : 0;
    still = goes ? 0 : still + dt;

    const sky = look(scene.weather);
    if (sky !== mood) {
      const sun = sky === 'golden' && mood;
      if (on?.halves && sun) [on.turn, on.leaving] = [sky, true];
      else if (on?.halves) leave();
      if (sky === 'night') rest = Math.max(rest, 60);
      else if (mood) rest = Math.min(rest, sun || sky === 'dusk' ? 25 : 45); // a change of light is a reason to play
      mood = sky;
    }

    if (on) {
      if (on.halves) {
        if (still > 4 || scene.person) leave();
        if (!on) return;
        if (mixer.now > on.next - 0.5) lay();
        // The pulse is in the wheels: slow down and it thins
        else if (on.pulse && mixer.now > on.next - score[on.name].half + 0.5) mixer.glide(on.pulse.gain, 0.35 + 0.65 * Math.min(1, scene.speed / 11), 2);
      }
      if (mixer.now > on.over) finish();
      return;
    }
    if (mixer.now < busy || quiet || scene.radio) return;
    if (scene.place === 'mile') { // the wind has stopped, one note comes up
      if (since('wood') > 5 * MINUTE) small('wood', 2);
      return;
    }
    if (roundOver) rest = Math.min(rest, 3); // on your way from the last door
    rest -= dt;
    if (rest <= 0) begin();
  }

  return {
    // Something happened: 'title', 'start', 'arrive:<place>', 'meet:<person>', 'lend:<person>', 'note', 'find', 'sit', 'stand', 'end'
    cue(name) {
      open();
      const [what, id] = name.split(':');
      if (!scene.radio || ['title', 'start', 'end', 'stand'].includes(what)) CUES[what]?.(id);
    },
    // Every frame. scene: see systems/audio.js
    update,
    // A phrase is on its way in, or being said: the world makes room a little before the first note
    get speaks() { return mixer.now > voice[0] - 0.9 && mixer.now < voice[1]; },
  };
}
