import * as THREE from 'three';
import { seededRandom } from './noise.js';
import { LAND_GLSL } from './island.js';
import { artTexture, BACKLIT_GLSL, card, CLOUD_GLSL, cutoutMaterial, DRY_EDGE, MELT, paint, PHONE, SOFT, THROUGH, wind } from './paint.js';

// Many plants are beside or behind the lens. Their vertices stop here, before the dear part: reading the land.
// reach: metres it may stand up or lean out from its root
export const OUT = 'gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return;';
export const outside = (reach) => /* glsl */ `
  vec4 onScreen = projectionMatrix * viewMatrix * vec4(root.x, ground, root.y, 1.0);
  if (any(greaterThan(abs(onScreen.xy), onScreen.w + ${reach.toFixed(1)} * vec2(projectionMatrix[0][0], projectionMatrix[1][1])))) { ${OUT} }`;

// Everything here lives on a square that follows the camera and wraps around, so the whole
// island is covered with a fixed number of plants and nothing is rebuilt on the CPU.
// A plant keeps its size and its side wherever you look from. With the distance they only become fewer: each one melts away at its own,
// the small ones first, always before the edge of the square. Without a span the roots are given one by one.
const wrap = (span, ahead) => /* glsl */ `
  ${span ? /* glsl */ `
  vec2 look = normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-4);
  vec2 middle = cameraPosition.xz + look * ${(span * ahead).toFixed(1)};
  vec2 cell = aSeed.xy * ${span.toFixed(1)};
  vec2 root = cell + floor((middle - cell) / ${span.toFixed(1)} + 0.5) * ${span.toFixed(1)};
  float far = distance(root, cameraPosition.xz), last = ${span.toFixed(1)} * mix(0.38, 0.64, aSeed.w * 0.5 + fract(aSeed.x * 57.3 + aSeed.y * 91.7) * 0.5);` : `
  vec2 root = aSeed.xy;
  float far = distance(root, cameraPosition.xz), last = mix(170.0, 300.0, aSeed.w);`}
  vShown = smoothstep(last, last * 0.86, far) * smoothstep(0.9, 2.0, far); // and nothing brushes the lens
  if (vShown <= 0.0) { ${OUT} }
  float ground = landHeight(root);
  ${outside(4)}
  vec3 cover = textureLod(uCover, gridUv(root), 0.0).rgb;
  vec4 linesHere = textureLod(uLines, linesUv(root), 0.0); // the fourth is 0 around houses
  vec2 lines = linesHere.xy * 16.0;
  vec4 reliefHere = textureLod(uRelief, gridUv(root), 0.0);
  float flatness = landNormal(reliefHere).y;
  vec3 midBrush = textureLod(uBrush, mat2(0.8, 0.6, -0.6, 0.8) * root * 0.031, 0.0).rgb;
  vec3 farBrush = textureLod(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * root * 0.0045, 0.0).rgb;
  float moor = smoothstep(0.32, 0.62, cover.g + (midBrush.b - 0.5) * 0.7 + (farBrush.b - 0.5) * 0.5);`;

// x, z on the square, whether it grows, and its size. Plants of a clump come up together: how many, and how wide (part of the square).
function seeds(count, seed, clump = 1, wide = 0) {
  const rand = seededRandom(seed);
  const a = new Float32Array(count * 4).map(rand);
  for (let i = 0; i < count; i++) {
    const first = (i - (i % clump)) * 4;
    if (first === i * 4) continue;
    for (const k of [0, 1]) a[i * 4 + k] = a[first + k] + (a[i * 4 + k] - 0.5) * wide;
    a[i * 4 + 2] = Math.min(1, a[first + 2] * (0.9 + a[i * 4 + 2] * 0.3));
  }
  return new THREE.InstancedBufferAttribute(a, 4);
}

// Small plants: how many, on how wide a square, how tall, and where (a GLSL value from 0 to 1).
// clump: how many come up together, and over how many metres. ditch is 1 along the wet strip beside the road, drift gathers plants into beds.
const SPECIES = [
  { name: 'bruyere', count: 2600, span: 170, size: [0.4, 0.8], clump: [7, 6], sway: 0.06, where: 'moor * smoothstep(0.55, 0.66, drift) * step(3.0, ground)' },
  { name: 'fougere', count: 1900, span: 170, size: [0.9, 1.5], clump: [5, 4.5], sway: 0.075, where: 'max(smoothstep(0.57, 0.66, 1.0 - drift) * smoothstep(0.1, 0.5, moor), ditch * 0.3 * smoothstep(0.45, 0.6, farBrush.g)) * step(4.0, ground) * (1.0 - smoothstep(70.0, 110.0, ground))' },
  { name: 'roseaux', count: 2500, span: 170, size: [0.9, 1.6], clump: [8, 4], sway: 0.12, where: 'max(smoothstep(1.2, 2.0, ground) * smoothstep(8.0, 4.0, ground) * smoothstep(0.56, 0.62, midBrush.b), ditch * smoothstep(0.55, 0.62, midBrush.b)) * smoothstep(0.95, 0.985, flatness)' },
  { name: 'ajonc', count: 420, span: 230, size: [1.0, 2.0], clump: [3, 6], sway: 0.015, where: 'smoothstep(0.58, 0.66, farBrush.b) * (1.0 - moor) * smoothstep(14.0, 6.0, lines.x) * step(5.0, ground) * 0.9' },
  { name: 'linaigrette', count: 2100, span: 120, size: [0.5, 0.85], clump: [7, 4], sway: 0.17, where: 'moor * smoothstep(0.6, 0.68, midBrush.b * 0.75 + farBrush.g * 0.25) * step(6.0, ground)' },
  // Low things among the grazed grass, bog cushions on the moor, and what the sheep leave alone
  { name: 'pre', count: 5200, span: 84, size: [0.26, 0.5], clump: [4, 1.8], sway: 0.07, where: '(1.0 - moor) * smoothstep(0.36, 0.6, midBrush.g * 0.5 + (1.0 - midBrush.b) * 0.5) * 0.8 * step(2.4, ground)' },
  { name: 'mousse', count: 3400, span: 84, size: [0.22, 0.42], clump: [3, 1.6], sway: 0.02, where: 'moor * smoothstep(0.4, 0.62, midBrush.g * 0.6 + farBrush.g * 0.4) * 0.6 * smoothstep(0.93, 0.98, flatness) * step(4.0, ground)' },
  { name: 'champignon', count: 620, span: 76, size: [0.12, 0.2], clump: [4, 0.9], sway: 0, autumn: true, where: '(1.0 - moor) * smoothstep(0.56, 0.62, midBrush.g) * 0.75 * step(3.0, ground)' },
  // The dunes, and the top of every shore. Then what the last tides have thrown up, along the lines that island.js draws on the sand.
  { name: 'oyat', count: 2600, span: 130, size: [0.6, 1.1], clump: [8, 4], sway: 0.11, shore: true, where: 'max(smoothstep(0.12, 0.3, cover.b) * smoothstep(1.9, 2.5, ground) * smoothstep(9.0, 5.0, ground), smoothstep(3.6, 2.4, ground) * smoothstep(1.95, 2.3, ground) * 0.7) * smoothstep(0.4, 0.56, midBrush.b * 0.6 + midBrush.r * 0.4)' },
  { name: 'varech', count: 1300, span: 100, size: [0.22, 0.5], clump: [4, 2.4], sway: 0, shore: true, where: '(smoothstep(0.1, 0.02, min(abs(level - 0.86), min(abs(level - 1.22), abs(level - 1.74)))) * smoothstep(0.42, 0.56, midBrush.r) + 0.05 * smoothstep(1.3, 0.5, ground)) * step(0.3, ground) * smoothstep(2.4, 2.0, ground)' },
  // The big ones that pass right in front of the lens
  { name: 'ombelle', count: 5200, span: 150, size: [1.7, 2.8], clump: [3, 3], sway: 0.05, lens: true, where: 'smoothstep(6.0, 4.4, lines.x) * smoothstep(0.52, 0.62, midBrush.b) * 0.6 * step(4.0, ground)' },
  { name: 'ronce', count: 2400, span: 150, size: [0.9, 1.5], clump: [2, 3], sway: 0.012, lens: true, where: 'smoothstep(6.4, 4.8, lines.x) * smoothstep(0.42, 0.34, midBrush.b) * 0.6 * step(4.0, ground)' },
];

export function createFlora(scene, world) {
  const winter = world.land.uWinter = { value: 0 };
  const gorse = [];
  const autumn = []; // gone by January
  for (const [i, sp] of SPECIES.entries()) {
    const place = {
      id: sp.name,
      uniforms: world.land,
      header: `attribute vec4 aSeed;\n${LAND_GLSL}\n${CLOUD_GLSL}\n${BACKLIT_GLSL}`,
      body: /* glsl */ `
        ${wrap(sp.span, 0.32)}
        float drift = midBrush.b * 0.6 + farBrush.b * 0.5 - 0.05;
        float ditch = smoothstep(3.2, 3.8, lines.x) * smoothstep(6.0, 4.6, lines.x);
        ${sp.shore ? 'float level = ground + (textureLod(uBrush, root.yx * 0.011, 4.0).b - 0.5) * 0.5 + (midBrush.b - 0.5) * 0.34;' : ''}
        float chance = (${sp.where}) * smoothstep(0.72, 0.86, flatness) * ${sp.shore ? '1.0' : '(1.0 - cover.b)'} * (1.0 - linesHere.b) * linesHere.a
          * smoothstep(${sp.lens ? '3.2, 3.9' : '3.0, 3.6'}, lines.x) * smoothstep(0.9, 1.6, lines.y);
        float tall = smoothstep(0.0, 0.1, chance - aSeed.z) * mix(${sp.size[0].toFixed(2)}, ${sp.size[1].toFixed(2)}, aSeed.w);
        ${sp.lens
          // The lens would run into it. Measured in metres to the side, which hardly change as you drive: gone once, it does not come back.
          ? 'vec3 seen = (viewMatrix * vec4(root.x, ground, root.y, 1.0)).xyz;\nvShown *= 1.0 - smoothstep(10.0, 6.0, -seen.z) * smoothstep(1.8, 1.0, abs(seen.x));'
          : ''}
        trod = pressed(root);
        cardOrigin = vec3(root.x, ground - tall * 0.04, root.y);
        cardMatrix = mat4(tall * ASPECT, 0, 0, 0, 0, tall, 0, 0, 0, 0, 1, 0, cardOrigin, 1);
        vec3 light = cloudShade(root);
        vThrough = backlit(cardOrigin, light.x) * smoothstep(0.1, 0.7, uv.y) * 0.7;
        vTint = light * (0.78 + 0.4 * fract(aSeed.x * 91.0)) * mix(vec3(1.05, 0.98, 0.9), vec3(0.94, 1.0, 1.06), fract(aSeed.y * 53.0));`,
    };
    const mat = cutoutMaterial(sp.name, sp.sway, place);
    place.body = place.body.replace('ASPECT', mat.userData.aspect.toFixed(4));
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = card.index;
    for (const name of ['position', 'normal', 'uv']) geo.setAttribute(name, card.attributes[name]);
    geo.setAttribute('aSeed', seeds(sp.count, 500 + i, sp.clump[0], sp.clump[1] / sp.span));
    geo.instanceCount = sp.count;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = sp.name;
    if (sp.autumn) autumn.push(mesh);
    if (sp.name === 'ajonc') gorse.push(mat);
    if (sp.shore) mesh.userData.shore = { under: sp.name === 'oyat' ? 9 : 2.4, within: sp.span * 0.64 };
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
  const many = PHONE ? 0.6 : 1;
  scene.add(createGrass(world, { count: 30000 * many, span: 44, size: 0.8, carpet: true })); // the turf at your feet
  scene.add(createGrass(world, { count: 38000 * many, span: 112, size: 1 }));
  scene.add(createGrass(world, { count: 9000 * many, span: 175, size: 1.65 }));
  scene.add(...createPlantation(world));
  function season(round) {
    winter.value = wind.uSnow.value = round === 1 ? 1 : 0;
    world.land.uSpring.value = round === 2 ? 1 : 0;
    for (const mesh of autumn) mesh.visible = round === 0;
    for (const mat of gorse) mat.color.set(round === 2 ? '#ffffff' : '#9fa9a4');
    // In flower on the slopes, and at the foot of the walls too
    const [bare, bloom] = [artTexture('ajonc'), artTexture('ajonc-fleuri')];
    scene.traverse(({ material: mat }) => { if (mat?.map === bare || mat?.map === bloom) mat.map = round === 2 ? bloom : bare; });
  }
  return { season };
}

// Painted tufts. The drawing is grey, the land under it gives the colour.
function createGrass(world, { count, span, size, roots, carpet = false }) {
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = card.index;
  for (const name of ['position', 'normal', 'uv']) geo.setAttribute(name, card.attributes[name]);
  geo.setAttribute('aSeed', roots ? new THREE.InstancedBufferAttribute(new Float32Array(roots), 4) : seeds(count, 93 + span));
  geo.instanceCount = count;

  const mat = paint({ map: artTexture('herbe'), ...SOFT }, { brushed: false });
  mat.defines.DRAWN = '';
  mat.customProgramCacheKey = () => `grass${span}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind, world.land);
    shader.vertexShader = `uniform float uWinter; attribute vec4 aSeed;\nvarying vec3 vFoot;\nvarying vec3 vTip;\nvarying float vUp;\nvarying float vShown;\nvarying float vThrough;\n${LAND_GLSL}\n${CLOUD_GLSL}\n${BACKLIT_GLSL}\n${shader.vertexShader}`
      .replace('#include <defaultnormal_vertex>', `${wrap(span, 0.3)}\nvec3 transformedNormal = mat3(viewMatrix) * landNormal(reliefHere);`)
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        // Tufts gather where the brush was pressed hardest
        float bed = smoothstep(0.46, 0.62, midBrush.r * 0.3 + aSeed.w * 0.25 + midBrush.b * 0.5 + moor * 0.11);
        float room = smoothstep(0.74, 0.88, flatness) * (1.0 - smoothstep(0.25, 0.5, cover.b)) * (1.0 - smoothstep(0.3, 0.6, linesHere.b))
          * smoothstep(3.0, 4.4, lines.x + (midBrush.r - 0.5) * 1.6) * smoothstep(0.6, 1.3, lines.y) * smoothstep(1.0, 2.2, ground) * ${carpet ? '(0.45 + 0.55 * bed) * smoothstep(0.24, 0.4, midBrush.r * 0.45 + aSeed.w * 0.55)' : span ? 'bed' : '1.0'};
        // Meadow is grazed short, moor grass stands and leans
        float tall = room * mix(0.4, 0.8, moor) * (0.6 + aSeed.w * 0.7) * ${Math.sqrt(size).toFixed(2)} * step(0.06, room);
        tall *= step(fract(aSeed.x * 313.0), 1.0 - 0.45 * uWinter * smoothstep(92.0, 106.0, ground + (farBrush.b - 0.5) * 52.0)); // the snow has covered some, where it lies: see SNOWLINE in island.js
        float wide = mix(tall * 2.2, tall + 0.5, 0.6) * ${size.toFixed(1)} * step(0.01, tall) * step(0.001, vShown);
        vec3 cardRight = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
        float gust = gustAt(root);
        float wave = sin(uTime * 2.3 + root.x * 0.5 + aSeed.z * 6.3) * (0.2 + gust * 0.34) + gust * 1.25;
        vec3 push = vec3(0.92, 0.0, 0.38) * wave * (0.2 + uWind * 0.85) * tall * position.y * position.y;
        vec3 trod = pressed(root);
        trod.x += 0.46 * uWinter;
        trod.z *= 1.0 - 0.38 * uWinter;
        push += vec3(trod.x, 0.0, trod.y) * position.y * tall;
        vec4 grassWorld = vec4(vec3(root.x, ground - 0.04, root.y) + cardRight * position.x * wide + push, 1.0);
        grassWorld.y += position.y * tall * trod.z * (1.0 - 0.3 * gust * uWind);
        vMapUv.x = (floor(aSeed.z * 4.0) + 0.5 + (uv.x - 0.5) * (fract(aSeed.z * 37.0) < 0.5 ? -1.0 : 1.0)) / 4.0;
        float tone = clamp(0.34 + (midBrush.r - 0.5) * 0.4 + (aSeed.w - 0.5) * 0.45 + (farBrush.b - 0.5) * 1.1, 0.0, 1.0);
        vec3 sunny = cloudShade(root);
        vThrough = backlit(vec3(root.x, ground, root.y), sunny.x) * smoothstep(0.0, 0.8, position.y);
        vec3 light = sunny * mix(0.8, 1.16, smoothstep(0.25, 0.75, midBrush.b * 0.45 + farBrush.b * 0.6)) * (1.0 - 0.7 * underVans(root, 0.5));
        float dry = bleach(root);
        vFoot = turf(moor, dry, tone * 0.8, 0.5) * light;
        vTip = turf(moor, dry, min(tone + 0.32, 1.0), 0.5) * light * (1.0 + gust * (0.35 + uWind * 0.45));
        vTip = mix(vTip, vec3(0.69, 0.61, 0.43) * light, uWinter * 0.55);
        vUp = position.y;
        vec4 mvPosition = viewMatrix * grassWorld;
        gl_Position = projectionMatrix * mvPosition;`
      )
      // Shadow is read at the root so a tuft is lit as one piece
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(root.x, ground + 0.05, root.y, 1.0);');
    shader.fragmentShader = `varying vec3 vFoot;\nvarying vec3 vTip;\nvarying float vUp;\nvarying float vShown;\nvarying float vThrough;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', /* glsl */ `
        diffuseColor.a *= smoothstep(0.02, 0.3, vUp + (diffuseColor.g - 0.4) * 0.3); // the foot melts into the ground
        ${DRY_EDGE}
        ${MELT}
        diffuseColor.rgb = mix(vFoot, vTip, clamp(vUp * 1.2 + (diffuseColor.g - 0.4) * 0.4, 0.0, 1.0)) * mix(1.0, 0.72 + diffuseColor.g * 0.6, smoothstep(0.05, 0.5, vUp));`)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <lights_fragment_end>', THROUGH);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `herbe ${span}`;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

// What nobody mows: tufts at the foot of walls and houses, and the odd plant that likes the shelter.
// tufts: [x, z, ...], plants: { name: [[x, z, height, y if not on the ground], ...] }
export function createShelter(world, tufts, plants) {
  const group = new THREE.Group();
  const roots = [];
  const rand = seededRandom(404);
  for (let i = 0; i < tufts.length; i += 2) roots.push(tufts[i], tufts[i + 1], rand(), rand());
  group.add(createGrass(world, { count: roots.length / 4, span: 0, size: 1.15, roots }));
  const place = { id: 'shelter', uniforms: {}, header: CLOUD_GLSL, body: 'vTint = cloudShade(cardOrigin.xz) * (0.75 + 0.4 * pHash(cardOrigin.xz));' };
  for (const [name, spots] of Object.entries(plants)) {
    const mat = cutoutMaterial(name, name === 'casier' ? 0 : 0.03, place);
    const mesh = new THREE.InstancedMesh(card, mat, spots.length);
    const m = new THREE.Matrix4();
    spots.forEach(([x, z, h, y = world.getTerrainHeight(x, z)], i) => mesh.setMatrixAt(i, m.makeScale(h * mat.userData.aspect, h, 1).setPosition(x, y - h * 0.05, z)));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

// A tree between the lens and whoever it follows melts away, and so does a trunk that would fill a third of the picture. seen: its foot, from the lens
const SHOWN = '(1.0 - smoothstep(9.0, 6.0, -seen.z) * smoothstep(2.4, 1.2, abs(seen.x))) * smoothstep(3.0, 6.0, -seen.z + step(-seen.z, 0.0) * 9.0)';

// The Dark Mile: planted spruce in rows, all the same age. The only wood on the island.
function createPlantation(world) {
  const rand = seededRandom(7717);
  let spots = [];
  const plant = (x, z) => {
    const rq = world.queryRoad(x, z);
    if (rq.dist < rq.width + 3.2) return;
    const y = world.getTerrainHeight(x, z);
    if (y > 3) spots.push([x, y, z, 14 + rand() * 5]);
    if (y > 3) world.block({ x, z, r: 0.24 }, false);
    if (y > 3) world.dropNeedles(x, z);
  };
  for (let z = -760; z < -400; z += 6.2) {
    for (let x = 860; x < 1370; x += 5.6) {
      const [px, pz] = [x + rand() * 1.6, z + rand() * 1.2 + (Math.round(x / 5.6) % 2) * 2.4];
      if (world.coverAt(px, pz).wood > 0.5) plant(px, pz);
    }
  }
  const woods = [spots];
  woods.push((spots = []));
  // It has spread down both sides of the last stretch of road
  const end = world.roadNear(700, 262);
  const run = world.roadRuns.find((r) => r.at(-1) === end || r[0] === end);
  const last = (run[0] === end ? run : [...run].reverse()).slice(0, 38);
  for (const i of last) {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 5; row++) {
        const d = side * (6 + row * 4.4 + rand());
        plant(world.roadSamples[i].x + world.roadNormalsXZ[i].x * d, world.roadSamples[i].z + world.roadNormalsXZ[i].z * d + (row % 2) * 2);
      }
    }
  }
  // Trees a few rows back lose themselves in the gloom, and none catches much light
  const mat = cutoutMaterial('epicea', 0, {
    id: 'epicea',
    uniforms: {},
    header: CLOUD_GLSL,
    body: /* glsl */ `
      float far = distance(cardOrigin, cameraPosition);
      vPale = smoothstep(28.0, 150.0, far) * 0.62 * smoothstep(900.0, 300.0, far);
      vTint = vec3(0.7 + 0.35 * pHash(cardOrigin.xz)) * mix(0.75, 1.0, uv.y);
      vec3 seen = (viewMatrix * vec4(cardOrigin, 1.0)).xyz;
      vShown = ${SHOWN};`,
  });
  return woods.map((trees) => standTogether(trees, mat, world));
}

function standTogether(spots, mat, world) {
  // Shade gathers round every foot, or the trunks look put down on the ground. It only darkens what is there, and leaves with its tree.
  const shade = new THREE.ShaderMaterial({
    uniforms: wind, blending: THREE.MultiplyBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      varying vec3 vAt; // across the dab, then how much of it there is
      varying vec2 vLand;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 seen = (viewMatrix * modelMatrix * instanceMatrix[3]).xyz;
        vAt = vec3(position.xz * 2.0, smoothstep(90.0, 45.0, length(seen)) * ${SHOWN});
        vLand = world.xz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBrush;
      varying vec3 vAt;
      varying vec2 vLand;
      void main() {
        float r = length(vAt.xy) + (texture2D(uBrush, vLand * 0.9).r - 0.5) * 0.5;
        gl_FragColor = vec4(mix(vec3(1.0), vec3(0.4, 0.4, 0.48), smoothstep(0.95, 0.2, r) * vAt.z), 1.0);
      }`,
  });
  const feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade, spots.length);
  const mesh = new THREE.InstancedMesh(card, mat, spots.length);
  mesh.name = 'epicea';
  const m = new THREE.Matrix4();
  // Nearest first, put back in order every few metres: a tree hidden by another then costs nothing
  const from = new THREE.Vector3(Infinity);
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    if (camera.position.distanceToSquared(from) < 60) return;
    from.copy(camera.position);
    for (const s of spots) s[4] = (s[0] - from.x) ** 2 + (s[2] - from.z) ** 2;
    spots.sort((a, b) => a[4] - b[4]);
    spots.forEach(([x, y, z, h], i) => mesh.setMatrixAt(i, m.makeScale(h * mat.userData.aspect, h, 1).setPosition(x, y - 0.2, z)));
    mesh.instanceMatrix.needsUpdate = true;
  };
  mesh.customDepthMaterial = mat.userData.depth;
  mesh.castShadow = true;
  spots.forEach(([x, y, z, h], i) => mesh.setMatrixAt(i, m.makeScale(h * mat.userData.aspect, h, 1).setPosition(x, y - 0.2, z)));
  mesh.computeBoundingSphere();
  const [q, at, size, up] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)];
  spots.forEach(([x, y, z, h], i) => feet.setMatrixAt(i, m.compose(at.set(x, y + 0.03, z), q.setFromUnitVectors(up, world.getTerrainNormal(x, z)), size.set(h * 0.13, 1, h * 0.1))));
  feet.computeBoundingSphere();
  mesh.add(feet);
  return mesh;
}
