import { artUrl } from '../world/paint.js';
import { both, say } from '../language.js';
import { el } from './dom.js';
import './post.css';

const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });
const days = {
  october: ['15 octobre 1997', '15 October 1997'],
  november: ['26 novembre 1997', '26 November 1997'],
  january: ['7 janvier 1998', '7 January 1998'],
};

// The date is the morning the answer comes, not the evening the envelope went out.
export function reply(journal, stage) {
  const previous = { november: 'october', january: journal.november ? 'november' : 'october', april: 'january' }[stage];
  const letter = journal.mail?.[previous];
  if (!letter) return '';
  if (letter.type === 'bruyere') return say(
    'L’infirmière m’a trouvé un vase pour ta bruyère. Elle a dû vider son pot à crayons.',
    'The nurse found me a vase for your heather. She had to empty her pencil pot.'
  );
  if (letter.type === 'photo') return say(
    `« ${both(letter.caption).fr} ». J’ai reconnu l’endroit avant de retourner la photo. J’ai eu du mal à la récupérer après la visite.`,
    `“${both(letter.caption).en}.” I knew the place before I turned the photo over. I had a job getting it back after visiting hours.`
  );
  if (previous === 'january') return say(
    'J’ai compté les prêts. Le médecin m’a demandé combien de fois on débrayait pour monter au col. Tu as compté, toi ?',
    'I counted the loans. The doctor asked how often I used the clutch on the way up the pass. Did you ever count?'
  );
  if (previous === 'november') return say(
    'J’ai recopié ta liste au propre. J’ai dû recommencer, parce qu’on a changé mon lit de place en plein milieu du deuxième titre.',
    'I made a fair copy of your list. I had to start again. They moved my bed halfway through the second title.'
  );
  return say(
    'J’ai remis les deux f d’Effie sur ta liste. Elle m’a téléphoné hier. Tout le couloir a eu de ses nouvelles.',
    'I put the second f back in Effie’s name on your list. She rang yesterday. The whole ward heard how she was getting on.'
  );
}

function print(entry) {
  const photo = entry.type === 'photo';
  return el('figure', { className: photo ? 'photo' : 'post-object' },
    el('img', { src: entry.dataUrl || artUrl(entry.art), alt: '' }),
    el('figcaption', { textContent: entry.caption }));
}

export function createPost({ audio, journal, notebook, room, settings }) {
  const dialog = el('dialog', { id: 'post-dialog' });
  document.body.append(dialog);

  function write(stamp) {
    const choices = [{ type: 'list', art: 'van-fiches', caption: say('La liste seule', 'Just the list') }];
    const heather = notebook.entries.some((e) => e.type === 'find' && e.item.id === 'bruyere');
    if (heather && !Object.values(journal.mail || {}).some((m) => m.type === 'bruyere')) {
      choices.push({ type: 'bruyere', art: 'objet-bruyere', caption: say('Bruyère blanche', 'White heather') });
    }
    choices.push(...notebook.entries.filter((e) => e.type === 'photo' && e.dataUrl));

    const greeting = say('Chère Ishbel,', 'Dear Ishbel,');
    const words = el('p');
    const preview = el('div', { className: 'post-preview', ariaLive: 'polite' });
    const strip = el('div', { className: 'post-strip', role: 'group', ariaLabel: say('Dans l’enveloppe', 'In the envelope') });
    let selected;
    const pin = button('', () => {
      journal.pinned = notebook.entries.indexOf(selected);
      room.pin(selected.dataUrl);
      audio.hand('put');
      labelPin();
    });
    function labelPin() {
      const pinned = notebook.entries[journal.pinned] === selected;
      pin.textContent = pinned ? say('Épinglée dans le fourgon', 'Pinned in the van') : say('Épingler dans le fourgon', 'Pin in the van');
      pin.ariaDisabled = String(pinned);
    }
    function choose(entry) {
      if (selected === entry) return;
      if (selected) audio.hand('card');
      selected = entry;
      Array.from(strip.children).forEach((b, i) => b.ariaPressed = String(choices[i] === entry));
      preview.replaceChildren(print(entry));
      pin.hidden = entry.type !== 'photo';
      labelPin();
      words.textContent = {
        list: say('Voici la liste des prêts. J’ai laissé de la place dans la marge pour tes corrections.', 'Here’s the list of loans. I left you a good margin for corrections.'),
        bruyere: say('J’ai glissé un brin de bruyère blanche avec la liste. J’ai relu le règlement. Il ne parle que des bouquets.', 'A sprig of white heather with the list. I read the rules again. They only mention bouquets.'),
        photo: say('Je t’envoie la liste et une photo. J’ai écrit le nom au dos, au cas où.', 'I’m sending the list and a photograph. I wrote the name on the back, just in case.'),
      }[entry.type];
    }
    if (choices.length > 1) {
      for (const entry of choices) {
        const pick = button('', () => choose(entry));
        pick.append(el('img', { src: entry.dataUrl || artUrl(entry.art), alt: entry.caption }));
        strip.append(pick);
      }
    }
    choose(choices[0]);
    const send = button(say('Poster la lettre', 'Post the letter'), () => {
      const { type, caption } = selected;
      journal.mail ||= {};
      journal.mail[journal.stage] = type === 'photo' ? { type, caption } : { type };
      audio.hand('letters');
      dialog.close();
      stamp();
    });
    dialog.className = 'post-letter';
    dialog.ariaLabel = say('Écrire à Ishbel', 'Write to Ishbel');
    dialog.replaceChildren(
      el('article', {},
        el('div', { className: 'post-words' }, el('time', { textContent: `Lossay, ${say(...days[journal.stage])}` }), el('h2', { textContent: greeting }), words),
        el('div', { className: 'post-insert' }, preview, pin),
        strip,
        el('footer', {}, button(say('Plus tard', 'Later'), () => dialog.close()), send)
      )
    );
    audio.hand('map');
    dialog.showModal();
  }

  function credits(line, done) {
    const roll = [
      [say('Instruments de la bande originale', 'Instruments of the original score'), 'Versilian Studios', 'Sam Gossner · Simon Dalzell · Elan Hickler'],
      [say('Prises de son sur le terrain', 'Field recordings'), 'radio aporee'],
      [say('Bruitages', 'Sound effects'), 'Nicholas A. Judy', 'USC Cinema · Sunset Editorial'],
      [say('À la radio', 'On the wireless'), 'Round the Sofa', 'Elizabeth Gaskell · LibriVox'],
    ];
    const photos = notebook.entries.filter((e) => e.type === 'photo' && e.dataUrl);
    const papers = notebook.entries.filter((e) => e.type === 'note' && e.body);
    const count = Math.max(photos.length, roll.length);
    const stage = el('div', { className: 'post-stage', ariaLive: 'polite' });
    let timer, seat;
    let at = -1;
    const next = button(say('Suite', 'Next'), () => at === count ? dialog.close() : show(at + 1));
    next.hidden = !settings.manual; // or the pages turn on their own
    const wait = (run, ms) => { if (!settings.manual) timer = setTimeout(run, ms); };
    function show(i) {
      at = i;
      clearTimeout(timer);
      clearTimeout(seat);
      if (!dialog.open) return;
      if (i === count) {
        stage.replaceChildren(el('p', { className: 'post-last', textContent: line }));
        wait(() => dialog.close(), 4200);
        return;
      }
      const photo = photos[i];
      const paper = papers[i - photos.length];
      const memory = photo ? print(photo) : paper
        ? el('article', { className: 'post-paper' }, el('h3', { textContent: paper.title }), el('p', { textContent: paper.body }))
        : el('img', { className: 'post-sketch', src: artUrl(['van-postale', 'ui-croquis', 'ui-fiches', 'van-carnet'][i]), alt: '' });
      const [title, name, detail] = roll[Math.floor(i * roll.length / count)];
      const credit = el('div', { className: 'post-credit' }, el('h2', { textContent: title }), el('p', { textContent: name }), el('small', { textContent: detail || '' }));
      stage.replaceChildren(memory, credit);
      if (i === 0 && journal.called && journal.end === 'aboard') {
        audio.hand('lie', { rate: 1.18, pan: -0.32 });
        seat = setTimeout(() => audio.hand('lie', { rate: 1.05, pan: 0.32 }), 520);
      } else if (i) audio.hand('page', { gain: 0.32 });
      wait(() => show(i + 1), paper ? 7200 : 4600);
    }
    dialog.className = 'post-credits';
    dialog.ariaLabel = say('Générique', 'Credits');
    dialog.replaceChildren(stage, el('footer', {}, next,
      button(say('Revoir', 'Replay'), () => show(0)),
      button(say('Passer', 'Skip'), () => dialog.close())));
    dialog.addEventListener('close', () => {
      clearTimeout(timer);
      clearTimeout(seat);
      done(line);
    }, { once: true });
    dialog.showModal();
    timer = setTimeout(() => show(0), 1500);
  }

  function step(d) {
    const buttons = [...dialog.querySelectorAll('button:not([hidden])')];
    buttons[(buttons.indexOf(document.activeElement) + d + buttons.length) % buttons.length].focus();
    audio.hand('touch');
  }
  dialog.addEventListener('keydown', (event) => {
    event.stopPropagation();
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (d) {
      event.preventDefault();
      step(d);
    }
  });
  return { dialog, write, credits, step, confirm: () => document.activeElement.click() };
}
