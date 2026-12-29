import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { open } from '../atelier/source.mjs';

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
  assert.deepEqual(Object.keys(all).sort(), ['calum', 'catriona', 'effie', 'iain', 'ishbel', 'roy', 'una']);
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
  assert.equal(calum().asks, undefined);
  const add = (value) => atelier.ask({ path: 'PEOPLE.1.asks', value, en: { name: 'How old is he?', reply: 'Nine.' } });
  add({ art: 'chien-assis', name: 'Il a quel âge ?', reply: 'Neuf ans.' });
  assert.deepEqual([calum().asks[0].name.en, calum().asks[0].reply.en], ['How old is he?', 'Nine.']);
  assert.throws(() => add({ art: 'chien-assis', name: 'Et toi ?', reply: 'Pareil.' }), /dessin sert déjà/);
  assert.throws(() => add({ art: '../secret', name: 'Et toi ?', reply: 'Pareil.' }), /Choisis un dessin/);
  const { fr, en } = calum().lines[1];
  atelier.list({ path: 'PEOPLE.1.lines', op: 'ask', index: 1, was: fr, value: { art: 'ui-carte', name: 'Et le Hollandais ?' }, en: { name: 'And the Dutchman?' } });
  assert.deepEqual([calum().asks[1].reply.fr, calum().asks[1].reply.en, calum().asks[1].name.en], [fr, en, 'And the Dutchman?']);
  assert.ok(!calum().lines.some((l) => l.fr === fr));
  assert.match(check(), /Rien à redire/);
  atelier.back();
  atelier.list({ path: 'PEOPLE.1.asks', op: 'remove', index: 0, was: 'Neuf ans.' });
  assert.equal(read('src/story.js'), before);
  assert.doesNotMatch(read('src/english.js'), /How old is he/);
  atelier.ask({ path: 'PEOPLE.2.winter.asks', value: { art: 'phare', name: 'Et le phare ?', reply: 'Il tourne.' } });
  assert.equal(atelier.state().tables.PEOPLE[2].winter.asks.length, 1);
  assert.match(check(), /Rien à redire/);
});
