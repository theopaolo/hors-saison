import assert from 'node:assert/strict';
import test from 'node:test';
import { createWeatherSystem } from '../../src/systems/weather.js';

// The evening that only lasts as long as you stay in the wood: see dusk() in src/world/wonders.js
const box = () => new Proxy(function () {}, { get: (t, k) => (k === 'intensity' ? 0 : k === 'x' ? 2048 : k === 'right' ? 70 : box()), set: () => true, apply: () => box() });
function sky(id) {
  const w = createWeatherSystem({}, box(), box(), box());
  w.show(id);
  return { w, go(seconds, options) { for (let t = 0; t < seconds; t += 0.05) w.update(0.05, { x: 0, y: 0, z: 0, clone: box() }, 'exterior', 0, false, options); return w.snapshot().id; } };
}

test('dusk falls in the wood, and the day comes back behind you', () => {
  const { w, go } = sky('golden');
  assert.equal(go(15, { evening: true }), 'dusk');
  assert.ok(w.current.darkness > 0.8);
  assert.equal(go(400, { evening: true }), 'dusk');
  assert.notEqual(go(12, { evening: false }), 'dusk');
  assert.ok(w.current.darkness < 0.6 && !w.passing);
});
test('sit through it and it becomes a night like any other', () => {
  const { go } = sky('golden');
  go(5, { evening: true });
  go(150, { evening: true, resting: true });
  assert.equal(go(20, { evening: false }), 'night');
});
test('an evening you have waited for becomes night on the road, and the night stays', () => {
  const { go } = sky('dusk');
  assert.equal(go(200, {}), 'dusk');
  assert.equal(go(20, {}), 'night');
  assert.equal(go(1000, {}), 'night');
});
test('a night is not turned back into an evening', () => assert.equal(sky('night').go(5, { evening: true }), 'night'));
test('it does not fall in the rain', () => assert.equal(sky('rain').go(5, { evening: true }), 'rain'));
test('a game saved in the wood goes on in the same light', () => {
  const [a, b] = [sky('golden'), sky('mist')];
  a.go(5, { evening: true });
  b.w.restore(a.w.snapshot(), 'mist');
  assert.equal(b.go(5, { evening: true }), 'dusk');
  assert.notEqual(b.go(5, { evening: false }), 'dusk');
});
