// Plays half an hour of the game against music.js in a second, with a clock and a desk made of paper, and prints what you would hear.
//   node tools/sound/day.mjs [seed]
import assert from 'node:assert';
import { createServer } from 'vite';

let seed = Number(process.argv[2] || 7);
Math.random = () => ((seed = (seed * 48271) % 2147483647) - 1) / 2147483646;
class Param { setTargetAtTime() {} }
class Node { gain = new Param(); connect(to) { return to; } }
Object.assign(globalThis, { GainNode: Node, ConvolverNode: Node });

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { createMusic } = await vite.ssrLoadModule('/src/audio/music.js');
const { default: score } = await vite.ssrLoadModule('/src/audio/score.json');
const log = [];
const mixer = {
  ctx: {}, now: 0, buses: { music: { in: new Node() } }, load: async () => ({}), forget() {}, glide() {},
  play(name, { at = 0, offset = 0 }) {
    const said = { name: name.replace('music/', ''), at: Math.max(at, mixer.now), offset };
    log.push(said);
    return { gain: { setTargetAtTime: (_, t) => (said.until = t) }, stop: (over) => (said.until ??= mixer.now + over) };
  },
};
const music = createMusic(mixer);

const WEATHER = [{ rain: 0, darkness: 0.2, sunStrength: 0.45 }, { rain: 0, darkness: 0.05, sunStrength: 1 }, { rain: 1, darkness: 0.55, sunStrength: 0.08 }, { rain: 0, darkness: 0.88, sunStrength: 0.85 }, { rain: 0, darkness: 1, sunStrength: 0.5 }];
const s = { speed: 0, onFoot: false, seated: false, person: null, reading: false, place: undefined };
let day = 0; // time runs eight times faster sitting down
async function live(seconds, change = {}, cue) {
  Object.assign(s, change);
  for (const c of [cue].flat()) if (c) music.cue(c);
  for (let i = 0; i < seconds * 10; i++) {
    mixer.now += 0.1;
    day += s.seated ? 0.8 : 0.1;
    music.update(0.1, { ...s, weather: WEATHER[Math.min(4, Math.floor(day / 140))] });
    await null; await null; await null;
  }
}
const drive = (sec, place) => live(sec, { onFoot: false, seated: false, speed: 11, place }, place && `arrive:${place}`);
const visit = async (who, place) => {
  await live(10, { speed: 3, place }, `arrive:${place}`);
  await live(14, { speed: 0, onFoot: true });
  await live(9, { person: who }, `meet:${who}`);
  await live(8, { person: who }, `lend:${who}`);
  await live(20, { person: null });
};

music.cue('title');
mixer.now += 6;
await live(12, {}, 'start');
await live(20, {}, 'note');
await visit('iain', 'attente');
await drive(100); await drive(15, 'allume'); await drive(50); await drive(20, 'mile'); await drive(60);
await drive(12, 'barrieres'); await visit('calum', 'barrieres');
await live(90, { place: undefined, onFoot: true, speed: 0 }, 'find');
await drive(80); await drive(15, 'vaches');
await live(12, { onFoot: true, speed: 0 });
await live(165, { seated: true }, 'sit');
await live(20, { seated: false }, 'stand');
await drive(100); await drive(14, 'lampe'); await visit('effie', 'lampe');
music.cue('end');
await live(60, { person: null, place: undefined });
await drive(150); await drive(12, 'arret'); await drive(200); await live(120, { onFoot: true, speed: 0 }); await drive(300);
await vite.close();

// One line per thing you notice
const min = (t) => `${String(Math.floor(t / 60)).padStart(2)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
log.sort((a, b) => a.at - b.at);
const spans = [];
const halves = {};
for (const e of log) {
  const [mood, cell] = e.name.split('/');
  const from = e.at;
  const to = Math.min(e.until ?? Infinity, from + (cell ? score[mood].half : score[mood].length));
  const last = spans.at(-1);
  if (cell && last?.mood === mood && from < last.to + 3) [last.to, last.cells] = [Math.max(to, last.to), last.cells + 1];
  else spans.push({ mood, from, to, cells: cell ? 1 : 0 });
  if (cell && cell !== 'fin') (halves[`${mood} ${Math.round((from - (e.offset ? score[mood].middle : -score[mood].lead)) / 3)}`] ??= []).push(cell + (e.offset ? '~' : ''));
}
for (const v of spans) console.log(`${min(v.from)} to ${min(v.to)}  ${v.mood}${v.cells ? `, ${v.cells} cells` : ''}`);
const sound = new Set(spans.flatMap((v) => Array.from({ length: Math.ceil(v.to - v.from) }, (_, i) => Math.floor(v.from + i)))).size;
const mixes = Object.entries(halves).map(([k, v]) => `${k.split(' ')[0]}: ${v.sort().join(' ')}`);
console.log(`${Math.round((100 * sound) / mixer.now)}% music over ${min(mixer.now)}. ${mixes.length} half phrases on the road, ${new Set(mixes).size} different mixes`);
if (process.env.MIXES) console.log(mixes.map((m) => m + (mixes.indexOf(m) !== mixes.lastIndexOf(m) ? '   TWICE' : '')).join('\n'));
const gaps = spans.slice(1).map((v, i) => v.from - Math.max(...spans.slice(0, i + 1).map((w) => w.to))).filter((g) => g > 1);
console.log('silences, seconds:', gaps.map(Math.round).join(' '));

const whole = spans.filter((v) => score[v.mood].ends);
for (const a of whole) for (const b of spans) assert(a === b || b.from >= a.to - 4 || b.to <= a.from + 3 || /meet|lend/.test(b.mood), `${b.mood} over ${a.mood} at ${min(b.from)}`);
assert(whole.some((v) => v.mood === 'end'), 'the round ends with its tune');
assert(whole.some((v) => v.mood === 'beach' && v.to - v.from > 140), 'the beach is heard whole');
assert(sound / mixer.now < 0.5, 'mostly silence');
assert(new Set(mixes).size > mixes.length * 0.9, 'it does not repeat itself');
