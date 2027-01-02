import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatOf, createPace } from '../../src/render/pace.js';

// A machine that needs `fixed` ms for everything but pixels, and `pixels` ms for all of them, on a screen of so many hertz
function play(hertz, fixed, pixels, { then = hertz, pocket = false } = {}) {
  const pace = createPace(1 / hertz, 0.62, () => {}, pocket);
  const run = (now, seconds) => {
    let frame = 0;
    for (let t = 0; t < seconds; t += frame) pace.feel((frame = Math.max(Math.max(1, Math.ceil((pace.hold / 1000) * now)) / now, (fixed + pixels * pace.share ** 2) / 1000)));
    return Math.round(1 / frame);
  };
  run(hertz, 60);
  return { fps: run(then, 20), share: +pace.share.toFixed(2) };
}

test('the beat of the screen comes through a busy loading', () => {
  const times = (hertz, late) => Array.from({ length: 300 }, (_, i) => i).filter((i) => i % 10 >= late).map((i) => (i * 1000) / hertz);
  for (const hertz of [60, 90, 120, 144]) for (const late of [0, 3, 6]) assert.ok(Math.abs(beatOf(times(hertz, late)) - 1 / hertz) < 1e-6, `${hertz} Hz, ${late} late`);
  assert.equal(beatOf(times(30, 0)), 1 / 60); // held at 30: sixty is still what we aim for
  assert.equal(beatOf([]), 1 / 60);
});

test('a machine that keeps up keeps its pixels', () => {
  for (const hertz of [30, 60, 90, 120, 144]) assert.deepEqual(play(hertz, 1, 5), { fps: hertz, share: 1 });
});

test('a fast screen is worth one step of pixels, then a steady sixty with all of them', () => {
  assert.deepEqual(play(120, 2, 9), { fps: 120, share: 0.8 });
  assert.deepEqual(play(120, 2, 12), { fps: 60, share: 1 });
  assert.deepEqual(play(90, 3, 15.5), { fps: 54, share: 1 }); // half of 90 would be too few
});

test('a window that moves to a slower screen keeps its sixty', () => {
  assert.deepEqual(play(120, 2, 12, { then: 60 }), { fps: 60, share: 1 });
});

test('a slow machine gives up pixels, unless that changes nothing', () => {
  assert.deepEqual(play(60, 3, 30), { fps: 60, share: 0.64 });
  assert.equal(play(60, 3, 60).share, 0.62);
  assert.deepEqual(play(60, 40, 2), { fps: 24, share: 1 });
  assert.deepEqual(play(120, 40, 2), { fps: 24, share: 1 });
});

test('a telephone stops at sixty, then at a steady thirty with its pixels back', () => {
  const pocket = true;
  assert.deepEqual(play(120, 2, 3, { pocket }), { fps: 60, share: 1 }); // it could do 120, and would be hot
  assert.deepEqual(play(60, 3, 20, { pocket }), { fps: 60, share: 0.8 });
  for (const hertz of [60, 120]) assert.deepEqual(play(hertz, 12, 20, { pocket }), { fps: 30, share: 1 });
  assert.deepEqual(play(60, 10, 35, { pocket }), { fps: 30, share: 0.8 });
  assert.equal(play(60, 45, 2, { pocket }).share, 1); // pixels are not the trouble
});

test('a hitch changes nothing', () => {
  for (const hertz of [60, 120]) {
    const pace = createPace(1 / hertz, 0.62, () => assert.fail('repainted'));
    for (let i = 0; i < 2000; i++) pace.feel(i % 400 === 399 ? 0.5 : 1 / hertz);
  }
});
