import { ROUNDS, ENDING } from '../story.js';
import { say } from '../language.js';

// The three lending rounds also index the illustrated interiors. Thursday and the
// morning with the keys share their scenery, but have their own visits and dates.
export const season = { october: 0, november: 0, january: 1, thursday: 1, april: 2, stay: 2 };

export const days = {
  october: ROUNDS[0],
  november: {
    date: say('26 nov. 1997', '26 Nov 1997'), weather: 'golden',
    title: say('Mercredi 26 novembre, une réservation', 'Wednesday 26 November, a reservation'),
    body: say('Une seule adresse sur la liste. Una a réservé le livre de Calum avant même de connaître le titre.', 'One address on the list. Una put a hold on Calum’s book before she even knew the title.'),
    start: say('Pour Una, le livre que tu as laissé à Calum. Passe chez lui avant la librairie de Kilmoran.', 'Una wants the book you left with Calum. Call on him before the bookshop in Kilmoran.'),
    letter: { title: say('Au dos du reçu', 'On the back of the receipt'), body: say('Combien de fois tu débrayes dans la montée du col ? Le médecin me demande un chiffre.\n\nIshbel', 'How many times do you put the clutch in on the way up the pass? The doctor wants a number.\n\nIshbel') },
  },
  january: ROUNDS[1],
  thursday: {
    date: say('8 janv. 1998', '8 Jan 1998'), weather: 'mist',
    title: say('Jeudi 8 janvier, le premier bateau', 'Thursday 8 January, the first boat'),
    body: say('Calum a pris le premier bateau pour l’hôpital. Les deux biscuits sont dans la serviette.', 'Calum caught the first boat to the hospital. Both biscuits are in the towel.'),
    start: say('Roy t’attend à la barrière de Calum, à Glen Ardal. Descends le chercher.', 'Roy’s waiting at Calum’s gate in Glen Ardal. Get out and call him.'),
  },
  april: ROUNDS[2],
  stay: { ...ENDING.stay, date: say('15 avr. 1998', '15 Apr 1998'), weather: 'golden' },
};
export function following(journal) {
  switch (journal.stage) {
    case 'october': return journal.november ? 'november' : 'january';
    case 'november': return 'january';
    case 'january': return 'thursday';
    case 'thursday': return 'april';
    case 'april': return journal.end === 'keys' ? 'stay' : null;
    default: return null;
  }
}

export function newJournal() {
  return { stage: 'october', end: null, history: [], mail: {}, met: {}, roy: {}, watch: {}, returned: [], readings: {} };
}

export function canSleep(journal, complete) {
  if (!complete) return false;
  if (journal.stage === 'stay') return true;
  if (!following(journal)) return false;
  if (journal.stage === 'october' && journal.november === undefined) return false;
  return !days[journal.stage].letter || journal.end === 'keys' || !!journal.mail[journal.stage];
}
