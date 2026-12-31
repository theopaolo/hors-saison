// The film of the game, shot one frame at a time: a virtual clock moves the page 1/60 s, then the picture is taken. Nothing can stutter.
//   npx vite --port 5207                      the game must run in dev, for window.hs
//   node tools/trailer/film.mjs look [shot...]   four stills of each shot, in $OUT/look.jpg
//   node tools/trailer/film.mjs shoot [shot...]  the shots, in $OUT/<shot>.mp4. Without a name, those of the film
//   SOUND_RAW=<samples> uv run --with numpy --with scipy --with soundfile tools/trailer/music.py $OUT/music.wav
//   node tools/trailer/film.mjs cut $OUT/music.wav [film.mp4]   lays the sounds under the music (sound.py) and puts it all together
// Env: URL (http://127.0.0.1:5207), OUT (film/rushes), BROWSER, FPS (60), AT_ONCE (3)
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { FILMED, helpers, MELT, SHOTS } from './shots.mjs';

const URL_ = process.env.URL || 'http://127.0.0.1:5207';
const OUT = process.env.OUT || 'film/rushes';
const BROWSER = process.env.BROWSER || '/Applications/Helium.app/Contents/MacOS/Helium';
const FPS = +(process.env.FPS || 60);
const [W, H] = [1920, 1080];

// ---------- The page: its clock is ours once film.on() is called ----------
function clockwork() {
  const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance), wait: setTimeout.bind(window), clear: clearTimeout.bind(window) };
  let [on, t, id] = [false, 0, 1e7];
  let queue = [];
  const timers = new Map();
  const born = new WeakMap();
  performance.now = () => (on ? t : real.now());
  window.requestAnimationFrame = (run) => (on ? queue.push(run) : real.raf(run));
  window.setTimeout = (run, ms = 0, ...args) => {
    if (!on || typeof run !== 'function') return real.wait(run, ms, ...args);
    timers.set(++id, { at: t + ms, run: () => run(...args) });
    return id;
  };
  window.clearTimeout = (i) => timers.delete(i) || real.clear(i);
  // Transitions and keyframes follow the same clock
  function motions() {
    for (const a of document.getAnimations()) {
      if (!born.has(a)) born.set(a, t - (a.currentTime || 0));
      const at = t - born.get(a);
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (at >= end) a.finish();
      else { a.pause(); a.currentTime = at; }
    }
  }
  window.film = {
    on() {
      t = real.now();
      on = true;
      let seed = 1997;
      Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let r = Math.imul(seed ^ (seed >>> 15), 1 | seed); r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r; return ((r ^ (r >>> 14)) >>> 0) / 4294967296; };
      return new Promise((go) => real.wait(go, 80)); // the last real frame hands over
    },
    async step(ms) {
      t += ms;
      for (const [i, timer] of [...timers].sort((a, b) => a[1].at - b[1].at)) if (timer.at <= t && timers.delete(i)) timer.run();
      const now = queue;
      queue = [];
      for (const run of now) run(t);
      await null;
      motions();
      await Promise.all([...document.images].filter((i) => !i.complete).map((i) => i.decode().catch(() => {})));
    },
  };
}

// ---------- The browser ----------
async function browser() {
  const home = mkdtempSync(join(tmpdir(), 'film-'));
  const child = spawn(BROWSER, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${home}`, '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', 'about:blank'], { stdio: 'ignore' });
  const port = join(home, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(port); i++) await rest(100);
  await rest(2500); // a new profile loads its first page twice
  const at = readFileSync(port, 'utf8').split('\n')[0];
  const page = (await (await fetch(`http://127.0.0.1:${at}/json`)).json()).find((p) => p.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0;
  const asked = new Map();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { asked.get(m.id)(m); asked.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') console.log('  page:', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 300));
  };
  const send = (method, params = {}) => new Promise((ok, no) => { asked.set(++n, (m) => (m.error ? no(new Error(`${method}: ${m.error.message}`)) : ok(m.result))); ws.send(JSON.stringify({ id: n, method, params })); });
  async function run(fn, ...args) {
    const { result, exceptionDetails: bad } = await send('Runtime.evaluate', { expression: `(${fn})(${args.map((a) => JSON.stringify(a)).join()})`, awaitPromise: true, returnByValue: true });
    if (bad) throw new Error(bad.exception?.description || bad.text);
    return result.value;
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${clockwork})()` });
  return { send, run, close() { ws.close(); child.kill(); setTimeout(() => rmSync(home, { recursive: true, force: true, maxRetries: 5 }), 800).unref(); } };
}
const HD = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
const rest = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Opens the game on a saved season, then hands the page to the shot
async function open(b, shot, scale) {
  await b.send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: scale, mobile: false });
  await b.send('Page.navigate', { url: `${URL_}/src/story.js` }); // the same origin, without the game: a place to write the save
  await rest(500);
  await b.run(async (stage) => {
    await new Promise((ok) => { const r = indexedDB.deleteDatabase('lossay'); r.onsuccess = r.onerror = r.onblocked = ok; });
    if (!stage) return;
    const db = await new Promise((ok) => {
      const r = indexedDB.open('lossay', 1);
      r.onupgradeneeded = () => ['game', 'photos'].forEach((s) => r.result.createObjectStore(s));
      r.onsuccess = () => ok(r.result);
    });
    const reader = (lent) => ({ lent, served: false, said: 0, choice: 0, returned: stage !== 'october', visits: 1, usual: false, asked: [] });
    const save = {
      version: 3, rev: 1, entries: [], names: [], lent: {}, things: [], back: false, lying: false, cockpit: false, walker: null,
      journal: { stage, end: null, history: [], mail: {}, met: { una: true, catriona: true }, roy: {}, watch: {}, returned: [], readings: {}, away: true, filed: ['ishbel', 'iain', 'calum', 'effie', 'una'], evening: stage },
      car: { xyz: [0, 0, 0], yaw: 0, windowOpen: false, wipersMode: 0 }, weather: { id: 'golden', time: 0 },
      visits: { people: { iain: reader('convois'), calum: reader('canyon'), effie: reader('coeur') }, villagers: {}, rooms: {}, lost: {}, looks: [], read: [], calls: [], huts: {},
        triggered: ['first_sheep', 'spot_traffic', 'drive', 'dash', 'bench', 'walk', 'deep', 'boat_left', 'letter_ready_october', 'letter_ready_thursday', 'pillow'] },
    };
    const tx = db.transaction('game', 'readwrite');
    tx.objectStore('game').put(save, 'b');
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  }, shot.stage || null);
  await b.send('Page.navigate', { url: `${URL_}/?lang=${process.env.LANG_ || 'fr'}` });
  for (let i = 0; ; i++) {
    await rest(300);
    if (await b.run(() => !!window.hs && !document.getElementById('start-btn').disabled && document.fonts.status === 'loaded').catch(() => false)) break;
    if (i > 200) throw new Error('the game does not open');
  }
  await rest(1200); // every pose goes to the graphics card behind the title
  await b.run(`async (show, still) => {
    const style = document.createElement('style');
    style.textContent = 'body > :not(#game-canvas):not(#last-shot)' + (show.length ? show.map((s) => ':not(' + s + ')').join('') : '') + ' { visibility: hidden !important }' + (still ? '' : ' #last-shot { display: none !important }') + ' html, body, body * { cursor: none !important }';
    document.head.append(style);
    hs.pause.settings.quality = 'high';
    hs.pause.settings.shake = false;
    dispatchEvent(new Event('resize'));
    window.f = await (${helpers})();
    await film.on();
  }`, shot.show || [], false);
  await b.run(`async () => { const shot = { ${shot.setup}, ${shot.frame || 'frame() {}'} }; window.shot = shot; await shot.setup(hs, f); hs.cut(); }`);
  // Before the shot begins: speed, camera, weather, mist
  for (let left = shot.warm ?? 3; left > 0; left -= 1 / 30) await tick(b, 1 / 30, -left);
}
const tick = (b, dt, t) => b.run('async (dt, t) => { shot.frame(hs, f, t, dt); f.tick(dt, t); await film.step(dt * 1000); }', dt, t);
const picture = async (b, quality) => Buffer.from((await b.send('Page.captureScreenshot', { format: 'jpeg', quality, optimizeForSpeed: true })).data, 'base64');

async function look(b, shot) {
  await open(b, shot, 0.5);
  const files = [];
  const { long = 6 } = shot;
  let t = 0;
  for (let i = 0; i < 4; i++) {
    for (const to = (long * i) / 3; t < to - 1e-6; t += 1 / 30) await tick(b, 1 / 30, t);
    if (!i) await tick(b, 1 / 60, 0);
    files.push(join(OUT, 'look', `${shot.id}-${i}.jpg`));
    writeFileSync(files[i], await picture(b, 88));
  }
}
async function shoot(b, shot) {
  await open(b, shot, 1.5);
  const film = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', FPS, '-i', '-', '-vf', `scale=${W}:${H}:flags=lanczos:in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709,format=yuv420p`, ...HD, '-c:v', 'libx264', '-preset', 'fast', '-crf', '12', join(OUT, `${shot.id}.mp4`)], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.ceil((shot.long || 6) * FPS) + 2;
  for (let i = 0; i < frames; i++) {
    await tick(b, 1 / FPS, i / FPS);
    if (!film.stdin.write(await picture(b, 94))) await new Promise((ok) => film.stdin.once('drain', ok));
  }
  film.stdin.end();
  await new Promise((ok) => film.on('close', ok));
}

function cut(music, film = 'film/bande-annonce.mp4') {
  const [times, sound] = [join(OUT, 'times.json'), join(OUT, 'sound.wav')];
  writeFileSync(times, JSON.stringify(Object.fromEntries(FILMED.map(({ id, from, long, cut: end }) => [id, { from, long, cut: end }]))));
  execFileSync('uv', ['run', '--with', 'numpy', '--with', 'scipy', '--with', 'soundfile', join(import.meta.dirname, 'sound.py'), music, times, sound], { stdio: 'inherit' });
  const end = FILMED.at(-1).cut;
  const clips = FILMED.map((s, i) => `[${i}:v]trim=0:${s.long.toFixed(4)},setpts=PTS-STARTPTS,settb=1/${FPS * 256}[v${i}]`);
  let last = 'v0';
  for (let i = 1; i < FILMED.length; i++) {
    clips.push(`[${last}][v${i}]xfade=transition=fade:duration=${MELT}:offset=${FILMED[i].from.toFixed(4)}[x${i}]`);
    last = `x${i}`;
  }
  clips.push(`[${last}]fade=t=in:d=1,fade=t=out:st=${end - 1.6}:d=1.5[v]`, `[${FILMED.length}:a]alimiter=limit=0.89:level=false,atrim=0:${end}[a]`);
  mkdirSync(dirname(film), { recursive: true });
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...FILMED.flatMap((s) => ['-i', join(OUT, `${s.id}.mp4`)]), '-i', sound, '-filter_complex', clips.join(';'), '-map', '[v]', '-map', '[a]', '-t', `${end}`,
    '-c:v', 'libx264', '-preset', process.env.PRESET || 'medium', '-crf', process.env.CRF || '19', '-pix_fmt', 'yuv420p', ...HD, '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '256k', film], { stdio: 'inherit' });
}

if (import.meta.filename === process.argv[1]) {
  const [what, ...only] = process.argv.slice(2);
  mkdirSync(join(OUT, 'look'), { recursive: true });
  if (what === 'cut') {
    cut(...only);
    process.exit(0);
  }
  const todo = only.length ? SHOTS.filter((s) => only.includes(s.id)) : FILMED;
  const work = [...todo];
  const failed = [];
  await Promise.all(Array.from({ length: Math.min(+(process.env.AT_ONCE || 3), work.length) }, async (_, i) => {
    await rest(i * 700);
    while (work.length) {
      const shot = work.shift();
      const from = Date.now();
      const b = await browser();
      try {
        await (what === 'look' ? look : shoot)(b, shot);
        console.log(shot.id, ((Date.now() - from) / 1000).toFixed(0) + ' s');
      } catch (e) {
        failed.push(shot.id);
        console.log('FAILED', shot.id, e.message.slice(0, 600));
      } finally { b.close(); }
    }
  }));
  if (what === 'look') {
    const files = todo.filter((s) => !failed.includes(s.id)).flatMap((s) => [0, 1, 2, 3].map((i) => join(OUT, 'look', `${s.id}-${i}.jpg`)));
    if (files.length) execFileSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap((f) => ['-i', f]), '-filter_complex', `${files.map((_, i) => `[${i}:v]scale=640:-1[s${i}]`).join(';')};${files.map((_, i) => `[s${i}]`).join('')}xstack=inputs=${files.length}:layout=${files.map((_, i) => `${(i % 4) * 640}_${Math.floor(i / 4) * 360}`).join('|')}`, '-frames:v', '1', join(OUT, 'look.jpg')]);
  }
  process.exit(failed.length ? 1 : 0);
}
