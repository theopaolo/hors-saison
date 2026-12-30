import { ROUNDS, ENDING } from '../story.js';
import { say } from '../language.js';

// Three seasons, and nothing that hurries you through them: a letter to Ishbel turns the page.
// The stages keep the names of the months they were first written for: october is the autumn, january and thursday are the winter
// (thursday is the day with Roy), april and stay are the spring. Rooms, notes and drawings go by these names.
export const season = { october: 0, january: 1, thursday: 1, april: 2, stay: 2 };

const { letter, ...winter } = ROUNDS[1]; // it comes at the end of the winter, after the day with Roy
// until: what is written on the pillow of the night before
export const days = {
  october: ROUNDS[0],
  january: { ...winter, until: say('Dormir jusqu’à l’hiver', 'Sleep until winter') },
  thursday: {
    date: ROUNDS[1].date, weather: 'mist', letter, until: say('Dormir jusqu’à demain', 'Sleep until tomorrow'),
    title: say('L’hiver, le premier bateau', 'Winter, the first boat'),
    body: say('Calum a pris le premier bateau pour aller voir Ishbel. J’ai pris la serviette et les deux biscuits pour la route.', 'Calum caught the first boat to see Ishbel. I’ve packed the towel and both biscuits for the road.'),
    start: say('Roy t’attend à la barrière de Calum, à Glen Ardal. Descends le chercher.', 'Roy’s waiting at Calum’s gate in Glen Ardal. Get out and call him.'),
  },
  april: { ...ROUNDS[2], until: say('Dormir jusqu’au printemps', 'Sleep until spring') },
  stay: { ...ENDING.stay, date: ROUNDS[2].date, weather: 'golden', until: say('Dormir jusqu’à mercredi', 'Sleep until Wednesday') },
};
export function following(journal) {
  if (journal.stage === 'april') return journal.end === 'keys' ? 'stay' : null;
  return { october: 'january', january: 'thursday', thursday: 'april' }[journal.stage] ?? null;
}

// arrival: 'boat' at sea, 'pier' with your suitcase, 'keys' once Iain has given them to you, 'van' while you look for his book, then nothing
export function newJournal() {
  return { stage: 'october', arrival: 'boat', end: null, history: [], mail: {}, met: {}, roy: {}, watch: {}, returned: [], readings: {} };
}

// Is there a letter to Ishbel that has not gone yet?
export const owesLetter = (journal) => !!days[journal.stage].letter && journal.end !== 'keys' && !journal.mail[journal.stage];

export function canSleep(journal, complete) {
  if (!complete) return false;
  return journal.stage === 'stay' || (!!following(journal) && !owesLetter(journal));
}
