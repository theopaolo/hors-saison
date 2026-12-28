export const $ = (id) => document.getElementById(id);

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

export const show = (node, on) => node.classList.toggle('shown', on);

// Lays a dialog down from the side of a point on screen: CSS slides it 14 px from --from-x and --from-y, and back on close.
export function openFrom(dialog, { x, y }) {
  const [dx, dy] = [x - innerWidth / 2, y - innerHeight / 2];
  const k = 14 / (Math.hypot(dx, dy) || 1);
  dialog.style.setProperty('--from-x', `${dx * k}px`);
  dialog.style.setProperty('--from-y', `${dy * k}px`);
  if (!dialog.open) dialog.showModal();
}

export const centreOf = (node) => {
  const r = node.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
};
