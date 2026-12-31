import * as THREE from 'three';
import { calm, gustAt } from './acting.js';
import { BIRD, BOOT, PAW } from '../render/tracks.js';
import { beacon, box, cakeHut, eggStand, footSign, night, piece } from './builders.js';
import { fromMap } from './island.js';
import * as left from './leftovers.js';
import { seededRandom } from './noise.js';
import { createCutout, wind } from './paint.js';
import { IRON, PLAIN, STONE, WOOD, wornMesh } from './worn.js';

// The small things: what lies on the quay, what the sea has brought, what children have built, what somebody has lost.
// The words for them are LOOKS and LOST in story.js. Here is where they are.
// put, beside, from, at, clear: see traces.js. graves: the nine without a name. jetty: its landward end, and the way out to sea.
export function createOutside(scene, world, { put, beside, from, at, boxed, solid, clear, settle, graves, jetty, spots, busy }) {
  const rand = seededRandom(1884);
  const height = world.getTerrainHeight;
  const looks = {}; // id: { position, lift }
  const lost = {};
  const mark = (id, x, z, lift = 1.1, y = height(x, z)) => (looks[id] = { position: new THREE.Vector3(x, y, z), lift });

  /* ---------- On the quay ---------- */
  const { end, out } = jetty;
  const deck = end.y + 0.05;
  const seaward = Math.atan2(out.x, out.z);
  // a: metres out to sea, b: to the side with the bollards
  const quay = (a, b) => [end.x + out.x * a + out.z * b, end.z + out.z * a - out.x * b];
  const lay = (list, a, b, turn = 0, up = 0) => put(list, ...quay(a, b), seaward + turn, { level: true, y: deck + up });
  const stop = (a, b, w, d) => clear(...quay(a, b), Math.hypot(w, d) / 2);

  lay(left.netHeap(2.5, 1.7, 0.55, '#3f7a6c'), 13.6, -2.6, 0.3);
  lay(left.netHeap(1.3, 1.1, 0.4, '#4a6f8c', 4), 15.3, -3.1, 1.2);
  stop(13.6, -2.6, 2.1, 1.3);
  mark('filet', ...quay(13.2, -1.6), 1.2, deck);
  // Eleven boxes, none of them from here
  [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0.03, 0.02, 3], [0, 0.52, 0], [0.02, 0.5, 1], [0, 0.52, 2], [0.95, 0.1, 0], [0.92, 0.12, 1], [0.95, 0.62, 0]].forEach(([a, b, k], i) => lay(left.fishBox(['#5b7f8c', '#8c5a4a', '#5b7f8c', '#a89a5a', '#4f6f66'][i % 5]), 11.2 + b, 3.1 - a, Math.PI / 2 + (rand() - 0.5) * 0.12, k * 0.25));
  lay(left.fishBox('#5b7f8c').map((g) => g.rotateZ(2.2)), 12.9, 2.5, 0.7, 0.42);
  stop(11.45, 2.7, 1.9, 1.05);
  mark('caisses', ...quay(11.4, 1.7), 1.5, deck);
  // Ropes: one wound, one dropped, and one that goes over the edge to nothing
  lay(left.coil(0.34, 5, '#a98f63'), 8.9, 3.2, 0.6);
  lay(left.coil(0.3, 4, '#4f86a0', false), 19.4, 2.7, 2);
  lay(left.coil(0.26, 6, '#7a6a55'), 24.6, -3.3, 1);
  lay([left.rope([[0.25, 0.35, 0], [0, 0.42, 0.24], [-0.25, 0.36, 0], [0, 0.32, -0.25], [0.3, 0.26, 0.1], [0.6, 0.1, 0.4], [0.2, 0.05, 1.1], [-0.6, 0.05, 1.5], [-0.3, 0.05, 2.1], [0.5, 0.08, 2.0], [0.95, 0.05, 1.7], [1.05, -0.6, 1.72], [1.02, -2.2, 1.7], [1.1, -4.6, 1.76]], 0.04, '#a98f63')], 21, 4.0, 0);
  mark('amarre', ...quay(21.8, 2.6), 1.3, deck);
  for (const [a, b] of [[10.8, 4.86], [17.6, 4.86], [24.2, 4.86], [13, -4.86], [20.5, -4.86]]) {
    lay([left.tyre().rotateY(Math.PI / 2), left.rope([[0, 0.3, 0], [b > 0 ? -0.02 : 0.02, 0.75, 0.05], [b > 0 ? -0.35 : 0.35, 0.98, 0.1]], 0.02, '#7a6a55')], a, b, 0, -0.95);
  }
  lay(left.drumOil(), 6.4, 3.3);
  lay(left.drumOil('#6f3f36'), 7.1, 3.45, 1);
  stop(6.75, 3.4, 0.7, 1.3);
  lay(left.anchor(), 23.4, 2.4, 0.9);
  lay(left.pallet(), 18.2, -2.9, 0.2);
  lay([...left.pallet().map((g) => g.rotateX(1.25))], 9.3, -3.9, 0.1, 0.5);
  lay(left.barrow(), 3.6, 3.2, 1.35);
  stop(3.6, 3.2, 1.3, 0.8);
  // The ladder at the end, with weed on its feet
  lay([...[-0.22, 0.22].map((x) => left.bar([x, -4.5, 0], [x, 0.7, 0], 0.05, 0.05, IRON, '#6a5a50')), ...Array.from({ length: 13 }, (_, k) => left.bar([-0.22, -4.2 + k * 0.36, 0], [0.22, -4.2 + k * 0.36, 0], 0.035, 0.035, IRON, '#6a5a50'))], 30.14, -1.8);
  // Buoys on a line along the hut, crab shells where the gulls have lunch, a bucket
  lay([...['#c4513f', '#e8dfcc', '#d9c04f', '#c4513f', '#2f6a70', '#e8dfcc'].map((ink, k) => left.floater(0.13, ink).translate(0, 0.66 - Math.sin((k / 5) * Math.PI) * 0.16, -1 + k * 0.4)), left.rope([[0, 0.92, -1.25], [0, 0.74, -0.6], [0, 0.66, 0], [0, 0.74, 0.6], [0, 0.92, 1.25]], 0.014, '#7a6a55')], 4.7, -4.6, Math.PI / 2);
  for (let k = 0; k < 16; k++) lay([piece(new THREE.DodecahedronGeometry(0.03 + rand() * 0.03).scale(1, 0.35, 0.8), PLAIN, k % 3 ? '#e6dccb' : '#7a5a6a')], 24.6 + rand() * 3, -1.4 + rand() * 2.6, rand() * 6, 0.01);
  lay([piece(new THREE.CylinderGeometry(0.15, 0.12, 0.26, 12, 1, true).translate(0, 0.13, 0), PLAIN, '#8b9296'), piece(new THREE.CylinderGeometry(0.13, 0.13, 0.01, 12).translate(0, 0.18, 0), PLAIN, '#2f4650')], 16.4, -3.6);
  lost.sifflet = [...quay(28.3, 2.7), deck];

  /* ---------- What the sea brings: along the flat shores near where people go ---------- */
  const strand = (low, high) => (y, x, z) => y > low && y < high && world.getTerrainNormal(x, z).y > 0.94 && !world.blockedBy(x, z, 1) && world.depthAt(x, z) < 0.01 && (world.isStrand(x, z) || world.coverAt(x, z).sand > 0.45);
  const washed = [
    () => [left.plank(1.6 + rand() * 1.4).rotateZ(0.06).translate(0, 0.05, 0)],
    () => [left.plank(1.2, '#8f7f73').translate(0, 0.04, 0), left.plank(0.9, '#7f6f66').rotateY(1.2).translate(0.2, 0.08, 0.1)],
    () => left.coil(0.22, 2, ['#4f86a0', '#c98f4a', '#5f8f78'][Math.floor(rand() * 3)], false),
    () => [left.floater(0.17, '#c4513f').translate(0, 0.12, 0), left.rope([[0.1, 0.1, 0], [0.4, 0.03, 0.1], [0.7, 0.03, -0.15], [1.0, 0.03, 0]], 0.018, '#4f86a0')],
    () => left.fishBox('#6f8c90').map((g) => g.rotateX(0.5).translate(0, 0.02, 0)),
    () => left.netHeap(0.9, 0.7, 0.18, '#3f7a6c', 2),
    () => [left.stone(0.5, 0.3, 0.4), left.stone(0.3, 0.2, 0.26).translate(0.42, 0, 0.12)],
    () => left.bottle('#7f9a6a'),
    () => [piece(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 10).rotateZ(1.5).translate(0, 0.12, 0), PLAIN, '#3f6f9a'), piece(new THREE.CylinderGeometry(0.04, 0.04, 0.05, 8).rotateZ(1.5).translate(0.2, 0.17, 0), PLAIN, '#e6e0d0')],
  ];
  for (const [u, v, reach, count] of [[384, 284, 110, 15], [846, 420, 60, 13], [838, 404, 60, 7], [810, 449, 40, 5], [208, 312, 60, 6], [278, 288, 40, 5], [612, 551, 40, 5]]) {
    const [cx, cz] = fromMap(u, v);
    for (let k = 0, tries = 0; k < count && tries < 60; tries++) {
      const [x, z] = settle(cx + (rand() - 0.5) * 2 * reach, cz + (rand() - 0.5) * 2 * reach, strand(0.7, 1.9), 26);
      if (!strand(0.7, 1.9)(height(x, z), x, z)) continue;
      put(washed[(k + Math.floor(rand() * 3)) % washed.length](), x, z, rand() * 6);
      k++;
    }
  }
  const find = (u, v, low, high, reach = 90) => settle(...fromMap(u, v), strand(low, high), reach);
  const [boX, boZ] = find(846, 420, 0.75, 1.2);
  put(left.bottle(), boX, boZ, 0.8);
  mark('bouteille', boX, boZ, 0.9);
  const [amX, amZ] = find(376, 283, 1.0, 1.5);
  put(left.lightBulb(), amX, amZ, 0.4);
  mark('ampoule', amX, amZ, 0.8);
  const [btX, btZ] = find(399, 283, 0.6, 1.1);
  put(left.boot(), btX, btZ, 2.2);
  mark('botte', btX, btZ, 1.0);
  // The whale of 1958 lies where the grass begins
  const [whX, whZ] = settle(...fromMap(390, 287.5), (y, x, z) => y > 1.9 && y < 4 && world.coverAt(x, z).sand > 0.3 && !world.blockedBy(x, z, 1.2), 80);
  [[0, 0, 1.15, 0.3], [1.5, 0.35, 1, 0.7], [2.8, 1.1, 0.85, 1.3]].forEach(([a, b, s, turn]) => put(left.vertebra(s), whX + a, whZ + b, turn, { sink: 0.1 }));
  put([left.rib(1.25).translate(0, -0.25, 0)], whX - 1.6, whZ + 0.9, 0.5);
  put([left.rib(0.95).translate(0, -0.3, 0)], whX - 1.9, whZ + 1.7, 0.7);
  clear(whX, whZ, 0.5);
  mark('baleine', whX, whZ + 0.4, 1.3);

  /* ---------- What children build ---------- */
  // Catriona's other office: planks on boxes, out of the wind, with a view of the rock
  const [caX, caZ] = settle(...fromMap(838, 421), (y, x, z) => y > 2.1 && y < 4.4 && world.getTerrainNormal(x, z).y > 0.95 && world.queryRoad(x, z).dist > 14 && !world.blockedBy(x, z, 1.2), 90);
  const down = world.getTerrainNormal(caX, caZ);
  const den = { x: caX, z: caZ, turn: Math.atan2(-down.x, -down.z) }; // it looks at the water
  put([
    ...[-0.85, 0.85].flatMap((x) => [0, 1, 2].flatMap((k) => left.fishBox(k % 2 ? '#8c5a4a' : '#5b7f8c').map((g) => g.rotateY(Math.PI / 2).translate(x, k * 0.26, 0.2)))),
    ...[-0.35, -0.12, 0.11, 0.34, 0.57].map((z, i) => left.plank(2.3 + (i % 2) * 0.2).rotateX(-0.12).translate(0, 0.86 - z * 0.1, z)),
    ...[0.16, 0.38, 0.6].map((y) => left.plank(1.75, '#8f7f73').rotateX(Math.PI / 2).translate(0, y, 0.6)),
    ...left.fishBox('#a89a5a').map((g) => g.rotateX(Math.PI).translate(0, 0.27, 0.1)),
    piece(new THREE.CylinderGeometry(0.045, 0.045, 0.11, 9).translate(0.12, 0.33, 0.1), PLAIN, '#a9c0b6'), ...[-0.02, 0.01, 0.03].map((x) => piece(new THREE.CylinderGeometry(0.006, 0.006, 0.15, 5).rotateZ(x * 6).translate(0.12 + x, 0.42, 0.1), PLAIN, '#3f8a56')),
    left.bar([1.05, 0, 0.5], [1.12, 1.75, 0.5], 0.03, 0.03, WOOD, '#94897f'),
  ], den.x, den.z, den.turn, { sink: 0.03 });
  const flag = piece(new THREE.PlaneGeometry(0.42, 0.24).translate(0.22, 0, 0), PLAIN, '#c4513f');
  const flagMesh = wornMesh([flag, piece(new THREE.PlaneGeometry(0.42, 0.24).rotateY(Math.PI).translate(0.22, 0, 0), PLAIN, '#a8393a')], world.land);
  flagMesh.position.set(...((p) => [p[0], height(den.x, den.z) + 1.6, p[1]])(from(den, 1.12, 0.5)));
  scene.add(flagMesh);
  clear(...from(den, 0, 0.25), Math.hypot(2.2, 0.9) / 2);
  mark('cabane', ...from(den, 0, -0.7), 1.3);
  // A dam on the burn behind the village
  const burn = world.burns[4];
  const damAt = burn[Math.floor(burn.length * 0.2)];
  const across = Math.atan2(damAt.ux, damAt.uz);
  for (let k = -3; k <= 3; k++) put([left.stone(0.36 + rand() * 0.12, 0.3, 0.3), left.stone(0.26, 0.22, 0.24).translate(0.02, 0.2, 0.03)], damAt.x + Math.cos(across) * k * 0.31, damAt.z - Math.sin(across) * k * 0.31, rand() * 3, { sink: -0.08 });
  put([left.bar([0, 0, 0], [0.03, 0.55, 0], 0.012, 0.012, WOOD, '#8a6a4c'), piece(new THREE.PlaneGeometry(0.16, 0.1).translate(0.1, 0.5, 0), PLAIN, '#b2433a'), piece(new THREE.PlaneGeometry(0.16, 0.1).rotateY(Math.PI).translate(0.1, 0.5, 0), PLAIN, '#d9c04f')], damAt.x, damAt.z, across, { level: true });
  const boats = ['#e8dfcc', '#c4513f', '#5f8f92'].map((ink, k) => {
    const mesh = wornMesh(left.barkBoat(ink), world.land);
    const p = burn[Math.floor(burn.length * 0.2) - 1 - k];
    mesh.position.set(p.x + (k - 1) * 0.25, height(p.x, p.z) + 0.13, p.z);
    mesh.userData.y = mesh.position.y;
    scene.add(mesh);
    return mesh;
  });
  mark('barrage', damAt.x, damAt.z, 1.2);

  /* ---------- By the road ---------- */
  const post = beside(640, 281, 5.2);
  put(left.post(1.15), post.x, post.z, 0, { level: true });
  put(left.mitten().map((g) => g.translate(0, 1.14, 0)), post.x, post.z, 0.6, { level: true });
  mark('moufle', post.x, post.z, 1.7);
  // Six hundred metres, says the peg. Twelve people do not agree.
  const peg = [6, -6, 7.5, -7.5].flatMap((off) => [0, 5, -5, 10].map((along) => beside(700, 262, off, along))).find(({ x, z }) => { const road = world.queryRoad(x, z); return road.dist > road.width + 0.7 && !world.blockedBy(x, z, 0.6); });
  const measured = createCutout('objet-piquet', 1.05);
  measured.position.set(peg.x, height(peg.x, peg.z) - 0.05, peg.z);
  scene.add(measured);
  world.mow(peg.x, peg.z, 1.8);
  mark('piquet', peg.x, peg.z, 1.6);
  busy.push([peg.x, peg.z]);
  mark('seonaid', ...from(spots.slip, -4.1, 0), 1.6);
  mark('tracteur', ...from(spots.old, 0.6, 1.5), 1.5);
  mark('poules', ...from(spots.coop, 1.5, 0.1), 1.6);
  mark('bus', ...from(spots.stop, -0.4, -0.2), 1.9);
  mark('morag', ...from(spots.seat, 0, -0.7), 1.2);
  // Indoors, without a roof
  put([piece(box(0.75, 0.62, 0.5).translate(0, 0.3, 0), STONE, '#c4bcb4'), piece(box(0.55, 0.04, 0.34).translate(0, 0.6, 0), PLAIN, '#6f6c74'), left.saucer().translate(0.08, 0.62, 0.02)], ...from(spots.rowan, -3.6, 1.7), spots.rowan.turn, { level: true });
  mark('soucoupe', ...from(spots.rowan, -3.3, 0.9), 1.4);
  put([piece(box(2.2, 0.1, 0.42).translate(0, 0.46, 0), STONE, '#d6cec2'), ...[-0.9, 0, 0.9].map((x) => left.stone(0.4, 0.5, 0.36, '#c4bcb4').translate(x, 0.2, 0))], ...from(spots.empty, 0.4, 2.05), spots.empty.turn, { level: true });
  mark('banc', ...from(spots.empty, 0.4, 1.3), 1.2);
  for (const [x, z] of graves) put([left.stone(0.15, 0.1, 0.12, '#ffffff')], x + 0.05, z + 0.2, rand() * 6, { sink: -0.03 });
  const [gx, gz] = graves[4];
  put([left.stone(0.16, 0.1, 0.12, '#ffffff')], gx + 1.4, gz + 1.7, 1, { sink: -0.03 });
  mark('galets', gx + 0.5, gz + 1.1, 1.0);
  // Next to him, on a stone that stays dry: his matches
  const [mx, mz] = [gx + 17.4, gz - 5.6];
  put([left.stone(0.7, 0.5, 0.5, '#e6dfd2').translate(0, 0.12, 0)], mx, mz, 0.4, { level: true });
  const jar = createCutout('objet-bocal', 0.36);
  jar.position.set(mx, height(mx, mz) + 0.33, mz);
  scene.add(jar);
  mark('bocal', mx, mz, 1.2);

  /* ---------- Lost, and not looked for ---------- */
  lost.lunettes = [gx + 15.5, gz - 4.4];
  lost.balle = find(389, 283.5, 0.8, 1.5);
  lost.torche = settle(...fromMap(846, 421), (y, x, z) => y < -0.26 && y > -0.42 && world.getTerrainNormal(x, z).y > 0.93, 90);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(glow);
  for (const [id, spot] of Object.entries(lost)) {
    const mesh = createCutout(`objet-${id}`, 0.42);
    const [x, z, y = height(x, z)] = spot;
    mesh.position.set(x, y, z);
    scene.add(mesh);
    lost[id] = { mesh, position: new THREE.Vector3(x, y, z) };
    busy.push([x, z]);
  }
  glow.position.copy(lost.torche.position).setY(0.05);

  /* ---------- Accidents ---------- */
  const noises = []; // { name, x, z, ... } for audio/place.js, which empties it
  // An empty tin that the wind has been pushing about for years
  const can = wornMesh([piece(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 10).rotateZ(Math.PI / 2), IRON, '#a9a39a'), piece(new THREE.CylinderGeometry(0.0515, 0.0515, 0.09, 10, 1, true).rotateZ(Math.PI / 2), PLAIN, '#b2433a')], world.land);
  scene.add(can);
  const tin = { a: 17, b: 0.6, va: 0, vb: 0, turn: 0.4, roll: 0, rest: 0 };
  function tumble(dt, player) {
    const [x, z] = quay(tin.a, tin.b);
    const push = Math.max(0, wind.uWind.value * (0.3 + 1.7 * gustAt(x, z)) - 0.32) * 7;
    const kicked = Math.hypot(player.x - x, player.z - z) < 0.42; // or a boot
    const was = Math.hypot(tin.va, tin.vb);
    // The wind goes one way over the island: along the quay, and across it
    tin.va += (push * (0.92 * out.x + 0.39 * out.z) - tin.va * 1.1) * dt;
    tin.vb += (push * (0.92 * out.z - 0.39 * out.x) - tin.vb * 1.1) * dt;
    if (kicked) {
      const [dx, dz] = [x - player.x, z - player.z];
      const k = 3.2 / (Math.hypot(dx, dz) || 1);
      [tin.va, tin.vb] = [(dx * out.x + dz * out.z) * k, (dx * out.z - dz * out.x) * k];
    }
    tin.a += tin.va * dt;
    tin.b += tin.vb * dt;
    // It has never yet gone over the edge
    let hit = 0;
    if (tin.a < 8 || tin.a > 28.6) [hit, tin.va, tin.a] = [Math.abs(tin.va), -tin.va * 0.5, Math.min(28.6, Math.max(8, tin.a))];
    if (Math.abs(tin.b) > 4.1) [hit, tin.vb, tin.b] = [Math.abs(tin.vb), -tin.vb * 0.5, Math.sign(tin.b) * 4.1];
    const speed = Math.hypot(tin.va, tin.vb);
    if (hit > 0.35 || kicked || (was < 0.25 && speed >= 0.25 && tin.rest <= 0)) {
      noises.push({ name: 'place/can', x, z, close: 5, gain: Math.min(0.5, 0.18 + hit * 0.25 + (kicked ? 0.2 : 0)) });
      tin.rest = 3;
    }
    tin.rest -= dt;
    if (speed > 0.05) tin.turn += Math.sin(Math.atan2(tin.va, tin.vb) - tin.turn) * dt * 3;
    tin.roll += (speed * dt) / 0.05;
    const [cx, cz] = quay(tin.a, tin.b);
    can.position.set(cx, deck + 0.055, cz);
    can.rotation.set(0, seaward + tin.turn, 0);
    can.rotateX(tin.roll);
  }
  // Gulls break mussels by letting go of them over something hard
  const shell = wornMesh([piece(new THREE.OctahedronGeometry(1, 1).scale(0.06, 0.03, 0.035), PLAIN, '#3a4152')], world.land);
  const halves = [0, 1].map(() => wornMesh([piece(new THREE.OctahedronGeometry(1, 1).scale(0.055, 0.012, 0.035), PLAIN, '#3a4152'), piece(new THREE.OctahedronGeometry(1, 1).scale(0.045, 0.012, 0.028).translate(0, 0.006, 0), PLAIN, '#dfe3ea')], world.land));
  scene.add(shell, ...halves);
  shell.visible = halves[0].visible = halves[1].visible = false;
  const fall = { wait: 14, y: 0, v: 0, bounced: 0, by: null };
  function drop(dt, player, cast) {
    if (fall.by) {
      fall.v -= 9.8 * dt;
      fall.y += fall.v * dt;
      if (fall.y < deck + 0.03 && fall.v < 0) {
        const { x, z } = shell.position;
        noises.push({ name: 'place/shell', x, z, close: 12, gain: fall.bounced ? 0.2 : 0.45 });
        fall.y = deck + 0.03;
        fall.v *= -0.32;
        if (fall.bounced++) {
          fall.by = null;
          shell.visible = false;
          halves.forEach((h, i) => {
            h.visible = true;
            h.position.set(x + (i ? 0.12 : -0.1), deck + 0.015, z + (i ? 0.05 : -0.04));
            h.rotation.y = i * 2;
          });
        }
      }
      shell.position.y = fall.y;
      shell.rotation.x += dt * 9;
      return;
    }
    if ((fall.wait -= dt) > 0) return;
    fall.wait = 3;
    if (Math.hypot(player.x - end.x - out.x * 16, player.z - end.z - out.z * 16) > 45) return;
    const gull = cast.find((c) => {
      if (!c.flying || !c.frame.startsWith('goeland') || c.y < deck + 5) return false;
      const [a, b] = [(c.x - end.x) * out.x + (c.z - end.z) * out.z, (c.x - end.x) * out.z - (c.z - end.z) * out.x];
      return a > 8 && a < 28 && Math.abs(b) < 3.8;
    });
    if (!gull) return;
    Object.assign(fall, { by: gull, y: gull.y - 0.2, v: 0, bounced: 0, wait: 45 + Math.random() * 60 });
    shell.position.set(gull.x, fall.y, gull.z);
    shell.visible = true;
  }

  /* ---------- The path to the small light: nobody has ever driven it ---------- */
  const trail = [[583.4, 517.2], [582, 519.4], [574.5, 526], [570, 534], [568.2, 542], [568, 550], [568, 558], [570.2, 566], [574.3, 574], [577.2, 581], [579, 584.8]].map((q) => fromMap(...q));
  for (let i = 1; i < trail.length; i++) world.tread(...trail[i], { x: trail[i - 1][0], z: trail[i - 1][1] });
  const paces = ([x0, z0], [x1, z1], step) => {
    const n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / step);
    return Array.from({ length: n }, (_, k) => [x0 + ((x1 - x0) * (k + 0.5)) / n, z0 + ((z1 - z0) * (k + 0.5)) / n]);
  };
  // A post with a white head every forty steps, for coming back in the mist
  trail.slice(1).forEach((to, i) => {
    const [nx, nz] = [-(to[1] - trail[i][1]), to[0] - trail[i][0]];
    const long = Math.hypot(nx, nz);
    for (const [x, z] of paces(trail[i], to, 32)) {
      const [px, pz] = [x + (nx / long) * 1.7, z + (nz / long) * 1.7];
      if (world.queryRoad(px, pz).dist > 6 && !world.blockedBy(px, pz, 0.6)) put([...left.post(1.05), piece(box(0.135, 0.2, 0.125).translate(0, 0.98, 0), PLAIN, '#efe9da')], px, pz, rand() * 6, { level: true });
    }
  });
  const sign = beside(584, 516, 5.4, 2);
  const foot = footSign();
  foot.position.set(sign.x, height(sign.x, sign.z), sign.z);
  foot.rotation.y = sign.turn;
  scene.add(foot);
  solid(sign.x, sign.z, 0.6);
  world.mow(sign.x, sign.z, 2.4);
  mark('sentier', sign.x - Math.sin(sign.turn) * 0.8, sign.z - Math.cos(sign.turn) * 0.8, 1.8);
  // In front of Rhona's, a crate on legs
  const gate = beside(591, 516, 5.2, 0);
  const [ex, ez] = from(gate, 3.6, 0);
  const ey = height(ex, ez);
  const stand = eggStand((x, z) => height(...from({ x: ex, z: ez, turn: gate.turn }, x, z)) - ey);
  stand.position.set(ex, ey, ez);
  stand.rotation.y = gate.turn;
  scene.add(stand);
  boxed(ex, ez, gate.turn, 1.3, 0.6);
  world.mow(ex, ez, 2.2);
  mark('oeufs', ...from({ x: ex, z: ez, turn: gate.turn }, 0, -0.95), 1.6);
  // Planks where it meets the burn
  const wet = world.burns.flat().reduce((best, p) => {
    const far = trail.slice(1).reduce((m, to, i) => {
      const [a, b] = [trail[i], to];
      const t = Math.min(1, Math.max(0, ((p.x - a[0]) * (b[0] - a[0]) + (p.z - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)));
      const d = Math.hypot(p.x - a[0] - (b[0] - a[0]) * t, p.z - a[1] - (b[1] - a[1]) * t);
      return d < m.d ? { d, turn: Math.atan2(b[0] - a[0], b[1] - a[1]) } : m;
    }, { d: Infinity });
    return far.d < best.d ? { ...far, p } : best;
  }, { d: Infinity });
  const over = { x: wet.p.x, z: wet.p.z, turn: wet.turn };
  const bank = Math.max(...[-2.1, 2.1].map((b) => height(...from(over, 0, b))));
  put([...[-0.2, 0.2].map((x) => piece(box(0.36, 0.09, 4.6).translate(x, 0, 0), WOOD, '#94897f', { warm: rand() })), ...[-1.9, 1.9].map((z) => piece(box(1.0, 0.16, 0.2).translate(0, -0.12, z), WOOD, '#7d7069')), piece(box(0.6, 0.025, 1.0).translate(0, 0.055, 0.2), PLAIN, '#8a6a45'), piece(box(0.42, 0.004, 0.09).translate(0, 0.07, 0.2), PLAIN, '#3a3038')], over.x, over.z, over.turn, { level: true, y: bank + 0.09 });
  world.raise({ x: over.x, z: over.z, turn: over.turn, w: 0.76 + 0.3, d: 4.6, y: bank + 0.135 });
  mark('passerelle', over.x, over.z, 1.4, bank);
  const spit = trail.at(-1);
  const point = { x: spit[0] + 4, z: spit[1] + 3.6 };
  const tower = beacon();
  tower.position.set(point.x, height(point.x, point.z) + 0.1, point.z);
  tower.rotation.y = Math.atan2(point.x - spit[0], point.z - spit[1]);
  const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  spark.position.copy(tower.position).y += 5.44;
  scene.add(tower, spark);
  solid(point.x, point.z, 1.4);
  world.mow(point.x, point.z, 5);
  mark('veilleuse', ...from({ ...point, turn: tower.rotation.y }, 0, -1.9), 2.2);

  /* ---------- Red cupboards by the road ---------- */
  const huts = {};
  for (const [id, u, v, off, along] of [['portail', 596, 513, 4.7, 0], ['lande', 505, 364, 5, 0], ['bois', 691, 292, 5, 0]]) {
    const s = beside(u, v, off, along);
    const [c, k] = [Math.cos(s.turn), Math.sin(s.turn)];
    const y = height(s.x, s.z);
    const hut = cakeHut((x, z) => height(s.x + x * c + z * k, s.z - x * k + z * c) - y);
    hut.position.set(s.x, y, s.z);
    hut.rotation.y = s.turn;
    scene.add(hut);
    boxed(s.x, s.z, s.turn, 1.3, 0.75);
    world.mow(s.x, s.z, 2.6);
    busy.push([s.x, s.z]);
    const [x, z] = from(s, 0, -1.15);
    world.bare(x, z, 1.3, 0.7);
    huts[id] = { position: new THREE.Vector3(x, height(x, z), z), lift: 2.35, door: hut.userData.door, open: false, ajar: 0.12 };
  }

  function update(dt, elapsed, player, cast) {
    for (const h of Object.values(huts)) {
      if (h.open && Math.hypot(player.x - h.position.x, player.z - h.position.z) > 5) h.open = false;
      h.ajar += ((h.open ? 1.9 : 0.12) - h.ajar) * Math.min(1, dt * 5);
      h.door.rotation.y = h.ajar;
    }
    // One second in six
    const shine = elapsed % 6 < 1 ? Math.sin((elapsed % 6) * Math.PI) ** 0.5 : 0;
    tower.userData.lamp.material.color.setRGB(0.16 + 0.95 * shine, 0.17 + 0.85 * shine, 0.2 + 0.55 * shine);
    spark.material.opacity = shine * (0.55 + 0.45 * night.value);
    spark.scale.setScalar(2.5 + 9 * night.value);
    const near = Math.hypot(player.x - end.x, player.z - end.z) < 160;
    if (near && !calm) {
      tumble(dt, player);
      drop(dt, player, cast);
    }
    flagMesh.rotation.y = 0.4 + Math.sin(elapsed * 7) * 0.12 * (0.3 + wind.uWind.value) + Math.sin(elapsed * 1.7) * 0.1 - 0.35;
    boats.forEach((m, i) => {
      m.position.y = m.userData.y + Math.sin(elapsed * 1.6 + i * 2) * 0.012;
      m.rotation.set(Math.sin(elapsed * 1.1 + i) * 0.08, i * 1.3 + Math.sin(elapsed * 0.4 + i) * 0.4, 0);
    });
    // Three short ones: it is all she remembers
    const beat = elapsed % 3.4;
    glow.visible = lost.torche.mesh.visible;
    glow.material.opacity = (beat < 1.35 && beat % 0.45 < 0.22 ? 0.95 : 0.16) + 0.05 * Math.sin(elapsed * 2.3);
    glow.scale.setScalar(1.5 + 0.12 * Math.sin(elapsed * 1.3));
  }
  // Who was here before you: birds everywhere, a child on her way to work, a man and his dog
  function prints(tracks) {
    const road = world.roadSamples.reduce((best, p) => (Math.hypot(p.x - den.x, p.z - den.z) < Math.hypot(best.x - den.x, best.z - den.z) ? p : best));
    tracks.trail([[road.x, road.z], [(road.x + den.x) / 2 + 4, (road.z + den.z) / 2 - 3], from(den, 0, -0.9)], BOOT, { gait: 0.36, apart: 0.055, scale: 0.74, strength: 0.42 });
    tracks.trail([from(den, 0, -0.9), from(den, 1.5, -9), from(den, 5, -19), from(den, 2, -30)], BOOT, { gait: 0.4, apart: 0.055, scale: 0.74, strength: 0.9 });
    const [sx, sz] = fromMap(380, 282.5);
    const walk = Array.from({ length: 14 }, (_, k) => settle(sx - 55 + k * 9, sz + Math.sin(k * 0.8) * 3, (y, x, z) => y > 0.75 && y < 1.35 && world.coverAt(x, z).sand > 0.4, 40));
    tracks.trail(walk, BOOT, { gait: 0.72, apart: 0.1, scale: 1.05, strength: 0.75 });
    tracks.trail(walk.map(([x, z], k) => [x + Math.sin(k * 1.9) * 2.6, z + Math.cos(k * 1.3) * 2.2]), PAW, { gait: 0.26, apart: 0.07, strength: 0.8 });
    for (const [u, v, n] of [[384, 283, 9], [846, 420, 5]]) {
      for (let k = 0; k < n; k++) {
        let [x, z] = find(u + (rand() - 0.5) * 26, v + (rand() - 0.5) * 10, 0.5, 1.5, 40);
        let way = rand() * 6.28;
        const line = Array.from({ length: 6 }, () => [(x += Math.cos((way += (rand() - 0.5) * 1.3)) * 0.7), (z += Math.sin(way) * 0.7)]);
        tracks.trail(line, BIRD, { gait: 0.15, apart: 0.035, scale: 1.1 });
      }
    }
  }
  return { looks, lost, huts, noises, den, prints, update };
}

function halo() {
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,196,110,0.95)');
  g.addColorStop(0.35, 'rgba(255,160,70,0.32)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
