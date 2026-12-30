import { POINTS } from '../points.js';

const REST = 14; // seconds of quiet between two thoughts
const LULL = 80; // and before one that could come anywhere
const CLOSE = { phoque: 30, loutre: 18, goeland: 9, corbeau: 12 }; // metres at which you notice an animal
const NEAR = 10;
const SUMMIT = 140; // metres above the sea

// The thought that comes now. A place has more to say than the weather, and the closest place comes first.
// you: { x, z }. now: the WHENS that are true. quiet: seconds since the last thought.
export function pick(thoughts, you, { round, now, quiet, told }, any = Math.random) {
  if (quiet < REST) return null;
  const fit = thoughts.filter((t) => !told(t.id) && (t.round === undefined || t.round === round) && (!t.when || now.has(t.when)));
  const [here] = fit.filter((t) => t.at).map((t) => [Math.hypot(you.x - t.at[0], you.z - t.at[1]), t]).filter(([far, t]) => far < t.reach).sort((a, b) => a[0] - b[0]);
  if (here) return here[1];
  const anywhere = quiet < LULL ? [] : fit.filter((t) => !t.at);
  return anywhere[Math.floor(any() * anywhere.length)] ?? null;
}

// What goes through your head on foot. Each thought comes once.
export function createThoughts({ sky, foot, cast, flock, narrative, fromMap }) {
  const thoughts = POINTS.filter((p) => p.kind === 'pensee').map((p) => ({ ...p, at: p.map && fromMap(...p.map) }));
  let quiet = LULL * 0.6;
  let still = 0;
  const last = { x: 0, z: 0 };

  function now({ x, y, z }) {
    const out = new Set();
    if (sky.stars > 0.6) out.add('night');
    else if (sky.darkness > 0.75) out.add('dusk');
    else if (sky.rain > 0.5) out.add('rain');
    else if (sky.mistDensity > 0.005) out.add('mist');
    else if (sky.sunStrength > 0.9) out.add('golden');
    if (y > SUMMIT) out.add('summit');
    if (foot.state.depth > 0.12) out.add('water');
    if (foot.state.seated) out.add('seat');
    else if (still > 6) out.add('still');
    for (const a of flock) if (Math.hypot(a.x - x, a.z - z) < NEAR) { out.add('mouton'); break; }
    for (const a of cast) {
      const who = a.frame.split('-')[0];
      if (!out.has(who) && a.frame !== 'crabe-enfoui' && !a.indoors && Math.hypot(a.x - x, a.z - z) < (CLOSE[who] ?? NEAR)) out.add(who);
    }
    return out;
  }

  // free: nobody talks, nothing to read, nothing within reach
  function update(dt, free) {
    quiet += dt;
    const { active, room, position } = foot.state;
    if (!active || room) return;
    still = Math.hypot(position.x - last.x, position.z - last.z) < 0.05 ? still + dt : 0;
    [last.x, last.z] = [position.x, position.z];
    if (!free || !thoughts.length) return;
    const thought = pick(thoughts, position, { round: narrative.season, now: now(position), quiet, told: (id) => narrative.knows(`pensee_${id}`) });
    if (!thought) return;
    quiet = 0;
    narrative.once(`pensee_${thought.id}`, () => narrative.think(thought.text));
  }
  return { update };
}

