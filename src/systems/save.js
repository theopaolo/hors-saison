import { PEOPLE, INSIDE, ROOM } from '../story.js';
import { both, say } from '../language.js';
import { season, newJournal } from './journey.js';

// Raise it when a save can no longer be read by the code below: older games then start again in October.
const VERSION = 3;
// Album pages only grow. Write each photograph once, in the same transaction
// as its first reference. The other slot retains the preceding checkpoint.
const slots = ['a', 'b'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const locationOK = xyz => Array.isArray(xyz) && xyz.length === 3 && xyz.every(Number.isFinite);

// What was written on paper is kept in both languages, { fr, en }
const WRITTEN = new Set(['title','body','caption','name','text','finished']);
const each = (value, fn) => Object.fromEntries(Object.entries(value).map(([key,v]) => [key, fn(v,key)]));
export function pack(value, key) {
  if (typeof value === 'string' && WRITTEN.has(key)) {
    const text = both(value);
    return text.fr === text.en ? value : text;
  }
  if (Array.isArray(value)) return value.map(v => pack(v,key));
  return record(value) ? each(value,pack) : value;
}
export function unpack(value) {
  if (Array.isArray(value)) return value.map(unpack);
  if (!record(value)) return value;
  return typeof value.fr === 'string' && typeof value.en === 'string' ? say(value.fr,value.en) : each(value,v => unpack(v));
}

// Everything goes by its id. What the story has gained since is simply not there yet.
function valid(data, prints) {
  if (data?.version !== VERSION || !Number.isSafeInteger(data.rev)) return false;
  const { journal, visits, car, walker, entries, things, names, lent } = data;
  if (!Object.hasOwn(season, journal?.stage) || !Array.isArray(journal.history) ||
      ![journal.roy, journal.watch, journal.mail, journal.readings, journal.met].every(record) ||
      !journal.history.every(line => typeof line?.text === 'string') || !Array.isArray(journal.returned) ||
      (journal.gifts !== undefined && !Array.isArray(journal.gifts))) return false;
  if (!locationOK(car?.xyz) || !Number.isFinite(car.yaw) || !record(lent) || !Array.isArray(names) ||
      (walker && (!locationOK(walker.xyz) || !Number.isFinite(walker.yaw) || (walker.door && !Object.hasOwn(INSIDE, walker.door))))) return false;
  if (!Array.isArray(things) || !things.every(t => t && Object.hasOwn(ROOM, t.id))) return false;
  if (![visits?.people, visits?.villagers, visits?.rooms, visits?.lost].every(record) ||
      ![visits.read, visits.looks, visits.triggered, visits.calls].every(Array.isArray)) return false;
  if (!Object.values(visits.lost).every(state => ['there', 'carried', 'back'].includes(state)) ||
      !Object.values(visits.villagers).every(v => Array.isArray(v?.asked)) ||
      !Object.values(visits.rooms).every(looks => record(looks) && Object.values(looks).every(Array.isArray)) ||
      !visits.calls.every(call => typeof call?.text === 'string')) return false;
  for (const p of PEOPLE) {
    const saved = visits.people[p.id];
    if (!Number.isSafeInteger(saved?.said) || saved.said < 0 || (saved.lent && !p.offers.includes(saved.lent)) ||
        (journal.stage !== 'october' && !saved.lent) ||
        (['thursday','april','stay'].includes(journal.stage) && !p.winter.choices[saved.choice])) return false;
  }
  let photo = 0;
  return Array.isArray(entries) && entries.every(e => {
    if (e?.type === 'photo') return e.photo === photo++ && typeof prints[e.photo] === 'string' && prints[e.photo].startsWith('data:image/');
    if (e?.type === 'find') return typeof e.id === 'string';
    return e?.type === 'note' && typeof e.body === 'string';
  });
}
export function recover(records, prints) {
  return records.map(unpack).filter(d => valid(d, prints)).sort((a,b) => b.rev-a.rev)[0];
}

export async function openAlbum() {
  const request = indexedDB.open('lossay', 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore('game');
    request.result.createObjectStore('photos');
  };
  const db = await result(request);
  const read = db.transaction(['game','photos']);
  const photos = read.objectStore('photos');
  const [records, keys, images] = await Promise.all([
    result(read.objectStore('game').getAll()), result(photos.getAllKeys()), result(photos.getAll()),
  ]);
  const prints = Object.fromEntries(keys.map((key,i) => [key, images[i]]));
  const saved = recover(records, prints);
  if (records.length && !saved) console.warn('Lossay', 'The saved game cannot be read. The next one is written over it.');
  let rev = saved?.rev || 0;
  let written = saved?.entries.filter(e => e.type === 'photo').length || 0;
  const journal = saved?.journal || newJournal();
  const entries = saved?.entries.map(e => e.type === 'photo' ? { ...e, dataUrl: prints[e.photo] } : e) || [];
  let previous;
  let stopped = false;
  let writing = Promise.resolve();

  // Settles once the game is on the disk
  function save(state, notebook) {
    if (stopped) return writing;
    let count = 0;
    const entries = notebook.entries.map(e => {
      if (e.type === 'find') return { type: 'find', id: e.item.id, lean: e.lean };
      if (e.type !== 'photo') return e;
      return { type: 'photo', photo: count++, season: e.season, caption: e.caption, lean: e.lean };
    });
    const data = pack({ version: VERSION, journal, entries, ...state });
    data.lent = each(state.lent, words => pack(words,'text'));
    const fingerprint = JSON.stringify(data);
    if (previous === fingerprint) return writing;
    previous = fingerprint;
    rev++;
    writing = new Promise((resolve,reject) => {
      const tx = db.transaction(['game','photos'],'readwrite');
      tx.oncomplete = () => { written = Math.max(written,count); resolve(); };
      tx.onabort = () => reject(tx.error);
      notebook.entries.filter(e => e.type === 'photo').slice(written).forEach((e,i) => tx.objectStore('photos').put(e.dataUrl, written+i));
      tx.objectStore('game').put({ ...data, rev }, slots[rev % 2]);
    });
    writing.catch(() => { previous = null; }); // so the same state is tried again
    return writing;
  }
  async function clear() {
    stopped = true;
    const tx = db.transaction(['game','photos'],'readwrite');
    tx.objectStore('game').clear();
    tx.objectStore('photos').clear();
    await new Promise((resolve,reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => { stopped = false; reject(tx.error); };
    });
  }
  return { saved, journal, entries, save, clear };
}

function result(req) {
  return new Promise((resolve,reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
