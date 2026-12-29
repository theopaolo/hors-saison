import test from 'node:test';
import assert from 'node:assert/strict';
import { behindHill } from '../../src/render/unseen.js';

const eye = { x: 0, y: 2, z: 0 };
const ball = (x, y, z, radius) => ({ center: { x, y, z }, radius });
const flat = () => 0;
const ridge = (high, from = -Infinity, to = Infinity) => (x, z) => (Math.abs(x - 200) < 15 && z > from && z < to ? high : 0); // along z, 200 m away

test('flat ground hides nothing', () => assert.equal(behindHill(flat, eye, ball(400, 1, 0, 1)), false));
test('a high ridge hides what is behind it', () => assert.equal(behindHill(ridge(20), eye, ball(400, 1, 0, 1)), true));
test('not what stands in front of it', () => assert.equal(behindHill(ridge(20), eye, ball(150, 1, 0, 1)), false));
test('nor what rises above it', () => assert.equal(behindHill(ridge(20), eye, ball(400, 45, 0, 1)), false));
test('a ridge that only just covers it leaves it in, for the eye moves on', () => assert.equal(behindHill(ridge(3), eye, ball(400, 1, 0, 1)), false));
test('a hill that covers the middle and not the end of a long thing leaves it in', () => assert.equal(behindHill(ridge(30, -8, 8), eye, ball(400, 1, 0, 28)), false));
test('nothing close goes, for its shadow may show', () => assert.equal(behindHill((x) => (x > 40 && x < 60 ? 30 : 0), eye, ball(100, 1, 0, 1)), false));
test('looking down from a height, the far side of a thing counts too', () => assert.equal(behindHill((x) => (Math.abs(x - 300) < 15 ? 47 : 0), { x: 0, y: 100, z: 0 }, ball(420, 0, 0, 20)), false));
