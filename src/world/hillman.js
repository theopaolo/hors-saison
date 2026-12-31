import * as THREE from 'three';
import { artTexture, softBox } from './paint.js';
import { bodywork, kit, lofted, pipe, tyre } from '../vehicle/shell.js';

// Rhona's old Hillman, on its flat tyres by the road. Six hens live in it. Local -Z is forward, +X the driver's side.
// Two shells, the body and the cabin, both cut out of one painting: hillman() in tools/draw/van.py. The painted sheet starts 40 cm above the road,
// so the car is modelled LIFT higher than it stands.
const LIFT = 0.34;
const BODY = [
  [-2.02, 0.5, 0.62, 0.98, 0.14], [-1.99, 0.64, 0.55, 1.07, 0.16], [-1.88, 0.73, 0.5, 1.14, 0.17], [-1.5, 0.78, 0.48, 1.2, 0.17], [-0.9, 0.79, 0.48, 1.24, 0.14], [-0.5, 0.79, 0.48, 1.25, 0.12],
  [0.9, 0.79, 0.48, 1.25, 0.12], [1.35, 0.78, 0.48, 1.22, 0.16], [1.75, 0.74, 0.5, 1.14, 0.18], [1.95, 0.66, 0.55, 1.04, 0.17], [2.02, 0.52, 0.62, 0.95, 0.13],
];
const CABIN = [
  [-0.98, 0.6, 1.15, 1.22, 0.03], [-0.92, 0.615, 1.15, 1.28, 0.05], [-0.62, 0.64, 1.15, 1.65, 0.13], [-0.52, 0.645, 1.15, 1.73, 0.17], [-0.36, 0.65, 1.15, 1.785, 0.19],
  [0.1, 0.655, 1.15, 1.81, 0.2], [0.6, 0.65, 1.15, 1.79, 0.19], [0.86, 0.64, 1.15, 1.72, 0.18], [1.0, 0.63, 1.15, 1.61, 0.14], [1.27, 0.6, 1.15, 1.28, 0.05], [1.33, 0.585, 1.15, 1.22, 0.03],
];
const CHROME = '#a9a79c';
const DARK = '#26242a';
const FLOOR = 1.3; // the seats, at the height of the windows
// Where they sit, first the places everybody wants
const SEATS = [[0.3, -0.2], [-0.3, -0.2], [0.02, -0.12], [0.3, 0.62], [-0.32, 0.6], [0, 0.72]];
const PLANK = [[-0.15, 1.13, 1.93], [-0.24, 0, 3.4]]; // from the boot to the grass
const SILL = [-0.1, 1.3, 1.24]; // the back window, which has no glass

function ironwork(ground) {
  const iron = kit();
  iron.add(softBox(1.5, 0.3, 3.5, 0.08), '#1f1d23', [0, 0.62, 0]);
  // The front bumper hangs on one bolt
  iron.add(softBox(1.5, 0.09, 0.07, 0.03), CHROME, [0, 0.56, -2.07], [0, 0, 0.07]).add(softBox(1.5, 0.09, 0.07, 0.03), CHROME, [0, 0.62, 2.07]);
  for (let k = 0; k < 4; k++) iron.add(softBox(0.74 - (k % 3) * 0.05, 0.02, 0.03, 0.008), CHROME, [0, 0.71 + k * 0.055, -2.025]);
  iron.add(pipe([[0, 1.02, -2.0], [0, 1.2, -1.75], [0, 1.262, -1.3], [0, 1.285, -1.02]], 0.011, 6), CHROME);
  for (const s of [-1, 1]) {
    iron.add(new THREE.CylinderGeometry(0.118, 0.135, 0.22, 20), '#8fb0ab', [s * 0.57, 0.93, -1.92], [-Math.PI / 2, 0, 0]);
    iron.add(new THREE.TorusGeometry(0.108, 0.018, 8, 22), CHROME, [s * 0.57, 0.93, -2.03]);
    iron.add(softBox(0.09, 0.16, 0.05, 0.02), '#7d2f2b', [s * 0.62, 0.9, 1.99]);
    for (const z of [-1.22, 1.18]) iron.add(new THREE.CylinderGeometry(0.36, 0.36, 0.3, 16, 1, false, 0, Math.PI), '#1c161b', [s * 0.58, 0.52, z], [0, 0, Math.PI / 2]);
  }
  // One lamp went to somebody who needed it
  iron.add(new THREE.CircleGeometry(0.1, 20).rotateY(Math.PI), '#d5d1bd', [0.57, 0.93, -2.034]).add(new THREE.CircleGeometry(0.1, 20).rotateY(Math.PI), '#1d1b20', [-0.57, 0.93, -2.034]);
  iron.add(pipe([[0.7, 1.26, -1.02], [0.76, 1.36, -1.03]], 0.009), DARK).add(softBox(0.1, 0.07, 0.03, 0.012), DARK, [0.77, 1.4, -1.03], [0, 0.3, 0]);
  iron.add(pipe([[0.1, 1.31, -0.985], [-0.12, 1.34, -0.93], [-0.36, 1.39, -0.88]], 0.008, 5), DARK);
  iron.add(pipe([[-0.68, 1.23, -0.95], [-0.73, 1.6, -1.0], [-0.95, 1.95, -0.92]], 0.006, 5), DARK); // the aerial
  // Tyres without air, one without its hubcap
  for (const s of [-1, 1]) for (const [z, cap] of [[-1.22, s > 0], [1.18, true]]) {
    iron.add(tyre(0.3), '#2a282d', [s * 0.7, 0.57, z], [0, 0, 0], [1.12, 0.84, 1.04]);
    iron.add(new THREE.SphereGeometry(0.15, 16, 10), cap ? CHROME : '#5d3d30', [s * 0.735, 0.58, z], [0, 0, 0], [0.32, 1, 1]);
  }
  // Inside: two benches, a wheel, straw everywhere
  iron.add(softBox(1.2, 0.05, 2.0, 0.02), '#3b2f2c', [0, FLOOR - 0.045, 0.15]);
  for (const [z, w] of [[0.08, 1.12], [0.9, 1.06]]) iron.add(softBox(w, 0.26, 0.1, 0.045), '#56614f', [0, FLOOR + 0.09, z], [0.16, 0, 0]);
  iron.add(new THREE.TorusGeometry(0.15, 0.011, 8, 26), '#d8cdb0', [0.3, FLOOR + 0.05, -0.56], [-0.75, 0, 0]);
  for (let k = 0; k < 34; k++) {
    const [a, b, c] = [Math.sin(k * 12.9898), Math.sin(k * 78.233), Math.sin(k * 37.719)];
    iron.add(softBox(0.2 + 0.1 * a, 0.012, 0.018, 0.004), k % 3 ? '#cfb26a' : '#b3924f', [b * 0.52, FLOOR - 0.012 + (k % 4) * 0.008, 0.2 + c * 0.9], [a * 0.2, k * 2.4, b * 0.15]);
  }
  // The plank, with a cleat for every step
  const [[x0, y0, z0], [x1, , z1]] = PLANK;
  const y1 = ground(x1, z1) + 0.03;
  const long = Math.hypot(y0 - y1, z1 - z0);
  const lean = Math.atan2(y0 - y1, z1 - z0);
  iron.add(softBox(0.26, 0.035, long + 0.1, 0.012), '#8f8377', [(x0 + x1) / 2, (y0 + y1) / 2 - 0.02, (z0 + z1) / 2], [lean, (x1 - x0) / long, 0]);
  for (let k = 1; k < 9; k++) iron.add(softBox(0.25, 0.022, 0.03, 0.008), '#5f544c', [x0 + ((x1 - x0) * k) / 9, y0 + ((y1 - y0) * k) / 9 + 0.008, z0 + ((z1 - z0) * k) / 9], [lean, (x1 - x0) / long, 0]);
  return iron.mesh();
}

export function createHillman(scene, world, { x, z, turn }) {
  const root = new THREE.Group();
  const height = world.getTerrainHeight;
  const [c, k] = [Math.cos(turn), Math.sin(turn)];
  const out = (a, b) => [x + a * c + b * k, z - a * k + b * c];
  const y = height(x, z);
  const slope = (a, b) => Math.atan2(height(...out(a, b)) - height(...out(-a, -b)), 2 * Math.hypot(a, b));
  root.rotation.set(slope(0, -1.2), turn, slope(0.7, 0) - 0.035, 'YXZ'); // one side is further down than the other
  root.position.set(x, y - LIFT, z);
  root.updateMatrixWorld();
  const here = new THREE.Vector3();
  const at = (px, py, pz) => root.localToWorld(here.set(px, py, pz)).toArray();
  // The ground under a point of the car, as the car sees it
  const ground = (a, b) => root.worldToLocal(here.set(out(a, b)[0], height(...out(a, b)), out(a, b)[1])).y;

  const map = artTexture('hillman');
  const paint = bodywork({ map, alphaTest: 0.5, alphaToCoverage: true });
  const shade = bodywork({ map, alphaTest: 0.5, side: THREE.BackSide, color: '#5b5450' });
  const dust = new THREE.MeshBasicMaterial({ map: artTexture('hillman-verre'), transparent: true, depthWrite: false });
  for (const sections of [BODY, CABIN]) {
    const hull = lofted(sections);
    const skin = new THREE.Mesh(hull, paint);
    skin.castShadow = skin.receiveShadow = true;
    root.add(skin);
    if (sections === BODY) continue;
    const lining = new THREE.Mesh(hull, shade);
    lining.scale.set(0.97, 0.99, 0.985);
    const glass = new THREE.Mesh(hull, dust);
    glass.scale.setScalar(1.005);
    glass.position.y = -0.007;
    glass.renderOrder = 3;
    glass.onBeforeRender = (_, { fog }) => dust.color.copy(fog.color);
    root.add(lining, glass);
  }
  root.add(ironwork(ground));
  scene.add(root);

  world.block({ x, z, w: 1.62, d: 4.1, turn, low: true }, false);
  const foot = out(PLANK[1][0], PLANK[1][2]);
  return {
    root,
    seats: SEATS.map(([a, b]) => at(a, FLOOR + 0.03, b)),
    roof: at(-0.1, 1.83, 0.25),
    // The way in, from the grass
    steps: [[foot[0], height(...foot), foot[1]], at(PLANK[0][0], PLANK[0][1] + 0.02, PLANK[0][2]), at(...SILL)],
    yard: out(-0.3, 4.4), // where they scratch about
  };
}
