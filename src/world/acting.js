import { wind } from './paint.js';

// Everything alive is played like a film shot on paper: one drawing, held for so many twelfths of a second, then the next.
export const SHOT = 1 / 12;
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // then nobody moves on the spot, they only breathe

// film('mouton', '. 20, mache 3') is the drawing "mouton" for twenty shots, then "mouton-mache" for three
export const film = (who, cues) => cues.split(',').map((cue) => {
  const [pose, shots] = cue.trim().split(' ');
  return [pose === '.' ? who : `${who}-${pose}`, shots * SHOT];
});

// Nobody counts at the same speed, so two animals playing the same film drift apart
export const actor = (more) => ({ film: null, at: 0, left: 0, done: true, pace: 0.86 + Math.random() * 0.3, ...more });

export function play(a, next) {
  a.film = next;
  a.at = 0;
  a.left = next[0][1];
  a.done = false;
}

// The drawing for now. done turns true once the film has been through. The last drawing stays until somebody plays another.
export function shoot(a, dt) {
  a.left -= dt * a.pace;
  while (a.left <= 0 && !a.done) {
    if (a.at + 1 === a.film.length) a.done = true;
    else a.left += a.film[++a.at][1];
  }
  return a.film[a.at][0];
}

export const oneOf = (list) => list[Math.floor(Math.random() * list.length)];

// The gusts that cross the grass (gustAt in paint.js), for whoever has hair. 0 is still air, 1 the front of a gust.
const fract = (v) => v - Math.floor(v);
function hash(x, y) {
  [x, y] = [fract(x * 0.1031), fract(y * 0.103)];
  const d = x * (y + 33.33) + y * (x + 33.33);
  return fract((x + y + d * 2) * (x + d) * 7.13);
}
function noise(x, y) {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [u, v] = [x - i, y - j];
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  const [a, b, c, d] = [hash(i, j), hash(i + 1, j), hash(i, j + 1), hash(i + 1, j + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function gustAt(x, z) {
  const along = x * 0.92 + z * 0.39 - wind.uTime.value * (5 + wind.uWind.value * 9);
  const across = z * 0.92 - x * 0.39;
  const t = Math.min(1, Math.max(0, (noise(along * 0.055, across * 0.017) * 0.75 + noise(along * 0.16, across * 0.06) * 0.25 - 0.48) / 0.28));
  return t * t * (3 - 2 * t);
}
