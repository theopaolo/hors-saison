// The bookcase of the van: every book stands on a shelf, inside the case, and nothing covers the places where things go
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { CASE, GAP, createBooks } from '../../src/vehicle/books.js';
import { BOOKS } from '../../src/story.js';

const [, , ROW, HIGH] = CASE.rows;
const gaps = [[ROW, 0.72], [ROW, 1.0], [ROW, 1.28], [HIGH, 0.68]]; // as in vehicle/room.js
const material = new THREE.MeshBasicMaterial();
const { own, up, down, root } = createBooks({ gaps, mine: Object.keys(BOOKS), material, jacket: () => material });
const box = (mesh) => new THREE.Box3().setFromObject(mesh);

test('no corner is lost', () => {
  root.traverse((o) => o.geometry && assert.ok(o.geometry.attributes.position.array.every(Number.isFinite)));
});
test('the books you lend stand side by side, clear of the gaps', () => {
  const all = own.map(box);
  for (const [i, b] of all.entries()) {
    assert.ok(b.max.z < CASE.to && b.min.z > CASE.from && b.min.x > CASE.back && b.max.x < CASE.front, own[i].userData.id);
    assert.ok(b.min.y >= HIGH - 1e-6 && b.max.y < CASE.top - 0.024, own[i].userData.id);
    if (i) assert.ok(b.max.z <= all[i - 1].min.z + 1e-6, `${own[i].userData.id} is inside its neighbour`);
  }
  assert.ok(all.at(-1).min.z > 0.68 + GAP / 2);
});
test('the books that come down fit between the others, and lie flat', () => {
  for (const [i, mesh] of up.entries()) {
    const b = box(mesh);
    assert.ok(b.max.z - b.min.z <= GAP && Math.abs((b.max.z + b.min.z) / 2 - gaps[i][1]) < 0.01, `gap ${i + 1}`);
    assert.ok(Math.abs(box(down[i]).max.y - down[i].userData.tall) < 0.01, `pile ${i + 1}`);
  }
});
