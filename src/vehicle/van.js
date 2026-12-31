import * as THREE from 'three';
import { artTexture, softBox } from '../world/paint.js';
import { CABIN_ART } from './cabin.js';
import { bodywork, cutout, kit, lofted, pipe, tyre } from './shell.js';

export const VAN_ART = ['van-caisse', 'van-verre', 'van-rayons', 'van-rideaux', 'van-lampe', 'van-bache', 'van-fumee', 'van-lueur', 'van-poste', 'van-poste-verre', 'facteur', 'facteur-cligne', 'facteur-salue', 'facteur-salue-2', 'van-phare', ...CABIN_ART];

// Local -Z is forward, +X is the driver's side
const BODY = [
  [-2.46, 0.7, 0.6, 1.08, 0.2],
  [-2.44, 0.8, 0.52, 1.16, 0.2],
  [-2.36, 0.9, 0.45, 1.24, 0.18],
  [-2.15, 0.96, 0.42, 1.32, 0.15],
  [-1.93, 1.0, 0.42, 1.41, 0.1],
  [-1.85, 1.01, 0.42, 1.62, 0.12],
  [-1.74, 1.02, 0.42, 1.93, 0.14],
  [-1.64, 1.03, 0.42, 2.24, 0.2],
  [-1.56, 1.04, 0.42, 2.48, 0.26],
  [-1.46, 1.05, 0.42, 2.63, 0.28],
  [-1.28, 1.05, 0.42, 2.73, 0.3],
  [-0.9, 1.05, 0.42, 2.77, 0.3],
  [0.6, 1.06, 0.42, 2.79, 0.3],
  [1.9, 1.05, 0.42, 2.76, 0.3],
  [2.24, 1.04, 0.42, 2.72, 0.3],
  [2.36, 1.01, 0.43, 2.67, 0.29],
  [2.43, 0.95, 0.47, 2.59, 0.26],
  [2.46, 0.88, 0.52, 2.5, 0.22],
];
const AXLES = [-1.5, 1.36]; // where the arches are cut in the painting
export const WHEEL = 0.4;

const STEEL = '#8f918b';
const DARK = '#2c2c33';
const CREAM = '#ded2b2';
const GREEN = '#28524f';
const WOOD = '#8b6a49';

export function hub(side) {
  const g = new THREE.LatheGeometry([[0, 0.09], [0.06, 0.088], [0.075, 0.06], [0.15, 0.045], [0.2, 0.075], [0.245, 0.09], [0.25, 0.06]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 20);
  return g.rotateZ((-side * Math.PI) / 2);
}

export function createVanModel() {
  const root = new THREE.Group();
  const body = new THREE.Group(); // leans on its springs, apart from the wheels
  root.add(body);

  const shell = lofted(BODY);
  const skin = new THREE.Mesh(shell, bodywork({ map: artTexture('van-caisse'), alphaTest: 0.5, alphaToCoverage: true }));
  skin.castShadow = skin.receiveShadow = true;
  // The same painting seen from inside, in shade
  const lining = new THREE.Mesh(shell, bodywork({ map: artTexture('van-caisse'), alphaTest: 0.5, side: THREE.BackSide, color: '#8d8478' }));
  lining.scale.set(0.975, 0.985, 0.985);
  lining.position.y = 0.02;
  // The sky in the windows, a hair in front of the body
  const glass = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({ map: artTexture('van-verre'), transparent: true, depthWrite: false }));
  glass.scale.setScalar(1.004);
  glass.position.y = -0.006;
  glass.renderOrder = 3;
  glass.onBeforeRender = (_, scene) => glass.material.color.copy(scene.fog.color);
  body.add(skin, lining, glass);

  // Ironwork, one mesh
  const iron = kit();
  iron.add(softBox(1.6, 0.34, 4.5, 0.1), '#25252b', [0, 0.52, 0]);
  for (const z of AXLES) for (const s of [-1, 1]) iron.add(new THREE.CylinderGeometry(0.52, 0.52, 0.43, 18, 1, false, 0, Math.PI), '#352a26', [s * 0.79, 0.44, z], [0, 0, Math.PI / 2]);
  iron.add(softBox(1.98, 0.17, 0.16, 0.07), STEEL, [0, 0.47, -2.53]).add(softBox(2.0, 0.17, 0.16, 0.07), '#7d7f78', [0, 0.5, 2.52]);
  for (const s of [-1, 1]) {
    iron.add(new THREE.SphereGeometry(0.06, 10, 8), STEEL, [s * 0.62, 0.47, -2.6]);
    iron.add(new THREE.TorusGeometry(0.145, 0.028, 8, 24), '#c9c4b2', [s * 0.66, 0.96, -2.44]);
    iron.add(new THREE.SphereGeometry(0.15, 16, 10), DARK, [s * 0.66, 0.96, -2.38], [0, 0, 0], [1, 1, 0.5]);
    iron.add(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 12), '#a9854e', [s * 0.66, 0.72, -2.45], [Math.PI / 2, 0, 0]);
    // wing mirrors
    iron.add(pipe([[s * 0.99, 1.52, -1.72], [s * 1.18, 1.62, -1.84], [s * 1.24, 1.78, -1.84]], 0.011), DARK);
    iron.add(softBox(0.15, 0.24, 0.035, 0.016), DARK, [s * 1.25, 1.88, -1.84], [0, -s * 0.2, 0]);
    // rear lamps on their brackets
    iron.add(softBox(0.13, 0.34, 0.05, 0.02), DARK, [s * 0.93, 0.93, 2.42], [0, s * 0.35, 0]);
  }
  iron.add(pipe([[0.62, 0.36, 1.9], [0.63, 0.35, 2.3], [0.64, 0.33, 2.62]], 0.032), '#4a4038');
  // rack
  for (const x of [-0.86, 0.86]) {
    iron.add(pipe([[x, 2.94, -0.86], [x * 1.01, 2.95, 0.7], [x, 2.93, 2.26]], 0.018), DARK);
    for (const z of [-0.8, 0.1, 1.1, 2.15]) iron.add(new THREE.CylinderGeometry(0.013, 0.016, 0.24, 6), DARK, [x * 0.99, 2.83, z]);
  }
  for (const z of [-0.86, -0.3, 0.32, 0.95, 1.6, 2.26]) iron.add(pipe([[-0.86, 2.94, z], [0, 2.95, z], [0.86, 2.94, z]], 0.014, 6), DARK);
  body.add(iron.mesh(false)); // bars thinner than a texel of the shadow map flicker

  // A folding step under the side door. It tucks itself in when you drive off.
  const step = new THREE.Group();
  step.position.set(-1.0, 0.5, 0.05);
  step.add(kit().add(softBox(0.34, 0.035, 0.62, 0.015), WOOD, [-0.17, -0.17, 0]).add(pipe([[0, 0, -0.3], [-0.12, -0.08, -0.3], [-0.3, -0.17, -0.3]], 0.012), DARK).add(pipe([[0, 0, 0.3], [-0.12, -0.08, 0.3], [-0.3, -0.17, 0.3]], 0.012), DARK).mesh());
  body.add(step);

  // The ladder and the tarpaulin are only tied down, so they rattle
  const ladder = new THREE.Group();
  ladder.position.set(0.62, 2.99, 0.75);
  const rungs = kit();
  for (const x of [-0.15, 0.15]) rungs.add(pipe([[x, 0, -1.75], [x * 1.05, 0.012, 0], [x * 1.1, 0, 1.95]], 0.021), WOOD);
  for (let z = -1.6; z < 1.9; z += 0.31) rungs.add(new THREE.CylinderGeometry(0.013, 0.013, 0.31, 6), '#a07c55', [0, 0, z], [0, 0, Math.PI / 2]);
  ladder.add(rungs.mesh(false));
  const tarp = new THREE.Group();
  tarp.position.set(-0.2, 2.93, 0.72);
  tarp.add(tarpaulin());
  const ropes = kit();
  for (const z of ROPES) ropes.add(pipe([-0.66, -0.55, -0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42, 0.54].map((x) => [x, Math.max(0, load(x, z)) + 0.012, z]), 0.011, 6), '#b9ab86');
  tarp.add(ropes.mesh(false));
  body.add(ladder, tarp);

  // Lamps
  const headGlass = new THREE.MeshBasicMaterial({ map: artTexture('van-phare'), alphaTest: 0.5, color: '#a9a89c' });
  const tailGlass = new THREE.MeshBasicMaterial({ color: '#5c1e1a' });
  const lens = new THREE.CircleGeometry(0.14, 28).rotateY(Math.PI);
  for (const s of [-1, 1]) {
    const head = new THREE.Mesh(lens, headGlass);
    head.position.set(s * 0.66, 0.96, -2.462);
    const tail = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8).scale(1, 1, 0.5), tailGlass);
    tail.position.set(s * 0.94, 0.99, 2.46);
    body.add(head, tail);
  }

  // Seen through the back doors: curtains, then the shelves in lamp light. Both face backwards, so the cab does not see them.
  const lit = (name, w, x, y, z) => {
    const mesh = cutout(name, w);
    mesh.material = new THREE.MeshBasicMaterial({ map: artTexture(name), alphaTest: 0.5 });
    mesh.position.set(x, y, z);
    body.add(mesh);
    return mesh;
  };
  const home = [lit('van-rayons', 2.02, 0, 1.78, 1.35), lit('van-rideaux', 1.84, 0, 1.92, 2.33)];
  const lamp = new THREE.Group();
  lamp.position.set(0.36, 2.68, 1.8);
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.87).translate(0, -0.435, 0), bulbMaterial());
  lamp.add(shade);
  body.add(lamp);

  // Its glow on the air behind the van
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 2.8),
    new THREE.MeshBasicMaterial({ map: artTexture('van-lueur'), color: '#ffa64d', transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  halo.position.set(0, 1.92, 2.62);
  body.add(halo);

  const wheels = AXLES.flatMap((z) => [-1, 1].map((s) => {
    const steer = new THREE.Group();
    steer.position.set(s * 0.9, WHEEL, z);
    const spin = kit().add(tyre(WHEEL), '#33323a').add(hub(s), CREAM);
    spin.add(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 20), '#2a2a31', [0, 0, 0], [0, 0, Math.PI / 2]); // or a puddle shows that the wheels are hollow
    for (let k = 0; k < 6; k++) spin.add(new THREE.SphereGeometry(0.012, 6, 5), STEEL, [s * 0.065, Math.cos(k) * 0.115, Math.sin(k) * 0.115]);
    const mesh = spin.mesh();
    steer.add(mesh);
    root.add(steer);
    return { steer, spin: mesh, front: z < 0, x: s * 0.9, z };
  }));

  return { root, body, lining, step, ladder, tarp, lamp, home, wheels, halo, headGlass, tailGlass };
}

// The reading lamp is painted alight. Switched off, what is yellow turns to frosted glass.
export function bulbMaterial(more) {
  const mat = new THREE.MeshBasicMaterial({ map: artTexture('van-lampe'), alphaTest: 0.5, side: THREE.DoubleSide, ...more });
  const uLit = { value: 1 };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLit = uLit;
    shader.fragmentShader = `uniform float uLit;\n${shader.fragmentShader}`.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 painted = sampledDiffuseColor.rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * (vec3(0.1, 0.13, 0.13) + vec3(0.3, 0.34, 0.33) * smoothstep(0.45, 0.95, painted.g)), smoothstep(0.3, 0.5, painted.r) * (1.0 - uLit));`);
  };
  mat.light = (lit, dark) => {
    uLit.value = lit;
    mat.color.setScalar(THREE.MathUtils.lerp(0.62 - 0.4 * dark, 1, lit));
  };
  return mat;
}

// An old sail thrown over boxes and lashed down. Height of the load at x, z.
const ROPES = [-0.62, 0.02, 0.66];
function load(x, z) {
  const soft = (d) => THREE.MathUtils.smootherstep(d, 0, 0.36);
  const box = (cx, cz, w, d, h) => h * soft(w - Math.abs(x - cx)) * soft(d - Math.abs(z - cz));
  const h = Math.hypot(box(-0.2, -0.36, 0.56, 0.62, 0.36), box(0.06, 0.4, 0.56, 0.62, 0.26), box(-0.3, 0.62, 0.42, 0.44, 0.16));
  const pinch = ROPES.reduce((k, r) => k - 0.17 * Math.exp(-(((z - r) / 0.075) ** 2)), 1);
  return h * pinch - 0.02 + 0.014 * Math.sin(x * 15 + z * 6) * Math.sin(z * 11 - x * 4);
}

function tarpaulin() {
  const g = new THREE.PlaneGeometry(1.34, 2.1, 32, 50).rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, load(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, bodywork({ map: artTexture('van-bache'), alphaTest: 0.5, side: THREE.DoubleSide }));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Puffs left behind on the road. Points, so the whole cloud is one draw call.
export function createExhaust(scene) {
  const N = 48;
  const geo = new THREE.BufferGeometry();
  const at = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
  const tint = new THREE.BufferAttribute(new Float32Array(N * 4).fill(1), 4);
  const grow = new THREE.BufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('position', at);
  geo.setAttribute('color', tint);
  geo.setAttribute('grow', grow);
  const mat = new THREE.PointsMaterial({ map: artTexture('van-fumee'), transparent: true, depthWrite: false, vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute float grow;\n${shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = grow * size;')}`;
  };
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  // three counts in pixels of the page and multiplies size by the canvas's own. The scene has fewer.
  const port = new THREE.Vector4();
  cloud.onBeforeRender = (renderer) => (mat.size = renderer.getCurrentViewport(port).w / renderer.domElement.height / 1.5); // 1.5: the canvas the puffs were drawn on
  scene.add(cloud);

  const puffs = Array.from({ length: N }, () => ({ age: 9, life: 1, v: new THREE.Vector3(), p: new THREE.Vector3(), big: 1, dark: 1, thin: 0 }));
  const pipeEnd = new THREE.Vector3();
  const back = new THREE.Vector3();
  let next = 0;
  let due = 0;

  return {
    update(dt, clock, root, running, cough, throttle, air, speed) {
      const coughing = cough > 0 && Math.sin(cough * 7) > 0.2;
      due -= dt * (coughing ? 26 : running ? 8 + throttle * 4 : 0);
      root.updateMatrixWorld();
      while (due < 0) {
        due += 1;
        const p = puffs[(next = (next + 1) % N)];
        pipeEnd.set(0.64, 0.34, 2.68).applyMatrix4(root.matrixWorld);
        back.set(0, 0, 1).transformDirection(root.matrixWorld);
        p.p.copy(pipeEnd);
        p.v.copy(back).multiplyScalar(0.5 + Math.random() * (coughing ? 1.6 : 0.5));
        p.v.y = 0.25 + Math.random() * 0.3;
        p.v.x += (Math.random() - 0.5) * 0.4;
        Object.assign(p, { age: 0, thin: (coughing ? 0.42 : 0.2) / (1 + speed * 0.3), life: 1.1 + Math.random() * (coughing ? 1.6 : 0.7), big: (coughing ? 1.5 : 0.7 + throttle * 0.25) * (0.7 + Math.random() * 0.6), dark: coughing ? 0.55 + Math.random() * 0.2 : 0.85 });
      }
      puffs.forEach((p, i) => {
        p.age += dt;
        const t = Math.min(1, p.age / p.life);
        p.v.multiplyScalar(1 - dt * 1.1);
        p.v.x += Math.sin(clock * 0.7 + i) * dt * 0.3;
        p.p.addScaledVector(p.v, dt);
        at.setXYZ(i, p.p.x, p.p.y, p.p.z);
        tint.setXYZW(i, p.dark * air.r, p.dark * air.g, p.dark * air.b, t < 1 ? p.thin * (1 - t) * Math.min(1, t * 5) : 0);
        grow.setX(i, (0.14 + 0.8 * Math.sqrt(t)) * p.big);
      });
      at.needsUpdate = tint.needsUpdate = grow.needsUpdate = true;
    },
  };
}
