import { clamp } from '../world/noise.js';
import { createMixer, soundNames } from '../audio/mixer.js';
import { createMusic } from '../audio/music.js';
import { createPlace } from '../audio/place.js';
import { createVanSound } from '../audio/van.js';

// What the game talks to. The desk is audio/mixer.js, the island audio/place.js, the vans audio/van.js, the score audio/music.js.
// Here: where your ears are, and what your hands and feet do.
const some = (a, b) => a + Math.random() * (b - a);

// Things you handle: which recording, how loud, and what else
const HANDS = {
  page: ['paper/page', 0.7],
  card: ['paper/card', 0.9],
  stamp: ['paper/stamp', 0.9],
  pencil: ['paper/pencil', 0.65],
  map: ['paper/unfold', 0.6],
  fold: ['paper/refold', 0.5],
  box: ['paper/box', 0.9],
  book: ['paper/book', 1],
  satchel: ['paper/satchel', 0.8, { take: 0 }],
  buckle: ['paper/satchel', 0.7, { take: 1 }],
  touch: ['paper/touch', 2.6],
  switch: ['van/switch', 1.1],
  window: ['van/window', 0.8],
  letters: ['paper/flap', 0.8],
  glass: ['paper/glass', 0.8],
  coat: ['step/coat', 0.7],
  tea: ['paper/thermos', 1],
  put: ['paper/box', 0.45, { rate: 1.2 }],
  books: ['van/books', 0.7],
  lie: ['step/sit', 0.7],
  kettle: ['place/kettle', 0.4],
  rap: ['place/rap', 0.55],
  hinge: ['place/creak', 0.4, { rate: 1.25 }],
  coins: ['van/clink', 0.8, { rate: 1.35 }],
};
const READ = { postbox: 'letters', weather: 'glass', lighthouse: 'page' };

// What must be there the first time it is wanted. The rest comes when it is needed.
const SOON = soundNames(/^(step|paper)\/|^van\/(open|seat|door|shift|start|stop|switch|grid)$/);

export function createSoundscape({ world, props, sheep, camera }) {
  const mixer = createMixer();
  const music = createMusic(mixer);
  let place = null;
  let van = null;
  let door = 0; // the clock when the door is shut again
  let open = 1; // how much of the outside comes in: window, door
  let left = 1;
  let before = 0;
  let traffic = null;
  let wet = 0;
  let listen = null; // tells how loud the music is
  let lent = -9; // the clock when the last book went out

  // Where you are, which way you look, and how anything else lies from there
  const ear = { x: 0, y: 0, z: 0, rx: 1, rz: 0, inside: false, open: 1, foot: false, busy: false, onRoad: true,
    // d: metres, pan: -1 to 1, clear: 1 in plain view, 0 with a hill or a house in between
    of(x, z) {
      const [dx, dz] = [x - ear.x, z - ear.z];
      const d = Math.hypot(dx, dz);
      const pan = clamp((dx * ear.rx + dz * ear.rz) / Math.max(d, 7), -1, 1) * 0.85;
      if (d < 16 || d > 500) return { d, pan, clear: 1 };
      let hidden = 0;
      const [from, to] = [ear.y + 1.6, world.getTerrainHeight(x, z) + 1.5];
      for (const k of [0.2, 0.4, 0.6, 0.8]) hidden = Math.max(hidden, world.getTerrainHeight(ear.x + dx * k, ear.z + dz * k) - from - (to - from) * k);
      let clear = 1 - clamp(hidden / 6, 0, 1);
      for (const s of world.solids) {
        if (s.r < 2.5) continue;
        const k = clamp(((s.x - ear.x) * dx + (s.z - ear.z) * dz) / (d * d), 0, 1);
        if (k > 0.03 && k < 0.95 && Math.hypot(ear.x + dx * k - s.x, ear.z + dz * k - s.z) < s.r * 0.8) clear = Math.min(clear, 0.35);
      }
      return { d, pan, clear };
    } };

  function start() {
    mixer.start();
    if (place) return;
    place = createPlace(mixer, { world, props, sheep });
    van = createVanSound(mixer, world, ground);
    // One at a time, after the wind and the motor have had the line for themselves
    setTimeout(async () => { for (const name of SOON) await mixer.load(name).catch(() => {}); }, 2500);
    listen = new AnalyserNode(mixer.ctx, { fftSize: 1024 });
    mixer.buses.music.duck.connect(listen);
  }

  // Something in your hands, by name: see HANDS
  function hand(name, more) {
    if (!mixer.on) return;
    const [file, gain, rest] = HANDS[name];
    // On the loan card you write from 0.65 to 1.2 s, then comes the stamp (.fresh in style.css)
    const card = name === 'pencil' && mixer.now - lent < 0.2;
    const handle = mixer.play(file, { bus: 'paper', gain: gain * some(0.85, 1.1), rate: some(0.96, 1.05), pan: some(-0.12, 0.12), at: card ? lent + 0.65 : 0, ...rest, ...more });
    if (card) setTimeout(() => handle.stop(0.12), 1240);
  }

  // Latch and hinges, the seat, then the door falls shut and the world goes away. Or comes back.
  function playDoorToggle(out) {
    if (!mixer.on) return;
    const now = mixer.now;
    const slam = now + (out ? 1.15 : 1.3);
    mixer.play('van/open', { gain: 0.8, rate: some(0.95, 1.03), pan: out ? -0.1 : -0.25 });
    mixer.play('van/seat', { gain: out ? 0.35 : 0.7, rate: out ? 1.12 : 0.97, at: now + (out ? 0.3 : 0.55) });
    mixer.play('step/coat', { gain: 0.6, at: now + (out ? 0.55 : 0.4) });
    mixer.play('van/door', { gain: out ? 0.6 : 0.85, at: slam, rate: some(0.95, 1.02), pan: out ? 0.15 : -0.2 });
    door = slam;
  }

  // Eleven grounds, for boots and for tyres. The game knows three, the rest is worked out here.
  function ground(x, z, surface = world.getSurfaceType(x, z)) {
    const y = world.getTerrainHeight(x, z);
    const cover = world.coverAt(x, z);
    const floor = world.floorAt(x, z);
    if (floor && floor.on !== 'grass') return floor.on;
    if (surface === 'road') {
      const road = world.queryRoad(x, z);
      return road.dist > road.width - 0.35 ? 'gravel' : 'road';
    }
    if (surface === 'beach') return world.isStrand(x, z) ? 'shingle' : y < 1.05 ? 'wetsand' : 'sand';
    if (world.snowAt(x, z)) return 'snow';
    if (cover.wood > 0.55) return 'needles';
    if (world.getTerrainNormal(x, z).y < 0.8 || cover.rock > 0.75) return 'stone';
    return wet > 0.3 || cover.moor > 0.7 ? 'wetgrass' : 'grass';
  }

  const LOUD = { grass: 0.38, wetgrass: 0.74, sand: 0.37, wetsand: 0.46, road: 0.5, gravel: 0.38, stone: 0.45, wood: 0.53, needles: 0.31, puddle: 0.6, shingle: 0.24, plank: 0.55, snow: 0.42 };
  const SOFT = ['grass', 'wetgrass', 'sand', 'wetsand', 'needles', 'snow']; // they swallow the blow
  // Over a wall: hands on stone, the coat, and down on the other side
  function climb() {
    if (!mixer.on) return;
    mixer.play('step/coat', { gain: 0.45, rate: 0.95 });
    for (const [after, gain] of [[0.12, 0.5], [0.5, 0.42]]) mixer.play('step/stone', { gain, rate: some(0.8, 0.95), at: mixer.now + after });
  }
  // depth: metres of water, when you wade. run: in a hurry. slope: metres up for each metre ahead.
  function playFootstep(surface = 'grass', { depth = 0, run = false, slope = 0 } = {}) {
    if (!mixer.on) return;
    if (surface === 'water') {
      left = -left;
      const deep = clamp(depth / 0.5, 0, 1);
      mixer.play('sea/wade', { gain: some(0.3, 0.42) * (0.6 + deep * 0.6) * (run ? 1.35 : 1), rate: some(0.95, 1.08) * (1.15 - deep * 0.25), pan: left * 0.1 });
      if (deep > 0.35) mixer.play('step/coat', { gain: 0.12, pan: left * -0.12 });
      return;
    }
    const on = surface === 'puddle' ? 'puddle' : surface === 'floor' ? 'plank' : ground(ear.x, ear.z, surface);
    left = -left;
    const hush = 1 - 0.55 * place.still; // on a night without wind you put your feet down softly
    if (van.onGrid(ear.x, ear.z)) mixer.play('van/grid', { gain: some(0.18, 0.3), rate: some(1.1, 1.25) });
    const [up, down] = [clamp(slope / 0.35, 0, 1), clamp(-slope / 0.35, 0, 1)];
    const [name, loud, rate, pan] = [`step/${on}`, LOUD[on] * hush, some(0.93, 1.06) * (1 - 0.06 * up), left * 0.1];
    mixer.play(name, { gain: loud * some(0.72, 1.08) * (run ? 1.2 : 1 - 0.2 * up + 0.15 * down), rate, pan });
    // Running, the whole weight comes down at once. Downhill some of it does.
    const weight = (run ? 0.4 : 0.2 * down) * (1 + 0.25 * (down - up));
    if (weight > 0.02 && on !== 'puddle') mixer.play('step/run', { gain: weight * hush * some(0.75, 1.1), rate, pan, tone: SOFT.includes(on) ? 900 : 3500 });
    // Uphill the toes push off once the heel is down, downhill the sole slides a little further
    const again = run ? 0 : 0.4 * up + 0.45 * down;
    if (again > 0.05 && Math.random() < 0.8) mixer.play(name, { gain: loud * again * some(0.6, 1.1), rate: rate * 0.94, pan, tone: 2400, at: mixer.now + (up ? some(0.14, 0.19) : some(0.05, 0.09)) });
    // The coat moves with one leg more than with the other, the bag with neither
    if (left > 0 || Math.random() < 0.25) mixer.play('step/coat', { gain: some(0.09, 0.2) * hush * (run ? 1.6 : 1), rate: some(0.9, 1.1), pan: left * -0.12, at: mixer.now + 0.05 });
    if (Math.random() < (run ? 0.18 : 0.03)) mixer.play('paper/satchel', { take: 1, gain: 0.12 * hush, rate: some(1.1, 1.3), pan: 0.2 });
  }

  // The door of a house. The bookshop has a bell on it.
  function playHouseDoor(into, id, stage) {
    if (!mixer.on) return;
    mixer.play('place/doorin', { take: 0, gain: 0.5, rate: some(0.97, 1.04), pan: into ? -0.2 : 0.1 });
    if (id === 'allume' && stage !== 'april') mixer.play('place/bell', { gain: 0.55, at: mixer.now + 0.25 });
    mixer.play('place/doorin', { take: 1, gain: 0.5, at: mixer.now + 0.85 });
  }

  function whistle() {
    const {ctx} = mixer;
    if (!ctx) return;
    const at = ctx.currentTime + 0.3;
    const breath = new GainNode(ctx, {gain:0});
    breath.connect(mixer.buses.things.in);
    breath.gain.setValueAtTime(0,at);
    breath.gain.linearRampToValueAtTime(0.018,at + 0.045);
    breath.gain.linearRampToValueAtTime(0,at + 0.49);
    for (const pitch of [1950,1961]) {
      const pipe = new OscillatorNode(ctx, {frequency:pitch});
      pipe.frequency.setValueAtTime(pitch,at + 0.35);
      pipe.frequency.linearRampToValueAtTime(pitch * 0.91,at + 0.48);
      pipe.connect(breath);
      pipe.start(at);
      pipe.stop(at + 0.5);
    }
  }

  function playHorn() {
    if (!mixer.on) return;
    mixer.play('van/horn', { gain: 0.75 });
    if (Math.random() < 0.5) mixer.play('van/horn', { gain: 0.62, at: mixer.now + 0.42, rate: 0.995 });
    place.answerHorn(ear);
  }

  // The postman taps his horn from where he is: take 0 twice for thank you, take 1 once to answer yours.
  // It is meant for you, so closed windows dull it but do not swallow it, as they do on the bus 'far'.
  function playFriendlyTap(take = 0) {
    if (!mixer.on || !traffic) return;
    const at = ear.of(traffic.position.x, traffic.position.z);
    mixer.play('van/toot', { take, gain: (0.4 + 0.15 * open) * Math.min(1, 10 / at.d), rate: some(0.99, 1.01), pan: at.pan, tone: 1900 + 4600 * open });
  }

  const playShutter = () => mixer.on && mixer.play('paper/shutter', { bus: 'paper', gain: 0.9 });

  // scene, for the music: { place (id or undefined), person (id of who is talking, or null), reading (a page or the map is open), seated, onFoot, inside (at the wheel), speed, running, weather (weather.current), elevation, radio (the wireless is on and you can hear it) }
  function update(dt, elapsed, car, weather, view, foot, elevation, { place: here, person, reading, rummaging, room: indoors, traffic: other, radio } = {}) {
    if (!mixer.on) return;
    const inside = (!foot.active && view === 'cockpit') || !!indoors; // four walls are four walls
    music.update(dt, { place: here, person, reading, seated: foot.seated, onFoot: foot.active, inside, speed: Math.abs(car.speed), running: car.running, weather, elevation, radio });

    // Thirty times a second is enough for ears. In real time: the world slows down while you rummage, the wind does not.
    if (mixer.now - before < 0.033) return;
    dt = Math.min(mixer.now - before, 0.1);
    before = mixer.now;
    traffic = other;
    const { x, z } = indoors ? indoors.door : foot.active ? foot.position : car.position;
    const e = camera.matrixWorld.elements;
    const flat = Math.hypot(e[0], e[2]) || 1;
    Object.assign(ear, { room: indoors?.id || null, hushed: !!indoors?.folk.some((w) => w.close), x, z, y: elevation, rx: e[0] / flat, rz: e[2] / flat, inside, foot: foot.active, busy: !!reading, onRoad: !foot.active && car.onRoad });
    if (foot.active) ear.onRoad = world.getSurfaceType(x, z) === 'road';
    wet += (weather.rain * 1.2 - wet) * Math.min(1, dt * (weather.rain * 1.2 > wet ? 0.2 : 0.02)); // the ground dries slowly

    // The skin of the van. A door you are still holding is an open window.
    const shut = inside && mixer.now > door;
    const target = indoors ? 0.06 : shut ? (car.windowOpen ? 0.62 : 0) : 1;
    open += (target - open) * (1 - Math.exp(-dt * (target < open ? 16 : 6)));
    ear.open = open;

    place.update(dt, ear, weather, shut || (inside && mixer.now > door - 0.7));
    van.update(dt, car, ear, { wet, wind: weather.wind * (0.4 + place.gust) });
    if (other) van.follow(dt, other, ear);

    const { buses, glide } = mixer;
    const still = reading ? 0.5 : rummaging ? 0.7 : 1; // with a page in front of you the island steps back
    for (const [name, wall, tin] of [['air', 380, 0.42], ['far', 520, 0.45]]) {
      glide(buses[name].tone.frequency, (wall + (19000 - wall) * open ** 2.2) * (reading ? 0.25 : 1), 0.12);
      glide(buses[name].level.gain, buses[name].gain * (tin + (1 - tin) * open) * still, 0.15);
    }
    for (const name of ['van', 'things']) glide(buses[name].level.gain, buses[name].gain * still, 0.3);
    // Words first: the world gives 3 dB.
    // The music and the world breathe in turn. A phrase announces itself, and the wind and the van are already lower when it comes, the van
    // most of all where the instruments are (125 to 800 Hz). When a gust or a hill has something to say, the music lets it pass.
    listen.getFloatTimeDomainData(heard);
    let sum = 0;
    for (const v of heard) sum += v * v;
    const room = Math.max(Math.min(1, Math.sqrt(sum / heard.length) * 25), music.speaks ? 0.75 * buses.music.in.gain.value : 0);
    playing += (room - playing) * (1 - Math.exp(-dt * (room > playing ? 2.4 : 0.9)));
    for (const [name, gives] of GIVES) glide(buses[name].duck.gain, (person ? 0.708 : 1) * (1 - gives * playing), person ? 0.4 : 0.6);
    glide(buses.van.hollow.gain, -4 * playing, 0.3);
    glide(buses.music.duck.gain, 1 - 0.3 * open * Math.min(1, place.gust * weather.wind * 1.4), 0.9);
  }
  const GIVES = [['air', 0.25], ['van', 0.18], ['far', 0.08], ['things', 0.08]];
  const heard = new Float32Array(1024);
  let playing = 0;

  // Something happened that a tune or a sound may answer:
  // 'title', 'start', 'arrive:<place>', 'meet:<person>', 'lend:<person>', 'note', 'find', 'read:<errand>', 'sit', 'stand', 'end'
  function cue(name) {
    if (!mixer.on) return;
    music.cue(name);
    const [what, id] = name.split(':');
    if (what === 'sit') {
      mixer.play('step/sit', { gain: 0.6 }); // the tea comes later, footController.js says when
    } else if (what === 'stand') hand('coat');
    else if (what === 'lend') {
      lent = mixer.now;
      hand('book');
    } else if (what === 'note') hand('card');
    else if (what === 'find') hand('coat');
    else if (what === 'read') hand(READ[id]);
  }

  return { start, cue, hand, climb, whistle, mixer, music, toggleMute: mixer.toggleMute, setVolume: mixer.setVolume, playDoorToggle, playHouseDoor, playFootstep, playHorn, playFriendlyTap, playShutter, update, ear, get van() { return van; }, get place() { return place; } };
}
