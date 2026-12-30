import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open, writeRooms } from '../atelier/source.mjs';

const home = fileURLToPath(new URL('../..', import.meta.url));
// The atelier writes in src/, so it is tried on a copy
function copy(t) {
  const root = mkdtempSync(join(tmpdir(), 'atelier-'));
  t.after(() => rmSync(root, { recursive: true }));
  mkdirSync(join(root, 'tools'));
  cpSync(join(home, 'src'), join(root, 'src'), { recursive: true, filter: (path) => !/\/(sound|fonts|island)$/.test(path) });
  cpSync(join(home, 'tools/atelier'), join(root, 'tools/atelier'), { recursive: true });
  cpSync(join(home, 'tools/story.mjs'), join(root, 'tools/story.mjs'));
  symlinkSync(join(home, 'node_modules'), join(root, 'node_modules'));
  const read = (file) => readFileSync(join(root, file), 'utf8');
  return { root, read, atelier: open(root), check: () => execFileSync('node', [join(root, 'tools/story.mjs')], { encoding: 'utf8' }) };
}
const line = (atelier, person, list, i) => atelier.state().tables.PEOPLE[person][list][i];

test('character profiles are local, editable and undoable without touching the game', (t) => {
  const { atelier, read } = copy(t);
  const all = atelier.profiles();
  assert.deepEqual(Object.keys(all).sort(), ['agnes', 'calum', 'catriona', 'donnie', 'effie', 'eilidh', 'hector', 'iain', 'ishbel', 'murdo', 'rhona', 'roy', 'una']);
  const before = read('src/story.js');
  const was = all.calum;
  const value = { ...was, 'Ses liens': 'Calum et Roy\n\nUne nouvelle idée.' };
  atelier.profile({ who: 'calum', was, value });
  assert.deepEqual(atelier.profiles(), { ...all, calum: value });
  assert.equal(atelier.state().profiles, undefined);
  assert.equal(read('src/story.js'), before);
  assert.throws(() => atelier.profile({ who: 'calum', was, value }), /changé ailleurs/);
  assert.throws(() => atelier.profile({ who: 'calum', was: value, value: {} }), /Rubriques/);
  assert.throws(() => atelier.profile({ who: '__proto__', was, value }), /inconnu/);
  atelier.back();
  assert.deepEqual(atelier.profiles(), all);
});

test('a changed line keeps its translation and its note, and one step back is exact', (t) => {
  const { atelier, read, check } = copy(t);
  const files = ['src/story.js', 'src/english.js'];
  const before = files.map(read);
  const { path, fr: was, en } = line(atelier, 0, 'lines', 0);
  atelier.note({ key: was, state: 'revoir', note: 'trop long' });
  atelier.edit({ file: 'story.js', path, was, fr: "L'essai d'une réplique...", en });
  const now = line(atelier, 0, 'lines', 0);
  assert.deepEqual([now.fr, now.en], ['L’essai d’une réplique…', en]);
  assert.equal(atelier.state().notes[now.fr].note, 'trop long');
  assert.doesNotMatch(read('src/english.js'), new RegExp(was.slice(0, 30)));
  assert.match(check(), /Rien à redire|nom jamais prononcé/);
  atelier.back();
  assert.deepEqual(files.map(read), before);
});

test('a text said twice keeps the translation of the other one', (t) => {
  const { atelier } = copy(t);
  const asks = () => atelier.state().tables.VILLAGERS[1].rounds.map((r) => r.asks.find((q) => q.name.fr.includes('Voisin'))?.name);
  const [, second, third] = asks();
  assert.equal(second.fr, third.fr);
  atelier.edit({ file: 'story.js', path: second.path, was: second.fr, fr: 'Le Voisin a écrit ?', en: 'Has he written?' });
  assert.deepEqual(asks().slice(1).map((q) => [q.fr, q.en]), [['Le Voisin a écrit ?', 'Has he written?'], [third.fr, third.en]]);
});

test('a line written in the code changes in both languages, with its scene', (t) => {
  const { atelier, read } = copy(t);
  const was = 'Regarde les horaires. Pardon, écoute.';
  const { spoken, scenes } = atelier.state();
  const tea = scenes.beats.find((b) => b.who === 'calum' && b.day === 'stay').lines[0];
  const { fr, en, file, path } = spoken.find((l) => l.fr === tea.text);
  atelier.edit({ file, path, was: fr, fr: was, en });
  assert.ok(read('src/' + file).includes(`t('${was}', '${en}')`));
  assert.ok(read('tools/atelier/scenes.json').includes(was));
});

test('lines are added, moved and removed, and the game still reads the file', (t) => {
  const { atelier, read, check } = copy(t);
  const before = read('src/story.js');
  const list = (person, name = 'lines') => atelier.state().tables.PEOPLE[person][name].map((l) => l.fr ?? l.say.fr);
  const first = list(1);
  atelier.list({ path: 'PEOPLE.1.lines', op: 'add', index: 0, was: first[0], value: 'Il pleut à l’ouest.', en: 'Rain in the west.' });
  assert.deepEqual(list(1), [first[0], 'Il pleut à l’ouest.', ...first.slice(1)]);
  assert.equal(line(atelier, 1, 'lines', 1).en, 'Rain in the west.');
  atelier.list({ path: 'PEOPLE.1.lines', op: 'up', index: 1, was: 'Il pleut à l’ouest.' });
  assert.equal(list(1)[0], 'Il pleut à l’ouest.');
  atelier.list({ path: 'PEOPLE.1.lines', op: 'remove', index: 0, was: 'Il pleut à l’ouest.' });
  assert.equal(read('src/story.js'), before);
  assert.doesNotMatch(read('src/english.js'), /Rain in the west/);
  const some = list(0, 'sometimes');
  atelier.list({ path: 'PEOPLE.0.sometimes', op: 'add', index: some.length - 1, was: some.at(-1), value: { when: 'roses', say: 'Des roses, ici.' } });
  assert.match(read('src/story.js'), /\n {6}\{ when: 'roses', say: 'Des roses, ici\.' \},\n/);
  assert.match(check(), /Rien à redire/);
});

test('it refuses what would break the game or somebody else’s work', (t) => {
  const { atelier, root, read } = copy(t);
  const { path, fr } = line(atelier, 0, 'lines', 0);
  assert.throws(() => atelier.edit({ file: 'story.js', path, was: 'autre chose', fr: 'x' }), /a changé/);
  assert.throws(() => atelier.edit({ file: 'story.js', path: 'PEOPLE.0.id', was: 'iain', fr: 'ian' }), /sert au code/);
  assert.throws(() => atelier.edit({ file: '../package.json', path, was: fr, fr: 'x' }), /inconnu/);
  assert.throws(() => atelier.list({ path: 'PEOPLE.0.offers', op: 'remove', index: 0, was: 'convois' }), /fixe/);
  atelier.edit({ file: 'story.js', path, was: fr, fr: 'Un, deux.' });
  writeFileSync(join(root, 'src/story.js'), read('src/story.js') + '\n// somebody else\n');
  assert.throws(() => atelier.back(), /Je n’annule rien/);
  assert.match(read('src/story.js'), /Un, deux\.[^]*somebody else/);
});

test('a find is moved, and the scenes only speak of texts that exist', (t) => {
  const { atelier, read } = copy(t);
  atelier.move({ id: 'plume', map: [210.04, 316] });
  assert.match(read('src/systems/finds.js'), /id: 'plume'.*map: \[210, 316\]/);
  const { tables, spoken, scenes } = atelier.state();
  const known = new Set([...JSON.stringify([tables, spoken]).matchAll(/"fr":("(?:[^"\\]|\\.)*")/g)].map((m) => JSON.parse(m[1])));
  const told = [...scenes.beats.flatMap((b) => b.lines.map((l) => l.text)), ...scenes.unused.map((u) => u.text)];
  assert.deepEqual(told.filter((text) => !known.has(text)), []);
});

test('questions are created, made from a line and removed', (t) => {
  const { atelier, read, check } = copy(t);
  const calum = () => atelier.state().tables.PEOPLE[1];
  const before = read('src/story.js');
  const had = calum().asks.length; // his question about the man with the tape measure
  const add = (value) => atelier.ask({ path: 'PEOPLE.1.asks', value, en: { name: 'How old is he?', reply: 'Nine.' } });
  add({ art: 'chien-assis', name: 'Il a quel âge ?', reply: 'Neuf ans.' });
  assert.deepEqual([calum().asks[had].name.en, calum().asks[had].reply.en], ['How old is he?', 'Nine.']);
  assert.throws(() => add({ art: 'chien-assis', name: 'Et toi ?', reply: 'Pareil.' }), /dessin sert déjà/);
  assert.throws(() => add({ art: '../secret', name: 'Et toi ?', reply: 'Pareil.' }), /Choisis un dessin/);
  const { fr, en } = calum().lines[1];
  atelier.list({ path: 'PEOPLE.1.lines', op: 'ask', index: 1, was: fr, value: { art: 'ui-carte', name: 'Et le Hollandais ?' }, en: { name: 'And the Dutchman?' } });
  assert.deepEqual([calum().asks[had + 1].reply.fr, calum().asks[had + 1].reply.en, calum().asks[had + 1].name.en], [fr, en, 'And the Dutchman?']);
  assert.ok(!calum().lines.some((l) => l.fr === fr));
  assert.match(check(), /Rien à redire/);
  atelier.back();
  atelier.list({ path: 'PEOPLE.1.asks', op: 'remove', index: had, was: 'Neuf ans.' });
  assert.equal(read('src/story.js'), before);
  assert.doesNotMatch(read('src/english.js'), /How old is he/);
  atelier.ask({ path: 'PEOPLE.2.winter.asks', value: { art: 'phare', name: 'Et le phare ?', reply: 'Il tourne.' } });
  assert.equal(atelier.state().tables.PEOPLE[2].winter.asks.length, 1);
  assert.match(check(), /Rien à redire/);
});

test('things in a room are moved, added and removed, and rooms.json keeps its shape', (t) => {
  const { atelier, read, check } = copy(t);
  const file = 'src/world/rooms.json';
  const before = read(file);
  assert.equal(writeRooms(JSON.parse(before)), before);
  const things = () => atelier.state().rooms.allume.things;
  const cup = things().find((it) => it.id === 'tasse');
  const change = (id, was, now, list = 'things') => atelier.room({ room: 'allume', changes: [{ list, id, was, now }] });
  change('tasse', cup, { ...cup, at: [0.5, 0.91, -0.30004] });
  assert.deepEqual(things().find((it) => it.id === 'tasse').at, [0.5, 0.91, -0.3]);
  assert.throws(() => change('tasse', cup, cup), /a changé/);
  change('horloge', undefined, { id: 'horloge', what: 'clock', at: [0, 1.6, -2.1], when: ['january'] });
  assert.equal(things().at(-1).id, 'horloge');
  change('horloge', things().at(-1));
  change('leeds', [-1.35, 2.25, -1.1], [-1, 2, -1], 'looks');
  change('wall', '#d9b465', '#c0a060', 'inks');
  assert.deepEqual([atelier.state().rooms.allume.looks.leeds, atelier.state().rooms.allume.inks.wall], [[-1, 2, -1], '#c0a060']);
  assert.match(check(), /Rien à redire/);
  for (let i = 0; i < 5; i++) atelier.back();
  assert.equal(read(file), before);
  // What the game could not build, or counts on
  const add = (it) => change(it.id, undefined, it);
  for (const bad of [{ what: 'piano' }, { at: [0, NaN, 0] }, { when: ['mars'] }, { ink: 'red' }, { what: 'drawing', art: '../secret' }, { what: 'drawing', art: 'inconnu' }, { look: 'rien' }, { w: -1 }]) {
    assert.throws(() => add({ id: 'x', what: 'cup', at: [0, 0, 0], ...bad }), /saurait pas construire/, JSON.stringify(bad));
  }
  const torch = atelier.state().rooms.attente.things.find((it) => it.id === 'torche');
  assert.throws(() => atelier.room({ room: 'attente', changes: [{ list: 'things', id: 'torche', was: torch }] }), /sert à l’histoire/);
  assert.throws(() => atelier.room({ room: 'attente', changes: [{ list: 'people', id: 0, was: atelier.state().rooms.attente.people[0] }] }), /saurait pas/);
  assert.equal(read(file), before);
});

test('something to look at is written, told by day and taken away, with its place and its translation', (t) => {
  const { atelier, read, check } = copy(t);
  const files = ['src/story.js', 'src/english.js', 'src/world/rooms.json'];
  const before = files.map(read);
  const what = (room, name) => atelier.state().tables.INSIDE[room].what[name];
  atelier.look({ room: 'allume', name: 'horloge', texts: [{ fr: "L'horloge retarde.", en: 'The clock is slow.' }], at: [0, 1.9, -1], thing: 'poele' });
  assert.deepEqual([what('allume', 'horloge')[0].fr, what('allume', 'horloge')[0].en], ['L’horloge retarde.', 'The clock is slow.']);
  assert.equal(atelier.state().rooms.allume.things.find((it) => it.id === 'poele').look, 'horloge');
  assert.match(check(), /Rien à redire/);
  const days = [{ fr: 'L’horloge retarde.' }, null, { fr: 'Elle s’est arrêtée.', en: 'It has stopped.' }];
  assert.throws(() => atelier.look({ room: 'allume', name: 'horloge', was: ['autre chose'], texts: days }), /a changé/);
  atelier.look({ room: 'allume', name: 'horloge', was: ['L’horloge retarde.'], texts: days });
  assert.deepEqual(what('allume', 'horloge').map((l) => l?.en ?? null), ['The clock is slow.', null, 'It has stopped.']);
  assert.throws(() => atelier.look({ room: 'allume', name: 'horloge', was: ['L’horloge retarde.', null, 'Elle s’est arrêtée.'], texts: [null, null, null] }), /vide/);
  atelier.look({ room: 'allume', name: 'horloge', was: ['L’horloge retarde.', null, 'Elle s’est arrêtée.'] });
  assert.equal(read('src/story.js'), before[0]);
  assert.doesNotMatch(read('src/english.js'), /The clock is slow|It has stopped/);
  assert.equal(atelier.state().rooms.allume.things.find((it) => it.id === 'poele').look, undefined);
  // The first of a room, the last one, and a room with nothing left to look at
  for (const name of ['table', 'tablier', 'panier', 'laine', 'westerns']) atelier.look({ room: 'barrieres', name, was: what('barrieres', name).map((l) => l?.fr ?? null) });
  assert.deepEqual(atelier.state().tables.INSIDE.barrieres.what, {});
  atelier.look({ room: 'barrieres', name: 'chaise', texts: [{ fr: 'Une chaise.' }], at: [0, 1, 0] });
  assert.equal(what('barrieres', 'chaise')[0].fr, 'Une chaise.');
  assert.match(check(), /Rien à redire/);
  for (let i = 0; i < 9; i++) atelier.back();
  assert.deepEqual(files.map(read), before);
});

test('a point goes from idea to game and back, with its translation and its note', (t) => {
  const { atelier, read, check } = copy(t);
  const before = [read('src/points.js'), read('src/english.js'), read('tools/atelier/pistes.json')];
  const n = atelier.ideas().length;
  const value = { kind: 'carte', map: [520.04, 150], art: 'van-tasse', family: 'lande', name: 'Une tasse à l’essai', text: "Elle n'a plus d'anse...", en: { name: 'A trial cup', text: 'No handle left.' }, reach: 40 };
  const id = atelier.point({ value, game: false });
  assert.equal(id, 'une-tasse-a-l-essai');
  assert.deepEqual([atelier.ideas().length, read('src/points.js')], [n + 1, before[0]]);
  const idea = atelier.ideas().at(-1);
  assert.deepEqual([idea.map, idea.text, idea.reach], [[520, 150], 'Elle n’a plus d’anse…', undefined]);
  atelier.note({ key: idea.text, state: 'ok' });

  atelier.point({ id, was: idea, value: { ...idea, text: 'Elle n’a plus d’anse.' }, game: true });
  const live = () => atelier.state().tables.POINTS.find((p) => p.id.fr === id);
  assert.deepEqual([live().name.en, live().text.en, live().family.fr, atelier.ideas().length], ['A trial cup', 'No handle left.', 'lande', n]);
  assert.equal(atelier.state().notes['Elle n’a plus d’anse.'].state, 'ok');
  assert.match(check(), /Rien à redire/);

  atelier.move({ id, map: [530, 160.04] });
  assert.deepEqual(live().map, [530, 160]);
  const was = { name: live().name.fr, text: live().text.fr };
  // The same point becomes a thought, without a place
  atelier.point({ id, was, value: { ...value, ...was, kind: 'pensee', map: null, when: 'rain', round: 1 }, game: true });
  assert.deepEqual([live().map, live().art, live().when.fr, live().round, live().text.en], [undefined, undefined, 'rain', 1, 'No handle left.']);
  assert.match(check(), /Rien à redire/);

  atelier.point({ id, was, value: { ...value, ...was }, game: false });
  assert.deepEqual([read('src/points.js'), read('src/english.js')], before.slice(0, 2));
  assert.equal(atelier.ideas().at(-1).en.name, 'A trial cup');
  atelier.point({ id, was, value: null, game: false });
  assert.equal(read('tools/atelier/pistes.json'), before[2]);
  atelier.back();
  assert.equal(atelier.ideas().length, n + 1);
});

test('a point that would break the game is refused', (t) => {
  const { atelier } = copy(t);
  const value = { kind: 'objet', map: [520, 150], art: 'van-tasse', name: 'Essai', text: 'Un essai.' };
  const make = (more, game = true) => () => atelier.point({ value: { ...value, ...more }, game });
  assert.throws(make({ kind: 'autre' }), /Choisis ce que/);
  assert.throws(make({ art: '../secret' }), /dessin/);
  assert.throws(make({ map: null }), /sur la carte/);
  assert.throws(make({ map: [5000, 1] }), /sur la carte/);
  assert.throws(make({ kind: 'carte', family: 'constructor' }), /famille/);
  assert.throws(make({ kind: 'pensee', when: 'neige' }), /Moment/);
  assert.throws(make({ text: ' ' }), /Écris le texte/);
  assert.throws(make({ name: '' }), /nom/);
  assert.equal(make({ name: 'Plume' })(), 'plume-2'); // a find has that name
  assert.throws(() => atelier.point({ id: 'plume-2', was: { name: 'Plume', text: 'autre' }, value, game: true }), /a changé/);
});

test('two files do not give the atelier a table of the same name', () => {
  const names = ['story.js', 'world/places.js', 'systems/finds.js', 'systems/journey.js', 'points.js'].flatMap((file) =>
    [...readFileSync(join(home, 'src', file), 'utf8').matchAll(/^export const (\w+)/gm)].map((m) => m[1]));
  assert.deepEqual(names.filter((name, i) => names.indexOf(name) !== i), []);
});
