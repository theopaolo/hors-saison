import { tr } from '../language.js';
import { artUrl } from '../world/paint.js';
import { $, el } from '../ui/dom.js';

// A gamepad, a mouse that drags, or thumbs on glass. The keyboard is in main.js.
// Whatever moves you ends up in input.x and input.y, from -1 to 1, y going forward.
const REACH = 58; // pixels from the middle of the thumb stick to full speed
const DEAD = 0.18;
const LABEL = { keys: tr('Espace'), pad: 'A' };

export const looking = { held: false }; // somebody is dragging the view: the cameras wait before they come back to the road

// to: { turn(dx, dy), act, back, satchel, seat, horn, step(dir), aim(x, y), free() }
//   free: nothing is open, so sticks move you. Otherwise they choose, with aim and step.
export function createHands(canvas, input, to) {
  let hands = ''; // what is being used: keys, touch or pad
  function use(what, label = LABEL[what]) {
    if (hands === what) return;
    hands = document.body.dataset.hands = what;
    if (label) for (const key of document.querySelectorAll('kbd')) key.textContent = label;
  }
  use(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys');

  /* ---------- Fingers and mouse ---------- */
  // The left thumb brings its own wheel. The rest of the screen turns the head.
  const stick = el('div', { id: 'stick', ariaHidden: true }, el('img', { alt: '', src: artUrl('ui-roue') }));
  document.body.append(stick);
  let thumb = null;
  let drag = null;

  canvas.addEventListener('pointerdown', (e) => {
    use(e.pointerType === 'touch' ? 'touch' : 'keys');
    const at = { id: e.pointerId, x: e.clientX, y: e.clientY };
    if (e.pointerType === 'touch' && !thumb && to.free() && e.clientX < innerWidth * 0.45) thumb = at;
    else if (!drag) drag = at;
    looking.held = !!drag;
  });
  addEventListener('pointermove', (e) => {
    if (thumb?.id === e.pointerId) {
      const [dx, dy] = [e.clientX - thumb.x, e.clientY - thumb.y];
      if (!thumb.on && Math.hypot(dx, dy) < 8) return; // it may only be a tap
      thumb.on = true;
      const k = Math.max(1, Math.hypot(dx, dy) / REACH);
      thumb.move = [dx / REACH / k, -dy / REACH / k];
      stick.style.cssText = `left:${thumb.x}px;top:${thumb.y}px;--x:${(dx / k).toFixed(1)}px;--y:${(dy / k).toFixed(1)}px;--turn:${Math.round((dx / REACH / k) * 95)}deg`;
      stick.classList.add('shown');
    } else if (drag?.id === e.pointerId) {
      if (!e.buttons) return drop(e); // let go outside the window
      to.turn(e.clientX - drag.x, e.clientY - drag.y);
      [drag.x, drag.y] = [e.clientX, e.clientY];
    }
  });
  function drop(e) {
    if (thumb?.id === e.pointerId) {
      thumb = null;
      stick.classList.remove('shown');
    }
    if (drag?.id === e.pointerId) drag = null;
    looking.held = !!drag;
  }
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);
  addEventListener('keydown', () => use('keys'));

  /* ---------- Gamepad ---------- */
  const BUTTONS = { 0: 'act', 1: 'back', 2: 'satchel', 3: 'seat', 5: 'horn', 9: 'back' };
  const STEPS = { 12: -1, 14: -1, 13: 1, 15: 1 };
  let down = [];
  const soft = (x, y) => {
    const far = Math.hypot(x, y);
    const k = far < DEAD ? 0 : Math.min(1, (far - DEAD) / (0.95 - DEAD)) / far;
    return [x * k, y * k];
  };

  function readPad(dt) {
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p?.connected && p.axes.length >= 4);
    if (!pad) return [0, 0];
    const now = pad.buttons.map((b) => b.pressed);
    const [x, y] = soft(pad.axes[0], pad.axes[1]);
    const [rx, ry] = soft(pad.axes[2], pad.axes[3]);
    if (now.some(Boolean) || x || y || rx || ry) use('pad', /playstation|dualshock|dualsense|054c/i.test(pad.id) ? '✕' : LABEL.pad);
    const pressed = now.map((on, i) => on && !down[i]);
    down = now;
    for (const [i, name] of Object.entries(BUTTONS)) if (pressed[i]) to[name](i === '9');
    if (!to.free()) {
      for (const [i, dir] of Object.entries(STEPS)) if (pressed[i]) to.step(dir);
      if (x || y) to.aim(x, y);
      if (rx || ry) to.turn(rx * 700 * dt, ry * 500 * dt);
      return [0, 0];
    }
    if (rx || ry) to.turn(rx * 700 * dt, ry * 500 * dt);
    // Triggers drive. So does the stick, once it is pushed well forward, or every bend would touch the pedals.
    const pedals = (pad.buttons[7]?.value || 0) - (pad.buttons[6]?.value || 0);
    const push = to.walking() ? -y : Math.sign(-y) * Math.max(0, Math.abs(y) - 0.35) / 0.65;
    const cross = [(now[15] ? 1 : 0) - (now[14] ? 1 : 0), (now[12] ? 1 : 0) - (now[13] ? 1 : 0)];
    input.run = to.walking() && pedals > 0.4;
    return [x + cross[0], (to.walking() ? 0 : pedals) + push + cross[1]];
  }

  const lim = (v) => Math.max(-1, Math.min(1, v));
  return {
    get using() { return hands; },
    // Every frame, before anything moves
    update(dt) {
      input.run = false;
      const [px, py] = readPad(dt);
      if (thumb && !to.free()) drop({ pointerId: thumb.id });
      const [tx, ty] = thumb?.move || [0, 0];
      stick.classList.toggle('walking', to.walking());
      input.x = lim((input.right ? 1 : 0) - (input.left ? 1 : 0) + px + tx);
      input.y = lim((input.forward ? 1 : 0) - (input.backward ? 1 : 0) + py + ty);
      if (thumb && Math.hypot(tx, ty) > 0.94) input.run = to.walking();
    },
  };
}
