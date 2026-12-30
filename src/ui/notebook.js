import { artUrl } from '../world/paint.js';
import { FAMILIES } from '../systems/finds.js';
import { $, centreOf, el, openFrom, slideTo } from './dom.js';

// How much of a page each entry takes. A page holds 12.
const SPACE = { note: 7, photo: 6, find: 3 };
const TURN_MS = 600;

// One paper notebook. Notes, photos and found things are stuck in as they come, nothing is listed or counted.
export function createNotebook(audio) {
  const dialog = $('book-dialog');
  const cardDialog = $('card-dialog');
  const [left, right] = dialog.querySelectorAll('.page');
  const entries = [];
  let pages = [];
  let spread = 0;
  let settle; // puts down at once the leaf that is still turning

  function add(entry) {
    if (entry.type === 'note') audio.hand('pencil');
    entries.push({ ...entry, lean: (Math.random() * 4 - 2).toFixed(1) });
  }

  function paginate() {
    pages = [[]];
    let used = 0;
    for (const e of entries) {
      if (used + SPACE[e.type] > 12) {
        pages.push([]);
        used = 0;
      }
      pages.at(-1).push(e);
      used += SPACE[e.type];
    }
  }

  const DRAW = {
    note: (e) => el('article', { className: 'note' }, el('h3', { textContent: e.title }), el('p', { textContent: e.body })),
    photo: (e) => el('figure', { className: 'photo' }, el('img', { src: e.dataUrl, alt: e.caption }), el('figcaption', { textContent: e.caption })),
    find: (e) => {
      const node = el('button', { type: 'button', className: 'stuck' }, picture(e.item), el('span', { textContent: e.item.name }));
      node.addEventListener('click', (ev) => {
        ev.stopPropagation();
        showCard(e.item, centreOf(node));
      });
      return node;
    },
  };

  function fill(page, index) {
    page.replaceChildren(
      ...(pages[index] || []).map((e) => {
        const node = DRAW[e.type](e);
        node.style.setProperty('--lean', `${e.lean}deg`);
        return node;
      })
    );
    page.classList.toggle('more', page === left ? index > 0 : index + 1 < pages.length);
  }

  function open(from) {
    settle?.();
    paginate();
    spread = Math.floor((pages.length - 1) / 2);
    fill(left, spread * 2);
    fill(right, spread * 2 + 1);
    openFrom(dialog, from);
    slideTo(pages.length % 2 ? left : right); // the last page written
  }

  // A leaf with two faces swings over the spine. What it uncovers is already in place underneath.
  function turn(dir) {
    settle?.();
    const next = spread + dir;
    if (next < 0 || next * 2 >= pages.length) return;
    audio.hand('page');
    const [uncovered, covered] = dir > 0 ? [right, left] : [left, right];
    const front = uncovered.cloneNode(true);
    const back = el('div', { className: covered.className });
    fill(back, next * 2 + (dir > 0 ? 0 : 1));
    front.classList.add('front');
    back.classList.add('back');
    const leaf = el('div', { className: `leaf ${dir > 0 ? 'fwd' : 'bwd'}`, ariaHidden: true }, front, back);
    fill(uncovered, next * 2 + (dir > 0 ? 1 : 0));
    dialog.querySelector('.book').append(leaf);
    slideTo(dir > 0 ? left : right, 'smooth');
    spread = next;
    const timer = setTimeout(() => settle?.(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TURN_MS);
    settle = () => {
      clearTimeout(timer);
      fill(covered, next * 2 + (dir > 0 ? 0 : 1));
      leaf.remove();
      settle = null;
    };
  }

  left.addEventListener('click', () => turn(-1));
  right.addEventListener('click', () => turn(1));
  dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());

  /* ---------- Cards ---------- */
  function picture(item) {
    const node = el('div', { className: 'picture' }, el('img', { src: artUrl(item.art), alt: '' }));
    node.style.backgroundImage = `url("${artUrl(`fond-${item.family}`)}")`;
    return node;
  }

  function showCard(item, from) {
    const card = el(
      'article',
      { className: `card ${item.family}` },
      picture(item),
      el('h3', { textContent: item.name }),
      el('p', { textContent: item.text }),
      el('footer', { textContent: FAMILIES[item.family] })
    );
    card.style.setProperty('--size', Math.min(8, Math.sqrt(4800 / item.text.length)).toFixed(2)); // long captions are written smaller
    $('card-stage').replaceChildren(card);
    openFrom(cardDialog, from);
  }

  cardDialog.addEventListener('click', () => cardDialog.close());
  cardDialog.addEventListener('pointermove', (e) => {
    const stage = $('card-stage');
    const r = stage.getBoundingClientRect();
    const lim = (v) => Math.max(-0.8, Math.min(0.8, v));
    const nx = lim((e.clientX - r.left) / r.width - 0.5);
    const ny = lim((e.clientY - r.top) / r.height - 0.5);
    stage.style.cssText = `--shift-x:${nx * 5}px;--shift-y:${ny * 5}px;--gleam:${Math.min(0.55, Math.hypot(nx, ny)).toFixed(2)}`;
  });

  const last = () => entries.findLast((e) => e.type !== 'note');

  return { entries, add, last, open, turn, showCard, dialog, cardDialog };
}
