// Every conversation of the game, walked to its end: nothing is said twice, and nobody talks for ever
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';

// The page, the pictures and the letters are left out. What the card would show ends up in "card".
const card = (globalThis.card = {});
const fakes = {
  'ui/dom.js': `const node = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, dataset: {}, matches: () => false, addEventListener() {}, querySelector: () => node(), replaceChildren() {}, setAttribute() {}, firstChild: {} });
    const nodes = {}; export const $ = (id) => (nodes[id] ||= node()); export const el = (tag, props) => props; export const show = () => {};`,
  'ui/speech.js': `export const utter = (says, then) => { card.says = says.map((s) => s.textContent ?? s).join(''); card.then = then; card.open = true; };
    export const hush = () => { card.open = false; }; export const press = () => false, isTalking = () => false, isAsking = () => false;`,
  'world/places.js': 'export const PLACES = [];',
  'ui/post.js': 'export const reply = () => null;',
  'world/paint.js': `import { existsSync } from 'node:fs'; export const artUrl = (name) => existsSync(new URL('../art/' + name + '.webp', import.meta.url)) && (card.art = name);`,
};
registerHooks({ load(url, context, next) {
  const fake = Object.keys(fakes).find((file) => url.endsWith('/src/' + file));
  if (fake) return { format: 'module', shortCircuit: true, source: fakes[fake] };
  return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url))}` } : next(url, context);
} });
const { createNarrative } = await import('../../src/systems/narrative.js');
const { newJournal } = await import('../../src/systems/journey.js');
const { HUTS, LOOKS, LOST, PEOPLE, VILLAGERS } = await import('../../src/story.js');

const at = { x: 0, y: 0, z: 0 };
const quiet = new Proxy({}, { get: () => () => {} });
function game({ stage, radio, carried, compass, atlas, arrival = null }) {
  const journal = Object.assign(newJournal(), { stage, arrival, radio, atlas, ...(compass && compass !== 'found' && { compass }), gifts: ['couverture', 'linaigrette', 'echarpe'], roy: { mode: 'car' } });
  const people = PEOPLE.map((p) => ({ ...p, position: at, said: 0, ...(stage !== 'october' && { lent: p.offers[0], favour: p.winter.choices[0] }) }));
  const spots = (ids) => Object.fromEntries(ids.map((id) => [id, { position: at }]));
  const props = { people, landmarks: [], shut: [], beachSeat: { position: { x: 99, z: 99 }, radius: 1 }, outside: { lost: spots(LOST.map((l) => l.id)), looks: spots(Object.keys(LOOKS)), huts: spots(Object.keys(HUTS)) } };
  const rooms = { rooms: {}, out: new Set(), active: { door: at } };
  const foot = { state: { active: true, moving: 0, room: null, position: at }, goBeside() {} };
  const shelf = { read: ({ done }) => done({}), record: ({ done }) => done({}), listen: () => (journal.listened = true), openShelf: ({ choices, onLend }) => onLend({ name: 'livre', reply: 'Merci pour le livre.', ...choices[0] }) };
  const narrative = createNarrative(props, { looks: [], items: compass ? [{ id: 'compas', found: true, position: at }] : [], nearest: () => null, putBack() {} }, quiet, { learn: () => false, local: (id) => id }, quiet, quiet, quiet, { rain: 1, darkness: 1 }, rooms, foot, () => {},
    { journal, scenes: shelf, settings: { manual: false }, ready: () => false, checkpoint() {}, radio: () => ({ give() {}, mend: () => (journal.radio = 'fixed') }), openVan() {} });
  if (carried) for (const l of narrative.lost) l.state = 'carried';
  // Stands in front of somebody, alone with them
  const look = (who, indoors) => {
    const folk = { id: who.id, position: at, mesh: { position: at }, tall: 1.8 };
    foot.state.room = indoors ? { folk: [folk], looks: [], way: { x: 9, z: 9 } } : null;
    for (const p of people) p.position = !indoors && p.id === who.id ? at : { x: 999, z: 999 };
    narrative.look(at, foot, { position: { x: 500, z: 500 }, yaw: 0 }, () => {});
    return narrative.action?.person?.id === who.id;
  };
  return { narrative, look, people, journal };
}

// Presses the key until they have nothing left, and answers with the reply that choose picks
const faces = new Set();
function talk({ narrative, look }, who, indoors, choose) {
  const said = [];
  const hear = () => {
    if (!card.says) return;
    assert.ok(!card.says.includes('~'), card.says);
    said.push(card.says);
    faces.add(card.art);
  };
  let presses = 0;
  while (look(who, indoors)) {
    assert.ok(++presses < 80, `${who.id} never stops: ${said.slice(-4).join(' | ')}`);
    card.says = '';
    narrative.use();
    hear();
    const next = card.open && card.then?.();
    if (!next?.replies) continue;
    assert.ok(next.replies.length <= 4 && next.replies.at(-1).leaves, `a way out on the last line, ${who.id}`);
    card.says = '';
    choose(next.replies).run();
    hear();
  }
  return said;
}

const everybody = [...PEOPLE, ...VILLAGERS];
for (const stage of ['october', 'january', 'thursday', 'april', 'stay']) {
  for (const more of [{}, { radio: 'heard', carried: true }]) {
    test(`${stage}${more.radio ? ', with their things and a broken radio' : ''}: everybody comes to an end and says nothing twice`, () => {
      for (const who of everybody) for (const indoors of who.rounds ? [true] : [false, true]) {
        if (who.rounds && !who.rounds[{ october: 0, january: 1, thursday: 1, april: 2, stay: 2 }[stage]].greet) continue;
        for (const pick of [(r) => r[0], (r) => r.at(-2)]) {
          const said = talk(game({ stage, ...more }), who, indoors, pick);
          assert.equal(new Set(said).size, said.length, `${who.id} repeats: ${said.filter((s, i) => said.indexOf(s) !== i)}`);
          assert.ok(indoors || stage !== 'october' || said.length > 3, `${who.id} says ${said.length} lines`);
        }
      }
    });
  }
}
test('a mark in front of a line shows the other face, and everybody has one', () => {
  for (const { id } of everybody) assert.ok(faces.has(`portrait-${id}`) && faces.has(`portrait-${id === 'effie' ? 'effie-chez' : id}-2`), id);
});
test('with their first book each reader gives you something, in a sentence that fits on the card', () => {
  for (const [id, words] of [['iain', 'mon affiche'], ['calum', 'la ficelle'], ['effie', 'la lampe en sortant']]) {
    const who = PEOPLE.find((p) => p.id === id);
    const said = talk(game({ stage: 'october' }), who, id === 'effie', (r) => r[0]).filter((line) => line.includes(words));
    assert.equal(said.length, 1, id);
    const more = said[0].length - who.on[who.offers[0]].length;
    for (const reply of Object.values(who.on)) assert.ok(reply.length + more <= 220, `${id}, ${reply.length + more} signs`);
  }
});
test('what a villager offers in a reply waits in the van', () => {
  for (const [stage, id, gift] of [['october', 'hector', 'disquette'], ['october', 'rhona', 'oeuf'], ['april', 'hector', 'colis'], ['april', 'murdo', 'rouleau'], ['april', 'agnes', 'epreuve']]) {
    const g = game({ stage });
    talk(g, VILLAGERS.find((v) => v.id === id), true, (r) => r[0]);
    assert.equal(g.journal.gifts.filter((it) => it === gift).length, 1, `${id}, ${gift}`);
  }
});
test('leaving ends the talk and leaves the rest for later', () => {
  const g = game({ stage: 'october' });
  const hector = VILLAGERS.find((v) => v.id === 'hector');
  assert.ok(g.look(hector, true));
  g.narrative.use();
  card.then().replies.at(-1).run();
  assert.equal(card.open, false);
  assert.ok(g.look(hector, true), 'he still has something to say');
});
test('on the pier Iain asks for a book before the van opens', () => {
  const g = game({ stage: 'october', arrival: 'pier' });
  const said = talk(g, PEOPLE.find((p) => p.id === 'iain'), false, (r) => r[0]);
  assert.equal(g.journal.arrival, 'keys');
  assert.ok(said.some((line) => line.includes('guerre navale')), said.join(' | '));
});
test('when it rains Calum has one line for the gate and one for his kitchen', () => {
  for (const inside of [false, true]) {
    const g = game({ stage: 'october' });
    const calum = PEOPLE.find((p) => p.id === 'calum');
    g.people.find((p) => p.id === 'calum').indoors = inside;
    const said = talk(g, calum, inside, (r) => r[0]).join(' ');
    assert.deepEqual([said.includes('gondoler'), said.includes('Il te le dirait lui-même')], [!inside, inside]);
  }
});

test('the compass goes from the grave to Calum, to Ishbel, and back', () => {
  const calum = PEOPLE.find((p) => p.id === 'calum');
  const about = (more) => talk(game(more), calum, false, (r) => r.find((q) => q.name === 'J’ai trouvé ce compas.') || r[0]).filter((l) => /compas|posé sur cette tombe/.test(l));
  assert.equal(about({ stage: 'october' }).length, 0, 'nothing before you have found it');
  assert.match(about({ stage: 'october', compass: 'found' }).join(), /^Il n’était pas perdu[^]*N’en parle pas à Ishbel/);
  assert.match(about({ stage: 'january', compass: 'calum' }).join(), /^Demain, j’emporte le compas/);
  assert.match(about({ stage: 'january', compass: 'found' }).join(), /^Il n’était pas perdu[^]*Demain, j’emporte le compas/);
  assert.match(about({ stage: 'april', compass: 'grave' }).join(), /^J’ai montré le compas à Ishbel/);
  assert.match(about({ stage: 'april', compass: 'found' }).join(), /^Il n’était pas perdu[^]*l’avais\.$/, 'too late for the hospital');
});

test('Catriona and Una each ask you not to tell the other', () => {
  const [catriona, una] = ['catriona', 'una'].map((id) => VILLAGERS.find((v) => v.id === id));
  const all = (g, who) => talk(g, who, true, (r) => r[0]).join(' | ');
  const turnTo = (g, stage) => { g.journal.stage = stage; g.narrative.restore(); };
  const g = game({ stage: 'october', atlas: 'given' });
  assert.doesNotMatch(all(g, una), /vitrine/i, 'not before Catriona has spoken of it');
  assert.match(all(g, catriona), /Sa vitrine est la première lampe/);
  assert.match(all(g, una), /Je sais. C’est pour elle[^]*Ne lui dis rien/);
  turnTo(g, 'january');
  assert.match(all(g, una), /pas voulu s’engager/);
  assert.doesNotMatch(all(g, catriona), /Sa vitrine/, 'she does not say it twice');
  turnTo(g, 'april');
  assert.match(all(g, catriona), /Oui, de Leeds[^]*cinq heures dix[^]*Ne lui dis rien/);
  assert.doesNotMatch(all(game({ stage: 'april', atlas: 'given' }), catriona), /Leeds|vitrine/, 'nothing about a lamp you have not heard of');
});
