import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../world/noise.js';
import { fromMap } from '../world/island.js';
import { looking } from '../player/hands.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const UP = new THREE.Vector3(0, 1, 0);
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// Places where the picture is composed, along the runs of roads.json, from one map point to another and only in that direction.
// side: radians off the van's back, + is the driver's side. dist, height: metres. x, y: where the van sits in the frame, -1 to 1.
const SHOTS = [
  // Off the pier: the van alone, the first lights of Kilmoran far off
  { run: [0], from: [846, 412], to: [831, 396], side: 0.2, dist: 18.5, height: 2.8, fov: 31, x: -0.38, y: -0.5 },
  // Kilmoran: in between the houses
  { run: [0, 1], from: [811, 375], to: [781, 368], side: 0.24, dist: 13.5, height: 2.4, fov: 36, x: -0.32, y: -0.5 },
  // The wood: trunks up to the top of the frame
  { run: [1], from: [708, 301], to: [700, 262], side: 0.2, dist: 14, height: 1.7, fov: 46, x: -0.26, y: -0.62 },
  // Up to the pass, on its way to the sky
  { run: [2], from: [580, 287], to: [564, 334], side: 0.24, dist: 32, height: 3.8, fov: 30, x: -0.34, y: -0.52 },
  // Below the pass, from the uphill side: the ridge draws back like a curtain, the glen and its loch lie at the van's feet
  { run: [3], from: [570, 351], to: [617, 392], side: -0.45, dist: 38, height: 14, fov: 38, x: -0.34, y: -0.5 },
  // The same road back: up between the poles to the notch, and the mast in it
  { run: [3], from: [620, 397], to: [573, 354], side: 0.14, dist: 36, height: 3.4, fov: 27, x: -0.36, y: -0.62 },
  // One bend further the south of the island opens: the loch, the crofts, the far shore
  { run: [3], from: [614, 390], to: [590, 440], side: 0.14, dist: 29, height: 5.5, fov: 36, x: -0.38, y: -0.6 },
  // The ruin on its ledge, under the wires
  { run: [3, 4], from: [506, 366], to: [479, 339], side: 0.19, dist: 20, height: 1.8, fov: 40, x: -0.38, y: -0.6 },
  // The beach road, from over the wall: the hill, the sea, the stack, and a small van
  { run: [5], from: [447, 296], to: [396, 294], side: -0.55, dist: 42, height: 7, fov: 33, x: 0.38, y: -0.54 },
  // The same road back: the cliff right across the frame
  { run: [5], from: [390, 291], to: [444, 296], side: -0.2, dist: 31, height: 3.2, fov: 27, x: 0.34, y: -0.62 },
  // The stones wait at the end of the road
  { run: [4], from: [462, 279], to: [478, 262], side: 0.28, dist: 25, height: 2.2, fov: 30, x: -0.4, y: -0.5 },
  // Under the cliff: a long lens, the wall takes the sky and the van is small again
  { run: [8], from: [405, 333], to: [470, 336], side: -0.24, dist: 46, height: 4.5, fov: 27, x: 0.32, y: -0.66 },
  // The lighthouse and the skerry
  { run: [6], from: [284, 336], to: [224, 320], side: -0.26, dist: 30, height: 3.4, fov: 25, x: 0.36, y: -0.5 },
  // The crofts: the hill above, a few roofs
  { run: [3], from: [585, 443], to: [546, 437], side: 0.36, dist: 29, height: 2.8, fov: 32, x: -0.36, y: -0.56 },
];
const RAMP = 58; // metres of road to ease in and out, about 4 seconds at full speed

// Two shots. Outside, a long lens on a loose arm, a little high and off to the driver's side. Inside, a head on a neck.
export function createCameraRig(camera, car, world) {
  let mode = 'exterior'; // 'cockpit' | 'exterior'
  let mouseLookYaw = 0;
  let mouseLookPitch = 0;

  // Look around, in either view. In pixels of a mouse.
  function turn(dx, dy) {
    mouseLookYaw -= dx * 0.0045;
    mouseLookPitch = clamp(mouseLookPitch - dy * 0.003, -0.28, 0.42);
    if (mode === 'cockpit') mouseLookYaw = clamp(mouseLookYaw, -2.3, 2.9); // far enough to see the shelves
  }

  let settled = false;
  function settle() {
    mouseLookYaw = mouseLookPitch = 0; // what you dragged on foot is not for here
    settled = false;
  }
  function toggleMode() {
    mode = mode === 'cockpit' ? 'exterior' : 'cockpit';
    settle();
  }

  const getMode = () => mode;

  const lens = (fov) => {
    if (Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  };

  // Each shot gets its stretch of road
  const near = (run, [u, v]) => {
    const [x, z] = fromMap(u, v);
    const off = run.map((id) => Math.hypot(world.roadSamples[id].x - x, world.roadSamples[id].z - z));
    return off.indexOf(Math.min(...off));
  };
  const shots = SHOTS.map((shot) => {
    const run = shot.run.flatMap((r) => world.roadRuns[r]);
    const [a, b] = [near(run, shot.from), near(run, shot.to)];
    const ids = a < b ? run.slice(a, b + 1) : run.slice(b, a + 1).reverse();
    let at = 0;
    const path = ids.map((id, i) => {
      const p = world.roadSamples[id];
      if (i) at += Math.hypot(p.x - world.roadSamples[ids[i - 1]].x, p.z - world.roadSamples[ids[i - 1]].z);
      return { x: p.x, z: p.z, at };
    });
    // Where the road itself starts or stops, the shot is there from the first metre, and it stays when you park
    const [first, last] = [a, b].map((i) => (i === 0 || i === run.length - 1 ? RAMP : 12));
    return { shot, path, first, last };
  });

  // How much of a shot the van is in, 0 to 1. Only where it is counts, and which way it faces.
  function within({ path, first, last }, { position: { x, z }, yaw }) {
    let [best, at, way] = [Infinity, 0, 0];
    for (let i = 1; i < path.length; i++) {
      const [a, b] = [path[i - 1], path[i]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const long = Math.hypot(dx, dz) || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / long ** 2, 0, 1);
      const off = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
      if (off < best) [best, at, way] = [off, a.at + long * t, (-Math.sin(yaw) * dx - Math.cos(yaw) * dz) / long];
    }
    const { at: length } = path[path.length - 1];
    return smoothstep(0, RAMP, at + first) * smoothstep(0, RAMP, length - at + last) * smoothstep(40, 10, best) * smoothstep(0.1, 0.6, way);
  }

  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  const frame = {}; // the shot as it is now, on its way to the one we want
  const speed = {};
  // Most it may change in a second
  const HASTE = { side: 0.15, dist: 9, height: 2, fov: 6, x: 0.22, y: 0.2 };
  let arm = 0; // where the arm points, always a little behind the van
  let bend = 0;
  let pace = 0;
  let rest = 0; // 0 driving, 1 stopped for a while
  let clock = 0;
  let snug = 0; // 1 between houses
  let lift = 0; // over a crest that would hide the van
  let yours = 0; // seconds of driving left with the view you chose with the mouse

  // How much higher the eye must be to see a point over the land
  function hidden(px, py, pz) {
    let over = 0;
    for (let t = 0.12; t < 0.86; t += 0.12) over = Math.max(over, (world.getTerrainHeight(lerp(eye.x, px, t), lerp(eye.z, pz, t)) + 0.45 - py * t) / (1 - t) - eye.y);
    return over;
  }

  function outside(dt) {
    const { state } = car;
    const { x, y, z } = state.position;
    const snap = !settled || Math.hypot(pos.x - x, pos.z - z) > 90;
    const k = (rate) => (snap ? 1 : ease(dt, rate));
    arm += turnTo(arm, state.yaw) * k(Math.min(2.1, 45 / (frame.dist || 20)));
    bend = lerp(bend, state.steerAngle * clamp(state.speed / 8, -1, 1), k(1));
    pace = lerp(pace, clamp(Math.abs(state.speed) / 15.8, 0, 1), k(0.9));
    const still = Math.abs(state.speed) < 0.4 && !looking.held;
    rest = clamp(rest + dt * (still && !calm ? 0.22 : -1.1), 0, 1);
    const house = world.solids.reduce((m, s) => (s.r > 1.5 && !s.low ? Math.min(m, world.offSolid(s, x, z)) : m), 99);
    snug = lerp(snug, smoothstep(24, 8, house), k(0.8));

    // The everyday shot: low, the van on a third, the wheels on the road and the roof against the sky
    const want = { side: 0.2, dist: lerp(lerp(17, 18.5, pace), 13.5, snug), height: lerp(3.2, 2.7, snug), fov: lerp(33, 35, pace), x: -0.3, y: -0.48 };
    yours = looking.held ? 9 : yours - (still ? 0 : dt);
    if (!calm && !snap && yours <= 0) {
      const parts = shots.map((s) => within(s, state));
      const sum = Math.max(1, parts.reduce((a, b) => a + b));
      const plain = { ...want };
      shots.forEach(({ shot }, i) => {
        for (const key in want) want[key] += ((shot[key] - plain[key]) * parts[i]) / sum;
      });
    }
    for (const key in want) {
      if (snap) [frame[key], speed[key]] = [want[key], 0];
      speed[key] = clamp(speed[key] + (2.6 * (want[key] - frame[key]) - 3.2 * speed[key]) * dt, -HASTE[key], HASTE[key]);
      frame[key] += speed[key] * dt;
    }

    // Stopped, the shot slowly drifts around the van
    const ease01 = rest * rest * (3 - 2 * rest);
    // In a bend it swings to the outside, where you see further round
    const angle = arm + frame.side + bend * 0.3 + mouseLookYaw + ease01 * 0.16 * Math.sin(clock * 0.085);
    const dist = frame.dist * (1 - ease01 * 0.12);
    eye.set(x + Math.sin(angle) * dist, 0, z + Math.cos(angle) * dist);
    const ground = world.getTerrainHeight(eye.x, eye.z);
    // Uphill the camera stays low behind, and nothing of the land comes between
    eye.y = y + frame.height + 0.35 * Math.min(0, ground - y) + mouseLookPitch * 9;
    const heading = state.yaw + bend * 0.75;
    const [ax, az] = [x - Math.sin(heading) * 20, z - Math.cos(heading) * 20];
    const over = Math.max(ground + 1.3 - eye.y, hidden(x, y + 0.5, z), Math.min(3, hidden(ax, world.getTerrainHeight(ax, az) + 0.5, az)));
    lift = lerp(lift, over, k(over > lift ? 2.5 : 0.9));
    eye.y += lift;

    pos.lerp(eye, k(7));
    look.lerp(aim.set(x, y + 1.3, z), k(7));
    settled = true;
    lens(frame.fov);
    camera.position.copy(pos);
    // Turn the camera so that the van falls on its place in the frame. Into a bend, it makes room for the road.
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    const cx = clamp(frame.x + bend * 0.6, -0.55, 0.55) * tall * camera.aspect;
    const cy = frame.y * tall;
    aim.subVectors(look, pos).normalize().multiplyScalar(Math.hypot(cx, cy, 1));
    const pitch = Math.asin(clamp(aim.y / Math.hypot(cy, 1), -1, 1)) - Math.atan(cy);
    const yaw = Math.atan2(aim.x, aim.z) - Math.atan2(cx, cy * Math.sin(pitch) - Math.cos(pitch));
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  let turned = 0;
  function inside(dt) {
    lens(54);
    car.state.inCab = true;
    turned = lerp(turned, car.state.steerAngle * 0.3, ease(dt, 3));
    const yaw = 0.1 + mouseLookYaw + turned;
    const pitch = -0.1 + mouseLookPitch * 0.8;
    // Turning round, you lean between the seats
    const back = clamp((Math.abs(yaw) - 1.2) / 1.2, 0, 1);
    eye.set(lerp(0.42, 0.1, back) - turned * 0.12, 1.8 + 0.004 * Math.sin(clock * 1.3), -0.3);
    aim.set(eye.x - Math.sin(yaw) * 10, eye.y + Math.tan(pitch) * 10, eye.z - Math.cos(yaw) * 10);
    camera.position.copy(eye).applyMatrix4(car.bodyGroup.matrixWorld);
    // The head tilts with the van, but not all the way
    camera.up.setFromMatrixColumn(car.bodyGroup.matrixWorld, 1).lerp(UP, calm ? 0 : 0.4).normalize();
    camera.lookAt(aim.applyMatrix4(car.bodyGroup.matrixWorld));
    camera.up.copy(UP);
  }

  function update(dt) {
    clock += dt;
    // Eyes come back to the road once you drive
    if (!looking.held && Math.abs(car.state.speed) > 1.2) {
      mouseLookYaw = lerp(mouseLookYaw, 0, ease(dt, 1.4));
      mouseLookPitch = lerp(mouseLookPitch, 0, ease(dt, 1.4));
    }
    car.root.updateMatrixWorld(true);
    if (mode === 'cockpit') inside(dt);
    else outside(dt);
  }

  return { toggleMode, getMode, update, settle, turn };
}
