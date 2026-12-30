// Browsers put the best known pads in the standard order. The others arrive as their maker numbered them.
// An 8BitDo Pro 2 over Bluetooth is one of those: right stick on axes 2 and 5, triggers on 3 and 4, cross on 9.
// ponytail: every unknown pad with ten axes is read this way. Add a table by id if another one disagrees.
const BUTTONS = [0, 1, 3, 4, 6, 7, , , 10, 11, 13, 14]; // where each standard button is, triggers apart
const NINTENDO = /057e|2dc8.*6006/i; // A on the right and B below: the game goes by the letters

const button = (value) => ({ pressed: value > 0.12, value });
// An axis says exactly 0 until it first moves. A trigger at rest says -1.
const trigger = (v) => button(v ? (v + 1) / 2 : 0);

function standard({ id, axes, buttons }) {
  const all = Array.from(BUTTONS, (i) => buttons[i] || button(0));
  all[6] = trigger(axes[4]);
  all[7] = trigger(axes[3]);
  const way = axes[9] ? Math.round((axes[9] + 1) * 3.5) : 8; // eight ways clockwise from the top, and above 7 nothing is pressed
  [[7, 0, 1], [3, 4, 5], [5, 6, 7], [1, 2, 3]].forEach((ways, i) => (all[12 + i] = button(+ways.includes(way))));
  return { id, axes: [axes[0], axes[1], axes[2], axes[5]], buttons: all };
}

// Which button does what until the player says otherwise. Triggers, cross and start stay where they are.
export const ACTIONS = { act: 0, back: 1, satchel: 2, seat: 3, flash: 4, horn: 5, run: 10 };
export const FREE = [0, 1, 2, 3, 4, 5, 8, 10, 11];

// What is printed on each button, in the standard order
const CROSS = ['↑', '↓', '←', '→'];
export const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', ...CROSS],
  playstation: ['✕', '◯', '◻︎', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', ...CROSS],
  nintendo: ['A', 'B', 'X', 'Y', 'L', 'R', 'ZL', 'ZR', '−', '+', 'L3', 'R3', ...CROSS],
};
export const family = (id, chosen = 'auto') =>
  NAMES[chosen] ? chosen : /playstation|dualshock|dualsense|054c/i.test(id) ? 'playstation' : NINTENDO.test(id) ? 'nintendo' : 'xbox';

export const validButtons = (map) => {
  const all = Object.keys(ACTIONS).map((action) => map?.[action]);
  return all.every((i) => FREE.includes(i)) && new Set(all).size === all.length;
};
// The action that had this button takes the one left behind, so every action keeps a button
export function rebind(map, action, button) {
  const other = Object.keys(map).find((a) => map[a] === button);
  return { ...map, ...(other && { [other]: map[action] }), [action]: button };
}

// The pad to play with, in the standard order. macOS can show one pad twice, so a pad the browser knows goes first.
export function readable(pads, chosen) {
  const on = [...pads].filter((p) => p?.connected && p.axes.length >= 4);
  let pad = on.find((p) => p.mapping === 'standard') || on[0];
  if (!pad) return null;
  if (pad.mapping !== 'standard' && pad.axes.length >= 10) pad = standard(pad);
  if (family(pad.id, chosen) !== 'nintendo') return pad;
  const [b, a, y, x, ...rest] = pad.buttons;
  return { id: pad.id, axes: pad.axes, buttons: [a, b, x, y, ...rest] };
}
