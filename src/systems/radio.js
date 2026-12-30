import { createRadioSound } from '../audio/radio.js';
import { RADIO } from '../story.js';
import { clamp, valueNoise2D } from '../world/noise.js';

// The wireless on the dashboard. Until Hector mends it, it comes on when it likes and is hardly ever clear. After that it takes cassettes.
// journal.radio: nothing, then 'heard', then 'fixed'. journal.tapes: the cassettes you were given. journal.told: how many bulletins, cut short and whole.
const ALONE = 22; // seconds it stays on when nobody asked for it

export function createRadio({ audio, journal, narrative, satchel, car, foot, world, checkpoint }) {
  const { mixer } = audio;
  const sound = createRadioSound(mixer);
  const tapes = (journal.tapes ||= []);
  const told = (journal.told ||= { cut: 0, full: 0 });
  const state = { on: false, tape: null, clear: 0, fixed: journal.radio === 'fixed' };
  let driven = 0; // seconds on the road, for its first word
  let alone = 0; // seconds before it goes quiet again by itself
  let next = 0; // seconds before the announcer, once the music is over
  let clock = 0;
  const show = (text) => {
    narrative.aside(text, 2600 + text.length * 58);
    journal.history.push({ text });
    checkpoint();
  };

  function click() {
    audio.hand('switch', { rate: 0.8 });
  }
  function off() {
    if (!state.on) return;
    Object.assign(state, { on: false, tape: null });
    alone = 0;
    sound.stop();
    click();
  }
  function start(tape = null) {
    if (!state.on || tape !== state.tape) click();
    sound.stop();
    Object.assign(state, { on: true, tape });
    next = 0.9;
    if (!tape) return;
    sound.play(tape, off);
    narrative.once(`tape_${tape}`, () => show(RADIO.tapes[tape].text));
  }

  // The announcer, then the hall, then the announcer
  function bulletin() {
    const which = state.fixed ? 'full' : 'cut';
    const wave = RADIO.waves[told[which]];
    if (wave && !foot.state.active && !narrative.speaker) {
      told[which]++;
      show(wave[which]);
    }
    const long = sound.say(wave ? 1.4 + wave[which].length * 0.052 : 5, which === 'cut');
    next = long + 1.2;
    return long;
  }

  function touch() {
    if (!mixer.on) return;
    if (!state.fixed) {
      if (state.on) return off();
      start();
      if (journal.radio) return;
      journal.radio = 'heard';
      return show(RADIO.first);
    }
    satchel.open([
      ...tapes.map((id) => ({ art: `van-cassette-${id}`, name: RADIO.tapes[id].name, run: () => start(id) })),
      { art: 'van-radio', name: RADIO.tune, run: () => start() },
      ...(state.on ? [{ art: 'signe-main', name: RADIO.stop, run: off }] : []),
    ]);
  }

  // Somebody puts a cassette in your pocket
  function give(id, after = 0) {
    if (tapes.includes(id)) return;
    tapes.push(id);
    checkpoint();
    setTimeout(() => {
      audio.hand('put');
      show(RADIO.tapes[id].got);
    }, after);
  }
  function mend() {
    journal.radio = 'fixed';
    state.fixed = true;
    off();
    click();
  }

  let programme = 0; // 0 the announcer comes next, 1 the music
  // ear: audio.ear, busy: somebody talks or you read
  function update(dt, { inside, busy }) {
    if (!mixer.on) return;
    clock += dt;
    const { position: { x, z }, speed, bump } = car.state;
    const walks = foot.state.active;
    if (!walks && Math.abs(speed) > 4 && !state.on) driven += dt;
    // It has a will of its own: a few minutes down the road, and later when you brake hard
    if (!state.on && !state.fixed && !walks && !busy && !satchel.isOpen && (journal.radio ? bump && Math.random() < 0.3 : driven > 100)) {
      start();
      alone = ALONE;
      if (!journal.radio) {
        journal.radio = 'heard';
        next = 8; // time to read about it
        show(RADIO.first);
      }
    }
    if (alone && (alone -= dt) <= 0) off();

    const at = walks ? audio.ear.of(x, z) : { d: 0, pan: 0, clear: 1 };
    if (at.d > 70) off();
    // High ground hears the mainland. Hector's aerial does not mind the glens.
    const place = clamp(world.getTerrainHeight(x, z) / 80 + valueNoise2D(x * 0.013, z * 0.013) * 0.9 - 0.3, 0, 1);
    const drop = valueNoise2D(clock * 1.7, 5) * 0.7 + valueNoise2D(clock * 9, 2) * 0.3;
    state.clear = state.tape ? 1 : state.fixed ? 0.86 + 0.14 * place : clamp((0.12 + 0.55 * place) * (drop > 0.42 ? 1.25 : 0.25), 0.03, 0.75);
    const near = walks ? clamp(1 - at.d / 32, 0, 1) ** 2 * 0.5 : inside ? 1 : 0.62;
    sound.update(clock, {
      loud: state.on ? 0.5 * near * (busy ? 0.35 : 1) : 0, clear: state.clear, pan: walks ? at.pan : inside ? -0.35 : 0,
      tone: walks ? 500 + 1400 * near : inside ? 3800 : 2300, slack: state.tape ? 0.7 : 0.25,
    });
    if (!state.on || state.tape || sound.tape || (next -= dt) > 0) return;
    if (programme) {
      sound.play('bal', () => (next = 2));
      programme = 0;
    } else {
      bulletin();
      programme = 1;
    }
  }

  return { state, touch, give, mend, off, update, start,
    // The score keeps quiet while you can hear it
    get heard() { return state.on && (!foot.state.active || audio.ear.of(car.state.position.x, car.state.position.z).d < 24); } };
}
