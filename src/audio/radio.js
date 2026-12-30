import { clamp } from '../world/noise.js';
import { filter, takeLengths } from './mixer.js';

// The wireless of the van: a loudspeaker the size of a saucer behind the dashboard, and what lies between you and the station.
// What it plays comes from src/sound/tape/: the music from tools/sound/score_tapes.py, the announcer and the static from tools/sound/place.py.
// The announcer is a man who reads a novel. Through this loudspeaker nobody has ever understood a word.
const READS = takeLengths('tape/bulletin'); // seconds

export function createRadioSound(mixer) {
  let set = null;
  let tape = null; // the music running through it now
  let speech = null; // the announcer: { handle, end, cut }
  let said = -1; // what he read last
  let air = null; // the static
  let gone = 0; // until when there is nothing but static

  function build() {
    const { ctx, buses } = mixer;
    const into = new GainNode(ctx);
    const hiss = new GainNode(ctx, { gain: 0 });
    const thin = filter(ctx, { type: 'highpass', frequency: 240, Q: 0.6 });
    const dull = filter(ctx, { type: 'lowpass', frequency: 3800, Q: 0.6 });
    const curve = new Float32Array(257).map((_, i) => Math.tanh((i / 128 - 1) * 2.2) / Math.tanh(2.2));
    const level = new GainNode(ctx, { gain: 0 });
    const side = new StereoPannerNode(ctx);
    into.connect(thin);
    hiss.connect(thin);
    thin.connect(dull).connect(new WaveShaperNode(ctx, { curve })).connect(level).connect(side).connect(buses.music.in);
    set = { into, hiss, thin, dull, level, side };
  }

  // Somebody reads something out, for about so many seconds. cut: the static swallows the end. Returns how long it takes.
  function say(seconds, cut) {
    if (!mixer.on) return seconds;
    set || build();
    // One of the three that fit best. Cut short, it has to be longer than what you hear of it.
    const fits = READS.map((long, i) => [Math.abs(long - seconds - (cut ? 1.5 : 0)), i]).filter(([, i]) => i !== said).sort((a, b) => a[0] - b[0]);
    said = fits[Math.floor(Math.random() * 3)][1];
    const long = cut ? Math.min(seconds, READS[said] - 0.4) : READS[said];
    speech = { handle: mixer.play('tape/bulletin', { into: set.into, take: said, at: mixer.now + 0.25, fade: 0.04, late: 3 }), end: mixer.now + 0.25 + long, cut };
    return long;
  }

  // done: called when it has come to its end, not when it is stopped
  function play(name, done) {
    if (!mixer.on) return;
    set || build();
    stop();
    const me = (tape = { handle: mixer.play(`tape/${name}`, { into: set.into, gain: 1, fade: 0.25, late: 12 }), name });
    me.handle.ended.then(() => tape === me && ((tape = null), done?.()));
  }
  function stop() {
    const old = tape;
    tape = null;
    old?.handle.stop(0.12);
    speech?.handle.stop(0.12);
    speech = null;
  }

  // loud: at your ears, 0 to 1. clear: how much of the station gets through. tone: Hz the walls let pass. slack: how badly the tape runs.
  function update(clock, { loud, clear, tone, pan, slack }) {
    if (!set) return;
    const { glide, now } = mixer;
    if (!air || air.lost < now) air = mixer.play('tape/static', { into: set.hiss, loop: true, late: 60 });
    if (speech && now > speech.end) {
      if (speech.cut) { // the station slips away in the middle of a word
        speech.handle.stop(0.03);
        gone = now + 0.7;
      }
      speech = null;
    }
    glide(set.level.gain, loud, 0.12);
    glide(set.into.gain, clear, 0.05);
    glide(set.hiss.gain, (1 - clear) * 0.75 + (clear === 1 ? 0.05 : 0.13) + (now < gone ? 0.45 : 0), 0.05);
    glide(set.dull.frequency, clamp(tone, 200, 3800), 0.15);
    glide(set.side.pan, pan, 0.15);
    if (tape) tape.handle.rate.value = 1 + slack * (0.006 * Math.sin(clock * 2.7) + 0.004 * Math.sin(clock * 6.9 + 1)) - slack * 0.012 * Math.max(0, Math.sin(clock * 0.31)) ** 9;
  }

  return { say, play, stop, update, get tape() { return tape?.name || null; } };
}
