// The page of the atelier. It holds no text of its own: everything shown comes from /api/state, everything changed goes back to src/.
import { createInterieurs, ROOMS } from './interieurs.js';

const $ = (id) => document.getElementById(id);
const src = (file) => new URL(`../../src/${file}`, import.meta.url).href;
const art = (name) => src(`art/${name}.webp`);
const READING = 'lecture' in document.documentElement.dataset; // online, there is no server to write with: tools/site.mjs
function h(tag, props = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'data') Object.assign(node.dataset, value);
    else if (key.startsWith('on') || key in node) node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...kids.flat(Infinity).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
  return node;
}
const img = (name, cls = '') => h('img', { src: art(name), alt: '', class: cls, loading: 'lazy' });
const s = (tag, attrs = {}, ...kids) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) node.setAttribute(k, v);
  node.append(...kids.flat().filter(Boolean));
  return node;
};
const kept = (key, empty) => { try { return JSON.parse(localStorage.getItem(`atelier.${key}`)) ?? empty; } catch { return empty; } };
const keep = (key, value) => { try { localStorage.setItem(`atelier.${key}`, JSON.stringify(value)); } catch {} };

/* ---------- What the story is made of ---------- */
const DAYS = {
  october: { short: 'L’automne', round: 0 },
  january: { short: 'L’hiver', round: 1 },
  thursday: { short: 'La journée avec Roy', round: 1 },
  april: { short: 'Le printemps', round: 2 },
  stay: { short: 'Un mercredi', round: 2, note: 'si tu gardes les clés' },
  ferry: { short: 'Le ferry', round: 2, note: 'si tu pars' },
};
const WEATHER = { mist: 'brume', rain: 'pluie', golden: 'lumière dorée' };
const WHO = {
  iain: 'Iain', calum: 'Calum', effie: 'Effie', una: 'Una', catriona: 'Catriona', hector: 'Hector', rhona: 'Rhona', murdo: 'Murdo', agnes: 'Agnes', donnie: 'Donnie', eilidh: 'Eilidh', roy: 'Roy', ishbel: 'Ishbel', toi: 'Toi et le carnet',
  livres: 'Les livres', noms: 'Noms et repères', interface: 'Boutons et réglages',
};
const PEOPLED = ['iain', 'calum', 'effie', 'una', 'catriona', 'hector', 'rhona', 'murdo', 'agnes', 'donnie', 'eilidh']; // who has lines of their own, in this order everywhere
const FACE = { ...Object.fromEntries(PEOPLED.map((id) => [id, `portrait-${id}`])), roy: 'chien-face', ishbel: 'cadeau-tasse-ishbel', toi: 'marcheur-face' };
const GIVER = { couverture: 'una', linaigrette: 'catriona', echarpe: 'ishbel', jumelles: 'iain' }; // what waits on the bed in the morning
// What a question waits for: ERRANDS in src/systems/narrative.js
const AFTER = { poupe: 'après avoir lu le nom de son bateau', seonaid: 'après avoir posé la même question à Iain', piquet: 'après avoir vu le piquet dans la forêt', bocal: 'après avoir vu le bocal à la chapelle', atlas: 'après le prêt à Iain', feux: 'après lui avoir donné l’atlas et lu le registre du phare' };
const WHENS = { rain: 's’il pleut', rainOut: 's’il pleut et que tu es dehors', rainIn: 's’il pleut et que tu es à l’abri', dusk: 'à la tombée du jour' };

let S; // the last state read
let texts = []; // { leaf, who, day, where, limit }
let byText = new Map();
let selected = null; // { path, fr }, { subject, label }, { profile, editing }, { point: its id, '' for a new one }, { drawing } or { piece }, something in a room
const drafts = new Map();

const plain = (leaf) => (typeof leaf === 'string' ? leaf : leaf?.fr ?? '');
const place = (id) => S.tables.PLACES.find((p) => plain(p.id) === id);
const nameOf = (id) => WHO[id] ?? id;
const bookTitle = (id) => plain(S.tables.BOOKS[id]?.title);
const whenOf = (id) => WHENS[id] ?? (WHO[id] ? `si tu as vu ${WHO[id]}` : `si tu as prêté « ${bookTitle(id)} »`);
// Some people have their lines before they have a house: the game only shows who stands in a room
const homeless = (id) => S.tables.VILLAGERS.some((v) => plain(v.id) === id) && !Object.values(S.rooms).some((r) => r.people.some((p) => p.who === id));
const beats = (who, day, slot) => S.scenes.beats.filter((b) => b.who === who && b.day === day && (slot === undefined || (b.slot ?? '') === slot));
const unused = (leaf) => S.scenes.unused.find((u) => u.text === leaf.fr)?.why;
const beatLeaf = (line) => byText.get(line.text)?.leaf ?? { path: '', fr: line.text, locked: true, file: 'scenes.json' };
const tags = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join();

// Who says a text, on which day, and what to call it. The first rule that fits.
const ROUND = ['october', 'january', 'april'];
const RULES = [
  [/^PEOPLE\.(\d+)\.greet/, 'october', 'accueil'],
  [/^PEOPLE\.(\d+)\.on\.(\w+)/, 'october', (m) => `reçoit « ${bookTitle(m[2])} »`],
  [/^PEOPLE\.(\d+)\.slip/, 'october', 'papier trouvé dans le livre rendu', 'toi'],
  [/^PEOPLE\.(\d+)\.asks\.\d+\.name/, 'october', 'ta question', 'toi'],
  [/^PEOPLE\.(\d+)\.asks/, 'october', 'à ta question'],
  [/^PEOPLE\.(\d+)\.winter\.asks\.\d+\.name/, 'january', 'ta question', 'toi'],
  [/^PEOPLE\.(\d+)\.winter\.asks/, 'january', 'à ta question'],
  [/^PEOPLE\.(\d+)\.spring\.asks\.\d+\.name/, 'april', 'ta question', 'toi'],
  [/^PEOPLE\.(\d+)\.spring\.asks/, 'april', 'à ta question'],
  [/^PEOPLE\.(\d+)\.lines/, 'october', 'si tu continues à lui parler'],
  [/^PEOPLE\.(\d+)\.sometimes/, 'october', 'dans certaines situations'],
  [/^PEOPLE\.(\d+)\.winter\.returns\.(\w+)/, 'january', (m) => `rend « ${bookTitle(m[2])} »`],
  [/^PEOPLE\.(\d+)\.winter\.ask/, 'january', 'demande un service'],
  [/^PEOPLE\.(\d+)\.winter\.choices\.\d\.name/, 'january', 'ta réponse', 'toi'],
  [/^PEOPLE\.(\d+)\.winter\.choices\.\d\.reply/, 'january', 'à ta réponse'],
  [/^PEOPLE\.(\d+)\.winter\.choices\.\d\.memory/, 'january', 'dans le carnet', 'toi'],
  [/^PEOPLE\.(\d+)\.winter\.choices\.\d\.april/, 'april', 'se souvient du service'],
  [/^PEOPLE\.(\d+)\.winter\.lines/, 'january', 'si tu continues à lui parler'],
  [/^PEOPLE\.(\d+)\.spring\.goodbye/, 'april', 'adieux'],
  [/^PEOPLE\.(\d+)\.spring\.lines/, 'april', 'si tu continues à lui parler'],
  [/^VILLAGERS\.(\d+)\.rounds\.(\d)\.greet/, 2, 'accueil'],
  [/^VILLAGERS\.(\d+)\.rounds\.(\d)\.asks\.\d+\.name/, 2, 'ta question', 'toi'],
  [/^VILLAGERS\.(\d+)\.rounds\.(\d)\.asks/, 2, 'à ta question'],
  [/^VILLAGERS\.(\d+)\.rounds\.(\d)\.lines/, 2, 'si tu continues à lui parler'],
  [/^ROUNDS\.(\d)\.(start)/, 1, 'son mot du matin', 'ishbel'],
  [/^ROUNDS\.(\d)\.(letter)/, 1, 'sa lettre', 'ishbel'],
  [/^ROUNDS\.(\d)/, 1, 'page du jour', 'toi'],
  [/^days\.(\w+)\.(start)/, 1, 'son mot du matin', 'ishbel'],
  [/^days\.(\w+)\.(letter)/, 1, 'sa lettre', 'ishbel'],
  [/^days\.(\w+)/, 1, 'page du jour', 'toi'],
  [/^BEACH\.(\d)/, 1, 'page écrite à la plage', 'toi'],
  [/^(CARDS|MY_CARD)/, null, 'fiche de prêt', 'ishbel'],
  [/^NOTES\.places\.(\w+)/, null, (m) => `au volant, ${plain(place(m[1])?.local)}`, 'ishbel'],
  [/^ENDING\.offer/, 'april', 'propose les clés', 'ishbel'],
  [/^ENDING\.stay/, 'stay', 'page du jour', 'toi'],
  [/^ENDING\.(advice|card|pier)/, 'ferry', 'pour la relève', 'toi'],
  [/^ENDING/, 'april', 'les clés ou le ferry', 'toi'],
  [/^SIGHTS/, null, 'à lire en chemin', 'toi'],
  [/^INSIDE\.(\w+)/, null, (m) => `à l’intérieur, ${plain(place(m[1])?.local)}`, 'toi'],
  [/^LOOKS/, null, 'à regarder dehors', 'toi'],
  [/^HUTS/, null, 'armoire à gâteaux', 'toi'],
  [/^KNOCKS/, null, 'porte fermée', 'toi'],
  [/^LOST\.(\d+)\.reply/, null, 'retrouve un objet perdu', (m) => plain(S.tables.LOST[m[1]].to)],
  [/^LOST/, null, 'objet perdu', 'toi'],
  [/^ROOF/, null, 'sur le toit du fourgon', 'toi'],
  [/^RADIO\.(reply|far)/, null, 'répare la radio du fourgon', 'hector'],
  [/^RADIO\.(ask|first|tapes\.\w+\.(got|text))/, null, 'la radio du fourgon', 'toi'],
  [/^RADIO/, null, 'la radio du fourgon', 'la radio'],
  [/^FINDS/, null, 'trouvaille', 'toi'],
  [/^POINTS/, null, 'point de la carte', 'toi'],
  [/^PAGES\.(\w+)/, null, (m) => `« ${bookTitle(m[1])} »`, 'livres'],
  [/^BOOKS/, null, 'titres et auteurs', 'livres'],
  [/^PLACES/, null, 'nom de lieu', 'noms'],
  [/^ROOM/, null, 'à l’arrière du fourgon', 'noms'],
  [/^(ASIDES|FAMILIES)/, null, 'repères', 'noms'],
];
function limitOf(path, who) {
  if (/^HUTS.*\.name$/.test(path)) return 34;
  if (/^RADIO\.ask|^ROOF\.\d+\.name|^RADIO\.tapes\.\w+\.name/.test(path)) return 34;
  if (/^(LOOKS|KNOCKS|HUTS|ROOF)|^RADIO\.(first|waves|tapes)|^POINTS\.\d+\.text|^LOST\.\d+\.found|^INSIDE\.\w+\.what/.test(path)) return 150;
  if (/\.asks\.\d+\.name/.test(path)) return 34;
  if (/^PEOPLE\.\d+\.(slip|winter\.choices\.\d\.(name|memory))|title$|\.letter\./.test(path)) return 0;
  return /^(PEOPLE|VILLAGERS|NOTES|ENDING\.offer|LOST)|start$/.test(path) || PEOPLED.includes(who) ? 220 : 0;
}

function* leaves(value) {
  if (!value || typeof value !== 'object') return;
  if (typeof value.path === 'string' && typeof value.fr === 'string') yield value;
  else for (const child of Object.values(value)) yield* leaves(child);
}

function index() {
  const { PEOPLE, VILLAGERS } = S.tables;
  texts = [];
  for (const leaf of leaves(S.tables)) {
    if (leaf.name) continue;
    for (const [re, day, where, who] of RULES) {
      const m = leaf.path.match(re);
      if (!m) continue;
      const speaker = typeof who === 'function' ? who(m) : who ?? plain((leaf.path.startsWith('PEOPLE') ? PEOPLE : VILLAGERS)[m[1]].id);
      const key = typeof day === 'number' ? m[day] : day;
      texts.push({ leaf, who: speaker, day: ROUND[key] ?? key, where: typeof where === 'function' ? where(m) : where, limit: limitOf(leaf.path, speaker) });
      break;
    }
  }
  const told = new Map();
  for (const beat of S.scenes.beats) for (const line of beat.lines) told.set(line.text, { beat, line });
  for (const leaf of S.spoken) {
    const { beat, line } = told.get(leaf.fr) ?? {};
    if (texts.some((t) => t.leaf.inline && t.leaf.fr === leaf.fr && t.leaf.file === leaf.file)) continue; // said from two branches of the code
    const who = !beat ? 'interface' : line.by === 'page' ? 'livres' : line.by ?? beat.who;
    texts.push({ leaf, who, day: beat?.day ?? null, where: beat ? beat.title : leaf.file.split('/').pop(), when: line?.if || beat?.when, limit: limitOf('', who) });
  }
  byText = new Map(texts.map((t) => [t.leaf.fr, t]));
}
const entryOf = (leaf) => texts.find((t) => t.leaf === leaf) ?? texts.find((t) => t.leaf.path === leaf.path && t.leaf.fr === leaf.fr) ?? byText.get(leaf.fr);

// Names that are the same in both languages
const SAME = /^(BOOKS\.\w+\.author|CARDS\.\d+\.name|PLACES\.\d+\.printed)$/;
function faults(entry, fr, en) {
  const out = [];
  if (entry?.limit && fr.length > entry.limit) out.push(`Trop long, ${fr.length} signes pour ${entry.limit}.`);
  if (entry?.who !== 'interface' && /[—;·]/.test(fr)) out.push('Tiret long, point-virgule ou point médian.');
  for (const [, id] of fr.matchAll(/\{(\w+)\}/g)) if (!place(id)) out.push(`Aucun lieu ne s’appelle {${id}}.`);
  if (en === undefined || !en.trim()) {
    if (!SAME.test(entry?.leaf.path)) out.push('Pas de traduction. Le jeu anglais montrera le français.');
  } else if (tags(fr) !== tags(en)) out.push('Les lieux entre accolades ne sont pas les mêmes en anglais.');
  return out;
}

/* ---------- Talking to the server ---------- */
let toasting;
function toast(text, bad) {
  $('toast').textContent = text;
  $('toast').className = bad ? 'shown bad' : 'shown';
  clearTimeout(toasting);
  toasting = setTimeout(() => ($('toast').className = ''), bad ? 7000 : 2200);
}
async function post(act, body, done) {
  if (READING) return false;
  try {
    const answer = await fetch(`/api/${act}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const next = await answer.json();
    if (!answer.ok) throw new Error(next.error);
    take(next);
    if (done) toast(done);
    return true;
  } catch (error) {
    toast(error.message === 'Failed to fetch' ? 'L’atelier ne répond plus. Relance npm run atelier.' : error.message, true);
    return false;
  }
}
function take(next) {
  S = next;
  index();
  $('undo').disabled = !S.undo;
  $('undo').title = S.undo ? `Annuler ${S.undo}` : '';
  const n = S.check.length;
  $('check').textContent = n ? `${n} remarque${n > 1 ? 's' : ''}` : 'Rien à redire';
  $('check').classList.toggle('bad', n > 0);
  $('check').disabled = !n;
  $('remarks').replaceChildren(...S.check.map((remark) => {
    const entry = [...byText.entries()].find(([fr]) => fr.length > 3 && remark.replace(/[\u00a0\u202f]/g, ' ').endsWith(fr))?.[1];
    return entry ? h('button', { type: 'button', onclick: () => { $('remarks').hidePopover(); choose(entry.leaf); } }, remark) : h('p', {}, remark);
  }));
  render();
}

/* ---------- A text, wherever it is shown ---------- */
// {voisin} is a place: what you read is its local name, in the hand of the map
const worded = (text) => text.split(/\{(\w+)\}/).map((part, i) => (i % 2 ? h('em', { class: 'place' }, plain(place(part)?.local) || `{${part}}`) : part));

function T(leaf, { cls = '', by, cond } = {}) {
  if (!leaf) return null;
  const note = S.notes[leaf.fr];
  const why = unused(leaf);
  const draft = drafts.has(leaf.path);
  const bad = !leaf.locked && !why && faults(entryOf(leaf), leaf.fr, leaf.en).length > 0;
  return h('button', {
    type: 'button', class: `text ${cls}${why ? ' dead' : ''}`, data: { path: leaf.path },
    onclick(e) { e.stopPropagation(); choose(leaf); },
  },
  cond && h('small', {}, cond), by && h('small', {}, by),
  h('span', {}, worded(leaf.fr.trim())),
  why && h('small', { class: 'why' }, `Plus affiché. ${why}`),
  (note?.state || note?.note || draft || bad) && h('i', { class: `flag ${draft ? 'draft' : note?.state ?? (note?.note ? 'noted' : 'bad')}`, title: draft ? 'Brouillon non enregistré' : note?.note || { ok: 'Validé', revoir: 'À revoir' }[note?.state] || 'À vérifier' }));
}
// A note about a day, a person or a place
function N(key, label) {
  const note = S.notes[key];
  return h('button', { type: 'button', class: `subject ${note?.state ?? (note?.note ? '' : 'none')}`, onclick: () => choose({ subject: key, label }) }, note?.note || (note?.state === 'ok' ? 'Validé' : note?.state ? 'À revoir' : 'Noter'));
}

function choose(target) {
  selected = target.subject || target.piece ? target : { path: target.path, fr: target.fr };
  panel();
}
function close() {
  const back = selected?.profile ? $('profile') : selected?.path && [...document.querySelectorAll('#view .text')].find((n) => n.dataset.path === selected.path);
  const point = selected?.point;
  if (point === '' && !drafts.get('point:')?.value.name) drafts.delete('point:');
  selected = null;
  if (point === undefined) panel();
  else render(); // its circle leaves the map with it
  back?.focus();
}

const field = (label, control) => h('label', { class: 'field' }, h('span', {}, label), control);

function opinion(key) {
  const note = S.notes[key] ?? {};
  const words = h('textarea', { rows: 2, value: note.note ?? '', readOnly: READING, placeholder: 'Ce qui cloche, une idée, une question', onchange: () => post('note', { key, state: S.notes[key]?.state, note: words.value }, 'Note gardée') });
  const mark = (state, label) => h('button', { type: 'button', class: state, 'aria-pressed': String(note.state === state), onclick: () => post('note', { key, state: S.notes[key]?.state === state ? null : state, note: words.value }) }, label);
  return h('section', {}, h('div', { class: 'row' }, mark('revoir', 'À revoir'), mark('ok', 'Validé')), field('Note', words));
}

function panel() {
  fill();
  $('profile')?.setAttribute('aria-expanded', String(!!selected?.profile));
  for (const node of document.querySelectorAll('#view .text')) node.classList.toggle('chosen', !!selected?.path && node.dataset.path === selected.path);
}

function profilePanel(who, shut) {
  const key = `profile:${who}`;
  const draft = drafts.get(key);
  const was = draft?.was ?? S.profiles[who];
  const value = draft?.value ?? { ...was };
  const editing = selected.editing || !!draft;
  const card = S.tables.CARDS.find((c) => plain(c.id) === who);
  const title = card ? plain(card.name).replace(/, (\d+)$/, ', $1 ans') : nameOf(who);
  const form = h('form', { class: 'profile' });
  const save = h('button', { type: 'submit', class: 'main', disabled: !draft }, 'Enregistrer');
  const edit = h('button', { type: 'button', onclick() {
    selected.editing = true;
    panel();
    $('panel').querySelector('textarea').focus();
  } }, 'Modifier');
  const reset = h('button', { type: 'button', onclick() {
    drafts.delete(key);
    selected.editing = false;
    panel();
  } }, 'Reprendre la fiche enregistrée');
  form.append(h('header', {}, img(FACE[who]), h('h2', {}, title, h('small', {}, 'Fiche personnage')), editing ? save : edit, shut));
  if (editing) form.append(reset);
  for (const [label, text] of Object.entries(value)) {
    const area = editing && h('textarea', { rows: 4, value: text, oninput() {
      value[label] = area.value;
      save.disabled = Object.keys(was).every((k) => value[k] === was[k]);
      if (save.disabled) drafts.delete(key);
      else drafts.set(key, { was, value });
    } });
    form.append(editing ? field(label, area) : h('section', {}, h('h3', {}, label), h('p', {}, text || 'À compléter')));
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    const sent = drafts.get(key);
    const ok = await post('profile', { who, ...sent }, 'Fiche enregistrée');
    if (ok && drafts.get(key) === sent) {
      drafts.delete(key);
      if (selected?.profile === who) { selected.editing = false; panel(); }
    } else save.disabled = false;
  };
  return form;
}

function fill() {
  const box = $('panel');
  box.hidden = !selected;
  document.body.classList.toggle('open', !!selected);
  if (!selected) return box.replaceChildren();
  const shut = h('button', { type: 'button', class: 'shut', 'aria-label': 'Fermer', onclick: close }, '×');
  if (selected.profile) return box.replaceChildren(profilePanel(selected.profile, shut));
  if (selected.piece) {
    const nodes = interieurs.panel(selected.piece, shut);
    if (nodes) return box.replaceChildren(...nodes.flat(Infinity).filter(Boolean));
    selected = null;
    return fill();
  }
  if (selected.point !== undefined) return pointPanel(box, selected.point, shut);
  if (selected.drawing) return box.replaceChildren(...drawingPanel(selected.drawing, shut));
  if (selected.subject) return box.replaceChildren(h('header', {}, h('h2', {}, selected.label), shut), opinion(selected.subject));

  const entry = texts.find((t) => t.leaf.path === selected.path && t.leaf.fr === selected.fr) ?? byText.get(selected.fr) ?? texts.find((t) => t.leaf.path === selected.path);
  if (!entry) { selected = null; return fill(); }
  const { leaf } = entry;
  selected = { path: leaf.path, fr: leaf.fr };
  const draft = drafts.get(leaf.path);
  const fr = h('textarea', { rows: 3, value: draft?.fr ?? leaf.fr.trim(), lang: 'fr', readOnly: READING || !!leaf.locked });
  const en = h('textarea', { rows: 3, value: draft?.en ?? (leaf.en ?? '').trim(), lang: 'en', readOnly: READING || !!leaf.locked });
  const count = h('small', { class: 'count' });
  const list = h('ul', { class: 'faults' });
  const save = h('button', { type: 'button', class: 'main', onclick: store }, 'Enregistrer');
  const reset = h('button', { type: 'button', onclick() { drafts.delete(leaf.path); render(); } }, 'Reprendre le texte du jeu');
  function changed() {
    const dirty = fr.value.trim() !== leaf.fr.trim() || en.value.trim() !== (leaf.en ?? '').trim();
    if (dirty) drafts.set(leaf.path, { fr: fr.value, en: en.value });
    else drafts.delete(leaf.path);
    save.disabled = !dirty || !fr.value.trim();
    reset.hidden = !dirty;
    count.textContent = entry.limit ? `${fr.value.length} / ${entry.limit}` : `${fr.value.length}`;
    count.classList.toggle('bad', !!entry.limit && fr.value.length > entry.limit);
    list.replaceChildren(...(leaf.locked ? [] : faults(entry, fr.value, en.value)).map((text) => h('li', {}, text)));
  }
  async function store() {
    if (save.disabled) return;
    const sent = drafts.get(leaf.path);
    drafts.delete(leaf.path);
    selected = { path: leaf.path, fr: null }; // found again by its place, the words have changed
    if (await post('edit', { file: leaf.file, path: leaf.path, was: leaf.fr, fr: sent.fr, en: sent.en }, `Enregistré dans ${leaf.file}`)) return;
    drafts.set(leaf.path, sent);
    selected = { path: leaf.path, fr: leaf.fr };
    panel();
  }
  fr.oninput = en.oninput = changed;
  for (const area of [fr, en]) area.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !e.isComposing) { e.preventDefault(); store(); } };
  const lieu = h('select', { 'aria-label': 'Insérer un lieu', onchange() {
    fr.setRangeText(`{${lieu.value}}`, fr.selectionStart, fr.selectionEnd, 'end');
    lieu.value = '';
    fr.focus();
    changed();
  } }, h('option', { value: '' }, 'Insérer un lieu'), S.tables.PLACES.map((p) => h('option', { value: plain(p.id) }, plain(p.local))));

  const why = unused(leaf);
  const when = entry.when;
  box.replaceChildren(...[
    h('header', {}, h('h2', {}, nameOf(entry.who), h('small', {}, [entry.day && DAYS[entry.day]?.short, entry.where].filter(Boolean).join(', '))), shut),
    when && h('p', { class: 'cond' }, when.replace(/^./, (c) => c.toUpperCase()), '.'),
    why && h('p', { class: 'cond bad' }, `Le jeu ne montre plus ce texte. ${why}`),
    leaf.locked && h('p', { class: 'cond' }, 'Ce texte contient du code. Il se change dans le fichier.'),
    h('section', {},
      field(h('span', { class: 'head' }, 'Français', count), fr),
      entry.limit === 220 && !leaf.locked && !READING && lieu,
      field('Anglais', en), list,
      !leaf.locked && h('div', { class: 'row' }, save, reset)),
    momentOf(leaf), gestures(leaf),
    leaf.path.startsWith('POINTS') && h('button', { type: 'button', onclick() { openPoint(plain(S.tables.POINTS[leaf.path.split('.')[1]].id)); } }, 'Ouvrir le point sur la carte'),
    opinion(leaf.fr),
    h('p', { class: 'file' }, `src/${leaf.file}, ligne ${leaf.line}`),
  ].filter(Boolean));
  changed();
}

const MOMENTS = () => [...Object.keys(WHENS), ...S.tables.PEOPLE.map((p) => plain(p.id)), ...Object.keys(S.tables.BOOKS)];
const momentSelect = (value, onchange) => h('select', { onchange, disabled: READING }, MOMENTS().map((id) => h('option', { value: id, selected: id === value }, whenOf(id))));
function momentOf(leaf) {
  if (!leaf.list?.keys?.includes('when')) return null;
  const [, i, k] = leaf.path.match(/^PEOPLE\.(\d+)\.sometimes\.(\d+)/);
  const { when } = S.tables.PEOPLE[i].sometimes[k];
  return h('section', {}, field('Quand', momentSelect(when.fr, (e) => post('edit', { file: when.file, path: when.path, was: when.fr, fr: e.target.value }, 'Moment changé'))));
}

// Lists that can grow. The others have a length the game counts on.
function gestures({ list, fr }) {
  if (!list) return null;
  const { path, index: at, size, keys, least, most } = list;
  const go = (op, label, disabled, next) => h('button', { type: 'button', disabled, async onclick() {
    const before = selected;
    selected = next === null ? null : { path: selected.path.replace(`${path}.${at}`, `${path}.${at + next}`), fr };
    if (!(await post('list', { path, op, index: at, was: fr }))) { selected = before; panel(); }
  } }, label);
  if (keys?.includes('art')) { // a question and its answer
    const base = path.replace(/\.asks$/, '');
    return h('section', { class: 'gestures' }, h('div', { class: 'row' }, go('up', 'Monter', at === 0, -1), go('down', 'Descendre', at === size - 1, 1), go('remove', 'Supprimer', size <= least, null)), newQuestion(base));
  }
  const form = h('details', {}, h('summary', {}, 'Ajouter une réplique après celle-ci'));
  const words = h('textarea', { rows: 2, lang: 'fr' });
  const english = h('textarea', { rows: 2, lang: 'en' });
  const extra = {};
  if (keys?.includes('when')) extra.when = momentSelect('rain');
  form.append(...[
    extra.when && field('Quand', extra.when),
    field('Français', words), field('Anglais', english), h('small', {}, 'Entre parenthèses, c’est un geste. Par exemple : (Iain sifflote.) Avec ~ au début, la personne montre sa deuxième expression.'),
    h('button', { type: 'button', class: 'main', async onclick() {
      const value = keys ? Object.fromEntries(keys.map((k) => [k, extra[k]?.value ?? words.value])) : words.value;
      const before = selected;
      selected = { path: `${path}.${at + 1}${keys ? `.${keys.at(-1)}` : ''}`, fr: null };
      if (!(await post('list', { path, op: 'add', index: at, was: fr, value, en: english.value }, 'Réplique ajoutée'))) selected = before;
    } }, 'Ajouter'),
  ].filter(Boolean));
  return h('section', { class: 'gestures' },
    h('div', { class: 'row' }, go('up', 'Monter', at === 0, -1), go('down', 'Descendre', at === size - 1, 1), go('remove', 'Supprimer', size <= least, null)),
    (!most || size < most) && form, path.endsWith('.lines') && size > least && turn(path, at, fr));
}

// The questions you can ask. Each has its own drawing, held out in a ring.
const DRAWINGS = ['signe-parole', 'signe-lettre', 'signe-registre', 'signe-releve', 'signe-main', 'signe-cle', 'ui-carte', 'ui-carnet', 'ui-fiches', 'ui-photo', 'ui-bottes', 'ui-roue', 'ui-thermos', 'chambre-livres-1', 'chambre-livres-2',
  'phare', 'objet-torche', 'objet-lentille', 'objet-billet', 'objet-sifflet', 'objet-flotteur', 'objet-compas', 'objet-cle', 'objet-coquillage', 'objet-plume', 'objet-laine', 'objet-verre', 'objet-lunettes', 'objet-balle', 'vache-brune', 'chien-assis', 'chat-assis',
  'objet-disquette', 'objet-navette', 'objet-gravure', 'objet-taco', 'objet-poule', 'corbeau-pose', 'goeland-pose', ...PEOPLED.map((id) => `portrait-${id}`), 'objet-presse', 'objet-baladeur', 'objet-brownie', 'objet-sable', 'objet-banane', 'objet-avoine', 'objet-coffret', 'objet-oeuf'];
const MOST_ASKS = 6;
const asksOf = (base) => base.split('.').reduce((v, k) => v[k], S.tables).asks ?? [];
function questionForm(base, label, answered, submit) {
  const taken = asksOf(base).map((q) => plain(q.art));
  const group = `dessin-${base}-${answered ? 'r' : 'q'}`;
  const input = (lang) => h('input', { type: 'text', maxLength: 34, lang });
  const area = (lang) => h('textarea', { rows: 2, maxLength: 220, lang });
  const [name, nameEn, reply, replyEn] = [input('fr'), input('en'), area('fr'), area('en')];
  const pictures = h('fieldset', { class: 'pictures' }, h('legend', {}, 'Dessin'), DRAWINGS.filter((a) => !taken.includes(a)).map((a, i) =>
    h('label', { title: a }, h('input', { type: 'radio', name: group, value: a, checked: i === 0, 'aria-label': a }), img(a))));
  const button = h('button', { type: 'button', class: 'main', async onclick() {
    button.disabled = true;
    const value = { art: pictures.querySelector(':checked').value, name: name.value, reply: reply.value };
    const en = answered ? { name: nameEn.value } : { name: nameEn.value, reply: replyEn.value };
    if (!(await submit(value, en))) button.disabled = false;
  } }, answered ? 'En faire une question' : 'Ajouter la question');
  return h('details', { class: 'question' }, h('summary', {}, label),
    field('Ta question, 34 signes au plus', name), field('En anglais', nameEn),
    !answered && [field('Sa réponse', reply), field('En anglais', replyEn)], pictures, button);
}
function newQuestion(base) {
  const n = asksOf(base).length;
  if (READING || n >= MOST_ASKS) return null;
  return questionForm(base, 'Ajouter une question', false, async (value, en) => {
    const before = selected;
    selected = { path: `${base}.asks.${n}.reply`, fr: null };
    const ok = await post('ask', { path: `${base}.asks`, value, en }, 'Question ajoutée');
    if (!ok) selected = before;
    return ok;
  });
}
// A line somebody says anyway becomes the answer to a question
function turn(path, at, fr) {
  const base = path.replace(/\.lines$/, '');
  const n = asksOf(base).length;
  if (n >= MOST_ASKS) return null;
  return questionForm(base, 'En faire la réponse à une question', true, async (value, en) => {
    const before = selected;
    selected = { path: `${base}.asks.${n}.reply`, fr };
    const ok = await post('list', { path, op: 'ask', index: at, was: fr, value, en }, 'La réplique répond à ta question');
    if (!ok) selected = before;
    return ok;
  });
}

/* ---------- The story, day by day ---------- */
function dayOf(id) {
  const { ROUNDS, days, ENDING } = S.tables;
  if (id === 'stay') return { ...ENDING.stay, weather: days.stay.weather };
  if (id === 'ferry') return { title: ENDING.go, body: ENDING.pier };
  return days[id]?.title ? days[id] : ROUNDS[ROUND.indexOf(id)];
}
const gifts = (who, day) => {
  const round = ROUND.indexOf(day);
  if (round < 0) return [];
  const { morning, ...others } = S.tables.GIVEN[round];
  return [others[who], ...morning.filter((g) => GIVER[plain(g)] === who)].filter(Boolean).map(plain);
};
const beatNode = (beat) => h('div', { class: 'beat' },
  h('h4', {}, beat.title), beat.when && h('p', { class: 'cond' }, beat.when),
  beat.lines.map((line) => T(beatLeaf(line), { cond: line.if })));

function cell(who, day) {
  const { PEOPLE, VILLAGERS } = S.tables;
  const { round } = DAYS[day];
  const p = PEOPLE.find((x) => plain(x.id) === who);
  const v = VILLAGERS.find((x) => plain(x.id) === who);
  const own = beats(who, day);
  const out = [];
  const main = ROUND.includes(day);
  const line = (leaf) => h('p', { class: 'quote' }, worded(plain(leaf)));
  if (p && main) {
    if (round === 0) out.push(line(p.greet[0]), h('p', { class: 'covers' }, p.offers.map((b) => img(`livre-${plain(b)}`))), h('p', { class: 'sum' }, 'Trois livres au choix'), p.asks && h('p', { class: 'sum' }, p.asks.map((q) => plain(q.name)).join(' ')));
    if (round === 1) out.push(line(p.winter.ask.at(-1)), h('p', { class: 'sum' }, p.winter.choices.map((c) => plain(c.name)).join(' ou ').replace('. ou ', ' ou ')));
    if (round === 2) out.push(line(p.winter.choices[0].april), h('p', { class: 'sum' }, 'Adieux'));
  } else if (v && main) {
    const { greet, asks } = v.rounds[round];
    if (greet) out.push(line(greet), h('p', { class: 'sum' }, asks.map((q) => plain(q.name)).join(' ')));
    else out.push(h('p', { class: 'absent' }, who === 'una' ? 'Partie' : 'Porte fermée'));
  } else if (!own.length && day !== 'ferry') {
    const again = { thursday: { calum: 'À l’hôpital, avec Ishbel' }, stay: { una: 'Partie' } }[day]?.[who] ?? (v && !v.rounds[round].greet ? 'Porte fermée' : null) ?? (p || (v && day !== 'stay') ? 'Redit ses répliques de la visite d’avant' : '');
    if (again) out.push(h('p', { class: 'absent' }, again));
  }
  for (const b of own) out.push(h('p', { class: 'sum', title: b.when }, b.title));
  for (const g of gifts(who, day)) out.push(h('p', { class: 'gift' }, img(`cadeau-${g}`), plain(S.tables.ROOM[g])));
  return out;
}

function histoire() {
  const ids = Object.keys(DAYS);
  const rows = [...PEOPLED, 'roy'];
  const { NOTES, ENDING } = S.tables;
  const svg = s('svg', { class: 'cords', 'aria-hidden': 'true' });
  const board = h('div', { class: 'board' }, svg, h('div', { class: 'corner' }, h('button', { type: 'button', class: 'subject', onclick: () => $('suites').scrollIntoView() }, `Voir les ${S.scenes.threads.length} suites`)));
  const cells = {};
  const put = (key, node) => { cells[key] = node; board.append(node); };
  for (const id of ids) {
    const d = dayOf(id);
    board.append(h('div', { class: 'day' }, h('h2', {}, DAYS[id].short), h('p', { class: 'cond' }, [DAYS[id].note, WEATHER[plain(d.weather)]].filter(Boolean).join(', ')), N(`jour:${id}`, DAYS[id].short)));
  }
  for (const who of ['toi', 'ishbel']) {
    board.append(h('a', { class: 'who', href: who === 'ishbel' ? '#dialogues/ishbel' : '#textes' }, img(FACE[who]), who === 'toi' ? 'Toi' : nameOf(who)));
    for (const id of ids) {
      const d = dayOf(id);
      const box = h('div', { class: 'cell full' });
      if (who === 'toi') {
        box.append(T(d.title, { cls: 'strong' }), T(d.body) ?? '');
        if (id === 'ferry') box.append(...ENDING.advice.map((a) => T(a.name, { cond: 'conseil au choix' })));
        const page = S.tables.BEACH[ROUND.indexOf(id)];
        if (page) box.append(T(page.body, { cond: 'à la plage' }));
        box.append(...beats('toi', id).map((b) => h('details', {}, h('summary', {}, b.title), beatNode(b))));
      } else {
        if (d.start) box.append(T(d.start, { cond: 'mot du matin' }));
        if (id === 'october') box.append(h('details', {}, h('summary', {}, 'Ses mots au volant'), Object.entries(NOTES.places).map(([k, leaf]) => T(leaf, { cond: plain(place(k)?.printed) }))));
        box.append(...beats('ishbel', id).map((b) => h('details', {}, h('summary', {}, b.title), beatNode(b))));
        if (d.letter) box.append(T(d.letter.body, { cond: `lettre, ${plain(d.letter.title)}` }));
        if (id === 'april') box.append(T(ENDING.offer, { cond: 'puis elle propose les clés' }));
        for (const g of gifts('ishbel', id)) box.append(h('p', { class: 'gift' }, img(`cadeau-${g}`), plain(S.tables.ROOM[g])));
      }
      put(`${who}.${id}`, box);
    }
  }
  for (const who of rows) {
    board.append(h('a', { class: 'who', href: `#dialogues/${who}` }, img(FACE[who]), nameOf(who)));
    for (const id of ids) {
      const inner = cell(who, id);
      put(`${who}.${id}`, inner.length ? h('a', { class: 'cell', href: `#dialogues/${who}/${id}` }, inner) : h('div', { class: 'cell empty' }));
    }
  }

  // The threads: what a choice changes later. Drawn only for the one you point at.
  let held = null;
  function draw(list) {
    svg.replaceChildren();
    for (const node of Object.values(cells)) node.classList.remove('tied');
    const o = board.getBoundingClientRect();
    for (const t of list) {
      const [a, b] = [cells[t.from], cells[t.to]];
      if (!a || !b) continue;
      a.classList.add('tied');
      b.classList.add('tied');
      const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
      const [x1, y1, x2, y2] = [p.right - o.left, p.top + 14 - o.top, q.left - o.left, q.top + 14 - o.top];
      const bend = x2 > x1 + 20 ? (x2 - x1) / 2 : 40;
      svg.append(s('path', { d: `M${x1} ${y1}C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}` }), s('circle', { cx: x2, cy: y2, r: 4 }));
    }
  }
  const { threads } = S.scenes;
  for (const [key, node] of Object.entries(cells)) {
    const mine = threads.filter((t) => t.from === key || t.to === key);
    if (!mine.length) continue;
    node.onpointerenter = () => draw(mine);
    node.onpointerleave = () => draw(held ? [held] : []);
  }
  const strands = h('ol', { class: 'threads' }, threads.map((t) => {
    const [[who, day], [to, later]] = [t.from.split('.'), t.to.split('.')];
    const button = h('button', {
      type: 'button', 'aria-pressed': 'false',
      onpointerenter: () => draw([t]), onpointerleave: () => draw(held ? [held] : []),
      onclick() {
        held = held === t ? null : t;
        for (const b of strands.querySelectorAll('button')) b.ariaPressed = String(held && b === button);
        draw(held ? [held] : []);
        if (held) cells[t.from].scrollIntoView({ block: 'center', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      },
    }, h('strong', {}, t.title), h('small', {}, `${who === 'toi' ? 'Toi' : nameOf(who)}, ${DAYS[day].short}, puis ${to === 'toi' ? 'toi' : nameOf(to)}, ${DAYS[later].short}`), h('span', {}, t.text));
    return h('li', {}, button);
  }));
  return h('div', { class: 'histoire' }, board, h('section', { id: 'suites' }, h('h2', {}, 'Ce qu’un geste change plus tard'), strands));
}

/* ---------- The trees ---------- */
let path = kept('path', {}); // person: { book, favour }
let only = kept('only', false);
let edges = [];
function tree(who) {
  edges = [];
  const box = h('div', { class: `tree${only ? ' only' : ''}` }, s('svg', { class: 'cords', 'aria-hidden': 'true' }));
  const picks = (path[who] ||= {});
  const row = (n, ...nodes) => { const list = nodes.flat().filter(Boolean); if (list.length) box.append(h('div', { class: `level n${n}` }, list)); };
  const node = (id, parents, ...kids) => {
    for (const p of [parents].flat().filter(Boolean)) edges.push([p, id]);
    return h('div', { class: 'node', data: { id } }, kids);
  };
  // One branch of a choice. Picking it dims the others, here and further down.
  const branch = (id, parents, kind, value, picture, ...kids) => {
    const n = node(id, parents, ...kids);
    if (picks[kind] !== undefined) n.classList.toggle('off', picks[kind] !== value);
    if (picture) {
      n.prepend(h('button', { type: 'button', class: 'pick', 'aria-pressed': String(picks[kind] === value), title: 'Suivre ce choix', onclick() {
        if (picks[kind] === value) delete picks[kind];
        else picks[kind] = value;
        keep('path', path);
        render();
      } }, img(picture)));
      n.classList.add('pickable');
    }
    return n;
  };
  const day = (id, ...more) => box.append(h('div', { class: 'stage', id: `${who}-${id}` }, h('h2', {}, DAYS[id].short), h('p', { class: 'cond' }, ...more)));
  const loose = (id, parents, title, cond, items) => items.length > 0 && node(id, parents, h('h4', {}, title), cond && h('p', { class: 'cond' }, cond), items);
  // Your questions, then the lines for whoever stays. base: where they are in story.js
  const talk = (id, parents, base, { asks = [], lines }, cond, ...beside) => {
    const from = asks.length ? asks.map((_, i) => `${id}q${i}`) : parents;
    row(asks.length === 4 ? 2 : 3, asks.map((q, i) => node(`${id}q${i}`, parents, h('div', { class: 'ask' }, img(plain(q.art)), T(q.name, { cls: 'strong' })), T(q.reply, q.after ? { cond: AFTER[plain(q.after)] } : {}))));
    const rest = node(id, from, h('h4', {}, asks.length ? 'Quand il n’y a plus de question' : 'Si tu continues à lui parler'),
      h('p', { class: 'cond' }, ['dans l’ordre, puis on recommence', cond].filter(Boolean).join(', ')), lines.map((l) => T(l)), newQuestion(base));
    row(beside.some(Boolean) ? 2 : 1, rest, beside);
  };
  const beatRow = (list, id, parents) => list.map((b, i) => node(`${id}${i}`, parents, beatNode(b)));
  const ids = (list, id) => list.map((_, i) => `${id}${i}`);

  const card = S.tables.CARDS.find((c) => plain(c.id) === who);
  if (card) {
    box.append(h('details', { class: 'card' }, h('summary', {}, 'Fiche de prêt tenue par Ishbel'), T(card.name), T(card.where) ?? '', T(card.hand),
      h('ol', {}, card.loans.map(([title, date]) => h('li', {}, T(title), T(date))))));
  }
  box.append(N(`perso:${who}`, nameOf(who)));

  const p = S.tables.PEOPLE.find((x) => plain(x.id) === who);
  const v = S.tables.VILLAGERS.find((x) => plain(x.id) === who);
  if (p) {
    const books = p.offers.map(plain);
    const { winter, spring } = p;
    day('october', 'Première tournée');
    row(1, node('greet', null, h('h4', {}, 'Accueil'), p.greet.map((l) => T(l))));
    row(3, books.map((b) => branch(`on-${b}`, 'greet', 'book', b, `livre-${b}`, T(S.tables.BOOKS[b].title, { cls: 'strong' }), T(p.on[b]))));
    const close0 = beats(who, 'october', 'close');
    row(1, beatRow(close0, 'c0', books.map((b) => `on-${b}`)));
    const last0 = close0.length ? ids(close0, 'c0') : books.map((b) => `on-${b}`);
    row(1, node('slip', last0, h('h4', {}, 'Dans le livre rendu'), T(p.slip.title, { cls: 'strong' }), T(p.slip.body)));
    const given = Object.values(path).map((c) => c.book);
    const at = `PEOPLE.${S.tables.PEOPLE.indexOf(p)}`;
    talk('lines', 'slip', at, p, '',
      loose('some', 'slip', 'Seulement dans certaines situations', 'chacune est dite une seule fois, entre deux autres, et plus aucune en avril', p.sometimes.map((l) => T(l.say, { cond: whenOf(plain(l.when)), cls: given.includes(plain(l.when)) ? 'true' : '' }))));
    row(2, beatRow(beats(who, 'october', 'after'), 'a0', null), lostNode(node, who));

    row(1, beatRow(beats(who, 'october', 'errand'), 'errand', null));
    day('january', 'Trois mois plus tard');
    row(1, beatRow(beats(who, 'january', 'swap'), 's1', null));
    row(3, books.map((b) => {
      const n = branch(`back-${b}`, `on-${b}`, 'book', b, null, h('h4', {}, `Rend « ${bookTitle(b)} »`), T(winter.returns[b]));
      return n;
    }));
    row(1, node('ask', books.map((b) => `back-${b}`), h('h4', {}, 'Demande un service'), winter.ask.map((l) => T(l))));
    row(2, winter.choices.map((c, i) => branch(`do-${i}`, 'ask', 'favour', i, plain(c.art), T(c.name, { cls: 'strong' }), T(c.reply), T(c.memory, { by: 'carnet' }))));
    let from = [0, 1].map((i) => `do-${i}`);
    const scene = beats(who, 'january', 'scene');
    if (scene.length) {
      row(1, beatRow(scene, 'scene', from));
      from = ['scene0', 'scene0'];
    }
    const played = [0, 1].map((i) => beats(who, 'january', `branch${i}`)[0]);
    if (played[0]) {
      row(2, played.map((b, i) => branch(`play-${i}`, from[i], 'favour', i, null, beatNode(b))));
      from = ['play-0', 'play-1'];
    }
    const close1 = beats(who, 'january', 'close');
    row(1, beatRow(close1, 'c1', from));
    talk('wlines', close1.length ? ids(close1, 'c1') : from, `${at}.winter`, winter, who === 'calum' ? '' : 'aussi le jour où tu gardes Roy');
    if (who === 'calum') box.append(h('p', { class: 'aside' }, 'Le jour où tu gardes Roy, Calum est à l’hôpital. ', h('a', { href: '#dialogues/roy' }, 'Roy t’attend à la barrière.')));

    day('april', 'Le dernier ferry');
    row(1, beatRow(beats(who, 'april', 'open'), 'o2', null));
    row(2, winter.choices.map((c, i) => branch(`apr-${i}`, from[i] === 'scene0' ? `do-${i}` : from[i], 'favour', i, null, h('h4', {}, `« ${plain(c.name)} »`), T(c.april))));
    const swap2 = beats(who, 'april', 'swap');
    row(2, node('bye', ['apr-0', 'apr-1'], h('h4', {}, 'Adieux'), spring.goodbye.map((l) => T(l))), beatRow(swap2, 's2', null));
    talk('slines', 'bye', `${at}.spring`, spring);
    row(1, beatRow(beats(who, 'april', 'after'), 'a2', 'slines'));
    day('stay', 'Quand les clés sont à toi');
    row(1, beatRow(beats(who, 'stay'), 'st', null));
  } else if (v) {
    if (homeless(who)) box.append(h('p', { class: 'aside' }, `${nameOf(who)} n’a pas encore de maison dans le jeu. Tu peux tout écrire et tout changer ici, le joueur ne verra rien avant. `, h('a', { href: '#carte' }, 'Sa place prévue est sur la carte.')));
    v.rounds.forEach(({ greet, asks, lines }, r) => {
      const id = ROUND[r];
      day(id, greet ? ['Première tournée', 'Après les fêtes', 'Le dernier ferry'][r] : who === 'una' ? 'Elle est partie' : 'Porte fermée ce jour-là');
      const open = beats(who, id, 'open');
      row(1, beatRow(open, `o${r}`, null));
      if (!greet) return;
      row(1, node(`g${r}`, ids(open, `o${r}`), h('h4', {}, 'Accueil'), T(greet)));
      talk(`l${r}`, `g${r}`, `VILLAGERS.${S.tables.VILLAGERS.indexOf(v)}.rounds.${r}`, { asks, lines });
      row(2, beatRow([...beats(who, id, 'errand'), ...beats(who, id, 'after')], `a${r}`, null), r === 0 && lostNode(node, who));
    });
    const stay = beats(who, 'stay');
    if (stay.length) { day('stay', 'Quand les clés sont à toi'); row(1, beatRow(stay, 'st', null)); }
  } else if (who === 'roy') {
    const calum = S.tables.PEOPLE.find((x) => plain(x.id) === 'calum');
    day('january', 'Ce que tu as répondu à Calum');
    row(2, calum.winter.choices.map((c, i) => node(`do-${i}`, null, h('div', { class: 'ask' }, img(plain(c.art)), T(c.name, { cls: 'strong' })), T(c.memory, { by: 'carnet' }))));
    day('thursday', 'Le premier bateau');
    const [gate, pebble, early] = beats('roy', 'thursday');
    row(1, node('gate', ['do-0', 'do-1'], beatNode(gate)));
    row(2, node('early', 'gate', beatNode(early)), node('pebble', 'gate', beatNode(pebble)));
    day('april', 'Ce que Calum en dit');
    row(2, calum.winter.choices.map((c, i) => node(`apr-${i}`, i ? 'pebble' : 'gate', h('h4', {}, i ? 'Le galet est sur le muret' : 'Roy va chercher le manteau'), T(c.april))));
    row(1, beatRow(beats('calum', 'april', 'swap'), 'sw', 'early'));
  } else if (who === 'ishbel') {
    const { ENDING } = S.tables;
    for (const id of ['october', 'january', 'thursday', 'april']) {
      const d = dayOf(id);
      day(id, '');
      const replies = beats('ishbel', id).filter((b) => b.title === 'Sa réponse');
      row(1, beatRow(replies, `r-${id}`, { january: ['write-october'], april: ['write-thursday'] }[id]));
      row(1, node(`start-${id}`, ids(replies, `r-${id}`), h('h4', {}, 'Son mot du matin'), T(d.start)));
      if (!d.letter) continue;
      row(1, beatRow(beats('ishbel', id).filter((b) => !replies.includes(b)), `m-${id}`, `start-${id}`));
      row(1, node(`letter-${id}`, `start-${id}`, h('h4', {}, 'Sa lettre, une fois les visites faites'), T(d.letter.title, { cls: 'strong' }), T(d.letter.body)));
      if (id === 'april') continue;
      row(1, node(`write-${id}`, `letter-${id}`, id === 'october' ? beatNode(beats('toi', id)[0]) : [h('h4', {}, 'Écrire à Ishbel'), h('p', { class: 'cond' }, 'les mêmes choix qu’en octobre')]));
    }
    row(1, node('offer', 'letter-april', h('h4', {}, 'Les clés'), T(ENDING.offer)));
    row(2, branch('keep', 'offer', 'end', 'keys', 'chambre-cles', T(ENDING.keep, { cls: 'strong' }), T(ENDING.stay.title), T(ENDING.stay.body)),
      branch('go', 'offer', 'end', 'ferry', 'objet-billet', T(ENDING.go, { cls: 'strong' }), T(ENDING.pier), ENDING.advice.map((a) => T(a.name, { cond: 'conseil au choix' }))));
  }
  return box;
}
function lostNode(node, who) {
  const lost = S.tables.LOST.find((l) => plain(l.to) === who);
  return lost && node('lost', null, h('h4', {}, plain(lost.name)), h('p', { class: 'cond' }, 'sa réponse quand tu lui rends'), T(lost.reply));
}

function cords(box) {
  const svg = box.querySelector('.cords');
  const o = box.getBoundingClientRect();
  const at = new Map([...box.querySelectorAll('.node')].map((n) => [n.dataset.id, n]));
  svg.replaceChildren(...edges.map(([a, b]) => {
    const [p, q] = [at.get(a), at.get(b)];
    if (!p?.offsetParent || !q?.offsetParent) return null;
    const [r, t] = [p.getBoundingClientRect(), q.getBoundingClientRect()];
    const [x1, y1, x2, y2] = [r.left + r.width / 2 - o.left, r.bottom - o.top, t.left + t.width / 2 - o.left, t.top - o.top];
    const bend = Math.min(60, (y2 - y1) * 0.6);
    return s('path', { d: `M${x1} ${y1}C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`, class: p.classList.contains('off') || q.classList.contains('off') ? 'off' : '' });
  }).filter(Boolean));
}
const watcher = new ResizeObserver(([entry]) => cords(entry.target));

function shelf() {
  const { BOOKS, PAGES, PEOPLE } = S.tables;
  const PARTS = { jacket: 'couverture', left: 'page de gauche', right: 'page de droite', end: 'avant-dernière page', last: 'dernière page', mark: 'au crayon, une fois rendu' };
  return h('div', { class: 'books' }, Object.entries(BOOKS).map(([id, book]) => {
    const reader = PEOPLE.find((p) => p.offers.map(plain).includes(id));
    return h('article', {}, img(`livre-${id}`), h('div', {},
      T(book.title, { cls: 'strong' }), T(book.author),
      Object.entries(PARTS).map(([key, label]) => T(PAGES[id]?.[key], { cond: label })),
      reader && [h('h4', {}, h('a', { href: `#dialogues/${plain(reader.id)}` }, plain(reader.name))), T(reader.on[id], { cond: 'le reçoit' }), T(reader.winter.returns[id], { cond: 'le rend' })]));
  }));
}

function dialogues(who = kept('who', 'iain'), day) {
  const list = [...PEOPLED, 'roy', 'ishbel', 'livres'];
  if (!list.includes(who)) who = 'iain';
  keep('who', who);
  if (selected?.profile && selected.profile !== who) {
    selected = S.profiles?.[who] ? { profile: who } : null;
    $('panel').scrollTop = 0;
  }
  const picked = path[who] && Object.keys(path[who]).length > 0;
  const bar = h('div', { class: 'people' }, list.map((id) => h('a', { href: `#dialogues/${id}`, 'aria-current': id === who ? 'page' : null }, img(FACE[id] ?? 'chambre-livres-1'), nameOf(id))),
    who !== 'livres' && h('div', { class: 'row' },
      S.profiles?.[who] && h('button', { id: 'profile', type: 'button', 'aria-controls': 'panel', onclick() {
        if (selected?.profile) return close();
        selected = { profile: who };
        panel();
        $('panel').scrollTop = 0;
        $('panel').querySelector('button').focus();
      } }, 'Fiche personnage'),
      h('label', {}, h('input', { type: 'checkbox', checked: only, onchange(e) { only = e.target.checked; keep('only', only); render(); } }), 'Cacher les autres branches'),
      h('button', { type: 'button', disabled: !picked, onclick() { path[who] = {}; keep('path', path); render(); } }, 'Oublier mes choix')));
  if (who === 'livres') return h('div', {}, bar, shelf());
  const box = tree(who);
  watcher.disconnect();
  watcher.observe(box);
  if (day) goTo = `${who}-${day}`;
  return h('div', {}, bar, box);
}
let goTo = null;

/* ---------- The map ---------- */
const VIEW = { u: 60, v: 95, w: 840, h: 530 }; // the sheet of src/ui/map.js
const KINDS = { gens: 'Les gens', portes: 'Où l’on entre', gestes: 'Événements', lectures: 'À lire et à regarder', trouvailles: 'Trouvailles', pensees: 'Pensées', perdus: 'Objets perdus', pistes: 'Pistes, hors du jeu', fermees: 'Portes fermées' };
let roads;
let relief; // kept from one drawing of the map to the next, or it would blink
let framed; // the place the sheet was last centred on
let sight = { ...VIEW };
let hiddenKinds = kept('cachees', ['fermees']);
let mapDay = 'october';

function things() {
  const { FINDS, HUTS, LOST, LOOKS, SIGHTS, INSIDE, KNOCKS, PEOPLE, VILLAGERS } = S.tables;
  const at = S.positions;
  const { round } = DAYS[mapDay];
  const out = [];
  const add = (kind, id, map, picture, title, items, more) => map && out.push({ kind, id: `${kind}-${id}`, map, picture, title, items: items.filter(Boolean), ...more });
  for (const p of PEOPLE) {
    const id = plain(p.id);
    if (id === 'calum' && mapDay === 'thursday') continue;
    const map = id === 'iain' && mapDay === 'january' ? at.doors.attente : at.people[id];
    add('gens', id, map, `portrait-${id}`, plain(p.name), [{ october: p.greet[0], january: p.winter.ask[0], thursday: p.winter.lines[0], april: p.spring.goodbye.at(-1) }[mapDay]].map((l) => T(l)), { href: `#dialogues/${id}/${mapDay}` });
  }
  for (const v of VILLAGERS) {
    const id = plain(v.id);
    if (v.rounds[round].greet) add('gens', id, at.homes[id] ?? at.doors[{ una: 'allume', catriona: 'attente', hector: 'epicerie', agnes: 'gravure', murdo: 'tissage', rhona: 'baie', donnie: 'cafe' }[id]], `portrait-${id}`, plain(v.name), [T(ROUND.includes(mapDay) ? v.rounds[round].greet : v.rounds[round].lines[0])], { href: `#dialogues/${id}/${mapDay}`, pending: homeless(id) });
  }
  if (mapDay === 'thursday') add('gens', 'roy', at.people.calum, 'chien-face', 'Roy', beats('roy', 'thursday').slice(0, 1).map(beatNode), { href: '#dialogues/roy' });
  for (const [id, room] of Object.entries(INSIDE)) {
    add('portes', id, at.doors[id], 'signe-cle', plain(room.enter), [room.shut && T(room.shut, { cond: id === 'cafe' ? 'en janvier, quand Donnie est à Inverness' : 'avant le premier prêt' }), ...Object.values(room.what).map((list) => T(list.length === 1 ? list[0] : list[round] === undefined ? list.at(-1) : list[round]))], { href: `#interieurs/${id}` });
  }
  for (const beat of S.scenes.beats) {
    if (beat.place && beat.day === mapDay) add('gestes', beat.title, { bureau: at.phone, vaches: at.beach }[beat.place] ?? (beat.title === 'Monter à bord' ? at.gangway : place(beat.place).map), 'signe-parole', `${beat.who === 'toi' ? '' : `${nameOf(beat.who)}, `}${beat.title}`, [beatNode(beat)]);
  }
  for (const l of SIGHTS) add('lectures', plain(l.id), at.landmarks[plain(l.id)], 'signe-lettre', plain(l.title), [T(l.title, { cls: 'strong' }), T(l.body)]);
  for (const [id, leaf] of Object.entries(LOOKS)) add('lectures', id, at.looks[id], 'signe-main', id, [T(leaf)]);
  for (const [id, rounds] of Object.entries(HUTS)) add('lectures', `armoire-${id}`, at.huts[id], 'objet-coffret', 'Armoire à gâteaux', [T(rounds[round].see), ...rounds[round].cakes.map((c) => T(c.text, { cond: `si tu prends : ${plain(c.name).toLowerCase()}` }))]);
  for (const f of FINDS) add('trouvailles', plain(f.id), f.map, `objet-${plain(f.id)}`, plain(f.name), [T(f.name, { cls: 'strong' }), T(f.text)], { find: plain(f.id) });
  for (const l of LOST) add('perdus', plain(l.id), at.lost[plain(l.id)], `objet-${plain(l.id)}`, plain(l.name), [T(l.found), T(l.reply, { cond: `quand tu le rends à ${nameOf(plain(l.to))}` })]);
  for (const p of points()) {
    const { value } = p;
    const kind = !p.game ? 'pistes' : { pensee: 'pensees', carte: 'trouvailles' }[value.kind] ?? 'lectures';
    add(kind, `point-${p.id}`, value.map, pictureOf(value), value.name || 'Nouveau point', [pointCard(p)], { point: p.id, small: !value.art });
  }
  at.knocks.forEach((map, i) => add('fermees', i, map, 'signe-main', 'Porte fermée', [T(KNOCKS[i % KNOCKS.length])]));
  return out;
}
const nearestPlace = ([u, v]) => S.tables.PLACES.map((p) => [Math.hypot(p.map[0] - u, p.map[1] - v), plain(p.id)]).sort((a, b) => a[0] - b[0])[0][1];

function carte(here) {
  if (here !== framed) {
    const p = here && place(here);
    sight = p ? { u: p.map[0] - 55, v: p.map[1] - 35, w: 110, h: 70 } : { ...VIEW };
    framed = here;
  }
  const all = things();
  const shown = all.filter((t) => !hiddenKinds.includes(t.kind) || (t.point !== undefined && t.point === selected?.point));
  const svg = s('svg', { class: 'island', preserveAspectRatio: 'xMidYMid meet', role: 'application', 'aria-label': 'Carte de Lossay, à déplacer et à agrandir' });
  const line = (pts) => pts.map(([x, z], i) => `${i ? 'L' : 'M'}${(x / 5 + 480).toFixed(1)} ${(z / 5 + 360).toFixed(1)}`).join('');
  relief ??= s('image', { href: art('ui-ile'), x: VIEW.u, y: VIEW.v, width: VIEW.w, height: VIEW.h, preserveAspectRatio: 'none' });
  svg.append(relief,
    s('path', { class: 'trail', d: roads.paths.map(line).join('') }), s('path', { class: 'road', d: roads.runs.map((run) => line(run.map((i) => [roads.x[i], roads.z[i]]))).join('') }));
  const lit = selected?.point !== undefined && points().find((p) => p.id === selected.point)?.value;
  if (lit?.map && lit.kind === 'pensee') svg.append(s('circle', { class: 'reach', cx: lit.map[0], cy: lit.map[1], r: lit.reach / 5 }));
  const pinned = [];
  const pin = (map, build, cls, props = {}) => {
    const g = s('g', { class: cls, tabindex: 0, role: 'button', ...props }, build);
    pinned.push([g, map]);
    svg.append(g);
    return g;
  };
  const picture = (name, r) => [s('circle', { r }), s('image', { href: art(name), x: -r * 0.8, y: -r * 0.8, width: r * 1.6, height: r * 1.6 })];
  const act = (g, run) => { g.onclick = run; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } }; };
  const list = h('div', { class: 'list' });
  for (const t of shown) {
    const g = pin(t.map, picture(t.picture, { gens: 17, fermees: 9 }[t.kind] ?? (t.kind === 'lectures' || t.small ? 9 : 12)), `pin ${t.kind}${t.pending ? ' pending' : ''}${t.point !== undefined && t.point === selected?.point ? ' chosen' : ''}`, { 'aria-label': t.title, 'data-id': t.id });
    g.append(s('title', {}, t.title));
    const open = () => {
      if (t.point !== undefined) return openPoint(t.point);
      const id = nearestPlace(t.map);
      if (here !== id) { point = t.id; return go(id); }
      show(t.id);
    };
    act(g, open);
    if ((t.find || t.point !== undefined) && !READING) {
      g.classList.add('free');
      g.onpointerdown = (e) => {
        e.stopPropagation();
        g.setPointerCapture(e.pointerId);
        let to = null;
        const [x0, y0] = [e.clientX, e.clientY];
        g.onpointermove = (m) => {
          if (!to && Math.hypot(m.clientX - x0, m.clientY - y0) < 5) return;
          const spot = new DOMPoint(m.clientX, m.clientY).matrixTransform(svg.getScreenCTM().inverse());
          to = [spot.x, spot.y];
          g.setAttribute('transform', `translate(${spot.x} ${spot.y}) scale(${1 / svg.getScreenCTM().a})`);
        };
        g.onpointerup = g.onpointercancel = (u) => {
          g.onpointermove = g.onpointerup = g.onpointercancel = null;
          if (!to) return;
          g.addEventListener('click', (c) => c.stopImmediatePropagation(), { capture: true, once: true });
          if (u.type !== 'pointerup') return frame();
          const draft = drafts.get(`point:${t.point}`);
          if (draft) { draft.value.map = to; render(); } else post('move', { id: t.find ?? t.point, map: to }, `${t.title} change de place`);
        };
      };
    }
  }
  for (const p of S.tables.PLACES) {
    const id = plain(p.id);
    const [dx, dy, anchor] = p.tag;
    const g = pin(p.map, [s('text', { x: dx * 1.3, y: dy * 1.3 + 5, 'text-anchor': { left: 'start', right: 'end', center: 'middle' }[plain(anchor)] }, plain(p.local))], `spot${here === id ? ' here' : ''}`, { 'aria-label': plain(p.local) });
    act(g, () => go(id));
  }
  function show(id) {
    for (const node of [...svg.querySelectorAll('.pin'), ...list.querySelectorAll('section')]) node.classList.toggle('lit', node.dataset.id === id);
    list.querySelector('section.lit')?.scrollIntoView({ block: 'nearest' });
  }
  function frame() {
    svg.setAttribute('viewBox', `${sight.u} ${sight.v} ${sight.w} ${sight.h}`);
    const k = 1 / (svg.getScreenCTM()?.a || 1);
    // Things that stand on the same ground are fanned out, so that each can be reached
    const taken = [];
    for (const [g, [u, v]] of pinned) {
      let [x, y] = [u, v];
      if (g.classList.contains('pin')) {
        for (let i = 1; i < 60 && taken.some(([a, b]) => Math.hypot(a - x, b - y) < 24 * k); i++) [x, y] = [u + Math.cos(i * 2.4) * 7 * Math.sqrt(i) * k, v + Math.sin(i * 2.4) * 7 * Math.sqrt(i) * k];
        taken.push([x, y]);
      }
      g.setAttribute('transform', `translate(${x} ${y}) scale(${k})`);
    }
  }
  function zoom(f, u = sight.u + sight.w / 2, v = sight.v + sight.h / 2) {
    const w = Math.min(VIEW.w * 1.1, Math.max(40, sight.w * f));
    const r = w / sight.w;
    sight = { u: u - (u - sight.u) * r, v: v - (v - sight.v) * r, w, h: sight.h * r };
    frame();
  }
  svg.addEventListener('wheel', (e) => {
    e.preventDefault();
    const spot = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    zoom(Math.exp(e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)), spot.x, spot.y);
  }, { passive: false });
  svg.onpointerdown = (e) => {
    if (e.target.closest('.pin, .spot')) return;
    svg.setPointerCapture(e.pointerId);
    let last = [e.clientX, e.clientY];
    const first = last;
    let dragged = false;
    svg.onpointermove = (m) => {
      dragged ||= Math.hypot(m.clientX - first[0], m.clientY - first[1]) > 4;
      if (!dragged) return;
      const k = 1 / svg.getScreenCTM().a;
      sight = { ...sight, u: sight.u - (m.clientX - last[0]) * k, v: sight.v - (m.clientY - last[1]) * k };
      last = [m.clientX, m.clientY];
      frame();
    };
    svg.onpointerup = svg.onpointercancel = (u) => {
      svg.onpointermove = svg.onpointerup = svg.onpointercancel = null;
      const fresh = selected?.point === '' && drafts.get('point:'); // a new point goes where you click
      if (dragged || !fresh || u.type !== 'pointerup') return;
      const spot = new DOMPoint(u.clientX, u.clientY).matrixTransform(svg.getScreenCTM().inverse());
      fresh.value.map = [spot.x, spot.y];
      render();
    };
  };
  function go(id) {
    framed = null; // centred again, even if it is the same place
    if (location.hash === `#carte/${id}`) render();
    else location.hash = `carte/${id}`;
  }

  if (here) {
    const p = place(here);
    const saying = texts.filter((t) => t.leaf.fr.includes(`{${here}}`));
    list.append(h('a', { href: '#carte' }, 'Toute l’île'), h('h2', { class: 'local' }, plain(p.local)), N(`lieu:${here}`, plain(p.local)),
      h('div', { class: 'pair' }, T(p.printed, { cond: 'sur la carte' }), T(p.local, { cond: 'pour les gens d’ici' })),
      h('h3', {}, 'Qui t’apprend ce nom'), ...saying.map((t) => T(t.leaf, { cond: `${nameOf(t.who)}, ${t.where}` })), saying.length ? '' : h('p', { class: 'cond' }, 'Personne ne le dit encore.'));
    const mine = shown.filter((t) => nearestPlace(t.map) === here);
    for (const [kind, label] of Object.entries(KINDS)) {
      const some = mine.filter((t) => t.kind === kind);
      if (some.length) list.append(h('h3', {}, label), ...some.map((t) => h('section', { data: { id: t.id }, onpointerenter: () => show(t.id) }, (t.href || (kind !== 'lectures' && t.point === undefined)) && h('h4', {}, t.href ? h('a', { href: t.href }, t.title) : t.title), t.items)));
    }
  } else {
    list.append(h('h2', {}, 'Lossay'), h('ul', { class: 'places' }, S.tables.PLACES.map((p) => {
      const id = plain(p.id);
      const n = shown.filter((t) => nearestPlace(t.map) === id).length;
      return h('li', {}, h('button', { type: 'button', onclick: () => go(id) }, h('span', { class: 'local' }, plain(p.local)), h('small', {}, `${plain(p.printed)}, ${n || 'rien'}${n ? (n > 1 ? ' choses' : ' chose') : ''}`)));
    })), h('p', { class: 'cond' }, 'Les trouvailles, les pensées et tes points se déplacent en les faisant glisser. Le jeu les pose ensuite sur le sol praticable le plus proche.'));
    const free = points().filter((p) => !p.value.map && !hiddenKinds.includes(p.game ? 'pensees' : 'pistes'));
    if (free.length) list.append(h('h3', {}, 'Pensées qui viennent partout'), ...free.map((p) => h('section', {}, pointCard(p))));
  }
  const bar = h('div', { class: 'bar' },
    !READING && h('button', { type: 'button', class: 'main', onclick: () => newPoint({ map: [sight.u + sight.w / 2, sight.v + sight.h / 2] }) }, 'Ajouter un point'),
    h('select', { 'aria-label': 'Jour', onchange(e) { mapDay = e.target.value; render(); } }, Object.entries(DAYS).map(([id, d]) => h('option', { value: id, selected: id === mapDay }, d.short))),
    Object.entries(KINDS).map(([kind, label]) => h('label', {}, h('input', { type: 'checkbox', checked: !hiddenKinds.includes(kind), onchange(e) {
      hiddenKinds = e.target.checked ? hiddenKinds.filter((k) => k !== kind) : [...hiddenKinds, kind];
      keep('cachees', hiddenKinds);
      render();
    } }), label)));
  const box = h('div', { class: 'carte' }, bar, h('div', { class: 'sheet' }, svg, h('div', { class: 'zoom' },
    h('button', { type: 'button', 'aria-label': 'Agrandir', onclick: () => zoom(0.6) }, '+'), h('button', { type: 'button', 'aria-label': 'Réduire', onclick: () => zoom(1 / 0.6) }, '−'))), list);
  after = () => {
    new ResizeObserver(frame).observe(svg);
    frame();
    if (point) show(point);
    point = null;
  };
  return box;
}
let after = null;
let point = null;

/* ---------- The points you add yourself ---------- */
const POINT = {
  pensee: ['Pensée', 'Elle te vient en marchant, au-dessus de ta tête.'],
  regard: ['Point d’intérêt', 'C’est déjà dans le paysage. On s’approche, on regarde, un texte s’affiche.'],
  objet: ['Objet', 'Un dessin posé là. On s’approche, on regarde, un texte s’affiche.'],
  carte: ['Carte', 'Un dessin à ramasser. Il devient une carte dans le carnet et reste marqué sur la carte de l’île.'],
};
const MOMENT = {
  golden: 'par beau temps', mist: 'dans la brume', rain: 'sous la pluie', dusk: 'à la tombée du jour', night: 'la nuit',
  summit: 'en haut d’une montagne', water: 'les bottes dans l’eau', still: 'quand tu t’arrêtes de marcher', seat: 'quand tu es assis au sol',
  mouton: 'près d’un mouton', vache: 'près d’une vache', lapin: 'près d’un lapin', macareux: 'près d’un macareux', goeland: 'près d’un goéland', corbeau: 'près d’un corbeau',
  huitrier: 'près d’un huîtrier', becasseau: 'près des bécasseaux', crabe: 'près d’un crabe', phoque: 'près d’un phoque', loutre: 'près de la loutre',
};
const SEASON = ['en automne', 'en hiver', 'au printemps'];
const USUAL = { reach: 25, size: 0.8, family: 'lande' }; // the server only writes those the point needs
const pictureOf = (p) => (['objet', 'carte'].includes(p.kind) && p.art) || { pensee: 'marcheur-face', regard: 'signe-main' }[p.kind] || 'ui-croquis';

// { id, game, was, saved, value }. value: what the page shows, with what you have not saved yet
function points() {
  const words = ({ name, text }) => ({ name: plain(name), text: plain(text) });
  const all = [
    ...S.tables.POINTS.map((p) => {
      const value = Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v?.path ? plain(v) : v]));
      return { id: value.id, game: true, value: { ...value, en: { name: p.name.en ?? '', text: p.text.en ?? '' } } };
    }),
    ...(S.pistes ?? []).map((p) => ({ id: p.id, game: false, value: { ...p, en: { name: '', text: '', ...p.en } } })),
  ].map((p) => {
    const saved = { ...USUAL, ...p.value };
    return { ...p, was: words(saved), saved, value: drafts.get(`point:${p.id}`)?.value ?? saved };
  });
  const fresh = drafts.get('point:');
  return fresh ? [...all, { id: '', game: false, value: fresh.value }] : all;
}
const conditions = (p) => (p.kind === 'pensee' ? [p.map ? '' : 'partout', MOMENT[p.when], SEASON[p.round]].filter(Boolean).join(', ') : '');
function pointCard({ id, game, value }) {
  const note = S.notes[value.text];
  return h('button', { type: 'button', class: `text piece${game ? '' : ' idea'}`, onclick: () => openPoint(id) }, img(pictureOf(value)),
    h('span', {}, h('b', {}, value.name || 'Nouveau point'), h('small', {}, [POINT[value.kind][0], conditions(value)].filter(Boolean).join(', ')), value.text),
    (note?.state || note?.note || drafts.has(`point:${id}`)) && h('i', { class: `flag ${drafts.has(`point:${id}`) ? 'draft' : note.state ?? 'noted'}`, title: note?.note || 'Brouillon non enregistré' }));
}
function openPoint(id) {
  selected = { point: id };
  const { map } = points().find((p) => p.id === id)?.value ?? {};
  // Brought back into sight if it is outside the sheet
  if (map && (map[0] < sight.u || map[0] > sight.u + sight.w || map[1] < sight.v || map[1] > sight.v + sight.h)) sight = { ...sight, u: map[0] - sight.w / 2, v: map[1] - sight.h / 2 };
  if (/^#carte/.test(location.hash)) return render();
  location.hash = 'carte';
}
function newPoint(more) {
  if (!drafts.has('point:')) drafts.set('point:', { value: { ...USUAL, kind: 'regard', name: '', text: '', en: { name: '', text: '' }, map: [VIEW.u + VIEW.w / 2, VIEW.v + VIEW.h / 2] } });
  Object.assign(drafts.get('point:').value, more);
  openPoint('');
}

// What the player will see
function preview({ kind, name, text, art: drawing, family }) {
  if (kind === 'carte') {
    const card = h('article', { class: `card ${family}` }, h('div', { class: 'picture' }, drawing && img(drawing)), h('h3', {}, name || 'Son nom'), h('p', {}, text || 'Son texte'), h('footer', {}, plain(S.tables.FAMILIES[family])));
    card.querySelector('.picture').style.backgroundImage = `url("${art(`fond-${family}`)}")`;
    card.style.setProperty('--size', Math.min(8, Math.sqrt(4800 / Math.max(1, text.length))).toFixed(2));
    return card;
  }
  return h('div', { class: `scene ${kind}` }, h('p', {}, text || 'Son texte'), kind === 'objet' && drawing && img(drawing), kind === 'pensee' && img('marcheur-dos'));
}

function pointPanel(box, id, shut) {
  const it = points().find((p) => p.id === id);
  if (!it) { selected = null; return fill(); }
  const { was, game } = it;
  const key = `point:${id}`;
  const value = structuredClone(it.value);
  const title = game ? 'Dans le jeu' : id ? 'Piste, hors du jeu' : 'Nouveau point';
  if (READING) {
    return box.replaceChildren(h('header', {}, h('h2', {}, value.name, h('small', {}, [POINT[value.kind][0], conditions(value)].filter(Boolean).join(', '))), shut), preview(value), h('p', {}, value.text));
  }
  const show = h('div', { class: 'preview' });
  const list = h('ul', { class: 'faults' });
  const count = h('small', { class: 'count' });
  const row = h('div', { class: 'row' });
  function changed(again) {
    if (id && JSON.stringify(value) === JSON.stringify(it.saved)) drafts.delete(key);
    else drafts.set(key, { value });
    show.replaceChildren(preview(value));
    count.textContent = `${value.text.length} / 150`;
    count.classList.toggle('bad', value.text.length > 150);
    list.replaceChildren(...(value.text ? faults({ limit: 150, who: 'toi', leaf: { path: '' } }, value.text, value.en.text) : []).map((text) => h('li', {}, text)));
    const dirty = drafts.has(key);
    const drawn = !['objet', 'carte'].includes(value.kind) || value.art;
    const button = (label, toGame, main, disabled) => h('button', { type: 'button', class: main ? 'main' : '', disabled: disabled || !value.name.trim() || !drawn || (toGame && !value.text.trim()), onclick: () => store(value, toGame) }, label);
    row.replaceChildren(...[
      game ? button('Enregistrer', true, true, !dirty) : button('Mettre dans le jeu', true, true),
      game ? button('Sortir du jeu', false) : button(id ? 'Enregistrer la piste' : 'Garder comme piste', false, false, !!id && !dirty),
      id && h('button', { type: 'button', onclick: () => store(null, game) }, 'Supprimer'),
      !id && h('button', { type: 'button', onclick() { drafts.delete(key); selected = null; render(); } }, 'Abandonner'),
    ].filter(Boolean));
    if (again) render();
  }
  async function store(next, toGame) {
    const kind = next?.kind;
    const body = { id, was, game: toGame, value: next && { ...next, map: kind === 'pensee' && !next.map ? null : next.map } };
    const draft = drafts.get(key);
    drafts.delete(key);
    selected = null;
    if (await post('point', body, !next ? 'Supprimé, "Annuler" le ramène' : toGame ? 'Dans le jeu' : 'Gardé comme piste, hors du jeu')) {
      if (next) selected = { point: S.made };
    } else {
      if (draft) drafts.set(key, draft);
      selected = { point: id };
    }
    render();
  }
  const input = (get, set, props = {}) => {
    const node = h(props.rows ? 'textarea' : 'input', { ...(!props.rows && { type: 'text' }), ...props, value: get() ?? '', oninput() { set(node.value); changed(); } });
    return node;
  };
  const pick = (options, now, set) => h('select', { onchange(e) { set(e.target.value); changed(true); } }, options.map(([v, label]) => h('option', { value: v, selected: String(now ?? '') === v }, label)));
  const kinds = h('fieldset', { class: 'choices' }, h('legend', {}, 'Ce que c’est'), Object.entries(POINT).map(([kind, [label]]) =>
    h('label', {}, h('input', { type: 'radio', name: 'kind', value: kind, checked: value.kind === kind, onchange() { value.kind = kind; value.map ??= [sight.u + sight.w / 2, sight.v + sight.h / 2]; changed(true); } }), label)));
  const thought = value.kind === 'pensee';
  const drawn = value.kind === 'objet' || value.kind === 'carte';
  const near = value.map && plain(place(nearestPlace(value.map)).local);
  box.replaceChildren(...[
    h('header', {}, h('h2', {}, value.name || 'Nouveau point', h('small', {}, title)), shut),
    h('section', {}, kinds, h('p', { class: 'cond' }, POINT[value.kind][1]),
      field(value.kind === 'carte' ? 'Nom sur la carte' : 'Ce qu’on y trouve, pour toi', input(() => value.name, (v) => (value.name = v), { lang: 'fr', maxLength: 60 })),
      field(h('span', { class: 'head' }, 'Ce que tu lis', count), input(() => value.text, (v) => (value.text = v), { rows: 4, lang: 'fr' })),
      h('details', {}, h('summary', {}, 'En anglais'), value.kind === 'carte' && field('Nom', input(() => value.en.name, (v) => (value.en.name = v), { lang: 'en' })), field('Texte', input(() => value.en.text, (v) => (value.en.text = v), { rows: 3, lang: 'en' }))),
      list),
    drawn && h('section', {}, h('div', { class: 'chosen-drawing' }, value.art ? img(value.art) : h('span', {}), h('div', {}, h('p', {}, value.art ?? 'Pas encore de dessin'),
      h('button', { type: 'button', onclick: () => pickDrawing((name) => { value.art = name; changed(true); }) }, value.art ? 'Changer de dessin' : 'Choisir un dessin'))),
    value.kind === 'carte' ? field('Famille', pick(Object.entries(S.tables.FAMILIES).map(([k, l]) => [k, plain(l)]), value.family, (v) => (value.family = v)))
      : field('Hauteur en mètres. Toi, tu fais 1,80.', input(() => value.size, (v) => (value.size = +v), { type: 'number', min: 0.1, max: 8, step: 0.1 }))),
    h('section', {},
      thought && field('Où', pick([['ici', 'à cet endroit'], ['partout', 'n’importe où sur l’île']], value.map ? 'ici' : 'partout', (v) => (v === 'ici' ? (value.map = [sight.u + sight.w / 2, sight.v + sight.h / 2]) : delete value.map))),
      value.map && h('p', { class: 'cond' }, `Lieu le plus proche, ${near}. `, id ? 'Fais glisser le point pour le déplacer.' : 'Clique sur la carte pour le placer.'),
      thought && value.map && field('Distance où elle vient, en mètres', input(() => value.reach, (v) => { value.reach = +v; document.querySelector('.reach')?.setAttribute('r', +v / 5); }, { type: 'number', min: 5, max: 150, step: 5 })),
      thought && field('Quand', pick([['', 'à tout moment'], ...S.tables.WHENS.map((w) => [plain(w), MOMENT[plain(w)] ?? plain(w)])], value.when, (v) => (v ? (value.when = v) : delete value.when))),
      thought && field('Saison', pick([['', 'toute l’année'], ...SEASON.map((l, i) => [String(i), l])], value.round, (v) => (v ? (value.round = +v) : delete value.round)))),
    h('section', {}, h('h3', {}, 'Dans le jeu'), show),
    h('section', { class: 'last' }, row),
    id && value.text && opinion(was.text),
  ].filter(Boolean));
  changed();
}

/* ---------- Every drawing of the game ---------- */
const CHESTS = [
  ['Objets', /^(objet|cadeau|livre|signe|gravure)-/],
  ['Animaux', /^(mouton|vache|chien|chat|poule|goeland|corbeau|macareux|huitrier|becasseau|crabe|phoque|loutre|lapin|vol)/],
  ['Plantes', /^(ajonc|ajonc-fleuri|aubepine|bruyere|epicea|fougere|herbe|linaigrette|mousse|ombelle|oyat|pre|ronce|roseaux|sorbier|varech|champignon)$/],
  ['Décor', /^(barriere|casier|maison|mur|panneau|phare|linge|rideau|store|ombre|fond)/],
  ['Les gens', /^(portrait|iain|calum|effie|una|catriona|hector|agnes|murdo|rhona|donnie|marcheur)/],
  ['Le fourgon', /^(van|chambre|carte)-/],
  ['Papier et interface', /./],
];
// The poses of one figure stay together: mouton-broute-2 goes with mouton
function gallery(run, q = '') {
  const names = new Set(S.arts);
  const chests = CHESTS.map(([label]) => [label, new Map()]);
  for (const name of S.arts) {
    const parts = name.split('-');
    const base = parts.map((_, i) => parts.slice(0, i + 1).join('-')).find((b) => names.has(b));
    const [, figures] = chests[CHESTS.findIndex(([, re]) => re.test(name))];
    if (!fold(name).includes(fold(q))) continue;
    if (!figures.has(base)) figures.set(base, []);
    figures.get(base).push(name);
  }
  const tile = (name, extra) => h('button', { type: 'button', class: 'tile', onclick: () => run(name) }, img(name), h('span', {}, name), extra);
  const found = chests.filter(([, figures]) => figures.size);
  return found.length ? found.map(([label, figures]) => h('section', {}, h('h2', {}, label), h('div', { class: 'tiles' }, [...figures].map(([base, poses]) =>
    poses.length === 1 ? tile(poses[0]) : h('details', { class: 'poses', open: !!q }, h('summary', {}, img(poses.includes(base) ? base : poses[0]), h('span', {}, base, h('small', {}, `${poses.length} dessins`))), h('div', { class: 'tiles' }, poses.map((p) => tile(p)))))))) : [h('p', { class: 'cond' }, 'Aucun dessin ne porte ce nom.')];
}
let artQuery = '';
function shelfOf(run) {
  const box = h('div', { class: 'gallery' });
  const fillIt = () => box.replaceChildren(...gallery(run, artQuery.trim()));
  const search = h('input', { type: 'search', value: artQuery, placeholder: 'mouton, objet, lampe', 'aria-label': 'Chercher un dessin', oninput() { artQuery = search.value; fillIt(); } });
  fillIt();
  return [search, box];
}
function dessins() {
  const [search, box] = shelfOf((name) => { selected = { drawing: name }; panel(); });
  return h('div', { class: 'dessins' }, h('div', { class: 'bar' }, search, h('span', {}, `${S.arts.length} dessins`), h('small', {}, 'Les bâtiments, les rochers et ce qui traîne sur la jetée sont en 3D et n’apparaissent pas ici.')), box);
}
function pickDrawing(done) {
  const dialog = $('drawings');
  const [search, box] = shelfOf((name) => { dialog.close(); done(name); });
  dialog.replaceChildren(h('header', {}, h('h2', {}, 'Choisir un dessin'), search, h('button', { type: 'button', class: 'shut', 'aria-label': 'Fermer', onclick: () => dialog.close() }, '×')), box);
  dialog.showModal();
}
function drawingPanel(name, shut) {
  const { FINDS, LOST } = S.tables;
  const uses = [
    ...FINDS.filter((f) => `objet-${plain(f.id)}` === name).map((f) => `la trouvaille « ${plain(f.name)} »`),
    ...LOST.filter((f) => `objet-${plain(f.id)}` === name).map((f) => `l’objet perdu « ${plain(f.name)} »`),
    ...Object.entries(S.rooms).flatMap(([id, r]) => r.things.filter((t) => t.art === name).map((t) => `l’intérieur « ${ROOMS[id]} », ${t.name}`)),
    ...points().filter((p) => p.value.art === name).map((p) => `${p.game ? 'le point' : 'la piste'} « ${p.value.name} »`),
    ...[...leaves(S.tables)].filter((l) => /\.art$/.test(l.path) && l.fr === name && !l.path.startsWith('POINTS')).map((l) => {
      const near = l.path.split('.').slice(0, -1).reduce((v, k) => v?.[k], S.tables);
      return `la réponse « ${plain(near?.name)} »`;
    }),
  ];
  return [h('header', {}, h('h2', {}, name), shut), h('div', { class: 'big' }, img(name)),
    uses.length ? h('section', {}, h('h3', {}, 'Où il sert'), h('ul', {}, uses.map((u) => h('li', {}, u.replace(/^./, (c) => c.toUpperCase()))))) : '',
    !READING && h('section', {}, h('div', { class: 'row' }, h('button', { type: 'button', class: 'main', onclick: () => newPoint({ kind: 'objet', art: name }) }, 'Le poser sur la carte'))),
    h('p', { class: 'file' }, `src/art/${name}.webp`)].filter(Boolean);
}

/* ---------- Who speaks of whom ---------- */
const NAMED = {
  iain: /\bIain\b/, calum: /\bCalum\b/, effie: /\bEffie\b/, una: /\bUna\b/, catriona: /\bCatriona\b/, hector: /\bHector\b/, rhona: /\bRhona\b/, murdo: /\bMurdo\b/, agnes: /\bAgnes\b/, donnie: /\bDonnie\b/, eilidh: /\bEilidh\b/, ishbel: /\bIshbel\b/, roy: /\bRoy\b|\b[Ll]e chien\b|\bdu chien\b|\bau chien\b/,
  mari: /\b[Mm]on mari\b/, famille: /\b(ma fille|la petite|mon père|ma sœur|ma grand-mère|[sS]a fille)(?![\p{L}])/iu, gardien: /\b[Gg]ardien\b(?! de phare)/, voisin: /\bVoisin\b|\{voisin\}/, seonaid: /Seònaid|SEÒNAID/,
};
const OTHERS = { mari: 'Le mari d’Effie', famille: 'La famille d’Iain', gardien: 'Le gardien', voisin: 'Le Voisin', seonaid: 'Seònaid' };
const calls = (id) => WHO[id] ?? OTHERS[id];

// The people of the island first, then those they only speak of
const pairOf = (a, b) => [a, b].sort((x, y) => !!OTHERS[x] - !!OTHERS[y] || (x < y ? -1 : 1)).join('|');

function liens(who) {
  const pairs = new Map();
  for (const t of texts) {
    if (!FACE[t.who] || unused(t.leaf)) continue;
    for (const [id, re] of Object.entries(NAMED)) {
      if (id === t.who || !re.test(t.leaf.fr) || (id === 'famille' && !['iain', 'toi'].includes(t.who))) continue;
      const key = pairOf(t.who, id);
      if (!pairs.has(key)) pairs.set(key, []);
      pairs.get(key).push({ ...t, about: id });
    }
  }
  const [from, to] = (who ?? '').split('|');
  const ring = ['ishbel', 'iain', 'catriona', 'una', 'donnie', 'eilidh', 'agnes', 'toi', 'hector', 'rhona', 'murdo', 'roy', 'calum', 'effie'];
  const at = {};
  ring.forEach((id, i) => { const a = (i / ring.length) * Math.PI * 2 - Math.PI / 2; at[id] = [400 + Math.cos(a) * 262, 318 + Math.sin(a) * 262]; });
  const outer = { mari: [90, 60], famille: [700, 60], gardien: [735, 470], voisin: [720, 590], seonaid: [80, 590] };
  Object.assign(at, outer);
  const svg = s('svg', { viewBox: '0 0 800 660', class: 'web', role: 'group', 'aria-label': 'Qui parle de qui' });
  const link = (hash) => () => (location.hash = `liens/${hash}`);
  const button = (g, label, run) => { g.setAttribute('tabindex', 0); g.setAttribute('role', 'button'); g.setAttribute('aria-label', label); g.onclick = run; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run(); } }; return g; };
  for (const [key, list] of [...pairs].sort((a, b) => b[1].length - a[1].length)) {
    const [a, b] = key.split('|');
    const lit = to ? key === who : from ? a === from || b === from : true;
    const [[x1, y1], [x2, y2]] = [at[a], at[b]];
    const d = `M${x1} ${y1}Q${(x1 + x2) / 2 * 0.86 + 400 * 0.14} ${(y1 + y2) / 2 * 0.86 + 330 * 0.14} ${x2} ${y2}`;
    svg.append(button(s('g', { class: `tie${lit ? '' : ' off'}` }, [s('title', {}, `${calls(a)} et ${calls(b)}, ${list.length}`), s('path', { class: 'hit', d }), s('path', { d, 'stroke-width': 0.8 + Math.sqrt(list.length) * 1.5 })]), `${calls(a)} et ${calls(b)}, ${list.length} répliques`, link(key)));
  }
  for (const [id, [x, y]] of Object.entries(at)) {
    const face = FACE[id];
    const near = !from || id === from || id === to || (!to && pairs.has(pairOf(id, from)));
    const label = id === 'toi' ? 'Toi' : calls(id);
    svg.append(button(s('g', { class: `soul${face ? '' : ' minor'}${near ? '' : ' off'}${id === from && !to ? ' here' : ''}`, transform: `translate(${x} ${y})` },
      face ? [s('circle', { r: 34 }), s('image', { href: art(face), x: -28, y: -28, width: 56, height: 56 }), s('text', { y: 52, 'text-anchor': 'middle' }, label)]
        : [s('circle', { r: 5 }), s('text', { y: 22, 'text-anchor': 'middle' }, label)]), label, link(id)));
  }

  const list = h('div', { class: 'list' });
  const group = (a, b) => {
    const some = (pairs.get(pairOf(a, b)) ?? []).filter((t) => t.who === a && t.about === b);
    if (some.length) list.append(h('h3', {}, `${a === 'toi' ? 'Le carnet parle' : `${calls(a)} parle`} ${/^(Le|La) /.test(calls(b)) ? calls(b).replace(/^Le /, 'du ').replace(/^La /, 'de la ') : /^[AEIOUÉ]/.test(calls(b)) ? `d’${calls(b)}` : `de ${calls(b)}`}`, h('small', {}, some.length)), ...some.map((t) => T(t.leaf, { cond: [t.day && DAYS[t.day].short, t.where].filter(Boolean).join(', ') })));
  };
  if (to) {
    list.append(h('a', { href: '#liens' }, 'Tout le monde'), h('h2', {}, `${calls(from)} et ${calls(to)}`));
    group(from, to);
    group(to, from);
  } else if (from && at[from]) {
    list.append(h('a', { href: '#liens' }, 'Tout le monde'), h('h2', {}, calls(from)));
    if (FACE[from]) list.append(N(`perso:${from}`, calls(from)));
    const tied = S.scenes.threads.filter((t) => t.from.startsWith(`${from}.`) !== t.to.startsWith(`${from}.`) && [t.from, t.to].some((k) => k.startsWith(`${from}.`)));
    if (tied.length) list.append(h('h3', {}, 'Ce qui les lie dans l’histoire'), ...tied.map((t) => h('p', { class: 'tied-text' }, h('strong', {}, t.title), ' ', t.text)));
    for (const id of Object.keys(at)) group(id, from);
    for (const id of Object.keys(at)) group(from, id);
  } else {
    const silent = ring.flatMap((a, i) => ring.slice(i + 1).map((b) => [a, b])).filter((k) => !k.includes('toi') && !pairs.has(pairOf(...k)));
    list.append(h('h2', {}, 'Qui parle de qui'), h('p', { class: 'cond' }, 'Un trait est d’autant plus épais que deux personnes se citent souvent.'),
      h('h3', {}, 'Les plus liés'), h('ul', { class: 'places' }, [...pairs].filter(([k]) => !k.includes('toi')).sort((a, b) => b[1].length - a[1].length).slice(0, 8).map(([k, l]) => { const [a, b] = k.split('|'); return h('li', {}, h('button', { type: 'button', onclick: link(k) }, `${calls(a)} et ${calls(b)}`, h('small', {}, `${l.length} répliques`))); })),
      h('h3', {}, 'Ceux qui ne se citent pas'), h('p', {}, silent.map(([a, b]) => `${calls(a)} et ${calls(b)}`).join(', ') || 'Tout le monde se cite.', '.'));
  }
  return h('div', { class: 'liens' }, h('div', { class: 'sheet' }, svg), list);
}

/* ---------- Every text ---------- */
let sift = { who: '', day: '', state: '' };
const STATES = {
  revoir: ['À revoir', (t) => S.notes[t.leaf.fr]?.state === 'revoir'],
  ok: ['Validés', (t) => S.notes[t.leaf.fr]?.state === 'ok'],
  rien: ['Sans avis', (t) => !S.notes[t.leaf.fr]?.state],
  note: ['Avec une note', (t) => !!S.notes[t.leaf.fr]?.note],
  faute: ['À vérifier', (t) => !t.leaf.locked && !unused(t.leaf) && S.notes[t.leaf.fr]?.state !== 'ok' && faults(t, t.leaf.fr, t.leaf.en).length > 0],
  mort: ['Plus affichés', (t) => !!unused(t.leaf)],
};
const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, '\'').toLowerCase();
function textes() {
  const q = fold($('search').value.trim());
  const found = texts.filter((t) => (sift.who ? t.who === sift.who : q || t.who !== 'interface') && (!sift.day || t.day === sift.day) && (!sift.state || STATES[sift.state][1](t)) && (!q || fold(`${t.leaf.fr} ${t.leaf.en ?? ''} ${S.notes[t.leaf.fr]?.note ?? ''}`).includes(q)));
  const pick = (key, label, options) => h('select', { 'aria-label': label, onchange(e) { sift[key] = e.target.value; render(); } }, h('option', { value: '' }, label), options.map(([v, l]) => h('option', { value: v, selected: sift[key] === v }, l)));
  const count = (test) => texts.filter(test).length;
  return h('div', { class: 'textes' },
    h('div', { class: 'bar' }, pick('who', 'Toutes les voix', Object.entries(WHO)), pick('day', 'Tous les jours', Object.entries(DAYS).map(([id, d]) => [id, d.short])),
      pick('state', 'Tous les avis', Object.entries(STATES).map(([id, [label, test]]) => [id, `${label} (${count(test)})`])), h('span', {}, `${found.length} texte${found.length > 1 ? 's' : ''}`)),
    h('div', { class: 'rows' }, found.map((t) => h('div', { class: 'line' }, h('p', { class: 'cond' }, h('b', {}, nameOf(t.who)), [t.day && DAYS[t.day].short, t.where].filter(Boolean).join(', ')), T(t.leaf),
      h('p', { class: `en${t.leaf.en ? '' : ' none'}`, lang: 'en' }, t.leaf.en?.trim() || 'Pas de traduction')))));
}

/* ---------- The rooms ---------- */
const interieurs = createInterieurs({ h, img, T, N, field, post, toast, opinion, keep, kept, nameOf, choose, close, reading: READING, days: DAYS, faces: FACE, state: () => S, render: () => render(), selected: () => selected, select: (target) => (selected = target) });

/* ---------- The page ---------- */
let current = '';
function render() {
  const [view = 'histoire', a, b] = decodeURIComponent(location.hash.slice(1)).split('/');
  const views = { histoire, dialogues, carte, interieurs: interieurs.view, dessins, liens, textes };
  const name = Object.hasOwn(views, view) ? view : 'histoire';
  const box = $('view');
  const same = current === location.hash;
  if (!same && !box.classList.contains(name) && !(name === 'carte' && selected?.point !== undefined)) selected = null; // a draft waits in its text
  const scrolls = same && ['view', '.list'].map((q) => { const n = q === 'view' ? box : box.querySelector(q); return [q, n?.scrollTop, n?.scrollLeft]; });
  const opened = same && [...box.querySelectorAll('details')].map((d) => d.open);
  after = null;
  goTo = null;
  box.className = name;
  box.replaceChildren(views[name](a, b));
  for (const link of document.querySelectorAll('body > header nav a')) link.ariaCurrent = link.hash === `#${name}` ? 'page' : null;
  if (opened) [...box.querySelectorAll('details')].forEach((d, i) => (d.open = opened[i] ?? false));
  after?.();
  if (scrolls) for (const [q, top, left] of scrolls) { const n = q === 'view' ? box : box.querySelector(q); if (n) [n.scrollTop, n.scrollLeft] = [top, left]; }
  else {
    box.scrollTo(0, 0);
    if (goTo) $(goTo)?.scrollIntoView({ block: 'start' });
  }
  current = location.hash;
  mark();
  panel();
}
// The words you are looking for, lit wherever they are on the page
function mark() {
  if (!window.Highlight) return;
  CSS.highlights.clear();
  const q = $('search').value.trim().toLowerCase().replace(/'/g, '’');
  if (q.length < 2) return;
  const ranges = [];
  const walk = document.createTreeWalker($('view'), NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const text = n.data.toLowerCase();
    for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + q.length)) {
      const r = new Range();
      r.setStart(n, i);
      r.setEnd(n, i + q.length);
      ranges.push(r);
    }
  }
  CSS.highlights.set('found', new Highlight(...ranges));
}

window.addEventListener('hashchange', render);
let typing;
$('search').addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => (location.hash.startsWith('#textes') ? render() : $('search').value && (location.hash = 'textes')), 160);
});
$('undo').addEventListener('click', () => post('back', {}, 'Annulé'));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && selected && !document.querySelector(':popover-open')) close();
});
window.addEventListener('beforeunload', (e) => { if (drafts.size) e.preventDefault(); });

// Somebody else may have written in src/ while this page was in the background
async function refresh() {
  const answer = await fetch(READING ? 'state.json' : '/api/state');
  const text = await answer.text();
  if (!answer.ok) throw new Error(JSON.parse(text).error);
  if (text !== refresh.last) take(JSON.parse(text));
  refresh.last = text;
}
window.addEventListener('focus', () => refresh().catch(() => toast('L’atelier ne répond plus. Relance npm run atelier.', true)));
try {
  roads = await (await fetch(src('island/roads.json'))).json();
  await refresh();
} catch (error) {
  $('view').append(h('p', { class: 'cond bad' }, `Les textes n’ont pas pu être lus. ${error.message}`));
}
