import titleUrl from '../art/ui-titre.webp';

// The game asks too much of a telephone, so there it is one still page: the cover, and the link to send to a computer.
// Nothing here may import the game, or the telephone would load all of it. The styles are in style.css, under .phone.
// ui-telephone.webp is a photograph of the title screen without its words, its margin and its animals. Take it again when the cover changes.
const url = new URL(location.href);
const english = url.searchParams.get('lang') === 'en';
const t = (fr, en) => (english ? en : fr);
const $ = (id) => document.getElementById(id);

document.documentElement.lang = t('fr', 'en');
document.title = t(document.title, 'Off Season, on the Isle of Lossay');

const title = document.querySelector('.cover h1');
title.querySelector('.read').textContent = t('Hors-saison', 'Off Season');
title.prepend(Object.assign(new Image(), { className: 'word', src: titleUrl, alt: '' }));
title.append(document.querySelector('.gull')); // it stands on the hyphen

document.querySelector('.cover p').textContent = t('Le jeu est trop lourd pour un téléphone.\nIl se joue sur un ordinateur.', 'The game is too heavy for a phone.\nYou play it on a computer.');

const send = $('start-btn');
send.firstChild.data = t('M’envoyer le lien', 'Send me the link');
send.querySelector('small').textContent = t('pour l’ouvrir sur l’ordinateur', 'to open on the computer');
send.onclick = () => {
  if (navigator.share) navigator.share({ title: document.title, url: url.href }).catch(() => {}); // closed without sending
  else location.href = `mailto:?subject=${encodeURIComponent(document.title)}&body=${encodeURIComponent(url.href)}`;
};
send.disabled = false;

$('language').textContent = t('English', 'Français');
$('language').onclick = () => {
  url.searchParams.set('lang', t('en', 'fr'));
  location.replace(url);
};
