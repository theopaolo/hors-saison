import * as THREE from 'three';
import { clamp, lerp, seededRandom } from './noise.js';
import { ROAD_HALF_WIDTH } from './island.js';
import { createCutout, wind } from './paint.js';
import { actor, calm, film, oneOf, play, shoot, SHOT } from './acting.js';

const act = (cues) => film('mouton', cues);
const GRAZE = [
  act('broute 9, broute-2 2, broute 2, broute-2 2, broute 5, broute-3 4, broute 3, broute-2 2, broute 7'),
  act('broute 5, broute-3 3, broute 3, broute-pas 3, broute-pas-2 3, broute 12, broute-2 2, broute 2, broute-2 2, broute 6'),
  act('broute 4, broute-pas 3, broute-pas-2 4, broute-pas 3, broute-pas-2 3, broute 14'),
  act('broute 8, releve 2, . 5, mache 3, . 3, mache 3, . 3, mache 3, . 9, oreille 1, oreille-2 1, . 16, releve 2, broute 12'),
];
const STAND = [act('. 26, oreille 1, oreille-2 1, . 14'), act('. 6, mache 3, . 3, mache 3, . 3, mache 3, . 3, mache 3, . 18'), act('. 40')];
const LOOK = [act('regarde 30, regarde-2 3, regarde 3, regarde-2 3, regarde 3, regarde-2 3, regarde 20'), act('regarde 44')];
const FRONT = [act('face 30, face-2 3, face 3, face-2 3, face 3, face-2 3, face 24'), act('face 22, face-3 2, face 30')];
const REST = [act('couche 24, couche-2 3, couche 3, couche-2 3, couche 3, couche-2 3, couche 26'), act('couche 30, couche-3 34, couche 8'), act('couche 18, couche-3 1, couche 1, couche-3 1, couche 30')];
const SHAKE = act('. 3, broute-3 3, secoue 1, secoue-2 1, secoue 1, secoue-2 1, secoue 1, secoue-2 1, secoue 2, oreille-2 2, . 12, releve 2');
// How they get from one posture to another. Down at the front first, up at the back first.
const CHANGE = {
  'down>up': act('broute-3 2, releve 2, . 1'), 'up>down': act('. 1, releve 2, broute 2'),
  'up>lie': act('releve 6, . 3, genoux 5, genoux-2 3, couche 4'), 'lie>up': act('couche-2 3, genoux-2 3, genoux 6, . 4, oreille-2 1, . 5'),
};
// One turn round the animal in eight views: side, three quarters, front, three quarters, other side, and on by the back
const SIDE = [0, 4];
const WALKING = [0, 2, 4, 6];
const LOOKING = [0, 1, 2, 3, 4];
const VIEWS = ['', '-quart', '-face', '-quart', '', '-quart-dos', '-dos', '-quart-dos'].map((v) => `mouton${v}`);
const FACES_LEFT = [false, false, false, true, true, true, false, false];
const STRIDE = 0.5; // length of one turn of the feet, for a sheep one metre high: STRIDE over the height of the drawing, in animals.py
const ROOM = 1.8; // metres they keep from the middle line of the van, wool included
const FAR = 450; // metres. Beyond, they are two pixels and stay home.

// Scottish Blackface flocks. They graze the hills, stand on the road, and leave it when it suits them.
export function createSheepFlocks(scene, world) {
  const rand = seededRandom(4277);

  const thinking = () => 2.5 + rand() * 6;
  const sheepList = [];

  // Where the flocks live, in map units, and how likely each sheep is to stand on the tarmac
  const flockDefs = [
    { map: [828, 393], count: 4, onRoadChance: 0.7, spread: 9 },
    { map: [745, 357], count: 5, onRoadChance: 0.3, spread: 26 },
    { map: [536, 440], count: 7, onRoadChance: 0.35, spread: 24 },
    { map: [590, 505], count: 5, onRoadChance: 0.5, spread: 14 },
    { map: [600, 372], count: 4, onRoadChance: 0.5, spread: 16 },
    { map: [430, 297], count: 7, onRoadChance: 0.3, spread: 30 },
    { map: [330, 330], count: 5, onRoadChance: 0.5, spread: 18 },
    { map: [250, 324], count: 5, onRoadChance: 0.6, spread: 14 },
  ];

  const flocks = [];
  for (const def of flockDefs) {
    const sampleIdx = world.roadNear(...def.map);
    const center = world.roadSamples[sampleIdx];
    const right = world.roadNormalsXZ[sampleIdx];
    const tang = world.roadTangents[sampleIdx];

    const flock = { center, right, awake: false, rested: 20 + rand() * 60, file: [], sheep: [] };
    flocks.push(flock);
    for (let i = 0; i < def.count; i++) {
      const putOnRoad = rand() < def.onRoadChance;
      const along = (rand() - 0.5) * def.spread;
      const across = putOnRoad
        ? (rand() - 0.5) * (ROAD_HALF_WIDTH * 1.35)
        : (rand() > 0.5 ? 1 : -1) * (ROAD_HALF_WIDTH + 2.6 + rand() * 12);

      const x = center.x + tang.x * along + right.x * across;
      const z = center.z + tang.z * along + right.z * across;
      const y = world.getTerrainHeight(x, z);
      if (y < 2.2) continue;

      const tall = 1.15 + rand() * 0.3;
      const mesh = createCutout('mouton', tall);
      // Its own fleece and girth, the mark of its flock: FLEECE in paint.js. Not from rand(), which places the others.
      const own = (sheepList.length * 0.618) % 1;
      mesh.userData.own = (flocks.length - 1 + 0.02 + own * 0.96) / 8;
      mesh.userData.wide = 0.93 + ((own * 5.7) % 1) * 0.14;
      const yaw = rand() * Math.PI * 2;
      scene.add(mesh);

      sheepList.push({
        ...actor(),
        mesh,
        tall,
        flock,
        posture: 'down', // 'down' in the grass, 'up', 'lie'
        next: null, // the posture on its way
        view: rand() < 0.5 ? 0 : 4,
        turning: 0, // time left before the next of the eight views
        shake: Infinity, // seconds before it shakes the rain off
        frame: '',
        x,
        y,
        z,
        homeX: x,
        homeZ: z,
        yaw,
        targetYaw: yaw,
        speed: 0,
        mode: 'graze', // 'graze' | 'stare' | 'yield' | 'wander' | 'lie' | 'cross' | 'aside'
        timer: 1 + rand() * 4,
        patience: thinking(), // how long it looks at you before it remembers another place
        walkPhase: rand(), // turns of the feet
        goal: { x: 0, z: 0 },
        wait: 0,
      });
      flock.sheep.push(sheepList.at(-1));
    }
  }

  const ahead = new THREE.Vector3();
  const right = new THREE.Vector3();

  // The horn only encourages them. The nearest one you can see lies down. The next one, if it stands on the road, gives you a metre. Everybody else has a look.
  const behind = (sh, from) => ((sh.x - from.x) * ahead.x + (sh.z - from.z) * ahead.z < 0 ? 30 : 0);
  function nudgeWithHorn(carPos) {
    const heard = sheepList
      .map((sh) => [Math.hypot(sh.x - carPos.x, sh.z - carPos.z), sh])
      .filter(([dist]) => dist < 30)
      .sort((a, b) => a[0] + behind(a[1], carPos) - b[0] - behind(b[1], carPos));
    heard.forEach(([, sh], i) => {
      sh.patience = thinking() + 3;
      if (sh.mode === 'lie' || sh.mode === 'cross') return;
      sh.mode = i ? 'stare' : 'lie';
      sh.timer = i ? 3 : 14 + rand() * 8;
      const rq = world.queryRoad(sh.x, sh.z);
      if (i !== 1 || rq.dist > rq.width) return;
      const n = world.roadNormalsXZ[rq.index];
      const side = Math.sign(rq.lateral) || 1;
      sh.goal.x = sh.x + n.x * side * 1.3;
      sh.goal.z = sh.z + n.z * side * 1.3;
      sh.mode = 'aside';
      sh.wait = 1.6; // it would not want to look obedient
      sh.timer = 6;
    });
    return heard[0]?.[1].mode === 'lie';
  }

  // Three or four of a flock go to the other side of the road in single file, just as you come. The last one was not listening.
  function startFile(flock) {
    const ready = flock.sheep.filter((sh) => sh.mode === 'graze' || sh.mode === 'wander' || sh.mode === 'stare');
    if (ready.length < 3) return;
    const { center, right: n } = flock;
    const across = (sh) => (sh.x - center.x) * n.x + (sh.z - center.z) * n.z;
    const side = Math.sign(ready.reduce((sum, sh) => sum + across(sh), 0)) || 1;
    ready.sort((a, b) => Math.abs(across(a) - side * 5) - Math.abs(across(b) - side * 5));
    flock.file = ready.slice(0, 4);
    flock.file.forEach((sh, k) => {
      sh.mode = 'cross';
      sh.timer = 45; // then it forgets where it was going
      sh.leg = 0; // 0 to the edge of the road, 1 over it
      sh.wait = 0.3 + k * 0.7;
      sh.goal.x = center.x + n.x * side * (ROAD_HALF_WIDTH + 1.6);
      sh.goal.z = center.z + n.z * side * (ROAD_HALF_WIDTH + 1.6);
      sh.over = { x: center.x - n.x * side * (ROAD_HALF_WIDTH + 7 - k * 1.5), z: center.z - n.z * side * (ROAD_HALF_WIDTH + 7 - k * 1.5) };
    });
  }

  // Where a sheep in the file goes now. The road is only entered once the one before is well on its way.
  function follow(sh, dt) {
    const { file } = sh.flock;
    const k = file.indexOf(sh);
    if ((sh.wait -= dt) > 0) return 0;
    const far = Math.hypot(sh.goal.x - sh.x, sh.goal.z - sh.z);
    if (far < (sh.leg ? 0.5 : 1.1 + k * 0.9)) {
      if (sh.leg) {
        sh.mode = 'graze';
        sh.timer = 6 + Math.random() * 6;
        [sh.homeX, sh.homeZ] = [sh.x, sh.z];
        if (k === file.length - 1) sh.flock.rested = 90 + Math.random() * 90;
        return 0;
      }
      const before = file[k - 1];
      if (before && !(before.leg && Math.hypot(before.x - sh.goal.x, before.z - sh.goal.z) > 1.9)) return 0;
      sh.leg = 1;
      sh.late = k === file.length - 1;
      if (sh.late) sh.wait = 3.4;
      [sh.goal.x, sh.goal.z] = [sh.over.x, sh.over.z];
      return 0;
    }
    sh.targetYaw = Math.atan2(sh.x - sh.goal.x, sh.z - sh.goal.z);
    return sh.leg && sh.late ? 1.7 : 0.85;
  }

  // Which of the eight views comes closest to the way it stands, seen from here. held: the one it has now, which is kept as long as it will do.
  function viewOf(sh, camera, allowed) {
    const hx = -Math.sin(sh.yaw);
    const hz = -Math.cos(sh.yaw);
    const dx = camera.position.x - sh.x;
    const dz = camera.position.z - sh.z;
    const angle = Math.atan2(hx * dx + hz * dz, (hx * right.x + hz * right.z) * Math.hypot(dx, dz));
    let best = sh.view;
    let least = Infinity;
    for (const v of allowed) {
      const off = Math.abs(Math.atan2(Math.sin(angle - v * (Math.PI / 4)), Math.cos(angle - v * (Math.PI / 4)))) - (v === sh.view ? 0.3 : 0);
      if (off < least) {
        best = v;
        least = off;
      }
    }
    return best;
  }

  // The drawing, and where it stands. It only moves when the drawing changes, so a hoof on the ground stays on it.
  function draw(sh, dt, camera) {
    const walking = sh.speed > 0.12;
    const want = sh.mode === 'lie' ? 'lie' : sh.mode === 'graze' ? 'down' : 'up';
    const settled = sh.posture === want && !sh.next;
    const view = viewOf(sh, camera, !settled || want !== 'up' || sh.shake < 0 ? SIDE : walking ? WALKING : LOOKING);
    if (view !== sh.view && (sh.turning -= dt) <= 0) {
      const way = (view - sh.view + 8) % 8;
      sh.view = (sh.view + (way < 4 || (way === 4 && sh.view === 0) ? 1 : 7)) % 8; // by the front, if it is all the same
      sh.turning = SHOT * 1.5;
    }
    const side = sh.view % 4 === 0;
    let frame = VIEWS[sh.view];
    let flip = FACES_LEFT[sh.view];
    if (view !== sh.view) {
      if (!sh.next) sh.film = null; // on its way round
    } else if (!settled) {
      if (!sh.next) play(sh, CHANGE[`${sh.posture}>${(sh.next = sh.posture === 'up' ? want : 'up')}`]);
      frame = shoot(sh, dt);
      if (sh.done) [sh.posture, sh.next, sh.film] = [sh.next, null, null];
    } else if (walking && want === 'up') {
      // Eight drawings for one turn of the feet, every other one when it hurries
      const k = Math.floor(sh.walkPhase * 8) % 8;
      const step = sh.speed > 1.05 ? k & 6 : k;
      if (side) frame = step ? `mouton-marche-${step + 1}` : 'mouton-marche';
      else if (step % 4 > 1) {
        frame += '-marche';
        flip = step > 3;
      }
      sh.film = null;
    } else {
      if (!sh.film || sh.done || sh.shake < 0 || (sh.looks !== (sh.mode === 'stare') && want === 'up')) {
        sh.looks = sh.mode === 'stare';
        if (sh.shake < 0) {
          play(sh, SHAKE);
          sh.shake = Infinity;
        } else play(sh, oneOf(want === 'lie' ? REST : want === 'down' ? GRAZE : !side ? FRONT : sh.looks ? LOOK : STAND));
        if (calm) sh.left = Infinity;
      }
      frame = shoot(sh, dt);
      if (!side && sh.view !== 2) frame = VIEWS[sh.view];
    }
    const moved = frame !== sh.frame;
    if (moved && frame.startsWith('mouton-broute-pas')) {
      sh.x -= Math.sin(sh.yaw) * 0.09;
      sh.z -= Math.cos(sh.yaw) * 0.09;
      sh.y = world.getTerrainHeight(sh.x, sh.z);
    }
    if (moved || !walking) sh.mesh.position.set(sh.x, sh.y - 0.03, sh.z);
    sh.frame = frame;
    sh.mesh.show(frame, flip);
  }

  // Which way leads away from the nearest van, and how far off it is
  const offVan = (vans, x, z) => vans.map((van) => offOne(van, x, z)).reduce((a, b) => (b.d < a.d ? b : a));
  function offOne({ position, yaw }, x, z) {
    const [dx, dz] = [x - position.x, z - position.z];
    const along = clamp(-dx * Math.sin(yaw) - dz * Math.cos(yaw), -1.5, 1.5);
    const [ox, oz] = [dx + Math.sin(yaw) * along, dz + Math.cos(yaw) * along];
    const d = Math.hypot(ox, oz) || 0.01;
    return { d, x: ox / d, z: oz / d };
  }

  // A wall, a gate, a rock in its way. It may still walk off one it stands against.
  const wall = (sh, x, z) => world.blockedBy(x, z, 0.45, (s) => world.offSolid(s, x, z) < world.offSolid(s, sh.x, sh.z));

  let wet = 0;
  // carPos: where you are, in the van or on foot. vans: yours and the postman's, { position, yaw }
  function update(dt, carPos, camera, onNearRoadSheep, vans) {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    camera.getWorldDirection(ahead);
    let closeToRoadSheep = false;
    const dries = wet > 0.5 && wind.uWet.value <= 0.5;
    wet = wind.uWet.value;

    for (const flock of flocks) {
      const dist = Math.hypot(flock.center.x - carPos.x, flock.center.z - carPos.z);
      flock.rested -= dt;
      // Heads come up together when you arrive, give or take half a second
      if (dist < 34 && !flock.awake) {
        for (const sh of flock.sheep) if (sh.mode === 'graze' || sh.mode === 'wander') [sh.mode, sh.timer] = ['graze', 0.05 + Math.random() * 0.6, (sh.startled = true)];
      }
      flock.awake = dist < (flock.awake ? 48 : 34);
      if (flock.rested < 0 && !calm && dist > 24 && dist < 58) {
        flock.rested = 60;
        startFile(flock);
      }
    }

    for (const sh of sheepList) {
      const dxCar = sh.x - carPos.x;
      const dzCar = sh.z - carPos.z;
      const distCar = Math.hypot(dxCar, dzCar);
      sh.mesh.visible = distCar < FAR;
      if (!sh.mesh.visible) continue;
      sh.timer -= dt;
      if (dries) sh.shake = Math.random() * 7;
      else if (wet > 0.7 && sh.shake === Infinity) sh.shake = 12 + Math.random() * 60;
      if (sh.mode !== 'lie') sh.shake -= dt;

      const rq = world.queryRoad(sh.x, sh.z);
      const isOnRoad = rq.dist < rq.width + 0.6;

      if (isOnRoad && distCar < 18) {
        closeToRoadSheep = true;
      }

      // They look at you for a while. Then they leave the road on their own account.
      if (distCar > 26) sh.patience = Math.max(sh.patience, 3);
      if (sh.timer > 0 && ((sh.mode === 'cross' && distCar > 3) || sh.mode === 'aside')) {
        // Their minds are made up
      } else if (sh.mode === 'lie' && sh.timer > 0) {
        sh.speed = 0;
      } else if (distCar < 17 && (isOnRoad || distCar < 6)) {
        sh.patience -= dt;
        sh.mode = sh.patience < 0 || distCar < 1.9 ? 'yield' : 'stare';
        sh.timer = 1.2;
      } else if (distCar < 12 && sh.mode !== 'yield') {
        sh.mode = 'stare';
        sh.timer = 1;
      } else if (sh.timer <= 0) {
        const chance = Math.random();
        sh.mode = sh.startled ? 'stare' : calm || chance < 0.64 ? 'graze' : chance < 0.93 ? 'wander' : 'lie';
        sh.timer = sh.startled ? 2.5 + Math.random() * 3 : sh.mode === 'lie' ? 20 + Math.random() * 30 : 5 + Math.random() * 9;
        sh.startled = false;
        if (sh.mode === 'wander') {
          // Drift softly around home pasture
          sh.timer *= 0.4;
          const toHomeX = sh.homeX - sh.x;
          const toHomeZ = sh.homeZ - sh.z;
          const homeDist = Math.hypot(toHomeX, toHomeZ);
          if (homeDist > 18) {
            sh.targetYaw = Math.atan2(-toHomeX, -toHomeZ);
          } else {
            sh.targetYaw = sh.yaw + (Math.random() - 0.5) * 2.2;
          }
        }
      }

      let pace = 0;
      if (sh.mode === 'yield') {
        // Move calmly off the tarmac toward the grassy verge & away from the bumper
        let escapeX = dxCar / (distCar || 1);
        let escapeZ = dzCar / (distCar || 1);

        if (rq.index >= 0 && rq.dist < rq.width + 5) {
          const rNorm = world.roadNormalsXZ[rq.index];
          const side = rq.lateral >= 0 ? 1 : -1;
          escapeX = escapeX * 0.4 + rNorm.x * side * 0.9;
          escapeZ = escapeZ * 0.4 + rNorm.z * side * 0.9;
        }
        sh.targetYaw = Math.atan2(-escapeX, -escapeZ);
        pace = 1.4;
      } else if (sh.mode === 'cross') {
        pace = follow(sh, dt);
      } else if (sh.mode === 'aside') {
        if ((sh.wait -= dt) < 0 && Math.hypot(sh.goal.x - sh.x, sh.goal.z - sh.z) > 0.2) {
          sh.targetYaw = Math.atan2(sh.x - sh.goal.x, sh.z - sh.goal.z);
          pace = 0.55;
        }
      } else if (sh.mode === 'stare') {
        // The head is enough. Only one that turns its back has to come round.
        const facing = Math.sin(sh.yaw) * dxCar + Math.cos(sh.yaw) * dzCar;
        if (facing < -distCar * 0.35) sh.targetYaw = Math.atan2(dxCar, dzCar) + (sh.homeX % 2 > 0 ? 1.2 : -1.2);
      } else if (sh.mode === 'wander') {
        pace = 0.62;
      }
      if (sh.posture !== 'up' || sh.next) pace = 0; // first it has to be on its feet, with its head up
      sh.speed = pace ? lerp(sh.speed, pace, clamp(dt * 3, 0, 1)) : sh.speed > 0.15 ? lerp(sh.speed, 0, clamp(dt * 9, 0, 1)) : 0;

      // Smooth yaw interpolation (shortest arc)
      let diff = sh.targetYaw - sh.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (sh.posture === 'up') sh.yaw += diff * clamp(dt * 4.5, 0, 1);

      // Step forward if dry ground
      if (sh.speed > 0.05) {
        const nx = sh.x - Math.sin(sh.yaw) * sh.speed * dt;
        const nz = sh.z - Math.cos(sh.yaw) * sh.speed * dt;
        const ny = world.getTerrainHeight(nx, nz);
        const off = offVan(vans, sh.x, sh.z).d;
        const next = offVan(vans, nx, nz).d;
        if (next < ROOM && next < off) sh.targetYaw += 0.9 * (sh.homeX % 2 > 0 ? 1 : -1); // round it, not through it
        else if (ny > 2.0 && !wall(sh, nx, nz)) {
          sh.x = nx;
          sh.z = nz;
          sh.y = ny + (world.queryRoad(nx, nz).dist < ROAD_HALF_WIDTH + 0.4 ? 0.06 : 0);
        } else {
          sh.targetYaw += Math.PI * 0.8;
        }
        sh.walkPhase += (sh.speed * dt) / (STRIDE * sh.tall);
      }
      // The van swings round and its side comes closer: it makes room
      const off = offVan(vans, sh.x, sh.z);
      const give = Math.min(ROOM - off.d, dt * 3);
      if (give > 0 && !wall(sh, sh.x + off.x * give, sh.z + off.z * give)) {
        sh.x += off.x * give;
        sh.z += off.z * give;
        sh.y = world.getTerrainHeight(sh.x, sh.z);
      }
      draw(sh, dt, camera);
      if (calm) sh.mesh.scale.y *= 1 + Math.sin(wind.uTime.value * 1.5 + sh.homeX) * 0.008;
    }

    if (closeToRoadSheep && onNearRoadSheep) {
      onNearRoadSheep();
    }
  }

  return {
    sheepList,
    nudgeWithHorn,
    update,
  };
}
