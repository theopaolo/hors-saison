import { english as en, say as t } from '../language.js';
import { artUrl } from '../world/paint.js';
import { $, el } from './dom.js';
import { painted } from './painted.js';
import './settings.css';

const STORAGE = 'hors-saison.settings';
const QUALITY = ['auto', 'low', 'high'];
const SIZES = [100, 120, 140];
const KEYS = { map: 'm', book: 'c', cards: 'f', horn: 'h', photo: 'p', leave: 'e', seat: 'v', flash: 'l', shelf: 'b' };
const ACTIONS = Object.keys(KEYS);
// Letters only: the digits of a French keyboard need Shift
const available = (key) => typeof key === 'string' && /^[a-z]$/.test(key) && !'wazqsd'.includes(key);

function preferences() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE));
  } catch {
    // Private browsing can block storage. The controls still work for this session.
  }
  const keys = Object.fromEntries(ACTIONS.map((action) => [action, saved?.keys?.[action]]));
  const valid = Object.values(keys).every(available) && new Set(Object.values(keys)).size === ACTIONS.length;
  const volume = (v) => Number.isInteger(v) && v >= 0 && v <= 100 ? v : 100;
  return {
    keys: valid ? keys : { ...KEYS },
    engine: volume(saved?.engine), ambient: volume(saved?.ambient), music: volume(saved?.music),
    size: SIZES.includes(saved?.size) ? saved.size : 100,
    quality: QUALITY.includes(saved?.quality) ? saved.quality : 'auto',
    muted: saved?.muted === true, manual: saved?.manual === true, cabin: saved?.cabin === true,
  };
}

export function createPause({ audio, notebook, names, here, journal, onReset, onLanguage, onQuality }) {
  const how = {
    keys: t('Flèches ou Z Q S D pour se déplacer. Espace pour agir ou ouvrir la sacoche. Molette pour changer de vue.', 'Move with the arrows or W A S D. Press Space to act or open the satchel. Scroll to change the view.'),
    touch: t('Le pouce gauche pour se déplacer, l’autre pour regarder. Toucher une chose pour s’en servir.', 'Move with your left thumb and look around with your right. Tap an object to use it.'),
    pad: t('Stick gauche et gâchettes pour se déplacer, stick droit pour regarder. A pour agir, X pour la sacoche, Y pour changer de vue.', 'Move with the left stick and triggers. Look around with the right stick. A to act, X for the satchel, Y to change the view.'),
  };
  const labels = {
    map: t('Carte', 'Map'), book: t('Carnet', 'Notebook'), cards: t('Fiches', 'Loan cards'),
    horn: t('Klaxon', 'Horn'), photo: t('Appareil photo', 'Camera'), leave: t('Descendre', 'Get out'),
    seat: t('Changer de vue', 'Change view'), flash: t('Appel de phares', 'Flash headlights'), shelf: t('Rayon de livres', 'Bookshelf'),
  };
  const settings = preferences();
  const shortcut = (key) => ACTIONS.find((action) => settings.keys[action] === key) || null;
  const volumes = { engine: t('Moteur', 'Engine'), ambient: t('Ambiance', 'Ambience'), music: t('Musique', 'Music') };
  const dialog = $('pause-dialog');
  const kraft = dialog.querySelector('.kraft');
  const menu = el('div', { className: 'pause-menu' }, ...kraft.children);
  const panel = el('section', { className: 'pause-panel', hidden: true });
  const notice = el('p', { role: 'status' });
  kraft.append(menu, panel);
  let back;
  let direct = false; // one page opened from the cover, with no menu behind it
  let binding;

  function applyText() {
    const root = document.documentElement;
    root.classList.toggle('cabin', settings.cabin);
    root.classList.toggle('larger', settings.size > 100);
    root.style.setProperty('--reading', settings.size / 100);
  }
  applyText();
  for (const channel in volumes) audio.setVolume(channel, settings[channel] / 100);
  if (settings.muted) audio.toggleMute();

  function save() {
    try {
      localStorage.setItem(STORAGE, JSON.stringify(settings));
    } catch {
      notice.textContent = t('Ces réglages ne seront gardés que pour cette partie.', 'These settings will only last for this session.');
    }
  }

  const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });
  const options = button(t('Réglages', 'Settings'), showSettings);
  const history = button(t('Relire les dialogues', 'Dialogue history'), showHistory);
  $('resume').after(history, options);

  function main(focus) {
    back = binding = null;
    panel.hidden = true;
    menu.hidden = false;
    dialog.ariaLabel = 'Pause';
    focus.focus();
  }

  const home = (focus) => direct ? dialog.close() : main(focus);

  function page(title, previous) {
    menu.hidden = true;
    panel.hidden = false;
    dialog.ariaLabel = title;
    back = previous;
    binding = null;
    const leave = button(t('Retour', 'Back'), back);
    panel.replaceChildren(el('header', {}, el('h2', { textContent: title }), leave), notice);
    panel.scrollTop = 0;
    leave.focus();
  }

  function showHistory() {
    page(history.textContent, () => home(history));
    const entries = journal?.history || [];
    if (!entries.length) return panel.append(el('p', { textContent: t('Aucune réplique pour le moment.', 'No dialogue yet.') }));
    const list = el('ol');
    for (const { name, text } of entries) {
      list.append(el('li', { tabIndex: 0 }, ...(name ? [el('strong', { textContent: name })] : []),
        el('p', { textContent: text.replace(/\{(\w+)\}/g, (_, id) => names.local(id)) })));
    }
    panel.append(list);
    list.lastChild.focus();
  }

  const shortcuts = t('Raccourcis clavier', 'Keyboard shortcuts');
  function showKeys(focus) {
    page(shortcuts, () => showSettings('keys'));
    for (const action of ACTIONS) {
      const row = button(labels[action], () => {
        page(labels[action], () => showKeys(action));
        binding = action;
        const hint = el('p', { role: 'status', textContent: t('Appuyer sur une lettre libre ou la choisir ici.', 'Press an unused letter or choose one below.') });
        const grid = el('div', { className: 'key-grid' });
        for (const key of 'abcdefghijklmnopqrstuvwxyz') {
          if (available(key) && !shortcut(key)) grid.append(button(key.toUpperCase(), () => assign(key)));
        }
        panel.append(hint, grid);
      });
      row.append(el('strong', { textContent: settings.keys[action].toUpperCase() }));
      panel.append(row);
      if (focus === action) row.focus();
    }
    panel.append(button(t('Rétablir les touches par défaut', 'Restore default keys'), () => {
      settings.keys = { ...KEYS };
      save();
      showKeys();
    }));
  }

  function assign(key) {
    if (!available(key) || (shortcut(key) && shortcut(key) !== binding)) {
      panel.querySelector('.key-grid').previousSibling.textContent = t('Touche réservée ou déjà prise. Choisir une autre lettre.', 'Reserved or already in use. Choose another letter.');
      return;
    }
    settings.keys[binding] = key;
    save();
    showKeys(binding);
  }

  function showSettings(focus) {
    page(options.textContent, () => home(options));
    function choice(name, label, values, names) {
      const value = el('strong', { ariaLive: 'polite' });
      const row = button(label, () => {
        settings[name] = values[(values.indexOf(settings[name]) + 1) % values.length];
        value.textContent = names[values.indexOf(settings[name])];
        applyText();
        save();
        if (name === 'quality') onQuality?.();
      });
      value.textContent = names[values.indexOf(settings[name])];
      row.append(value);
      panel.append(row);
    }
    choice('size', t('Taille du texte', 'Text size'), SIZES, SIZES.map((v) => v + ' %'));
    choice('cabin', t('Écriture', 'Typeface'), [false, true], [t('Manuscrite', 'Handwriting'), 'Cabin']);
    choice('manual', t('Dialogues', 'Dialogue'), [false, true], [t('Automatiques', 'Automatic'), t('Manuels', 'Manual')]);
    choice('quality', t('Qualité graphique', 'Graphics quality'), QUALITY, [t('Auto', 'Auto'), t('Basse', 'Low'), t('Haute', 'High')]);
    for (const [channel, label] of Object.entries(volumes)) {
      const level = el('output', { value: settings[channel] + ' %' });
      const slider = el('input', { type: 'range', min: 0, max: 100, step: 5, value: settings[channel], ariaLabel: label });
      function adjust(delta) {
        slider.value = settings[channel] + delta;
        settings[channel] = slider.valueAsNumber;
        level.value = settings[channel] + ' %';
        audio.setVolume(channel, settings[channel] / 100);
        save();
      }
      slider.oninput = () => adjust(slider.valueAsNumber - settings[channel]);
      const less = button('−', () => adjust(-5));
      const more = button('+', () => adjust(5));
      less.ariaLabel = t('Baisser', 'Decrease') + ' · ' + label;
      more.ariaLabel = t('Monter', 'Increase') + ' · ' + label;
      panel.append(el('div', { className: 'volume' }, el('span', { textContent: label }), less, slider, more, level));
    }
    const keys = button(shortcuts, () => showKeys());
    panel.append(keys);
    if (onLanguage) panel.append(button(t('Jouer en anglais', 'Play in French'), () => onLanguage(en ? 'fr' : 'en')));
    if (focus === 'keys') keys.focus();
  }

  function label(id, word, rest, english) {
    if (en) {
      $(id).textContent = english;
      return;
    }
    $(id).innerHTML = painted('ui-mot-' + word.toLowerCase());
    $(id).append(el('span', { className: 'read', textContent: word }), ' ', el('small', { textContent: rest }));
  }

  $('screen').hidden = !document.fullscreenEnabled;
  const view = () => label('screen', 'Voir', document.fullscreenElement ? 'dans une fenêtre' : 'en plein écran', document.fullscreenElement ? 'Exit full screen' : 'Full screen');
  const sound = (on) => label('sound', on ? 'Couper' : 'Remettre', 'le son', on ? 'Mute sound' : 'Unmute sound');
  sound(!settings.muted);
  label('resume', 'Reprendre', 'la tournée', 'Resume the round');
  label('keys', 'Rendre', 'les clés et recommencer en octobre', 'Start again in October');

  // section: settings, history or erase, straight from the cover
  function open(title, section) {
    direct = !!section;
    const [day, ...round] = title.split(', ');
    const last = notebook.last();
    view();
    dialog.querySelector('.torn').replaceChildren(
      el('h2', { textContent: day }),
      el('p', { className: 'round', textContent: round.join(', ') }),
      el('p', { className: 'where', textContent: direct ? '' : names.of(here()) }),
      last ? el('figure', { className: 'taped' }, el('img', { src: last.dataUrl || artUrl('objet-' + last.item.id), alt: '' }), el('figcaption', { textContent: last.caption || last.item.name })) : el('img', { className: 'doodle', src: artUrl('ui-croquis'), alt: '' }),
      el('p', { className: 'how', textContent: how[document.body.dataset.hands] })
    );
    main($('resume'));
    dialog.showModal();
    if (section) ({ settings: showSettings, history: showHistory, erase: showErase })[section]();
  }

  $('resume').addEventListener('click', () => dialog.close());
  $('sound').addEventListener('click', () => {
    settings.muted = !audio.toggleMute();
    sound(!settings.muted);
    save();
  });
  $('screen').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()));
  document.addEventListener('fullscreenchange', view);
  function showErase() {
    page(t('Recommencer en octobre ?', 'Start again in October?'), () => home($('keys')));
    panel.append(
      el('p', { textContent: t('La partie en cours sera effacée. Cette décision est définitive.', 'This will permanently erase your current game.') }),
      button(t('Effacer la partie et recommencer', 'Erase game and start again'), onReset || (() => location.reload()))
    );
  }
  $('keys').addEventListener('click', showErase);

  dialog.addEventListener('cancel', (e) => {
    if (back) {
      e.preventDefault();
      back();
    }
  });
  dialog.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') e.target.closest('button')?.focus({ preventScroll: true });
  });
  function step(dir) {
    audio.hand('touch');
    const all = [...(menu.hidden ? panel : menu).querySelectorAll('button:not([hidden]), li')];
    const index = all.indexOf(document.activeElement);
    all[(index + dir + all.length) % all.length].focus();
  }
  dialog.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return;
    const key = e.key.toLowerCase();
    if (binding && key.length === 1 && key !== ' ') {
      e.preventDefault();
      if (!e.repeat) assign(key);
      return;
    }
    const dir = { arrowdown: 1, s: 1, arrowup: -1, z: -1, w: -1 }[key];
    if (!dir) return;
    e.preventDefault();
    step(dir);
  });

  return { dialog, open, step, settings, shortcut };
}
