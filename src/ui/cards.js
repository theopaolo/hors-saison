import { tr } from '../language.js';
import { CARDS, MY_CARD } from '../story.js';
import { artUrl } from '../world/paint.js';
import { PLACES } from '../world/places.js';
import { $, el, openFrom, slideTo } from './dom.js';

const LAST = /^1(er)? oct\.? 1997$/i; // the round before yours

// Ishbel's box of loan cards. It is the list of visits: a card gets a stamp once a book is lent.
export function createCards(names, audio, people) {
  const dialog = $('cards-dialog');
  const crate = dialog.querySelector('.crate');
  const box = []; // Ishbel's cards keep her order, what comes later goes behind them
  const rank = (card) => CARDS.indexOf(card) + 1 || Infinity;
  let at = 0;
  const lent = {}; // card id: [title, date]
  const unseen = new Set(); // stamped, but you have not looked at the card since

  const row = ([title, date], how) => {
    const line = el('li', { className: how + (title.length > 28 ? ' long' : '') }, el('span', { textContent: title }), el('time', { textContent: date }));
    line.style.setProperty('--len', title.length); // she writes smaller when the title is long
    if (how === 'stamped fresh') {
      line.append(el('img', { className: 'stamper', src: artUrl('ui-tampon'), alt: '' }));
      setTimeout(() => audio.hand('stamp'), 1350);
    }
    return line;
  };

  function write(card) {
    const place = PLACES.find((p) => p.id === card.place);
    const face = artUrl(card === MY_CARD ? 'chien-face' : card.face || `portrait-${card.id}`);
    const old = card.id === 'sorti'; // out since 1961, prolonged by hand every autumn
    const node = el(
      'article',
      { className: 'loan-card' },
      el('header', {}, el('small', { textContent: tr('Bibliothèque ambulante de Lossay') }), el('h3', { textContent: card.name }), el('b', { textContent: card.where || names.of(place) })),
      el('p', { className: 'hand', textContent: card.hand }),
      // What went out last time stays open until you bring it back
      el('ol', {}, ...card.loans.map((l) => row(l, old || card === MY_CARD || card.open || (LAST.test(l[1]) && !lent[card.id]) ? 'out' : 'returned')))
    );
    node.dataset.card = card.id;
    node.classList.toggle('old', old);
    if (CARDS.includes(card)) node.style.setProperty('--wear', `url("${artUrl(`ui-usure-${card.id}`)}")`);
    if (face) node.prepend(el('figure', {}, el('img', { src: face, alt: card === MY_CARD ? tr('Roy, le chien de Calum, seul sur la photo.') : '' })));
    if (lent[card.id]) {
      const returned = people.find((p) => p.id === card.id)?.returned ?? card.closed;
      const fresh = unseen.delete(card.id);
      node.querySelector('ol').append(row(lent[card.id], returned ? 'returned' : fresh ? 'stamped fresh' : 'stamped'));
    }
    return node;
  }

  // The others stay in the box, in front of the one you hold. Only their tabs show.
  function draw(dir = 0) {
    const old = [...crate.children];
    const card = write(box[at]);
    const rest = box.slice(1).map((_, i) => {
      const k = (at + i + 1) % box.length;
      const [name, age] = box[k].name.split(',');
      const textContent = age && box.includes(MY_CARD) ? name.split(' ')[0] : name;
      const tab = el('button', { type: 'button', className: 'tab', tabIndex: -1, ariaHidden: true }, el('span', { textContent }));
      tab.style.cssText = `--row:${i / Math.max(1, box.length - 2)};--slot:${k / (box.length - 1)}`;
      tab.addEventListener('click', () => turn(k - at));
      return tab;
    });
    crate.replaceChildren(card, ...rest, el('div', { className: 'lip' }));
    const held = dir && old.findLast((n) => n.matches('.loan-card'));
    if (!held) return;
    card.classList.add('next');
    held.ariaHidden = true;
    crate.prepend(held);
    Promise.allSettled(card.getAnimations().map((a) => a.finished)).then(() => held.remove());
  }

  function turn(dir) {
    if (!dir) return;
    at = (at + dir + box.length) % box.length;
    audio.hand('card');
    draw(dir);
    slideTo(crate.querySelector('.loan-card:last-of-type .hand'), 'smooth');
  }

  dialog.addEventListener('click', (e) => {
    if (e.target.closest('.loan-card')) turn(1);
    else if (!e.target.closest('.crate') || e.target === crate) dialog.close();
  });

  return {
    dialog,
    turn,
    // One more card in the box
    lent,
    returnUna() { CARDS.find(c => c.id === 'una').closed = true; },
    file(card) {
      if (box.includes(card)) return false;
      const behind = box.findIndex((c) => rank(c) > rank(card));
      box.splice(behind < 0 ? box.length : behind, 0, card);
      if (behind >= 0 && behind <= at) at++; // you still hold the same one
      return true;
    },
    fileMine() {
      this.file(MY_CARD);
    },
    // Opens on somebody's card, or on the one you left
    open(from, id) {
      if (id) at = box.findIndex((c) => c.id === id);
      draw();
      openFrom(dialog, from);
      slideTo(crate.querySelector('.fresh') || crate.querySelector('.hand'));
      dialog.focus(); // not on a tab, which is gone once you turn the card
    },
    // The card is shown while it takes its stamp
    lend(id, title, date) {
      lent[id] = [title, date];
      unseen.add(id);
      const slip = el('div', { className: 'slip' }, el('b', { textContent: CARDS.find((c) => c.id === id).name }), el('ol', {}, row(lent[id], 'stamped fresh')));
      $('lent').replaceChildren(slip);
      setTimeout(() => slip.remove(), 3600); // as long as .slip in style.css, and with no motion too
    },
  };
}
