import * as THREE from 'three';
import { outside, OUT } from './flora.js';
import { fbm2D, seededRandom } from './noise.js';
import { artTexture, card, CLOUD_GLSL, lin, wind } from './paint.js';
import { AIR_GLSL } from '../render/air.js';

// What grows in the lochs, after a photograph Theo took: weed on the bed, thin stems far apart, straw lying on the water.
// The stems and the reeds are ordinary cards (props.js plants them). Here is what they leave upside down in the water.
const KINDS = {
  // On the bed. aOwn.y: how deep it is
  weed: { order: 1.45, reach: 30, at: /* glsl */ `
    vec3 at = vec3(root.x, ground - aOwn.y, root.y);
    vDeep = max(aOwn.y - position.y * aRoot.w, 0.0);
    at += right * (position.x * aRoot.w * ASPECT + sin(uTime * 0.6 + root.x * 0.9 + position.y * 2.2) * 0.09 * aRoot.w * position.y) + vec3(0.0, position.y * aRoot.w, 0.0);`,
  ink: /* glsl */ `
    c = mix(c * vec3(2.0, 1.4, 0.75) * exp(-vDeep * vec3(0.6, 1.0, 1.6)), ${lin('#10161c')} * (uHorizon * 0.8 + 0.05), 1.0 - exp(-vDeep * 1.2));
    a *= smoothstep(0.0, 0.25, vUp) * 0.9;` },
  // Flat on the water. aOwn.y: which way it lies
  straw: { order: 1.55, reach: 150, at: /* glsl */ `
    vec2 along = vec2(cos(aOwn.y), sin(aOwn.y)), lie = vec2(position.x, (position.y - 0.5) / ASPECT) * aRoot.w;
    root += vec2(0.92, 0.39) * sin(uTime * 0.23 + root.x * 0.3) * 0.12;
    vec3 at = vec3(root.x + along.x * lie.x - along.y * lie.y, ground, root.y + along.y * lie.x + along.x * lie.y);
    at = cameraPosition + (at - cameraPosition) * 0.994;`,
  ink: 'c *= 1.05;' },
  // The image of a card, seen where the line to it goes through the water. aOwn.y: how high its foot is over the water
  image: { order: 1.6, reach: 110, at: /* glsl */ `
    vUp = max(position.y, -aOwn.y / aRoot.w); // it begins where the water cuts the card
    vDeep = aOwn.y + vUp * aRoot.w;
    float eye = max(cameraPosition.y - ground, 0.3);
    vec3 at = vec3(root.x, ground, root.y) + right * position.x * aRoot.w * ASPECT;
    at.xz = cameraPosition.xz + (at.xz - cameraPosition.xz) * eye / (eye + vDeep);
    at = cameraPosition + (at - cameraPosition) * 0.992;`,
  ink: /* glsl */ `
    c *= vec3(0.34, 0.4, 0.46);
    a *= smoothstep(0.28, 0.5, pNoise(vec2(vMapUv.x * 9.0, vUp * 24.0 - uTime * 0.8)) + 0.5 - vUp * 0.55) * 0.8; // whole at the foot, then in pieces` },
};

const vertex = ({ at, reach }) => /* glsl */ `
  attribute vec4 aRoot; // x, the level of the water, z, and its size in metres
  attribute vec2 aOwn;
  uniform vec3 uZenith, uHorizon, uSunColor;
  uniform float uSunStrength;
  varying vec2 vMapUv;
  varying vec3 vLight, vClear, vVeil;
  varying float vUp, vDeep, vShown;
  ${AIR_GLSL}
  ${CLOUD_GLSL}
  void main() {
    vec2 root = aRoot.xz;
    float ground = aRoot.y, far = distance(root, cameraPosition.xz);
    vShown = smoothstep(${reach.toFixed(1)}, ${(reach * 0.7).toFixed(1)}, far);
    if (vShown <= 0.0) { ${OUT} }
    ${outside(4)}
    vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
    vUp = position.y;
    vDeep = 0.0;
    ${at}
    // The same drawing as billboard() in paint.js picks for a card with this root
    float own = pHash(floor(aRoot.xz * 8.0) + 0.5);
    vMapUv = vec2((floor(own * 4.0) + 0.5 + (uv.x - 0.5) * (fract(own * 57.0) < 0.5 ? -1.0 : 1.0)) / 4.0, uv.y + vUp - position.y);
    vLight = (uZenith * 0.55 + uHorizon * 0.3 + uSunColor * uSunStrength * 0.5) * cloudShade(aRoot.xz) * (0.8 + aOwn.x * 0.4);
    // The air in front of it, worked out at the corners: what it leaves of a colour, and what it adds
    vVeil = hazed(vec3(0.0), at - cameraPosition);
    vClear = hazed(vec3(1.0), at - cameraPosition) - vVeil;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
  }`;

const fragment = ({ ink }) => /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uHorizon;
  varying vec2 vMapUv;
  varying vec3 vLight, vClear, vVeil;
  varying float vUp, vDeep, vShown;
  ${CLOUD_GLSL}
  void main() {
    vec4 drawn = texture2D(uMap, vMapUv WOBBLE);
    float a = clamp((drawn.a - 0.2) * 1.5, 0.0, 1.0) * vShown;
    if (a < 0.02) discard;
    vec3 c = drawn.rgb * vLight;
    ${ink}
    gl_FragColor = vec4(c * vClear + vVeil, 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= a;
  }`;

// spots: [x, z, size, own]
function plant(scene, sky, kind, name, loch, spots) {
  if (!spots.length) return;
  const rand = seededRandom(spots.length);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = card.index;
  for (const at of ['position', 'uv']) geo.setAttribute(at, card.attributes[at]);
  geo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap(([x, z, size]) => [x, loch.level, z, size])), 4));
  geo.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s) => [rand(), s[3]])), 2));
  geo.instanceCount = spots.length;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(loch.x, loch.level, loch.z), loch.r * loch.long * 1.3 + 3);
  const map = artTexture(name);
  const vertexShader = vertex(KINDS[kind]).replace('ASPECT', map.userData.aspect.toFixed(4));
  const fragmentShader = fragment(KINDS[kind]).replace('WOBBLE', kind === 'image' ? '+ vec2((pNoise(vec2(vUp * 17.0 - uTime * 0.9, uTime * 0.3)) - 0.5) * 0.011 * vUp, 0.0)' : '');
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...sky, ...wind, uMap: { value: map } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide }));
  mesh.name = `loch ${kind}`;
  mesh.renderOrder = KINDS[kind].order;
  scene.add(mesh);
}

// reeds: [x, z, height] on every shore already. stalks: the same, filled here.
export function createLochPlants(scene, world, sky, reeds, stalks) {
  const rand = seededRandom(1911);
  for (const loch of world.lochs) {
    const { x: cx, z: cz, r, long, level } = loch;
    const reach = r * long * 1.25;
    const depth = (x, z) => level - world.getTerrainHeight(x, z);
    const inside = (x, z) => loch.across(x, z) < 1;
    const size = (r / 30) ** 2;
    // A point in the water, metres from the shore, on this side
    const from = (way, off) => {
      let d = r * 0.4;
      while (loch.across(cx + Math.cos(way) * d, cz + Math.sin(way) * d) < 1) d += 0.3;
      return [cx + Math.cos(way) * (d - off), cz + Math.sin(way) * (d - off)];
    };

    const weed = [];
    for (let k = 0; k < 7000 * size; k++) {
      const [x, z] = [cx + (rand() * 2 - 1) * reach, cz + (rand() * 2 - 1) * reach];
      if (!inside(x, z)) continue;
      const deep = depth(x, z);
      if (deep < 0.22 || fbm2D(x * 0.13, z * 0.13, 3) * 0.5 + 0.5 < 0.42 + rand() * 0.14) continue;
      weed.push([x, z, Math.min(deep * 0.92, 0.5 + rand() * 0.9), deep]);
    }

    // The stems stand in one wide field, across the water from the road, and in two small ones. They get thinner towards the middle.
    const stems = [];
    const road = world.roadSamples.reduce((a, b) => (Math.hypot(b.x - cx, b.z - cz) < Math.hypot(a.x - cx, a.z - cz) ? b : a));
    const first = Math.atan2(cz - road.z, cx - road.x) + 0.35;
    for (const [way, wide, count, out] of [[first, 1.05, 620, 17], [first + 2.4, 0.5, 90, 7], [first + 4.2, 0.35, 40, 6]]) {
      for (let k = 0; k < count * size; k++) {
        const [x, z] = from(way + (rand() + rand() - 1) * wide, 0.8 + rand() ** 1.5 * out * Math.min(1, r / 24));
        if (inside(x, z)) stems.push([x, z, 0.42 + rand() * 0.5, level]);
      }
    }
    stalks.push(...stems);

    // The straw has drifted into rafts that follow the shore
    const straw = [];
    for (let raft = 0; raft < 3 + 6 * size; raft++) {
      const [way, off, n] = [raft ? rand() * 6.28 : first + 0.3, 1.6 + rand() * 6 * Math.min(1, r / 24), 5 + rand() * 13];
      for (let k = 0; k < n; k++) {
        const a = way + ((k / n - 0.5) * n * 0.62) / r;
        const [x, z] = from(a, off + Math.sin(k * 0.5 + raft) * 0.7 + rand() * 0.8);
        const [u, v] = from(a + 0.04, off);
        const [s, t] = from(a - 0.04, off);
        if (inside(x, z)) straw.push([x, z, 1.5 + rand() * 1.5, Math.atan2(v - t, u - s) + (rand() - 0.5) * 0.5]);
      }
    }

    const here = reeds.filter(([x, z]) => loch.across(x, z) < 1.03);
    const foot = ([x, z, h, y = world.getTerrainHeight(x, z)]) => [x, z, h, y - h * 0.05 - level];
    plant(scene, sky, 'weed', 'myriophylle', loch, weed);
    plant(scene, sky, 'straw', 'paille', loch, straw);
    plant(scene, sky, 'image', 'roseaux', loch, here.map(foot));
    plant(scene, sky, 'image', 'prele', loch, stems.map(foot));
  }
}
