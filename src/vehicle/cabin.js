import * as THREE from 'three';
import { artTexture, card, createCutout, paint, softBox } from '../world/paint.js';
import { clamp, lerp, smoothstep, valueNoise2D } from '../world/noise.js';
import { cutout as flatCard, kit, pipe } from './shell.js';

// Ishbel's cab, after twenty-six years. Flat paintings set around the driver's eye, and solid things only where something has to move.
export const CABIN_ART = [
  'fiches', 'tampon', 'crayons', 'carte', 'carnet', 'photo', 'thermos', 'tasse', 'coquillage', 'laine', 'frere', 'hareng', 'vignette', 'marees', 'postale', 'nocturne', 'pare-soleil',
  'cassette-ete', 'cassette-brahms', 'cassette-selon', 'radio', 'miroir', 'miroir-cligne', 'miroir-sourit', 'miroir-grimace',
  'moyeu', 'etiquette', 'retro', 'siege', 'livres', 'rideau', 'pommeau', 'tricot', 'vitre', 'fond', 'plancher', 'paroi', 'pare-brise', 'porte', 'tableau', 'cadrans',
].map((name) => `van-${name}`);

// A mass on a spring. Everything on the van that leans, bobs or swings is one of these.
export const spring = (stiffness, damping) => ({
  x: 0,
  v: 0,
  step(target, dt) {
    this.v += ((target - this.x) * stiffness - this.v * damping) * dt;
    return (this.x += this.v * dt);
  },
});

const EYE = new THREE.Vector3(0.42, 1.8, -0.3);
// Daylight that has bounced around the cab, then lamp light. One colour, shared by everything inside.
const indoors = new THREE.Color();
// The sun only comes in through the glass: the windscreen in two halves, and the window of each door.
const sun = { uSunIn: { value: new THREE.Vector3(0, 1, 0) }, uCab: { value: new THREE.Matrix4() } };
const SUN_IN = /* glsl */ `
  uniform vec3 uSunIn;
  varying vec3 vCab;
  float pane(vec2 p, vec2 size, float r) {
    vec2 q = abs(p) - size + r;
    return smoothstep(0.014, -0.014, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r);
  }
  float sunIn(vec3 p) {
    vec3 n = vec3(0.0, ${(-Math.sin(0.33)).toFixed(4)}, ${Math.cos(0.33).toFixed(4)}), up = vec3(0.0, n.z, -n.y), c = vec3(0.0, 1.85, -1.745);
    float t = dot(n, c - p) / dot(n, uSunIn);
    vec3 at = p + uSunIn * t - c;
    float front = t > -0.01 ? pane(vec2(at.x, dot(at, up)), vec2(0.915, 0.378), 0.07) * smoothstep(0.022, 0.038, abs(at.x)) : 0.0;
    t = (sign(uSunIn.x) - p.x) / uSunIn.x;
    at = p + uSunIn * t - vec3(0.0, 1.86, -0.97);
    return max(front, t > -0.01 ? pane(at.zy, vec2(0.4, 0.37), 0.066) : 0.0);
  }`;
const inside = (options) => {
  const mat = paint({ ...options, ...(options.map && { emissiveMap: options.map }) }, { brushed: false });
  mat.defines.DRAWN = ''; // no grain in the shade, all this is an arm away
  mat.emissive = indoors;
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n totalEmissiveRadiance *= vColor;\n#endif');
    Object.assign(shader.uniforms, sun);
    shader.vertexShader = `uniform mat4 uCab;\nvarying vec3 vCab;\n${shader.vertexShader}`.replace('#include <project_vertex>', '#include <project_vertex>\n vCab = (uCab * modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = `${SUN_IN}\n${shader.fragmentShader}`.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= mix(0.16, 1.15, sunIn(vCab));'));
  };
  mat.customProgramCacheKey = () => 'cab';
  return mat;
};
const cutout = (name, w, side = THREE.DoubleSide) => {
  const mesh = flatCard(name, w);
  mesh.material = inside({ map: artTexture(name), alphaTest: 0.5, alphaToCoverage: true, side });
  return mesh;
};

const SHELF = 1.453; // top of the dashboard
const RIM = 0.235;
const TILT = -0.65;
const GLASS = 0.33; // slope of the windscreen

// The dashboard in section, [height, depth]: shelf, lip, face
const SECTION = [[1.455, -1.92], [SHELF, -1.5], [1.477, -1.468], [1.455, -1.425], [1.3, -1.38], [1.08, -1.365], [0.92, -1.42]];

function dashboard() {
  const at = [0];
  for (let i = 1; i < SECTION.length; i++) at.push(at[i - 1] + Math.hypot(SECTION[i][0] - SECTION[i - 1][0], SECTION[i][1] - SECTION[i - 1][1]));
  const g = new THREE.PlaneGeometry(1.97, 1, 10, SECTION.length - 1);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / 11);
    const bow = 0.07 * p.getX(i) ** 2; // the ends come round towards you
    p.setXYZ(i, p.getX(i), SECTION[row][0], SECTION[row][1] + bow);
    uv.setY(i, 1 - at[row] / at.at(-1));
  }
  g.computeVertexNormals();
  const deep = [1, 1, 1.05, 1.05, 0.96, 0.56, 0.34]; // the face goes dark towards the floor, so the eye stays on the road
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => Array(3).fill(deep[Math.floor(i / 11)])).flat(), 3));
  const mesh = new THREE.Mesh(g, inside({ map: artTexture('van-tableau'), vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

// Sleeve and mitten, pointing down +Z towards the elbow
function arm(side) {
  const g = new THREE.Group();
  const wool = artTexture('van-tricot');
  wool.wrapS = wool.wrapT = THREE.RepeatWrapping;
  const cloth = (color, map) => Object.assign(inside({ ...(map && { map }), color }), { emissive: new THREE.Color() });
  const stretch = (geo, u, v) => {
    const { uv } = geo.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
    return geo;
  };
  const mitten = cloth('#d9c69c', wool);
  const cuffs = cloth('#c8553d', wool);
  const sleeve = cloth('#2c5a76');
  g.userData.wool = [mitten, cuffs, sleeve];
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.receiveShadow = true;
    g.add(m);
  };
  // The ribs run from the fingers to the wrist
  add(stretch(new THREE.SphereGeometry(0.05, 20, 14).rotateX(Math.PI / 2).scale(0.96, 0.76, 1.2), 3, 1), mitten, 0, 0.006, 0.008);
  add(stretch(new THREE.SphereGeometry(0.02, 14, 10).rotateX(Math.PI / 2).scale(1, 1, 2), 1, 0.6), mitten, -side * 0.045, 0.014, 0.012, 0, side * 0.42);
  add(stretch(new THREE.CylinderGeometry(0.043, 0.046, 0.046, 20), 3, 0.4), cuffs, 0, 0.002, 0.082, Math.PI / 2);
  const cuff = new THREE.LatheGeometry([[0.038, 0], [0.05, 0.004], [0.053, 0.03], [0.05, 0.052], [0.056, 0.12], [0.064, 0.3], [0.078, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
  add(cuff, sleeve, 0, 0, 0.088, Math.PI / 2);
  return g;
}

// Whoever drives, seen from the road: the walker (tools/draw/people.py) from the waist up, in five views from the front to the back.
const TALL = 1.84; // the whole card, as in player/footController.js
const SEAT = [-0.5, -0.75]; // where they sit: in front of the curtain, or closer to the wheel when a door post would hide them. See sit().
const FOREARM = 0.34; // so their sleeves are shorter than yours
const VIEWS = ['face', 'quart', 'cote', 'quart-dos', 'dos'].map((v) => `marcheur-${v}`);
const BUST = [false, true].map((flip) => {
  const g = card.clone();
  const { position: p, uv } = (g.attributes = { ...g.attributes, position: card.attributes.position.clone(), uv: card.attributes.uv.clone() });
  for (let i = 0; i < 4; i++) {
    if (p.getY(i) < 0.5) p.setY(i, 0.54), uv.setY(i, 0.54);
    if (flip) uv.setX(i, 1 - uv.getX(i));
  }
  return g;
});

export function createCabin(body) {
  const cab = new THREE.Group(); // always there, you see it through the windows
  const things = new THREE.Group(); // too small to see from the road
  things.visible = false;
  body.add(cab, things);

  // Walls of the set
  const flat = (name, w, [x, y, z], [rx, ry, rz] = [0, 0, 0], parent = cab) => {
    const mesh = cutout(name, w, THREE.FrontSide);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    parent.add(mesh);
    return mesh;
  };
  flat('van-pare-brise', 1.98, [0, 1.825, -1.735], [GLASS, 0, 0]);
  flat('van-porte', 1.4, [1.0, 1.75, -1.25], [0, -Math.PI / 2, 0]);
  flat('van-porte', 1.4, [-1.0, 1.75, -1.25], [0, Math.PI / 2, 0]).scale.x = -1;
  const backdrop = [flat('van-fond', 2.1, [0, 1.675, 2.27], [0, Math.PI, 0])];
  cab.add(dashboard());
  for (const s of [-1, 1]) {
    // It ends just behind the wall of the room, or it shows in the window of the side door
    const { position: p, uv } = flat('van-paroi', 0.62, [s * 0.985, 1.675, -0.32], [0, (-s * Math.PI) / 2, 0]).geometry.attributes;
    for (let i = 0; i < 4; i++) if (p.getX(i) * s > 0) p.setX(i, s * 0.14), uv.setX(i, 0.5 + (s * 0.14) / 0.62);
  }
  // Shelves along both sides, painted already lit
  const shelves = [-1, 1].map((s) => {
    const mesh = flat('van-rayons', 2.8, [s * 0.965, 1.67, 1.09], [0, (-s * Math.PI) / 2, 0]);
    mesh.scale.x = 0.82;
    mesh.material = new THREE.MeshBasicMaterial({ map: artTexture('van-rayons') });
    return mesh;
  });
  const curtains = [-1, 1].map((s) => {
    const mesh = flat('van-rideau', 0.56, [s * 0.91, 2.4, -0.56], [0, s > 0 ? Math.PI : 0, 0]);
    mesh.material.side = THREE.DoubleSide;
    mesh.geometry.translate(0.2, -mesh.userData.height / 2, 0);
    return mesh;
  });

  const wood = kit();
  const planks = flat('van-plancher', 2.0, [0, 0.79, 0.9], [-Math.PI / 2, 0, 0]);
  planks.scale.x = 0.88;
  backdrop.push(planks, ...shelves);
  wood.add(softBox(0.56, 0.42, 0.95, 0.1), '#4f4a45', [-0.06, 0.95, -0.98]); // engine cover between the seats
  wood.add(pipe([[0.42, 1.36, -1.2], [0.42, 1.2, -1.4]], 0.03), '#3a3a40');
  cab.add(wood.mesh(false));

  // Standing things turn to the driver's eye. Their foot is the pivot, so they can slide and lean.
  const loose = [];
  const stand = (name, w, x, y, z, tilt = -0.06, weight = 1) => {
    const mesh = cutout(`van-${name}`, w);
    mesh.geometry.translate(0, mesh.userData.height / 2, 0);
    mesh.position.set(x, y, z);
    mesh.rotation.set(tilt, Math.atan2(EYE.x - x, EYE.z - z), 0, 'YXZ');
    things.add(mesh);
    if (weight) loose.push({ mesh, x, z: mesh.rotation.z, weight });
    return mesh;
  };
  const cards = stand('fiches', 0.26, -0.7, SHELF, -1.56, -0.04, 0.35);
  stand('tampon', 0.13, -0.47, SHELF, -1.55, -0.04, 0.8);
  stand('crayons', 0.082, -0.52, SHELF, -1.74, 0, 0.5);
  const map = stand('carte', 0.215, -0.385, SHELF, -1.76, -0.16, 0.6);
  const book = stand('carnet', 0.16, -0.135, SHELF, -1.57, -0.16);
  stand('thermos', 0.112, -0.03, SHELF, -1.72, 0, 0.9);
  stand('tasse', 0.105, 0.062, SHELF, -1.54, 0, 1.2);
  const ball = stand('laine', 0.105, 0.165, SHELF - 0.004, -1.6, 0, 1);
  const photo = stand('photo', 0.138, 0.79, SHELF, -1.57, -0.05);
  stand('coquillage', 0.07, 0.9, SHELF, -1.55, -0.1, 0.8);
  // It rolls, the rest slides
  const round = ball.userData.height * 0.4;
  ball.geometry.translate(0, -round, 0);
  ball.position.y += round;
  loose.find((l) => l.mesh === ball).rolls = 0.8 / round;
  stand('livres', 0.31, -0.32, 1.14, -1.16, 0, 0.3);
  const seat = stand('siege', 0.74, -0.62, 0.78, -0.78, 0, 0);
  cab.add(seat);

  // Cassettes, on the engine cover beside the books. The one that plays is in the set.
  const tapes = ['ete', 'brahms', 'selon'].map((id, i) => ({ id, mesh: stand(`cassette-${id}`, 0.112, -0.125 + i * 0.062, 1.16, -1.1 + i * 0.05, -0.32, 0) }));

  // Dials. The left one is the speedometer, the only one in the game.
  const hood = cutout('van-cadrans', 0.42, THREE.FrontSide);
  // From the road you see the back of them
  hood.add(new THREE.Mesh(hood.geometry, new THREE.MeshBasicMaterial({ map: artTexture('van-cadrans'), alphaTest: 0.5, side: THREE.BackSide, color: '#221a17' })));
  hood.position.set(0.42, SHELF + 0.088, -1.475);
  hood.rotation.x = -0.24;
  cab.add(hood);
  hood.material.emissive = new THREE.Color(); // it has its own lamps, lit with the headlights
  const DIALS = new THREE.Color(1.05, 0.62, 0.26);
  const needleMat = paint({ color: '#a33d34' }, { brushed: false });
  const needles = [[204, 188, 0.076], [470, 198, 0.058]].map(([u, v, long]) => {
    const needle = new THREE.Mesh(new THREE.PlaneGeometry(0.0045, long).translate(0, long * 0.34, 0), needleMat);
    needle.position.set((u / 640 - 0.5) * 0.42, (0.5 - v / 330) * hood.userData.height, 0.003);
    hood.add(needle);
    return needle;
  });
  needles[1].rotation.z = -0.5; // three quarters of a tank

  // Soft contact shadows under what stands on the shelf
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: artTexture('van-lueur'), color: '#120c14', transparent: true, depthWrite: false }), loose.length + 1);
  const m = new THREE.Matrix4();
  loose.forEach(({ mesh, x, rolls }, i) => pool.setMatrixAt(i, m.makeScale(mesh.geometry.parameters.width * 1.7, 1, 0.16).setPosition(x, (rolls ? SHELF : mesh.position.y) + 0.003, mesh.position.z)));
  pool.setMatrixAt(loose.length, m.makeScale(0.62, 1, 0.2).setPosition(0.42, SHELF + 0.004, -1.49));
  things.add(pool);

  // Overhead: visors with paper tucked behind, the mirror with a photograph
  flat('van-pare-soleil', 0.62, [-0.5, 2.18, -1.545], [0.2, 0.1, 0.02], things);
  flat('van-pare-soleil', 0.56, [0.56, 2.215, -1.555], [0.2, -0.03, -0.015], things);
  const papers = [];
  const pin = (name, w, x, y, z, turn, lift) => {
    const mesh = cutout(`van-${name}`, w);
    mesh.geometry.translate(0, -mesh.userData.height / 2, 0); // held by the top edge
    mesh.position.set(x, y, z);
    mesh.rotation.set(0, Math.atan2(EYE.x - x, EYE.z - z), turn, 'YXZ');
    things.add(mesh);
    papers.push({ mesh, turn, lift });
    return mesh;
  };
  pin('marees', 0.135, -0.66, 2.17, -1.47, 0.05, 1);
  pin('postale', 0.17, -0.45, 2.13, -1.48, -0.07, 0.8);
  pin('nocturne', 0.15, 0.72, 2.15, -1.49, 0.09, 0.8);
  pin('frere', 0.098, -0.135, 2.09, -1.455, 0.09, 0.15);
  pin('vignette', 0.075, -0.8, 1.64, -1.79, 0.1, 0);

  const mirror = new THREE.Group();
  mirror.position.set(0.06, 2.105, -1.44);
  mirror.scale.setScalar(0.78);
  mirror.rotation.set(-0.16, Math.atan2(EYE.x - 0.06, EYE.z + 1.44), 0, 'YXZ');
  const sky = new THREE.MeshBasicMaterial({ color: '#c9d2d0' });
  const seen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.045).translate(0, 0.008, -0.004), sky);
  const silver = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34 / 3), new THREE.MeshBasicMaterial({ map: artTexture('van-retro'), alphaTest: 0.5, alphaToCoverage: true }));
  mirror.add(silver, seen);
  things.add(mirror);
  const fish = pin('hareng', 0.15, 0.13, 2.06, -1.425, 0, 0);

  // The wireless is painted on the dashboard. Here is what lights up, and what your finger finds.
  const wireless = new THREE.Group();
  wireless.position.set(-0.25, 1.362, -1.392);
  wireless.rotation.x = -0.28;
  wireless.scale.setScalar(0.8);
  const dial = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.043), new THREE.MeshBasicMaterial({ color: '#ffb861', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  dial.position.set(0, 0.027, 0.004);
  // What it could not swallow, until somebody pulls it out
  const loop = kit().add(pipe([[0.03, -0.012, 0.004], [0.036, -0.03, 0.014], [0.022, -0.05, 0.018], [0.04, -0.075, 0.016], [0.026, -0.1, 0.02], [0.034, -0.12, 0.024]], 0.0032, 5), '#6b4a38').mesh(false);
  wireless.add(dial, loop);
  cab.add(wireless);

  // Glass: salt and dust in front, and the driver's pane that winds down
  const dusty = (geo, opacity) => new THREE.Mesh(geo, paint({ map: artTexture('van-vitre'), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, { brushed: false }));
  const screen = dusty(new THREE.PlaneGeometry(1.9, 0.83), 0.7);
  screen.position.set(0, 1.86, -1.745);
  screen.rotation.x = GLASS;
  const pane = dusty(new THREE.PlaneGeometry(0.84, 0.8), 0.55);
  const { uv } = pane.geometry.attributes; // a corner of the picture the wipers do not reach
  for (let i = 0; i < 4; i++) uv.setXY(i, 0.02 + uv.getX(i) * 0.16, 0.7 + uv.getY(i) * 0.28);
  pane.position.set(1.02, 1.86, -0.97);
  pane.rotation.y = -Math.PI / 2;
  cab.add(screen, pane);

  // Wheel, thin and too big, with tape where the hands go
  const wheel = new THREE.Group();
  wheel.position.set(0.42, 1.365, -1.2);
  wheel.rotation.x = TILT;
  const ring = kit().add(new THREE.TorusGeometry(RIM, 0.0105, 10, 64), '#2f2a2b').add(new THREE.SphereGeometry(0.046, 18, 10).scale(1, 1, 0.42), '#d8cba8');
  ring.add(new THREE.TorusGeometry(0.047, 0.006, 8, 28), '#7a3a35');
  for (const a of [0, 2.35, -2.35]) ring.add(pipe([[0, 0, -0.012], [Math.sin(a + Math.PI) * 0.13, Math.cos(a + Math.PI) * 0.13, -0.008], [Math.sin(a + Math.PI) * RIM, Math.cos(a + Math.PI) * RIM, 0]], 0.0062), '#8f8c80');
  for (const a of [0.55, 2.1]) ring.add(new THREE.TorusGeometry(RIM, 0.0135, 8, 14, 0.5), '#6b4a38', [0, 0, 0], [0, 0, a]);
  wheel.add(ring.mesh(false));
  const button = cutout('van-moyeu', 0.1, THREE.FrontSide);
  button.position.z = 0.024;
  wheel.add(button);
  // Pull knobs, and the key with its label
  const label = new THREE.Group();
  const pulls = kit();
  for (const [x, hex] of [[0.845, '#d8cba8'], [0.77, '#a8483a']]) pulls.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.03, 8), '#8f8c80', [x, 1.382, -1.35], [Math.PI / 2, 0, 0]).add(new THREE.SphereGeometry(0.0165, 16, 12).scale(1, 1, 0.75), hex, [x, 1.382, -1.332]);
  pulls.add(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 14), '#a9a48f', [0.695, 1.382, -1.352], [Math.PI / 2, 0, 0]).add(softBox(0.02, 0.026, 0.004, 0.0015), '#c9b768', [0.695, 1.382, -1.338], [0, 0, 0.3]);
  cab.add(pulls.mesh(false));
  label.position.set(0.695, 1.374, -1.334);
  label.add(kit().add(pipe([[0, 0, 0], [0.002, -0.014, 0.002], [0, -0.03, 0.001]], 0.0012, 5), '#d8cba8').mesh(false));
  const tag = cutout('van-etiquette', 0.042);
  tag.position.y = -0.062;
  label.add(tag);
  cab.add(label);
  cab.add(wheel);

  const hands = [-1, 1].map((side) => {
    const g = arm(side);
    // From the elbow to the shoulder, only seen from outside
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 1, 6, 14).rotateX(Math.PI / 2), g.userData.wool[2]);
    cab.add(g, upper);
    g.visible = upper.visible = false; // update() puts them on the wheel. Before that, on the title, they would lie on the road.
    return { g, side, upper, elbow: new THREE.Vector3(0.42 + side * 0.3, 1.13, -0.56), shoulder: new THREE.Vector3(0.42 + side * 0.18, 1.46, SEAT[1]) };
  });
  const driver = createCutout(VIEWS[4], TALL);
  driver.castShadow = driver.receiveShadow = false;
  body.add(driver);
  // The wing mirrors. If you can see one from behind, whoever drives can see you: the right one has their face in it.
  const glasses = [-1, 1].map((s) => {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.204), new THREE.MeshBasicMaterial());
    glass.position.set(s * 1.25 - s * Math.sin(0.2) * 0.02, 1.88, -1.84 + Math.cos(0.2) * 0.02);
    glass.rotation.y = -s * 0.2;
    cab.add(glass);
    return glass;
  });
  const [mirrored, reflection] = [glasses[1], new THREE.MeshBasicMaterial({ map: artTexture('van-miroir') })];
  const plain = glasses.map((g) => g.material);
  let waving = 0;
  let glad = 0; // seconds left to smile
  let sore = 0; // the same after a bad bump. Below 0, how long since the last one.
  let mood = ''; // the end of the name of a drawing: features() in people.py
  let sits = SEAT[1];
  // eye: where it is seen from. there: somebody sits at the wheel.
  const from = new THREE.Vector3();
  function sit(eye, there) {
    driver.visible = there;
    mirrored.material = there ? reflection : plain[1];
    for (const h of hands) h.there = there;
    if (!there) return;
    body.worldToLocal(from.copy(eye));
    const side = Math.atan2(from.x - 0.42, -from.z - 0.6); // 0 from the front, half a turn from behind, above 0 on the driver's side
    const view = Math.round((Math.abs(side) / Math.PI) * 4);
    driver.show(VIEWS[view] + (view < 2 ? mood : ''));
    reflection.map = artTexture(`van-miroir${mood}`);
    driver.geometry = BUST[+(side < 0)];
    // From the driver's side, three quarters front, they show in the door window. Closer to the wheel only their sleeve would.
    sits = lerp(SEAT[1], SEAT[0], smoothstep(1.4, 0.7, side) * smoothstep(0, 0.25, side));
  }

  // Gear lever. Second sticks.
  const lever = new THREE.Group();
  lever.position.set(0.12, 0.86, -1.14);
  const knob = new THREE.Vector3(-0.02, 0.54, 0.12);
  lever.add(kit().add(pipe([[0, 0, 0], [0.02, 0.22, -0.02], [-0.02, 0.52, 0.115]], 0.009), '#8f8c80').add(new THREE.SphereGeometry(0.03, 16, 12), '#3a2f30', knob.toArray()).mesh(false));
  const face = cutout('van-pommeau', 0.056);
  face.position.copy(knob).addScaledVector(EYE.clone().sub(lever.position).sub(knob).normalize(), 0.0305);
  face.rotation.set(-0.5, 0.4, 0, 'YXZ');
  lever.add(face);
  things.add(lever);

  // What you can take, press or pull. A see-through corner of a painting is not a hit.
  const touchables = [];
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const touch = (object, name, act, hit, up = 0) => {
    object.userData.touch = { name, act };
    if (hit) object.add(new THREE.Mesh(new THREE.BoxGeometry(...hit).translate(0, up, 0), unseen));
    else if (object.isMesh) {
      const { data, width, height } = object.material.map.image; // now: a telephone lets go of it later
      object.raycast = (ray, hits) => {
        const found = [];
        THREE.Mesh.prototype.raycast.call(object, ray, found);
        hits.push(...found.filter(({ uv }) => data[(Math.floor(uv.y * (height - 1)) * width + Math.floor(uv.x * (width - 1))) * 4 + 3] > 90));
      };
    }
    touchables.push(object);
  };
  touch(map, 'La carte', 'map');
  touch(book, 'Le carnet', 'book');
  touch(photo, 'L’appareil photo', 'photo');
  touch(cards, 'Les fiches d’Ishbel', 'cards');
  touch(wheel, 'Klaxonner', 'horn');
  touch(wireless, 'La radio', 'radio', [0.32, 0.15, 0.05]);
  touch(mirror, 'Voir la route de loin', 'seat', [0.34, 0.12, 0.03]);

  const wipers = [0.5, -0.36].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, 1.455, -1.93);
    g.rotation.x = GLASS;
    g.add(kit().add(pipe([[0, 0, 0], [0.004, 0.2, 0.012], [0, 0.4, 0]], 0.007), '#4a4a50').add(softBox(0.016, 0.46, 0.014, 0.006), '#25252b', [0, 0.38, 0]).mesh(false));
    cab.add(g);
    touch(g, 'Les essuie-glaces', 'wipers', [0.09, 0.56, 0.05], 0.36);
    return g;
  });

  // On the door, and far enough from the end of the dashboard to go all the way round
  const crank = new THREE.Group();
  crank.position.set(1, 1.385, -1.185);
  const handle = new THREE.Vector3(-0.066, 0.095, 0);
  const across = [0, 0, Math.PI / 2];
  crank.add(kit().add(new THREE.CylinderGeometry(0.026, 0.034, 0.014, 18), '#8f8c80', [-0.007, 0, 0], across).add(pipe([[-0.012, 0, 0], [-0.034, 0.012, 0], [-0.038, 0.095, 0]], 0.0085), '#a9a48f').add(new THREE.CapsuleGeometry(0.015, 0.026, 6, 14), '#2f2a2b', handle.toArray(), across).mesh(false));
  touch(crank, 'La vitre', 'window', [0.18, 0.24, 0.24]);
  cab.add(crank);

  // The stalk behind the wheel, its tip just past the right hand
  const stalk = new THREE.Group();
  stalk.position.copy(wheel.position);
  stalk.rotation.x = TILT;
  const tip = [0.275, 0.115, -0.045];
  stalk.add(kit().add(pipe([[0, 0, -0.075], [0.12, 0.035, -0.07], tip], 0.006), '#4a4a50').add(new THREE.CapsuleGeometry(0.012, 0.034, 6, 14), '#2f2a2b', tip, [0, 0, -1.17]).mesh(false));
  const flick = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), unseen);
  flick.position.fromArray(tip);
  stalk.add(flick);
  touch(stalk, 'Appel de phares', 'flash');
  cab.add(stalk);

  // What kit() built is lit like the paintings around it
  const solid = inside({ vertexColors: true });
  for (const g of [cab, things]) g.traverse((o) => { if (o.material?.vertexColors && !o.material.map) o.material = solid; });

  // ---- movement ----
  // Cloth hangs from its rail, and the ripple runs down it
  for (const c of curtains) {
    const { height } = c.userData;
    const w = 0.36; // drawn back to the wall, or it hides the window in every bend
    c.geometry = new THREE.PlaneGeometry(w, height, 3, 12).translate(w / 2 - 0.08, -height / 2, 0);
    c.userData.hung = c.geometry.attributes.position.clone();
  }
  const slosh = spring(14, 1.6);
  const sway = spring(60, 1.4);
  let before = 0; // speed, a frame ago
  let lap = 0; // 1 when the engine is off: the hands slip down the wheel
  const slide = spring(60, 9);
  const dangle = spring(38, 1.1);
  const GEARS = [[0, 0], [-1, 1], [-1, -1], [0, 1], [0, -1]]; // neutral, then 1 to 4 on the gate
  let gear = 0;
  let shift = 0; // 1 when the hand leaves the wheel, 0 when it is back
  let open = 0;
  let wound = 0; // how far the crank is, 0 shut to 1 open
  let winding = 0; // 1 when the right hand is on it
  const grip = new THREE.Vector3();
  const reach = new THREE.Vector3();

  function update(dt, clock, state, darkness) {
    things.visible = state.inCab || state.braking; // on foot the handbrake is on, and you may look in
    body.updateWorldMatrix(true, false); // where it is now, or at full speed the sun falls 25 cm away from the window
    sun.uCab.value.copy(body.matrixWorld).invert();
    sun.uSunIn.value.copy(state.sunDir).transformDirection(sun.uCab.value);
    const speed = Math.abs(state.speed);
    const pull = state.steerAngle * state.speed;
    const alive = (valueNoise2D(clock * 0.9, 7) - 0.5) * 0.16 * Math.min(1, speed / 7); // nobody holds a wheel quite still
    wheel.rotation.z = state.steerAngle * 2.1 + alive;
    const push = dt ? clamp((state.speed - before) / dt, -8, 8) : 0;
    before = state.speed;
    needles[1].rotation.z = -0.5 + clamp(slosh.step((state.grade || 0) * 0.7 + push * 0.03 + state.suspRoll, dt), -0.4, 0.4);
    label.rotation.z = clamp(sway.step(-pull * 0.035 + Math.sin(clock * 53) * (state.jolt || 0) * 0.05, dt), -0.7, 0.7);
    lap += ((state.running || state.throttle ? 0 : 1) - lap) * (1 - Math.exp(-dt * 1.8));
    needles[0].rotation.z = 2.27 - Math.min(speed * 3.6, 60) * 0.0757 + Math.sin(clock * 31) * 0.008;

    const wanted = speed < 0.3 ? 0 : [1, 2, 3, 4].find((g) => speed < g * 3.4 + (g < gear ? -0.6 : 0.2)) || 4;
    if (wanted !== gear && shift <= 0) {
      gear = wanted;
      shift = 1;
    }
    shift = Math.max(0, shift - dt / (gear === 2 ? 1.5 : 0.85));
    const away = Math.sin(clamp(shift, 0, 1) * Math.PI);
    const [gx, gz] = GEARS[gear];
    const catchy = gear === 2 && shift > 0.25 && shift < 0.6 ? Math.sin(clock * 60) * 0.02 : 0;
    const k = 1 - Math.exp(-dt * 11);
    lever.rotation.z = lerp(lever.rotation.z, -gx * 0.07, k) + catchy + Math.sin(clock * 47) * 0.0025;
    lever.rotation.x = lerp(lever.rotation.x, -gz * 0.09, k);

    // Two turns by hand, slower at the bottom where the arm pulls back up. The pane goes with the crank.
    const wanting = state.windowOpen ? 1 : 0;
    if (!state.inCab) wound = wanting;
    winding = clamp(winding + (wound === wanting ? -dt : dt) / 0.24, 0, 1);
    if (winding === 1) wound = clamp(wound + Math.sign(wanting - wound) * (dt / 1.9), 0, 1);
    const turns = smoothstep(0, 1, wound) * Math.PI * 4;
    crank.rotation.x = turns + Math.sin(turns) * 0.3;
    open = crank.rotation.x / (Math.PI * 4);
    pane.position.y = 1.86 - open * 0.7;
    stalk.rotation.y = lerp(stalk.rotation.y, state.flashing ? -0.2 : 0, 1 - Math.exp(-dt * 32));
    waving = Math.max(0, waving - dt);
    glad = Math.max(0, glad - dt);
    sore -= dt;
    if (state.jolt > 0.5 && sore < -5) sore = 0.6;
    mood = glad ? '-sourit' : sore > 0 ? '-grimace' : clock % 4.1 < 0.13 || clock % 6.7 < 0.13 ? '-cligne' : '';
    driver.position.set(0.42 - state.suspRoll * 0.5, 1.79 + Math.sin(clock * 23) * (state.jolt || 0) * 0.015 - TALL * 0.861, sits);
    driver.rotation.z = -state.suspRoll * 0.6;
    for (const { g, side, upper, elbow, shoulder, there } of hands) {
      g.visible = state.inCab || !!there; // nobody at the wheel, no arms
      upper.visible = g.visible && !state.inCab;
      g.children[3].scale.y = upper.visible ? (FOREARM - 0.088) / 0.62 : 1;
      if (!g.visible) continue;
      shoulder.z = sits;
      const a = side * lerp(0.86, 1.62, lap) - wheel.rotation.z * 0.6;
      grip.set(Math.sin(a) * RIM, Math.cos(a) * RIM, 0.012).applyEuler(wheel.rotation.clone().set(TILT, 0, 0)).add(wheel.position);
      if (side < 0) grip.lerp(reach.copy(knob).applyEuler(lever.rotation).add(lever.position).add({ x: 0, y: 0.02, z: 0.01 }), THREE.MathUtils.smoothstep(away, 0.15, 0.85));
      else if (winding) grip.lerp(reach.copy(handle).applyEuler(crank.rotation).add(crank.position), smoothstep(0, 1, winding));
      else if (waving) grip.lerp(reach.set(0.66, 1.76 + Math.sin(clock * 11) * 0.012, -1.14), clamp(Math.min(waving, 1.3 - waving) * 5, 0, 1));
      g.position.copy(grip);
      for (const w of g.userData.wool) w.emissive.copy(indoors).multiply(w.color).multiplyScalar(state.inCab ? 1 : 0);
      reach.copy(elbow);
      g.lookAt(from.copy(reach).applyMatrix4(cab.matrixWorld)); // +Z towards the elbow
      if (!upper.visible) continue;
      reach.sub(grip).normalize().multiplyScalar(FOREARM).add(grip); // where the sleeve ends
      upper.position.copy(reach).add(shoulder).multiplyScalar(0.5);
      upper.scale.z = reach.distanceTo(shoulder);
      upper.lookAt(from.copy(shoulder).applyMatrix4(cab.matrixWorld));
    }
    const { on, clear, tape, fixed } = state.radio;
    loop.visible = !fixed;
    dial.material.opacity = lerp(dial.material.opacity, on ? 0.34 + 0.3 * clear : 0, 1 - Math.exp(-dt * 16));
    for (const m of plain) m.color.copy(sky.color).multiplyScalar(0.8);
    reflection.color.setScalar(0.9 - darkness * 0.62);
    if (!things.visible) return;
    for (const t of tapes) t.mesh.visible = state.tapes.includes(t.id) && tape !== t.id;

    // Everything on the shelf slides a little out of the bend, and comes back
    const s = slide.step(pull * 0.0045, dt);
    const buzz = Math.sin(clock * 71) * (0.0005 + speed * 0.00006);
    for (const { mesh, x, weight, rolls } of loose) {
      mesh.position.x = x + clamp(s * weight, -0.035, 0.035) + buzz * weight;
      mesh.rotation.z = rolls ? -clamp(s * weight, -0.05, 0.05) * rolls : -s * weight * 1.3;
    }
    fish.rotation.z = dangle.step(clamp(pull * 0.05, -0.45, 0.45) + Math.sin(clock * 1.1) * 0.02, dt);
    fish.rotation.y = 0.35 + Math.sin(clock * 0.63) * 0.35;

    // The wind comes in, paper lifts
    const gust = (0.04 + open * (0.18 + speed * 0.022)) * (0.4 + valueNoise2D(clock * 1.7, 3));
    papers.forEach(({ mesh, turn, lift }, i) => {
      if (!lift) return;
      const f = valueNoise2D(clock * (2 + open * 7), i * 9.1);
      mesh.rotation.x = -gust * lift * (0.3 + f * 1.2);
      mesh.rotation.z = turn + (f - 0.5) * gust * 0.4 * lift;
    });
    map.rotation.x = -0.16 - gust * 0.12 * valueNoise2D(clock * 5, 2);
    curtains.forEach((c, i) => {
      const { position: p } = c.geometry.attributes;
      const { hung, height } = c.userData;
      for (let k = 0; k < p.count; k++) {
        const d = -hung.getY(k) / height;
        const run = Math.sin(clock * 2.6 + i * 2 - d * 4.5 + hung.getX(k) * 5);
        p.setZ(k, d * d * ((i ? 0.3 : 0.12) * gust * run + state.suspRoll * 0.25));
        p.setX(k, hung.getX(k) + d * d * (0.16 * gust * Math.sin(clock * 1.9 - d * 3 + i) - state.suspRoll * 0.3));
      }
      p.needsUpdate = true;
    });

    // By night the lamp in the back and the dials do the work, and the road has the light
    const n = darkness * darkness;
    indoors.setRGB(0.3 - n * 0.12, 0.28 - n * 0.145, 0.26 - n * 0.17);
    hood.material.emissive.setRGB(0.25, 0.23, 0.2).lerp(DIALS, state.headlights ? 0.8 : 0);
    // The shelves behind you, sliding across the mirror as the van leans
    silver.material.color.setScalar(0.72 + darkness * 0.3);
    seen.position.x = state.suspRoll * 0.05;
    for (const w of shelves) w.material.color.setScalar(0.66 + darkness * 0.36);
  }

  return { touchables, wipers, sky, update, sit, smile: () => (glad = 2.2), wave: () => ([waving, glad] = [1.3, 2.6]), showRoom(on, back) {
      for (const mesh of backdrop) mesh.visible = !on;
      cab.visible = !back;
      if (back) things.visible = false;
    } };
}
