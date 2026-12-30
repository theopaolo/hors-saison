import { NAMES } from '../player/pad.js';
import { artUrl } from '../world/paint.js';
import { el } from './dom.js';

// A pad on the table: the body is painted, what moves is drawn over it. Same numbers as the standard order.
const FACE = [[488, 236], [535, 189], [441, 189], [488, 142]]; // below, right, left, above
const CROSS = [[0, -31], [0, 31], [-31, 0], [31, 0]];
const [HIGH, LOW] = [[150, 184], [240, 266]];
const round = (i, x, y, r) => `<g data-n="${i}"><circle cx="${x}" cy="${y}" r="${r}"/><text x="${x}" y="${y}"></text></g>`;
const bar = (i, x, y, w, h, tilt) => `<g data-n="${i}" transform="rotate(${tilt} ${x} ${y})"><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2.6}"/><rect class="fill" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${h / 2.6}"/><text x="${x}" y="${y}"></text></g>`;
const stick = (i, x, y) => `<circle class="well" cx="${x}" cy="${y}" r="45"/>${round(i, x, y, 31)}`;

export function createPadPicture() {
  const node = el('div', { className: 'pad-picture', ariaHidden: true }, el('img', { alt: '', src: artUrl('ui-manette') }));
  node.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 640 440"></svg>');
  const svg = node.lastChild;
  let parts = [];
  let drawn = '';

  function draw(family, id) {
    // Sony and 8BitDo put the cross above and the stick below, the others the other way round
    const [cross, left] = family === 'playstation' || /2dc8/i.test(id) ? [HIGH, LOW] : [LOW, HIGH];
    const letters = family === 'nintendo' ? [1, 0, 3, 2] : [0, 1, 2, 3]; // A is on the right, B below
    svg.innerHTML = bar(6, 146, 38, 92, 40, -7) + bar(7, 494, 38, 92, 40, 7) + bar(4, 142, 84, 124, 30, -7) + bar(5, 498, 84, 124, 30, 7)
      + letters.map((i, at) => round(i, ...FACE[at], 25)).join('')
      + CROSS.map(([x, y], at) => `<g data-n="${12 + at}"><rect x="${cross[0] + x - 15}" y="${cross[1] + y - 15}" width="30" height="30" rx="5"/><text x="${cross[0] + x}" y="${cross[1] + y}"></text></g>`).join('')
      + bar(8, 278, 160, 38, 22, 0) + bar(9, 362, 160, 38, 22, 0) + stick(10, ...left) + stick(11, 400, 266);
    parts = Array.from({ length: 16 }, (_, i) => svg.querySelector(`[data-n="${i}"]`));
    parts.forEach((part, i) => (part.lastChild.textContent = i === 8 || i === 9 ? '' : NAMES[family][i]));
  }

  return {
    node,
    name(family, id) {
      if (drawn !== (drawn = family + id)) draw(family, id);
    },
    light({ axes, buttons }) {
      parts.forEach((part, i) => {
        part.classList.toggle('on', !!buttons[i]?.pressed);
        part.style.setProperty('--in', (buttons[i]?.value || 0).toFixed(2));
      });
      [10, 11].forEach((i, at) => (parts[i].style.translate = `${(axes[at * 2] * 16).toFixed(1)}px ${(axes[at * 2 + 1] * 16).toFixed(1)}px`));
    },
  };
}
