import { $, el } from './dom.js';

// Words come at the pace of a voice, and the paper points at whoever is talking
const words = $('words');
const box = $('speech');

let doneAt = 0;
export const isTalking = () => performance.now() < doneAt && box.classList.contains('shown');
export function hurry() {
  doneAt = 0;
  for (const word of words.children) word.style.setProperty('--t', '-9s');
}

const watch = new MutationObserver(() => {
  let t = 0.15;
  for (const part of [...words.childNodes]) {
    const said = part.nodeType === Node.TEXT_NODE ? part.data.split(/(?<=\s)/).map((w) => el('span', { textContent: w })) : [part];
    for (const word of said) {
      word.style.setProperty('--t', `${t.toFixed(2)}s`);
      t += word.textContent.length * 0.026 + (/[.?!:] *$/.test(word.textContent) ? 0.26 : /, *$/.test(word.textContent) ? 0.1 : 0);
    }
    part.replaceWith(...said);
  }
  doneAt = performance.now() + t * 1000;
  const { offsetLeft, offsetWidth } = $('speaker');
  const at = parseFloat($('mark').style.translate) - box.offsetLeft + box.offsetWidth / 2 - offsetLeft;
  box.style.setProperty('--speaker', `${at}px`);
  box.classList.toggle('aloof', !(at > offsetWidth && at < box.offsetWidth * 0.88 - offsetLeft)); // no point if it would hit the name
  watch.takeRecords(); // those were ours
});
watch.observe(words, { childList: true });
