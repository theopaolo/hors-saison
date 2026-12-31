import { translateTree } from '../../src/english.js';
import { CARDS, PEOPLE, VILLAGERS, visit } from '../../src/story.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { berth, cardDue, following, canSleep, indoors, newJournal, notYet, owesLetter, days } from '../../src/systems/journey.js';
import { say, join } from '../../src/language.js';
import { pack, recover, unpack } from '../../src/systems/save.js';

test('autumn, winter with its day with Roy, spring, and the two endings stay distinct', () => {
  const j = newJournal();
  const path = [];
  while (j.stage !== 'april') {
    assert.equal(canSleep(j,false), false);
    j.stage = following(j);
    path.push(j.stage);
    assert.ok(days[j.stage].until && path.length < 5);
  }
  assert.deepEqual(path, ['january','thursday','april']);
  assert.equal(canSleep(j,true), false);
  j.end = 'ticket';
  assert.equal(following(j), null);
  j.end = 'keys';
  j.stage = following(j);
  assert.equal(j.stage,'stay');
  assert.ok(canSleep(j,true));
});

test('the postman is at Rhona’s at night, and at the pier in January when you are', () => {
  const [day, night] = [{ darkness: 0.1 }, { darkness: 1 }];
  assert.equal(berth({ stage: 'october' }, day, 10), null);
  assert.equal(berth({ stage: 'october' }, night, 10), 'baie');
  assert.equal(berth({ stage: 'january' }, day, 10), 'attente');
  assert.equal(berth({ stage: 'january' }, day, 900), null, 'on his round');
  assert.equal(berth({ stage: 'january' }, night, 10), 'baie');
});

test('no season is called by a day', () => {
  for (const { date, title } of Object.values(days)) assert.doesNotMatch(date + title, /\d+ (oct|nov|janv|avr)|1er|lundi|jeudi/i);
});

const old = { version:3, rev:3, journal:newJournal(), entries:[], car:{xyz:[12,3,7],yaw:0},things:[],names:[],lent:{},
  visits:{people:Object.fromEntries(PEOPLE.map(p => [p.id,{said:0}])),villagers:{},rooms:{},read:[],looks:[],lost:{},triggered:[],calls:[]} };

test('missing print, invalid date or broken location falls back to preceding checkpoint', () => {
  const kept = (next, prints = []) => recover([old,next], prints).rev;
  const next = { ...old, rev:4, entries:[{type:'photo',photo:0}] };
  assert.equal(kept(next), 3);
  assert.equal(kept(next, ['']), 3);
  assert.equal(kept(next, ['data:image/jpeg;base64,hi']), 4);
  for (const patch of [{villagers:{una:null}}, {lost:{balle:'gone'}}, {rooms:{lampe:[42]}}, {calls:[{}]}, {people:{}}]) {
    assert.equal(kept({ ...old, rev:4, visits:{...old.visits,...patch} }), 3);
  }
  for (const patch of [{journal:{stage:'lost'}}, {car:{xyz:[1,NaN,3]}}, {entries:[null]}, {version:1},
                       {journal:{...old.journal,stage:'april'}}, {walker:{xyz:[1,0,3],yaw:0,door:'closed'}}]) {
    assert.equal(kept({ ...old, rev:4, ...patch }), 3);
  }
  assert.equal(recover([{version:1}, null], []), undefined);
});

test('a thing, a villager or a room the save has not heard of does not spoil it', () => {
  const visits = { ...old.visits, lost:{balle:'back'}, villagers:{una:{asked:['0:ui-carte']}}, rooms:{lampe:{sucre:[0]}} };
  assert.equal(recover([{ ...old, visits }], []).visits.lost.balle, 'back');
});

test('what is written is kept in both languages, ids are left alone', () => {
  const title = say('Face B', 'Side B');
  const whole = join(title, ' ', say('fin', 'end'));
  const kept = pack({ stage:title, title, body:whole, text:'Iain' });
  assert.deepEqual(kept, { stage:'Face B', title:{fr:'Face B',en:'Side B'}, body:{fr:'Face B fin',en:'Side B end'}, text:'Iain' });
  assert.deepEqual(unpack(kept), { stage:'Face B', title:'Face B', body:'Face B fin', text:'Iain' });
});

test('a season only ends with a letter to Ishbel, and the winter writes its own after the day with Roy', () => {
  const j = newJournal();
  assert.ok(owesLetter(j));
  assert.equal(canSleep(j,true), false);
  j.mail.october = {type:'list'};
  assert.equal(canSleep(j,true), true);
  j.stage = following(j);
  assert.equal(owesLetter(j), false);
  assert.equal(canSleep(j,false), false);
  assert.equal(canSleep(j,true), true);
  j.stage = following(j);
  assert.equal(j.stage,'thursday');
  assert.equal(canSleep(j,true), false);
  j.mail.thursday = {type:'photo'};
  assert.equal(canSleep(j,true), true);
});

test('English visits keep the book, the favour and every local place name', () => {
  const tags = line => line.match(/\{\w+\}/g)?.sort() ?? [];
  for (const original of PEOPLE) {
    const reader = translateTree(structuredClone(original));
    assert.deepEqual(reader.offers, original.offers);
    for (const lent of reader.offers) {
      for (const [index, favour] of reader.winter.choices.entries()) {
        const fr = { ...original, lent, favour: original.winter.choices[index] };
        const en = { ...reader, lent, favour };
        for (const round of [0, 1, 2]) {
          const lines = visit(fr, round).greet;
          const translated = visit(en, round).greet;
          assert.equal(translated.length, lines.length);
          for (const [i, line] of lines.entries()) {
            assert.notEqual(translated[i], line, line);
            assert.deepEqual(tags(translated[i]), tags(line));
          }
        }
      }
    }
  }
});

test('questions keep one id each within a round', () => {
  for (const v of VILLAGERS) for (const { asks = [] } of v.rounds) assert.equal(new Set(asks.map(q => q.art)).size, asks.length);
});

test('Iain and Calum go in when it pours and at night, and nobody misses an errand for it', () => {
  const [dry, shower, rain, dusk, night] = [[0, 0.05], [0.3, 0.4], [1, 0.55], [0, 0.88], [0, 1]].map(([rain, darkness]) => ({ rain, darkness }));
  const met = { stage: 'october', arrival: null };
  for (const id of ['iain', 'calum']) {
    assert.deepEqual([dry, shower, dusk, rain, night].map((sky) => indoors(id, met, sky)), [false, false, false, true, true], id);
    assert.equal(indoors(id, met, shower, true), true, 'once inside they wait for the end of the shower');
    assert.equal(indoors(id, met, dry, true), false);
  }
  assert.equal(indoors('iain', { stage: 'october', arrival: 'keys' }, night), false, 'he has your keys');
  assert.equal(indoors('iain', { stage: 'january', arrival: null }, dry), true);
  assert.equal(indoors('calum', { stage: 'thursday', arrival: null }, night), false, 'he is at the hospital, Roy waits at the gate');
});

test('the ring fills up during the first autumn, and holds everything after it', () => {
  const j = newJournal();
  const known = new Set();
  const left = () => notYet(j, (id) => known.has(id));
  const counts = ['pier', 'keys', 'van', 'met', null].map((arrival) => ((j.arrival = arrival), left().length));
  assert.deepEqual(counts, [7, 7, 5, 4, 2]);
  Object.assign(j, { arrival: 'van', away: true }); // off without giving Iain his book
  assert.deepEqual(left(), ['ui-klaxon', 'van-phare']);
  known.add('first_sheep').add('spot_traffic');
  assert.deepEqual(left(), []);
  assert.deepEqual(notYet({ ...newJournal(), stage: 'january' }, () => false), []);
});

test('the cards come to hand one by one, and the one of the place you are in is there', () => {
  const j = newJournal();
  const lent = {};
  const box = (here) => CARDS.filter((c) => cardDue(c, j, lent, here)).map((c) => c.id).join(' ');
  assert.equal(box(), 'ishbel iain');
  for (const c of CARDS) if (c.place) assert.ok(box(c.place).includes(c.id), c.id);
  lent.iain = ['', ''];
  assert.equal(box(), 'ishbel iain calum');
  lent.calum = ['', ''];
  assert.equal(box(), 'ishbel iain calum effie');
  Object.assign(j, { read: true, met: { catriona: true } });
  assert.equal(box(), 'ishbel iain calum effie una catriona');
  j.stage = 'january';
  assert.equal(box(), CARDS.map((c) => c.id).join(' '));
});
