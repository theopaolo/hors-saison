import * as THREE from 'three';
import { CELL, LAND_GLSL, PUDDLES_NEAR, ROAD_GLSL, X0, Z0 } from './island.js';
import { SHORE_GLSL } from './lochWater.js';
import { CLOUD_GLSL, GRAIN_GLSL, wind } from './paint.js';
import { SKY_GLSL } from './skyAndWater.js';

// The water that stands on the road, and what it holds: whoever is next to it, the hills on the other side, the sky.
// It is a surface of its own because the ground is most of the picture, and paid for all this even where there is no road.

/* ---------- Who stands by the water ---------- */
// Each of them is drawn once more, small, turned over in its own piece of ground, so that wheels and boots meet their reflection.
// The picture falls where it belongs on the screen, with left and right swapped: that keeps every triangle facing the right way.
const LAYER = 2; // unseen.js has 1
const MOST = 3; // of them in one picture, the nearest
const FAR = 45; // metres from the eye
const ROAD = 7; // metres from the road

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  void main() {
    vAt = position;
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

const FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  #define MOST ${MOST}
  uniform sampler2D uMirror;
  uniform vec3 uMirrorAt; // one pixel of the scene, and 1 if there is anybody
  uniform vec2 uFeet[MOST]; // where they stand
  ${SKY_GLSL}
  ${LAND_GLSL}
  ${CLOUD_GLSL}
  ${GRAIN_GLSL}
  ${ROAD_GLSL}
  ${SHORE_GLSL}
  // Whoever stands by the water. A puddle on tarmac is no mirror: what touches it is clear, and the further a thing is from it, the more the ripples
  // smear it, up and down above all, and let the sky through. rough: how much they lean, in radians.
  vec4 standing(vec2 on, vec2 p, float away, float ripple, float rough) {
    float beside = 99.0;
    for (int i = 0; i < 2; i++) beside = min(beside, length(max(abs(byVan(p, i)) - vec2(1.0, 2.4), 0.0)));
    for (int i = 0; i < MOST; i++) beside = min(beside, distance(p, uFeet[i]));
    float high = beside / (beside + away); // 0 where it touches, towards 1 for what is much further from the water than you are
    float tall = rough * (0.16 + high * 2.4); // never quite sharp
    on += vec2(0.5, 1.0) * ripple * tall * 1.6;
    float lod = log2(max(tall * 0.36 * float(textureSize(uMirror, 0).y), 1.0));
    vec4 sum = vec4(0.0);
    float all = 0.0;
    for (int i = -3; i <= 3; i++) {
      float k = float(i) / 3.0, w = 1.0 - k * k * 0.7;
      sum += textureLod(uMirror, on + vec2(0.0, k * tall), lod) * w;
      all += w;
    }
    sum /= all;
    return vec4(sum.rgb / max(sum.a, 0.004), smoothstep(0.0, 0.8, sum.a) * mix(0.95, 0.8, smoothstep(0.02, 0.3, high)));
  }
  void main() {
    vec2 p = vAt.xz;
    vec3 ray = vAt - cameraPosition;
    float away = length(ray), much = ${PUDDLES_NEAR};
    float middle = landLines(texture2D(uLines, linesUv(p))).x;
    if (much <= 0.0 || middle > 3.6) discard;
    float slow = textureLod(uBrush, p.yx * 0.011, 4.0).b, rough = grainAt(vAt, vec3(0.0, 1.0, 0.0), away);
    vec3 lane, worn;
    vec3 road = roadAt(p, middle, slow, rough, lane, worn);
    vec2 dry = dryAt(p, road.z, slow, rough);
    much *= smoothstep(dry.y, 0.0, dry.x) * smoothstep(2.55, 2.4, road.y);
    if (much <= 0.0) discard;

    vec3 look = ray / away;
    // The wind draws short lines across it
    float ripple = (pNoise(vec2(dot(p, vec2(-0.39, 0.92)) * 1.6, dot(p, vec2(0.92, 0.39)) * 7.0 - uTime * 1.1)) - 0.5) * smoothstep(55.0, 11.0, away);
    float shake = ripple * mix(0.006, 0.035, uWind);
    vec3 dir = normalize(vec3(look.x, max(-look.y, 0.01) + shake, look.z));
    vec4 shore = shoreIn(vAt, dir);
    // The land in it is paler than the land: a road that climbs would lose its thread of light
    vec3 c = shore.a < 1.0 ? skyAt(dir) : mix(shore.rgb, uHorizon * 0.8, 0.45);
    if (uMirrorAt.z > 0.0) {
      vec2 on = gl_FragCoord.xy * uMirrorAt.xy;
      vec4 there = standing(vec2(1.0 - on.x, on.y), p, away, ripple, mix(0.03, 0.055, uWind) + 0.01 * uWet);
      c = mix(c, sRGBTransferEOTF(vec4(there.rgb, 1.0)).rgb, there.a);
    }
    c *= vec3(0.84, 0.9, 0.95) * mix(0.3, 0.95, pow(1.0 - clamp(-look.y, 0.0, 1.0), 3.0));
    c = c * (1.0 - 0.8 * underVans(p, rough)) + vec3(0.012, 0.016, 0.022);
    gl_FragColor = vec4(hazed(c, ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= much;
  }`;

// The cells of the height map a road goes through, cut in the same two triangles as the finest grid of the ground
function roadway(world) {
  const { data, width, height } = world.land.uHeight.value.image;
  const taken = new Set();
  for (const { x, z } of world.roadSamples) {
    const [i, j] = [Math.floor((x - X0) / CELL), Math.floor((z - Z0) / CELL)];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (i + a >= 0 && j + b >= 0 && i + a < width - 1 && j + b < height - 1) taken.add((j + b) * width + i + a);
  }
  const at = new Map();
  const [pos, index] = [[], []];
  const corner = (k) => {
    if (!at.has(k)) {
      at.set(k, pos.length / 3);
      pos.push(X0 + (k % width) * CELL, data[k], Z0 + Math.floor(k / width) * CELL);
    }
    return at.get(k);
  };
  for (const k of taken) index.push(...[k, k + width, k + width + 1, k, k + width + 1, k + 1].map(corner));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(index);
  return geo;
}

// sky: its uniforms. Call the result before every picture, with whoever may stand by the water. Their feet are at their own origin.
export function createPuddles(renderer, scene, world, sky) {
  // Written like the scene in view.js, or three would build every shader a second time
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  target.isXRRenderTarget = true;
  target.texture.colorSpace = THREE.SRGBColorSpace;
  const at = new THREE.Vector3();
  const feet = Array.from({ length: MOST }, () => new THREE.Vector2());
  const mesh = new THREE.Mesh(roadway(world), new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...sky, ...world.land, ...wind, uMirror: { value: target.texture }, uMirrorAt: { value: at }, uFeet: { value: feet } },
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  }));
  mesh.name = 'puddles';
  mesh.renderOrder = 1.5; // among the solid things, after the ground and before the sky, like the lochs
  mesh.frustumCulled = false;
  const port = new THREE.Vector4();
  mesh.onBeforeRender = () => {
    renderer.getCurrentViewport(port);
    [at.x, at.y] = [1 / port.z, 1 / port.w];
  };
  scene.add(mesh);
  scene.traverse((o) => o.isLight && o.layers.enable(LAYER)); // the same lamps as the scene has, or the shaders change

  const eye = new THREE.PerspectiveCamera();
  eye.matrixWorldAutoUpdate = false;
  eye.layers.set(LAYER);
  const [over, up, foot] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  const swap = new THREE.Matrix4().makeScale(-1, 1, 1);
  const size = new THREE.Vector2();
  const black = new THREE.Color();
  const mark = (thing, on) => thing.traverse((o) => o.isLight || (on ? o.layers.enable(LAYER) : o.layers.disable(LAYER)));

  return (camera, things) => {
    const near = things.filter((o) => o.visible && o.position.distanceTo(camera.position) < FAR && world.queryRoad(o.position.x, o.position.z).dist < ROAD)
      .sort((a, b) => a.position.distanceToSquared(camera.position) - b.position.distanceToSquared(camera.position)).slice(0, MOST);
    at.z = near.length ? 1 : 0;
    if (!near.length) return;
    feet.forEach((f, i) => f.set(near[i]?.position.x ?? 1e5, near[i]?.position.z ?? 0));

    renderer.getDrawingBufferSize(size).multiplyScalar(0.25).round(); // small: it is blurred anyway
    target.setSize(size.x, size.y);
    camera.updateMatrixWorld();
    const { autoClear, shadowMap } = renderer;
    renderer.getClearColor(black);
    const alpha = renderer.getClearAlpha();
    renderer.autoClear = shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0, 0);
    renderer.clear();
    for (const thing of near) {
      thing.updateMatrixWorld();
      up.setFromMatrixColumn(thing.matrixWorld, 1).normalize();
      const { x, y, z } = up;
      const d = -2 * up.dot(foot.setFromMatrixPosition(thing.matrixWorld));
      over.set(1 - 2 * x * x, -2 * x * y, -2 * x * z, -d * x, -2 * x * y, 1 - 2 * y * y, -2 * y * z, -d * y, -2 * x * z, -2 * y * z, 1 - 2 * z * z, -d * z, 0, 0, 0, 1);
      eye.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse, over);
      eye.matrixWorld.multiplyMatrices(over, camera.matrixWorld);
      eye.projectionMatrix.multiplyMatrices(swap, camera.projectionMatrix);
      mark(thing, true);
      renderer.render(scene, eye);
      mark(thing, false);
    }
    renderer.setClearColor(black, alpha);
    renderer.setRenderTarget(null);
    renderer.autoClear = autoClear;
    shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = true;
  };
}
