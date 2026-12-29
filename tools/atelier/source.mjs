// Reads every text of the game straight from its source files, and writes a changed one back in the same place.
// Nothing is copied: src/ stays the only version. Each write reads the files again first, so another editor's work is not lost.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { parseAst } from 'vite';

const TABLES = ['story.js', 'world/places.js', 'systems/finds.js', 'systems/journey.js'];
const SPOKEN = ['systems/journey.js', 'systems/narrative.js', 'systems/home.js', 'systems/roy.js', 'main.js', 'ui/scenes.js', 'ui/post.js'];
const ENGLISH = 'english.js';
const NAMES = new Set(['id', 'art', 'to', 'when', 'place', 'weather', 'family', 'offers', 'tag']); // for the code, not for the player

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
const quote = (text) => `'${text.replace(/\\/g, '\\\\').replace(/'/g, '\\\'').replace(/\n/g, '\\n')}'`;
const code = (value) => (typeof value === 'string' ? quote(value) : `{ ${Object.entries(value).map(([k, v]) => `${k}: ${quote(v)}`).join(', ')} }`);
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
    return { tables, spoken, scenes: json('scenes.json', {}), positions: json('positions.json', {}), notes: json('notes.json', {}), undo: undo.at(-1)?.label };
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
      const book = english();
      const gone = words.filter((w) => book.entries.has(w) && uses(w) <= 1);
      if (gone.length) {
        lexicon = { [at(ENGLISH)]: splice(book.text, gone.map((w) => {
          const [from, to] = book.entries.get(w).all;
          const before = book.text.lastIndexOf('\n', from);
          return [before, book.text[to] === ',' ? to + 1 : to, ''];
        })) };
      }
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

  // The game lays a find down on the nearest ground you can walk on
  function move({ id, map }) {
    const { text, node, tables } = load('systems/finds.js');
    const i = tables.FINDS.findIndex((f) => f.id.fr === id);
    if (i < 0 || !Array.isArray(map) || map.length !== 2 || !map.every((n) => Number.isFinite(n) && n > 0 && n < 1000)) throw new Refused('Position inconnue.');
    const { start, end } = node(`FINDS.${i}.map`);
    commit(`la place de « ${tables.FINDS[i].name.fr} »`, { [at('systems/finds.js')]: splice(text, [[start, end, `[${map.map((n) => Math.round(n * 10) / 10).join(', ')}]`]]) });
  }

  // key: a text, or a day, a person, a place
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

  return { state, edit, list, ask, move, note, profiles, profile, back };
}
