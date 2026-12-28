import { artUrl } from '../world/paint.js';
import WORDS from './lettres.json';

let count = 0;

// A cut-out word. Each letter has its own mask, so CSS can ink them one after the other.
// Words cut in white take the colour of the text.
export function painted(name, tinted = true) {
  const { w, h, cuts } = WORDS[name];
  const id = `cut-${++count}`;
  const box = `x="0" y="0" width="${w}" height="${h}"`;
  const picture = `<image href="${artUrl(name)}" width="${w}" height="${h}"/>`;
  return `<svg class="painted" viewBox="0 0 ${w} ${h}" style="--h:${h}" aria-hidden="true">
    <mask id="${id}" maskUnits="userSpaceOnUse" ${box} fill="#fff">${cuts.map(([x, wide], i) => `<rect x="${x}" width="${wide}" height="${h}" style="--i:${i}"/>`).join('')}</mask>
    ${tinted ? `<mask id="${id}-ink" maskUnits="userSpaceOnUse" ${box}>${picture}</mask>` : ''}
    <g mask="url(#${id})">${tinted ? `<rect ${box} fill="currentColor" mask="url(#${id}-ink)"/>` : picture}</g></svg>`;
}

// The title is laid down while the island loads
document.querySelector('#title-screen h1').insertAdjacentHTML('afterbegin', painted('ui-titre', false));
