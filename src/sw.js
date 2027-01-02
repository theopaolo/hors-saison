// The service worker: the game starts without a network, and what was loaded once is not loaded again.
// vite.config.js puts FILES in front of this, everything in assets/. Their names change with what is in them, so a file that is here is the right one.
const CACHE = 'hors-saison';
const HOME = registration.scope;
const ours = new Set(FILES.map((file) => new URL(file, HOME).href));

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  for (const { url } of await cache.keys()) if (url !== HOME && !ours.has(url)) await cache.delete(url); // from the version before
  await clients.claim();
})()));

addEventListener('fetch', (e) => {
  const { method, mode, url } = e.request;
  if (method !== 'GET') return;
  const at = new URL(url);
  if (mode === 'navigate' && at.origin + at.pathname === HOME) e.respondWith(page(e));
  else if (url.startsWith(`${HOME}assets/`)) e.respondWith(file(e));
});

// The page comes from the network, so a new version is there at once. After three seconds without an answer, the last one will do.
async function page(e) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(HOME);
  const fresh = fetch(e.request).then(async (answer) => {
    if (answer.ok) await cache.put(HOME, answer.clone());
    return answer;
  });
  e.waitUntil(fresh.catch(() => {}));
  if (!kept) return fresh;
  return Promise.race([fresh.catch(() => kept), new Promise((late) => setTimeout(late, 3000, kept))]);
}

async function file(e) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(e.request.url);
  if (kept) return kept;
  const answer = await fetch(e.request);
  if (answer.ok) e.waitUntil(cache.put(e.request.url, answer.clone()).catch(() => {})); // a full disk only costs the next start
  return answer;
}

// Once it is installed, app.js asks for the rest of the files: 25 MB, most of it sound
addEventListener('message', (e) => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  const left = [...ours];
  await Promise.all([1, 2, 3, 4].map(async () => {
    for (let url; (url = left.pop()); ) {
      if (await cache.match(url)) continue;
      const answer = await fetch(url);
      if (answer.ok) await cache.put(url, answer);
    }
  }));
})().catch(() => {}))); // no network: the next start goes on from here
