import { say } from './language.js';

// Who and what made the game: [title, names, more]. Read from the title screen and at the very end. Every recording is in CREDITS.md.
export const CREDITS = [
  [say('D’après les souvenirs et les photos de vacances de', 'From the holiday memories and photographs of'), 'Theo'],
  [say('Fait avec des intelligences artificielles', 'Made with artificial intelligence'), 'Claude Opus 5.6\nGPT Astra 6.3\nMistral 5\nGemini Neon', say('Code, dessins, musique et textes', 'Code, drawings, music and writing')],
  [say('Instruments de la bande originale', 'Instruments of the original score'), 'Versilian Studios', 'Sam Gossner, Simon Dalzell, Elan Hickler'],
  [say('Prises de son sur le terrain', 'Field recordings'), 'radio aporee', 'alas23/sala, anguscarlyle, Benjamin Trimoreau, Bojan Marusic, bradley.davies90, david.j.pitt, Duane Null, Felix BLUME, isaiahbowenkarlyn, Jillis Molenaar, Justin Bennett, kaoss012, locationsoundlondon, maciej janasik, Marina Mapurunga, Matt Rogalsky, Neville Smithers, Nicolas Germain, Peter Cusack, Piotrek Zyla, RorySmith, Simon Opit, The LFTT Library, Tiago CarvE, TonyW, woodyZ, Yponomeutaneko !'],
  [say('Bruitages', 'Sound effects'), 'Nicholas A. Judy', 'USC Cinema, Sunset Editorial'],
  [say('À la radio', 'On the wireless'), 'Round the Sofa', 'Elizabeth Gaskell, LibriVox'],
  [say('Toutes les sources', 'Every source'), 'CREDITS.md', 'github.com/theopaolo/hors-saison'],
];
