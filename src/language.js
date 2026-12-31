import { translate, translateTree } from './english.js';

if (typeof document !== 'undefined') {
  const language = new URLSearchParams(location.search).get('lang');
  let saved;
  try { saved = localStorage.getItem('lossay.language'); } catch {}
  document.documentElement.lang = (language || saved) === 'en' ? 'en' : 'fr';
}
export const english = typeof document !== 'undefined' && document.documentElement.lang === 'en';

// Every text that has been on screen, with its other language. The save keeps both, so the notebook can change language too.
const pairs = new Map();
export const both = (text) => pairs.get(text) || { fr: text, en: text };
// "~" in front of a line is not said: whoever says it shows their other face, see say() in systems/narrative.js
export const unmarked = (text) => text.replace(/^~/, '');
export function say(fr, en) {
  const shown = english ? en : fr;
  if (fr !== en) pairs.set(shown, { fr, en });
  if (fr[0] === '~') say(unmarked(fr), unmarked(en)); // the notebook keeps what was said, without the mark
  return shown;
}
// For texts put together from others, or both languages would be lost
export const join = (...parts) => say(parts.map((p) => both(p).fr).join(''), parts.map((p) => both(p).en).join(''));
export const tr = (text) => (typeof text === 'string' ? say(text, (text[0] === '~' ? '~' : '') + unmarked(translate(text))) : text);
// Written with plain spaces, shown the French way: « ? ! : stay with their word at the end of a line
export function glue(texts) {
  for (const [k, v] of Object.entries(texts)) {
    if (!v) continue;
    if (typeof v === 'string') texts[k] = v.replace(/(?<=«) | (?=[»?!:])/g, '\u202f');
    else glue(v);
  }
}
export const localise = (records) => translateTree(records, tr);
