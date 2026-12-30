// A loch lies in the land: its banks come down to the slope around, and the square they are worked out in does not show
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { inflateSync } from 'node:zlib';

registerHooks({ load: (url, context, next) => (url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url))}` } : next(url, context)) });
const { pressLochs } = await import('../../src/world/lochs.js');
const island = new URL('../../src/island/', import.meta.url);
const { size: [NX, NZ], cell, range: [low, high] } = JSON.parse(readFileSync(new URL('roads.json', island)));

// The land as island.js reads it
const bytes = inflateSync(readFileSync(new URL('height.bin', island)));
const heights = new Float32Array(NX * NZ);
for (let z = 0, i = 0; z < NZ; z++) {
  for (let x = 0, code = 0; x < NX; x++, i++) {
    code = (code + bytes[i] * 256 + bytes[i + heights.length]) & 0xffff;
    heights[i] = low + (code / 65535) * (high - low);
  }
}
const [X0, Z0] = [(-(NX - 1) * cell) / 2, -1325];
const at = (x, z) => heights[Math.round((z - Z0) / cell) * NX + Math.round((x - X0) / cell)];
const squares = [];
pressLochs((u, v) => [(u - 480) * 5, (v - 360) * 5], at, (x, z, r, to) => {
  const square = { x, z, r, edge: 0 };
  for (let gz = Math.ceil((z - r - Z0) / cell); gz <= (z + r - Z0) / cell; gz++) {
    for (let gx = Math.ceil((x - r - X0) / cell); gx <= (x + r - X0) / cell; gx++) {
      const [px, pz, i] = [X0 + gx * cell, Z0 + gz * cell, gz * NX + gx];
      const was = heights[i];
      heights[i] = to(px, pz, was);
      if (Math.max(Math.abs(px - x), Math.abs(pz - z)) > r - cell) square.edge = Math.max(square.edge, Math.abs(heights[i] - was));
    }
  }
  squares.push(square);
});

test('nothing is left standing at the edge of the square', () => {
  for (const { x, z, edge } of squares) assert.ok(edge < 0.4, `${edge.toFixed(1)} m at ${Math.round(x)}, ${Math.round(z)}`);
});
if (process.env.SHOW) console.log(squares);
