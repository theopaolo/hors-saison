import * as THREE from 'three';
import { fbm2D, lerp, ridgedFbm2D, smoothstep } from './noise.js';
import { paint, wind } from './paint.js';
import { createSwimmers } from './swimmers.js';
import { createWater } from './water.js';
import { air, AIR_GLSL } from '../render/air.js';
import cloudsUrl from '../render/clouds.webp';

// Both shaders end with <colorspace_fragment>, so they stay right whatever they are drawn into

// Sky: a wash of two inks, then four printed strips of cloud turning round the horizon at their own pace
const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = (projectionMatrix * modelViewMatrix * vec4(position, 1.0)).xyww; // on the far plane, drawn last
  }`;

// vec3 skyAt(vec3 dir), for whatever mirrors it too
export const SKY_GLSL = /* glsl */ `
  uniform sampler2D uClouds, uGrain;
  uniform float uDrift, uCurtain, uSunStrength, uFine, uSpeck, uStars;
  uniform vec3 uSunDir, uZenith, uHorizon, uCloudDark, uCloudLight, uSunColor, uBanks;
  ${AIR_GLSL}
  // One strip. r, g: how lit it is with the sun on its left, on its right. row 0 is the far one, 3 the mares' tails.
  vec4 strip(vec2 uv, float row, float lod) {
    vec2 at = vec2(uv.x, 1.0 - (row + 1.0 - clamp(uv.y, 0.004, 0.996)) * 0.25);
    return textureLod(uClouds, at, lod) * step(0.0, uv.y) * step(uv.y, 1.0);
  }
  // 0 to 1 laid with a crayon: only the middle of a fade is made of grain
  float laid(float k, float grain) { return clamp((k * 1.5 - grain) / 0.75 + 0.33, 0.0, 1.0) * clamp(k * 6.0, 0.0, 1.0); }
  vec3 skyAt(vec3 dir) {
    float az = atan(dir.z, dir.x) / 6.2831853; // turns, growing to the right
    float el = asin(dir.y);
    float fine = log2(uFine); // how much sky one pixel takes, by hand because az jumps
    vec2 flat2 = normalize(dir.xz), sun2 = normalize(uSunDir.xz);
    float toSun = max(dot(dir, uSunDir), 0.0);
    float side = dot(flat2, sun2) * 0.5 + 0.5; // 1 under the sun, 0 opposite
    float right = smoothstep(-0.6, 0.6, dot(vec2(-flat2.y, flat2.x), sun2)); // 1 with the sun on the right
    float glow = pow(toSun, 9.0) * uSunStrength;
    // Specks two pixels of the canvas wide, whatever the lens and the screen. A whole number of tiles goes round the horizon.
    float oct = log2(0.042 / uSpeck), part = fract(oct), coarse = fine - log2(uSpeck);
    vec2 q = vec2(az, el / 6.2831853) * exp2(floor(oct));
    float grain = mix(textureLod(uGrain, q, 1.4 - part + coarse).r, textureLod(uGrain, q * 2.0, 2.4 - part + coarse).r, smoothstep(0.25, 0.75, part));

    // Wash: one ink over the other, thinning out in grain
    float up = pow(smoothstep(-0.02, 0.5, el), 0.8);
    up = mix(up, floor(up * 5.0 + grain) / 5.0, 0.3);
    vec3 pale = farAir(dir);
    vec3 sky = mix(pale, uZenith, up);
    sky = mix(sky, uSunColor, glow * 0.55);

    // Stars, a few big ones and many small, and the pale road across them
    if (uStars > 0.01 && el > 0.0) {
      vec3 cell = floor(dir * 62.0);
      float h = airHash(cell.xy + cell.z * 17.3), big = fract(h * 311.7);
      vec3 star = normalize(cell + 0.5 + (vec3(h, fract(h * 57.3), fract(h * 131.9)) - 0.5) * 0.7);
      if (floor(star * 62.0) == cell && fract(h * 977.1) > 0.8) {
        float size = mix(0.0004, 0.0016, pow(big, 7.0));
        float shine = mix(0.35, 2.0, pow(big, 5.0)) * (0.8 + 0.2 * sin(uAir[3].w * (1.0 + big * 2.0) + h * 99.0));
        sky += vec3(0.86, 0.95, 1.0) * smoothstep(size + uFine, size, length(dir - star)) * shine * uStars * smoothstep(0.02, 0.22, el);
      }
      float road = exp(-pow(dot(dir, normalize(vec3(0.62, 0.45, -0.64))) * 4.2, 2.0)) * (0.35 + airNoise(dir.xz * 7.0) * 0.5 + airNoise(dir.xy * 19.0) * 0.25);
      sky += vec3(0.09, 0.15, 0.17) * laid(road * 0.7, grain) * uStars;
      // Na fir-chlis, low in the north, on a good night
      float curtain = airNoise(vec2(flat2.x * 7.0 + uAir[3].w * 0.02, uAir[3].w * 0.015)) * 0.6 + airNoise(vec2(flat2.x * 31.0 - uAir[3].w * 0.05, 3.0)) * 0.4;
      float foot = 0.1 + airNoise(vec2(flat2.x * 2.6 + uAir[3].w * 0.01, 9.0)) * 0.09;
      float north = smoothstep(0.35, 0.95, -flat2.y) * smoothstep(foot - 0.03, foot + 0.02, el) * exp(-max(el - foot, 0.0) * 9.0);
      sky += mix(vec3(0.05, 0.34, 0.24), vec3(0.06, 0.2, 0.28), clamp((el - foot) * 6.0, 0.0, 1.0)) * laid(north * curtain * 1.1, grain) * uStars * uStars;
    }

    // Sun: a disc brighter than white, so that it glows
    float off = length(dir - uSunDir);
    sky = mix(sky, mix(uSunColor, vec3(1.0), 0.5), exp(-off * 26.0) * 0.7 * uSunStrength);
    sky = mix(sky, mix(uSunColor, vec3(1.0), 0.4) * 1.9, smoothstep(0.018, 0.014, off) * smoothstep(0.1, 0.6, uSunStrength));

    // High veils, seen in true perspective
    vec2 over = dir.xz / (max(dir.y, 0.0) + 0.22);
    float veil = strip(fract(vec2(over.x * 0.16 + over.y * 0.05 + uDrift * 0.3, over.y * 0.34 - over.x * 0.1)), 3.0, max(fine + 8.4 - log2(max(dir.y, 0.0) + 0.22), 0.0)).a;
    sky = mix(sky, mix(uCloudLight, uSunColor, glow), veil * 0.62 * smoothstep(0.08, 0.3, el) * (1.0 - uCurtain * 0.7));

    // Banks. x: turns per strip, y: foot, z: height, in radians. Nearer ones are bigger and faster.
    // From the wheel you see twelve degrees of sky, so the best of each strip sits low.
    for (int i = 0; i < 3; i++) {
      vec3 lay = i == 0 ? vec3(7.0, -0.015, 0.2) : i == 1 ? vec3(5.0, 0.0, 0.31) : vec3(4.0, 0.07, 0.42);
      float n = float(i);
      vec4 c = strip(vec2(az * lay.x + uDrift * (0.6 + n * 1.1) + n * 0.37, (el - lay.y) / lay.z), n, max(fine + 9.0 - log2(lay.z), 0.0));
      float toss = (airHash(gl_FragCoord.xy) - 0.5) * 0.03; // a texture has 256 steps, and a long lens shows them
      c += toss * vec4(1.0, 1.0, 0.0, step(0.01, c.a) * step(c.a, 0.995));
      float t = mix(mix(c.r, c.g, right), max(c.r, c.g), (1.0 - side) * 0.6); // with the sun behind you both sides are lit
      vec3 dark = mix(uCloudDark, uHorizon, i == 0 ? 0.45 : i == 1 ? 0.16 : 0.0);
      vec3 light = mix(uCloudLight, uSunColor, side * 0.4 * uSunStrength);
      // Some lie in the shade of others, so the sky opens and closes
      float open = airNoise(flat2 * 3.2 + vec2(n * 7.0 + uDrift * 5.0, el * 4.0));
      float face = laid(clamp((t - 0.55) / 0.5, 0.0, 1.0), grain); // up to 0.55 is the body of the cloud, above is light on it
      float lit = mix(0.22 * smoothstep(0.34, 0.55, t), mix(0.5, 1.0, smoothstep(0.25, 0.6, open)), face);
      vec3 col = mix(dark * mix(0.86, 1.0, smoothstep(0.24, 0.5, t)), light, lit);
      // Under the sun only the edge burns
      col = mix(col, uSunColor * 1.2, face * (0.12 + pow(toSun, 4.0) * 0.9) * uSunStrength);
      col = mix(col, pale, exp(-max(el, 0.0) * 13.0) * 0.6);
      // Fewer clouds of a kind means they are missing from some sides of the sky, not that you see through them
      float much = i == 0 ? uBanks.x : i == 1 ? uBanks.y : uBanks.z;
      float a = laid(min(c.a, smoothstep(-0.1, 0.12, much * 1.1 - airNoise(flat2 * 1.4 + n * 9.3 + uDrift * 2.0))), grain);
      sky = mix(sky, col, a);
    }

    // Rain falling out of the banks far away: curtains of grain leaning with the wind, and a slit of light where it stays dry
    if (uCurtain > 0.02 && el < 0.34) {
      vec2 lean = flat2 - vec2(-flat2.y, flat2.x) * el * 0.35;
      float where = airNoise(flat2 * 2.6 + uDrift * 9.0 + 20.0) * 0.65 + airNoise(lean * 9.0) * 0.35;
      float fall = smoothstep(0.4, 0.75, where) * smoothstep(0.3, 0.06, el) * (0.5 + airNoise(lean * 34.0 + uDrift * 60.0) * 0.7);
      sky = mix(sky, mix(uCloudLight, vec3(1.0), 0.45), smoothstep(0.66, 0.34, where) * exp(-pow((el - 0.085) * 22.0, 2.0)) * 0.85 * uCurtain);
      sky = mix(sky, mix(uCloudDark, uHorizon, 0.22), clamp((fall * 1.3 - grain * 0.7) * 1.4, 0.0, 0.85) * uCurtain);
    }

    sky = mix(sky, pale, exp(-max(el, 0.0) * 30.0) * 0.55);
    vec3 ray = dir * 6000.0;
    sky = mix(sky, mix(uAir[4].rgb, uAir[3].rgb, pow(toSun, 5.0) * uAir[2].w * 0.45), mistAlong(ray, 6000.0) * 0.85);
    return sky;
  }`;

const SKY_FRAGMENT = /* glsl */ `
  varying vec3 vDir;
  ${SKY_GLSL}
  void main() {
    gl_FragColor = vec4(skyAt(normalize(vDir)), 1.0);
    #include <colorspace_fragment>
  }`;

export function createSkyAndWater(scene, world) {
  const loader = new THREE.TextureLoader();
  const clouds = loader.load(cloudsUrl);
  clouds.wrapS = THREE.RepeatWrapping;

  const color = () => ({ value: new THREE.Color() });
  // Filled in by dress() and update()
  const skyUniforms = {
    ...air, uClouds: { value: clouds }, uGrain: THREE.ShaderLib.toon.uniforms.uGrain, // loaded with the brush
    uFine: { value: 0.001 }, uSpeck: { value: 0.001 }, uDrift: { value: 0 }, uCurtain: { value: 0 }, uStars: { value: 0 }, uSunStrength: { value: 0 }, uBanks: { value: new THREE.Vector3() }, uSunDir: { value: new THREE.Vector3() },
    uZenith: color(), uHorizon: color(), uCloudDark: color(), uCloudLight: color(), uSunColor: color(),
  };
  const skyMesh = new THREE.Mesh(
    new THREE.SphereGeometry(4800, 36, 22),
    new THREE.ShaderMaterial({ vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false })
  );
  skyMesh.renderOrder = 2; // only fills pixels nothing else covered
  skyMesh.frustumCulled = false;
  const port = new THREE.Vector4();
  skyMesh.onBeforeRender = (renderer, _, lens) => {
    const fine = 2 / (lens.projectionMatrix.elements[5] * renderer.getCurrentViewport(port).w);
    skyUniforms.uFine.value = fine;
    skyUniforms.uSpeck.value = fine * Math.max(0.75, port.w / renderer.domElement.height); // the scene has fewer pixels than the canvas, see main.js
  };
  scene.add(skyMesh);

  const sea = createWater(scene, world, skyUniforms);
  const swim = createSwimmers(scene, world, sea.ring, sea.levelAt);

  const a = air.uAir.value;

  // Colours of the day, from the weather
  const DRESSED = Object.entries({ uZenith: 'zenith', uHorizon: 'horizon', uCloudDark: 'cloudDark', uCloudLight: 'cloudLight', uSunColor: 'sunColor', uSunDir: 'sunDir', uBanks: 'banks' });
  function dress(now) {
    for (const [name, key] of DRESSED) skyUniforms[name].value.copy(now[key]);
    skyUniforms.uCurtain.value = now.curtain;
    skyUniforms.uSunStrength.value = now.sunStrength;
    skyUniforms.uStars.value = now.stars;
    wind.uCloudShade.value = now.patches;
    wind.uWet.value = Math.min(1, now.rain * 1.3);

    now.horizon.toArray(a, 0);
    now.haze.toArray(a, 4);
    now.sunDir.toArray(a, 8);
    now.sunColor.toArray(a, 12);
    now.mist.toArray(a, 16);
    a[3] = now.fogDensity;
    a[7] = now.mistDensity;
    a[11] = now.sunStrength;
    a[19] = now.mistHeight;
    now.waterShallow.toArray(a, 24);
    now.waterDeep.toArray(a, 28);
    a[27] = now.waveAmp;
  }

  let floor = null;
  function update(dt, elapsed, eye, windStrength) {
    a[15] = elapsed;
    wind.uTime.value = elapsed;
    wind.uWind.value = windStrength;
    skyUniforms.uDrift.value += dt * (0.0002 + windStrength * 0.0007);
    a[20] += dt * (0.4 + windStrength * 2);
    a[21] += dt * (0.5 + windStrength * 2.6);
    skyMesh.position.copy(eye);
    swim(elapsed, eye);

    // Mist settles on the lowest ground within 300 m, so there is some to look down on from the pass too
    let low = Infinity;
    for (let i = 0; i < 24; i++) {
      const r = 60 + (i % 3) * 120;
      low = Math.min(low, world.getTerrainHeight(eye.x + Math.cos(i * 0.785) * r, eye.z + Math.sin(i * 0.785) * r));
    }
    low = Math.max(low, 0);
    floor = floor === null || Math.abs(low - floor) > 60 ? low : floor + (low - floor) * Math.min(1, dt * 0.25);
    a[22] = floor;
  }

  return { dress, update, sea: sea.uniforms, swell: sea, sky: skyUniforms };
}

// Other islands on the horizon, far enough to be nothing but a tone
export function createHorizon() {
  const group = new THREE.Group();
  const mat = paint({ color: '#4d5c68' }, { brushed: false });
  for (const [x, z, rx, rz, top, seed] of [
    [-6800, 900, 1300, 3100, 420, 1.4],
    [-2600, -6200, 2900, 1100, 470, 4.8],
    [6900, -1500, 1300, 3600, 560, 8.2],
    [1600, 6600, 2400, 1000, 430, 12.1],
    [-5200, 5400, 1300, 1000, 280, 15.7],
  ]) {
    const g = new THREE.PlaneGeometry(rx * 2, rz * 2, 54, 54).rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const [lx, lz] = [pos.getX(i), pos.getZ(i)];
      const mask = 1 - smoothstep(0.28, 0.96, Math.hypot(lx / rx, lz / rz));
      const ridge = ridgedFbm2D(lx * 0.0011 + seed, lz * 0.0011 - seed, 4);
      const broad = fbm2D(lx * 0.0007 - seed, lz * 0.0007 + seed, 3) * 0.5 + 0.5;
      pos.setY(i, mask > 0.001 ? lerp(-14, top * (0.3 + 0.85 * ridge * broad), mask ** 0.85) : -14);
    }
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, 0, z);
    group.add(mesh);
  }
  return group;
}
