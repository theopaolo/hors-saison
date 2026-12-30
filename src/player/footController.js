import * as THREE from 'three';
import { clamp, lerp } from '../world/noise.js';
import { actor, calm, film, gustAt, oneOf, play, shoot, SHOT } from '../world/acting.js';
import { artTexture, createCutout, wind } from '../world/paint.js';
import { placeAt } from '../world/places.js';
import { out } from '../vehicle/careful.js';
import { looking } from './hands.js';

const HEIGHT = 1.84; // the card, a little taller than who is on it
const PACE = 1.04; // metres between two footsteps, three times what the planted boot moves from one drawing to the next (STRIDE in people.py)
const LONG_PACE = 1.35; // in a hurry
const FRAMES = 6; // drawings for two paces, marcheur-<view>-0 to 5
// Turning round: from behind, three quarters, side, three quarters, front
const VIEWS = ['dos', 'quart-dos', 'cote', 'quart', 'face'].map((v) => {
  const name = `marcheur-${v}`;
  const walk = (rain) => Array.from({ length: FRAMES }, (_, k) => `${name}${rain}-${k}`);
  return { still: name, starts: `${name}-part`, stops: `${name}-stop`, wet: `${name}-pluie`, walk: walk(''), soaked: walk('-pluie') };
});
const act = (cues) => film('marcheur', cues);
// With a suitcase, off the boat. Nobody drew it in the wind or in the rain, and it only goes the length of a pier.
const LADEN = VIEWS.map((v) => {
  const [still, starts, stops] = [v.still, v.starts, v.stops].map((name) => name.replace('marcheur-', 'marcheur-valise-'));
  const walk = v.walk.map((name) => name.replace('marcheur-', 'marcheur-valise-'));
  return { still, starts, stops, wet: still, walk, soaked: walk };
});
// What one does with nobody looking
const MOMENTS = [
  act('geste-1 2, geste 48, geste-1 2, dos 6'),
  act('dos-part 2, carte 38, carte-2 26, carte 24, carte-2 5, carte 20, dos-part 2, dos 6'),
  act('poches 34, poches-2 4, poches 3, poches-2 4, poches 60, dos 6'),
  act('dos-part 2, plie 2, accroupi 30, accroupi-2 40, accroupi 9, plie 3, dos 8'),
];
const SEAT = {
  rests: [act('assis 40'), act('assis 10, assis-2 30, assis 14'), act('assis 12, assis-3 34, assis 10')],
  rain: act('assis-pluie 40'),
  tea: act('assis 5, assis-the-1 9, assis-the-2 26, assis-the-1 5, assis-the-3 44, assis-the-4 10, assis-the-3 60, assis-the-4 8, assis-the-3 50, assis-the-4 12, assis 20'),
};
const LEE = /accroupi|-the-/; // down there, or bent over a cup, the wind goes past
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const WADE = 0.56; // metres of water before it comes in over the top of the boots
const PAD = 0.42; // how close you stand to a wall
const CLIMB = 0.95; // seconds to get over one of dry stone

// Third-person walk: a paper cutout character, a camera that trails behind, and a place to sit
// splashes: render/splashes.js. inside: the room you are in (world/rooms.js), or null
export function createFootController(camera, world, beachSeat, audio, scene, splashes) {
  const state = {
    active: false, // true when walking or sitting outside the van
    seated: false,
    position: new THREE.Vector3(),
    yaw: 0, // where the character faces
    camYaw: 0,
    pitch: 0.17,
    bobPhase: 0,
    stepAccum: 0,
    moving: 0,
    company: null, // where the person within reach stands
    depth: 0, // of the water you stand in
    wet: 0, // how much rain the coat has taken, 0 to 1. It dries slowly, faster next to a stove.
    muddy: 0, // metres of wet prints your boots still leave
    room: null,
    laden: false, // carrying a suitcase
    close: false, // the camera is so near that your back would fill the picture
    look: 0, // in a room: how far you have turned the picture, and how far up
    nod: 0,
    onDeep() {}, // the water has found the top of a boot
  };
  let seatedBaseYaw = 0;
  let settling = 0; // seconds left for the camera to swing round to the view
  let onLog = false; // sitting on the driftwood rather than on the ground

  let still = 0; // seconds without moving
  let pace = 0; // 0 to 1, the first step is a short one
  let seen = 0; // which of VIEWS, from -4 to 4, negative when facing right
  let turning = 0;
  let held = 0; // seconds left for the drawing of a start or a stop
  let walked = false;
  let soaked = false;
  let over = null; // the wall you are climbing: { from, to, t, high }
  let goal = null; // where you walk by yourself, to stand next to somebody: { x, z, yaw, left }
  let pushing = 0; // seconds you have been leaning on it
  let dripped = 0;
  let flutter = 0;
  let blow = 0; // how much of the coat the wind has: 0 it hangs, 1 it stirs, 2 it flies
  let side = 0; // and where to in the picture: 1 right, -1 left, 0 to you or away from you
  let frame = ''; // the drawing you see
  let next = 10; // when the next quiet moment comes
  let last = null;
  const tale = actor(); // what goes on sitting down, or standing about
  let tilt = 0;
  let tiltSpeed = 0;

  const walker = createCutout('marcheur-dos', HEIGHT);
  walker.visible = false;
  scene.add(walker);

  function turn(dx, dy) {
    if (state.room) {
      state.look = clamp(state.look - dx * 0.0011, -0.22, 0.22);
      state.nod = clamp(state.nod + dy * 0.002, -0.25, 0.6);
      return;
    }
    state.camYaw -= dx * 0.0046;
    state.pitch = clamp(state.pitch + dy * 0.003, 0.02, 0.9);
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const want = new THREE.Vector3();
  const look = new THREE.Vector3();
  let snap = true;

  function enterFromCar(carState) {
    // Step out on the driver side (+X), or the other side if that drops into the sea or there is a wall, or by the back doors
    const [c, k] = [Math.cos(carState.yaw), Math.sin(carState.yaw)];
    const at = (side, back) => {
      const [x, z] = [carState.position.x + c * side + k * back, carState.position.z - k * side + c * back];
      return [x, world.standAt(x, z), z];
    };
    const bad = ([x, y, z]) => (!world.floorAt(x, z) && world.depthAt(x, z) > 0.3) || Math.abs(y - carState.position.y) > 1 || world.blockedBy(x, z, PAD, (s) => !s.water);
    const spots = [at(2.35, 0), at(-2.35, 0), at(0, 3.4), at(0, -3.4)];
    const spot = spots.find((s) => !bad(s)) || spots[0];

    state.active = true;
    state.seated = false;
    state.position.set(...spot);
    state.yaw = state.camYaw = carState.yaw;
    state.pitch = 0.17;
    state.bobPhase = 0;
    state.stepAccum = 0;
    snap = true;
    audio.playDoorToggle(true);
  }

  // Off the boat, somewhere that is not next to the van. yaw: where you came from is behind you.
  function land({ x, z }, yaw) {
    Object.assign(state, { active: true, seated: false, yaw, camYaw: yaw, pitch: 0.17, bobPhase: 0, stepAccum: 0 });
    state.position.set(x, world.standAt(x, z), z);
    [still, next, tale.film, seen] = [0, 10, null, 0];
    snap = true;
  }

  // Over a threshold: into a room of world/rooms.js, or out on the island again
  function step(room, at, yaw) {
    state.room = room;
    state.position.copy(at);
    state.yaw = room ? -Math.PI / 2 : yaw; // you come in on the left
    state.camYaw = room ? 0 : yaw;
    [state.look, state.nod, state.pitch, state.depth, state.muddy] = [0, 0, 0.17, 0, room ? 0 : state.muddy];
    [still, next, tale.film, seen] = [0, 10, null, room ? -2 : 0];
    snap = true;
  }
  // Next to somebody rather than in front of them, and turned to them. On the side you are on, if there is room.
  function goBeside({ x, z }) {
    const p = state.position;
    const side = p.x < x ? -1 : 1;
    for (const s of [side, -side]) {
      for (const near of [0.78, 1.0]) {
        const to = { x: x + s * near, z: Math.max(p.z, z + 0.12) };
        for (const more of [0, 0.25, 0.5]) if (state.room.free(to.x, to.z + more, p)) return (goal = { x: to.x, z: to.z + more, yaw: s < 0 ? -Math.PI / 2 : Math.PI / 2, left: 1.2 });
      }
    }
  }
  function amble(dt) {
    const p = state.position;
    const [dx, dz] = [goal.x - p.x, goal.z - p.z];
    const far = Math.hypot(dx, dz);
    const step = Math.min(far, 2.1 * dt);
    goal.left -= dt;
    if (far > 0.02 && goal.left > 0) {
      p.x += (dx / far) * step;
      p.z += (dz / far) * step;
      state.yaw = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? -Math.PI / 2 : Math.PI / 2) : goal.yaw;
    } else {
      state.yaw = goal.yaw;
      goal = null;
    }
    return step;
  }
  // Down on your heels for a moment, to see something better
  const STOOP = act('plie 2, accroupi 24, accroupi-2 20, plie 3, dos 4');
  function stoop() {
    if (calm) return;
    [still, next] = [99, 0];
    play(tale, STOOP);
  }

  function exitToCar() {
    state.active = false;
    state.seated = false;
    audio.playDoorToggle(false);
  }

  // Sits on the driftwood if it is there, otherwise right where you stand, facing where you look
  function sit() {
    if (!state.active || state.seated) return;
    onLog = isNearBeachSeat();
    state.seated = true;
    seatedBaseYaw = state.camYaw;
    if (onLog) {
      state.position.copy(beachSeat.position);
      seatedBaseYaw = Math.atan2(beachSeat.position.x - beachSeat.lookTarget.x, beachSeat.position.z - beachSeat.lookTarget.z);
    }
    state.yaw = seatedBaseYaw;
    // Unwind to the nearest turn so the camera swings the short way
    state.camYaw = seatedBaseYaw + wrap(state.camYaw - seatedBaseYaw);
    state.pitch = 0.12;
    settling = 2.5;
    [still, next, tale.film] = [0, 9, null];
  }

  function standUp() {
    if (!state.seated) return;
    state.seated = false;
    if (onLog) {
      const { x, z } = beachSeat.back.clone().multiplyScalar(1.5).add(beachSeat.position);
      state.position.set(x, world.standAt(x, z), z);
    }
    state.pitch = 0.17;
    [still, next, tale.film] = [0, 10, null];
  }

  const isNearBeachSeat = () =>
    state.active && !state.seated && Math.hypot(state.position.x - beachSeat.position.x, state.position.z - beachSeat.position.z) < beachSeat.radius;

  // You never get any closer to a thing you touch, but you can always walk away from it
  const nearer = (s, x, z) => world.offSolid(s, x, z) < world.offSolid(s, state.position.x, state.position.z) - 1e-5;
  const around = []; // the two vans, people and animals close by, as solids
  const inTheWay = (x, z) => world.blockedBy(x, z, PAD, (s) => !s.water && nearer(s, x, z)) || around.find((s) => world.offSolid(s, x, z) < PAD && nearer(s, x, z));
  // post: the other van. crowd: [who, how much room the van leaves them]
  function gather(carState, post, crowd) {
    const { x, z } = state.position;
    const near = (p) => Math.abs(p.x - x) < 5 && Math.abs(p.z - z) < 5;
    const box = ({ position: p, yaw }, w, d) => ({ x: p.x, z: p.z, w, d, c: Math.cos(yaw), k: Math.sin(yaw) });
    around.length = 0;
    if (near(carState.position)) around.push(box(carState, 2.1, 5.1));
    if (post && near(post.position)) around.push(box(post, 1.84, 4.3));
    for (const [list, r] of crowd) for (const p of list) if (near(p)) around.push({ x: p.x, z: p.z, r: r * 0.6 - 0.12 });
  }
  function canStand(x, z) {
    if (state.room) return state.room.free(x, z, state.position);
    const y = world.standAt(x, z);
    return (
      (y > world.getTerrainHeight(x, z) + 0.1 || (world.depthAt(x, z) < WADE && world.getTerrainNormal(x, z).y >= 0.56)) &&
      Math.abs(y - world.standAt(state.position.x, state.position.z)) < 0.8 && // the edge of the jetty
      world.inBounds(x, z) &&
      !inTheWay(x, z)
    );
  }
  // Where a step takes you: on, along whatever is in the way, or nowhere
  function onward(dx, dz, step) {
    const { x, z } = state.position;
    const ways = [[dx, dz], [dx, 0], [0, dz]];
    const wall = !state.room && inTheWay(x + dx * step, z + dz * step);
    if (wall) {
      const [a, b] = out(world, wall, x, z);
      const into = dx * a + dz * b;
      ways.splice(1, 0, [dx - a * into, dz - b * into]);
    }
    const way = ways.find(([a, b]) => canStand(x + a * step, z + b * step));
    return way ? [x + way[0] * step, z + way[1] * step] : [x, z];
  }
  // Leaning on a dry-stone wall or a gate for a moment takes you over it
  function climb(dt, dx, dz) {
    const p = state.position;
    const wall = !state.room && world.blockedBy(p.x + dx * 0.1, p.z + dz * 0.1, PAD, (s) => s.climb && nearer(s, p.x + dx * 0.1, p.z + dz * 0.1));
    const across = wall && Math.abs(dx * wall.k + dz * wall.c); // 1 when you face it
    pushing = wall && across > 0.55 ? pushing + dt : 0;
    if (pushing < 0.22) return;
    pushing = 0;
    const way = Math.sign(dx * wall.k + dz * wall.c) * (wall.d + PAD * 2 + 0.12);
    const to = [p.x + wall.k * way, p.z + wall.c * way];
    if (world.depthAt(...to) >= WADE || world.blockedBy(...to, PAD * 0.9, (s) => s !== wall && !s.climb && !s.water) || Math.abs(world.standAt(...to) - p.y) > 1.4) return;
    over = { from: p.clone(), to: new THREE.Vector3(to[0], world.standAt(...to), to[1]), t: 0, high: wall.climb };
    audio.climb();
  }
  function clamber(dt) {
    over.t = Math.min(1, over.t + dt / CLIMB);
    const k = over.t * over.t * (3 - 2 * over.t);
    state.position.lerpVectors(over.from, over.to, k);
    state.position.y += Math.sin(Math.PI * k) * over.high * 0.92;
    state.moving = 1;
    state.bobPhase += dt * 5;
    if (over.t < 1) return;
    over = null;
    audio.playFootstep(world.getSurfaceType(state.position.x, state.position.z));
  }

  function walk(dt, input) {
    if (over) return clamber(dt);
    const [f, r] = [input.y, input.x];
    const run = input.sprint || input.run;
    let moved = 0;
    if (goal && Math.hypot(f, r) <= 0.05) moved = amble(dt);
    else if (Math.hypot(f, r) > 0.05) {
      goal = null;
      const [s, c] = [Math.sin(state.camYaw), Math.cos(state.camYaw)];
      const len = Math.hypot(f, r);
      const dx = (-s * f + c * r) / len;
      const dz = (-c * f - s * r) / len;
      state.yaw = Math.atan2(-dx, -dz);
      if (!state.room) state.camYaw -= r * 0.75 * dt; // the camera leans into the turn

      pace = Math.min(1, pace + dt * 5);
      const slow = 1 - 0.5 * clamp((state.depth - 0.08) / 0.4, 0, 1); // water holds you back
      const step = (run ? (state.room ? 3.4 : 5.8) : state.room ? 2.3 : 3.1) * slow * Math.min(1, len) * (0.3 + 0.7 * pace) * dt;
      const p = state.position;
      const [nx, nz] = onward(dx, dz, step);
      moved = Math.hypot(nx - p.x, nz - p.z);
      if (Math.hypot(nx - p.x, nz - p.z) < step * 0.5) climb(dt, dx, dz);
      else pushing = 0;
      p.x = nx;
      p.z = nz;
    } else pushing = 0;
    if (over) return;
    const { x, z } = state.position;
    const floor = state.room ? state.room.floor : world.standAt(x, z);
    state.position.y = lerp(state.position.y, floor, clamp(dt * 14, 0, 1));
    state.depth = state.room || floor > world.getTerrainHeight(x, z) + 0.1 ? 0 : world.depthAt(x, z);
    state.moving = lerp(state.moving, moved > 0.002 ? 1 : 0, clamp(dt * 12, 0, 1));
    const paces = moved / (run ? LONG_PACE : PACE);
    state.bobPhase += paces * Math.PI;
    state.stepAccum += paces;
    still = moved ? 0 : still + dt;
    if (!moved) pace = 0;
    if (still > 0.15) state.bobPhase = state.stepAccum = 0; // both feet down, ready to leave again
    if (state.stepAccum >= 1) {
      state.stepAccum -= 1;
      footfall(run);
    }
  }

  // What a boot does to the place it comes down on
  function footfall(run) {
    const { x, z } = state.position;
    if (state.room) return audio.playFootstep('floor', { run });
    const surface = world.getSurfaceType(x, z);
    const { depth } = state;
    const puddle = depth < 0.02 && surface === 'road' && world.puddleAt(x, z);
    if (depth > 0.02 || puddle) {
      const open = world.getTerrainHeight(x, z) < 0;
      splashes.splash(x, state.position.y + Math.max(depth, 0.02), z, clamp((run ? 0.5 : 0.15) + depth * 0.7, 0, 1), { open, yaw: state.yaw });
      state.muddy = 14;
      if (depth > 0.42) state.onDeep();
    } else state.muddy = Math.max(0, state.muddy - 1);
    const slope = (world.getTerrainHeight(x - Math.sin(state.yaw) * 0.8, z - Math.cos(state.yaw) * 0.8) - world.getTerrainHeight(x, z)) / 0.8;
    audio.playFootstep(depth > 0.02 ? 'water' : puddle ? 'puddle' : surface, { depth, run, slope });
  }

  // Rain goes into the wool of the coat, and comes out again at the hem
  function soak(dt, elapsed) {
    const rain = state.room ? 0 : wind.uWet.value;
    state.wet = clamp(state.wet + dt * (rain > 0.15 ? rain / 22 : state.room ? -1 / 45 : -1 / 110), 0, 1);
    if (state.wet < 0.25 || calm || (dripped -= dt) > 0) return;
    dripped = (0.1 + Math.random() * 0.5) / state.wet;
    const [c, s] = [Math.cos(state.camYaw), Math.sin(state.camYaw)];
    const side = (Math.random() - 0.5) * 0.42;
    const p = walker.position;
    splashes.drip(p.x + c * side + s * 0.04, p.y + (state.seated ? 0.4 : 0.58), p.z - s * side + c * 0.04, p.y);
  }

  // The wind goes one way over the land, the one of the grass (gustAt in paint.js), so where it goes in the picture is up to the camera.
  // To change sides the coat falls first, one drawing after the other.
  function feel(dt, { x, z }) {
    if (calm || (flutter -= dt) > 0) return;
    const across = Math.cos(state.camYaw) * 0.92 - Math.sin(state.camYaw) * 0.39;
    const to = Math.abs(across) > (side ? 0.18 : 0.3) ? Math.sign(across) : 0;
    if (to !== side) {
      if (blow) blow -= 1;
      else side = to;
      flutter = SHOT * 1.5;
      return;
    }
    // Next to nothing at night (0.22), alive on the moor (0.26), never quite down in the rain (0.92)
    const push = state.room || placeAt(x, z)?.id === 'mile' ? 0 : Math.max(0, wind.uWind.value - 0.2) * (0.7 + 2.2 * gustAt(x, z));
    const most = push > 0.1 ? 2 : push > 0.04 ? 1 : 0;
    if (blow < most) blow += 1;
    else if (blow > most || Math.random() < [0, walked ? 0 : 0.25, 0.5][blow]) blow = Math.max(0, blow - 1);
    flutter = SHOT * (blow > 1 ? 2 : 4) * (0.8 + Math.random() * 0.6);
  }

  // The same pose with the wind in it, if somebody drew that
  function blown(pose) {
    if (!blow) return pose;
    const toYou = Math.sin(state.camYaw) * 0.92 + Math.cos(state.camYaw) * 0.39 > 0;
    // From the side it blows to the back or to the front of whoever walks, and that drawing goes to the right
    const way = !side ? (toYou ? '-plein' : '') : Math.abs(seen) === 2 && !state.seated ? (side * seen < 0 ? '-avant' : '-vent') : side > 0 ? '-vent' : '-gauche';
    return [blow > 1 && way && `${pose}${way}-2`, `${pose}${way}`].find((name) => name && artTexture(name)) || pose;
  }
  // In a film, a pose that nobody drew in the wind is skipped: the one before stays a little longer
  function filmed(pose) {
    const windy = blown(pose);
    return windy === pose && blow && side && !LEE.test(pose) ? frame : windy;
  }

  function drawSeated(dt, elapsed, { x, y, z }) {
    if (!tale.film || tale.done || soaked !== (tale.film === SEAT.rain)) {
      still = tale.film ? still : 0;
      const thirsty = still > next && !soaked;
      play(tale, soaked ? SEAT.rain : thirsty ? SEAT.tea : oneOf(SEAT.rests));
      if (thirsty) {
        next = still + 60 + Math.random() * 40;
        audio.hand('tea', { rate: 1 }); // unscrewed, poured and shut in four seconds, like the film
      }
      if (calm) tale.left = Infinity;
    }
    still += dt;
    walker.show((frame = filmed(shoot(tale, dt))));
    walker.scale.multiplyScalar(0.78);
    walker.scale.y *= 1 + Math.sin(elapsed * 1.6) * 0.008; // breath
    walker.rotation.z = 0;
    if (onLog) walker.position.copy(beachSeat.perch);
    else walker.position.set(x, y - 0.2, z); // the drawing goes down behind a log
  }

  // Standing still: the coat follows the gusts that cross the grass, and after a while one finds something to do
  function stand(dt, view) {
    if (soaked) return blown(view.wet);
    if (still < next || state.company || state.laden || calm) {
      tale.film = null;
      return blown(view.still);
    }
    state.yaw += wrap(state.camYaw - state.yaw) * Math.min(1, dt * 4); // round to the view first
    if (seen) return blown(view.still);
    if (!tale.film) {
      do play(tale, oneOf(MOMENTS)); while (tale.film === last);
      last = tale.film;
    }
    const pose = shoot(tale, dt);
    if (tale.done) next = still + 7 + Math.random() * 9;
    return filmed(pose);
  }

  function draw(dt, elapsed) {
    const { x, y, z } = state.position;
    feel(dt, state.position);
    soak(dt, elapsed);
    soaked = state.wet > (soaked ? 0.22 : 0.34);
    if (state.seated) return drawSeated(dt, elapsed, state.position);
    const rel = wrap(state.yaw - state.camYaw);
    const walking = state.moving > 0.3;
    if (walking !== walked) {
      held = SHOT * (walking ? 1.5 : 3);
      walked = walking;
      if (!walking && blow) blow = 2; // the coat arrives late
      [next, tale.film] = [10, null];
    }
    held -= dt;

    // One drawing at a time on the way round
    const target = (Math.abs(rel) < 0.7 ? 0 : Math.abs(rel) > 2.44 ? 4 : 2) * Math.sign(rel);
    let off = target - seen;
    if (Math.abs(off) > 4) off -= Math.sign(off) * 8;
    if (off && Math.abs(off) < 8 && (turning -= dt) < 0) {
      seen += Math.sign(off);
      if (Math.abs(seen) > 4) seen -= Math.sign(seen) * 8;
      turning = SHOT;
    }
    const half = Math.abs(seen) % 2 === 1;
    const view = (state.laden ? LADEN : VIEWS)[Math.abs(seen)];
    const knees = held > 0 && blow && side && !half && Math.abs(seen) !== 2; // a start or a stop in the wind: the coat of who stands, and the knees give
    if (half) frame = soaked ? view.wet : view.still;
    else if (knees) frame = blown(soaked ? view.wet : view.still);
    else if (held > 0 && !soaked) frame = walking ? view.starts : view.stops;
    else if (walking) frame = blown((soaked ? view.soaked : view.walk)[Math.floor((state.bobPhase / (Math.PI * 2)) * FRAMES + 0.5) % FRAMES]);
    else frame = stand(dt, view);
    const blinks = /-(face|quart)$/.test(frame) && elapsed % 4.1 < 0.13;
    walker.show(blinks ? `${frame}-cligne` : frame, seen > 0 && seen < 4);

    // Leans where it goes, rolls from one boot to the other, and swings back when it stops
    const roll = Math.abs(seen) === 2 ? 0 : -Math.sin(state.bobPhase) * 0.02;
    tiltSpeed += (((Math.sin(rel) * 0.05 + roll) * state.moving - tilt) * 190 - tiltSpeed * 13) * dt;
    tilt += tiltSpeed * dt;
    walker.rotation.z = tilt;
    const hop = Math.abs(Math.sin(state.bobPhase)) * state.moving;
    walker.scale.y *= 1 + (hop - 0.5) * 0.015 * state.moving + Math.sin(elapsed * 1.7) * 0.005 - (knees ? 0.014 : 0);
    walker.position.set(x, y + hop * 0.015 - 0.02, z);
  }

  function update(dt, elapsed, input, carState, post = null, crowd = []) {
    if (!state.active) return;
    state.close = false;
    if (!state.room && camera.fov !== 40) {
      camera.fov = 40;
      camera.updateProjectionMatrix();
    }
    if (state.seated) {
      if (settling > 0 && !looking.held) state.camYaw = lerp(state.camYaw, seatedBaseYaw, clamp(dt * 2.4, 0, 1));
      settling -= dt;
      state.camYaw -= input.x * 0.9 * dt;
      state.camYaw = seatedBaseYaw + clamp(state.camYaw - seatedBaseYaw, -1.1, 1.1);
    } else {
      gather(carState, post, crowd);
      walk(dt, input);
    }
    draw(dt, elapsed);

    if (state.room) return; // rooms.js holds the camera

    const p = state.position;
    // Is a spot this far behind you, seen from this side, in the van?
    const inVan = (yaw, far) => {
      const [x, z] = [p.x + Math.sin(yaw) * far - carState.position.x, p.z + Math.cos(yaw) * far - carState.position.z];
      const [s, c] = [Math.sin(carState.yaw), Math.cos(carState.yaw)];
      return Math.abs(x * c - z * s) < 1.7 && Math.abs(x * s + z * c) < 3.7;
    };
    // How far back it can go on this side before a house or a big rock, up to most
    const free = (yaw, most) => {
      const [bx, bz] = [Math.sin(yaw), Math.cos(yaw)];
      for (let far = 0.4; far < most; far += 0.4) if (world.blockedBy(p.x + bx * far, p.z + bz * far, Math.min(0.7, 0.2 + far * 0.2), (s) => s.r > 1.2 && !s.low)) return far - 0.2;
      return most;
    };
    // Whoever you walk up to would stand behind your coat, and you behind the van. With a wall at your back there is no room for the camera.
    // It steps aside, the short way round, at once when you have just come out of a door.
    if (!looking.held && !state.seated && (snap || state.company || still > 0.5 || free(state.camYaw, 2.4) < 2.4)) {
      const { company } = state;
      for (const need of snap ? [7, 4.5, 3] : [still > 0.5 ? 3.6 : 2.4]) {
        const blocked = (yaw) =>
          (company && Math.abs(wrap(yaw - Math.atan2(p.x - company.x, p.z - company.z))) < 0.7) || [1.5, 3, 4.5, 6, 7.5, 8.5].some((far) => inVan(yaw, far)) || free(yaw, need) < need;
        let turn = 0;
        while (blocked(state.camYaw + turn) && Math.abs(turn) < 3.1) turn = turn > 0 ? -turn : 0.1 - turn;
        if (Math.abs(turn) >= 3.1) continue; // nowhere to go
        state.camYaw += snap ? turn + Math.sign(turn) * 0.3 : (turn + Math.sign(turn) * 0.1) * clamp(dt * 2, 0, 1);
        break;
      }
    }

    let dist = state.seated ? 6.2 : 8.2;
    while (dist > 3 && inVan(state.camYaw, dist)) dist -= 0.4;
    if (!onLog || !state.seated) dist = free(state.camYaw, dist);
    state.close = dist < 1.3;
    const flat = Math.cos(state.pitch) * dist;
    want.set(p.x + Math.sin(state.camYaw) * flat, p.y + 1.1 + Math.sin(state.pitch) * dist, p.z + Math.cos(state.camYaw) * flat);
    want.y = Math.max(want.y, world.standAt(want.x, want.z) + 1.7);
    look.set(p.x, p.y + (state.seated ? 1.7 : 1.75), p.z);
    const k = snap ? 1 : clamp(dt * (state.seated ? 2.2 : 7), 0, 1);
    camPos.lerp(want, k);
    camLook.lerp(look, k);
    snap = false;
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  return { state, walker, enterFromCar, land, exitToCar, sit, standUp, isNearBeachSeat, turn, step, stoop, goBeside, update };
}
