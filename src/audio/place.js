import { airNoise as noise, clamp, lerp, smoothstep } from '../world/noise.js';
import { fromMap } from '../world/island.js';
import { PLACES } from '../world/places.js';
import { gustAt } from '../world/acting.js';
import { air } from '../render/air.js';
import { filter } from './mixer.js';

// The island around you: the sea where it really is, wind that follows the grass, rain, beasts and birds, and the few houses with somebody in them.
const TURNS = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);
const REACH = [6, 12, 20, 30, 45, 65, 95, 140, 200, 290, 420];
const some = (a, b) => a + Math.random() * (b - a);
const spot = (id) => PLACES.find((p) => p.id === id);
const far = (a, x, z) => Math.hypot(a.x - x, a.z - z);

// breaker() of world/water.js: how many waves have come down here since the beginning, and how high the last one stood. off: metres from the land
const surge = (x, z, t, off) => t * 0.125 + off / 21 + noise(x * 0.013, z * 0.013) * 1.5 + noise(x * 0.06, z * 0.06) * 0.16;
const crest = (x, z, id) => 0.35 + 0.65 * smoothstep(0.2, 0.6, noise(x * 0.017 + id * 5.7, z * 0.017 + id * 5.7));
// lineAt() of world/flocks.js: where the flock of waders is
function flockAt({ uHome: { value: h }, uShoreway: { value: s } }, t) {
  const along = (Math.sin(t * 0.21) * 0.8 + Math.sin(t * 0.093 + 1.7) * 0.5) * h.w;
  const off = Math.sin(t * 0.47) * 13 + Math.sin(t * 0.83 + 2) * 7;
  return [h.x + s.x * along - s.y * off, h.z + s.y * along + s.x * off];
}
// swellAt() of render/air.js, without its height
const swell = (x, z, t) => Math.sin(x * 0.042 + t * 1.12 + z * 0.022) * 0.55 + Math.cos(z * 0.058 - t * 0.9 + x * 0.018) * 0.38;

export function createPlace(mixer, { world, props, sheep }) {
  const beds = {}; // the loops that run now
  // The sea goes through one filter, the rain through another
  const { ctx, buses } = mixer;
  const [water, drops] = [9000, 6000].map((frequency) => filter(ctx, { type: 'lowpass', frequency }));
  for (const node of [water, drops]) node.connect(buses.air.in);
  const waits = {}; // seconds before each small thing may happen again
  let shore = { near: 999, x: 0, z: 0, pan: 0, wide: 0, sand: 0 };
  let breaks = []; // up to three places along it where you hear the waves come down
  let looked = 0;
  let ringed = 0; // when the last ring was made
  let still = 0; // 1 on a night without wind
  let dt = 0;
  let gust = 0;
  let turn = 0; // of the cups of the weather station
  let slowGust = 0;
  let puddled = 0; // what is left on the roof of the bus stop

  const [box, pier, wood, pass, shop] = ['bureau', 'attente', 'mile', 'bouilloire', 'allume'].map(spot);
  const [bookshop] = props.houses;
  const lamp = Object.fromEntries(['x', 'z'].map((k, i) => [k, fromMap(204, 317.5)[i]]));
  const station = props.landmarks.find((l) => l.id === 'weather').position;
  const [, calum, effie] = props.people;
  // The drawings that make a noise are asked where they are and what they do
  const scene = world.mesh.parent;
  const seen = (name) => scene.getObjectByName(name);
  const [sheets, gate, waders, geese] = ['linge', 'portail', 'vol-becasseaux', 'vol-oies'].map(seen);
  const line = sheets.getWorldPosition(sheets.position.clone());
  const { uRings } = seen('water').material.uniforms;
  const { cast } = props.animals;
  const poles = world.solids.filter((s) => s.r === 0.35);
  const beside = (u, v, off) => {
    const [i, k] = [world.roadNear(u, v), fromMap(u, v)];
    const [p, n] = [world.roadSamples[i], world.roadNormalsXZ[i]];
    return off ? { x: p.x + n.x * off, z: p.z + n.z * off } : { x: k[0], z: k[1] };
  };
  const [shelter, coop, rowan, chapel] = [beside(724, 350, 6.2), beside(588.9, 516.6), beside(404, 335, 27), beside(292, 392, 17)];

  // name@where: the same recording a second time, somewhere else
  // A loop runs while you can hear it. Six seconds of silence and it is put away.
  function keep(name, level, { bus = 'air', into, pan = 0, rate = 1, tone, over = 0.5 } = {}) {
    if (beds[name]?.lost > mixer.now) return; // it did not come through
    if (beds[name]?.lost) delete beds[name];
    let b = beds[name];
    if (level > 0.004) {
      b ||= beds[name] = mixer.play(name.split('@')[0], { bus, into, loop: true, gain: 0, rate, pan, offset: Math.random() * 5, tone: tone && Math.max(200, tone) });
      b.quiet = 0;
      mixer.glide(b.gain, level, over);
      mixer.glide(b.pan, pan, 0.4);
      mixer.glide(b.rate, rate, 1);
      if (tone) mixer.glide(b.tone, clamp(tone, 200, 18000), over);
    } else if (b) {
      mixer.glide(b.gain, 0, over);
      if (++b.quiet > 180) {
        b.stop();
        delete beds[name];
      }
    }
  }

  // Something that calls from a point of the island. close: metres at which it is as loud as recorded.
  function call(name, ear, x, z, { close = 8, gain = 1, ...rest } = {}) {
    const at = ear.of(x, z);
    const level = gain * Math.min(1, close / Math.max(at.d, 1)) * (0.35 + 0.65 * at.clear);
    if (level < 0.004) return;
    mixer.play(name, { bus: 'far', gain: level, pan: at.pan, tone: clamp(16000 * Math.exp(-at.d / 130), 700, 16000) * (0.3 + 0.7 * at.clear), ...rest });
  }

  // Now and then: true once every so many seconds, as long as `ok`
  function now(id, ok, low, high) {
    if (waits[id] === undefined) waits[id] = some(low * 0.3, high * 0.6);
    if (!ok) return false;
    waits[id] -= dt;
    if (waits[id] > 0) return false;
    waits[id] = some(low, high);
    return true;
  }

  // Twelve looks around: how far the water is, on which side, and what it breaks on
  function lookForSea(ear) {
    let [near, x, z, sum, side] = [999, 0, 0, 0, 0];
    const spots = [];
    for (const [dx, dz] of TURNS) {
      let before = 0;
      for (const r of REACH) {
        if (world.getTerrainHeight(ear.x + dx * r, ear.z + dz * r) > 0.1) {
          before = r;
          continue;
        }
        let [dry, wet] = [before, r];
        for (let k = 0; k < 4; k++) {
          const mid = (dry + wet) / 2;
          if (world.getTerrainHeight(ear.x + dx * mid, ear.z + dz * mid) > 0) dry = mid;
          else wet = mid;
        }
        const d = (dry + wet) / 2;
        if (d < 170) spots.push({ d, x: ear.x + dx * d, z: ear.z + dz * d });
        const w = 1 / (1 + (d / 26) ** 1.5);
        sum += w;
        side += w * (dx * ear.rx + dz * ear.rz);
        if (d < near) [near, x, z] = [d, ear.x + dx * d, ear.z + dz * d];
        break;
      }
    }
    shore = { near, x, z, wide: sum / 12, pan: sum ? clamp(side / sum, -0.8, 0.8) : 0, sand: near < 300 ? world.coverAt(x, z).sand : 0 };
    const apart = [];
    for (const s of spots.sort((a, b) => a.d - b.d)) if (apart.length < 3 && apart.every((o) => far(o, s.x, s.z) > 32)) apart.push(s);
    // Each keeps the count of its waves
    breaks = apart.map((s, i) => ({ id: null, last: 0, ...breaks[i], ...s }));
  }

  const EARLY = 3.4; // seconds. A recorded wave comes down 3.05 s after it starts
  function sea(ear, t, { waveAmp: waves, wind: strength, darkness }) {
    const { near, wide, pan } = shore;
    const onPier = Math.max(0, 1 - far(pier, ear.x, ear.z) / 90);
    const dull = 600 + 13000 * Math.exp(-near / 85);
    // Little water at your feet when it is calm, a roar all round when it is not
    const calm = smoothstep(1, 0.35, waves);
    mixer.glide(water.frequency, dull, 0.6);
    // The lochs lap too, quicker and smaller
    let [lap, from, quick] = [0.6 * calm * (1 - onPier) * Math.exp(-near / 16), pan, 1];
    for (const l of world.lochs) {
      const d = far(l, ear.x, ear.z);
      if (d > l.r * l.long + 45) continue;
      const off = Math.max(0, (l.across(ear.x, ear.z) - 1) * l.r);
      const loud = 0.4 * Math.exp(-off / 9) * (0.4 + strength + gust * 0.4);
      if (loud > lap) [lap, from, quick] = [loud, ear.of(l.x, l.z).pan * Math.min(1, off / 6 + 0.3), 1.24];
      if (now('duck', off < 45 && darkness < 0.7, 25, 60)) {
        call('bird/duck', ear, l.x, l.z, { close: 14, gain: 0.42 });
        waits.duck = 420;
      }
    }
    keep('sea/lap', lap * ear.open, { into: near < 170 ? water : undefined, pan: from, rate: quick });
    keep('sea/pier', 0.52 * onPier * lerp(0.75, 1.1, waves), { pan: pan * 0.6 });
    // On a still night it carries over the hills
    const carried = 0.1 * still * smoothstep(420, 90, near);
    keep('sea/surf', ((0.07 + 0.62 * waves ** 1.6) * wide ** 0.75 + carried) * (0.75 + 0.25 * swell(shore.x, shore.z, t)), { into: water, pan: pan * 0.7, rate: 0.94, over: 1.2 });
    // A wave is heard to break where it is seen to
    breaks.forEach((s, i) => {
      const id = Math.floor(surge(s.x, s.z, t + EARLY, 1)); // it whitens from 13 m out and falls on the last one
      if (s.id === null) s.id = id;
      if (id === s.id || mixer.now - s.last < 5) return;
      [s.id, s.last] = [id, mixer.now];
      const high = crest(s.x, s.z, id);
      const loud = (0.34 + 0.72 * waves) * high * lerp(0.4, 1, shore.sand) * (1 - onPier * 0.75) * Math.min(1, 22 / Math.max(s.d, 6)) ** 0.8 * (i ? 0.7 : 1);
      if (loud < 0.01) return;
      const rate = some(0.97, 1.08) * lerp(1.06, 0.95, high);
      mixer.play('sea/break', { into: water, gain: loud, pan: ear.of(s.x, s.z).pan, rate, at: mixer.now + EARLY - 3.05 / rate });
    });
    keep('place/masts', 0.3 * onPier * strength * (0.5 + gust), { bus: 'far', pan: ear.of(pier.x, pier.z).pan });
    if (now('creak', onPier > 0.2, 7, 22)) call('place/creak', ear, pier.x + some(-10, 25), pier.z + some(-10, 10), { close: 16, gain: some(0.35, 0.75), rate: some(0.8, 1.05) });
    // Whatever comes up, goes under, or takes something at the surface leaves a ring on the water
    for (const r of uRings.value) {
      if (r.z <= ringed) continue;
      ringed = r.z;
      if (r.w < 0.9 && far({ x: r.x, z: r.y }, ear.x, ear.z) > 25) continue; // a fish
      call('sea/plop', ear, r.x, r.y, { close: 9, gain: 0.45 * r.w, rate: lerp(1.7, 0.8, r.w) * some(0.9, 1.1) });
    }
  }

  // What the wind has to say depends on what stands in its way
  function wind(ear, strength, cover, cab) {
    const live = gustAt(ear.x, ear.z);
    gust += (live - gust) * (1 - Math.exp(-dt * (live > gust ? 1.7 : 0.9))); // you hear it come before it is on you, and go
    slowGust += (live - slowGust) * (1 - Math.exp(-dt * 0.8));
    const high = clamp((ear.y - 8) / 90, 0, 1);
    const inWood = Math.max(cover.wood, smoothstep(170, 120, far(wood, ear.x, ear.z)));
    const lee = 1 - 0.5 * smoothstep(4, 2.4, far(shelter, ear.x, ear.z)); // behind the walls of the bus stop
    const force = strength * lerp(0.75, 1.35, high) * (1 - inWood * 0.93) * lee;
    // With the door shut it is the van that shakes, see wind/cab in van.js
    keep('wind/open', ear.open * Math.min(0.6, 0.11 + 0.58 * force ** 1.2) * (0.35 + 0.95 * gust), { tone: 350 + 4200 * force * (0.35 + gust * 0.65), rate: 0.9 + 0.12 * high + 0.05 * gust });
    // Heather and grass hiss as the pale wave goes over you
    const combed = (1 - cover.sand) * (1 - cover.rock * 0.5) * (ear.onRoad ? 0.6 : 1);
    keep('wind/heather', ear.open * force * combed * (0.14 + gust ** 1.3), { over: 0.4, tone: 3500 + 9000 * gust, rate: 0.95 + 0.1 * gust });
    // The spruce is heard from outside. Under it the wind is far above.
    const trees = ear.of(wood.x, wood.z);
    keep('wind/pines', inWood > 0.5 ? 0.02 + 0.06 * strength : 0.5 * strength * clamp(1 - (trees.d - 120) / 260, 0, 1) * (0.5 + slowGust * 0.6), { pan: inWood > 0.5 ? 0 : trees.pan, tone: inWood > 0.5 ? 1300 : 6500, over: 1.5 });
    // Corners of houses, the wires of the station, the red box, and the door seals of the van
    let wall = 0;
    let where = 0;
    for (const p of [...props.houses, box, station]) {
      const d = far(p, ear.x, ear.z);
      if (d < 26 && 1 - d / 26 > wall) [wall, where] = [1 - d / 26, ear.of(p.x, p.z).pan];
    }
    const seals = cab ? 0.7 * smoothstep(0.35, 0.95, strength + high * 0.25) * (1 - ear.open) : 0;
    const moan = Math.max(wall * 0.55, seals) * smoothstep(0.25, 1, force) * (0.12 + slowGust);
    keep('wind/moan', moan * 0.55, { bus: 'van', pan: seals > wall ? 0.25 : where, rate: (seals > wall ? 1.35 : 0.95) + 0.14 * slowGust, over: 1.2 });
    // One squeak a turn, and it turns as fast as it does on screen
    turn += (dt * (2.2 + strength * 7.5)) / 6.283;
    if (turn > 1) {
      turn %= 1;
      if (Math.random() < 0.6) call('place/cups', ear, station.x, station.z, { close: 4, gain: 0.4, rate: some(0.94, 1.04) });
    }
    if (now('chain', far(calum.position, ear.x, ear.z) < 70 && gust > 0.55, 4, 14)) call('place/chain', ear, calum.position.x + some(-25, 25), calum.position.z + some(-25, 25), { close: 5, gain: 0.45, rate: some(0.7, 0.95) });
    // The wires of the telephone find their note when the wind is steady, and slide up with a gust. You have to stand still under them.
    let pole = 99;
    let under = 0;
    for (const p of poles) {
      const d = far(p, ear.x, ear.z);
      if (d < pole) [pole, under] = [d, p];
    }
    const sings = smoothstep(16, 3, pole) * smoothstep(0.12, 0.4, force) * (ear.foot ? 1 : 0.2);
    keep('place/wires', 0.36 * sings * (0.35 + 0.65 * slowGust), { bus: 'far', pan: under && ear.of(under.x, under.z).pan * 0.5, rate: 0.84 + 0.2 * force + 0.22 * slowGust, over: 1.5 });
    // Four sheets, each slaps when it likes, more often in a gust
    const wash = far(line, ear.x, ear.z);
    if (wash < 55 && Math.random() < dt * (0.15 + 5 * strength * gustAt(line.x, line.z))) call('place/flap', ear, line.x + some(-2, 2), line.z, { close: 6, gain: some(0.5, 1.2), rate: some(0.8, 1.1) });
    swing(ear);
    return inWood;
  }

  // The gate somebody left on the string: hinges when it moves, and the post when it is back
  let [ajar, went, creaked] = [0, 0, 0];
  function swing(ear) {
    const open = gate.children[0].rotation.y;
    const speed = (open - ajar) / Math.max(dt, 0.001);
    const { x, z } = gate.position;
    if (far(gate.position, ear.x, ear.z) < 70) {
      if (ajar > 0.004 && open < 0.004 && went < -0.05) call('place/knock', ear, x, z, { close: 6, gain: clamp(-went * 1.6, 0.12, 0.8) });
      else if (Math.abs(speed) > 0.07 && mixer.now > creaked) {
        creaked = mixer.now + some(1.1, 2.6);
        call('place/gate', ear, x, z, { close: 5, gain: clamp(Math.abs(speed) * 1.2, 0.12, 0.6), rate: some(0.85, 1.05) });
      }
    }
    [ajar, went] = [open, speed];
  }

  // Drops one by one, often: how many a second. A few are fat, most you hardly hear. Next to no change of pitch: it turns them into notes.
  const due = {};
  function patter(name, often, gain, tone) {
    due[name] = (due[name] ?? 1) - often * dt;
    while (due[name] < 0) {
      due[name] -= Math.log(1 - Math.random()); // the next one does not know about this one
      const fat = Math.random() ** 3;
      mixer.play(name, { bus: 'van', gain: gain * lerp(0.2, 1, fat), rate: some(0.94, 1.06), pan: some(-0.6, 0.6), tone: tone * some(0.5, 1), at: mixer.now + Math.random() * dt });
    }
  }

  function rain(ear, amount, cover, inWood, cab) {
    // The roof of the bus stop is concrete: dull, and it drips along the edge long after
    const stop = far(shelter, ear.x, ear.z);
    const under = lerp(1, 0.4, inWood) * (1 - 0.4 * smoothstep(4, 2.4, stop));
    puddled = Math.max(amount, puddled - dt / 120);
    keep('rain/roof@stop', !cab ? 0.3 * smoothstep(0.1, 0.8, amount) * smoothstep(13, 2.5, stop) : 0, { bus: 'far', pan: ear.of(shelter.x, shelter.z).pan * 0.6, rate: 0.72, tone: 1900, over: 0.8 });
    if (now('edge', stop < 12 && puddled > 0.15, 0.15, 0.9)) call('place/drip', ear, shelter.x + some(-2, 2), shelter.z + some(-1, 1), { close: 6, gain: some(0.5, 1.2), rate: some(0.75, 1.2) });
    // A shower comes drop by drop. When there are too many to count the loops take over, and a few still stand out.
    const count = 11 * smoothstep(0, 0.4, amount) * (1 - 0.8 * smoothstep(0.4, 1, amount)) * under;
    const gutter = 0.9 * puddled ** 2 * smoothstep(0.1, 0, amount); // what is left on the roof goes on falling
    if (cab && !ear.room) patter('rain/tin', count + gutter, 0.5, 9000);
    else if (!cab && !ear.foot) patter('rain/tin', count + gutter, 0.2, 6000); // the van seen from behind
    if (ear.foot) patter('rain/hood', count, 0.4, 9000);
    const light = smoothstep(0.08, 0.45, amount) * (1 - 0.45 * smoothstep(0.45, 1, amount));
    const heavy = smoothstep(0.35, 1, amount);
    // Dull on grass, clear on the road, white on sand and stone
    const tone = lerp(5200, 11500, Math.max(ear.onRoad ? 0.8 : 0, cover.sand * 0.6, cover.rock)) * lerp(1, 0.55, inWood);
    mixer.glide(drops.frequency, tone, 0.6);
    keep('rain/soft', ear.open * 0.75 * light * under, { into: drops, over: 1.5 });
    keep('rain/hard', ear.open * 0.28 * heavy * under * (0.8 + 0.35 * gust), { into: drops, over: 0.6 });
    // On the tin over your head, or on your hood
    keep('rain/roof', cab ? 0.05 * light + 0.27 * smoothstep(0.1, 1, amount) * (0.85 + 0.3 * gust) : 0, { bus: 'van', rate: 0.94, over: 0.6 });
    keep('rain/coat', ear.foot ? 0.22 * smoothstep(0.25, 0.9, amount) * under : 0, { bus: 'van', over: 0.8 });
    if (now('drip', inWood > 0.6, amount > 0.2 ? 0.7 : 4, amount > 0.2 ? 2.5 : 13)) mixer.play('place/drip', { bus: 'far', gain: some(0.15, 0.5), pan: some(-0.8, 0.8), rate: some(0.7, 1.15), tone: some(2500, 9000) });
  }

  // Everybody who is drawn and has a voice. They are heard from where they are, when their beak is open.
  const VOICES = { huitrier: ['bird/oyster', 14, 0.42], loutre: ['step/wetsand', 5, 0.2] };
  const cries = cast.map((a) => ({ a, kind: a.film[0][0].split('-')[0], frame: '', aloft: !!a.flying, quiet: 0 }));
  const of = (kind) => cries.filter((c) => c.kind === kind);
  const [gulls, seals, cows, [raven]] = ['goeland', 'phoque', 'vache', 'corbeau'].map(of);
  const near = (list, ear, reach) => list.filter(({ a }) => !a.hidden && far(a, ear.x, ear.z) < reach);
  const one = (list) => list[Math.floor(Math.random() * list.length)]?.a;
  let perched = 0; // gulls on your roof
  function alive(ear) {
    perched = 0;
    for (const c of cries) {
      const { a, kind } = c;
      if (a.follows && !a.flying && !a.hidden) perched++;
      if (a.frame === c.frame && !!a.flying === c.aloft) continue;
      const [before, landed, left] = [c.frame, c.aloft && !a.flying, !c.aloft && a.flying];
      [c.frame, c.aloft] = [a.frame, !!a.flying];
      const d = far(a, ear.x, ear.z);
      if (d > 140 || a.hidden || !before) continue;
      if (a.follows && (landed || left)) onRoof(ear, a, landed, d);
      else if (left && d < 40) call('bird/wings', ear, a.x, a.z, { close: 5, gain: 0.4, rate: some(0.95, 1.1) });
      else if (VOICES[kind]) {
        if (a.frame.endsWith('-crie') && mixer.now > c.quiet) {
          c.quiet = mixer.now + 6;
          const [name, close, gain] = VOICES[kind];
          call(name, ear, a.x, a.z, { close, gain, rate: some(0.96, 1.04) });
        }
      } else if (a.frame.endsWith('-crie') && mixer.now > c.quiet) {
        c.quiet = mixer.now + (kind === 'goeland' ? 2 : 0); // the gull opens its beak three times for one cry, the raven says it three times
        if (still > 0.5 && Math.random() < 0.9) continue; // they talk in their sleep, but not much
        if (kind === 'goeland') call('bird/gull', ear, a.x, a.z, { close: 13, gain: 0.5, take: Math.floor(some(0, 4)), rate: some(0.95, 1.06) });
        else call('bird/raven', ear, a.x, a.z, { close: 20, gain: 0.55, take: 1 + (a.at % 2), rate: some(0.95, 1.02) });
      } else if (a.frame === 'chien-leve' && before.startsWith('chien') && mixer.now > c.quiet) {
        c.quiet = mixer.now + 120;
        call('beast/woof', ear, a.x, a.z, { close: 5, gain: 0.32, rate: 0.94, at: mixer.now + 0.2 });
      } else if (/^chien-pas-[13]$/.test(a.frame)) call('step/grass', ear, a.x, a.z, { close: 4, gain: 0.12, rate: some(1.5, 1.8) });
      else if (a.frame === 'phoque-glisse') call('step/wetsand', ear, a.x, a.z, { close: 8, gain: 0.6, rate: some(0.5, 0.62) });
    }
  }
  // Seen from inside, a gull is two feet on the tin over your head
  function onRoof(ear, a, landed, d) {
    if (d > 12) return;
    const up = { bus: 'van', pan: some(-0.3, 0.3) };
    if (!landed) return mixer.play('bird/wings', { ...up, gain: ear.inside ? 0.35 : 0.5, tone: ear.inside ? 1800 : 12000 });
    mixer.play('bird/claws', { ...up, gain: ear.inside ? 1.3 : 0.4 });
    if (perched === 1) mixer.play('bird/gull', { ...up, gain: ear.inside ? 0.3 : 0.4, tone: ear.inside ? 2400 : 12000, take: Math.floor(some(0, 3)), at: mixer.now + some(1.6, 4) });
  }

  // Nobody sings in a Hebridean winter. They call, and then they wait.
  function birds(ear, { rain: wet, darkness, wind: strength }, inWood, t) {
    const day = darkness < 0.8 && wet < 0.75;
    const night = darkness > 0.96;
    const around = (d, spread = 2.2) => {
      const a = Math.atan2(shore.z - ear.z, shore.x - ear.x) + some(-spread, spread) / 2;
      return [ear.x + Math.cos(a) * d, ear.z + Math.sin(a) * d];
    };
    const from = (a) => [a.x, a.z];
    alive(ear);
    if (now('shuffle', perched && ear.inside, 5, 16)) mixer.play('bird/claws', { bus: 'van', gain: some(0.4, 0.9), pan: some(-0.3, 0.3) });
    const about = near(gulls, ear, 170);
    if (now('gull', day && about.length && !inWood, 12, 42)) call('bird/gull', ear, ...from(one(about)), { close: 15, gain: 0.55, rate: some(0.93, 1.06) });
    if (now('oyster', wet < 0.7 && shore.near < 75 && shore.sand > 0.2, night ? 90 : 34, night ? 240 : 110)) call('bird/oyster', ear, ...around(some(25, 70)), { close: 14, gain: 0.5, rate: some(0.96, 1.03) });
    if (now('curlew', darkness > 0.55 && wet < 0.6 && ear.y > 4 && !inWood, night ? 70 : 30, night ? 190 : 95)) call('bird/curlew', ear, ear.x + some(-110, 110), ear.z + some(-110, 110), { close: 26, gain: night ? 0.3 : 0.55, rate: some(0.96, 1.03) });
    if (now('raven', wet < 0.8 && !raven.a.hidden && raven.a.flying && far(raven.a, ear.x, ear.z) < 260, 16, 55)) {
      const take = Math.floor(some(0, 6));
      call('bird/raven', ear, ...from(raven.a), { close: 22, gain: 0.55, take, rate: some(0.92, 1.02) });
      if (Math.random() < 0.6) call('bird/raven', ear, ...from(raven.a), { close: 18, gain: 0.45, take, at: mixer.now + some(0.8, 1.6), rate: some(0.92, 1.02) });
    }
    if (now('pigeon', inWood > 0.6 && wet < 0.4 && day, 55, 150)) mixer.play('bird/pigeon', { bus: 'far', gain: 0.16, pan: some(-0.7, 0.7), tone: 900, rate: some(0.94, 1) });
    const colony = near(seals, ear, 260);
    if (now('seal', colony.length && strength < 0.85, 18, 64)) call('beast/seal', ear, ...from(one(colony)), { close: 55, gain: 0.26, rate: some(0.86, 1.04) });
    const herd = near(cows, ear, 150);
    if (now('cow', herd.length && !night, 45, 150)) call('beast/cow', ear, ...from(one(herd)), { close: 12, gain: 0.6, take: Math.random() < 0.2 ? 0 : Math.floor(some(1, 3)), rate: some(0.86, 0.96) });

    // Waders over the shore, all talking at once, in bursts
    const [wx, wz] = flockAt(waders.material.uniforms, t);
    const flock = ear.of(wx, wz);
    keep('bird/waders', waders.visible && !inWood ? 0.5 * Math.min(1, 24 / flock.d) * smoothstep(230, 90, flock.d) * (0.25 + 0.75 * smoothstep(0.35, 0.7, noise(t * 0.33, 7))) : 0, { bus: 'far', pan: flock.pan, tone: 9000 * Math.exp(-flock.d / 160) + 1500, over: 0.7 });
    // Geese high up: from the point of the V, for as long as it is in the sky. At night you only hear them.
    const { uLead, uWay } = geese.material.uniforms;
    const fly = (pan, to, gain, tone) => {
      const h = mixer.play('bird/geese', { bus: 'far', gain, pan, tone, rate: some(0.95, 0.99) });
      h.pan.setValueAtTime(pan, mixer.now);
      h.pan.linearRampToValueAtTime(to, mixer.now + 12);
    };
    if (geese.visible && now('geese', true, 8, 10.5)) {
      const [here, next] = [0, 170].map((d) => ear.of(uLead.value.x + uWay.value.x * d, uLead.value.z + uWay.value.y * d));
      fly(here.pan, next.pan, 0.24 * smoothstep(620, 300, here.d), 5200);
    }
    if (now('darkgeese', night && wet < 0.2 && !inWood, 150, 500)) fly(-0.7, 0.7, 0.13, 2600);

    // The night. One owl, from the wood or from a ruin with a tree in it, and somewhere a dog who has heard something.
    if (now('owl', night && wet < 0.2, 38, 120)) {
      const [seat] = [wood, rowan, chapel].sort((a, b) => far(a, ear.x, ear.z) - far(b, ear.x, ear.z));
      if (far(seat, ear.x, ear.z) < 800) {
        call('bird/owl', ear, seat.x + some(-20, 20), seat.z + some(-20, 20), { close: 95, gain: 0.6, take: Math.floor(some(0, 3)), rate: some(0.97, 1.02) });
        if (Math.random() < 0.3) call('bird/owl', ear, seat.x + some(-90, 90), seat.z + some(-90, 90), { close: 80, gain: 0.4, take: 3, at: mixer.now + some(6, 9) });
      }
    }
    if (now('fardog', darkness > 0.7 && wet < 0.4, 80, 260)) {
      const homes = props.houses.filter((h) => far(h, ear.x, ear.z) > 90 && far(h, ear.x, ear.z) < 1100);
      const home = homes[Math.floor(Math.random() * homes.length)];
      if (home) call('beast/fardog', ear, home.x, home.z, { close: 110, gain: 0.3, rate: some(0.94, 1.03) });
    }
    if (now('hen', far(coop, ear.x, ear.z) < 50 && darkness < 0.6, 3, 14)) call('bird/hen', ear, coop.x + some(-4, 0), coop.z + some(-2, 2), { close: 5, gain: 0.55, rate: some(0.95, 1.08) });
  }

  // Each sheep keeps its own voice
  let grazing = null;
  function flock(ear) {
    let [close, at] = [30, null];
    const heard = [];
    for (const [i, sh] of sheep.sheepList.entries()) {
      const d = far(sh, ear.x, ear.z);
      if (d < 70) heard.push([i, sh, d]);
      if (d < close && sh.mode === 'graze') [close, at] = [d, sh];
    }
    grazing = at;
    if (now('bleat', heard.length > 0, 7, 30)) {
      const [i, sh] = heard[Math.floor(Math.random() ** 1.6 * heard.sort((a, b) => a[2] - b[2]).length)];
      bleat(ear, i, sh);
      // Somebody answers, sometimes
      const other = heard[Math.floor(Math.random() * heard.length)];
      if (other[0] !== i && Math.random() < 0.35) bleat(ear, other[0], other[1], some(1.2, 2.6));
    }
    keep('beast/graze', grazing ? 0.34 * clamp(1 - close / 9, 0, 1) : 0, { bus: 'far', pan: grazing ? ear.of(grazing.x, grazing.z).pan : 0, rate: 0.92 });
  }
  const bleat = (ear, i, sh, after = 0) => call('beast/sheep', ear, sh.x, sh.z, { close: 6, gain: 0.42, take: (i * 5) % 9, rate: 0.8 + ((i * 37) % 11) * 0.035, at: mixer.now + after });

  // Water that runs over stones: the nearest burn, louder where it falls
  const runs = world.burns.flatMap((line) => line.filter((p, i) => i % 4 === 0 && !p.dry));
  let nearest = null;
  let lookedForBurn = 0;
  function burn(ear) {
    if ((lookedForBurn -= dt) < 0) {
      lookedForBurn = 0.4;
      nearest = runs.reduce((best, p) => (!best || far(p, ear.x, ear.z) < far(best, ear.x, ear.z) ? p : best), null);
    }
    const d = far(nearest, ear.x, ear.z);
    keep('sea/burn', (0.3 + Math.min(0.4, nearest.falls * 1.6)) * clamp(1 - (d - 1.5) / 30, 0, 1) ** 1.8 * ear.open, { bus: 'far', pan: ear.of(nearest.x, nearest.z).pan * clamp(d / 6, 0.15, 0.8), rate: 0.94 + Math.min(0.14, nearest.falls * 0.5), over: 0.8 });
  }
  // The small waders talk while they run, the ropes of the quay work, and whatever falls over is heard: see world/outside.js
  const smalls = of('becasseau');
  function trifles(ear, strength) {
    const flockNear = near(smalls, ear, 40);
    if (now('peeps', flockNear.length > 2, 3, 11)) call('bird/sanderling', ear, flockNear[0].a.x, flockNear[0].a.z, { close: 8, gain: 0.42, rate: some(0.96, 1.05) });
    if (now('rope', far(pier, ear.x, ear.z) < 34, 9 - strength * 4, 26 - strength * 12)) call('place/rope', ear, pier.x + some(-6, 10), pier.z + some(-6, 10), { close: 8, gain: some(0.25, 0.5), rate: some(0.85, 1.05) });
    // The tarpaulin over the boat that is up for the winter, and a wren that lives in the walls
    keep('place/flaprope', 0.25 * strength * clamp(1 - (far(props.outside.looks.seonaid.position, ear.x, ear.z) - 3) / 30, 0, 1) * (0.4 + gust) * ear.open, { bus: 'far', pan: ear.of(props.outside.looks.seonaid.position.x, props.outside.looks.seonaid.position.z).pan * 0.7 });
    if (now('wren', strength < 0.6 && !ear.room && props.houses.some((h) => far(h, ear.x, ear.z) < 45), 40, 120)) call('bird/wren', ear, ear.x + some(-20, 20), ear.z + some(-20, 20), { close: 14, gain: 0.25 });
    for (const { name, x, z, ...how } of props.outside.noises.splice(0)) call(name, ear, x, z, how);
  }
  // Inside four walls: a fire, a clock, whoever sleeps there
  const ROOMS = {
    attente: { 'place/clock': 0.09 },
    allume: { 'place/stove': 0.34, 'place/purr': 0.2, 'place/shop': 0.2 },
    lampe: { 'place/stove': 0.26, 'place/clock': 0.12, 'place/wireless': 0.13, 'place/kettle': 0.16 },
    barrieres: { 'place/stove': 0.3, 'place/clock': 0.16 },
    epicerie: { 'place/clock': 0.1, 'place/wireless': 0.07 },
    gravure: { 'place/stove': 0.2, 'place/clock': 0.14 },
    tissage: { 'place/clock': 0.07 },
    baie: { 'place/stove': 0.24, 'place/clock': 0.1, 'place/wireless': 0.1 },
    cafe: { 'place/stove': 0.2, 'place/wireless': 0.09 },
  };
  const INDOORS = ['place/stove', 'place/clock', 'place/purr'];
  function indoors(ear) {
    for (const name of INDOORS) keep(name, ROOMS[ear.room]?.[name] || 0, { bus: 'van', over: 0.5 });
  }

  function houses(ear, darkness) {
    const mine = ROOMS[ear.room] || {};
    // Murdo's loom. It stops when you come close to him, and through the boards of the shed only the low half is left.
    const loom = ear.of(props.doors.tissage.x, props.doors.tissage.z);
    const inside = ear.room === 'tissage';
    keep('place/loom', inside ? (ear.hushed ? 0 : 0.62) : ear.room || darkness > 0.9 ? 0 : 0.42 * clamp(1 - (loom.d - 4) / 62, 0, 1) ** 2, { bus: inside ? 'van' : 'far', pan: inside ? 0.15 : loom.pan, tone: inside ? 16000 : 1500, over: 0.12 });
    if (now('fraser', ear.room === 'baie', 9, 24)) call('bird/hen', ear, ear.x - 1.6, ear.z - 1, { close: 4, gain: 0.4, rate: some(0.94, 1.02) });
    if (now('gordon', ear.room === 'cafe', 11, 30)) call('bird/gull', ear, ear.x - 1.5, ear.z - 1, { close: 4, gain: 0.3, take: Math.floor(some(0, 3)), rate: some(0.94, 1.0) });
    const shopAt = ear.of(bookshop.x, bookshop.z);
    keep('place/shop', props.shopClosed ? 0 : ear.room ? mine['place/shop'] || 0 : 0.5 * clamp(1 - (shopAt.d - 5) / 24, 0, 1) ** 2, { bus: 'far', pan: shopAt.pan });
    if (now('bell', !props.shopClosed && shopAt.d < 40 && !ear.room, 25, 120)) call('place/bell', ear, bookshop.x, bookshop.z, { close: 7, gain: 0.5, tone: 5000 });
    const door = ear.of(effie.position.x, effie.position.z);
    const ajar = clamp(1 - (door.d - 1.5) / 13, 0, 1) ** 2;
    keep('place/wireless', ear.room ? (mine['place/wireless'] || 0) * 2 : 0.34 * ajar, { bus: 'far', pan: door.pan * 0.7 });
    keep('place/kettle', ear.room ? (mine['place/kettle'] || 0) * 2 : 0.38 * clamp(1 - door.d / 8, 0, 1), { bus: 'far', pan: door.pan * 0.7 - 0.1 });
    const tower = ear.of(lamp.x, lamp.z);
    keep('place/lamp', 0.42 * clamp(1 - (tower.d - 6) / (46 + 60 * still), 0, 1) ** 2 * (0.65 + 0.35 * darkness), { bus: 'far', pan: tower.pan * 0.6 });
  }

  function update(step, ear, weather, cab) {
    dt = step;
    const a = air.uAir.value;
    const t = a[15];
    still = smoothstep(0.7, 1, weather.darkness) * smoothstep(0.45, 0.2, weather.wind);
    if ((looked -= dt) < 0) {
      looked = 0.3;
      lookForSea(ear);
    }
    const cover = world.coverAt(ear.x, ear.z);
    const inWood = wind(ear, weather.wind, cover, cab);
    sea(ear, t, weather);
    rain(ear, weather.rain, cover, inWood, cab);
    birds(ear, weather, inWood > 0.6, t);
    flock(ear);
    houses(ear, weather.darkness);
    indoors(ear);
    burn(ear);
    trifles(ear, weather.wind);

    const steep = far(calum.position, ear.x, ear.z) < 420 || far(pass, ear.x, ear.z) < 300;
    mixer.enter(ear.inside && ear.open < 0.5 ? null : inWood > 0.5 ? 'wood' : far(shop, ear.x, ear.z) < 130 ? 'village' : steep ? 'glen' : null);
  }

  return {
    update,
    // The horn: one of them has something to say about it
    answerHorn(ear) {
      const near = sheep.sheepList.map((sh, i) => [far(sh, ear.x, ear.z), i, sh]).filter(([d]) => d < 45).sort((a, b) => a[0] - b[0]);
      if (near.length) bleat(ear, near[0][1], near[0][2], 1.1);
    },
    get gust() { return gust; },
    get shore() { return shore; },
    get still() { return still; },
  };
}
