// Reads src/story.js the way the game does and says what would break or look wrong. Run: node tools/story.mjs
import { existsSync, readFileSync } from 'node:fs';
import { ARRIVAL, ATLAS, BEACH, BOOKS, CARDS, ENDING, ENVELOPE, GIVEN, HUTS, INSIDE, KNOCKS, LOOKS, LOST, MY_CARD, NOTES, PEOPLE, RADIO, ROOF, ROOM, ROUNDS, VILLAGERS, visit } from '../src/story.js';
import { POINTS, WHENS } from '../src/points.js';

const src = (file) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const places = [...src('world/places.js').matchAll(/id: '(\w+)'/g)].map((m) => m[1]);
const whens = ['rain', 'rainOut', 'rainIn', 'dusk', ...PEOPLE.map((p) => p.id), ...Object.keys(BOOKS)];
const bad = [];
const drawn = (art) => existsSync(new URL(`../src/art/${art}.webp`, import.meta.url));
const must = (ok, why, text) => ok || bad.push(`${why} : ${text}`);

for (const [i, { morning, ...others }] of GIVEN.entries()) {
  must(ROUNDS[i], 'cadeaux sans tournée', String(i));
  for (const id of [...morning, ...Object.values(others)]) must(ROOM[id] && existsSync(new URL(`../src/art/cadeau-${id}.webp`, import.meta.url)), 'cadeau sans nom ou sans dessin', id);
  for (const id of Object.keys(others)) must(PEOPLE.some((p) => p.id === id), 'cadeau de personne', id);
}
const spoken = [ENDING.offer, ...ROUNDS.map((d) => d.start), ...Object.values(NOTES.places)];
for (const [i, d] of ROUNDS.entries()) {
  must(d.letter?.title && d.letter?.body && d.title && d.body && BEACH[i], 'page ou lettre manquante', d.date);
}
for (const p of PEOPLE) {
  must(p.offers.length === 3 && p.offers.every((id) => BOOKS[id] && p.on[id]), 'trois livres et leurs réponses attendus', p.name);
  const fall = visit(p, 0);
  spoken.push(...fall.greet, ...fall.lines, ...p.sometimes.map((l) => l.say));
  for (const l of p.sometimes) must(whens.includes(l.when), `« ${l.when} » n’est pas un moment`, l.say);
  for (const { asks = [], lines } of [p, p.winter, p.spring]) {
    must(asks.length <= 6 && new Set(asks.map((q) => q.art)).size === asks.length && lines.length, 'six questions au plus, un dessin différent pour chacune, et une réplique pour la suite', p.name);
    for (const q of asks) must(q.name.length <= 42 && drawn(q.art), 'question trop longue ou sans dessin', q.name);
    spoken.push(...asks.map((q) => q.reply));
  }
  for (const { book, reply } of fall.choices) {
    const winter = visit({ ...p, lent: book }, 1);
    must(winter.greet[0] === p.winter.returns[book], 'mauvais souvenir du livre', book);
    must(winter.choices.length === 2, 'deux gestes attendus', p.name);
    spoken.push(reply, ...winter.greet, ...winter.lines);
    for (const favour of winter.choices) {
      must(favour.name && favour.memory && existsSync(new URL(`../src/art/${favour.art}.webp`, import.meta.url)), 'geste ou illustration manquante', p.name);
      const spring = visit({ ...p, lent: book, favour }, 2);
      must(spring.greet[0] === favour.april && !spring.choices, 'adieu sans lien avec le geste', favour.name);
      spoken.push(favour.reply, ...spring.greet, ...spring.lines);
    }
  }
}
// The crossing, the atlas, and the questions that wait for something you have seen
spoken.push(...ARRIVAL.letter, ARRIVAL.greet, ARRIVAL.ishbel, ARRIVAL.read, ARRIVAL.good, ARRIVAL.mother, ATLAS.back, ATLAS.thanks);
for (const text of [...ARRIVAL.why, ...ARRIVAL.aloud, ARRIVAL.pick]) must(text.length <= 34, 'réponse trop longue', text);
must(drawn('portrait-passeuse') && drawn('objet-atlas') && ENVELOPE.october, 'dessin ou texte de l’arrivée manquant', 'ARRIVAL');
const errands = [...src('systems/narrative.js').match(/const ERRANDS = \{[^]*?\n {2}\};/)[0].matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]);
for (const q of [...PEOPLE, ...VILLAGERS.map((v) => v.rounds[0])].flatMap((p) => p.asks || [])) must(!q.after || errands.includes(q.after), `« ${q.after} » n’est pas dans ERRANDS`, q.name);
// Indoors, out of doors, and what people have lost
for (const v of VILLAGERS) {
  must(v.rounds.length === ROUNDS.length && drawn(`portrait-${v.id}`), 'trois tournées et un portrait attendus', v.name);
  for (const { greet, asks = [], lines = [] } of v.rounds) {
    if (!greet) continue;
    must(asks.length >= 2 && asks.length <= 6 && lines.length, 'questions ou répliques manquantes', greet);
    for (const q of asks) must(q.name.length <= 42 && drawn(q.art), 'question trop longue ou sans dessin', q.name);
    spoken.push(greet, ...asks.map((q) => q.reply), ...lines);
  }
}
for (const l of LOST) {
  must([...PEOPLE, ...VILLAGERS].some((p) => p.id === l.to) && drawn(`objet-${l.id}`), 'objet perdu sans propriétaire ou sans dessin', l.id);
  spoken.push(l.reply);
}
// On the roof of the van, and on its wireless
for (const it of ROOF) must(src('vehicle/roof.js').includes(`  ${it.id}() {`) && it.name.length <= 34, 'objet du toit que le jeu ne sait pas construire, ou au nom trop long', it.id);
spoken.push(RADIO.reply, RADIO.far);
must(RADIO.ask.length <= 34, 'question trop longue', RADIO.ask);
for (const [id, tape] of Object.entries(RADIO.tapes)) must(tape.name.length <= 34 && drawn(`van-cassette-${id}`), 'cassette sans dessin ou au nom trop long', id);
for (const v of VILLAGERS) for (const q of v.rounds.flatMap((r) => r.asks || [])) {
  must(!q.tape || RADIO.tapes[q.tape], 'cassette qui n’existe pas', q.name);
  must(!q.gift || (ROOM[q.gift] && src('vehicle/room.js').includes(`  ${q.gift}: { w:`)), 'cadeau que le fourgon ne connaît pas', q.name);
}
const seen = [...ROOF.map((it) => it.text), RADIO.first, ...RADIO.waves.flatMap((w) => [w.cut, w.full]), ...Object.values(RADIO.tapes).flatMap((t) => [t.got, t.text]), ...Object.values(LOOKS), ...KNOCKS, ...Object.values(HUTS).flat().flatMap((r) => [r.see, ...r.cakes.map((c) => c.text)]), ...LOST.map((l) => l.found), ...Object.values(INSIDE).flatMap((r) => Object.values(r.what).flat().filter(Boolean))];
for (const text of seen) must(text.length <= 150, `trop long à lire en passant, ${text.length} signes`, text);
for (const rounds of Object.values(HUTS)) {
  must(rounds.length === ROUNDS.length, 'trois tournées attendues', rounds[0].see);
  for (const c of rounds.flatMap((r) => r.cakes)) must(c.name.length <= 34 && drawn(c.art), 'gâteau sans dessin ou au nom trop long', c.name);
}
// The rooms, as the atelier leaves them in world/rooms.json
const rooms = JSON.parse(src('world/rooms.json'));
const kinds = [...src('world/things.js').matchAll(/^ {2}(\w+): \{ name:/gm)].map((m) => m[1]);
for (const [id, { things, looks }] of Object.entries(rooms)) {
  for (const name of new Set([...Object.keys(looks), ...Object.keys(INSIDE[id].what)])) must(looks[name] && INSIDE[id].what[name], `texte sans place ou place sans texte, ${id}`, name);
  for (const it of things) {
    must(kinds.includes(it.what) && (!it.art || existsSync(new URL(`../src/art/${it.art}.webp`, import.meta.url))), `objet que le jeu ne sait pas construire, ${id}`, it.id);
    must(!it.look || looks[it.look], `objet lié à un texte qui n’existe pas, ${id}`, it.id);
  }
}
// What the atelier has put on the map
const ids = [...Object.keys(LOOKS), ...LOST.map((l) => l.id), ...[...src('systems/finds.js').matchAll(/\{ id: '([\w-]+)'/g)].map((m) => m[1]), ...POINTS.map((p) => p.id)];
for (const p of POINTS) {
  must(ids.filter((id) => id === p.id).length === 1, 'deux choses portent le même nom', p.id);
  must(p.text && (p.map || p.kind === 'pensee'), 'point sans texte ou sans place', p.name);
  must(!p.when || WHENS.includes(p.when), `« ${p.when} » n’est pas un moment`, p.name);
  must(!['objet', 'carte'].includes(p.kind) || drawn(p.art), 'point sans dessin', p.name);
  must(!/[{}]/.test(p.text), 'un nom entre accolades ne marche que dans une réplique', p.text);
  must(p.text.length <= 150, `trop long à lire en passant, ${p.text.length} signes`, p.text);
}
const heard = new Set();
for (const text of new Set(spoken)) {
  if (!text) {
    bad.push('Réplique manquante sur un parcours.');
    continue;
  }
  must(text.length <= 220, `trop long, ${text.length} signes`, text);
  for (const [, id] of text.matchAll(/\{(\w+)\}/g)) {
    must(places.includes(id), 'lieu inconnu', text);
    heard.add(id);
  }
}
for (const id of places) must(heard.has(id), 'nom jamais prononcé', id);

const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const day = (text) => {
  const [d, m, y] = text.split(' ');
  return Date.UTC(+y, MONTHS.indexOf(m), parseInt(d)) / 864e5;
};
const first = day('15 oct. 1997'); // a Wednesday of hers. Yours have no date.
for (const c of CARDS) for (const [title, date] of c.loans) must((first - day(date)) % 14 === 0, `pas un mercredi de tournée, chez ${c.name}`, `${title}, ${date}`);
for (const { date } of ROUNDS) must(/^\D+ \d{4}$/.test(date), 'une saison n’a pas de jour', date);

for (const file of ['story.js', 'world/places.js', 'systems/finds.js', 'points.js']) {
  for (const [, text] of src(file).matchAll(/'([^'\n]*)'/g)) must(!/[—;·]/.test(text), 'tiret long, point-virgule ou point médian', text);
}
console.log(bad.length ? bad.join('\n') : 'Rien à redire.');
process.exitCode = bad.length ? 1 : 0;
