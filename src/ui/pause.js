import { artUrl } from '../world/paint.js';
import { $, el } from './dom.js';
import { painted } from './painted.js';

// Two sheets in front of the world: a page of Ishbel's notebook, and wrapping paper with the big words on it
const HOW = {
  keys: 'Flèches ou Z Q S D pour se déplacer. Espace pour agir ou ouvrir la sacoche. Molette pour changer de vue.',
  touch: 'Le pouce gauche pour se déplacer, l’autre pour regarder. Toucher une chose pour s’en servir.',
  pad: 'Stick gauche et gâchettes pour se déplacer, stick droit pour regarder. A pour agir, X pour la sacoche, Y pour changer de vue.',
};

export function createPause({ audio, notebook, names, here }) {
  const dialog = $('pause-dialog');
  const buttons = [...dialog.querySelectorAll('button')];
  let sure = false; // the keys are given back on the second press, nothing is saved

  function label(id, word, rest) {
    $(id).innerHTML = painted(`ui-mot-${word.toLowerCase()}`);
    $(id).append(el('span', { className: 'read', textContent: word }), ' ', el('small', { textContent: rest }));
  }

  $('screen').hidden = !document.fullscreenEnabled; // not on an iPhone
  const view = () => label('screen', 'Voir', document.fullscreenElement ? 'dans une fenêtre' : 'en plein écran');

  function open(title) {
    const [day, round] = title.split(', ');
    const last = notebook.last();
    sure = false;
    label('keys', 'Rendre', 'les clés et recommencer en octobre');
    view();
    dialog.querySelector('.torn').replaceChildren(
      el('h2', { textContent: day }),
      el('p', { className: 'round', textContent: round }),
      el('p', { className: 'where', textContent: names.of(here()) }),
      last ? el('figure', { className: 'taped' }, el('img', { src: last.dataUrl || artUrl(`objet-${last.item.id}`), alt: '' }), el('figcaption', { textContent: last.caption || last.item.name })) : el('img', { className: 'doodle', src: artUrl('ui-croquis'), alt: '' }),
      el('p', { className: 'how', textContent: HOW[document.body.dataset.hands] })
    );
    dialog.showModal();
  }

  label('resume', 'Reprendre', 'la tournée');
  label('sound', 'Couper', 'le son');

  $('resume').addEventListener('click', () => dialog.close());
  $('sound').addEventListener('click', () => label('sound', audio.toggleMute() ? 'Couper' : 'Remettre', 'le son'));
  $('screen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  document.addEventListener('fullscreenchange', view);
  $('keys').addEventListener('click', () => {
    if (sure) location.reload();
    sure = true;
    label('keys', 'Rendre', 'les clés ? Confirmer effacera toutes les tournées.');
  });

  // One word is chosen at a time, whether you point at it or walk down the list
  buttons.forEach((b) => b.addEventListener('pointermove', () => b.focus()));
  function step(dir) {
    audio.hand('touch');
    const all = buttons.filter((b) => !b.hidden);
    all[(all.indexOf(document.activeElement) + dir + all.length) % all.length].focus();
  }
  dialog.addEventListener('keydown', (e) => {
    const dir = { ArrowDown: 1, s: 1, ArrowUp: -1, z: -1, w: -1 }[e.key];
    if (!dir) return;
    e.preventDefault();
    step(dir);
  });

  return { dialog, open, step };
}
