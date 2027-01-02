import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { wind } from '../world/paint.js';

// Scene > half-size picture with its blur radius in alpha > lens blur > an eighth-size glow > the final picture (grade, darker corners, grain).
// Only the final picture has every pixel of the canvas. The scene has a share of them, see resize().
// The scene is drawn in display values, as it would be straight on screen, so transparent things blend as they always did.
// Blur and glow are worked out in linear light.
const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const TRANSFER = /* glsl */ `
  vec3 display(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(0.41667)) - 0.055, step(0.0031308, c)); }
  // One bad pixel (not a number) would come out of the blur as a black disc
  vec3 linear(vec3 c) {
    if ((floatBitsToUint(c.r + c.g + c.b) & 0x7f800000u) == 0x7f800000u) c = vec3(0.2);
    return mix(c / 12.92, pow((max(c, 0.0) + 0.055) / 1.055, vec3(2.4)), step(0.04045, c));
  }`;

// Radius of the blur disc in half-size pixels, negative in front of the focus
const LENS = /* glsl */ `
  uniform sampler2D uDepth;
  uniform vec4 uLens; // 1 / focus distance, strength, most blur in front, most blur behind
  uniform vec2 uClip;
  float metres(float z) { return uClip.x * uClip.y / (uClip.y - z * (uClip.y - uClip.x)); }
  float disc(float z) {
    float x = uLens.x - 1.0 / metres(z);
    float slack = uLens.x * 0.2;
    return x > 0.0 ? min(max(x - slack, 0.0) * uLens.y, uLens.w) : -min(max(-x - slack, 0.0) * uLens.y * 2.2, uLens.z);
  }`;

const HALF = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene;
  uniform vec2 uPixel;
  ${LENS}
  ${TRANSFER}
  void main() {
    // The nearest of the four decides, so a sharp edge never leaks into the blur behind it
    vec4 z = vec4(texture2D(uDepth, vUv + uPixel * vec2(-0.5, -0.5)).r, texture2D(uDepth, vUv + uPixel * vec2(0.5, -0.5)).r,
      texture2D(uDepth, vUv + uPixel * vec2(-0.5, 0.5)).r, texture2D(uDepth, vUv + uPixel * vec2(0.5, 0.5)).r);
    gl_FragColor = vec4(min(linear(texture2D(uScene, vUv).rgb), 6.0), disc(min(min(z.x, z.y), min(z.z, z.w))));
  }`;

// The widest blur in every square of 16 half-size pixels, so the lens blur knows where it has nothing to do
const WIDEST = /* glsl */ `
  uniform sampler2D uHalf;
  void main() {
    ivec2 first = ivec2(gl_FragCoord.xy) * 16, last = textureSize(uHalf, 0) - 1;
    float most = 0.0;
    for (int i = 0; i < 256; i++) most = max(most, abs(texelFetch(uHalf, min(first + ivec2(i % 16, i / 16), last), 0).a));
    gl_FragColor = vec4(most);
  }`;

// One golden-angle spiral. A sample counts where its own disc reaches this pixel, and what is behind cannot spill forward.
const BLUR = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uHalf, uWidest;
  uniform vec2 uPixel;
  uniform float uReach;
  const float STEP = 0.72;
  void main() {
    vec4 here = texture2D(uHalf, vUv);
    vec3 sum = here.rgb;
    float total = 1.0, front = 0.0, r = STEP;
    vec2 turn = vec2(1.0, 0.0);
    // Nothing counts from further away than the widest disc around, so the walk ends there. The nine squares reach 16 pixels, uReach is 9 at most.
    float widest = 0.0;
    ivec2 square = ivec2(vUv * vec2(textureSize(uHalf, 0))) / 16, last = textureSize(uWidest, 0) - 1;
    for (int i = 0; i < 9; i++) widest = max(widest, texelFetch(uWidest, clamp(square + ivec2(i % 3, i / 3) - 1, ivec2(0), last), 0).r);
    float end = min(uReach, widest + 0.6);
    const mat2 GOLDEN = mat2(-0.7373688, 0.6754903, -0.6754903, -0.7373688);
    for (int i = 0; i < 60; i++) {
      if (r > end) break;
      turn = GOLDEN * turn;
      vec4 s = texture2D(uHalf, vUv + turn * r * uPixel);
      float size = abs(s.a);
      if (s.a > here.a) size = min(size, abs(here.a) * 2.0);
      float m = smoothstep(r - 0.6, r + 0.6, size);
      sum += mix(sum / total, s.rgb, m);
      if (s.a < 0.0) front += m;
      total += 1.0;
      r += STEP / r;
    }
    float all = total;
    for (; r <= uReach && all < 61.0; r += STEP / r) all += 1.0; // the front is weighed against the whole walk
    gl_FragColor = vec4(sum / total, max(smoothstep(0.35, 1.1, -here.a), smoothstep(0.0, 0.42, front / all)));
  }`;

// rgb: what glows. Orange means somebody is home, so orange light is the key, with anything painted brighter than white.
// a: open sky towards the sun
const GLOW = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene, uDepth;
  uniform vec2 uPixel;
  uniform vec3 uSun; // on screen, z: strength
  ${TRANSFER}
  void main() {
    vec3 sum = vec3(0.0);
    float sky = 0.0;
    for (int i = 0; i < 16; i++) {
      vec2 at = vUv + (vec2(i % 4, i / 4) - 1.5) * uPixel * 0.5;
      vec3 c = min(linear(texture2D(uScene, at).rgb), 6.0);
      float far = step(1.0, texture2D(uDepth, at).r);
      float amber = smoothstep(0.62, 0.95, c.r) * smoothstep(0.7, 0.88, 1.0 - c.b / max(c.r, 0.001)) * (1.0 - far);
      sum += c * amber + max(c - 1.0, 0.0) * 0.6 + c * smoothstep(0.62, 0.95, dot(c, vec3(0.3, 0.59, 0.11))) * (1.0 - far) * 0.35;
      sky += far * smoothstep(0.35, 1.1, dot(c, vec3(0.33)));
    }
    float aspect = uPixel.y / uPixel.x;
    float round = 1.0 - smoothstep(0.0, 0.55, length((vUv - uSun.xy) * vec2(aspect, 1.0)));
    gl_FragColor = vec4(sum, sky * round * uSun.z) / 16.0;
  }`;

const SPREAD = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uFrom;
  uniform vec2 uPixel, uAxis;
  uniform vec3 uSun;
  void main() {
    vec3 sum = vec3(0.0);
    float w = 0.0, ray = 0.0;
    for (int i = -7; i <= 7; i++) {
      float k = exp(-float(i * i) * 0.045);
      sum += texture2D(uFrom, vUv + float(i) * uAxis * uPixel * 1.4).rgb * k;
      w += k;
    }
    // Shafts: the open sky smeared away from the sun, once coarse and once fine
    vec2 step = (uSun.xy - vUv) * (uAxis.x > 0.5 ? 0.062 : 0.0078);
    for (int i = 0; i < 8; i++) ray += texture2D(uFrom, vUv + step * (float(i) + 0.5)).a;
    gl_FragColor = vec4(sum / w, ray / 8.0);
  }`;

const FINAL = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uScene, uBlur, uGlow, uBrush;
  uniform vec3 uShade, uLight, uFamily, uSunColor;
  uniform vec2 uPixel, uGrade; // how much of the family, saturation
  uniform float uSeed, uTime, uWet, uPane; // uPane: metres to the glass
  ${LENS}
  ${TRANSFER}
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  // Drops on the windscreen: a few that sit, a few that run. xy: how far they bend the view, z: shade, w: light on top
  vec4 drops(vec2 p, float cells, float run) {
    p.y += uTime * run * (0.5 + hash(vec2(floor(p.x * cells), 3.0)));
    vec2 g = p * cells * vec2(1.0, run > 0.0 ? 0.45 : 1.0);
    vec2 id = floor(g);
    float seed = hash(id + 7.3);
    vec2 d = (fract(g) - 0.5 - (vec2(seed, fract(seed * 7.7)) - 0.5) * 0.5) * vec2(1.0, run > 0.0 ? 2.2 : 1.0);
    float size = mix(0.1, 0.27, fract(seed * 13.1)) * smoothstep(seed, seed + 0.25, uWet * 1.25);
    float edge = length(d * vec2(1.0, 0.8 + d.y)) / max(size, 0.001);
    float in01 = smoothstep(1.0, 0.75, edge) * step(0.02, size);
    return vec4(d / cells * in01 * 2.6, in01 * smoothstep(0.45, 1.0, edge), in01 * smoothstep(0.5, 0.2, length(d / max(size, 0.001) - vec2(-0.3, 0.35))));
  }
  void main() {
    vec2 tooth = texture2D(uBrush, gl_FragCoord.xy / 460.0).rg - 0.5;
    vec2 at = vUv;
    vec4 water = vec4(0.0);
    // Only where one looks through the glass: the cab stays dry
    if (uWet > 0.0 && metres(texture2D(uDepth, vUv).r) > uPane) {
      vec2 p = vUv * vec2(uPixel.y / uPixel.x, 1.0) + tooth * 0.004;
      water = drops(p, 17.0, 0.0) + drops(p + 0.31, 31.0, 0.0) * 0.8 + drops(p + 0.7, 14.0, 0.05);
      at -= water.xy * vec2(uPixel.x / uPixel.y, 1.0);
    }
    vec4 blur = texture2D(uBlur, at);
    float soft = max(blur.a, smoothstep(0.25, 1.1, disc(texture2D(uDepth, at).r)));
    vec3 c = mix(linear(texture2D(uScene, at).rgb), blur.rgb, soft);
    vec4 glow = texture2D(uGlow, vUv);
    c = mix(c * (1.0 - water.z * 0.35), vec3(0.75, 0.8, 0.82), water.w * 0.55);
    c += glow.rgb * 1.15;
    c = mix(c, uSunColor, min(glow.a * 0.75, 0.5));
    // Brighter than paper: go towards white instead of losing one channel after the other
    float most = max(c.r, max(c.g, c.b));
    if (most > 1.0) c = mix(c / most, vec3(1.0), min((most - 1.0) * 0.35, 0.8));
    c = display(c);

    // One family of colours: cool shadows, warm lights
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    c = mix(vec3(l), c, uGrade.y) * mix(uShade, uLight, smoothstep(0.08, 0.72, l));
    c = mix(c, uFamily * (0.25 + l * 1.1), uGrade.x * (1.0 - l * 0.6));

    c += uFamily * 0.09 * pow(1.0 - l, 4.0); // paint has no true black

    c *= 1.0 - 0.22 * smoothstep(0.45, 0.95, length((vUv - 0.5) * vec2(1.25, 1.1)) * 1.1);

    float grain = hash(gl_FragCoord.xy + uSeed) + hash(gl_FragCoord.xy * 0.5 + 91.7 + uSeed) - 1.0;
    c += grain * 0.022 * (0.4 + tooth.x + 0.5) * (1.0 - 0.5 * l);
    gl_FragColor = vec4(c, 1.0);
  }`;

export function createView(renderer, scene, camera) {
  const target = (options) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
  const full = target({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  // three only writes display values into a target that says it belongs to a headset
  full.isXRRenderTarget = true;
  full.texture.colorSpace = THREE.SRGBColorSpace;
  const half = target();
  const blurred = target();
  const widest = target({ minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const glowA = target();
  const glowB = target();
  const probe = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false });

  const v2 = () => ({ value: new THREE.Vector2() });
  const shared = {
    uScene: { value: full.texture }, uDepth: { value: full.depthTexture }, uHalf: { value: half.texture }, uBlur: { value: blurred.texture }, uWidest: { value: widest.texture },
    uLens: { value: new THREE.Vector4(1 / 15, 30, 8, 2.2) }, uClip: { value: new THREE.Vector2(camera.near, camera.far) },
    uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color() }, uReach: { value: 8 },
  };
  const pass = (fragmentShader, uniforms) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms: { ...shared, ...uniforms }, depthTest: false, depthWrite: false }));
  const fullPixel = v2();
  const halfPixel = v2();
  const glowPixel = v2();
  const passes = {
    half: pass(HALF, { uPixel: fullPixel }),
    widest: pass(WIDEST, {}),
    blur: pass(BLUR, { uPixel: halfPixel }),
    glow: pass(GLOW, { uPixel: glowPixel }),
    wide: pass(SPREAD, { uPixel: glowPixel, uFrom: { value: glowA.texture }, uAxis: { value: new THREE.Vector2(1, 0) } }),
    tall: pass(SPREAD, { uPixel: glowPixel, uFrom: { value: glowB.texture }, uAxis: { value: new THREE.Vector2(0, 1) } }),
    final: pass(FINAL, {
      uPixel: fullPixel, uGlow: { value: glowA.texture }, uBrush: wind.uBrush,
      uShade: { value: new THREE.Color(1, 1, 1) }, uLight: { value: new THREE.Color(1, 1, 1) }, uFamily: { value: new THREE.Color() },
      uGrade: v2(), uSeed: { value: 0 }, uTime: { value: 0 }, uWet: { value: 0 }, uPane: { value: 2.4 },
    }),
    probe: pass(/* glsl */ `${LENS}
      void main() {
        float z = 1.0;
        for (int i = 0; i < 25; i++) z = min(z, texture2D(uDepth, vec2(0.5) + (vec2(i % 5, i / 5) - 2.0) * 0.012).r);
        gl_FragColor = vec4(metres(z));
      }`),
  };
  const finish = passes.final.material.uniforms;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const size = new THREE.Vector2();
  // share: pixels of the scene to one of the canvas, along a side. samples: how soft its edges are.
  function resize(share = 1, samples = 4) {
    renderer.getDrawingBufferSize(size);
    if (full.samples !== samples) full.dispose();
    full.samples = samples;
    const [w, h] = [size.x, size.y];
    const fit = (t, k, pixel) => {
      const [tw, th] = [Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))];
      t.setSize(tw, th);
      pixel.value.set(1 / tw, 1 / th);
    };
    fit(full, 1 / share, fullPixel);
    // three gives its depth the new size only when it is painted. Whoever reads it before that, like the camera in your hand, would bring it back at the old size, and the picture would stay black.
    Object.assign(full.depthTexture.image, { width: full.width, height: full.height });
    // The outline of what is out of focus comes from the half-size picture. It keeps its size until the scene has less than three quarters, or the rim of the dashboard turns into steps.
    const most = Math.min(1, share / 0.75);
    fit(half, 2 / most, halfPixel);
    fit(blurred, 2 / most, halfPixel);
    widest.setSize(Math.ceil(half.width / 16), Math.ceil(half.height / 16));
    halfPixel.value.set(2 / w, 2 / h); // the lens counts in half pixels of the canvas, so its blur looks the same whatever the share
    fit(glowA, 8, glowPixel);
    fit(glowB, 8, glowPixel);
  }
  resize();

  // Where the lens looks: at (metres), strength, and the most blur allowed in front and behind, in half pixels at 1080p
  const lens = shared.uLens.value;
  const aim = { at: 15, strength: 30, front: 8, behind: 2.2 };
  function focus(at, strength, front, behind) {
    Object.assign(aim, { at, strength, front, behind });
  }

  // The camera's own autofocus: the depth in the middle of the frame, read back a few frames late
  let sharpAt = 15;
  let reading = false;
  const depthPx = new Float32Array(4);
  function autofocus() {
    if (!reading) {
      reading = true;
      draw(passes.probe, probe);
      renderer.readRenderTargetPixelsAsync(probe, 0, 0, 1, 1, depthPx).then(() => (sharpAt = Math.min(depthPx[0], 400)), () => {}).finally(() => (reading = false));
    }
    return sharpAt;
  }

  function draw(quad, to) {
    renderer.setRenderTarget(to);
    quad.render(renderer);
  }

  const sun = new THREE.Vector3();
  function setMood(now, wet = 0, pane = 2.4) {
    finish.uPane.value = pane;
    sun.copy(now.sunDir).multiplyScalar(1000).add(camera.position).project(camera);
    const ahead = sun.z < 1 ? 1 : 0;
    shared.uSun.value.set(sun.x * 0.5 + 0.5, sun.y * 0.5 + 0.5, ahead * now.shafts);
    shared.uSunColor.value.copy(now.sunColor);
    // Grade colours are multipliers on display values, so no colour management
    finish.uShade.value.copy(now.shade);
    finish.uLight.value.copy(now.light);
    finish.uFamily.value.copy(now.family);
    finish.uGrade.value.set(now.unity, now.saturation);
    finish.uWet.value = wet;
  }

  function ease(dt) {
    const k = 1 - Math.exp(-dt * 4);
    const scale = size.y / 1080;
    lens.x += (1 / aim.at - lens.x) * k;
    lens.y += (aim.strength * scale - lens.y) * k;
    lens.z += (aim.front * scale - lens.z) * k;
    lens.w += (aim.behind * scale - lens.w) * k;
    shared.uReach.value = Math.min(Math.max(lens.z, lens.w), 9);
  }

  function render(dt = 0) {
    ease(dt);
    finish.uTime.value += dt;
    if (dt && !still.matches) finish.uSeed.value = Math.floor(performance.now() / 70) % 97; // grain changes 14 times a second
    renderer.setRenderTarget(full);
    renderer.render(scene, camera);
    draw(passes.half, half);
    draw(passes.widest, widest);
    draw(passes.blur, blurred);
    draw(passes.glow, glowA);
    draw(passes.wide, glowB);
    draw(passes.tall, glowA);
    draw(passes.final, null);
  }

  return { render, resize, focus, autofocus, setMood };
}
