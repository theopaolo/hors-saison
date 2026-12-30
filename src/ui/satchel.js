import { tr } from '../language.js';
import { artUrl } from '../world/paint.js';
import { $, centreOf, el } from './dom.js';

// What is in the satchel is laid in a ring around you. You point at a thing, or step through them, and take it.
// A library book you can open: jacket, spine, pages. The jacket is one picture, spine on its left.
function book({ art, name }) {
  const jacket = artUrl(art);
  const node = el('span', { className: 'tome' }, el('i', { className: 'first' }), el('i', { className: 'pages' }), el('i', { className: 'spine' }), el('span', { className: 'board' }, el('img', { src: jacket, alt: name })));
  node.style.setProperty('--jacket', `url("${jacket}")`);
  return node;
}

export function createSatchel({ contents, centre, onToggle, onPick }) {
  const root = $('ring');
  const nameEl = $('ring-name');
  let tools = [];
  let picked = -1;
  let isOpen = false;
  let mid = { x: 0, y: 0 };

  function pick(i) {
    if (i === picked) return;
    picked = i;
    if (i >= 0) onPick();
    tools.forEach((t, k) => t.node.classList.toggle('picked', k === i));
    nameEl.textContent = i < 0 ? '' : tools[i].name;
    root.classList.toggle('choosing', i >= 0);
  }

  // Usually the satchel, but the same ring holds out books on a doorstep
  function open(things = contents()) {
    if (isOpen) return;
    isOpen = true;
    // Things keep their size and the ring widens to fit them. They shrink once it reaches the edge of the window.
    const base = Math.min(innerHeight * 0.273, innerWidth * 0.36);
    const share = Math.min(0.75, 1.8 * Math.sin(Math.PI / Math.max(2, things.length))); // size of a thing, as a part of the radius
    const widest = (Math.min(innerHeight, innerWidth) * 0.47) / (1 + share / 2);
    const radius = Math.max(base, Math.min((base * 0.75) / share, widest));
    const size = radius * share;
    const margin = radius + size / 2 + 8;
    const c = centre();
    mid = {
      x: Math.min(Math.max(c.x, margin), innerWidth - margin),
      y: Math.min(Math.max(c.y, margin), innerHeight - margin),
    };
    const pair = things.length === 2;
    root.classList.toggle('pair', pair);
    const label = things.length === 3 ? 0.66 : 0.24;
    root.style.cssText = `--x:${mid.x}px;--y:${mid.y}px;--radius:${radius}px;--base:${base}px;--size:${size}px;--name:${label}`;
    root.querySelectorAll('.tool').forEach((n) => n.remove());
    tools = things.map((item, i, all) => {
      const t = { ...item, name: tr(item.name) };
      const node = el('button', { type: 'button', className: 'tool', tabIndex: -1 }, t.art.startsWith('livre-') ? book(t) : el('img', { src: artUrl(t.art), alt: pair ? '' : t.name }));
      if (pair) node.append(el('span', { className: 'answer', textContent: t.name }));
      const angle = -90 + (i * 360) / all.length;
      node.style.cssText = `--angle:${angle}deg;--delay:${i * 0.035}s;--lean:${(Math.random() * 16 - 8).toFixed(1)}deg`;
      root.append(node);
      return { ...t, node, angle };
    });
    picked = -2;
    pick(-1);
    root.classList.add('open');
    onToggle(true);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    root.classList.remove('open');
    onToggle(false);
  }

  function confirm() {
    const tool = tools[picked];
    const from = tool ? centreOf(tool.node) : null;
    close();
    if (tool) tool.run(from);
  }

  function point(dx, dy) {
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    const gap = (t) => Math.abs(((a - t.angle + 540) % 360) - 180);
    pick(tools.reduce((best, t, i) => (gap(t) < gap(tools[best]) ? i : best), 0));
  }
  const follow = (e) => {
    const [dx, dy] = [e.clientX - mid.x, e.clientY - mid.y];
    if (Math.hypot(dx, dy) < 46) pick(-1);
    else point(dx, dy);
  };
  root.addEventListener('pointermove', follow);
  root.addEventListener('pointerdown', follow); // a finger lands without moving first
  root.addEventListener('click', confirm);

  return {
    open,
    close,
    confirm,
    point,
    step: (d) => pick(picked < 0 ? 0 : (picked + d + tools.length) % tools.length),
    get isOpen() {
      return isOpen;
    },
    get hasChoice() {
      return picked >= 0;
    },
  };
}
