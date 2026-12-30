import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS, family, readable, rebind, validButtons } from '../../src/player/pad.js';

// What Chromium gives for an 8BitDo Pro 2 over Bluetooth on a Mac
function raw({ press = [], axes = {} } = {}) {
  const at = [0, 0, 0, -1, -1, 0, 0, 0, 0, 9 / 7];
  return { id: '8BitDo Pro 2 (Vendor: 2dc8 Product: 6006)', mapping: '', connected: true,
    axes: Object.assign(at, axes), buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: press.includes(i), value: +press.includes(i) })) };
}
const pressed = (pad) => readable([pad]).buttons.flatMap((b, i) => (b.pressed ? [i] : []));

test('a pad left alone presses nothing, before and after its first word', () => {
  assert.deepEqual(pressed(raw()), []);
  assert.deepEqual(pressed(raw({ axes: { 3: 0, 4: 0, 9: 0 } })), []);
  assert.deepEqual(readable([raw()]).axes, [0, 0, 0, 0]);
});

test('the letters on the pad are the letters of the game', () => {
  for (const [from, to] of [[1, 0], [0, 1], [4, 2], [3, 3], [6, 4], [7, 5], [11, 9]]) assert.deepEqual(pressed(raw({ press: [from] })), [to]);
});

test('right stick, triggers and cross', () => {
  assert.deepEqual(readable([raw({ axes: { 2: 0.5, 5: -0.7 } })]).axes, [0, 0, 0.5, -0.7]);
  assert.equal(readable([raw({ axes: { 3: 1 } })]).buttons[7].value, 1);
  assert.equal(readable([raw({ axes: { 4: 1 } })]).buttons[6].value, 1);
  const ways = [[12], [12, 15], [15], [13, 15], [13], [13, 14], [14], [12, 14]];
  ways.forEach((want, n) => assert.deepEqual(pressed(raw({ axes: { 9: (2 * n) / 7 - 1 } })), want));
});

test('a pad the browser knows goes first, as it is', () => {
  const known = { id: 'Xbox 360 (STANDARD GAMEPAD Vendor: 045e Product: 028e)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: [] };
  assert.equal(readable([null, raw(), known]), known);
  assert.equal(readable([null, null]), null);
});

test('a button that changes hands leaves no action without one', () => {
  const map = rebind(ACTIONS, 'horn', 4);
  assert.deepEqual([map.horn, map.flash], [4, 5]);
  assert.equal(rebind(ACTIONS, 'horn', 11).horn, 11);
  assert.deepEqual(rebind(ACTIONS, 'horn', 5), ACTIONS);
  assert.ok(validButtons(map));
  for (const bad of [undefined, {}, { ...ACTIONS, horn: 0 }, { ...ACTIONS, horn: 7 }]) assert.ok(!validButtons(bad));
});

test('the player can say which letters are on the pad', () => {
  const xbox = { id: 'Xbox 360', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 0, value: +(i === 0) })) };
  assert.deepEqual([readable([xbox]), readable([xbox], 'nintendo')].map((p) => p.buttons.findIndex((b) => b.pressed)), [0, 1]);
  assert.equal(family('DualSense Wireless Controller'), 'playstation');
  assert.equal(family('DualSense Wireless Controller', 'xbox'), 'xbox');
});
