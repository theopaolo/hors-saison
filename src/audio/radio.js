import { clamp } from '../world/noise.js';
import { filter } from './mixer.js';

// The wireless of the van: a loudspeaker the size of a saucer behind the dashboard, and what lies between you and the station.
// What it plays comes from src/sound/tape/, made by tools/sound/score_tapes.py. The announcer is made here, and nobody has ever understood a word.
const VOWELS = [[730, 1090], [530, 1840], [390, 1990], [570, 840], [440, 1020], [300, 870], [640, 1190]]; // the two hollows of a mouth, Hz

export function createRadioSound(mixer) {
  let set = null;
  let tape = null; // the music running through it now
  let voice = 0; // the clock when the announcer is done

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
    // Four seconds of nothing in particular, with specks in it
    const air = new AudioBuffer({ length: ctx.sampleRate * 4, sampleRate: ctx.sampleRate });
    const px = air.getChannelData(0);
    for (let i = 0; i < px.length; i++) px[i] = (Math.random() - 0.5) * 0.34;
    for (let k = 0; k < 90; k++) {
      const [at, loud] = [Math.floor(Math.random() * (px.length - 400)), Math.random() ** 3 * 1.6];
      for (let i = 0; i < 260; i++) px[at + i] += loud * Math.exp(-i / 38) * (Math.random() - 0.5) * 2;
    }
    const noise = new AudioBufferSourceNode(ctx, { buffer: air, loop: true });
    noise.connect(hiss);
    noise.start();
    set = { into, hiss, thin, dull, level, side };
  }

  // Somebody reads something out, for so many seconds. Syllables, with the tune of a bulletin.
  function say(seconds) {
    if (!mixer.on) return;
    set || build();
    const { ctx } = mixer;
    const from = ctx.currentTime + 0.25;
    voice = from + seconds;
    const cords = new OscillatorNode(ctx, { type: 'sawtooth', frequency: 118 });
    const mouth = new GainNode(ctx, { gain: 0 });
    const hollows = [0, 1].map((i) => {
      const f = new BiquadFilterNode(ctx, { type: 'bandpass', Q: 7 - i * 2 });
      cords.connect(f).connect(new GainNode(ctx, { gain: [2.6, 1.7][i] })).connect(mouth);
      return f;
    });
    mouth.connect(set.into);
    for (let at = from, k = 0; at < voice - 0.2; k++) {
      const long = 0.1 + Math.random() * 0.13;
      const vowel = VOWELS[Math.floor(Math.random() * VOWELS.length)];
      hollows.forEach((f, i) => f.frequency.setTargetAtTime(vowel[i], at, 0.025));
      cords.frequency.setTargetAtTime((128 - 26 * ((at - from) % 2.4) / 2.4) * (0.94 + Math.random() * 0.14), at, 0.03);
      mouth.gain.setTargetAtTime(0.32 + Math.random() * 0.2, at, 0.014);
      mouth.gain.setTargetAtTime(0.015, at + long * 0.7, 0.022);
      at += long + (k % 9 === 8 ? 0.34 : Math.random() < 0.2 ? 0.08 : 0.015);
    }
    mouth.gain.setTargetAtTime(0, voice, 0.02);
    cords.start(from);
    cords.stop(voice + 0.3);
    cords.onended = () => mouth.disconnect();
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
  }

  // loud: at your ears, 0 to 1. clear: how much of the station gets through. tone: Hz the walls let pass. slack: how badly the tape runs.
  function update(clock, { loud, clear, tone, pan, slack }) {
    if (!set) return;
    const { glide } = mixer;
    glide(set.level.gain, loud, 0.12);
    glide(set.into.gain, clear, 0.05);
    glide(set.hiss.gain, (1 - clear) * 0.62 + 0.03, 0.05);
    glide(set.dull.frequency, clamp(tone, 200, 3800), 0.15);
    glide(set.side.pan, pan, 0.15);
    if (tape) tape.handle.rate.value = 1 + slack * (0.006 * Math.sin(clock * 2.7) + 0.004 * Math.sin(clock * 6.9 + 1)) - slack * 0.012 * Math.max(0, Math.sin(clock * 0.31)) ** 9;
  }

  return { say, play, stop, update, get speaking() { return mixer.now < voice; }, get tape() { return tape?.name || null; } };
}
