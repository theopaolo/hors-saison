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
export function say(fr, en) {
  const shown = english ? en : fr;
  if (fr !== en) pairs.set(shown, { fr, en });
  return shown;
}
// For texts put together from others, or both languages would be lost
export const join = (...parts) => say(parts.map((p) => both(p).fr).join(''), parts.map((p) => both(p).en).join(''));
export const tr = (text) => (typeof text === 'string' ? say(text, translate(text)) : text);
export const localise = (records) => translateTree(records, tr);
