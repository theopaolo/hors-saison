import { localise } from '../language.js';
import { fromMap } from './island.js';

// Every place on Lossay has two names. "printed" comes from the official map, "local" is what people say.
// You learn the local one when somebody says it: write {id} in a line of dialogue and it is taught.
//   map      where it is, in the units of tools/island/map.jpg
//   tag      where the name sits around the point: [dx, dy, anchor]
//   radius   metres around it that count as being there (none: you can never be there)
export const PLACES = [
  { id: 'attente', printed: 'Lossay Pier', local: 'l’Attente', map: [846, 412], tag: [6, 20, 'right'], radius: 130 },
  { id: 'allume', printed: 'Kilmoran', local: 'chez Una', map: [792, 372], tag: [4, -10, 'center'], radius: 150 },
  { id: 'barrieres', printed: 'Glen Ardal', local: 'Trop de barrières', map: [528, 462], tag: [-9, 5, 'right'], radius: 170 },
  {
    id: 'bouilloire', printed: 'Bealach na Gaoithe', local: 'la Bouilloire', map: [566, 338], tag: [10, 4, 'left'], radius: 170,
  },
  {
    id: 'vaches', printed: 'Tràigh Bhàn', local: 'le Dimanche des vaches', water: true, map: [385, 290], tag: [32, -36, 'right'], radius: 170,
  },
  { id: 'sorti', printed: 'House (ruin)', local: 'Toujours sorti', map: [488, 350], tag: [-10, 4, 'right'], radius: 110 },
  {
    id: 'lampe', printed: 'Rubha an Iar', local: 'la Dernière Lampe', water: true, map: [212, 322], tag: [-96, 30, 'left'], radius: 190,
  },
  {
    id: 'bureau', printed: 'Telephone', local: 'le Bureau des moutons', map: [606, 512], tag: [10, 4, 'left'], radius: 110,
  },
  { id: 'mile', printed: 'Forestry plantation', local: 'le Mile noir', map: [700, 262], tag: [4, -30, 'center'], radius: 150 },
  { id: 'arret', printed: 'Standing stones', local: 'l’Arrêt de bus', map: [478, 262], tag: [10, 4, 'left'], radius: 120 },
  {
    id: 'compagnie', printed: 'Chapel (ruin)', local: 'la Compagnie tranquille', map: [292, 392], tag: [10, 4, 'left'], radius: 110,
  },
  { id: 'veilleuse', printed: 'Beacon', local: 'la Veilleuse', water: true, map: [579.5, 585.5], tag: [10, 4, 'left'], radius: 110 },
  { id: 'voisin', printed: 'Sgeir Dhubh', local: 'le Voisin', water: true, map: [106, 296], tag: [-14, -14, 'left'] },
].map((p) => ({ ...p, x: fromMap(...p.map)[0], z: fromMap(...p.map)[1] }));

const byId = Object.fromEntries(PLACES.map((p) => [p.id, p]));

export function placeAt(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const p of PLACES) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < (p.radius || 0) && d < bestDist) [best, bestDist] = [p, d];
  }
  return best;
}

// The names people have taught you so far
export function createNames() {
  const known = new Set();
  const unwritten = new Set(); // learned since the map was last open

  return {
    known, unwritten,
    knows: (id) => known.has(id),
    local: (id) => byId[id].local,
    // What you would call it today
    of: (place) => (place ? (known.has(place.id) ? place.local : place.printed) : 'Lossay'),
    learn(id) {
      if (known.has(id)) return false;
      known.add(id);
      unwritten.add(id);
      return true;
    },
  };
}

localise({ PLACES });
