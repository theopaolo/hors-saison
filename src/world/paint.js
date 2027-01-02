import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import brushUrl from '../island/brush.webp';
import strokesUrl from '../island/strokes.webp';
import facetsUrl from '../island/facets.webp';
import grainUrl from '../island/grain.webp';

// Any picture in src/art/ is picked up here, by its name. A .png, drawn by hand, wins over the .webp the tools painted.
const files = import.meta.glob('../art/*.{png,webp}', { eager: true, query: '?url', import: 'default' });
const byHand = ([path]) => path.endsWith('.png');
const urls = Object.fromEntries(Object.entries(files).sort((a, b) => byHand(a) - byHand(b)).map(([path, url]) => [path.match(/([^/]+)\.\w+$/)[1], url]));
export const artUrl = (name) => urls[name];
export const artNames = (like) => Object.keys(urls).filter((name) => like.test(name));

// A telephone paints fewer rows than the drawings have, and its browser closes a page that takes too much memory.
// So it gets its drawings at half size and a lighter island, and keeps no copy of what the graphics card holds.
export const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;

// Shared by every material that sways
export const wind = { uTime: { value: 0 }, uWind: { value: 0.3 }, uCloudShade: { value: 0.2 }, uWet: { value: 0 }, uSnow: { value: 0 }, uPress: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uVans: { value: [new THREE.Vector4(1e5), new THREE.Vector4(1e5)] }, uTrail: { value: null }, uBrush: { value: null }, uStrokes: { value: null }, uFacets: { value: null } };

// Linear GLSL literal of an sRGB colour
export const lin = (hex) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(5)).join(', ')})`;

// Three workers open the drawings, see raster.js
const jobs = [];
const helpers = [];
async function decode(url, how) {
  const { picture, px, w, h } = await new Promise((done) => {
    const id = jobs.push(done) - 1;
    helpers[id % 3] ||= Object.assign(new Worker(new URL('./raster.js', import.meta.url), { type: 'module' }), { onmessage: ({ data }) => jobs[data.id](data) });
    helpers[id % 3].postMessage({ id, url: new URL(url, location.href).href, ...how });
  });
  const tex = picture ? new THREE.Texture(picture) : new THREE.DataTexture(px, w, h, THREE.RGBAFormat);
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}
// On a telephone, its pixels go once the graphics card has them. Not for a drawing that somebody reads later.
function letGo(tex) {
  if (PHONE) tex.onUpdate = () => {
    const { width, height } = tex.image;
    tex.image.close?.();
    tex.image = { width, height, data: null };
  };
}
// With the colours it has under its transparent parts
const loadPicture = (url, half = false) => decode(url, { alpha: 'none', half });

// Tiling textures drawn by tools/draw/ground.py, which says what each channel holds
export async function loadBrush() {
  const load = async (url) => {
    const tex = await loadPicture(url);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  };
  let grain;
  [wind.uBrush.value, wind.uStrokes.value, wind.uFacets.value, grain] = await Promise.all([...[brushUrl, strokesUrl, facetsUrl, grainUrl].map(load), loadArt([...Object.keys(STRIPS), 'mur-relief'])]);
  THREE.ShaderLib.toon.uniforms.uGrain = { value: grain };
}

// Shade is laid with a crayon: where light turns into shadow, only the tops of the grain catch it.
// The grain sticks to things and doubles in size with every doubling of the distance, so a speck stays about two pixels wide.
const CHUNK = THREE.ShaderChunk;
export const GRAIN_GLSL = /* glsl */ `
  float grainAt(vec3 p, vec3 n, float away) {
    vec3 side = abs(n);
    vec2 q = side.y > max(side.x, side.z) ? p.xz : side.x > side.z ? p.zy : p.xy;
    float oct = log2(max(away, 0.5));
    float k = 3.6 * exp2(-floor(oct));
    return mix(texture2D(uGrain, q * k).r, texture2D(uGrain, q * k * 0.5).r, smoothstep(0.25, 0.75, fract(oct)));
  }
`;
CHUNK.lights_toon_pars_fragment = /* glsl */ `
  uniform sampler2D uGrain;
  float crayon = 0.5;
  float inShade = 1.0; // 0: whoever is drawn stands in the shade, whatever the shadow map says
  ${GRAIN_GLSL}
  float inked(float shadow) { // 0.32 is the darkest a shadow gets, see main.js
    float lit = (min(shadow, 0.32 + 0.68 * inShade) - 0.32) / 0.68;
    return mix(0.32, 1.0, smoothstep(-0.16, 0.16, lit - 0.14 - 0.72 * crayon));
  }
  ${CHUNK.lights_toon_pars_fragment}`;
CHUNK.gradientmap_pars_fragment = '#ifdef USE_GRADIENTMAP\n uniform sampler2D gradientMap;\n#endif\n';
CHUNK.lights_toon_pars_fragment = CHUNK.lights_toon_pars_fragment.replace(
  'varying vec3 vViewPosition;',
  /* glsl */ `varying vec3 vViewPosition;
  vec3 getGradientIrradiance(vec3 n, vec3 l) {
    float x = dot(n, l) * 0.5 + 0.5;
    #ifdef CRAYON_AT
      // Grain belongs where a surface turns. A flat wall is one ink, whatever the hour.
      float bend = smoothstep(0.02, 0.14, fwidth(x) / max(length(fwidth(vViewPosition)), 1e-5));
    #else
      float bend = 1.0;
    #endif
    return vec3(texture2D(gradientMap, vec2(x + (crayon - 0.5) * 0.2 * bend, 0.5)).r);
  }`
);
// A drawing right in front of a lamp takes no more of it than one seven metres away. Past that it is whiter than paper, and view.js makes it glow.
// most: the red it may take
const capped = (most) => `\n#ifdef DRAWN\n directLight.color *= min( 1.0, ${most} / max( directLight.color.r, 0.001 ) );\n#endif`;
CHUNK.lights_fragment_begin = CHUNK.lights_fragment_begin.replace(/\? getShadow\( directional(.*?) \) : 1\.0;/, (_, rest) => `? TOON_SHADOW( getShadow( directional${rest} ) ) : 1.0;`)
  .replace(/^/, `
#ifdef TOON
  #define TOON_SHADOW inked
  #ifdef CRAYON
    crayon = CRAYON; // read already, by a shader that wanted it for the colour
  #elif defined(CRAYON_AT)
    crayon = grainAt(CRAYON_AT, CRAYON_N, length(vViewPosition));
  #elif !defined(DRAWN)
    crayon = grainAt(-vViewPosition * mat3(viewMatrix) + cameraPosition, normal * mat3(viewMatrix), length(vViewPosition));
  #endif
#else
  #define TOON_SHADOW
#endif
`)
  // The edge of a lamp's pool is laid with the same crayon
  .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', `getSpotLightInfo( spotLight, geometryPosition, directLight );
		#ifdef TOON
			directLight.color *= smoothstep( -0.45, 0.35, getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, dot( directLight.direction, spotLight.direction ) ) - 0.6 * crayon );
		#endif${capped('6.0')}`)
  // The lamp of a room hangs at the height of your face: closer than 1.3 metres, you take what you would there
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', (info) => info + capped('min( 6.0, 0.7 * pointLight.color.r )'));

// Cloud shadows drifting over the land, plus the noise they are made of
export const CLOUD_GLSL = /* glsl */ `
  uniform float uTime, uWind, uCloudShade, uWet;
  uniform vec4 uPress[2]; // x, z and reach of who pushes through the plants: the van, and you
  uniform highp sampler2D uTrail; // where the wheels went, see render/tracks.js
  uniform vec4 uVans[2]; // x, z, then the sine and cosine of its yaw, both divided by its length next to the library's
  // Where a point is next to a van: metres to its right, and behind its middle
  vec2 byVan(vec2 p, int i) {
    vec2 d = p - uVans[i].xy;
    return vec2(d.x * uVans[i].w - d.y * uVans[i].z, d.x * uVans[i].z + d.y * uVans[i].w);
  }
  // Little of the sky comes in under a van, and none where a wheel stands. 0 in the open. rough: grain, eats into the rim.
  float underVans(vec2 p, float rough) {
    float dark = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 q = byVan(p, i);
      if (dot(q, q) > 16.0) continue;
      vec2 off = abs(q) - vec2(0.72, 2.1);
      float side = length(max(off, 0.0)) + min(max(off.x, off.y), 0.0);
      vec2 wheel = vec2(abs(q.x) - 0.92, 0.8 * min(abs(q.y + 1.5), abs(q.y - 1.36)));
      dark = max(dark, max(0.75 * smoothstep(0.5, -0.25, side + (rough - 0.5) * 0.35), 0.92 * smoothstep(0.42, 0.12, length(wheel) + (rough - 0.5) * 0.12)));
    }
    return dark;
  }
  // A plant that is pushed bends over its foot and keeps its length: xy where its top goes, z how high it still stands
  vec3 pressed(vec2 p) {
    vec2 a = p - uPress[0].xy, b = p - uPress[1].xy;
    float i = smoothstep(uPress[0].z, uPress[0].z * 0.45, length(a)), j = smoothstep(uPress[1].z, uPress[1].z * 0.3, length(b));
    vec2 bent = a * i * 0.93 / max(length(a), 0.1) + b * j * 0.7 / max(length(b), 0.1);
    ivec2 cell = ivec2(floor(p * 2.0)), tile = (cell >> 8) & 15;
    vec2 rolled = texelFetch(uTrail, cell & 255, 0).rg;
    float way = rolled.g - float(tile.x * 16 + tile.y) * 8.0; // it is only about this spot, not about the next one 128 m away
    if (rolled.r > 0.0 && way >= 0.0 && way < 8.0) bent += vec2(-sin(way), -cos(way)) * 0.9 * smoothstep(90.0, 25.0, uTime - rolled.r);
    bent *= min(1.0, 0.95 / max(length(bent), 0.001));
    return vec3(bent, sqrt(1.0 - dot(bent, bent)));
  }
  float pHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  float pNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(pHash(i), pHash(i + vec2(1, 0)), f.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), f.x), f.y);
  }
  // Gusts travel over the fields as wide pale waves. 0 is still air, 1 the front of a gust.
  float gustAt(vec2 p) {
    vec2 q = vec2(dot(p, vec2(0.92, 0.39)) - uTime * (5.0 + uWind * 9.0), dot(p, vec2(-0.39, 0.92))); // along the wind, and across
    return smoothstep(0.48, 0.76, pNoise(q * vec2(0.055, 0.017)) * 0.75 + pNoise(q * vec2(0.16, 0.06)) * 0.25);
  }
  // Mostly shade, with patches of sun a couple of hundred metres long that cross the hills at walking pace
  vec3 cloudShade(vec2 p) {
    vec2 q = mat2(0.62, -0.785, 0.785, 0.62) * p - vec2(uTime * (1.6 + uWind * 5.0), 0.0);
    float c = pNoise(q * vec2(0.0034, 0.0062)) * 0.68 + pNoise(q * vec2(0.011, 0.019) + 5.0) * 0.24 + pNoise(q * vec2(0.05, 0.11)) * 0.08;
    vec3 patches = mix(vec3(0.47, 0.56, 0.65), vec3(1.36, 1.27, 1.04), smoothstep(0.46, 0.6, c));
    return mix(vec3(1.0), patches, uCloudShade);
  }`;

// Light falls off in one long soft step, and the crayon breaks it up. Low sun still lights flat ground, so golden hour stays bright.
const RAMP = new Uint8Array(64).map((_, i) => 255 * (0.8 * THREE.MathUtils.smoothstep(i / 63, 0.42, 0.68) + 0.2 * THREE.MathUtils.smoothstep(i / 63, 0.68, 1)));
const gradientMap = new THREE.DataTexture(RAMP, 64, 1, THREE.RedFormat);
gradientMap.minFilter = gradientMap.magFilter = THREE.LinearFilter;
gradientMap.needsUpdate = true;

// The rim of the paint is half transparent. The canvas keeps its own alpha, or the page would shine through there.
export const SOFT = { alphaToCoverage: true };

// What stands on the island takes the shade of the clouds with the ground around it. much: 1 all of it. Never brighter than its own ink by more than a breath.
export function underClouds(shader, much = 1) {
  Object.assign(shader.uniforms, wind);
  shader.vertexShader = `varying vec3 vCloud;\n${CLOUD_GLSL}\n${shader.vertexShader}`.replace('#include <fog_vertex>', /* glsl */ `#include <fog_vertex>
      vec4 under = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        under = instanceMatrix * under;
      #endif
      vCloud = mix(vec3(1.0), min(cloudShade((modelMatrix * under).xz), 1.06), ${much.toFixed(2)});`);
  shader.fragmentShader = `varying vec3 vCloud;\n${shader.fragmentShader}`.replace('#include <lights_toon_fragment>', 'diffuseColor.rgb *= vCloud;\n#include <lights_toon_fragment>');
}

// Everything built gets the same flat ink, with a wash in it and crayon where the light turns.
// stone: dry-stone walls, with moss where their "ball" attribute is not 0. What is carved out of one block is in rocks.js.
// clouds: how much of their shade it takes, see underClouds(). 0 for whoever sees to it alone.
export function paint(options, { brushed = true, stone = false, clouds = 0.85 } = {}) {
  const mat = new THREE.MeshToonMaterial({ gradientMap, ...options });
  if (!brushed) return mat;
  Object.assign(mat.defines, stone ? { CRAYON: 'grit' } : { CRAYON_AT: 'vOwn', CRAYON_N: 'vOwnN' }); // the grain goes where the thing goes
  mat.onBeforeCompile = (shader) => {
    if (clouds) underClouds(shader, clouds);
    Object.assign(shader.uniforms, wind);
    // What does not move is painted where it stands, so two stones of the same shape never look alike
    shader.vertexShader = `varying vec3 vOwn; varying vec3 vOwnN; varying vec3 vBall;\n${stone ? 'attribute vec3 ball;' : ''}\n${shader.vertexShader}`.replace(
      '#include <project_vertex>',
      /* glsl */ `#include <project_vertex>
      vOwn = position; vOwnN = normal;
      #ifdef USE_INSTANCING
        vOwn = (instanceMatrix * vec4(position, 1.0)).xyz; vOwnN = mat3(instanceMatrix) * normal;
      #endif
      ${stone ? 'vBall = normalMatrix * ball;\n#ifdef USE_INSTANCING\nvBall = normalMatrix * (mat3(instanceMatrix) * ball);\n#endif\nvOwn += modelMatrix[3].xyz;' : ''}`
    );
    shader.fragmentShader = `uniform sampler2D uBrush, uStrokes; uniform float uWet; varying vec3 vOwn; varying vec3 vOwnN; varying vec3 vBall;\n${shader.fragmentShader}`.replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
      diffuseColor.rgb = max(diffuseColor.rgb, 0.0); // multisampling stretches a vertex colour below zero at an edge
      vec3 turned = abs(normalize(vOwnN));
      vec2 own = turned.y > ${stone ? '0.75' : 'max(turned.x, turned.z)'} ? vOwn.zx : ${stone ? 'vec2(vOwn.x + vOwn.z, vOwn.y)' : 'turned.x > turned.z ? vOwn.zy : vOwn.xy'};
      float wash = texture2D(uBrush, own * 0.09).b;
      float rough = grainAt(vOwn, vOwnN, length(vViewPosition));
      float load = (wash - 0.5) * ${options.map ? '0.25' : '0.5'} + (rough - 0.5) * ${options.map ? '0.0' : '0.05'};
      // Thick ink is warm and pale, thin ink cool and dark
      diffuseColor.rgb *= (1.0 + load) * mix(vec3(0.96, 0.97, 1.05), vec3(1.04, 1.0, 0.95), clamp(0.5 + load * 1.5, 0.0, 1.0));
      ${stone ? /* glsl */ `
      float grit = mix(0.5, rough, 0.25); // stone is calm, the grain only shows where light turns into shade
      float up = normalize(vOwnN).y;
      diffuseColor.rgb *= mix(vec3(0.62, 0.68, 0.72), vec3(1.4, 1.34, 1.24), smoothstep(-0.35, 0.75, dot(normalize(vOwnN), normalize(uAir[2].xyz + vec3(0.0, 0.8, 0.0)))));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(${lin('#4c5a43')}, ${lin('#8b8f55')}, wash), smoothstep(0.62, 0.68, up + (wash - 0.5) * 0.9 + (rough - 0.5) * 0.08) * 0.8 * smoothstep(0.0, 0.3, dot(vBall, vBall)));
      diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.54, 0.6), uWet);` : ''}
      ${options.alphaToCoverage ? DRY_EDGE : ''}`
    );
  };
  mat.customProgramCacheKey = () => (stone ? `stone${!!options.map}` : options.alphaToCoverage ? 'cut' : `built${!!options.map}`) + clouds;
  return mat;
}

// Boxes with softened corners, so built things look carved rather than extruded
export const softBox = (w, h, d, radius = Math.min(w, h, d) * 0.24) => new RoundedBoxGeometry(w, h, d, PHONE ? 1 : 2, radius);

const textures = {};

// Straight from file to graphics card: a canvas would throw away the colour under the transparent part
async function loadStrip(name) {
  const tex = await loadPicture(urls[name], PHONE);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (name === 'mur' || name === 'phare') tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.userData.aspect = tex.image.width / tex.image.height / STRIPS[name];
  letGo(tex);
  textures[name] = tex;
}

// Every pose of everybody goes this way, hundreds of them.
// The colours arrive multiplied by their alpha, so there is no dark halo to repair, and the card divides them again.
const POSES = /^(mouton|goeland|corbeau|macareux|phoque|vache|chien|marcheur|iain|calum|una|catriona|effie-fauteuil|hector|agnes|murdo|rhona|donnie|poule|becasseau|huitrier|crabe|loutre|lapin|chat|facteur)/;
async function loadPose(name) {
  const tex = await decode(urls[name], { alpha: 'premultiply', half: PHONE });
  tex.anisotropy = 4;
  tex.userData = { aspect: tex.image.width / tex.image.height, multiplied: true };
  letGo(tex);
  textures[name] = tex;
}

// The rest of the drawings have their transparent parts filled in
async function rasterise(name) {
  const tex = await decode(urls[name], { half: PHONE });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.userData.aspect = tex.image.width / tex.image.height;
  if (!/^(objet-|mur-relief)/.test(name)) letGo(tex); // room.js and builders.js read these
  textures[name] = tex;
}

// Drawings that hold several plants side by side (tools/draw/plants.py), and how many
const STRIPS = Object.fromEntries(['herbe', 'bruyere', 'fougere', 'roseaux', 'ajonc', 'ajonc-fleuri', 'linaigrette', 'ombelle', 'ronce', 'epicea', 'oyat', 'pre', 'mousse', 'varech', 'champignon', 'prele', 'myriophylle', 'paille'].map((n) => [n, 4]));
// Pieces of buildings (tools/draw/built.py), and trees of which there is only one
for (const n of ['mur', 'maison', 'phare', 'barriere', 'panneau', 'sorbier', 'aubepine']) STRIPS[n] = 1;
STRIPS.casier = 4;

export const artTexture = (name) => textures[name];
export const loadArt = (names) => Promise.all(names.filter((n) => !textures[n]).map((n) => (STRIPS[n] ? loadStrip(n) : POSES.test(n) ? loadPose(n) : rasterise(n))));

// Paint thins out towards its rim, so coverage follows the alpha of the drawing over a wide ramp.
// A little grain hides the five steps that multisampling can show.
export const DRY_EDGE = /* glsl */ `
  diffuseColor.a = clamp((diffuseColor.a - 0.2) * 1.5 + (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) - 0.5) * 0.2, 0.0, 1.0);
  if (diffuseColor.a < 0.1) discard;`;

// Things on the island keep their size. Whatever the camera should not see, or not yet, melts where it stands:
// vShown goes from 1 to 0, and the drawing comes apart along its own crayon grain.
export const MELT = /* glsl */ `
  if (vShown < 1.0) {
    diffuseColor.a -= (1.0 - vShown) * (1.0 + texture2D(uGrain, vMapUv * vec2(5.0, 1.6)).r);
    if (diffuseColor.a < 0.1) discard;
  }`;

// A blade of grass between you and a low sun lets it through, yellower than it came. Only the light of the sun does that: in the shade, nothing.
// Where the sun is comes from render/air.js. p: the root. bright: cloudShade() there.
export const BACKLIT_GLSL = /* glsl */ `
  uniform vec4 uAir[8];
  float backlit(vec3 p, float bright) {
    vec3 look = normalize(p - cameraPosition), sun = normalize(uAir[2].xyz * vec3(1.0, 0.35, 1.0));
    return pow(max(dot(look, sun), 0.0), 3.0) * uAir[2].w * smoothstep(0.75, 1.15, bright);
  }`;
export const THROUGH = /* glsl */ `#include <lights_fragment_end>
  reflectedLight.directDiffuse *= 1.0 + vThrough * vec3(3.2, 2.8, 1.0);`;

// No two fleeces are alike. vOwn: the flock in its eighths, which gives the colour of the mark, and the sheep in the rest.
const FLEECE = /* glsl */ `
  {
    float flock = mod(floor(vOwn * 8.0) + 1.0, 3.0), one = fract(vOwn * 8.0), two = fract(one * 7.3), three = fract(one * 23.7);
    float mark = smoothstep(0.0, 0.08, diffuseColor.b - diffuseColor.r * 1.5 - 0.02);
    vec3 keel = flock < 0.5 ? diffuseColor.rgb : flock < 1.5 ? ${lin('#a2503f')} : ${lin('#55795a')};
    float woolly = smoothstep(0.2, 0.4, diffuseColor.r);
    vec3 coat = diffuseColor.rgb * mix(1.0, 0.66, two * two) * mix(vec3(1.0, 0.96, 0.88), vec3(0.93, 0.96, 1.0), three);
    coat *= mix(mix(vec3(0.6, 0.5, 0.42), vec3(1.0), one), vec3(1.0), smoothstep(0.24, 0.24 + 0.4 * (1.2 - one), vUp)); // peat, up to where it lay down
    diffuseColor.rgb = mix(mix(diffuseColor.rgb, coat, woolly), keel * mix(0.8, 1.0, two), mark);
  }`;

// Upright card that turns to face whichever camera draws it. The shadow pass draws from the sun, so shadows stay full width.
function billboard(shader, sway, place, strip) {
  Object.assign(shader.uniforms, wind);
  shader.vertexShader = `varying float vOwn;\nvarying float vUp;\nvarying vec3 vTint;\nvarying float vPale;\nvarying float vShown;\nvarying float vThrough;\n${place ? place.header : CLOUD_GLSL}\n${shader.vertexShader}`
    .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0);')
    .replace(
      '#include <project_vertex>',
      /* glsl */ `
      mat4 cardMatrix = modelMatrix;
      #ifdef USE_INSTANCING
        cardMatrix = modelMatrix * instanceMatrix;
      #endif
      vec3 cardOrigin = cardMatrix[3].xyz;
      vec3 cardRight = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
      vTint = vec3(1.0);
      vPale = 0.0;
      vShown = 1.0;
      vThrough = 0.0;
      vec3 trod = vec3(0.0, 0.0, 1.0); // see pressed()
      float flip = 0.0;
      vOwn = length(cardMatrix[2].xyz) - 1.0; // a card has no depth, so its owner may write a number there, see sheep.js
      ${place ? place.body : 'vTint = mix(vec3(1.0), min(cloudShade(cardOrigin.xz), 1.06), 0.8); // who stands in the shade of a cloud is in the shade too'}
      ${strip > 1 ? /* glsl */ `
      float own = pHash(floor(cardOrigin.xz * 8.0) + 0.5);
      flip = flip == 0.0 ? (fract(own * 57.0) < 0.5 ? -1.0 : 1.0) : flip;
      vMapUv.x = (floor(own * ${strip}.0) + 0.5 + (uv.x - 0.5) * flip) / ${strip}.0;` : ''}
      vUp = position.y;
      float gust = sin(uTime * 1.7 + cardOrigin.x * 0.21 + cardOrigin.z * 0.16) + 0.5 * sin(uTime * 3.9 + cardOrigin.x);
      float lean = (gust * (0.25 + uWind) ${sway ? '+ gustAt(cardOrigin.xz) * 2.5 * uWind * cardRight.x' : ''}) * position.y * position.y * ${sway.toFixed(3)};
      vec2 cardAt = transformed.xy * vec2(length(cardMatrix[0].xyz), length(cardMatrix[1].xyz));
      float tilt = cardMatrix[0].y / max(length(cardMatrix[0].xyz), 1e-5); // sine of rotation.z, for whoever leans
      cardAt = mat2(sqrt(1.0 - tilt * tilt), tilt, -tilt, sqrt(1.0 - tilt * tilt)) * cardAt * step(0.001, vShown);
      vec4 cardWorld = vec4(cardOrigin
        + cardRight * (cardAt.x + lean * length(cardMatrix[1].xyz))
        + vec3(trod.x, trod.z, trod.y) * cardAt.y, 1.0);
      vec4 mvPosition = viewMatrix * cardWorld;
      gl_Position = projectionMatrix * mvPosition;`
    )
    .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(cardOrigin + vec3(0.0, 0.5, 0.0), 1.0); // in the shade as one piece');
}

const materials = {};
// place: { id, uniforms, header, body } GLSL that moves cardOrigin, scales cardMatrix, and sets vTint, flip, trod, vPale (0 to 1, lost in the haze) or vShown
export function cutoutMaterial(name, sway = 0, place = null) {
  const key = `${name}/${sway}/${place?.id}`;
  if (materials[key]) return materials[key];
  const map = textures[name];
  const strip = STRIPS[name] || 1;
  const mat = paint({ map, ...SOFT, shadowSide: THREE.DoubleSide }, { brushed: false });
  mat.defines.DRAWN = ''; // it has its own grain
  const sheep = /^mouton(?!s-)/.test(name);
  mat.onBeforeCompile = (shader) => {
    if (place) Object.assign(shader.uniforms, place.uniforms);
    billboard(shader, sway, place, strip);
    shader.fragmentShader = `varying float vOwn;\nvarying float vUp;\nvarying vec3 vTint;\nvarying float vPale;\nvarying float vShown;\nvarying float vThrough;\n${shader.fragmentShader}`.replace('#include <alphatest_fragment>', '').replace('#include <lights_fragment_end>', THROUGH).replace(
      '#include <color_fragment>',
      /* glsl */ `${strip > 1 && sway ? 'diffuseColor.a *= smoothstep(0.0, 0.09, vUp + (diffuseColor.g - 0.3) * 0.1); // the foot is lost in the grass' : ''}
      ${DRY_EDGE}
      ${place ? MELT : ''}
      ${sheep ? FLEECE : ''}
      diffuseColor.rgb *= mix(vec3(0.72, 0.7, 0.8), vec3(1.06), smoothstep(0.0, 0.55, vUp)) * vTint;`
    ).replace('#include <map_fragment>', map.userData.multiplied ? /* glsl */ `
      vec4 drawn = texture2D(map, vMapUv);
      diffuseColor *= sRGBTransferEOTF(vec4(drawn.rgb / max(drawn.a, 0.004), drawn.a));` : '#include <map_fragment>').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, sqrt(uAir[0].rgb) * vec3(0.44, 0.54, 0.56), vPale * mix(0.4, 1.0, smoothstep(0.001, 0.005, uAir[1].w)));\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `card${sheep}${sway}${place?.id}${strip}${!!map.userData.multiplied}`;
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
  depth.onBeforeCompile = (shader) => {
    billboard(shader, sway, null, strip);
    // The shadow pass overwrites alphaTest with the card's own, which is 0
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', 'if (diffuseColor.a < 0.5) discard;');
  };
  depth.customProgramCacheKey = () => `cardDepth${sway}${strip}`;
  mat.userData.depth = depth;
  mat.userData.aspect = map.userData.aspect;
  return (materials[key] = mat);
}

// Unit cards standing on y = 0. The flipped one mirrors the drawing.
export const card = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
card.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.2); // it turns to the lens and leans, always inside this
const cardFlipped = card.clone();
cardFlipped.attributes.uv = card.attributes.uv.clone();
for (let i = 0; i < 4; i++) cardFlipped.attributes.uv.setX(i, 1 - card.attributes.uv.getX(i));

const standing = []; // every cutout, for the shade under their feet

// Single cutout with swappable drawings, used for people, animals and found objects
export function createCutout(name, height) {
  const mesh = new THREE.Mesh(card);
  mesh.castShadow = true;
  let shown = null;
  mesh.show = (frame, flip = false) => {
    if (frame !== shown) {
      mesh.material = cutoutMaterial((shown = frame));
      mesh.customDepthMaterial = mesh.material.userData.depth;
    }
    mesh.geometry = flip ? cardFlipped : card;
    mesh.scale.set(height * mesh.material.userData.aspect * (mesh.userData.wide ?? 1), height, 1 + (mesh.userData.own ?? 0));
  };
  mesh.show(name);
  standing.push(mesh);
  return mesh;
}

// A dab of dark paint under everybody, or they float. Call the result every frame.
export function createShade(scene, world) {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: textures.ombre, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  const dabs = new THREE.InstancedMesh(flat, mat, 400); // ponytail: 190 cutouts today and those of points.js, raise it past 400
  dabs.frustumCulled = false;
  scene.add(dabs);
  const up = new THREE.Vector3(0, 1, 0);
  const [m, q, turn, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
  return (camera) => {
    turn.setFromAxisAngle(up, Math.atan2(camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]));
    dabs.count = Math.min(standing.length, 400);
    for (let i = 0; i < dabs.count; i++) {
      const [mesh, had] = [standing[i], standing[i].userData];
      const { x, z } = mesh.position;
      if (had.x !== x || had.z !== z) Object.assign(had, { x, z, y: world.standAt(x, z) + 0.03, normal: world.getTerrainNormal(x, z) });
      const w = mesh.visible && mesh.castShadow && mesh.position.y - had.y < 0.15 ? mesh.scale.x * 0.72 : 0; // not in the air, not on a log
      m.compose(at.set(x, had.y, z), q.setFromUnitVectors(up, had.normal).multiply(turn), size.set(w, 1, w * 0.46));
      dabs.setMatrixAt(i, m);
    }
    dabs.instanceMatrix.needsUpdate = true;
  };
}
