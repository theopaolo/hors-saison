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

// away: the van has left the pier.
// arrival: 'boat' at sea, 'pier' with your suitcase, 'keys' once Iain has given them to you, 'van' while you look for his book, then nothing
export function newJournal() {
  return { stage: 'october', arrival: 'boat', end: null, history: [], mail: {}, met: {}, roy: {}, watch: {}, returned: [], readings: {} };
}

// Who is under a roof: Iain in the waiting room, Calum in his kitchen, when it pours and at night. in: they are inside already, and come out once it is nearly dry.
// Iain spends January there. He does not leave the quay before you have your van, and Calum is at the hospital on Roy's day.
export function indoors(id, { stage, arrival }, { rain, darkness }, inside) {
  if (id === 'iain' ? arrival : stage === 'thursday') return false;
  return (id === 'iain' && stage === 'january') || darkness > 0.92 || rain > (inside ? 0.1 : 0.5);
}

// Where the postman has left his van: at Rhona's once it is night, he lodges there, and at the pier in January, when he sorts the post in the waiting room.
// The rest of the time he is on his round. pier: metres from you to the waiting room.
export const berth = ({ stage }, { darkness }, pier) => (darkness > 0.92 ? 'baie' : stage === 'january' && pier < 300 ? 'attente' : null);

// What the ring leaves out during the first autumn, by its picture. A thing joins it once there is a use for it: the box and the books
// are in the van, the map is for the road. The radio and the camera wait until you have left the pier, the horn for sheep, the headlights for another van.
export function notYet({ stage, arrival, away }, knows) {
  if (stage !== 'october') return [];
  const ashore = ['pier', 'keys'].includes(arrival);
  const settling = arrival && !away; // you can drive off without giving Iain his book
  return [
    ...(ashore ? ['ui-fiches', 'chambre-pile'] : []),
    ...(settling && arrival !== 'met' ? ['ui-carte'] : []),
    ...(settling ? ['van-radio', 'ui-photo'] : []),
    ...(knows('first_sheep') ? [] : ['ui-klaxon']),
    ...(knows('spot_traffic') ? [] : ['van-phare']),
  ];
}

// Ishbel's cards come to hand one by one during the first autumn: her own and Iain's, then somebody's when you are sent to them,
// or when you find them by yourself. lent: the cards with a stamp of yours. here: the place you are in.
export function cardDue({ id, place }, { stage, met, read }, lent, here) {
  if (stage !== 'october' || lent[id] || met[id] || (place && place === here)) return true;
  return !!{ ishbel: true, iain: true, calum: lent.iain, effie: lent.calum, una: read }[id];
}

// Is there a letter to Ishbel that has not gone yet?
export const owesLetter = (journal) => !!days[journal.stage].letter && journal.end !== 'keys' && !journal.mail[journal.stage];

export function canSleep(journal, complete) {
  if (!complete) return false;
  return journal.stage === 'stay' || (!!following(journal) && !owesLetter(journal));
}
