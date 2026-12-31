import { airNoise, clamp, lerp, smoothstep } from '../world/noise.js';
import { EDGE, filter, loopLength } from './mixer.js';

// The library van, from the cab and from the road, and the post van that goes round the other way.
// tools/sound/van.py made five speeds of the engine. Only the two around the present one play, and they have to be in step to the sample,
// or you would hear two engines. So the crankshaft is counted here: every change of speed is told to the audio thread ahead of time.
const SPEEDS = [640, 1000, 1450, 1950, 2500];
const IDLE = 640;
// Engine turns a minute for one metre a second, gear by gear. The gearbox only exists here.
const GEARS = [520, 272, 168, 118];
// The cattle grid at the end of the meadow, as traces.js draws it: ten bars, 23 cm apart
const [BARS, GAP, AXLE] = [10, 0.233, 1.3];
// What the tyres say on each ground of systems/audio.js
const TYRES = { road: 'road', wood: 'road', gravel: 'rough', shingle: 'rough', stone: 'rough', grass: 'grass', needles: 'grass', wetgrass: 'mud', sand: 'sand', wetsand: 'sand', snow: 'sand' };
const LOUD = { road: 0.7, rough: 0.78, grass: 0.78, mud: 0.78, sand: 0.78 };
const POST = [['van/post-820', 820], ['van/post-1700', 1700], ['van/post-2700', 2700]];

// ground: (x, z) => what lies there, see systems/audio.js
export function createVanSound(mixer, world, ground) {
  let engine = null; // the subgraph, once the sound is open
  const turns = []; // the loops that are there, slowest first
  let fetching = false;
  let loops = {};
  let shaft = null; // until when it is told how fast to turn, how many cycles it will have done by then
  let bed = {}; // road, rough, spray, rattle, whine, cab: they run while it rolls
  let turning = false;
  let bornAt = 0;
  let stoppedAt = -999;
  let nextTick = 0;
  let gear = 0;
  let rpm = IDLE;
  let pull = 0; // 0 the wheels drive the engine, 1 the engine drives the wheels
  let shifting = 0;
  let sinceShift = 9;
  let neutral = true;
  let wander = 0;
  let inCab = false;
  let lastV = 0;
  let caught = -99; // when the second gear last caught
  let jolt = 0;
  let leaned = 0;
  let clinked = 0;
  let heat = 0; // 0 cold iron, 1 it has run for a couple of minutes
  let hill = 0; // the slope, as the engine feels it
  let sag = 0; // turns it loses to the hill
  let used = 0; // 0 something has just changed, 1 the ear has had this very sound for half a minute
  let steady = IDLE;
  let hiccup = 4; // seconds before it misses a beat
  let chirped = -99;
  let lid = 1; // 1 the lid of the glove box is loose, 0 the brakes have thrown it shut
  let parted = 0; // 1 a wheel is in water, 0 the last one has left it behind
  let post = null;
  let postFar = 0;
  let rolled = 0; // metres

  // The two channels of a loop are not left and right: one is the tail pipe, the other the block.
  // Above idle there are four: both of them driven by the wheels, then both of them pulling.
  function build() {
    const { ctx, buses } = mixer;
    const into = new GainNode(ctx);
    const split = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
    into.connect(split);
    const strip = (output, boom) => {
      const wall = filter(ctx, { type: 'lowpass', frequency: 8000 });
      const body = filter(ctx, { type: 'peaking', frequency: boom, Q: 1.3, gain: 0 });
      const level = new GainNode(ctx, { gain: 0.5 });
      const side = new StereoPannerNode(ctx);
      const beat = new GainNode(ctx); // for the one it misses
      split.connect(wall, output);
      wall.connect(body).connect(level).connect(beat).connect(side).connect(buses.engine.in);
      return { wall, body, level, beat, side };
    };
    const pipe = strip(0, 112);
    const block = strip(1, 190);
    const four = new GainNode(ctx, { channelCount: 4, channelCountMode: 'explicit', channelInterpretation: 'discrete' });
    const apart = new ChannelSplitterNode(ctx, { numberOfOutputs: 4 });
    four.connect(apart);
    const [coast, work] = [0, 2].map((first) => [pipe, block].map((part, i) => {
      const gain = new GainNode(ctx, { gain: 0 });
      apart.connect(gain, first + i).connect(part.wall);
      return gain.gain;
    }));
    engine = { into, four, coast, work, pipe, block };
  }

  // One speed after the other, so that on a slow line it runs on the first two
  async function fetchTurns() {
    fetching = true;
    try {
      while (turns.length < SPEEDS.length) turns.push(await revolve(SPEEDS[turns.length]));
    } catch {
      setTimeout(() => (fetching = false), 5000);
    }
  }

  function wake() {
    turning = true;
    bornAt = mixer.now;
    [gear, shifting, sinceShift, rpm, neutral] = [0, 0, 0, 1050, false];
    mixer.play('van/start', { into: engine.into, gain: 1 });
  }

  function sleep() {
    turning = false;
    for (const l of Object.values(loops)) l.stop(0.16);
    [loops, shaft] = [{}, null];
    if (mixer.now - bornAt > 1.2) mixer.play('van/stop', { into: engine.into });
    stoppedAt = mixer.now;
    nextTick = 2.5;
  }

  // The audio thread reads speeds once per block of 128 samples: times are rounded to blocks, so that the count is exact
  const tick = (t) => (Math.ceil((t * mixer.ctx.sampleRate) / 128) * 128) / mixer.ctx.sampleRate;

  // Turns the shaft up to a few hundredths of a second from now, in small steps from the last speed to this one
  function crank() {
    const from = tick(mixer.now + 0.012);
    if (shaft.at < from) { // a slow frame: it has kept its speed meanwhile
      shaft.cycles += ((from - shaft.at) * shaft.rpm) / 120;
      shaft.at = from;
    }
    const until = mixer.now + 0.075;
    const steps = Math.max(1, Math.round((until - shaft.at) / 0.011));
    const long = tick((until - shaft.at) / steps);
    const start = shaft.rpm;
    for (let k = 1; k <= steps && shaft.at < until; k++) {
      shaft.rpm = start + ((rpm - start) * k) / steps;
      for (const l of Object.values(loops)) l.rate.setValueAtTime(shaft.rpm / l.base, shaft.at);
      shaft.cycles += (long * shaft.rpm) / 120;
      shaft.at = tick(shaft.at + long - 1e-6);
    }
  }

  // One speed of the engine. A loop holds a whole number of cycles, two turns each: its true speed comes from its length, or two loops would drift apart.
  async function revolve(speed) {
    const names = speed === IDLE ? ['van/idle'] : [`van/${speed}-off`, `van/${speed}-on`];
    const takes = await Promise.all(names.map(mixer.load));
    const long = loopLength(names[0]);
    let [buffer] = takes;
    if (takes[1]) {
      buffer = mixer.ctx.createBuffer(4, takes[0].length, takes[0].sampleRate);
      takes.forEach((take, k) => [0, 1].forEach((i) => buffer.copyToChannel(take.getChannelData(i), k * 2 + i)));
      names.forEach(mixer.forget);
    }
    return { buffer, rpm: (Math.round((long * speed) / 120) * 120) / long, loop: [EDGE, EDGE + long] };
  }

  // Which gear, how fast it turns, how hard it pulls. The van climbs as fast as it rolls, so the hill has to be heard: the engine
  // sinks into it, takes third, digs. Over the top it lets go.
  function drive(dt, { speed, throttle, grade }) {
    const v = Math.abs(speed);
    hill += (grade * Math.sign(speed) - hill) * (1 - Math.exp(-dt * 1.4));
    const gains = clamp((v - lastV) / dt, -9, 9);
    lastV = v;
    const pushing = throttle > 0 || (speed < -0.2 && throttle < 0);
    sinceShift += dt;
    if (shifting > 0 && (shifting -= dt) <= 0) sinceShift = 0;
    else if (shifting <= 0 && sinceShift > 0.9 && pushing) {
      const soon = speed < 0 ? 0 : v + clamp(gains, 0, 8) * 0.45; // it will be faster by the time the stick is through
      let to = gear;
      if (neutral || v * GEARS[gear] * (1 - sag) > 2150 + clamp(hill * 3000, 0, 600)) {
        to = 0;
        while (to < 3 && soon * GEARS[to] > 2000) to++; // light foot, long legs: it skips one when it can
      } else if (gear > 0 && v * GEARS[gear] * (1 - sag) < 1000 + clamp(hill * 3600, 0, 600)) to = gear - 1;
      if (to !== gear) {
        gear = to;
        shifting = 0.42;
        mixer.play('van/shift', { bus: 'engine', gain: inCab ? 1.4 : 0.6, rate: 0.95 + Math.random() * 0.1, pan: -0.12 });
        // "La seconde accroche aussi."
        if (gear === 1 && mixer.now - caught > 80) {
          caught = mixer.now;
          mixer.play('van/grind', { bus: 'engine', gain: inCab ? 0.5 : 0.25, at: mixer.now + 0.14, rate: 0.95 + Math.random() * 0.15 });
        }
      }
      neutral = false;
    }
    const load = pushing ? clamp(hill * 1.5, 0, 0.22) * (gear === 3 ? 1 : 0.6) : 0;
    sag += (load - sag) * (1 - Math.exp(-dt / (load > sag ? 2.2 : 0.8)));
    const road = v * GEARS[gear] * (1 - sag);
    if (!pushing && road < 850) neutral = true; // foot on the clutch, and let it roll
    // Below a walking pace the clutch slips
    const slip = pushing ? 1120 + clamp(grade, 0, 0.3) * 900 : IDLE;
    // Cold, it idles fast and cannot settle
    const cold = 1 - heat;
    const idle = IDLE + cold * (150 + 45 * Math.sin(wander * 2.7) + 20 * Math.sin(wander * 1.13));
    const want = shifting > 0 ? Math.max(idle, road * 0.92) : neutral ? idle : clamp(Math.max(road, slip), idle, 2500);
    rpm += (want - rpm) * (1 - Math.exp(-dt * (shifting > 0 ? 4.5 : neutral ? 2.6 : 5.5)));
    // Pulls hard while it gains speed or climbs, just enough to hold it once it is there
    wander += dt;
    rpm *= 1 + (Math.sin(wander * 1.9) + Math.sin(wander * 3.17 + 1) + Math.sin(wander * 0.61)) * 0.0011; // no foot and no road is that steady
    const effort = shifting > 0 || neutral ? 0 : pushing ? clamp(0.42 + hill * 3 + (v < 13 ? 0.45 : 0), 0, 1) : 0;
    if (effort > 0.6 && pull < 0.3) chirp();
    pull += (effort - pull) * (1 - Math.exp(-dt * (effort > pull ? 9 : 14)));
    // Now and then a cold cylinder does not catch
    if (heat < 0.8 && (hiccup -= dt) < 0) {
      hiccup = 1.5 + Math.random() * (3 + heat * 14);
      const [from, long] = [mixer.now + 0.02, 34 / rpm];
      for (const { beat } of [engine.pipe, engine.block]) {
        beat.gain.setTargetAtTime(0.22, from, 0.004);
        beat.gain.setTargetAtTime(1, from + long, 0.01);
      }
      rpm *= 0.955;
    }
  }

  // The belt slips on its wheel while it is cold, more when it is wet
  let damp = 0;
  function chirp() {
    if (heat > 0.55 || mixer.now - chirped < 9) return;
    chirped = mixer.now;
    mixer.play('van/belt', { bus: 'engine', gain: (inCab ? 0.28 : 0.26 * loudness) * (1 - heat) * (1 + damp), rate: 0.82 + rpm / 6000 + Math.random() * 0.06, pan: 0 });
  }
  let loudness = 1; // how much of the van reaches you

  // Ten bars for each axle, at the very moment the wheels get there: a purr when you are quick, ten remarks when you are not
  const grid = { ...world.roadSamples[world.roadNear(651, 278)] };
  const along = world.roadTangents[world.roadNear(651, 278)];
  const ready = [true, true];
  function overGrid({ position, yaw, speed, onRoad }, near, pan) {
    const [dx, dz] = [position.x - grid.x, position.z - grid.z];
    if (dx * dx + dz * dz > 900) return;
    const v = Math.abs(speed);
    const way = Math.sign(-(Math.sin(yaw) * along.x + Math.cos(yaw) * along.z) * speed); // which way it crosses
    [AXLE, -AXLE].forEach((axle, i) => {
      const left = (-GAP * (BARS - 1)) / 2 - (dx * along.x + dz * along.z) * way - axle; // metres to the first bar
      if (left > v * 0.13 + 1 || left < -3) ready[i] = true;
      if (!ready[i] || !onRoad || v < 0.4 || left > v * 0.13 || left < -0.3) return;
      ready[i] = false;
      const strong = near * lerp(0.6, 1.35, clamp(v / 9, 0, 1)) * (i ? 0.85 : 1);
      for (let k = 0; k < BARS; k++) {
        mixer.play('van/grid', { bus: 'van', gain: strong * (0.8 + Math.random() * 0.35), rate: (i ? 0.96 : 1) * (0.97 + Math.random() * 0.06), pan: pan + (k % 2 ? 0.12 : -0.12), at: mixer.now + (left + k * GAP) / v, tone: inCab ? 2600 : 9000 });
      }
      if (i && inCab) {
        [jolt, clinked] = [0.55, 9];
        mixer.play('van/clink', { gain: 1, pan: -0.45, at: mixer.now + (left + 2.4) / v });
      }
    });
  }

  function blend(over) {
    // Between two recordings, by the logarithm of the speed
    let i = SPEEDS.findIndex((v) => v > rpm);
    i = clamp(i < 0 ? SPEEDS.length : i, 1, turns.length - 1);
    const x = clamp(Math.log(rpm / SPEEDS[i - 1]) / Math.log(SPEEDS[i] / SPEEDS[i - 1]), 0, 1);
    crank();
    for (const k of [i - 1, i]) {
      if (loops[k]) continue;
      const { buffer, rpm: base, loop } = turns[k];
      const cycle = 120 / base;
      loops[k] = { base, ...mixer.play(buffer, { into: k ? engine.four : engine.into, gain: 0, rate: shaft.rpm / base, at: shaft.at, offset: (shaft.cycles * cycle) % (loop[1] - loop[0]), loop }) };
    }
    for (const [k, l] of Object.entries(loops)) {
      const near = +k === i ? x : +k === i - 1 ? 1 - x : 0;
      mixer.glide(l.gain, Math.sqrt(near), over);
      l.idle = near ? 0 : (l.idle || 0) + 1;
      if (l.idle > 8) {
        l.stop();
        delete loops[k];
      }
    }
    for (const g of engine.coast) mixer.glide(g, Math.sqrt(1 - pull), over);
    for (const g of engine.work) mixer.glide(g, Math.sqrt(pull), over);
  }

  // Something that rolls along with you starts when it is needed and stops when it has been silent for a while
  function keep(name, level, { rate = 1, over = 0.25, bus = 'van', pan, tone } = {}) {
    if (bed[name]?.lost > mixer.now) return;
    if (bed[name]?.lost) delete bed[name];
    const on = bed[name];
    if (level > 0.003) {
      const b = on || (bed[name] = mixer.play(name, { into: mixer.buses[bus].in, loop: true, gain: 0, rate, pan, tone, offset: Math.random() * 2 }));
      b.quiet = 0;
      mixer.glide(b.gain, level, over);
      mixer.glide(b.rate, rate, over);
      if (pan !== undefined) mixer.glide(b.pan, pan, 0.2);
      if (tone) mixer.glide(b.tone, tone, over);
    } else if (on) {
      mixer.glide(on.gain, 0, over);
      if (++on.quiet > 90) {
        on.stop();
        delete bed[name];
      }
    }
  }

  // ear: see systems/audio.js
  function update(dt, state, ear, { wet, wind }) {
    if (!engine) build();
    const { ctx, glide } = mixer;
    if (state.running && !turning) wake();
    else if (!state.running && turning) sleep();

    const v = Math.abs(state.speed);
    const { inside, open } = ear;
    inCab = inside;
    const at = ear.of(state.position.x, state.position.z);
    // From the cab the pipe is a hum under the floor. Outside it is behind the van, and the block in front of it.
    const [sin, cos] = [Math.sin(state.yaw), Math.cos(state.yaw)];
    const tail = inside ? null : ear.of(state.position.x + sin * 2.6, state.position.z + cos * 2.6);
    const nose = inside ? null : ear.of(state.position.x - sin * 1.8, state.position.z - cos * 1.8);
    const far = inside ? 1 : 13 / Math.max(9, at.d + 4);
    [loudness, damp] = [far, wet];
    heat = clamp(heat + (turning ? dt / 80 : -dt / 420), 0, 1);
    // The same note for minutes tires the ear. Nothing has changed: it slides behind the wind. A bend, a hill, a gear, and it is back.
    const moved = Math.abs(rpm - steady);
    steady += (rpm - steady) * (1 - Math.exp(-dt * 0.8));
    used += moved < 45 && shifting <= 0 && !neutral ? (1 - used) * (dt / 9) : -used * (1 - Math.exp(-dt * 2.2));
    const strain = pull * smoothstep(0.03, 0.12, hill);
    const ease = (1 - 0.42 * used * (1 - 0.5 * strain)) * (1 + 0.2 * strain) * (1 - 0.1 * smoothstep(-0.03, -0.1, hill));
    const { pipe, block } = engine;
    glide(pipe.wall.frequency, inside ? lerp(360, 900, open) : 5200 * tail.clear + 300, 0.3);
    glide(pipe.body.gain, (inside ? 4 : 0) + 2.5 * strain, 0.3);
    glide(pipe.level.gain, (inside ? 0.27 : 0.25 * far) * ease, 0.4);
    glide(pipe.side.pan, inside ? 0 : tail.pan, 0.2);
    glide(block.wall.frequency, inside ? lerp(1150, 2400, open) : 9000 * nose.clear + 300, 0.3);
    glide(block.body.gain, (inside ? 5 : 0) + 3 * strain - 3 * used, 0.3);
    glide(block.level.gain, (inside ? 0.235 : 0.17 * far) * ease, 0.4);
    glide(block.side.pan, inside ? 0 : nose.pan, 0.2);

    if (turning && !ear.busy) drive(dt, state);
    else if (turning) { // the map is open and the world waits
      rpm += (IDLE - rpm) * dt * 3;
      pull *= 1 - dt * 5;
    }
    if (!fetching && turns.length < SPEEDS.length) fetchTurns();
    if (turning && !shaft && turns.length > 1) shaft = { at: tick(Math.max(mixer.now + 0.06, bornAt + 0.85)), cycles: 0, rpm };
    if (shaft) blend(mixer.now - bornAt < 2 ? 0.9 : 0.09);

    const rolling = ear.busy ? 0 : v;
    const pace = clamp(rolling / 15.8, 0, 1);
    const near = inside ? 0.8 : 0.55 * far;
    // Each side has its own ground: two wheels on the verge, and the grass is on that side only
    const lies = [-0.9, 0.9].map((side) => TYRES[ground(state.position.x + cos * side, state.position.z - sin * side)]);
    rolled += rolling * dt;
    const creep = smoothstep(5, 1, rolling); // that slow, you hear the stones and the tufts one by one
    for (const on in LOUD) {
      const [l, r] = lies.map((lie) => +(lie === on));
      const lump = 1 + creep * (clamp(airNoise(rolled * 3.1, l - r) * 9 - 4, 0, 4.5) - 1);
      const swell = on === 'road' ? pace ** 1.2 : Math.sqrt(pace) * lump;
      keep(`van/${on}`, near * LOUD[on] * Math.sqrt((l + r) / 2) * swell, { rate: 0.7 + pace * 0.45, pan: inside ? (r - l) * 0.4 : at.pan, tone: inside ? lerp(5000, 9000, open) : 9000, over: lerp(0.25, 0.07, creep) });
    }
    const tar = lies.filter((lie) => lie === 'road').length / 2;
    keep('van/spray', wet > 0.15 ? near * 0.32 * wet * tar * pace ** 1.5 : 0, { rate: 0.85 + pace * 0.3 });
    const sings = [1, 0.8, 0.4, 0.2][gear] * (0.25 + 0.75 * pull);
    keep('van/whine', turning && shifting <= 0 ? near * 0.05 * sings * clamp(rolling / 3, 0, 1) : 0, { bus: 'engine', rate: (rpm / 1700) * [1.25, 1, 0.82, 0.72][gear], over: 0.12 });

    // In the cab: shelves, books, a tin. Each bump lets them go, then they settle.
    const shaken = inside ? clamp((state.jolt || 0) - 0.05, 0, 0.6) * clamp(rolling, 0, 1) : 0;
    jolt = Math.max(shaken, jolt * Math.exp(-dt * 7));
    keep('van/rattle', jolt * 1.1, { over: 0.05, rate: 0.92 });
    keep('wind/cab', inside ? pace ** 2 * lerp(0.13, 0.6, open) + 0.05 + wind * lerp(0.2, 0.16, open) : 0, { rate: 0.85 + pace * 0.3, over: 0.6 });
    [leaned, clinked] = [leaned - dt, clinked - dt];
    const lean = state.steerAngle * state.speed;
    if (inside && leaned < 0 && Math.abs(lean) > 4.2) {
      leaned = 5 + Math.random() * 6;
      mixer.play('van/books', { gain: clamp(Math.abs(lean) / 8, 0.4, 1) * 1.5, pan: clamp(lean / 9, -0.7, 0.7), rate: 0.9 + Math.random() * 0.2, tone: 2600 });
    }
    if (inside && clinked < 0 && jolt > 0.3) {
      clinked = 7 + Math.random() * 9;
      mixer.play('van/clink', { gain: 1.1, pan: -0.45, rate: 0.95 + Math.random() * 0.12 });
    }
    // The glove box answers one range of the engine. Brake, its lid falls shut, and there is peace until you pull away for good.
    const rings = turning && inside ? Math.exp(-(((rpm - 1480) / 190) ** 2)) * (0.45 + 0.55 * pull) : 0;
    if (state.braking && lid > 0.5 && rolling > 1) {
      if (rings > 0.15 || Math.random() < 0.35) mixer.play('van/switch', { gain: 0.9, rate: 0.72, pan: 0.4, at: mixer.now + 0.18 });
      lid = 0;
    } else if (state.throttle > 0 && rolling > 4) lid = Math.min(1, lid + dt / 3);
    keep('van/lid', lid > 0.95 ? 0.26 * rings : 0, { rate: rpm / 1500, over: 0.12 });

    // Water lies in the low places of the road. A wheel parts it, it swells up and falls back a metre behind the last one.
    parted = state.puddle ? 1 : Math.max(0, parted - (rolling * dt) / 1.2);
    const thrown = Math.min(1, parted * 2) * clamp(rolling / 12, 0, 1) ** 1.3 * (0.6 + 0.6 * airNoise(rolled * 0.7, 5));
    keep('van/splash', near * 0.36 * thrown, { rate: 0.85 + pace * 0.25, pan: inside ? 0 : at.pan, tone: inside ? 2600 : 9000, over: state.puddle ? 0.3 : 0.7 });
    state.puddle = 0;
    overGrid(state, near * 0.9, inside ? 0 : at.pan);
    if (inside && state.wiperSwipeTriggered) mixer.play('van/wiper', { gain: 1.3, rate: state.wipersMode === 1 ? 0.92 : 1.02, pan: 0.05 });

    // Hot iron in cold air, for a minute and a half
    nextTick -= dt;
    const cold = mixer.now - stoppedAt;
    if (!turning && cold < 90 && nextTick < 0) {
      nextTick = Math.random() < 0.3 ? 0.08 + Math.random() * 0.1 : 0.5 + Math.random() * (1.4 + cold * 0.12); // some come in twos
      const heard = inside ? 0.5 : clamp(1 - at.d / 14, 0, 1) * 0.8;
      if (heard > 0.05) mixer.play('van/tick', { bus: 'engine', gain: heard * (0.25 + 0.75 * Math.random() ** 2) * (1 - 0.6 * wet), rate: 0.92 + Math.random() * 0.16, pan: inside ? 0 : at.pan });
    }
  }

  // He keeps his appointments whatever you do. You hear him come, pass and go.
  function follow(dt, { position, speed, off }, ear) {
    const at = ear.of(position.x, position.z);
    if (at.d > 190 || off) {
      post?.forEach((l) => l.stop(1));
      post = null;
      postFar = at.d;
      return;
    }
    post ||= [...POST, ['van/road', 0]].map(([name, base]) => ({ base, ...mixer.play(name, { bus: 'far', loop: true, gain: 0, tone: 9000, offset: Math.random() }) }));
    const towards = clamp((postFar - at.d) / Math.max(dt, 0.001), -30, 30);
    postFar = at.d;
    const bend = 343 / (343 - towards * 1.4); // a little more than life
    const turns = 880 + clamp(speed / 9, 0, 1) * 1250;
    const loud = 0.62 * (7 / Math.max(5, at.d)) ** 1.15;
    for (const l of post) {
      const near = l.base ? clamp(1 - Math.abs(Math.log(turns / l.base)) / 0.72, 0, 1) : clamp(speed / 9, 0, 1) * 0.8;
      mixer.glide(l.gain, near * loud, 0.15);
      mixer.glide(l.rate, l.base ? (turns / l.base) * bend : 0.95 * bend, 0.12);
      mixer.glide(l.pan, at.pan, 0.12);
      mixer.glide(l.tone, clamp(9000 * Math.exp(-at.d / 70), 350, 9000) * (0.25 + 0.75 * at.clear), 0.25);
    }
  }

  // Are you standing on the bars?
  const onGrid = (x, z) => Math.abs((x - grid.x) * along.x + (z - grid.z) * along.z) < 1.2 && Math.hypot(x - grid.x, z - grid.z) < 3.5;

  return { update, follow, onGrid, get rpm() { return rpm; }, get gear() { return gear + 1; } };
}
