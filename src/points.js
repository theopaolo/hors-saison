import { glue, localise } from './language.js';

// What you meet away from the road. The atelier writes this list: npm run atelier, then Carte. The checks: node tools/story.mjs
//   kind    pensee  comes to you while you walk, over your head
//           regard  is already there in the landscape, and you can look at it
//           objet   is a drawing standing there, and you can look at it
//           carte   is a drawing you pick up, and keep in the notebook
//   map     where it is, in the units of Lossay's map. Without it, a pensee can come anywhere.
//   reach   metres around it in which a pensee comes
//   when    what a pensee waits for, one of WHENS
//   round   the only season a pensee comes in: 0 October and November, 1 January, 2 April
//   art, size, family   the drawing in src/art, its height in metres, the back of the card
export const POINTS = [];

// Weather, then what you are doing, then which animal is close
export const WHENS = [
  'golden', 'mist', 'rain', 'dusk', 'night',
  'summit', 'water', 'still', 'seat',
  'mouton', 'vache', 'lapin', 'macareux', 'goeland', 'corbeau', 'huitrier', 'becasseau', 'crabe', 'phoque', 'loutre',
];

glue(POINTS);
localise({ POINTS });
