import * as THREE from 'three';
import { artTexture, createCutout, cutoutMaterial, paint, softBox, wind } from './paint.js';
import { fromMap } from './island.js';
import { clamp, lerp, smoothstep } from './noise.js';
import { spring } from '../vehicle/cabin.js';
import { bodywork, kit, lofted, pipe, tyre } from '../vehicle/shell.js';
import { hub } from '../vehicle/van.js';

// Local -Z is forward, like the library. The windows are holes in the painting: post_van() in tools/draw/van.py.
const BODY = [
  [-2.2, 0.6, 0.5, 0.9, 0.12],
  [-2.18, 0.72, 0.42, 1.0, 0.14],
  [-2.08, 0.82, 0.36, 1.08, 0.14],
  [-1.8, 0.87, 0.35, 1.15, 0.12],
  [-1.34, 0.89, 0.35, 1.23, 0.1],
  [-1.27, 0.895, 0.35, 1.28, 0.1],
  [-1.22, 0.9, 0.35, 1.36, 0.1],
  [-1.02, 0.905, 0.35, 1.78, 0.15],
  [-0.95, 0.91, 0.35, 1.89, 0.19],
  [-0.85, 0.915, 0.35, 1.955, 0.21],
  [-0.5, 0.92, 0.35, 1.995, 0.22],
  [0.6, 0.925, 0.35, 2.02, 0.22],
  [1.86, 0.915, 0.35, 1.99, 0.22],
  [2.04, 0.885, 0.36, 1.94, 0.21],
  [2.12, 0.83, 0.4, 1.87, 0.18],
];
const WHEEL = 0.36;
const AXLES = [-1.32, 1.3];
const STEEL = '#8f918b';
const DARK = '#26242a';
const RED = '#8b3231';

function ironwork() {
  const iron = kit();
  iron.add(softBox(1.5, 0.3, 3.9, 0.08), '#1f1d23', [0, 0.46, 0]);
  iron.add(softBox(1.72, 0.13, 0.1, 0.045), STEEL, [0, 0.43, -2.21]).add(softBox(1.72, 0.13, 0.1, 0.045), STEEL, [0, 0.43, 2.15]);
  for (let k = 0; k < 4; k++) iron.add(softBox(0.8, 0.022, 0.03, 0.008), '#b9b6a8', [0, 0.77 + k * 0.053, -2.2 + k * 0.004]);
  // Pressed in the roof, so that it does not drum
  for (const x of [-0.42, 0, 0.42]) iron.add(softBox(0.075, 0.026, 2.1, 0.011), RED, [x, 2.043 - Math.abs(x) * 0.05, 0.72]);
  for (const s of [-1, 1]) {
    // The gutter, and the lip of each arch, which throws a shade on the wheel
    iron.add(pipe([[s * 0.8, 1.8, -0.96], [s * 0.89, 1.86, -0.72], [s * 0.905, 1.87, 0.6], [s * 0.895, 1.85, 1.95]], 0.014, 6), '#5a1d20');
    for (const z of AXLES) iron.add(new THREE.TorusGeometry(0.46, 0.042, 8, 26, Math.PI * 0.98), RED, [s * 0.885, 0.385, z], [0, Math.PI / 2, 0], [1, 1, 1.1]).add(new THREE.CylinderGeometry(0.45, 0.45, 0.36, 18, 1, false, 0, Math.PI), '#1c161b', [s * 0.66, 0.385, z], [0, 0, Math.PI / 2]);
    // Lamps: a pod on the wing, a ring of chrome, amber below
    iron.add(new THREE.CylinderGeometry(0.138, 0.165, 0.36, 22), RED, [s * 0.61, 0.87, -2.05], [-Math.PI / 2, 0, 0]);
    iron.add(new THREE.TorusGeometry(0.124, 0.02, 8, 26), '#d0ccbc', [s * 0.61, 0.87, -2.23]);
    iron.add(softBox(0.14, 0.06, 0.05, 0.02), '#c98336', [s * 0.62, 0.665, -2.17]);
    iron.add(softBox(0.12, 0.36, 0.05, 0.02), '#2c1a1c', [s * 0.79, 0.95, 2.09]).add(softBox(0.08, 0.08, 0.05, 0.015), '#c98336', [s * 0.79, 1.07, 2.1]);
    // Mirrors and wipers
    iron.add(pipe([[s * 0.88, 1.27, -1.06], [s * 1.0, 1.32, -1.12], [s * 1.04, 1.41, -1.12]], 0.011), DARK).add(softBox(0.13, 0.19, 0.045, 0.018), DARK, [s * 1.05, 1.48, -1.12], [0, -s * 0.2, 0]);
    iron.add(pipe([[s * 0.12 + 0.12, 1.31, -1.255], [s * 0.12 - 0.05, 1.36, -1.245], [s * 0.12 - 0.36, 1.43, -1.215]], 0.009, 5), DARK);
  }
  return iron.mesh();
}

// What you see through the glass: the wheel, two seats, and Wednesday's parcels
function load() {
  const inside = kit();
  inside.add(softBox(1.6, 0.16, 0.26, 0.05), '#2b272c', [0, 1.2, -1.02]);
  inside.add(new THREE.TorusGeometry(0.17, 0.014, 8, 28), '#19171b', [0.4, 1.27, -0.82], [-0.9, 0, 0]);
  for (const s of [-1, 1]) inside.add(softBox(0.5, 0.66, 0.12, 0.05), '#4a3a35', [s * 0.4, 1.1, -0.14], [0.12, 0, 0]);
  for (const [w, h, d, x, y, z, turn, ink] of [
    [0.5, 0.3, 0.36, -0.42, 1.42, 0.22, 0.1, '#a5814f'], [0.36, 0.26, 0.3, -0.3, 1.68, 0.24, -0.25, '#c2a26c'], [0.44, 0.4, 0.34, 0.12, 1.4, 0.3, -0.12, '#8d6b44'], [0.4, 0.22, 0.3, 0.52, 1.36, 0.26, 0.2, '#b8b09a'],
    [0.5, 0.42, 0.4, -0.38, 1.42, 1.72, 0.15, '#a5814f'], [0.42, 0.3, 0.36, 0.36, 1.36, 1.74, -0.2, '#c2a26c'], [0.3, 0.18, 0.24, 0.32, 1.6, 1.72, 0.3, '#7d8a86'], [0.3, 0.2, 0.24, -0.42, 1.29, -0.62, 0.35, '#c2a26c'],
  ]) {
    inside.add(softBox(w, h, d, 0.02), ink, [x, y, z], [0, turn, 0]);
    inside.add(softBox(0.02, h + 0.012, d + 0.012, 0.004), '#e8dcc0', [x, y, z], [0, turn, 0]).add(softBox(w + 0.012, 0.02, d + 0.012, 0.004), '#e8dcc0', [x, y, z], [0, turn, 0]);
  }
  inside.add(softBox(1.7, 0.1, 1.9, 0.03), '#2b272c', [0, 1.14, 0.98]); // the shelf they stand on, and the floor nobody sees
  return inside.mesh(false);
}

const POSES = ['facteur', 'facteur-cligne', 'facteur-salue', 'facteur-salue-2'];
const SEAT = { x: 0.38, z: -0.64 };
const HAND = 2.8; // seconds his hand stays up

// Whose door he stops at, on the map. He is from the mainland and lodges at Rhona's.
const CALLS = [[546, 484], [771, 366], [792, 372], [254, 327], [232, 320], [462, 288], [528, 462]];
// Where he leaves his van, in metres from a point of the map: on the grass at Rhona's for the night, and by the pier when he sorts the post there
const BERTHS = { baie: [[591, 515], -4.7, 5.6], attente: [[846, 412], -13.7, -10.6] };

// Where a road ends there is room to turn: in on the left, once round, and out again. In metres before the end, and to his left.
const ROUND = [[-8.6, 0.9], [-6.3, 2.2], ...Array.from({ length: 9 }, (_, k) => (k * Math.PI) / 8).map((a) => [-3.3 + 2.9 * Math.sin(a), 2.9 * Math.cos(a)]), [-6.3, -2.2], [-8.6, -0.9]];
// The points he drives through, last one first. spurs: from the point before he turns to the point after it, and how many points before are the same as after.
function plan(loop) {
  const at = (i) => loop[(i + loop.length) % loop.length];
  const route = [];
  const spurs = [];
  loop.forEach((p, i) => {
    const tip = [0, 1, 2, -1, -2].map((k) => i + k).find((k) => at(k - 1) === at(k + 1));
    if (tip === undefined) return route.push(p);
    if (tip !== i) return;
    const u = new THREE.Vector3().subVectors(p, at(i + 2)).setY(0).normalize();
    spurs.push({ to: route.length - 1, from: route.length + ROUND.length, end: p });
    for (const [a, left] of ROUND.toReversed()) route.push(new THREE.Vector3(p.x + u.x * a + u.z * left, p.y, p.z + u.z * a - u.x * left));
  });
  for (const s of spurs) for (s.long = 0; route[s.from + s.long + 1] === route[s.to - s.long - 1]; ) s.long++;
  return { route, spurs };
}

// The postman goes round the island the other way. He tucks into passing places. When you make way for him he blinks his lamps,
// lifts a hand and taps his horn as he goes by.
export function createLocalTraffic(scene, world) {
  const vanGroup = new THREE.Group();
  const body = new THREE.Group(); // on its springs, apart from the wheels
  vanGroup.add(body);
  vanGroup.rotation.order = 'YXZ';

  const hull = lofted(BODY);
  const shell = new THREE.Mesh(hull, bodywork({ map: artTexture('van-poste'), alphaTest: 0.5, alphaToCoverage: true }));
  shell.castShadow = shell.receiveShadow = true;
  const lining = new THREE.Mesh(hull, bodywork({ map: artTexture('van-poste'), alphaTest: 0.5, side: THREE.BackSide, color: '#6d625c' }));
  lining.scale.set(0.975, 0.985, 0.985);
  lining.position.y = 0.015;
  const glass = new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ map: artTexture('van-poste-verre'), transparent: true, depthWrite: false }));
  glass.scale.setScalar(1.004);
  glass.position.y = -0.005;
  glass.renderOrder = 3;
  glass.onBeforeRender = (_, { fog }) => glass.material.color.copy(fog.color);
  const parcels = load();
  parcels.material = paint({ vertexColors: true }, { clouds: 0 }); // its own, for the lamp
  body.add(shell, lining, glass, ironwork(), parcels);

  const postman = createCutout('facteur', 0.6);
  postman.castShadow = postman.receiveShadow = false;
  postman.position.set(SEAT.x, 1.15, SEAT.z);
  body.add(postman);

  // The little lamp under the roof, for you to see him at night. Not a light of the scene, which everything on the island would pay for:
  // it makes the paint inside brighter.
  const lamp = new THREE.Mesh(softBox(0.17, 0.05, 0.08, 0.02), new THREE.MeshBasicMaterial());
  lamp.position.set(-0.02, 1.74, -0.3);
  body.add(lamp);
  // much: he sits below it and your headlights do not reach him, they do reach the parcels
  const inside = [[lining.material, 1.1], [parcels.material, 0.35], ...POSES.map((name) => [cutoutMaterial(name), 3.6])].map(([material, much]) => ({ material, much, own: material.color.clone() }));
  const glow = new THREE.Color();
  let on = 0;
  function light(dt, darkness) {
    const wanted = state.hand > 0 ? smoothstep(0.35, 0.7, darkness) : 0;
    on = lerp(on, wanted, clamp(dt * (wanted > on ? 14 : 3), 0, 1)); // the switch, then the filament cools
    for (const { material, much, own } of inside) material.color.copy(own).multiply(glow.setRGB(1 + on * much, 1 + on * much * 0.76, 1 + on * much * 0.42));
    lamp.material.color.set('#4a453e').lerp(warm, on);
  }

  const wheels = AXLES.flatMap((z) => [-1, 1].map((s) => {
    const steer = new THREE.Group();
    steer.position.set(s * 0.83, WHEEL, z);
    const spin = kit().add(tyre(WHEEL), '#2c2b32').add(hub(s), '#b5b1a2', [0, 0, 0], [0, 0, 0], 0.86).add(new THREE.CylinderGeometry(0.27, 0.27, 0.06, 20), '#201f25', [0, 0, 0], [0, 0, Math.PI / 2]);
    for (let k = 0; k < 5; k++) spin.add(new THREE.SphereGeometry(0.014, 6, 5), '#5a5148', [s * 0.052, Math.cos(k * 1.257) * 0.105, Math.sin(k * 1.257) * 0.105]);
    const mesh = spin.mesh();
    steer.add(mesh);
    vanGroup.add(steer);
    return { steer, spin: mesh, front: z < 0 };
  }));

  const warm = new THREE.Color('#ffd79a');
  const lit = new THREE.Color('#fffbea');
  const dim = new THREE.Color('#f2dcae');
  const headGlass = new THREE.MeshBasicMaterial({ map: artTexture('van-phare'), alphaTest: 0.5, color: dim });
  const tailGlass = new THREE.MeshBasicMaterial({ color: '#5c1e1a' });
  const headLight = new THREE.PointLight('#ffe2a2', 0, 26, 1.8);
  headLight.position.set(0, 1.1, -5); // well ahead, so it lights the road and not the bonnet
  body.add(headLight);
  for (const s of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24).rotateY(Math.PI), headGlass);
    head.position.set(s * 0.61, 0.87, -2.236);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8).scale(1, 1.3, 0.5), tailGlass);
    tail.position.set(s * 0.79, 0.94, 2.12);
    body.add(head, tail);
  }

  scene.add(vanGroup);

  const { route, spurs } = plan(world.loop);
  const n = route.length;
  const tangents = route.map((p, i) => new THREE.Vector3().subVectors(route[(i + 1) % n], route[(i - 1 + n) % n]).setY(0).normalize());
  const steps = route.map((p, i) => Math.hypot(route[(i + 1) % n].x - p.x, route[(i + 1) % n].z - p.z));
  // How far to his left a point lies when he is at point i. He drives backwards through them.
  const toLeft = (i, x, z) => (z - route[i].z) * tangents[i].x - (x - route[i].x) * tangents[i].z;
  // Where he passes closest to it, with it on his left if he comes by twice
  function passing(x, z) {
    const far = (i) => Math.hypot(route[(i + n) % n].x - x, route[(i + n) % n].z - z);
    const near = Math.min(...route.map((_, i) => far(i)));
    const all = route.map((_, i) => i).filter((i) => far(i) < near + 2 && far(i) <= far(i - 1) && far(i) < far(i + 1));
    return all.find((i) => toLeft(i, x, z) > 0) ?? all[0];
  }
  const calls = CALLS.map((at) => ({ at: passing(...fromMap(...at)), left: 2 }));
  const berths = Object.entries(BERTHS).map(([id, [at, dx, dz]]) => {
    const [x, z] = fromMap(...at);
    const i = passing(x + dx, z + dz);
    return { id, at: i, left: toLeft(i, x + dx, z + dz), position: new THREE.Vector3(x + dx, world.getTerrainHeight(x + dx, z + dz), z + dz) };
  });
  // Metres he still has to drive to point i, if there are less than 40
  function wayTo(i) {
    let way = (state.at - Math.floor(state.at)) * steps[Math.floor(state.at)];
    for (let k = Math.floor(state.at); way < 40; k = (k - 1 + n) % n, way += steps[k]) if (k === i) return way;
    return Infinity;
  }
  const basePos = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const lean = spring(60, 7);
  const nod = spring(70, 6.5);
  const state = {
    at: passing(...fromMap(688, 348)), // which point of his route. The first time he is on his way down to the village.
    waiting: true, // until you are near enough to meet him there
    parked: null, // or the name of a berth
    settled: false, // false until the first frame of the game, when nobody has seen anything yet
    called: null, // the door he has just been to
    pause: 0, // seconds left in front of it
    stuck: 0, // seconds behind your van, with nobody in it
    speed: 0, // 9 is about 32 km/h
    lateralOffset: 0,
    drift: 0, // metres a second, sideways
    flashTimer: 0,
    hand: 0, // seconds left with his hand up
    tap: 0, // seconds before he answers your horn
    get off() { return !!this.parked || this.waiting; }, // engine and lamps
    greeted: false, // how far you are with each other, this time
    steer: 0,
    wheelSpin: 0,
    blink: 3,
    yaw: null,
    position: new THREE.Vector3(),
  };

  const seen = new THREE.Vector3();
  // From here he goes into a house, or comes out of it, and you do not see how
  function unseen({ x, y, z }, camera) {
    const far = camera.position.distanceTo(seen.set(x, y + 1, z));
    return far > 120 || (far > 12 && (seen.project(camera).z > 1 || Math.max(Math.abs(seen.x), Math.abs(seen.y)) > 1.25));
  }
  function leaveAt({ id, at, left }) {
    Object.assign(state, { at, lateralOffset: left, parked: id, speed: 0, drift: 0, hand: 0, yaw: null, waiting: false });
    postman.visible = false;
  }

  // you: { position, walker (you, on foot, or null), driving }. home: the berth where he should be by now, or null.
  // flock: the sheep. callbacks: onSpotted, onThanks (13 m before you), onLevel (beside you), onAnswer (to your horn)
  function update(dt, carState, darkness, callbacks, { you, camera, home = null, flock = [] }) {
    const { walker } = you;
    state.flashTimer = Math.max(0, state.flashTimer - dt);
    state.hand = Math.max(0, state.hand - dt);
    if (state.tap > 0 && (state.tap -= dt) <= 0) callbacks.onAnswer?.();

    // If you come to where he should be, he is there already
    const berth = berths.find((b) => b.id === home);
    if (berth && state.parked !== home && you.position.distanceTo(berth.position) < 400 && (!state.settled || (unseen(state.position, camera) && unseen(berth.position, camera)))) leaveAt(berth);
    state.settled = true;
    if (state.parked && unseen(state.position, camera)) {
      postman.visible = state.parked !== home;
      if (postman.visible) state.parked = null;
    }

    // He turns round at the end, or before you if that is where you are and he cannot get past
    for (const { from, to, long, end } of spurs) {
      const left = state.at - from;
      if (left < 0 || left >= long || Math.hypot(carState.position.x - end.x, carState.position.z - end.z) > 13) continue;
      if (left > 1 && Math.hypot(carState.position.x - state.position.x, carState.position.z - state.position.z) > (state.speed < 0.3 ? 20 : 9)) continue;
      state.at = to - left;
      state.lateralOffset *= -1;
      state.drift = 0;
    }
    // You have left your van in his way and gone off. He finds a way past it when you do not look.
    if (state.stuck > 15 && unseen(state.position, camera)) {
      for (let way = 0; way < 40; way += steps[Math.floor(state.at)]) state.at = (state.at - 1 + n) % n;
      Object.assign(state, { stuck: 0, lateralOffset: 0, drift: 0, yaw: null });
    }
    const { at } = state;
    const idx = Math.floor(at) % n;
    const next = (idx + 1) % n;
    basePos.lerpVectors(route[idx], route[next], at - Math.floor(at));
    // Travelling counter-clockwise (-t), so forward is -tangent
    fwd.lerpVectors(tangents[idx], tangents[next], at - Math.floor(at)).normalize().negate();

    const heading = Math.atan2(-fwd.x, -fwd.z);
    state.yaw ??= heading;
    const toTurn = (to) => Math.atan2(Math.sin(to - state.yaw), Math.cos(to - state.yaw));

    const [dx, dz] = [carState.position.x - basePos.x, carState.position.z - basePos.z];
    const distToPlayer = Math.hypot(dx, dz);
    const ahead = dx * fwd.x + dz * fwd.z; // metres of road before he reaches you, below 0 once he is past
    const road = world.queryRoad(carState.position.x, carState.position.z);
    // The piece of his way next to you, to know on which side of it you are
    let beside = idx;
    for (let k = 1; k < 24; k++) {
      const i = (idx - k + n) % n;
      if (Math.hypot(carState.position.x - route[i].x, carState.position.z - route[i].z) < Math.hypot(carState.position.x - route[beside].x, carState.position.z - route[beside].z)) beside = i;
    }
    // Out of his way with all its length: parked across the road, it needs more room
    const across = Math.abs(Math.sin(carState.yaw) * fwd.z - Math.cos(carState.yaw) * fwd.x);
    const enough = Math.max(1.35, 1.2 + 2.6 * across);
    const madeWay = Math.abs(road.lateral) > enough || road.dist > Math.max(3.1, enough);

    if (state.waiting && distToPlayer < 420) state.waiting = false;
    if (distToPlayer < 75 && !state.parked) callbacks.onSpotted?.();
    const onFoot = walker ? Math.hypot(walker.x - basePos.x, walker.z - basePos.z) : Infinity;
    if (Math.min(distToPlayer, onFoot) > 60) state.greeted = false;
    if (onFoot < 14 && !state.greeted && !state.parked) {
      state.greeted = 'met';
      state.hand = HAND;
    }

    let targetSpeed = 9;
    let targetLateral = 0; // above 0 is his left, where he drives
    const door = (berth ? [berth] : calls).map((c) => ({ c, way: wayTo(c.at) })).find(({ c, way }) => way < 18 && c !== state.called);
    state.pause = Math.max(0, state.pause - dt);
    if (state.parked || state.waiting) {
      targetSpeed = 0;
      targetLateral = state.lateralOffset;
    } else if (distToPlayer < 48 && ahead > -5) {
      const bay = world.passingPlaces.some((i) => Math.hypot(basePos.x - world.roadSamples[i].x, basePos.z - world.roadSamples[i].z) < 18);
      if (madeWay) {
        // You pulled over: he keeps to the other side and slows down to have a look at you
        targetSpeed = ahead < 0 ? 9 : distToPlayer < 20 ? 4.4 : 6;
        targetLateral = toLeft(beside, carState.position.x, carState.position.z) > 0 ? -0.95 : 1.05;
        if (!state.greeted && ahead > 0 && distToPlayer < 24) {
          state.greeted = true;
          state.flashTimer = 1.1;
        }
        if (state.greeted === true && distToPlayer < 13) {
          state.greeted = 'thanked';
          state.hand = HAND;
          callbacks.onThanks?.();
        }
        if (state.greeted === 'thanked' && distToPlayer < 8.5) {
          state.greeted = 'level';
          callbacks.onLevel?.();
        }
      } else if (ahead < 1) {
        targetLateral = 1.95; // you are level with him: he stays in the verge until you are past
        targetSpeed = ahead < -3 ? 9 : 0;
      } else if (bay && distToPlayer > 11) {
        // He tucks into the passing place and waits for you
        targetSpeed = distToPlayer < 26 ? 0 : 2.6;
        targetLateral = 2.45;
      } else if (distToPlayer < 14) {
        // Respectful stop & slight edge onto verge so nobody collides
        targetSpeed = 0;
        targetLateral = 1.95;
      } else {
        targetSpeed = 3.2;
        targetLateral = 1.95;
      }
      // He has stopped for you: the hand says go ahead
      if (!madeWay && !state.greeted && state.speed < 0.5 && distToPlayer < 16) {
        state.greeted = 'waited';
        state.flashTimer = 1.1;
        state.hand = HAND;
      }
    } else if (state.pause) {
      targetSpeed = 0;
      targetLateral = state.lateralOffset;
    } else if (door) {
      // On the grass in front of a door
      const { c, way } = door;
      targetSpeed = Math.min(5, Math.sqrt(3 * Math.max(0, way - 0.4)));
      targetLateral = c.left;
      if (way < 0.8) {
        state.called = c;
        if (c.id) state.parked = c.id;
        else state.pause = 9;
      }
    }

    // He stops for somebody on the road, and creeps up on sheep until they have moved
    const inFront = ({ x, z }, far, wide = 1.6) => {
      const [ex, ez] = [x - state.position.x, z - state.position.z];
      const d = ex * fwd.x + ez * fwd.z;
      return d > 0 && d < far && Math.abs(ex * fwd.z - ez * fwd.x) < wide;
    };
    const blocked = inFront(carState.position, 7.5, 2);
    if (blocked || (walker && inFront(walker, 10))) targetSpeed = 0;
    else if (flock.some((sh) => inFront(sh, 9))) targetSpeed = Math.min(targetSpeed, 1.2);

    // Slower before a bend, and hardly moving until his nose is where he wants to go
    const bend = Math.PI - fwd.angleTo(tangents[(idx - 2 + n) % n]);
    targetSpeed = Math.min(targetSpeed, Math.abs(toTurn(heading)) > 0.6 ? 0.4 : spurs.some((s) => at > s.to && at < s.from) ? 2.6 : lerp(9, 2.4, clamp((bend - 0.25) / 0.8, 0, 1)));
    state.stuck = !you.driving && state.speed < 0.1 && distToPlayer < 20 && !state.parked && !state.pause ? state.stuck + dt : 0;

    // An old petrol engine, and good brakes
    const push = clamp((targetSpeed - state.speed) * 3.2, -8, 2.2);
    state.speed = Math.max(0, state.speed + push * dt);
    for (let way = state.speed * dt; way > 0; ) { // the points are not all as far apart
      const i = Math.ceil(state.at) - 1;
      const step = steps[(i + n) % n];
      const left = (state.at - i) * step;
      state.at = ((way < left ? state.at - way / step : i) + n) % n;
      way -= left;
    }

    // He steers to the side: it takes a few metres of road, and the nose goes first
    const most = state.speed * 0.3;
    state.drift = clamp(state.drift + ((targetLateral - state.lateralOffset) * 5 - state.drift * 4.2) * dt, -most, most);
    state.lateralOffset += state.drift * dt;

    const wx = basePos.x + fwd.z * state.lateralOffset;
    const wz = basePos.z - fwd.x * state.lateralOffset;
    const wy = world.getTerrainHeight(wx, wz) + (Math.abs(state.lateralOffset) < 2.2 ? 0.06 : 0.0);
    state.position.set(wx, wy, wz);
    vanGroup.position.copy(state.position);

    // ponytail: with your van in the turning place he turns on the spot. A three-point turn if somebody ever watches him do it.
    const turning = clamp(toTurn(heading + Math.atan2(state.drift, Math.max(state.speed, 0.5))) * 10, -1.3, 1.3);
    const yaw = (state.yaw += turning * dt);
    const [sx, sz] = [-Math.sin(yaw) * 1.3, -Math.cos(yaw) * 1.3];
    const slope = (x, z, long) => Math.atan2(world.getTerrainHeight(wx + x, wz + z) - world.getTerrainHeight(wx - x, wz - z), long);
    vanGroup.rotation.set(slope(sx, sz, 2.6), yaw, slope(Math.cos(yaw) * 0.85, -Math.sin(yaw) * 0.85, 1.7));
    wind.uVans.value[1].set(wx, wz, Math.sin(yaw) / 0.87, Math.cos(yaw) / 0.87);

    // It leans out of bends, nods when he brakes, and trembles a little on the road
    state.wheelSpin += (state.speed / WHEEL) * dt;
    const rolling = clamp(state.speed / 9, 0, 1);
    body.rotation.z = lean.step(-turning * state.speed * 0.035 + Math.sin(state.wheelSpin * 0.31) * 0.007 * rolling, dt);
    body.rotation.x = nod.step(push * 0.0075 + Math.sin(state.wheelSpin * 0.47) * 0.004 * rolling, dt);
    body.position.y = Math.sin(state.wheelSpin * 0.83) * 0.006 * rolling;
    state.steer = lerp(state.steer, clamp((turning * 2.6) / Math.max(state.speed, 1.5), -0.5, 0.5), clamp(dt * 6, 0, 1));
    for (const w of wheels) {
      w.spin.rotation.x = -state.wheelSpin;
      if (w.front) w.steer.rotation.y = state.steer;
    }

    // Two blinks of his lamps
    const flashing = state.flashTimer > 0.78 || (state.flashTimer > 0.18 && state.flashTimer < 0.5);
    headGlass.color.copy(flashing ? lit : dim).multiplyScalar(flashing ? 1.9 : 1 + darkness * 0.7);
    headLight.intensity = flashing ? 28 : 4 + darkness * 18;
    tailGlass.color.set(push < -0.6 || state.speed < 0.2 ? '#ff4a30' : darkness > 0.5 ? '#a83226' : '#5c1e1a');
    if (state.off) {
      headGlass.color.copy(dim).multiplyScalar(0.55 - darkness * 0.4);
      headLight.intensity = 0;
      tailGlass.color.set('#5c1e1a');
    }

    light(dt, darkness);

    // He looks your way. Seen from his own side he faces the road, from anywhere else he is turned over.
    if ((state.blink -= dt) < 0) state.blink = 2 + Math.random() * 4;
    const pose = state.hand > 0 ? (Math.sin(state.hand * 11) > 0 ? 'facteur-salue' : 'facteur-salue-2') : state.blink < 0.13 ? 'facteur-cligne' : 'facteur';
    vanGroup.worldToLocal(eye.copy(camera.position));
    postman.show(pose, !(eye.x - SEAT.x > Math.abs(eye.z - SEAT.z) * 0.9));
  }

  return {
    state,
    root: vanGroup,
    // Somewhere on his way, for whoever knows him already
    wander: () => Object.assign(state, { at: calls[Math.floor(Math.random() * calls.length)].at, waiting: false, speed: 9, pause: 0, lateralOffset: 0, yaw: null }),
    // You blinked your lamps, or sounded your horn: he does the same if he sees you
    answer({ position, yaw }, horn = false) {
      const dx = state.position.x - position.x;
      const dz = state.position.z - position.z;
      const d = Math.hypot(dx, dz);
      if (state.off || state.tap > 0 || state.hand > 1.6 || d > 48 || dx * Math.sin(yaw) + dz * Math.cos(yaw) > -d * 0.55 || dx * fwd.x + dz * fwd.z > 3) return;
      state.flashTimer = 1.1;
      state.hand = HAND;
      if (horn) state.tap = 0.75;
    },
    update,
  };
}
