import { translateTree } from '../../src/english.js';
import { PEOPLE, VILLAGERS, visit } from '../../src/story.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { following, canSleep, newJournal, days } from '../../src/systems/journey.js';
import { say, join } from '../../src/language.js';
import { pack, recover, unpack } from '../../src/systems/save.js';

test('both calendars include the promised Thursday and keep the two endings distinct', () => {
  for (const november of [false,true]) {
    const j = {...newJournal(), november};
    const path = [];
    while (j.stage !== 'april') {
      assert.equal(canSleep(j,false), false);
      j.stage = following(j);
      path.push(j.stage);
      assert.ok(days[j.stage] && path.length < 5);
    }
    assert.deepEqual(path, [...(november?['november']:[]),'january','thursday','april']);
    assert.equal(canSleep(j,true), false);
    j.end = 'ticket';
    assert.equal(following(j), null);
    j.end = 'keys';
    j.stage = following(j);
    assert.equal(j.stage,'stay');
    assert.match(days[j.stage].title,/15 avril/);
    assert.ok(canSleep(j,true));
  }
});

const old = { version:2, rev:3, journal:newJournal(), entries:[], car:{xyz:[12,3,7],yaw:0},things:[],names:[],lent:{},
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

test('folding a letter or cancelling the November choice never skips a season', () => {
  const j = newJournal();
  assert.equal(canSleep(j,true), false);
  j.mail.october = {type:'list'};
  assert.equal(canSleep(j,true), false);
  j.november = false;
  assert.equal(canSleep(j,true), true);
  j.stage = following(j);
  assert.equal(j.stage,'january');
  assert.equal(canSleep(j,true), false);
  j.mail.january = {type:'photo'};
  assert.equal(canSleep(j,true), true);
  j.stage = following(j);
  assert.equal(canSleep(j,false), false);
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
