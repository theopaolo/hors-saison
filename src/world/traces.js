import * as THREE from 'three';
import * as build from './builders.js';
import { air } from '../render/air.js';
import { fromMap } from './island.js';
import { createHillman } from './hillman.js';
import * as left from './leftovers.js';
import { createOutside } from './outside.js';
import { seededRandom } from './noise.js';
import { createBurns } from './burnWater.js';
import { createLochPlants } from './lochPlants.js';
import { card, CLOUD_GLSL, cutoutMaterial } from './paint.js';
import { cairn } from './rocks.js';
import { createLamps, createWires } from './wires.js';
import { PLAIN, wornMesh } from './worn.js';

// What the drive shows between two places: the traces people have left on the land. Every spot was chosen from the driver's side of the picture:
// one line that leads somewhere, one thing to look at, one side left empty. Nothing stands on the pass, the walled west road or the beach.

// The telephone. Points of the map, or stretches of road [from, to, metres to one side].
const LINES = [
  // From the pier, behind Kilmoran, over the hill and down to the phone box, where the road ends
  [[[846, 411], [815, 376], 8], [806, 365], [796, 361], [785, 358], [774, 356], [763, 353], [752, 350], [742, 346], [733, 344], [724, 341],
    [[712, 345], [664, 341], 8], [[656, 353], [627, 393], -8], [619, 402], [618.8, 412], [[613, 427], [571, 449], 9], [562, 446], [556, 455], [553, 465], [550, 475], [549, 485], [[552, 499], [600, 512], 8], [606.6, 514.6]],
  // North out of the glen, along the west moor, then straight over it to the last house. The lighthouse keeps its horizon to itself.
  [[557, 443], [550, 429], [[539, 418], [524, 396], 8], [[517, 390], [490, 350], -8], [[478, 338], [336, 356], 8], [325, 357], [314, 351], [303, 346], [292, 344], [281, 343], [270, 341], [259, 338], [248, 335], [238, 331.5]],
];
const SPAN = 47;

// Third: what props.js has at hand. busy: spots where no loose stone may land. reeds, stalks: [x, z, height, y], planted by props.js. sky: the uniforms of the sky, for the sun on the wires.
export function createTraces(scene, world, { wall, roadside, beside, skirt, solid, clear, boxed, roofless, settle, busy, reeds, stalks, rocks, graves, jetty, empty }, sky) {
  const rand = seededRandom(1997);
  const height = world.getTerrainHeight;
  const squares = new Map(); // everything that stands still, by squares of the map, so that what is out of view costs nothing
  const wires = [];
  const UP = new THREE.Vector3(0, 1, 0);

  // Sets a thing down, its -z towards turn. It lies with the slope unless level is given. drape: every point of it follows the land.
  // through: you may walk in, somebody else says where its walls are.
  function put(list, x, z, turn = 0, { sink = 0, level = false, drape = false, tilt = 0, y = height(x, z), through = false } = {}) {
    const q = new THREE.Quaternion();
    if (!level && !drape) q.setFromUnitVectors(UP, world.getTerrainNormal(x, z));
    q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, turn, tilt, 'YXZ')));
    lay(list, new THREE.Matrix4().compose(new THREE.Vector3(x, y - sink, z), q, new THREE.Vector3(1, 1, 1)), drape && y, through);
  }
  // drape: the height its own ground had, or false
  function lay(list, m, drape = false, through = false) {
    const key = [12, 14].map((i) => Math.round(m.elements[i] / 700)).join();
    if (!squares.has(key)) squares.set(key, []);
    for (const g of list) {
      g.applyMatrix4(m);
      const [p, made] = [g.attributes.position, g.attributes.made];
      for (let i = 0; i < p.count; i++) {
        const ground = height(p.getX(i), p.getZ(i));
        made.setZ(i, p.getY(i) - (drape === false ? ground : drape));
        if (drape !== false) p.setY(i, p.getY(i) + ground - drape);
      }
      if (drape !== false) g.computeVertexNormals();
      squares.get(key).push(g);
    }
    if (!through) world.wrap(list);
  }
  const at = (u, v, turn = 0) => {
    const [x, z] = fromMap(u, v);
    return { x, z, turn };
  };
  // A point on the shore of a loch, and a few metres off it
  function edgeOf(loch, way, off) {
    let d = loch.r * 0.5;
    while (loch.across(loch.x + Math.cos(way) * d, loch.z + Math.sin(way) * d) < 1) d += 0.5;
    return { x: loch.x + Math.cos(way) * (d + off), z: loch.z + Math.sin(way) * (d + off) };
  }
  // From the frame of a thing to the island
  const from = ({ x, z, turn }, a, b) => [x + a * Math.cos(turn) + b * Math.sin(turn), z - a * Math.sin(turn) + b * Math.cos(turn)];

  /* ---------- Poles and wires ---------- */
  let reached = 0; // wires hung when the line reaches the phone box
  for (const line of LINES) {
    const path = line.flatMap((s) => (Array.isArray(s[0]) ? ordered(roadside(...s), fromMap(...s[0])) : [fromMap(...s)]));
    // Walk along it and stop every so often
    const spots = [path[0]];
    let togo = SPAN;
    for (let i = 1; i < path.length; i++) {
      let [a, b] = [path[i - 1], path[i]];
      let d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      while (d >= togo) {
        a = [a[0] + ((b[0] - a[0]) * togo) / d, a[1] + ((b[1] - a[1]) * togo) / d];
        d -= togo;
        spots.push(a);
        togo = SPAN * (0.92 + rand() * 0.16);
      }
      togo -= d;
    }
    // The last one stands where the line was going
    if (togo < SPAN * 0.45) spots.push(path.at(-1));
    else spots[spots.length - 1] = path.at(-1);
    // The road bends more than the line does: nobody plants a pole in it
    for (const s of spots) {
      const road = world.queryRoad(...s);
      const n = world.roadNormalsXZ[road.index];
      const off = Math.max(0, road.width + 3.4 - road.dist) * Math.sign(road.lateral || 1);
      if (off) [s[0], s[1]] = [s[0] + n.x * off, s[1] + n.z * off];
    }
    let last = null;
    spots.forEach(([x, z], i) => {
      const [p, n] = [spots[Math.max(i - 1, 0)], spots[Math.min(i + 1, spots.length - 1)]];
      const turn = Math.atan2(n[0] - p[0], n[1] - p[1]);
      const tired = rand() < 0.2 ? 0.09 : 0.035; // a few have had enough
      const m = new THREE.Matrix4().compose(new THREE.Vector3(x, height(x, z), z), new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * tired, turn, (rand() - 0.5) * tired * 2, 'YXZ')), new THREE.Vector3(1, 0.94 + rand() * 0.1, 1));
      lay(left.pole(), m);
      clear(x, z, 0.35);
      const pins = left.PINS.map((q) => new THREE.Vector3(...q).applyMatrix4(m));
      if (last) pins.forEach((to, k) => wires.push({ from: last[k], to, sag: (0.75 + rand() * 0.5) * (last[k].distanceTo(to) / SPAN) ** 2, swing: 0.12 }));
      last = pins;
    });
    reached ||= wires.length;
  }
  function ordered(points, [x, z]) {
    const far = ([a, b]) => Math.hypot(a - x, b - z);
    return far(points[0]) < far(points.at(-1)) ? points : points.reverse();
  }
  // Crows, a few spans of them, near a pole where the wire hardly moves
  for (const [span, wire, spots] of [[2, 2, [0.1, 0.13, 0.2]], [19, 0, [0.12, 0.86, 0.9]], [47, 2, [0.08, 0.15]], [62, 1, [0.09, 0.12, 0.88, 0.94]], [84, 2, [0.9]]]) {
    const w = wires[span * 3 + wire];
    w.swing = 0;
    for (const t of spots) {
      const p = w.from.clone().lerp(w.to, t);
      p.y -= 4 * w.sag * t * (1 - t);
      const turn = Math.atan2(w.to.x - w.from.x, w.to.z - w.from.z) + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.5;
      put(left.crow(), p.x, p.z, turn, { y: p.y, level: true });
    }
  }

  // A tree is one drawing, bent to the right. Seen from the other side it is mirrored, seen along the wind it is narrower.
  // root: how far the foot of the trunk is from the middle of the drawing
  function tree(name, root, spots) {
    const mat = cutoutMaterial(name, 0.012, {
      id: name, uniforms: {}, header: CLOUD_GLSL,
      body: /* glsl */ `
        float way = dot(cardRight, vec3(0.92, 0.0, 0.39)); // which way the wind goes
        vMapUv.x = way > 0.0 ? uv.x : 1.0 - uv.x;
        transformed.x += sign(way) * ${root.toFixed(2)};
        cardMatrix[0].xyz *= mix(0.62, 1.0, smoothstep(0.0, 0.7, abs(way)));
        vTint = cloudShade(cardOrigin.xz);`,
    });
    const mesh = new THREE.InstancedMesh(card, mat, spots.length);
    spots.forEach(([x, z, h], i) => {
      mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(h * mat.userData.aspect, h, 1).setPosition(x, height(x, z) - 0.12, z));
      clear(x, z, 0.6);
      world.block({ x, z, r: 0.22 }, false); // its trunk
      skirt(x, z, 0.9, 0.7, 0);
    });
    mesh.name = name;
    mesh.computeBoundingSphere();
    mesh.customDepthMaterial = mat.userData.depth;
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  // From the last pole down to the box
  const box = beside(606, 512, 5.6, -4);
  const end = wires[reached - 1].to;
  wires.push({ from: end, to: new THREE.Vector3(box.x, height(box.x, box.z) + 2.95, box.z), sag: 0.15, thick: 0.02 });

  /* ---------- Along the road ---------- */
  // Pulled up beside the pier for the winter, and one that still goes out
  const [slip, slipTurn] = [at(842, 418.5), 0.62];
  put(left.fishingBoat(), slip.x, slip.z, slipTurn, { sink: -0.12 });
  put(left.props(), slip.x, slip.z, slipTurn);
  clear(slip.x, slip.z, Math.hypot(6.6, 2.4) / 2);
  skirt(slip.x, slip.z, 5, 1.6, slipTurn);
  const mooring = at(858, 413);
  const dinghy = wornMesh([...left.hull(4.4, 1.7, 0.75, { ink: '#e4dcc9', band: '#b2433a', keel: '#2f4650' })], world.land);
  scene.add(dinghy);
  const buoy = wornMesh([build.piece(new THREE.IcosahedronGeometry(0.34, 1), PLAIN, '#b2433a')], world.land);
  scene.add(buoy);

  // Silage in the field below the village
  for (const [u, v] of [[737.5, 359.5], [736.3, 361], [738.8, 361.8], [731, 358.6], [743.5, 366]]) {
    const s = at(u, v, rand() * 3);
    put(left.bale(), s.x, s.z, s.turn, { sink: 0.05 });
    clear(s.x, s.z, 0.9);
    skirt(s.x, s.z, 1.3, 1.2, s.turn);
    world.bare(s.x, s.z, 1.6, 0.4);
  }

  // Where the road to the south leaves the other one, somewhere to wait out of the wind
  const stop = beside(724, 350, 6.2);
  put(left.busShelter(), stop.x, stop.z, stop.turn, { level: true, through: true });
  for (const [w, d, a, b] of [[3.3, 0.2, 0, 0.85], [0.2, 1.7, -1.57, 0], [0.2, 1.7, 1.57, 0], [0.75, 0.2, 1.25, -0.85]]) boxed(stop.x, stop.z, stop.turn, w, d, a, b);
  world.block({ ...stop, x: from(stop, 0, 0.55)[0], z: from(stop, 0, 0.55)[1], w: 2.9, d: 0.42, low: true }, false); // its bench
  skirt(stop.x, stop.z, 3.6, 2, stop.turn);

  // The meadow ends here: a grid the sheep will not cross, and a fence that goes up the hill on both sides
  const grid = beside(651, 278, 0.001);
  const run = world.roadTangents[grid.i];
  const across = Math.atan2(run.x, run.z);
  put(left.cattleGrid(world.roadHalfWidths[grid.i] * 2 + 0.7), grid.x, grid.z, across, { drape: true });
  for (const [side, far, bend] of [[-1, 95, 0.25], [1, 70, -0.2]]) {
    const off = world.roadHalfWidths[grid.i] + 0.9;
    fence(Array.from({ length: Math.round(far / 3.1) }, (_, k) => {
      const d = off + k * 3.1;
      return from({ ...grid, turn: across }, side * d, Math.sin(d * 0.02) * d * bend);
    }));
  }
  // Posts, and two strands between them, which you climb over like a wall. whole: how many spans still have their wire.
  function fence(points, whole = 1, tall = 1.1) {
    let last = null;
    for (const [x, z] of points) {
      put(left.post(tall), x, z, 0, { level: true, tilt: (rand() - 0.5) * 0.12 });
      const tops = [0.92, 0.5].map((k) => new THREE.Vector3(x, height(x, z) + tall * k, z));
      if (last && rand() < whole) {
        tops.forEach((to, k) => wires.push({ from: last[k], to, thick: 0.014, sag: 0.05 + rand() * 0.06 }));
        const [a, b] = [last[0], tops[0]];
        world.block({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, w: Math.hypot(b.x - a.x, b.z - a.z), d: 0.08, turn: Math.atan2(a.z - b.z, b.x - a.x), low: true, climb: tall }, false);
      }
      last = tops;
    }
  }

  // Peat: the cutting, what was cut last spring and never fetched, and the stack
  function cutting(s, n, rows, stack) {
    put(left.peatBank(n), s.x, s.z, s.turn, { drape: true, through: true });
    // You walk up its back, and not up the cut. The van stays off it.
    const over = { x: s.x, z: s.z, turn: s.turn, w: n, d: 13 };
    world.raise({ ...over, on: 'grass', up: (a, b) => left.bankAt(n, a, b) });
    const [bx, bz] = from(s, 0, 2.4);
    world.block({ x: bx, z: bz, w: n - 1.5, d: 4.4, turn: s.turn, low: true, water: true }, false);
    for (let x = -n / 2 + 1; x < n / 2 - 0.5; x += 1.2) world.bare(...from(s, x, -1.3), 2.1);
    for (let k = 0; k < rows * 5; k++) {
      const [x, z] = from(s, -n * 0.4 + (k % 5) * 2.3 + rand() * 0.5 + Math.floor(k / 5) * 0.7, -3.6 - Math.floor(k / 5) * 1.9 + rand() * 0.4);
      put(left.rudhan(), x, z, rand() * 6);
    }
    const [x, z] = from(s, n * 0.18, -1.1);
    put(left.spade(), x, z, s.turn, { level: true });
    const [a, b] = from(s, ...stack);
    put(left.peatStack(5.5), a, b, s.turn + stack[2]);
    world.bare(a, b, 2.6, 0.7);
    clear(a, b, 2.2);
  }
  cutting(beside(634, 266, -17), 24, 3, [9, -7, 0.4]);
  cutting(beside(338, 354, 21), 30, 3, [-11, -9, 0.3]);

  // Up both sides of the pass, and none on the top
  for (const stretch of [[[604, 274], [558, 312], 4.9], [[571, 353], [614, 390], -4.9]]) {
    let from = null;
    for (const p of roadside(...stretch)) {
      if (from && Math.hypot(p[0] - from[0], p[1] - from[1]) < 19) continue;
      from = p;
      put(left.stake(), ...p, 0, { level: true, tilt: (rand() - 0.5) * 0.14 });
    }
  }

  // Where the ground falls away, somebody stood stones along the edge of the passing place
  roadside([584, 360.5], [592, 368], 4.6).forEach(([x, z], i) => rocks.add(i % 3 ? 'queue-6' : 'queue-2', x, z, { turn: i * 2.1, scale: i % 3 ? 0.85 : 0.5, stand: 0.9 }));

  // Fallen from the crag
  rocks.add('shelf', ...fromMap(588.6, 351.6), { turn: 0.6, scale: 2.3, sink: 0.4 });
  rocks.add('lone', ...fromMap(591.2, 353.4), { turn: 2, scale: 1.2, sink: 0.2 });

  // On the green top above the pass
  const top = at(562, 357);
  const man = cairn(world.land);
  man.position.set(top.x, height(top.x, top.z) - 0.1, top.z);
  man.scale.setScalar(1.9);
  scene.add(man);
  man.updateMatrixWorld();
  world.wrap([man.geometry], man.matrixWorld);
  clear(top.x, top.z, 1);

  // Somebody carried a bench out here, for the lighthouse and the evening
  const seat = at(250.8, 343.4, Math.atan2(46, 26));
  put(left.bench(), seat.x, seat.z, seat.turn, { level: true });
  clear(seat.x, seat.z, 1);
  for (const [a, b] of [[0, 0], [0, -2], [1.4, -1], [-1.4, -1], [0, 2]]) world.bare(...from(seat, a, b), 2, 0.75);

  // The fank, on the floor of the glen: a pen, two small ones, and the walls that lead the sheep in
  const fank = at(575, 457.5, 0.35);
  const pen = (points) => points.map(([a, b]) => from(fank, a, b));
  const ring = pen([[-3, -9], [1.4, -9.4], [5.4, -8], [8, -4.6], [9, -0.4], [8.2, 3.8], [5.2, 7], [1, 8.4], [-3.4, 8], [-7, 5.6], [-9, 1.8], [-9, -2.4], [-7, -6.2]]);
  const race = pen([[-9, -0.2], [-4.6, -0.4], [-0.2, 0], [4.2, 0.2], [8.6, 0]]);
  const split = pen([[0.2, 0], [0.4, 4.2], [0.6, 8.2]]);
  const arm = pen([[-4.4, -9.6], [-8, -12.2], [-12, -14], [-16.2, -15.2], [-20.4, -15.6]]);
  const arm2 = pen([[2, -9.8], [3, -14], [3.4, -18.2]]);
  const all = [ring, race, split, arm, arm2];
  const ends = all.map(((n) => (list) => (n += list.length))(0));
  wall(all.flat(), (i) => ends.includes(i + 1) || i === ring.length + 1);
  world.bare(fank.x, fank.z, 6, 0.75);
  world.bare(...from(fank, -2, -11), 3.5, 0.7);

  // Below the road, as far as it went
  const old = at(548.5, 434.5, 2.2);
  put(left.tractor(), old.x, old.z, old.turn, { sink: 0.2, tilt: 0.05 });
  clear(old.x, old.z, 1.7);
  for (const w of [1.8, 1, 0.5]) skirt(old.x, old.z, w * 1.4, w, old.turn);

  // Hens like it better than the henhouse. It stands by the road next to Rhona's, its nose towards the glen.
  const [hx, hz] = fromMap(588.6, 516.62);
  const coop = { x: hx, z: hz, turn: Math.PI / 2 - 0.13 };
  const hillman = createHillman(scene, world, coop);
  clear(coop.x, coop.z, 1.9);
  skirt(coop.x, coop.z, 1.7, 4, coop.turn);
  world.bare(...hillman.yard, 2.1, 0.8);
  world.mow(...hillman.yard, 2.3);
  for (let i = 0; i < 4; i++) rand(); // the reeds further down stay where they were

  // The end of somebody's track: milk goes, letters come
  const track = beside(571, 508, -5.6);
  put(left.churnStand(), track.x, track.z, track.turn + Math.PI, { level: true });
  clear(track.x, track.z, 1.1);
  skirt(track.x, track.z, 1.6, 1, track.turn);
  const post = beside(571, 508, -4.6, 4.2);
  put(left.letterbox(), post.x, post.z, post.turn, { level: true });
  const [tx, tz] = [post.x, post.z];
  const away = [[0, 0], [9, 2], [19, 1], [31, 6], [44, 14]].map(([d, s]) => {
    const [n, t] = [world.roadNormalsXZ[post.i], world.roadTangents[post.i]];
    return { x: tx - n.x * d + t.x * (s + 1.6), z: tz - n.z * d + t.z * (s + 1.6) };
  });
  world.tread(away[0].x, away[0].z, world.roadSamples[post.i]);
  for (let i = 1; i < away.length; i++) world.tread(away[i].x, away[i].z, away[i - 1]);

  // A gate. There has not been a wall in anybody's lifetime.
  const alone = beside(511.5, 379, -10);
  put(left.gate(), alone.x, alone.z, alone.turn + 0.5, { level: true });
  clear(alone.x, alone.z, 1.2);
  world.bare(alone.x, alone.z, 1.5, 0.5);
  skirt(alone.x, alone.z, 3.4, 0.4, alone.turn + 0.5);

  // A house that let its roof go. The rowan that was planted to protect it has moved in.
  const house = beside(404, 335, 27);
  const walls = build.ruin(10, 5.2, 1.75, false);
  walls.position.set(house.x, height(house.x, house.z) - 0.15, house.z);
  walls.rotation.y = house.turn;
  scene.add(walls);
  roofless(house.x, house.z, house.turn, 10, 5.2);
  skirt(house.x, house.z, 10.8, 6, house.turn);
  skirt(house.x, house.z, 9, 4, house.turn);
  tree('sorbier', 0.1, [[...from(house, 1.4, 0.2), 6.2]]);

  // Hawthorns, all pushed the same way: one on the skyline before the wood, three where the south road goes over the top
  tree('aubepine', 0.27, [[699, 307.5, 6], [671.4, 349.4, 4.6], [672.6, 351, 5.4], [670.2, 352.6, 3.8]].map(([u, v, h]) => [...fromMap(u, v), h]));

  // A fence that does not stop at the sea
  fence(Array.from({ length: 56 }, (_, k) => {
    const [a, b] = [fromMap(263, 361), fromMap(238, 372)];
    return [a[0] + ((b[0] - a[0]) * k) / 55 + Math.sin(k * 0.4) * 0.5, a[1] + ((b[1] - a[1]) * k) / 55 + Math.sin(k * 0.17) * 1.2];
  }).filter(([x, z]) => height(x, z) > -3.2), 0.75, 1.2);

  // Overturned for the winter
  const shore = { ...edgeOf(world.lochs[0], -0.3, 2.4), turn: 0.9 };
  put(left.hull(4.2, 1.6, 0.72, { ink: '#3f7f86', band: '#d9d0bd', keel: '#7a7067' }).map((g) => g.rotateX(Math.PI - 0.16).translate(0, 0.86, 0)), shore.x, shore.z, shore.turn, { sink: 0.1 });
  clear(shore.x, shore.z, 1.5);

  createBurns(scene, world, sky, { put, reeds });
  for (const line of world.burns) line.forEach((p, i) => i % 4 || p.off < 4 || (busy.push([p.x, p.z]), world.bare(p.x, p.z, p.wide + 0.6, 0.8)));

  /* ---------- Reeds, and a few flat stones at the water ---------- */
  for (const loch of world.lochs) {
    const edge = (way, off) => Object.values(edgeOf(loch, way, off));
    // In two beds, one large and one small, the rest of the shore stays clean
    const first = rand() * 6.28;
    for (const [way, wide, count] of [[first, 0.75, 34], [first + 2.3, 0.3, 12]]) {
      for (let k = 0; k < (count * loch.r) / 30; k++) {
        const [x, z] = edge(way + (rand() + rand() - 1) * wide, rand() * 3.6 - 2.8);
        reeds.push([x, z, 1 + rand() * 0.8]);
      }
    }
    for (let k = 0; k < 5; k++) {
      const [x, z] = edge(first + 4 + (k ? rand() * 0.5 : 0), -0.6 + rand() * 1.6);
      put([left.stone(0.9 + rand() * 1.3, 0.5, 0.8 + rand() * 0.6)], x, z, rand() * 3);
    }
    // Two circles that nearly fill it. low: the eye may pass over it.
    for (const s of [-0.36, 0.36]) world.block({ x: loch.x + Math.cos(loch.turn) * loch.r * loch.long * s, z: loch.z + Math.sin(loch.turn) * loch.r * loch.long * s, r: loch.r * 0.86, low: true, water: true });
    for (let a = 0; a < 6.28; a += 0.4) busy.push(edge(a, 0));
  }
  createLochPlants(scene, world, sky, reeds, stalks);

  const outside = createOutside(scene, world, { put, beside, from, at, boxed, solid, clear, settle, graves, jetty, busy, spots: { slip: { ...slip, turn: slipTurn }, stop, old, coop, seat, rowan: house, empty } });
  busy.push(...[slip, stop, grid, seat, old, coop, track, alone, house, shore].map((s) => [s.x, s.z]));
  for (const parts of squares.values()) {
    const mesh = wornMesh(parts, world.land);
    mesh.name = 'traces';
    scene.add(mesh);
  }
  scene.add(createWires(wires, sky));
  // The two houses of the glen where somebody is home, for whoever comes over the pass
  const [bendX, bendZ] = fromMap(612, 405);
  scene.add(createLamps([beside(528, 462, 13), beside(552, 497, 22)].map(({ x, z }) => {
    const way = Math.atan2(bendZ - z, bendX - x);
    return new THREE.Vector3(x + Math.cos(way) * 6.4, height(x, z) + 1.7, z + Math.sin(way) * 6.4);
  }), sky));

  // The long swell of render/air.js, which is all a small boat feels
  const a = air.uAir.value;
  const swell = (x, z, t) => (Math.sin(x * 0.042 + t * 1.12 + z * 0.022) * 0.55 + Math.cos(z * 0.058 - t * 0.9 + x * 0.018) * 0.38) * a[27] * 0.22;
  function update(dt, elapsed, player, cast) {
    outside.update(dt, elapsed, player, cast);
    hillman.root.visible = Math.hypot(player.x - coop.x, player.z - coop.z) < 420;
    const { x, z } = mooring;
    const [here, ahead, side] = [swell(x, z, elapsed), swell(x + 2, z, elapsed), swell(x, z + 2, elapsed)];
    const swing = 0.5 + Math.sin(elapsed * 0.09) * 0.35 + Math.sin(elapsed * 0.041) * 0.3;
    dinghy.position.set(x, here * 1.6 - 0.2, z);
    dinghy.rotation.set((side - here) * 2.2 + Math.sin(elapsed * 1.7) * 0.03 * a[27], swing, (ahead - here) * 2.2 + Math.sin(elapsed * 1.3 + 1) * 0.04 * a[27], 'YXZ');
    buoy.position.set(x + Math.cos(swing) * 4.6, here * 1.6 + 0.05, z - Math.sin(swing) * 4.6);
  }
  return { update, outside, hillman };
}
