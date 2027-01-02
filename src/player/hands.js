import { tr } from '../language.js';
import { artUrl } from '../world/paint.js';
import { $, el } from '../ui/dom.js';
import { family, NAMES, readable } from './pad.js';

// A gamepad, a mouse that drags, or thumbs on glass. The keyboard is in main.js.
// Whatever moves you ends up in input.x and input.y, from -1 to 1, y going forward.
const REACH = 58; // pixels from the middle of the thumb stick to full speed
const DEAD = 0.18;

export const looking = { held: false }; // somebody is dragging the view: the cameras wait before they come back to the road

// to: { turn(dx, dy), act, back, satchel, seat, horn, flash, step(dir), aim(x, y), free(), settings, feel(pad, pressed, dt) }
//   free: nothing is open, so sticks move you. Otherwise they choose, with aim and step.
//   feel: sees the pad first, and says true when it keeps the presses for itself (the settings page of the pad).
export function createHands(canvas, input, to) {
  let hands = ''; // what is being used: keys, touch or pad
  let written = '';
  function use(what, label = what === 'keys' ? tr('Espace') : '') {
    if (hands === what && written === label) return;
    hands = document.body.dataset.hands = what;
    written = label;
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
      let [dx, dy] = [e.clientX - thumb.x, e.clientY - thumb.y];
      if (!thumb.on && Math.hypot(dx, dy) < 8) return; // it may only be a tap
      thumb.on = true;
      // The wheel follows a thumb that goes too far, so that turning back is felt at once.
      // On foot there is one direction. In the van there are two pedals and a wheel: a sharp bend does not let go of the pedal.
      const far = Math.max(1, Math.hypot(dx, dy) / REACH);
      const [kx, ky] = to.walking() ? [far, far] : [Math.max(1, Math.abs(dx) / REACH), Math.max(1, Math.abs(dy) / REACH)];
      thumb.x += dx - dx / kx;
      thumb.y += dy - dy / ky;
      [dx, dy] = [dx / kx, dy / ky];
      const k = Math.max(1, Math.hypot(dx, dy) / REACH); // the picture stays round
      const [x, y] = [dx / REACH, -dy / REACH];
      thumb.move = to.walking() ? [x, y] : [x * Math.sqrt(Math.abs(x)), y]; // small corrections are small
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
  const STEPS = { 12: -1, 14: -1, 13: 1, 15: 1 };
  let down = [];
  let running = false; // one press on the stick, until you stop
  let still = 0;
  const soft = (x, y) => {
    const far = Math.hypot(x, y);
    const k = far < DEAD ? 0 : Math.min(1, (far - DEAD) / (0.95 - DEAD)) / far;
    return [x * k, y * k];
  };

  function readPad(dt) {
    const pad = readable(navigator.getGamepads?.() || [], to.settings.family);
    if (!pad) return [0, 0];
    const now = pad.buttons.map((b) => b.pressed);
    const [x, y] = soft(pad.axes[0], pad.axes[1]);
    const [rx, ry] = soft(pad.axes[2], pad.axes[3]);
    if (now.some(Boolean) || x || y || rx || ry) use('pad', NAMES[family(pad.id, to.settings.family)][to.settings.pad.act]);
    const pressed = now.map((on, i) => on && !down[i]);
    down = now;
    if (to.feel(pad, pressed, dt)) return [0, 0];
    const { run, ...does } = to.settings.pad;
    for (const [name, i] of Object.entries(does)) if (pressed[i]) to[name]();
    if (pressed[9]) to.back(true);
    if (!to.free()) {
      running = false;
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
    if (pressed[run]) running = to.walking() && !running;
    still = pressed[run] || x || y || cross[0] || cross[1] ? 0 : still + dt;
    if (still > 0.4 || !to.walking()) running = false; // turning round lets go of the stick for a moment
    input.run = to.walking() && (pedals > 0.4 || running);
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
