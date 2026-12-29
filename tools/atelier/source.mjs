// Reads every text of the game straight from its source files, and writes a changed one back in the same place.
// Nothing is copied: src/ stays the only version. Each write reads the files again first, so another editor's work is not lost.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { parseAst } from 'vite';

const TABLES = ['story.js', 'world/places.js', 'systems/finds.js', 'systems/journey.js', 'points.js'];
const SPOKEN = ['systems/journey.js', 'systems/narrative.js', 'systems/home.js', 'systems/roy.js', 'main.js', 'ui/scenes.js', 'ui/post.js'];
const ENGLISH = 'english.js';
const ROOMS = 'world/rooms.json';
const STAGES = ['october', 'november', 'january', 'thursday', 'april', 'stay'];
const NAMES = new Set(['id', 'art', 'to', 'when', 'place', 'weather', 'family', 'offers', 'tag', 'kind', 'WHENS']); // for the code, not for the player

// Lists that can grow: the game reads them whatever their length. least, most: what tools/story.mjs and narrative.js count on
const LISTS = [
  [/^PEOPLE\.\d+\.spring\.goodbye$/, { least: 2 }],
  [/^PEOPLE\.\d+\.(greet|lines|winter\.ask|winter\.lines|spring\.lines)$/, { least: 1 }],
  [/^PEOPLE\.\d+\.sometimes$/, { least: 1, keys: ['when', 'say'] }],
  [/^PEOPLE\.\d+\.(winter\.|spring\.)?asks$/, { least: 0, most: 6, keys: ['art', 'name', 'reply'] }],
  [/^VILLAGERS\.\d+\.rounds\.\d+\.lines$/, { least: 1 }],
  [/^VILLAGERS\.\d+\.rounds\.\d+\.asks$/, { least: 2, most: 6, keys: ['art', 'name', 'reply'] }],
  [/^KNOCKS$/, { least: 1 }],
];
export const listRule = (path) => LISTS.find(([re]) => re.test(path))?.[1];

export class Refused extends Error {}
// rooms.json has one thing a line, so that a change is easy to read in git
const oneLine = (value) => JSON.stringify(value, null, 1).replace(/\n\s*/g, ' ').replace(/\[ ([^\][]*) \]/g, '[$1]');
const listed = (list) => (list.length ? `[\n      ${list.map(oneLine).join(',\n      ')}\n    ]` : '[]');
export const writeRooms = (rooms) => `{\n${Object.entries(rooms).map(([id, r]) => `  "${id}": {\n    "inks": ${oneLine(r.inks)},\n    "things": ${listed(r.things)},\n    "people": ${listed(r.people)},\n    "looks": ${oneLine(r.looks)}\n  }`).join(',\n')}\n}\n`;
const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, '\\\'').replace(/\n/g, '\\n')}'`;
const code = (value) => (typeof value === 'string' ? quote(value) : typeof value === 'number' ? String(value) : Array.isArray(value) ? `[${value.map(code).join(', ')}]` : `{ ${Object.entries(value).map(([k, v]) => `${k}: ${code(v)}`).join(', ')} }`);
const tidy = (text) => text.replace(/[\u00a0\u202f]/g, ' ').replace(/(?<=\p{L})'/gu, '’').replace(/\.\.\./g, '…').replace(/\r/g, '').trim();
// Some lines are glued to another one and begin with a space
const like = (was, text) => was.match(/^\s*/)[0] + tidy(text) + (was.trim() ? was.match(/\s*$/)[0] : '');

function* nodes(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type) yield node;
  for (const [key, child] of Object.entries(node)) if (key !== 'type' && child && typeof child === 'object') yield* nodes(child);
}
const isText = (n) => n?.type === 'Literal' && typeof n.value === 'string';

export function open(root) {
  const at = (file) => `${root}/src/${file}`;
  const here = (file) => `${root}/tools/atelier/${file}`;
  const undo = []; // { label, files: { path: [before, after] } }

  function load(file) {
    const text = readFileSync(at(file), 'utf8');
    const tree = parseAst(text);
    const says = tree.body.filter((n) => n.type === 'ImportDeclaration' && /language\.js$/.test(n.source.value))
      .flatMap((n) => n.specifiers).find((s) => s.imported?.name === 'say')?.local.name;
    const line = (pos) => text.slice(0, pos).split('\n').length;
    const both = (n) => says && n.type === 'CallExpression' && n.callee.name === says && n.arguments.length === 2;

    function leaf(n, path) {
      if (isText(n)) return { path, fr: n.value, file, line: line(n.start), at: [n.start, n.end] };
      if (!both(n)) return null;
      const [fr, en] = n.arguments;
      if (isText(fr) && isText(en)) return { path, fr: fr.value, en: en.value, file, line: line(n.start), inline: true, at: [fr.start, fr.end], enAt: [en.start, en.end] };
      if (fr.type !== 'TemplateLiteral') return null; // names put together by the code
      return { path, fr: text.slice(fr.start + 1, fr.end - 1), en: text.slice(en.start + 1, en.end - 1), file, line: line(n.start), inline: true, locked: true };
    }
    // An object literal, with a leaf in place of each text
    function read(n, path) {
      if (n.type === 'ArrayExpression') return n.elements.map((e, i) => read(e, `${path}.${i}`));
      if (n.type === 'ObjectExpression') {
        return Object.fromEntries(n.properties.filter((p) => p.type === 'Property').map((p) => {
          const key = p.key.name ?? p.key.value;
          return [key, read(p.value, `${path}.${key}`)];
        }));
      }
      if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression') return read(n.callee.object, path); // PLACES is a list, then .map()
      if (n.type === 'Literal' && !isText(n)) return n.value;
      return leaf(n, path);
    }
    const tables = {};
    const find = {};
    for (const n of tree.body) {
      if (n.type !== 'ExportNamedDeclaration' || n.declaration?.type !== 'VariableDeclaration') continue;
      for (const { id, init } of n.declaration.declarations) {
        if (!/^(Array|Object|Call)Expression$/.test(init?.type)) continue;
        tables[id.name] = read(init, id.name);
        find[id.name] = init;
      }
    }
    // The pages of the nine books are what shelfBooks() returns
    const shelf = tree.body.find((n) => n.type === 'FunctionDeclaration' && n.id.name === 'shelfBooks');
    if (shelf) tables.PAGES = read(shelf.body.body.find((n) => n.type === 'ReturnStatement').argument, 'PAGES');
    const spoken = [...nodes(tree)].filter(both).map((n) => leaf(n, `${file}:${line(n.start)}`)).filter(Boolean);

    function node(path) {
      const [name, ...keys] = path.split('.');
      return keys.reduce((n, key) => {
        while (n?.type === 'CallExpression') n = n.callee.object;
        return n?.type === 'ArrayExpression' ? n.elements[key] : n?.properties?.find((p) => String(p.key.name ?? p.key.value) === key)?.value;
      }, find[name]);
    }
    return { file, text, tables, spoken, node };
  }

  function english() {
    const text = readFileSync(at(ENGLISH), 'utf8');
    const object = [...nodes(parseAst(text))].find((n) => n.type === 'VariableDeclarator' && n.id.name === 'english').init;
    const entries = new Map(object.properties.filter((p) => isText(p.key) && isText(p.value))
      .map((p) => [p.key.value, { en: p.value.value, key: [p.key.start, p.key.end], value: [p.value.start, p.value.end], all: [p.start, p.end] }]));
    return { text, entries, end: object.properties.at(-1).end };
  }

  const json = (file, empty) => (existsSync(here(file)) ? JSON.parse(readFileSync(here(file), 'utf8')) : empty);
  const pretty = (value) => `${JSON.stringify(value, null, 2)}\n`;

  const rooms = () => JSON.parse(readFileSync(at(ROOMS), 'utf8'));

  // Every text of the tables, wherever it hangs
  function* leaves(value) {
    if (!value || typeof value !== 'object') return;
    if (typeof value.path === 'string' && typeof value.fr === 'string') yield value;
    else for (const child of Object.values(value)) yield* leaves(child);
  }
  const isName = (path) => path.split('.').some((key) => NAMES.has(key));

  function state() {
    const words = english().entries;
    const tables = {};
    for (const file of [...TABLES, 'ui/scenes.js']) Object.assign(tables, load(file).tables);
    for (const l of leaves(tables)) {
      if (isName(l.path)) l.name = true;
      else if (!l.inline) l.en = words.get(l.fr.replace(/[\u00a0\u202f]/g, ' '))?.en;
    }
    // Which list a text stands in, and where
    const sizes = new Map();
    for (const l of leaves(tables)) {
      const [, path, index, key] = l.path.match(/^(.+)\.(\d+)(?:\.(\w+))?$/) ?? [];
      const rule = path && listRule(path);
      if (!rule || l.name || !rule.keys !== !key) continue;
      l.list = { path, index: +index, ...rule };
      sizes.set(path, Math.max(sizes.get(path) ?? 0, +index + 1));
    }
    for (const l of leaves(tables)) if (l.list) l.list.size = sizes.get(l.list.path);
    const inTables = new Set([...leaves(tables)].filter((l) => l.inline).map((l) => l.file + l.line + l.fr));
    const spoken = SPOKEN.flatMap((file) => load(file).spoken).filter((l) => !inTables.has(l.file + l.line + l.fr));
    return { tables, spoken, scenes: json('scenes.json', {}), positions: json('positions.json', {}), notes: json('notes.json', {}), rooms: rooms(), arts: readdirSync(at('art')).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)).sort(), undo: undo.at(-1)?.label };
  }

  // changes: { full path: new content }. Kept whole, so that one step back is exact.
  function commit(label, changes) {
    const files = {};
    for (const [path, after] of Object.entries(changes)) {
      const before = existsSync(path) ? readFileSync(path, 'utf8') : null;
      if (before === after) continue;
      if (path.endsWith('.js')) parseAst(after); // throws before anything is written
      files[path] = [before, after];
    }
    if (!Object.keys(files).length) return;
    for (const [path, [, after]] of Object.entries(files)) writeFileSync(path, after);
    undo.push({ label, files });
  }
  function back() {
    const step = undo.at(-1);
    if (!step) throw new Refused('Rien à annuler.');
    for (const [path, [, after]] of Object.entries(step.files)) {
      if (readFileSync(path, 'utf8') !== after) throw new Refused('Un fichier a changé depuis, sans passer par l’atelier. Je n’annule rien.');
    }
    undo.pop();
    for (const [path, [before]] of Object.entries(step.files)) writeFileSync(path, before ?? '{}\n');
  }

  const splice = (text, cuts) => cuts.sort((a, b) => b[0] - a[0]).reduce((t, [start, end, put]) => t.slice(0, start) + put + t.slice(end), text);
  const uses = (fr) => TABLES.flatMap((file) => [...leaves(load(file).tables)]).filter((l) => !l.inline && l.fr === fr).length;

  // english.js is keyed by the French text: the key has to follow, or the translation is lost.
  function rewording(book, was, fr, en) {
    const old = book.entries.get(was);
    const known = book.entries.get(fr);
    const cuts = [];
    if (known && fr !== was) {
      if (en !== undefined && en !== known.en) cuts.push([...known.value, quote(en)]);
    } else if (old && (was === fr || uses(was) <= 1)) {
      if (was !== fr) cuts.push([...old.key, quote(fr)]);
      if (en !== undefined && en !== old.en) cuts.push([...old.value, quote(en)]);
    } else {
      const words = en ?? old?.en;
      if (words) cuts.push([book.end, book.end, `,\n  ${quote(fr)}:\n    ${quote(words)}`]);
    }
    return cuts;
  }
  function dictionary(work) {
    const book = english();
    const cuts = work(book);
    return cuts.length ? { [at(ENGLISH)]: splice(book.text, cuts) } : {};
  }
  const translated = (was, fr, en) => dictionary((book) => rewording(book, was, fr, en));
  // pairs: [French, English], for texts that are new
  const learned = (pairs) => dictionary((book) => pairs.flatMap(([fr, en]) => (en?.trim() ? rewording(book, '', fr, tidy(en)) : [])));
  // words: French texts that leave the game. The ones still said somewhere else keep their translation.
  function forgotten(book, words) {
    return [...new Set(words)].filter((w) => book.entries.has(w) && uses(w) <= 1).map((w) => {
      const [from, to] = book.entries.get(w).all;
      return [book.text.lastIndexOf('\n', from), book.text[to] === ',' ? to + 1 : to, ''];
    });
  }
  // Notes and scenes point at a text by its words
  function follow(was, fr) {
    if (was === fr) return {};
    const out = {};
    const notes = json('notes.json', {});
    if (was in notes) out[here('notes.json')] = pretty(Object.fromEntries(Object.entries(notes).map(([k, v]) => [k === was ? fr : k, v])));
    if (existsSync(here('scenes.json'))) out[here('scenes.json')] = readFileSync(here('scenes.json'), 'utf8').replaceAll(JSON.stringify(was), () => JSON.stringify(fr));
    return out;
  }

  const MOVED = 'Ce texte a changé dans le fichier depuis que la page l’a lu. Recharge la page, puis recommence.';

  function edit({ file, path, was, fr, en }) {
    if (![...TABLES, ...SPOKEN].includes(file)) throw new Refused('Fichier inconnu.');
    const source = load(file);
    const same = [...leaves(source.tables), ...source.spoken].filter((l) => l.fr === was);
    const target = same.find((l) => l.path === path) ?? same.find((l) => l.inline);
    if (!target) throw new Refused(MOVED);
    if (target.locked) throw new Refused('Ce texte contient du code. Il se change dans le fichier.');
    const when = /\.sometimes\.\d+\.when$/.test(path);
    if (isName(path) && !when) throw new Refused('Ce mot sert au code.');
    const next = like(was, fr);
    if (!next.trim()) throw new Refused('Le texte est vide.');
    if (when) return commit('le moment d’une réplique', { [at(file)]: splice(source.text, [[...target.at, quote(next)]]) });
    const label = `« ${was.trim().slice(0, 40)} »`;
    if (target.inline) { // the same words said from several branches of the code change together
      const twins = new Map(same.filter((l) => l.inline && l.en === target.en).map((l) => [l.at[0], l]));
      const words = en === undefined ? target.en : like(target.en, en);
      return commit(label, { [at(file)]: splice(source.text, [...twins.values()].flatMap((l) => [[...l.at, quote(next)], [...l.enAt, quote(words)]])), ...follow(was, next) });
    }
    commit(label, {
      ...translated(was, next, en === undefined || !en.trim() ? undefined : like(was, en)),
      ...follow(was, next),
      [at(file)]: splice(source.text, [[...target.at, quote(next)]]),
    });
  }

  // A new question goes at the end of asks, which is created if nobody could be asked anything there yet.
  // reply: words, or the source of a line that becomes the answer
  function question(base, { art, name }, reply) {
    const { text, node } = load('story.js');
    const asks = node(`${base}.asks`);
    const rule = listRule(`${base}.asks`);
    if (!rule) throw new Refused('Le jeu ne pose pas de questions ici.');
    if (asks?.elements.length >= rule.most) throw new Refused(`Pas plus de ${rule.most} questions ici.`);
    if (!/^[\w-]+$/.test(art ?? '') || !existsSync(at(`art/${art}.webp`))) throw new Refused('Choisis un dessin.');
    if (asks?.elements.some((q) => q.properties.some((p) => p.key.name === 'art' && p.value.value === art))) throw new Refused('Ce dessin sert déjà à une autre question.');
    if (!name || !reply) throw new Refused('Le texte est vide.');
    const entry = `{ art: ${quote(art)}, name: ${quote(name)}, reply: ${reply} }`;
    const margin = (pos) => text.slice(text.lastIndexOf('\n', pos) + 1).match(/^\s*/)[0];
    if (asks?.elements.length) {
      const last = asks.elements.at(-1);
      return [last.end, last.end, `,\n${margin(last.start)}${entry}`];
    }
    const { start } = node(base).properties.find((p) => p.key.name === 'lines');
    const gap = margin(start);
    return [start, start, `asks: [\n${gap}  ${entry},\n${gap}],\n${gap}`];
  }
  function ask({ path, value, en }) {
    const base = path.replace(/\.asks$/, '');
    const [name, reply] = [value?.name, value?.reply].map((v) => tidy(String(v ?? '')));
    const cut = question(base, { art: value?.art, name }, reply && quote(reply));
    commit('une question ajoutée', { ...learned([[name, en?.name], [reply, en?.reply]]), [at('story.js')]: splice(load('story.js').text, [cut]) });
  }

  // was: the text of the line it happens to, to be sure the list is the one on the screen
  function without(items, index, path, node) {
    if (items.length > 1) return index ? [items[index - 1].end, items[index].end, ''] : [items[0].start, items[1].start, ''];
    const keys = path.split('.');
    const { properties } = node(keys.slice(0, -1).join('.'));
    const i = properties.findIndex((p) => p.key.name === keys.at(-1)); // an empty list goes with its name
    return [properties[i - 1].end, properties[i].end, ''];
  }
  function list({ path, op, index, was, value, en }) {
    const rule = listRule(path);
    if (!rule) throw new Refused('Cette liste a une longueur fixe dans le jeu.');
    const { text, node, tables } = load('story.js');
    const items = node(path).elements;
    const shown = path.split('.').reduce((v, key) => v[key], tables)[index];
    const words = [...leaves(shown)].filter((l) => !isName(l.path)).map((l) => l.fr);
    if (!items[index] || !words.includes(was)) throw new Refused(MOVED);
    const { start, end } = items[index];
    let cuts;
    let lexicon = {};
    if (op === 'add') {
      if (rule.most && items.length >= rule.most) throw new Refused(`Pas plus de ${rule.most} ici.`);
      const clean = rule.keys ? Object.fromEntries(rule.keys.map((k) => [k, tidy(String(value?.[k] ?? ''))])) : tidy(String(value ?? ''));
      if (Object.values(rule.keys ? clean : [clean]).some((v) => !v)) throw new Refused('Le texte est vide.');
      const gap = index ? text.slice(items[index - 1].end, start) : `,${text.slice(node(path).start + 1, start) || ' '}`;
      const blank = gap.slice(gap.lastIndexOf('\n') < 0 ? 1 : gap.lastIndexOf('\n'));
      cuts = [[end, end, `,${/\n/.test(gap) ? blank : ' '}${code(clean)}`]];
      const key = rule.keys?.at(-1);
      lexicon = learned(typeof en === 'object' && en ? Object.entries(en).map(([k, v]) => [clean[k], v]) : [[key ? clean[key] : clean, en]]);
    } else if (op === 'remove') {
      if (items.length <= rule.least) throw new Refused(rule.least === 1 ? 'Il faut garder au moins une réplique ici.' : `Il en faut au moins ${rule.least} ici.`);
      cuts = [without(items, index, path, node)];
      lexicon = dictionary((book) => forgotten(book, words));
    } else if (op === 'ask') { // the line becomes the answer to a question
      if (!path.endsWith('.lines')) throw new Refused('Geste inconnu.');
      if (items.length <= 1) throw new Refused('Il faut garder au moins une réplique ici. Ajoutes-en une autre d’abord.');
      const name = tidy(String(value?.name ?? ''));
      cuts = [question(path.replace(/\.lines$/, ''), { art: value?.art, name }, text.slice(start, end)), without(items, index, path, node)];
      lexicon = learned([[name, en?.name]]);
    } else if (op === 'up' || op === 'down') {
      const other = items[index + (op === 'up' ? -1 : 1)];
      if (!other) throw new Refused('Déjà au bout.');
      cuts = [[start, end, text.slice(other.start, other.end)], [other.start, other.end, text.slice(start, end)]];
    } else throw new Refused('Geste inconnu.');
    commit({ add: 'une réplique ajoutée', remove: 'une réplique supprimée', ask: 'une réplique changée en réponse' }[op] ?? 'un changement d’ordre', { ...lexicon, [at('story.js')]: splice(text, cuts) });
  }

  /* ---------- The points of the map ---------- */
  // Those of the game are POINTS in src/points.js. Ideas wait in pistes.json, with their English, and the game knows nothing of them.
  const ideas = () => json('pistes.json', []);
  const onMap = (map) => Array.isArray(map) && map.length === 2 && map.every((n) => Number.isFinite(n) && n > 0 && n < 1000);
  const rounded = (map) => map.map((n) => Math.round(n * 10) / 10);
  const between = (value, least, most, usual) => (Number.isFinite(+value) && value !== '' && value !== null ? Math.min(most, Math.max(least, +value)) : usual);

  // The game lays a find down on the nearest ground you can walk on
  function move({ id, map }) {
    if (!onMap(map)) throw new Refused('Position inconnue.');
    for (const [file, table] of [['systems/finds.js', 'FINDS'], ['points.js', 'POINTS']]) {
      const { text, node, tables } = load(file);
      const i = tables[table].findIndex((f) => f.id.fr === id);
      if (i < 0 || !tables[table][i].map) continue;
      const { start, end } = node(`${table}.${i}.map`);
      return commit(`la place de « ${tables[table][i].name.fr} »`, { [at(file)]: splice(text, [[start, end, code(rounded(map))]]) });
    }
    const all = ideas();
    const idea = all.find((p) => p.id === id && p.map);
    if (!idea) throw new Refused('Position inconnue.');
    idea.map = rounded(map);
    commit(`la place de « ${idea.name} »`, { [here('pistes.json')]: pretty(all) });
  }

  // Only what this kind of point needs, in the order src/points.js is read in
  function shaped(value, id) {
    const { tables: { POINTS, WHENS } } = load('points.js');
    const { tables: { FINDS, FAMILIES } } = load('systems/finds.js');
    const { tables: { LOOKS, LOST } } = load('story.js');
    const { kind, map, art, family, when, round } = value;
    const [name, text] = [value.name, value.text].map((v) => tidy(String(v ?? '')));
    if (!['pensee', 'regard', 'objet', 'carte'].includes(kind)) throw new Refused('Choisis ce que c’est.');
    if (!name) throw new Refused('Il manque le nom.');
    if (map ? !onMap(map) : kind !== 'pensee') throw new Refused('Pose le point sur la carte.');
    const drawn = kind === 'objet' || kind === 'carte';
    if (drawn && (!/^[\w-]+$/.test(art ?? '') || !existsSync(at(`art/${art}.webp`)))) throw new Refused('Choisis un dessin.');
    if (kind === 'carte' && !Object.hasOwn(FAMILIES, family ?? '')) throw new Refused('Choisis une famille.');
    const thought = kind === 'pensee';
    if (thought && when && !WHENS.some((w) => w.fr === when)) throw new Refused('Moment inconnu.');
    if (!id) {
      const taken = new Set([...[...FINDS, ...LOST, ...POINTS].map((p) => p.id.fr), ...Object.keys(LOOKS), ...ideas().map((p) => p.id)]);
      const base = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'point';
      id = base;
      for (let n = 2; taken.has(id); n++) id = `${base}-${n}`;
    }
    return {
      id, kind, ...(map && { map: rounded(map) }),
      ...(thought && map && { reach: Math.round(between(value.reach, 5, 150, 25)) }), ...(thought && when && { when }), ...(thought && [0, 1, 2].includes(round) && { round }),
      ...(drawn && { art }), ...(kind === 'objet' && { size: between(value.size, 0.1, 8, 0.8) }), ...(kind === 'carte' && { family }),
      name, text,
    };
  }

  // One gesture for everything. id: the point, none for a new one. was: the words it had on the page. value: what it becomes, null to delete it.
  // game: true puts it in the game, false keeps it as an idea.
  function point({ id, was, value, game }) {
    const { text, node, tables: { POINTS } } = load('points.js');
    const all = ideas();
    const live = id ? POINTS.findIndex((p) => p.id.fr === id) : -1;
    const idea = id ? all.findIndex((p) => p.id === id) : -1;
    const old = live >= 0 ? { name: POINTS[live].name.fr, text: POINTS[live].text.fr } : all[idea];
    if (id && (!old || old.name !== was?.name || old.text !== was?.text)) throw new Refused(MOVED);
    if (!id && !value) throw new Refused('Rien à supprimer.');
    const next = value && shaped(value, id);
    if (next && game && !next.text) throw new Refused('Écris le texte avant de mettre ce point dans le jeu.');
    const en = { name: tidy(String(value?.en?.name ?? '')), text: tidy(String(value?.en?.text ?? '')) };

    const cuts = [];
    const { start, end } = node('POINTS');
    const items = node('POINTS').elements;
    if (next && game && live >= 0) cuts.push([items[live].start, items[live].end, code(next)]);
    else if (next && game) cuts.push(items.length ? [items.at(-1).end, items.at(-1).end, `,\n  ${code(next)}`] : [start, end, `[\n  ${code(next)},\n]`]);
    else if (live >= 0) cuts.push(items.length === 1 ? [start, end, '[]'] : live ? [items[live - 1].end, items[live].end, ''] : [items[0].start, items[1].start, '']);

    if (next && !game) all.splice(idea < 0 ? all.length : idea, idea < 0 ? 0 : 1, { ...next, ...((en.name || en.text) && { en }) });
    else if (idea >= 0) all.splice(idea, 1);

    const words = dictionary((book) => {
      if (next && game) return ['name', 'text'].flatMap((k) => (live >= 0 || en[k] ? rewording(book, live >= 0 ? old[k] : '', next[k], en[k] || undefined) : []));
      return live >= 0 ? forgotten(book, [old.name, old.text]) : [];
    });
    const notes = next && old ? follow(old.text, next.text) : {};
    commit(`${!next ? 'la suppression de' : id ? 'un changement de' : 'le nouveau point'} « ${(next ?? old).name} »`, {
      ...words, ...notes, ...(cuts.length && { [at('points.js')]: splice(text, cuts) }), [here('pistes.json')]: pretty(all),
    });
    return next?.id;
  }

  /* ---------- What is in the rooms ---------- */
  const near = (n) => Math.round(n * 1000) / 1000;
  const isPlace = (p) => Array.isArray(p) && p.length === 3 && p.every((n) => Number.isFinite(n) && Math.abs(n) < 10);
  const isInk = (v) => /^#[\da-f]{6}$/.test(v);
  const isWhen = (w) => w === undefined || (Array.isArray(w) && w.length > 0 && w.every((d) => STAGES.includes(d)));
  // The game stops at the first thing it cannot build, so nothing doubtful is written
  function sound(it, room) {
    const { id, what, name, at: spot, when, art, look, code, ...measures } = it;
    const kinds = [...readFileSync(at('world/things.js'), 'utf8').matchAll(/^ {2}(\w+): \{ name:/gm)].map((m) => m[1]);
    return /^[a-z\d-]{1,60}$/.test(id) && kinds.includes(what) && isPlace(spot) && isWhen(when)
      && (name === undefined || (typeof name === 'string' && name.length > 0 && name.length <= 60))
      && (what === 'drawing' ? /^[\w-]+$/.test(art ?? '') && existsSync(at(`art/${art}.webp`)) : art === undefined)
      && (look === undefined || look in room.looks) && (code === undefined || typeof code === 'string')
      && ['w', 'h', 'd', 'r', 'n', 'rows'].every((k) => measures[k] === undefined || (measures[k] > 0 && measures[k] <= 20))
      && Object.values(measures).every((v) => typeof v === 'boolean' || (Number.isFinite(v) && Math.abs(v) <= 360) || isInk(v) || (Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every((k) => isInk(k) || (k >= 0 && k <= 1))));
  }
  // changes: [{ list, id, was, now }]. list: things (by id), people (by number), looks and inks (by name). Without was it is new, without now it goes.
  function room({ room: id, changes, label = 'un changement dans une pièce' }) {
    const all = rooms();
    if (!Object.hasOwn(all, id) || !Array.isArray(changes) || !changes.length) throw new Refused('Pièce inconnue.');
    const r = all[id];
    for (const { list, id: key, was, now } of changes) {
      if (!['things', 'people', 'looks', 'inks'].includes(list)) throw new Refused('Liste inconnue.');
      const i = list === 'things' ? r.things.findIndex((t) => t.id === key) : key;
      const old = Object.hasOwn(r[list], i) ? r[list][i] : undefined;
      if (!isDeepStrictEqual(old ?? null, was ?? null)) throw new Refused(MOVED);
      if (isPlace(now?.at)) now.at = now.at.map(near);
      const good = list === 'things' ? !now || (sound(now, r) && now.code === old?.code && (now.id === key))
        : list === 'people' ? old && now && isPlace(now.at) && isWhen(now.when) && Number.isFinite(now.talk ?? 0) && now.who === old.who && now.acts === old.acts
          : old && (list === 'looks' ? isPlace(now) : isInk(now));
      if (!good) throw new Refused('Le jeu ne saurait pas construire ça.');
      if (!now && old?.code) throw new Refused(`Cet objet sert à l’histoire. ${old.code}`);
      if (!now) r.things.splice(i, 1);
      else if (list === 'things' && i < 0) r.things.push(now);
      else r[list][i] = list === 'looks' ? now.map(near) : now;
    }
    commit(String(label).slice(0, 80), { [at(ROOMS)]: writeRooms(all) });
  }

  // Something to look at in a room. texts: one for the whole year, or one for each Wednesday, null for nothing to see. No texts: it goes.
  // was: the French texts on the screen, at: where it is if it is new, thing: what it is about
  function look({ room: id, name, was, texts, at: spot, thing }) {
    const all = rooms();
    if (!Object.hasOwn(all, id) || !/^[a-z][a-z\d]{1,30}$/.test(name ?? '')) throw new Refused('Nom inconnu.');
    const r = all[id];
    const source = load('story.js');
    const what = source.node(`INSIDE.${id}.what`);
    const i = what.properties.findIndex((p) => (p.key.name ?? p.key.value) === name);
    const old = i < 0 ? [] : source.tables.INSIDE[id].what[name].map((l) => l?.fr ?? null);
    if (!isDeepStrictEqual(i < 0 ? null : old, was ?? null)) throw new Refused(MOVED);
    const margin = '      ';
    const keep = (texts ?? []).map((t) => (t?.fr?.trim() ? { fr: tidy(t.fr), en: t.en } : null));
    let cut;
    if (!texts) {
      if (i < 0) throw new Refused(MOVED);
      const { properties: all } = what;
      cut = all.length === 1 ? [what.start, what.end, '{}'] : i ? [all[i - 1].end, all[i].end, ''] : [all[0].start, all[1].start, ''];
      delete r.looks[name];
      for (const t of r.things) if (t.look === name) delete t.look;
    } else {
      if (![1, 3].includes(keep.length) || !keep.some(Boolean)) throw new Refused('Le texte est vide.');
      const words = keep.map((t) => (t ? quote(t.fr) : 'null'));
      const flat = `[${words.join(', ')}]`;
      const list = keep.length === 1 || flat.length < 160 ? flat : `[\n${margin}    ${words.join(`,\n${margin}    `)},\n${margin}  ]`;
      if (i >= 0) cut = [what.properties[i].value.start, what.properties[i].value.end, list];
      else {
        if (!isPlace(spot)) throw new Refused('Position inconnue.');
        const last = what.properties.at(-1);
        cut = last ? [last.end, last.end, `,\n${margin}${name}: ${list}`] : [what.start, what.end, `{\n${margin}${name}: ${list},\n    }`];
        r.looks[name] = spot.map(near);
        const about = r.things.find((t) => t.id === thing);
        if (about) about.look = name;
      }
    }
    const kept = keep.map((t) => t?.fr);
    const lexicon = dictionary((book) => [...forgotten(book, old.filter((w) => w && !kept.includes(w))), ...keep.flatMap((t) => (t?.en?.trim() && !old.includes(t.fr) ? rewording(book, '', t.fr, tidy(t.en)) : []))]);
    commit(texts ? (i < 0 ? 'un texte ajouté' : 'un texte à regarder') : 'un texte supprimé', { ...lexicon, [at('story.js')]: splice(source.text, [cut]), [at(ROOMS)]: writeRooms(all) });
  }

  // key: a text, or a day, a person, a place, a room, a thing
  function note({ key, state: mark, note: words }) {
    if (typeof key !== 'string' || !key) throw new Refused('Note sans sujet.');
    const { [key]: old, ...others } = json('notes.json', {});
    const entry = { ...(['ok', 'revoir'].includes(mark) && { state: mark }), ...(words?.trim() && { note: words.trim() }) };
    commit('une note', { [here('notes.json')]: pretty(Object.keys(entry).length ? { ...others, [key]: entry } : others) });
  }

  // Author notes stay out of the public, read-only snapshot made from state().
  const profiles = () => json('personnages.json', {});
  function profile({ who, was, value }) {
    const all = profiles();
    if (typeof who !== 'string' || !Object.hasOwn(all, who)) throw new Refused('Personnage inconnu.');
    const current = all[who];
    if (!isDeepStrictEqual(was, current)) throw new Refused('La fiche a changé ailleurs. Ton brouillon est conservé. Copie tes modifications avant de reprendre la fiche enregistrée.');
    const fields = Object.keys(current);
    if (!value || Object.keys(value).length !== fields.length || fields.some((key) => typeof value[key] !== 'string')) throw new Refused('Rubriques de la fiche incorrectes.');
    for (const key of fields) current[key] = value[key].trim();
    commit('la fiche personnage', { [here('personnages.json')]: pretty(all) });
  }

  return { state, edit, list, ask, move, point, room, look, note, ideas, profiles, profile, back };
}
