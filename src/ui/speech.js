import { artUrl } from '../world/paint.js';
import { tr } from '../language.js';
import { $, el, show } from './dom.js';

// The card of whoever talks. Words come at the pace of a voice and the paper points at the speaker.
// Once the sentence is said, either your replies are written under it, or one word in the corner says what the key does next.
const words = $('words');
const box = $('speech');
const list = $('replies');
const corner = $('go-on');
const TEACH = 3; // the key hangs from the line you point at under the first lists
const SETTLE = 350; // milliseconds: a key pressed to hurry the sentence does not also answer it

let doneAt = 0;
let timer = null;
let coming = null; // what follows the sentence: () => ({ replies }) or ({ word }), or something false while it has to wait
let replies = [];
let laidAt = 0;
let lists = 0;

export const isTalking = () => performance.now() < doneAt && box.classList.contains('shown');
export const isAsking = () => replies.length > 0 && box.classList.contains('shown');

function clear() {
  clearTimeout(timer);
  coming = null;
  replies = [];
  list.replaceChildren();
  corner.hidden = true;
}
export function hush() {
  clear();
  show(box, false);
}

function settle() {
  const next = coming?.();
  if (!next) return coming && (timer = setTimeout(settle, 150));
  coming = null;
  if (next.replies) {
    replies = next.replies;
    laidAt = performance.now();
    box.classList.toggle('learning', lists++ < TEACH);
    list.replaceChildren(...replies.map((r) => el('button', {
      type: 'button', tabIndex: -1, className: r.leaves ? 'leaves' : '',
      onclick(e) {
        e.stopPropagation(); // the card under it takes a click as the key
        give(r);
      },
      onpointerenter: (e) => e.pointerType === 'mouse' && e.currentTarget.focus(),
    }, r.art ? el('img', { src: artUrl(r.art), alt: '' }) : '', el('span', { textContent: tr(r.name) }), el('kbd', { textContent: corner.firstChild.textContent, ariaHidden: true }))));
    list.firstChild.focus();
  } else {
    corner.lastChild.textContent = next.word;
    corner.classList.toggle('leaves', !!next.leaves);
    corner.hidden = false;
  }
}
function give(reply) {
  clear();
  reply.run();
}

// says: what goes on the paper, words and place names. then: see coming.
export function utter(says, then = null) {
  clear();
  let t = 0.15;
  words.replaceChildren(...says.filter(Boolean).flatMap((part) => (typeof part === 'string' ? part.split(/(?<=\s)/).map((w) => el('span', { textContent: w })) : [part])));
  for (const word of words.children) {
    word.style.setProperty('--t', `${t.toFixed(2)}s`);
    t += word.textContent.length * 0.026 + (/[.?!:] *$/.test(word.textContent) ? 0.26 : /, *$/.test(word.textContent) ? 0.1 : 0);
  }
  doneAt = performance.now() + t * 1000;
  const { offsetLeft, offsetWidth } = $('speaker');
  const at = parseFloat($('mark').style.translate) - box.offsetLeft + box.offsetWidth / 2 - offsetLeft;
  box.style.setProperty('--speaker', `${at}px`);
  box.classList.toggle('aloof', !(at > offsetWidth && at < box.offsetWidth * 0.88 - offsetLeft)); // no point if it would hit the name
  coming = then;
  if (then) timer = setTimeout(settle, t * 1000);
}
function hurry() {
  doneAt = 0;
  for (const word of words.children) word.style.setProperty('--t', '-9s');
  clearTimeout(timer);
  settle();
}

// The one key. True when the card kept it: the end of the sentence, or the reply you point at.
export function press() {
  if (isTalking()) hurry();
  else if (!isAsking()) return !!coming;
  else if (pointed() < 0) step(0);
  else if (performance.now() - laidAt > SETTLE) give(replies[pointed()]);
  return true;
}
const pointed = () => [...list.children].indexOf(document.activeElement);
export function step(d) {
  const at = pointed();
  list.children[at < 0 ? 0 : (at + d + replies.length) % replies.length].focus();
}
