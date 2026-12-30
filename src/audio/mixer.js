import cuts from '../sound/index.json'; // how long a loop is, where the takes of a sprite are. Written by tools/sound/

// The desk. One context, a few buses, a room around them, a limiter at the end. Every sound of the game goes through here.
//   music   the score            air     sea, wind, rain: what is all around you
//   far     birds, beasts, bells, whatever stands somewhere out there
//   things  steps, doors, rain on your own roof    van     the motor and the tyres, heard from wherever you are
//   paper   pages, stamps, the satchel
// Put a file in src/sound/ and it can be played by its name, folder included: play('sea/surf', { bus: 'air', loop: true })
const urls = Object.fromEntries(Object.entries(import.meta.glob('../sound/**/*.{m4a,mp3}', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.match(/sound\/(.+)\.\w+$/)[1], url]));
export const loopLength = (name) => cuts.loops[name];
export const takeLengths = (name) => cuts.sprites[name].map(([, long]) => long);
export const soundNames = (like) => Object.keys(urls).filter((name) => like.test(name));

const BUSES = { music: 0.8, air: 1.3, far: 1.25, things: 1.2, van: 1.02, paper: 1.1 };
const CHANNELS = { engine: ['engine'], ambient: ['air', 'far', 'things', 'van', 'paper'], music: ['music'] };
const HOLLOWED = ['van']; // leaves a hollow round 330 Hz for the instruments, see systems/audio.js. Each one costs a tenth of all the rest
const KEEP = 240; // seconds a decoded sound is kept after its last use
const LATE = 0.3; // a step that comes later than this is not a step any more
const FILTERED = ['air', 'far']; // what a wall or a closed door darkens
const ROOMED = ['far', 'things']; // what the place answers to
export const EDGE = 0.128; // loops carry this much of themselves again at both ends, see lib.py

// What comes back from the land: walls, slopes and trunks, each sending the sound back once. [seconds, how much], left and right in turn.
// dark: the lowpass of it all. Plain delays: a convolver sounds no better out of doors and costs more than the whole rest of the desk.
const ROOMS = {
  village: { dark: 2200, gain: 0.2, from: [[0.038, 1], [0.051, 0.8], [0.083, 0.6], [0.097, 0.5], [0.149, 0.3], [0.171, 0.25]] },
  glen: { dark: 1000, gain: 0.26, from: [[0.352, 0.7], [0.379, 0.9], [0.401, 1], [0.436, 0.6], [0.787, 0.35], [0.846, 0.3]] },
  wood: { dark: 2400, gain: 0.42, from: [[0.013, 1], [0.023, 0.9], [0.041, 0.7], [0.059, 0.6], [0.088, 0.42], [0.127, 0.3]] },
};

// Filters move in small steps, thirty a second. Left to the audio thread, each of them costs as much as ten loops.
const stepped = new WeakSet();
export function filter(ctx, options) {
  const node = new BiquadFilterNode(ctx, { Q: 0.3, ...options });
  stepped.add(node.frequency).add(node.gain);
  return node;
}

export function createMixer() {
  let ctx = null;
  let master = null;
  let out = null; // what leaves the desk
  let muted = false;
  let room = null;
  const buses = {};
  const volume = { engine: 1, ambient: 1, music: 1 };
  const loading = {};
  const said = new WeakMap(); // where each parameter was last sent
  const wanted = {}; // the clock when each file was last asked for
  const last = {}; // the take you heard last

  // The first gesture of the player opens the sound
  function start() {
    if (ctx) return ctx.resume();
    ctx = new AudioContext();
    master = new GainNode(ctx, { gain: muted ? 0 : 1 });
    const limiter = new DynamicsCompressorNode(ctx, { threshold: -6, knee: 4, ratio: 20, attack: 0.002, release: 0.18 });
    // The compressor turns everything up by itself, this takes it back
    out = new GainNode(ctx, { gain: 0.72 });
    master.connect(limiter).connect(out).connect(ctx.destination);
    for (const [name, gain] of Object.entries(BUSES)) {
      // in (a wall between you and it, where there can be one) > level > ducking > master
      const level = new GainNode(ctx, { gain });
      const tone = FILTERED.includes(name) && filter(ctx, { type: 'lowpass', frequency: 20000 });
      const hollow = HOLLOWED.includes(name) && filter(ctx, { type: 'peaking', frequency: 330, Q: 0.5, gain: 0 });
      const duck = new GainNode(ctx);
      if (tone) tone.connect(level);
      (hollow ? level.connect(hollow) : level).connect(duck).connect(master);
      buses[name] = { in: tone || level, tone, level, hollow, duck, gain };
    }
    // The engine and the rain on the roof share the cab's filters, but have separate volume controls.
    buses.engine = { in: buses.van.in };
    for (const [channel, names] of Object.entries(CHANNELS)) {
      for (const name of names) {
        const input = new GainNode(ctx, { gain: volume[channel] });
        input.connect(buses[name].in);
        buses[name].in = input;
      }
    }
    document.addEventListener('visibilitychange', () => {
      clearTimeout(sleeping);
      if (document.hidden) sleeping = setTimeout(() => ctx.suspend(), 250);
      else ctx.resume();
      glide(master.gain, muted || document.hidden ? 0 : 1, document.hidden ? 0.15 : 0.6);
    });
    // A telephone call stops the context too, and only a touch may start it again
    for (const touch of ['pointerdown', 'keydown']) addEventListener(touch, () => ctx.state !== 'running' && !document.hidden && ctx.resume());
  }
  let sleeping = 0; // the timer that puts the context to sleep behind another tab

  // You walk from one room into the next: the new one comes up while the old one rings out. No name: a cab, or the open moor. Nothing answers.
  function enter(name) {
    if (!ctx || (room && room.name === name)) return;
    const old = room;
    room = { name };
    if (name) {
      const { from, dark, gain } = ROOMS[name];
      room.in = new GainNode(ctx, { channelCount: 1, channelCountMode: 'explicit' });
      room.out = new GainNode(ctx, { gain: 0 });
      const ears = new ChannelMergerNode(ctx, { numberOfInputs: 2 });
      from.forEach(([delayTime, much], i) => room.in.connect(new DelayNode(ctx, { delayTime })).connect(new GainNode(ctx, { gain: much / 2 })).connect(ears, 0, i % 2));
      ears.connect(filter(ctx, { type: 'lowpass', frequency: dark })).connect(room.out).connect(master);
      for (const bus of ROOMED) buses[bus].duck.connect(room.in);
      glide(room.out.gain, gain * 2, 1.2);
    }
    if (!old?.in) return;
    for (const bus of ROOMED) buses[bus].duck.disconnect(old.in);
    glide(old.out.gain, 0, 2.5);
    setTimeout(() => old.out.disconnect(), 2500);
  }

  function load(name) {
    if (name instanceof AudioBuffer) return Promise.resolve(name);
    if (!urls[name]) return Promise.reject(new Error(`No sound called ${name}`));
    for (const old in wanted) if (wanted[old] < ctx.currentTime - KEEP) [delete wanted[old], forget(old)]; // what plays now goes on playing
    wanted[name] = ctx.currentTime;
    return (loading[name] ||= fetch(urls[name], { priority: name.startsWith('music/') ? 'low' : 'high' }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status} ${name}`)))).then((data) => ctx.decodeAudioData(data)).catch((e) => {
      setTimeout(forget, 5000, name); // no network: whoever still wants it asks again
      throw e;
    }));
  }

  const forget = (name) => delete loading[name]; // a long piece is 60 MB once decoded, all of them together are over 200

  // Another take than the last one
  function deal(name) {
    const n = cuts.sprites[name].length;
    const i = Math.floor(Math.random() * (last[name] === undefined ? n : n - 1));
    return (last[name] = i + (i >= last[name] ? 1 : 0));
  }

  // Starts a sound once it is there. Returns a handle straight away.
  // name: a file, or a buffer you made. at: seconds of the context's clock. loop: true, or [start, end] in seconds. take: which cut of a sprite, any if you do not say.
  // late: seconds after which it had better stay silent, if the network was slow. tone: a lowpass, for what is far or behind something. into: a node to play in rather than a bus, straight unless you give a pan.
  function play(name, { bus = 'things', into, gain = 1, rate = 1, pan, at = 0, offset = 0, loop = false, fade = 0.005, take, tone, late = LATE } = {}) {
    if (!ctx) return null;
    const source = new AudioBufferSourceNode(ctx, { playbackRate: rate, loop: !!loop });
    const level = new GainNode(ctx, { gain: 0 });
    source.connect(level);
    const nodes = [level];
    if (tone) nodes.push(filter(ctx, { type: 'lowpass', frequency: tone }));
    if (!into || pan !== undefined) nodes.push(new StereoPannerNode(ctx, { pan: pan || 0 }));
    nodes.reduce((a, b) => a.connect(b)).connect(into || buses[bus].in);
    let gone = false;
    const due = Math.max(at, ctx.currentTime);
    const handle = {
      gain: level.gain, rate: source.playbackRate, pan: nodes.at(-1).pan, tone: tone && nodes[1].frequency,
      ended: new Promise((done) => (source.onended = done)),
      stop(over = 0.05) {
        gone = true;
        level.gain.cancelAndHoldAtTime?.(ctx.currentTime);
        level.gain.setTargetAtTime(0, ctx.currentTime, over / 3);
        if (source.buffer) source.stop(ctx.currentTime + over * 1.5);
      },
    };
    const sprite = cuts.sprites[name]?.[take ?? deal(name)];
    load(name).then((buffer) => {
      if (gone || (!loop && ctx.currentTime > due + late)) return source.onended();
      source.buffer = buffer;
      if (Array.isArray(loop)) [source.loopStart, source.loopEnd] = loop;
      else if (loop && cuts.loops[name]) [source.loopStart, source.loopEnd] = [EDGE, EDGE + cuts.loops[name]];
      const when = Math.max(at, ctx.currentTime);
      const asked = said.get(level.gain); // it may have been moved while it was loading
      level.gain.setValueAtTime(0, when);
      if (asked === undefined) level.gain.linearRampToValueAtTime(gain, when + fade);
      else level.gain.setTargetAtTime(asked, when, 0.12);
      if (sprite) source.start(when, sprite[0], sprite[1]);
      else source.start(when, offset + source.loopStart);
    }).catch(() => {
      handle.lost = ctx.currentTime + 5; // when to ask again
      source.onended();
    });
    return handle;
  }

  // Moves a parameter without a click, `over` seconds. Filters want to be told thirty times a second. Says nothing to the audio thread if nothing has changed.
  function glide(param, to, over = 0.3) {
    const was = said.get(param);
    if (was !== undefined && Math.abs(was - to) <= Math.abs(was) * 0.004 + 1e-5) return;
    if (stepped.has(param)) {
      const next = was === undefined ? param.value : was;
      param.value = next + (to - next) * (1 - Math.exp(-0.1 / over));
      return said.set(param, param.value);
    }
    said.set(param, to);
    param.setTargetAtTime(to, ctx.currentTime, over / 3);
  }

  function setVolume(channel, gain) {
    volume[channel] = gain;
    if (ctx) for (const name of CHANNELS[channel]) glide(buses[name].in.gain, gain, 0.1);
  }

  function toggleMute() {
    muted = !muted;
    if (ctx) glide(master.gain, muted ? 0 : 1, 0.25);
    return !muted;
  }

  return { start, load, forget, play, glide, enter, toggleMute, setVolume, buses, get out() { return out; }, get ctx() { return ctx; }, get now() { return ctx ? ctx.currentTime : 0; }, get on() { return !!ctx; } };
}
