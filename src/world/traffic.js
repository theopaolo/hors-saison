import * as THREE from 'three';
import { artTexture, softBox, wind } from './paint.js';
import { clamp, lerp } from './noise.js';
import { bodywork, cutout, kit, lofted, tyre } from '../vehicle/shell.js';

// Local -Z is forward, like the library
const BODY = [
  [-2.16, 0.62, 0.48, 0.92, 0.16],
  [-2.13, 0.74, 0.4, 1.0, 0.16],
  [-2.0, 0.83, 0.36, 1.08, 0.15],
  [-1.5, 0.88, 0.35, 1.2, 0.12],
  [-1.32, 0.89, 0.35, 1.3, 0.1],
  [-0.98, 0.9, 0.35, 1.82, 0.18],
  [-0.84, 0.91, 0.35, 1.93, 0.22],
  [-0.5, 0.92, 0.35, 1.99, 0.24],
  [0.6, 0.92, 0.35, 2.02, 0.24],
  [1.9, 0.91, 0.35, 1.99, 0.24],
  [2.06, 0.87, 0.36, 1.94, 0.23],
  [2.12, 0.8, 0.4, 1.86, 0.2],
];

// The postman goes round the island the other way. He tucks into passing places, blinks his lamps and lifts two fingers.
export function createLocalTraffic(scene, world) {
  const vanGroup = new THREE.Group();
  const bulbNormalMat = new THREE.MeshBasicMaterial({ map: artTexture('van-phare'), alphaTest: 0.5, color: '#f2dcae' });
  const bulbFlashMat = new THREE.MeshBasicMaterial({ color: '#fffbea' });

  const shell = new THREE.Mesh(lofted(BODY), bodywork({ map: artTexture('van-poste'), alphaTest: 0.5 }));
  shell.castShadow = shell.receiveShadow = true;
  const trim = kit().add(softBox(1.5, 0.3, 3.9, 0.08), '#1f1d23', [0, 0.46, 0]).add(softBox(1.7, 0.14, 0.14, 0.06), '#2c2a30', [0, 0.42, -2.18]).add(softBox(1.7, 0.14, 0.14, 0.06), '#2c2a30', [0, 0.42, 2.14]);
  for (const s of [-1, 1]) trim.add(softBox(0.12, 0.16, 0.05, 0.02), '#2c2a30', [s * 1.0, 1.36, -1.12]).add(softBox(0.1, 0.24, 0.04, 0.015), '#8a3a2c', [s * 0.78, 0.9, 2.12]);
  vanGroup.add(shell, trim.mesh());

  const fingers = cutout('van-doigts', 0.13);
  fingers.position.set(0.52, 1.2, -1.32);
  fingers.rotation.y = Math.PI;
  vanGroup.add(fingers);

  const wheelMeshes = [];
  for (const [wx, wz] of [
    [-0.8, -1.32],
    [0.8, -1.32],
    [-0.8, 1.3],
    [0.8, 1.3],
  ]) {
    const w = kit().add(tyre(0.36), '#2c2b32').add(new THREE.CylinderGeometry(0.19, 0.2, 0.2, 16), '#8f8c84', [0, 0, 0], [0, 0, Math.PI / 2]).mesh();
    w.position.set(wx, 0.36, wz);
    vanGroup.add(w);
    wheelMeshes.push(w);
  }

  // Headlights, they flash twice when passing
  const bulbs = [];
  const headLight = new THREE.PointLight('#ffe2a2', 0, 26, 1.8);
  headLight.position.set(0, 1.1, -5); // well ahead, so it lights the road and not the bonnet
  vanGroup.add(headLight);
  for (const hx of [-0.6, 0.6]) {
    const b = new THREE.Mesh(new THREE.CircleGeometry(0.115, 24), bulbNormalMat);
    b.position.set(hx, 0.83, -2.18);
    b.rotation.set(0.1, Math.PI, 0);
    vanGroup.add(b);
    bulbs.push(b);
  }

  scene.add(vanGroup);

  const route = world.loop;
  const tangents = route.map((p, i) => new THREE.Vector3().subVectors(route[(i + 1) % route.length], route[(i - 1 + route.length) % route.length]).normalize());
  const rights = tangents.map((t) => new THREE.Vector3(-t.z, 0, t.x).normalize());
  const totalRoadLen = route.reduce((sum, p, i) => sum + p.distanceTo(route[(i + 1) % route.length]), 0);
  const basePos = new THREE.Vector3();
  const fwd = new THREE.Vector3();
  const state = {
    t: 0.12, // up by the wood, coming down towards the village
    speed: 9, // about 32 km/h
    lateralOffset: 0,
    targetLateral: 0,
    flashTimer: 0,
    waveCooldown: 0,
    wheelSpin: 0,
    yaw: 0,
    position: new THREE.Vector3(),
  };

  // walker: you, on foot, or null. flock: the sheep
  function update(dt, carState, darkness, callbacks, walker = null, flock = []) {
    if (state.waveCooldown > 0) state.waveCooldown -= dt;
    if (state.flashTimer > 0) state.flashTimer -= dt;

    const sampleCount = route.length;
    const idxFloat = ((state.t % 1) + 1) % 1 * sampleCount;
    const idx = Math.floor(idxFloat) % sampleCount;
    const nextIdx = (idx + 1) % sampleCount;
    const frac = idxFloat - Math.floor(idxFloat);

    basePos.lerpVectors(route[idx], route[nextIdx], frac);
    // Travelling counter-clockwise (-t), so forward is -tangent
    fwd.copy(tangents[idx]).negate();
    const roadRight = rights[idx];

    // Check distance & interaction with the library van
    const distToPlayer = Math.hypot(basePos.x - carState.position.x, basePos.z - carState.position.z);
    const playerRq = world.queryRoad(carState.position.x, carState.position.z);
    // Out of his way with all its length: parked across the road, it needs more room
    const across = Math.abs(Math.sin(carState.yaw) * fwd.z - Math.cos(carState.yaw) * fwd.x);
    const enough = Math.max(1.35, 1.2 + 2.6 * across);
    const playerPulledOver = Math.abs(playerRq.lateral) > enough || playerRq.dist > Math.max(3.1, enough);

    if (distToPlayer < 75 && callbacks.onSpotted) {
      callbacks.onSpotted();
    }

    // Check if van is near a Passing Place it can politely tuck into
    let nearestPPDist = 999;
    for (const i of world.passingPlaces) {
      const d = Math.hypot(basePos.x - world.roadSamples[i].x, basePos.z - world.roadSamples[i].z);
      if (d < nearestPPDist) nearestPPDist = d;
    }

    let targetSpeed = 9;
    state.targetLateral = 0;

    if (distToPlayer < 48) {
      if (playerPulledOver) {
        // Player yielded nicely in a Passing Place or verge! Slow gently, glide past & wave!
        targetSpeed = 4.6;
        state.targetLateral = playerRq.lateral > 0 ? -0.95 : 1.05;
        if (distToPlayer < 16 && state.waveCooldown <= 0) {
          state.flashTimer = 1.1;
          state.waveCooldown = 32;
          if (callbacks.onFriendlyPass) callbacks.onFriendlyPass();
        }
      } else if (nearestPPDist < 18 && distToPlayer > 11) {
        // Van politely tucks into the Passing Place pocket and waits for player!
        targetSpeed = distToPlayer < 26 ? 0.0 : 2.6;
        state.targetLateral = 2.45;
      } else if (distToPlayer < 14) {
        // Respectful stop & slight edge onto verge so nobody collides
        targetSpeed = 0.0;
        state.targetLateral = 1.95;
      } else {
        targetSpeed = 3.2;
        state.targetLateral = 1.55;
      }
    }

    // He stops for somebody on the road, and creeps up on sheep until they have moved
    const inFront = ({ x, z }, far) => {
      const [dx, dz] = [x - state.position.x, z - state.position.z];
      const ahead = dx * fwd.x + dz * fwd.z;
      return ahead > 0 && ahead < far && Math.abs(dx * fwd.z - dz * fwd.x) < 1.6;
    };
    if (walker && inFront(walker, 10)) targetSpeed = 0;
    else if (flock.some((sh) => inFront(sh, 9))) targetSpeed = Math.min(targetSpeed, 1.2);

    // Advance smoothly along road spline
    state.speed = lerp(state.speed, targetSpeed, clamp(dt * 3.2, 0, 1));
    state.lateralOffset = lerp(state.lateralOffset, state.targetLateral, clamp(dt * 2.8, 0, 1));
    state.t = (state.t - (state.speed * dt) / totalRoadLen + 1) % 1;

    const wx = basePos.x + roadRight.x * state.lateralOffset;
    const wz = basePos.z + roadRight.z * state.lateralOffset;
    const wy = world.getTerrainHeight(wx, wz) + (Math.abs(state.lateralOffset) < 2.2 ? 0.06 : 0.0);

    state.position.set(wx, wy, wz);
    vanGroup.position.copy(state.position);

    const yaw = (state.yaw = Math.atan2(-fwd.x, -fwd.z));
    const hAhead = world.getTerrainHeight(wx + fwd.x * 1.6, wz + fwd.z * 1.6);
    const hBehind = world.getTerrainHeight(wx - fwd.x * 1.6, wz - fwd.z * 1.6);
    const pitch = Math.atan2(hAhead - hBehind, 3.2);
    vanGroup.rotation.order = 'YXZ';
    vanGroup.rotation.set(pitch, yaw, 0);
    wind.uVans.value[1].set(wx, wz, Math.sin(yaw) / 0.87, Math.cos(yaw) / 0.87);

    // Wheel spin
    state.wheelSpin += (state.speed / 0.36) * dt;
    for (const w of wheelMeshes) {
      w.rotation.x = -state.wheelSpin;
    }

    // Polite two-blink headlight flash greeting!
    const flashing = state.flashTimer > 0.78 || (state.flashTimer > 0.18 && state.flashTimer < 0.5);
    for (const b of bulbs) {
      b.material = flashing ? bulbFlashMat : bulbNormalMat;
    }
    // Two fingers off the wheel, for as long as the greeting lasts
    fingers.position.y = lerp(fingers.position.y, state.waveCooldown > 29.5 ? 1.56 : 1.2, clamp(dt * 9, 0, 1));
    fingers.visible = fingers.position.y > 1.24;
    headLight.intensity = flashing ? 28 : 4 + darkness * 18;
  }

  return {
    state,
    root: vanGroup,
    answer({ position, yaw }) {
      const dx = state.position.x - position.x;
      const dz = state.position.z - position.z;
      const d = Math.hypot(dx, dz);
      if (d > 48 || dx * Math.sin(yaw) + dz * Math.cos(yaw) > -d * 0.55 || dx * fwd.x + dz * fwd.z > 3) return;
      if (state.waveCooldown < 29.5) state.flashTimer = 1.1;
      state.waveCooldown = 34;
    },
    update,
  };
}
