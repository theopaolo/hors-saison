import * as THREE from 'three';
import { actor, calm, film, gustAt, oneOf, play, shoot } from './acting.js';
import { createCutout, wind } from './paint.js';
import { surface } from './swimmers.js';

const FAR = 450; // metres. Beyond, they are two pixels and wait.
const films = (who, acts) => Object.fromEntries(Object.entries(acts).map(([k, cues]) => [k, Array.isArray(cues) ? cues.map((c) => film(who, c)) : film(who, cues)]));

const COW = {
  gaze: ['. 34, rumine 3, . 3, rumine 3, . 3, rumine 3, . 3, rumine 3, . 20', '. 14, queue 2, queue-2 3, queue 2, . 5, queue 2, queue-2 2, queue 2, . 26', '. 44', '. 8, tourne 3, . 22, rumine 3, . 3, rumine 3, . 12'],
  gust: '. 1, vent-2 2, vent 5, vent-2 2, vent 3, vent-2 3, vent 4, vent-2 3, . 4',
  turn: '. 2, tourne 3, 2 30', look: '2 40', back: '2 4, tourne 3, . 10',
  down: '. 10, genoux 7, couche 6', up: 'couche 6, genoux 9, . 12',
  rest: ['couche 40, couche-3 3, couche 3, couche-3 3, couche 3, couche-3 3, couche 24', 'couche 30, couche-4 2, couche 40', 'couche 12, couche-3 2, couche 2, couche-3 2, couche 38'],
  stare: 'couche-4 2, couche-2 30, couche-2 14, couche-4 2, couche 10',
};
const COWS = { vache: films('vache', COW), 'vache-brune': films('vache-brune', COW) };
const DOG = films('chien', {
  sleep: '. 15, souffle 12', hears: 'oreille 9, souffle 2, oreille 7', wakes: 'oreille 3, 2-oreille 2, 2 9, 2-oreille 2, 2 4, leve 4, debout 5',
  walk: 'pas-1 1, pas-2 1, pas-3 1, pas-4 1', wag: 'debout 2, debout-2 2, debout-3 1, debout-2 2, debout-3 1, debout-2 2, debout-3 1, debout-2 2, debout-3 2, debout 9',
  sits: 'debout 3, leve 2, assis 6', sit: ['assis 26, assis-3 1, assis-2 2, assis-3 1, assis-2 2, assis-3 1, assis 12', 'assis 40', 'assis 6, assis-3 1, assis-2 2, assis-3 1, assis-2 2, assis-3 1, assis-2 2, assis 30'],
  rises: 'assis 4, leve 2, debout 5', turns: 'debout 2, face 3', lies: 'debout 6, leve 5, 2 26, 2-oreille 2, 2 14, oreille 6',
});
const SEAL = films('phoque', {
  doze: ['2 60', '2 14, gratte 3, 2 2, gratte 3, 2 2, gratte 3, 2 34', '2 6, cligne 5, . 26, cligne 3, 2 24'],
  looks: 'cligne 2, . 16', stares: ['. 26, cligne 1, . 10', '. 8, dos 16, . 10'], goes: 'dos 3, . 3', heave: 'glisse 2, glisse-2 3',
  watch: ['tete 34, tete-2 2, tete 20', 'tete 22, tete-2 1, tete 1, tete-2 1, tete 30'], sinks: 'tete-2 2, tete-3 5', under: '. 60',
});
const PUFFIN = films('macareux', {
  stands: ['. 7, 2 9, . 4, 2 3, . 10', '. 5, ailes 1, ailes-2 1, ailes 1, ailes-2 1, ailes 1, ailes-2 1, ailes 1, . 12', '. 6, salue 3, . 3, salue 3, . 9', '2 12, . 4, 2 14'],
  runs: 'court-1 1, court-2 1, court-3 1, court-4 1', arrives: '. 3, 2 3, . 3, salue 4', proud: ['brin 16, brin 5', 'brin 24'], drops: 'salue 3, . 5, 2 6',
});
const bird = (who) => films(who, {
  glides: ['c 34', 'c 52', 'c 22'],
  beats: ['a 1, c 1, b 1, d 1, a 1, c 1, b 1, d 1, a 1, c 26', 'a 1, c 1, b 1, d 1, a 1, c 1, b 1, d 1, a 1, c 1, b 1, d 1, a 1, c 40'],
  flaps: 'a 1, c 1, b 1, d 1', brakes: who === 'goeland' ? 'a 1, b 1, a 1, b 1, freine 4' : 'a 1, b 1, a 1, b 1, envol 3', lands: 'envol 1, pose 12', leaves: 'pose 1, envol 2',
  stands: who === 'goeland' ? ['pose 40', 'pose 8, pose-2 3, pose 3, pose-2 14, pose 10', 'pose 12, crie 2, pose 1, crie 3, pose 1, crie 2, pose 20'] : ['pose 44', 'pose 10, crie 2, pose 2, crie 2, pose 2, crie 3, pose 26'],
  walks: 'pas 2, pose 1, pas-2 2, pose 1, pas 2, pose 1, pas-2 2, pose 16',
});
const WADER = films('becasseau', {
  runs: 'court-1 1, court-2 1, court-3 1, court-4 1', probes: ['pique 2, pique-2 1, pique 1, pique-2 1, pique 2', 'pique 1, pique-2 2, pique 2, . 2'], stands: ['. 5', '. 12', '. 3'], sleeps: 'dort 40',
});
const OYSTER = films('huitrier', {
  stands: ['. 26', '. 14, crie 2, . 2, crie 2, . 2, crie 3, . 16', '. 8, pique 3, . 2, pique 4, . 10'], walks: 'pas-1 2, pas-2 2', calls: 'crie 2, . 1, crie 2', flaps: 'vole-a 1, vole-c 1, vole-b 1, vole-d 1',
});
const CRAB = films('crabe', { hides: 'enfoui 40', wakes: 'enfoui 3, . 6', threatens: 'pinces 9, . 2, pinces 7', runs: 'pas-1 1, pas-2 1', digs: '. 5, enfoui 12' });
const OTTER = films('loutre', {
  swims: 'nage 2, nage-2 2', runs: 'court-1 2, court-2 1, court-3 2, court-4 1', eats: ['mange 5, mange-2 3, mange 4, mange-2 3, mange 7', 'mange 9, mange-2 4, mange 6'], looks: 'debout 26', stands: '. 9', dives: 'nage-2 2',
});
const RABBIT = films('lapin', { grazes: ['broute 9, broute-2 4, broute 7, broute-2 3, broute 12', 'broute 6, broute-2 4, broute 8, . 14', '. 20, broute 10, broute-2 4, broute 9'], hears: 'oreilles 14', bolts: 'bond-1 2, bond-2 2', dives: ['bond-2 1', 'bond-1 1'], waits: '. 24', lingers: ['. 30', '. 90', '. 60'], peeps: 'oreilles 22', sits: '. 9' });
const HEN = {
  pecks: ['. 8, picore 3, picore-2 3, picore 3, picore-2 4, . 9', 'picore 3, picore-2 2, picore 3, . 12', '. 14, regarde 5, . 6', 'picore 4, picore-2 3, picore 2, picore-2 3, regarde 7'],
  looks: 'regarde 12, . 4', walks: 'pas-1 2, . 1, pas-2 2, . 1', runs: 'pas-1 1, pas-2 1',
  sits: ['assise 34, dort 1, assise 22', 'assise 16, dort 1, assise 2, dort 1, assise 30', 'assise 48'], sleeps: ['dort 90', 'dort 60, assise 9, dort 50'], stands: ['. 26, regarde 9, . 12', '. 12, regarde 4, . 20'],
};
const HENS = Object.fromEntries(['poule', 'poule-blanche', 'poule-noire'].map((who) => [who, films(who, HEN)]));
const BIRDS = { goeland: bird('goeland'), corbeau: bird('corbeau') };

// Each animal has a life: a story that hands out its next film whenever the last one ends, or as soon as "until" comes true.
export function createAnimals(scene, world) {
  const cast = [];
  const right = new THREE.Vector3();
  const height = world.getTerrainHeight;
  const van = { x: 0, z: 0, y: 0, yaw: 0, parked: 0 };

  function hire(who, tall, x, z, life, more) {
    const mesh = createCutout(who, tall);
    scene.add(mesh);
    const a = actor({
      mesh, x, z, sink: Math.min(0.03, tall * 0.04), y: height(x, z), // sink: how far its feet are in the ground, next to nothing for a crab
      homeX: x, homeZ: z, flip: Math.random() < 0.5, frame: '',
      dist: Infinity, // how far you are
      until: null, stride: 0, wayX: 0, wayZ: 0, // metres walked at every new drawing, and where to
      hidden: false, flying: null, phase: Math.random() * 6.28, ...more,
    });
    a.life = life(a);
    play(a, a.life.next().value);
    a.left = calm ? Infinity : a.left * Math.random();
    mesh.position.set(x, (a.y -= a.sink), z);
    cast.push(a);
    return a;
  }
  // The way to go, and which side of the drawing that is
  function head(a, x, z, stride) {
    const far = Math.hypot(x - a.x, z - a.z) || 1;
    [a.wayX, a.wayZ, a.stride] = [(x - a.x) / far, (z - a.z) / far, stride];
    // Straight ahead or straight at you it keeps the side it has, or it would turn round at every step
    const across = a.wayX * right.x + a.wayZ * right.z;
    if (Math.abs(across) > 0.34) a.flip = across < 0;
  }
  const you = { x: 0, z: 0 };
  const facesYou = (a) => (you.x - a.x) * right.x + (you.z - a.z) * right.z < 0;
  const downwind = (a) => (0.62 * right.x + 0.785 * right.z < 0) === a.flip;

  /* ---------- Cattle ---------- */
  function* cow(a) {
    const F = COWS[a.who];
    for (;;) {
      if (a.dist < 14) {
        yield F.turn;
        while (a.dist < 17) yield F.look;
        yield F.back;
      }
      a.until = () => a.dist < 14 || (downwind(a) && wind.uWind.value > 0.22 && gustAt(a.x, a.z) > 0.55 && a.frame === a.who && (a.gust = true));
      yield oneOf(F.gaze);
      if (a.gust) yield F.gust;
      a.gust = false;
      if (!a.sleepy || Math.random() < 0.75) continue;
      yield F.down;
      for (let k = 6 + Math.random() * 10; k > 0; k--) {
        a.until = () => a.dist < 9 && !a.met;
        yield oneOf(F.rest);
        if (a.dist < 9 && !a.met) yield F.stare; // and that is all you get
        a.met = a.dist < 9;
      }
      yield F.up;
    }
  }

  /* ---------- Calum's dog: asleep on his paws until somebody turns up ---------- */
  function* dog(a) {
    for (;;) {
      a.until = () => a.dist < 16;
      yield DOG.sleep;
      if (a.dist > 16) continue;
      a.until = () => a.dist < 10;
      yield DOG.hears;
      if (a.dist > 10) continue;
      a.flip = facesYou(a);
      yield DOG.wakes;
      for (let k = 0; k < 4 && a.dist > 2.2; k++) {
        head(a, you.x, you.z, 0.1);
        yield DOG.walk;
      }
      yield DOG.wag;
      yield DOG.wag;
      yield DOG.sits;
      while (a.dist < 13) {
        if (a.flip !== facesYou(a)) {
          yield DOG.rises;
          yield DOG.turns;
          a.flip = facesYou(a);
          yield DOG.sits;
        }
        yield oneOf(DOG.sit);
      }
      yield DOG.rises;
      yield DOG.turns;
      while (Math.hypot(a.homeX - a.x, a.homeZ - a.z) > 0.3) {
        head(a, a.homeX, a.homeZ, 0.1);
        yield DOG.walk;
      }
      yield DOG.lies;
    }
  }

  /* ---------- Seals: they would rather not, but they go. Then a head watches you from further out. ---------- */
  function* seal(a) {
    const splashes = (k) => a.dist < 200 && surface.ring(a.x, a.z, k);
    for (;;) {
      a.until = () => a.dist < 21;
      yield oneOf(SEAL.doze);
      if (a.dist > 21) continue;
      yield SEAL.looks;
      while (a.dist > a.shy && a.dist < 26) {
        a.until = () => a.dist < a.shy;
        yield oneOf(SEAL.stares);
      }
      if (a.dist > a.shy) continue;
      yield SEAL.goes;
      for (let k = 0; k < 60 && height(a.x, a.z) > -0.95; k++) {
        head(a, a.seaX, a.seaZ, 0.34);
        yield SEAL.heave;
      }
      splashes(0.6);
      a.hidden = true;
      yield SEAL.under;
      [a.x, a.z, a.afloat] = [a.seaX, a.seaZ, true];
      let away = 0;
      while (away < 4) {
        a.hidden = false;
        splashes(0.4);
        a.until = () => a.dist < 6;
        yield oneOf(SEAL.watch);
        a.until = () => a.dist < 6;
        yield oneOf(SEAL.watch);
        yield SEAL.sinks;
        a.hidden = true;
        splashes(0.4);
        yield SEAL.under;
        away = Math.hypot(you.x - a.homeX, you.z - a.homeZ) > 60 ? away + 1 : 0;
      }
      [a.x, a.z, a.afloat, a.hidden] = [a.homeX, a.homeZ, false, false];
      a.y = height(a.x, a.z) - a.sink;
    }
  }

  /* ---------- Puffins: urgent business two metres away, and back ---------- */
  function* puffin(a) {
    for (;;) {
      for (let k = Math.random() * 1.6; k > 0; k--) {
        a.until = () => a.dist < 4;
        yield oneOf(PUFFIN.stands);
      }
      const turn = Math.atan2(right.z, right.x) + (Math.random() - 0.5) * 1.6 + (Math.random() < 0.5 ? Math.PI : 0); // across the view, or nobody sees the hurry
      const far = 1.2 + Math.random() * 2;
      let [x, z] = [a.homeX + Math.cos(turn) * far, a.homeZ + Math.sin(turn) * far];
      if (a.dist < 4) [x, z] = [a.x + (a.x - you.x), a.z + (a.z - you.z)];
      for (let k = 0; k < 14 && Math.hypot(x - a.x, z - a.z) > 0.25; k++) {
        head(a, x, z, 0.062);
        yield PUFFIN.runs;
      }
      yield PUFFIN.arrives;
      yield oneOf(PUFFIN.proud);
      yield PUFFIN.drops;
      for (let k = 0; k < 40 && Math.hypot(a.homeX - a.x, a.homeZ - a.z) > 0.25; k++) {
        head(a, a.homeX, a.homeZ, 0.062);
        yield PUFFIN.runs;
      }
    }
  }

  /* ---------- The edge of the water ---------- */
  // Down behind a wave to eat, and back up before the next. They all start together, each with its own idea of when.
  function* sanderling(a) {
    for (;;) {
      const wave = (wind.uTime.value * 0.125 + a.late * 0.14 + a.beat) % 1; // the lap of world/water.js, more or less
      const flees = a.dist < 5;
      let [off, along] = [wave < 0.55 ? 1.5 + a.late * 1.4 : -1.6 - a.late, a.along];
      if (flees) a.along = along += Math.sign((a.x - you.x) * a.tx + (a.z - you.z) * a.tz || 1) * 3.5;
      else if (Math.random() < 0.1) a.along += (Math.random() - 0.5) * 1.6;
      a.along += (a.own - a.along) * (a.dist > 24 ? 0.2 : 0);
      const [x, z] = [a.homeX + a.sx * off + a.tx * along, a.homeZ + a.sz * off + a.tz * along];
      let far = Math.hypot(x - a.x, z - a.z);
      for (let k = 0; k < 14 && far > 0.2; k++) {
        head(a, x, z, Math.min(far / 4, flees ? 0.2 : 0.14));
        yield WADER.runs;
        far = Math.hypot(x - a.x, z - a.z);
      }
      if (a.dist > 60 && Math.random() < 0.02) yield WADER.sleeps;
      yield wave < 0.55 ? oneOf(WADER.probes) : oneOf(WADER.stands);
    }
  }
  // They see you first, tell everybody, and leave together for the other end of the beach
  function* oystercatcher(a) {
    for (;;) {
      a.until = () => a.dist < 13;
      yield oneOf(OYSTER.stands);
      if (a.dist > 13) {
        if (Math.random() < 0.4) {
          const [x, z] = [a.homeX + (Math.random() - 0.5) * 5, a.homeZ + (Math.random() - 0.5) * 3];
          for (let k = 0; k < 9 && Math.hypot(x - a.x, z - a.z) > 0.3; k++) {
            head(a, x, z, 0.07);
            yield OYSTER.walks;
          }
        }
        continue;
      }
      yield OYSTER.calls;
      const [x, z] = a.away ? [a.nestX, a.nestZ] : a.other;
      a.away = !a.away;
      a.mesh.castShadow = false;
      [a.vx, a.vy, a.vz] = [(x - a.x) * 0.05, 2.4, (z - a.z) * 0.05];
      const over = Math.max(height(x, z), 0);
      crossTo(a, x, over - 0.02, z, 9, -0.5);
      while (a.t < 1) {
        a.until = () => a.t === 1;
        yield OYSTER.flaps;
      }
      a.flying = null;
      a.mesh.rotation.z = 0;
      a.mesh.castShadow = true;
      [a.x, a.y, a.z, a.homeX, a.homeZ] = [x, over - 0.02, z, x, z];
    }
  }
  function* crab(a) {
    const home = (x, z) => height(x, z) > 0.1 && height(x, z) < 1.5;
    for (;;) {
      a.until = () => a.dist < 3.6;
      yield CRAB.hides;
      if (a.dist > 3.6) continue;
      yield CRAB.wakes;
      if (a.dist < 2.6) yield CRAB.threatens;
      // Sideways, or it would not be one: across the view, away from you, and along the water
      let way = (a.x - you.x) * right.x + (a.z - you.z) * right.z < 0 ? -1 : 1;
      if (!home(a.x + right.x * way * 1.5, a.z + right.z * way * 1.5)) way = -way;
      for (let k = 0; k < 14 && home(a.x + right.x * way * 0.3, a.z + right.z * way * 0.3); k++) {
        head(a, a.x + right.x * way, a.z + right.z * way, 0.11);
        yield CRAB.runs;
      }
      a.stride = 0;
      yield CRAB.digs;
      a.until = () => a.dist > 6;
      yield CRAB.hides;
    }
  }
  // Fishes along the shore, brings it up on the stones, eats, and does not like to be watched
  function* otter(a) {
    let [at, way] = [Math.floor(a.beat.length / 2), 1];
    // Swims to a point of its beat, or to where its feet touch the ground
    function* swim(x, z, until = -Infinity) {
      for (let k = 0; k < 60 && Math.hypot(x - a.x, z - a.z) > 0.6 && height(a.x, a.z) < until; k++) {
        head(a, x, z, 0.21);
        if (Math.random() < 0.06 && a.dist < 90) surface.ring(a.x, a.z, 0.3);
        yield OTTER.swims;
      }
    }
    for (;;) {
      a.afloat = true;
      for (let k = 5 + Math.random() * 6; k > 0; k--) {
        if (!a.beat[at + way]) way = -way;
        at += way;
        yield* swim(...a.beat[at], Infinity);
      }
      if (a.dist < 14) continue;
      while (at !== a.gate) {
        at += Math.sign(a.gate - at);
        yield* swim(...a.beat[at], Infinity);
      }
      yield* swim(a.homeX, a.homeZ, -0.14);
      a.afloat = false;
      for (let k = 0; k < 40 && Math.hypot(a.homeX - a.x, a.homeZ - a.z) > 0.5; k++) {
        head(a, a.homeX, a.homeZ, 0.2);
        yield OTTER.runs;
      }
      a.stride = 0;
      a.met = false;
      for (let k = 7; k > 0 && a.dist > 7; k--) {
        a.until = () => a.dist < 7 || (a.dist < 14 && !a.met);
        yield oneOf(OTTER.eats);
        if (a.dist > 14 || a.met) continue;
        a.met = true;
        a.until = () => a.dist < 6;
        yield OTTER.looks;
      }
      for (let k = 0; k < 60 && height(a.x, a.z) > -0.16; k++) {
        head(a, ...a.beat[a.gate], 0.3);
        yield OTTER.runs;
      }
      if (a.dist < 120) surface.ring(a.x, a.z, 0.8);
    }
  }
  // One sees you, and all of them run. warren: { holes: [[x, z]], alarm: when somebody last ran }
  function* rabbit(a) {
    const { warren } = a;
    const now = () => wind.uTime.value;
    const danger = () => a.dist < a.shy || now() - warren.alarm < 0.9;
    const far = ([x, z]) => Math.hypot(x - a.x, z - a.z);
    function* runs(x, z, stride) {
      for (let k = 0; k < 40 && far([x, z]) > 0.35; k++) {
        const bend = (k % 4 < 2 ? 0.2 : -0.2) * Math.min(1, far([x, z]) / 3);
        const turn = Math.atan2(z - a.z, x - a.x) + bend;
        head(a, a.x + Math.cos(turn), a.z + Math.sin(turn), Math.min(stride, far([x, z]) / 2));
        yield RABBIT.bolts;
      }
      a.stride = 0;
    }
    // Into the ground, or out of it, in three drawings
    const show = (sink) => {
      a.sink = sink;
      a.y = height(a.x, a.z) - sink;
    };
    for (;;) {
      a.until = () => a.dist < 12 || danger();
      yield oneOf(RABBIT.grazes);
      if (a.dist > 12 && !danger()) {
        if (Math.random() < 0.5) {
          head(a, a.homeX + (Math.random() - 0.5) * 6, a.homeZ + (Math.random() - 0.5) * 6, 0.16);
          yield RABBIT.bolts;
        }
        continue;
      }
      if (!danger()) {
        a.until = danger;
        yield RABBIT.hears;
        if (!danger()) continue;
      }
      if (a.dist < a.shy) warren.alarm = now();
      // The nearest hole that is not behind you
      const past = ([x, z]) => ((x - a.x) * (you.x - a.x) + (z - a.z) * (you.z - a.z) > 0 ? 9 : 0);
      const hole = [...warren.holes].sort((p, q) => far(p) + past(p) - far(q) - past(q))[0];
      yield* runs(...hole, 0.66);
      for (const deep of [0.14, 0.28, 0.42]) {
        show(deep);
        yield deep === 0.28 ? RABBIT.dives[1] : RABBIT.dives[0];
      }
      a.hidden = true;
      do yield RABBIT.waits; while (a.dist < 15);
      yield oneOf(RABBIT.lingers);
      if (a.dist < 15) continue;
      a.hidden = false;
      for (const [deep, look] of [[0.34, RABBIT.peeps], [0.18, RABBIT.sits], [0.02, RABBIT.hears]]) {
        show(deep);
        a.until = () => a.dist < 10;
        yield look;
      }
      show(0.02);
      yield* runs(a.homeX, a.homeZ, 0.3);
    }
  }

  /* ---------- Rhona's hens. They sleep in the Hillman, go in when it rains or gets dark, and come out by the back window. ---------- */
  const roost = { in: false, alarm: -99 }; // in: time to be inside, seasons.js says when. alarm: when you last sounded your horn
  // On to a point in the air: up the plank, or a hop
  function* goes(a, [x, y, z], pace, hop, look) {
    [a.from, a.to, a.t] = [[a.x, a.y, a.z], [x, y, z], 0];
    const far = Math.hypot(x - a.x, y - a.y, z - a.z);
    head(a, x, z, 0);
    a.flying = (_, dt) => {
      a.t = Math.min(1, a.t + (dt * pace) / Math.max(far, 0.1));
      [a.x, a.y, a.z] = a.from.map((v, i) => v + (a.to[i] - v) * a.t);
      a.mesh.position.set(a.x, a.y + 4 * a.t * (1 - a.t) * hop, a.z);
    };
    while (a.t < 1) {
      a.until = () => a.t >= 1;
      yield look;
    }
    a.flying = null;
    a.mesh.position.set(a.x, a.y, a.z);
  }
  function* hen(a) {
    const F = HENS[a.who];
    const { car, seat, perch } = a;
    const indoors = () => roost.in || a.keen; // keen: she has a front seat and does not leave it
    const startled = () => a.dist < 1.9 || (a.dist < 40 && wind.uTime.value - roost.alarm < 0.4);
    function* walks(x, z, stride, look) {
      for (let k = 0; k < 60 && Math.hypot(x - a.x, z - a.z) > 0.12; k++) {
        head(a, x, z, Math.min(stride, Math.hypot(x - a.x, z - a.z) / look.length));
        yield look;
      }
      a.stride = 0;
    }
    const at = ([x, y, z]) => {
      [a.x, a.y, a.z] = [x, y, z];
      a.mesh.position.set(x, y, z);
    };
    if (indoors()) at(seat);
    else if (perch) at(perch);
    let inside = indoors();
    for (;;) {
      if (inside) {
        a.until = () => !indoors();
        yield oneOf(roost.in ? F.sleeps : F.sits);
        if (indoors()) continue;
        yield F.looks;
        if (a.dist > 80) at([a.homeX, height(a.homeX, a.homeZ), a.homeZ]);
        else for (const step of car.steps.toReversed()) yield* goes(a, step, 0.7, 0.03, F.walks);
        inside = false;
        if (perch) {
          if (a.dist > 80) at(perch);
          else yield* goes(a, perch, 1.8, 0.4, F.runs);
        } else yield* walks(a.homeX, a.homeZ, 0.05, F.walks);
        continue;
      }
      if (indoors()) {
        inside = true;
        if (a.dist > 80) {
          at(seat);
          continue;
        }
        for (let k = Math.random() * 4; k > 1; k--) yield oneOf(perch ? F.stands : F.pecks); // not all at once
        const [foot, ...up] = car.steps;
        if (perch) yield* goes(a, foot, 2.2, 0.5, F.runs);
        else yield* walks(foot[0], foot[2], 0.06, F.walks);
        for (const step of [...up, seat]) yield* goes(a, step, 0.7, 0.03, F.walks);
        continue;
      }
      a.until = () => indoors() || (!perch && startled());
      yield oneOf(perch ? F.stands : F.pecks);
      if (perch) continue;
      if (startled()) {
        const away = Math.atan2(a.z - you.z, a.x - you.x) + (Math.random() - 0.5);
        yield* walks(a.x + Math.cos(away) * 1.4, a.z + Math.sin(away) * 1.4, 0.16, F.runs);
        yield F.looks;
      } else if (Math.random() < 0.6) yield* walks(a.homeX + (Math.random() - 0.5) * 2.4, a.homeZ + (Math.random() - 0.5) * 2.4, 0.045, F.walks);
    }
  }

  /* ---------- Gulls, and the raven of the pass ---------- */
  // Round and round, slower against the wind than with it
  function circles(a, dt) {
    const now = wind.uTime.value;
    a.turn += a.speed * (1 + 0.45 * (Math.cos(a.turn) * 0.785 - Math.sin(a.turn) * 0.62)) * dt;
    if (a.follows) {
      a.midX += (van.x - a.midX) * Math.min(1, dt * 0.12);
      a.midZ += (van.z - a.midZ) * Math.min(1, dt * 0.12);
    }
    const y = a.high + Math.sin(now * 0.5 + a.phase) * 1.8 + Math.sin(now * 1.3 + a.phase * 2) * 0.5;
    aloft(a, a.midX + Math.cos(a.turn) * a.radius, y, a.midZ + Math.sin(a.turn) * a.radius * 0.7, dt, -0.16 * (1 + Math.sin(now * 0.7 + a.phase) * 0.5));
  }
  // On its way from one point to another, along a curve that leaves and arrives in its own direction
  function crosses(a, dt) {
    a.t = Math.min(1, a.t + dt / a.time);
    aloft(a, curve(a, 0), curve(a, 1), curve(a, 2), dt, 0);
  }
  function curve(a, k) {
    const t = a.t;
    const u = 1 - t;
    return u * u * (1 + 2 * t) * a.from[k] + t * u * u * a.time * a.out[k] - t * t * u * a.time * a.in[k] + t * t * (3 - 2 * t) * a.to[k];
  }
  function aloft(a, x, y, z, dt, lean) {
    const per = 1 / Math.max(dt, 1e-3);
    a.vx = (x - a.x) * per;
    a.vy = (y - a.y) * per;
    a.vz = (z - a.z) * per;
    const go = a.vx * right.x + a.vz * right.z;
    if (Math.abs(go) > 1.2) a.flip = go < 0;
    a.x = x;
    a.y = y;
    a.z = z;
    a.mesh.position.set(x, y, z);
    a.mesh.rotation.z += ((a.flip ? -lean : lean) - a.mesh.rotation.z) * Math.min(1, dt * 3);
  }
  function crossTo(a, x, y, z, speed, endY) {
    a.from[0] = a.x; a.from[1] = a.y; a.from[2] = a.z;
    a.to[0] = x; a.to[1] = y; a.to[2] = z;
    const far = Math.hypot(x - a.x, y - a.y, z - a.z);
    a.time = Math.max(1.2, far / speed);
    a.out[0] = a.vx || 0; a.out[1] = a.vy || 0; a.out[2] = a.vz || 0;
    // It comes down into the wind, and lifts a little before it touches
    a.in[0] = (x - a.x) / far * 1.5 - 1.4; a.in[1] = endY; a.in[2] = (z - a.z) / far * 1.5 - 1.8;
    a.t = 0;
    a.flying = crosses;
  }
  const spotOf = (a) => { // the roof of the van goes where the van goes
    if (!a.follows) return a.perch;
    const [s, c] = [Math.sin(van.yaw), Math.cos(van.yaw)];
    a.perch[0] = van.x + a.seat[0] * c + a.seat[1] * s;
    a.perch[1] = van.y + 2.78;
    a.perch[2] = van.z - a.seat[0] * s + a.seat[1] * c;
    return a.perch;
  };
  function* gull(a) {
    const F = BIRDS[a.who];
    if (calm) { // no flying about: it sits on its perch, or stays away
      a.hidden = !a.perch || a.follows;
      if (!a.hidden) [a.x, a.y, a.z] = a.perch;
      yield F.stands[0];
    }
    a.flying = circles;
    for (;;) {
      a.mesh.castShadow = false;
      for (let k = a.perch ? 3 + Math.random() * 12 : Infinity; k > 0; k--) yield oneOf(Math.random() < 0.55 ? F.glides : F.beats);
      if (a.follows ? van.parked < 25 + a.seat[2] : a.dist < 16) continue;
      crossTo(a, ...spotOf(a), 7.5, -0.4);
      while (a.time * (1 - a.t) > 1.6) {
        a.until = () => a.time * (1 - a.t) < 0.75;
        yield Math.random() < 0.4 ? F.flaps : F.glides[2];
      }
      a.until = () => a.t === 1;
      yield F.brakes;
      a.flying = null;
      a.mesh.rotation.z = 0;
      a.mesh.castShadow = true;
      [a.x, a.y, a.z] = spotOf(a);
      a.mesh.position.set(a.x, a.y, a.z);
      yield F.lands;
      const scared = () => (a.follows ? van.parked < 0.5 : a.dist < 6.5 + (a.phase % 2));
      for (let k = 6 + Math.random() * 14; k > 0 && !scared(); k--) {
        a.until = scared;
        if (a.room && Math.random() < 0.35) {
          const side = Math.hypot(a.x - a.perch[0], a.z - a.perch[2]) > 0.7 ? [a.perch[0], a.perch[2]] : [a.x + (Math.random() - 0.5) * 3, a.z + (Math.random() - 0.5) * 3];
          head(a, ...side, 0.045);
          yield F.walks;
        } else yield oneOf(F.stands);
      }
      yield F.leaves;
      a.mesh.castShadow = false;
      [a.vx, a.vy, a.vz] = [a.flip ? -right.x * 3 : right.x * 3, 2.5, a.flip ? -right.z * 3 : right.z * 3];
      a.turn = Math.atan2(a.z - a.midZ, a.x - a.midX) + 0.9;
      if (a.follows) [a.midX, a.midZ] = [van.x, van.z];
      crossTo(a, a.midX + Math.cos(a.turn) * a.radius, a.high, a.midZ + Math.sin(a.turn) * a.radius * 0.7, 8, 0.5);
      while (a.t < 1) {
        a.until = () => a.t === 1;
        yield a.t < 0.5 ? F.flaps : oneOf(F.beats);
      }
      a.flying = circles;
    }
  }

  function update(dt, camera, player, car) {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    you.x = player.x;
    you.z = player.z;
    van.parked = Math.abs(car.speed) < 0.3 ? van.parked + dt : 0;
    van.x = car.position.x;
    van.y = car.position.y;
    van.z = car.position.z;
    van.yaw = car.yaw;
    const now = wind.uTime.value;
    for (const a of cast) {
      if (a.guided) continue; // Roy is out with you
      const { mesh } = a;
      if (a.indoors) { // Roy, in the kitchen with Calum
        mesh.visible = false;
        continue;
      }
      a.dist = Math.hypot(player.x - a.x, player.z - a.z);
      if (Math.hypot(camera.position.x - a.x, camera.position.z - a.z) > FAR && !a.follows) {
        mesh.visible = false;
        continue;
      }
      if (a.flying) a.flying(a, dt);
      const frame = shoot(a, dt);
      if (frame !== a.frame) {
        a.frame = frame;
        if (a.stride) {
          a.x += a.wayX * a.stride;
          a.z += a.wayZ * a.stride;
          a.y = (a.perch ? world.standAt(a.x, a.z) : height(a.x, a.z)) - a.sink;
        }
        if (!a.flying) mesh.position.set(a.x, a.y, a.z);
      }
      if (a.done || a.until?.()) {
        a.until = null;
        a.stride = 0;
        play(a, a.life.next().value);
        if (calm) a.left = Infinity;
      }
      if (a.afloat) mesh.position.set(a.x, surface.level(a.x, a.z) + Math.sin(now * 1.1 + a.phase) * 0.03 - (a.draught ?? 0.1), a.z);
      mesh.show(frame, a.flip);
      if (calm && !a.flying) mesh.scale.y *= 1 + Math.sin(now * 1.5 + a.phase) * 0.01;
      mesh.visible = !a.hidden;
    }
  }

  // Where the water is, seen from a seal: the way down, until it is deep enough to look innocent
  function seaFrom(x, z) {
    let [best, least] = [null, Infinity];
    for (let k = 0; k < 24; k++) {
      const [c, s] = [Math.cos(k * 0.2618), Math.sin(k * 0.2618)];
      for (let r = 6; r < 60; r += 2) {
        if (height(x + c * r, z + s * r) > -2.2) continue;
        if (r < least) [best, least] = [[x + c * (r + 5), z + s * (r + 5)], r];
        break;
      }
    }
    return best || [x + 20, z];
  }

  // Which way the water is from a point of the shore, and which way the shore runs
  function shoreway(x, z) {
    const n = world.getTerrainNormal(x, z).setY(0).normalize();
    return { sx: n.x, sz: n.z, tx: -n.z, tz: n.x };
  }
  const flight = () => ({ from: [0, 0, 0], to: [0, 0, 0], in: [0, 0, 0], out: [0, 0, 0], vx: 0, vy: 0, vz: 0, t: 0, time: 1 });

  return {
    cast,
    sanderling: (x, z, along, late) => {
      const way = shoreway(x, z);
      const a = hire('becasseau', 0.3, x + way.tx * along, z + way.tz * along, sanderling, { ...way, along, own: along, late, beat: 0.2 });
      return Object.assign(a, { homeX: x, homeZ: z });
    },
    oystercatcher(x, z) {
      const { tx, tz, sx, sz } = shoreway(x, z);
      let other = [x, z];
      for (let r = 18; r < 46; r += 2) for (const s of [-1, 1]) {
        const [px, pz] = [x + tx * r * s + sx * 1.5, z + tz * r * s + sz * 1.5];
        if (height(px, pz) > 0.15 && height(px, pz) < 1.6) other = [px, pz];
      }
      return hire('huitrier', 0.4, x, z, oystercatcher, { ...flight(), other, nestX: x, nestZ: z });
    },
    crab: (x, z) => hire('crabe-enfoui', 0.23, x, z, crab),
    roost,
    startle: () => (roost.alarm = wind.uTime.value),
    // car: what createHillman() gives back. Two have the front seats, one the roof, three the yard.
    hens(car) {
      ['poule', 'poule-blanche', 'poule-noire', 'poule', 'poule-noire', 'poule-blanche'].forEach((who, i) => {
        const [x, z] = i < 3 ? car.yard : [car.yard[0] + Math.cos(i * 2.1) * 1.1, car.yard[1] + Math.sin(i * 2.1) * 1.1];
        hire(who, 0.52, x, z, hen, { who, car, seat: car.seats[i], keen: i < 2, perch: i === 2 && car.roof, sink: 0.01 });
      });
    },
    rabbit: (x, z, warren) => hire('lapin', 0.5, x, z, rabbit, { warren, shy: 6 + Math.random() * 2.5 }),
    // Its beat: points along the shore, a few metres out, where the water is deep enough to swim and there is no rock in the way
    otter(x, z) {
      const { sx, sz, tx, tz } = shoreway(x, z);
      const out = (along) => {
        for (let o = 2; o < 30; o += 1) {
          const [px, pz] = [x + tx * along + sx * o, z + tz * along + sz * o];
          if (height(px, pz) < -0.9) return [px, pz];
        }
        return null;
      };
      const beat = [out(0)];
      for (const way of [-1, 1]) {
        for (let along = 3; along < 34; along += 3) {
          const [p, last] = [out(along * way), way < 0 ? beat[0] : beat.at(-1)];
          if (!p || Math.hypot(p[0] - last[0], p[1] - last[1]) > 7) break;
          if (way < 0) beat.unshift(p);
          else beat.push(p);
        }
      }
      const gate = beat.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(beat[best][0] - x, beat[best][1] - z) ? i : best), 0);
      return hire('loutre', 0.62, x, z, otter, { beat, gate, draught: 0.02 });
    },
    update,
    cow: (who, x, z, flip, sleepy = false) => hire(who, 1.75, x, z, cow, { who, flip, sleepy }),
    dog(x, z) {
      this.roy = hire('chien', 0.72, x, z, dog, { flip: false, right });
      return this.roy;
    },
    puffin: (x, z) => hire('macareux', 0.56 + Math.random() * 0.12, x, z, puffin),
    seal(x, z) {
      const [seaX, seaZ] = seaFrom(x, z);
      return hire('phoque', 0.77 + Math.random() * 0.16, x, z, seal, { seaX, seaZ, shy: 7 + Math.random() * 4 });
    },
    // perch: where it comes down, [x, y, z]. room: it can walk about there. seat: a place on the roof of the van, and how long it thinks about it.
    bird(who, tall, x, z, radius, high, { perch = null, room = false, seat = null } = {}) {
      return hire(`${who}-c`, tall, x, z, gull, {
        who, midX: x, midZ: z, radius, high, y: high, turn: Math.random() * 6.28, speed: (5.5 + Math.random() * 2) / radius, perch: seat ? [0, 0, 0] : perch, room, seat, follows: !!seat,
        from: [0, 0, 0], to: [0, 0, 0], in: [0, 0, 0], out: [0, 0, 0], vx: 0, vy: 0, vz: 0, t: 0, time: 1,
      });
    },
  };
}
