import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import grainUrl from '../island/grain.webp';
import { artUrl } from '../world/paint.js';
import { actor, calm, film, oneOf, play, shoot } from '../world/acting.js';

// The title picture, alive. ui-couverture is a painted board with a hole in it. Here the board gets its light and its water:
// the beam only wakes the grain it passes over, the letters stand in its way, and the sea is cut in strips that show the real island upside down.
// Everything is counted in units of the board, 2000 by 1190, y down.
const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PRINT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uGame, uBoard, uWord, uGrain;
  uniform vec4 uBox; // what the screen shows of the board: left, top, width, height
  uniform vec4 uTitle; // where the title is on it
  uniform float uTime, uOn, uTurn; // uTurn: where the lamp looks. 0 right, a quarter turn is towards you
  const vec2 SIZE = vec2(2000.0, 1190.0);
  const vec2 LAMP = vec2(540.0, 745.0);
  const float SEA = 906.0, DEEP = 284.0, ROWS = 7.0;

  float detail; // which size of the board to read. Left alone, the card takes a tiny one wherever two facets meet, and a line shows.
  float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  float grain(vec2 p) { return textureLod(uGrain, p / 420.0, max(0.0, detail - 0.5)).r; }
  // As in tools/draw/brush.py: the crayon takes the tops of the grain first
  float crayon(float light, float g) { return clamp((light * 1.1 - g) / 0.35 + 0.5, 0.0, 1.0) * smoothstep(0.0, 0.12, light); }
  // On a tall screen the sky goes on over the top of the board
  vec4 painted(vec2 p) { return textureLod(uBoard, vec2(p.x, SIZE.y - (p.y < 0.0 ? abs(mod(p.y, 120.0) - 60.0) : p.y)) / SIZE, detail); }

  // x: inside the beam, with a clean edge. y: its strength for the crayon. z: the haze all round when the lamp looks at you.
  vec3 beam(vec2 p) {
    vec2 q = vec2(p.x - LAMP.x, LAMP.y - p.y);
    float c = cos(uTurn), s = sin(uTurn), k = max(abs(c), 0.05), far = length(q);
    q.x *= c < 0.0 ? -1.0 : 1.0;
    float a = atan(q.y, q.x);
    float in01 = smoothstep(-0.8, 0.8, min(a - atan(0.03 / k), atan(0.35 / k) - a) * far);
    float side = smoothstep(0.08, 0.5, abs(c)) * (0.78 + 0.22 * s); // facing you it has no edges left, turned away it is dimmer
    float haze = (1.0 - smoothstep(0.0, 0.55, abs(c))) * max(s, 0.0);
    return vec3(in01 * side, in01 * side * max(0.0, 1.0 - far / 760.0), haze * max(0.0, 1.0 - far / 1250.0)) * uOn;
  }

  // The letters are cut out and stand off the board, so they take the light from what is behind them
  float shade(vec2 p, float g) {
    vec2 at = (p - uTitle.xy) / uTitle.zw;
    if (at.x < -0.02 || at.x > 1.04 || at.y < -0.5 || at.y > 1.0) return 0.0;
    vec2 way = normalize(LAMP - p) / uTitle.zw;
    float dark = 0.0;
    for (int i = 0; i < 12; i++) {
      float step = float(i) + g;
      vec2 b = at + way * step * 6.0;
      if (b.x > 0.0 && b.x < 1.0 && b.y > 0.0 && b.y < 1.0) dark = max(dark, smoothstep(0.35, 0.65, textureLod(uWord, vec2(b.x, 1.0 - b.y), 1.0).a) * (1.0 - step / 13.0));
    }
    return crayon(dark * 0.95, g);
  }

  // Everything that is not water
  vec3 above(vec2 p, bool near) {
    vec4 board = painted(p);
    vec3 c = board.rgb;
    float g = grain(p);
    float sky = smoothstep(1.7, 2.1, board.g / max(board.r, 0.01)) * step(p.y, SEA); // only the teal inks take the light, not the rock nor the paper
    if (sky > 0.0) {
      vec3 b = beam(p);
      float lit = near ? 1.0 - shade(p, g) : 1.0;
      c = mix(c, vec3(0.153, 0.369, 0.388), b.x * 0.92 * lit * sky);
      c = mix(c, vec3(0.255, 0.494, 0.478), crayon(b.y * lit, g) * sky * 0.95);
      c = mix(c, vec3(0.196, 0.427, 0.439), crayon(b.z * lit, g) * sky * 0.9);
      float far = length(p - LAMP);
      c = mix(c, vec3(0.80, 0.63, 0.36), crayon(max(0.0, 1.0 - far / 92.0) * (0.5 + 0.5 * b.z) * uOn, g) * sky * 0.55);
      if (near) c = mix(c, vec3(0.30, 0.52, 0.47), crayon((1.0 - textureLod(uBoard, vec2(p.x, SIZE.y - p.y) / SIZE, 6.0).a) * 0.7 * uOn, g) * 0.5 * sky); // the day leaks out of the island
    }
    if (board.a < 1.0) {
      vec2 at = (p - uBox.xy) / uBox.zw;
      vec3 day = texture2D(uGame, clamp(vec2(at.x, 1.0 - at.y), 0.001, 0.999)).rgb;
      if (near) day *= 1.0 - 0.45 * textureLod(uBoard, vec2(p.x - 10.0, SIZE.y - p.y + 12.0) / SIZE, 2.0).a; // the board is thick
      c += day * (1.0 - board.a);
    }
    return c;
  }

  float tent(float a, float peak) { return a < peak ? (a + 1.0) / (1.0 + peak) : (1.0 - a) / (1.0 - peak); }
  // A strip cut with a knife: it swells on one side at the top, on the other below
  float strip(float a, float lean, float thick, float v, float px) {
    return smoothstep(-0.6, 0.6, min(tent(a, -lean) * thick - v, tent(a, lean) * thick + v) / px);
  }

  // Paper or rock in the way: the water goes on behind it, as it is near the left edge
  vec3 sea(vec2 p) {
    vec4 c = painted(p);
    return c.a > 0.99 && c.g > c.r * 1.9 ? c.rgb : painted(vec2(140.0 + p.x * 0.07, p.y)).rgb;
  }

  // What stands over the water at x, seen in a strip of it. One ink to a facet, as if it were cut out of the picture above.
  vec4 mirrored(vec2 at) {
    vec4 board = painted(at);
    if (board.a > 0.5) return vec4(board.r > 0.6 ? board.rgb : above(at, false), board.r > 0.6 ? 0.8 : 0.0);
    vec3 day = vec3(0.0);
    for (int i = 0; i < 5; i++) {
      vec2 from = (at + vec2(float(i - 2) * 9.0, float(i % 2) * 14.0) - uBox.xy) / uBox.zw;
      day += texture2D(uGame, clamp(vec2(from.x, 1.0 - from.y), 0.001, 0.999)).rgb;
    }
    return vec4(day / 5.0, 1.0);
  }

  // rgb: what the facet at x shows, in the row at y. a: how much of the island is in it.
  vec4 ink(float x, float y) {
    vec4 seen = y > 1034.0 ? mirrored(vec2(x, 1022.0 - (y - 1034.0) * 3.0)) : vec4(0.0);
    if (seen.a == 0.0) seen.rgb = mix(above(vec2(x, 916.0 - (y - 916.0) * 1.15), false), vec3(0.42, 0.64, 0.61), 0.22);
    return seen;
  }

  vec3 water(vec2 p, float px) {
    float t = (p.y - SEA) / DEEP;
    vec3 c = sea(vec2(p.x + 16.0 * sin(uTime * 0.23 + floor(t * 5.0) * 1.7) * smoothstep(0.1, 0.4, t), p.y + 1.5 * sin(uTime * 0.4 + p.x * 0.004) * t));
    for (int i = 0; i < 2; i++) {
      float sheet = float(i), row = ROWS * log(1.0 + t / 0.1) + sheet * 0.5, id = floor(row);
      float mid = SEA + DEEP * 0.1 * (exp((id + 0.5 - sheet * 0.5) / ROWS) - 1.0); // rows are taller near you
      float tall = (0.1 + (mid - SEA) / DEEP) * DEEP / ROWS;
      if (mid < SEA + 5.0) continue;
      float r = hash(vec2(id, sheet * 7.0 + 3.0));
      float wide = mix(90.0, 430.0, t) * (0.75 + 0.6 * r);
      float drift = r * 17.0 + uTime * (0.006 + 0.01 * r) * (r > 0.5 ? 1.0 : -1.0);
      float x = p.x / wide + drift, cell = floor(x);
      float q = hash(vec2(cell, id + sheet * 31.0));
      float breath = 0.5 + 0.5 * sin(uTime * (0.3 + 0.35 * q) + q * 40.0);
      float under = smoothstep(1036.0, 1052.0, mid) * smoothstep(690.0, 960.0, (cell + 0.5 - drift) * wide); // in front of the island the water is full of it
      float span = mix(0.2 + 0.6 * breath * q, 0.7 + 0.28 * breath, under);
      float thick = tall * mix(0.07 + 0.12 * breath, mix(0.5, 0.2, smoothstep(1050.0, 1180.0, mid)) * (0.75 + 0.25 * breath), under) * uOn;
      float in01 = strip((fract(x) * 2.0 - 1.0) / span, q * 1.2 - 0.6, thick, p.y - mid, px);
      if (in01 <= 0.0) continue;
      float lean = (p.x + (p.y - mid) * (q > 0.5 ? 2.6 : -2.6)) / 44.0, facet = floor(lean) + 0.5;
      vec4 seen = ink(facet * 44.0, mid);
      float edge = lean - facet, soft = 0.5 - (0.5 - abs(edge)) * 44.0 / (4.0 * px); // two facets meet on a slope, which would show as stairs
      if (soft > 0.0) seen = mix(seen, ink((facet + sign(edge)) * 44.0, mid), soft);
      c = mix(c, seen.rgb, in01 * mix(0.72, 0.88, seen.a) * smoothstep(1.2, 0.5, t));
    }
    // The lamp comes down the water in pieces, one to a row
    float row = 6.5 * log(1.0 + t / 0.08), id = floor(row);
    float mid = SEA + DEEP * 0.08 * (exp((id + 0.5) / 6.5) - 1.0);
    if (mid > 925.0 && mid < 1120.0) {
      float r = hash(vec2(id, 5.0)), breath = 0.5 + 0.5 * sin(uTime * (0.9 + r) + r * 30.0);
      float span = (9.0 + (mid - SEA) * 0.11) * (0.45 + 0.75 * breath);
      float at = p.x - LAMP.x - 7.0 * sin(uTime * 0.6 + r * 20.0) * (mid - SEA) / DEEP;
      float in01 = strip(at / span, r - 0.5, (0.08 + (mid - SEA) / DEEP) * 9.0 * (0.5 + 0.5 * breath) + 0.8, p.y - mid, px);
      c = mix(c, mix(vec3(0.94, 0.576, 0.18), vec3(1.0, 0.85, 0.54), max(0.0, sin(uTurn)) * uOn), in01 * (1.0 - smoothstep(1000.0, 1120.0, mid) * 0.7));
    }
    return c;
  }

  void main() {
    vec2 p = uBox.xy + vec2(vUv.x, 1.0 - vUv.y) * uBox.zw;
    float px = uBox.z * fwidth(vUv.x);
    detail = max(0.0, log2(px * float(textureSize(uBoard, 0).x) / SIZE.x));
    vec4 board = painted(p);
    // The water stops at the foot of the rock and of the island
    float dry = max(step(p.y, SEA), step(p.y, 1034.0) * step(board.a, 0.99));
    float rock = step(p.y, 926.0) * (1.0 - smoothstep(1.7, 2.1, board.g / max(board.r, 0.01)));
    float paper = step(p.y, 1046.0) * step(0.7, board.r) * board.a;
    gl_FragColor = vec4(max(dry, max(rock, paper)) > 0.5 ? above(p, true) : water(p, px), 1.0);
  }`;

const BIRD = {
  glides: ['c 30', 'c 44'], beats: ['a 1, c 1, b 1, d 1, a 1, c 1, b 1, d 1, a 1, c 30', 'a 1, c 1, b 1, d 1, a 1, c 22'],
  flaps: ['a 1, c 1, b 1, d 1'], brakes: ['a 1, b 1, a 1, b 1, freine 40'], lands: ['envol 1, pose 16'], leaves: ['pose 4, envol 3'],
  stands: ['pose 34', 'pose 8, pose-2 3, pose 3, pose-2 14, pose 10', 'pose 12, crie 2, pose 1, crie 3, pose 1, crie 2, pose 24'],
};
const EWE = {
  stands: ['. 26, oreille 1, oreille-2 1, . 18', '. 6, mache 3, . 3, mache 3, . 3, mache 3, . 3, mache 3, . 30', '. 44'],
  looks: ['regarde 22, regarde-2 3, regarde 3, regarde-2 3, regarde 3, regarde-2 3, regarde 12'],
  watches: ['leve 16, leve-2 3, leve 3, leve-2 3, leve 26'],
};
const films = (who, acts) => Object.fromEntries(Object.entries(acts).map(([k, cues]) => [k, cues.map((c) => film(who, c))]));

// Two ways through the sky, in shares of the screen. They end and start on the hyphen, null here.
const COMES = [[1.12, 0.3], [0.86, 0.335], [0.6, 0.47], [0.44, 0.45], [0.375, 0.33], [0.43, 0.165], null];
const GOES = [null, [0.52, 0.17], [0.6, 0.37], [0.5, 0.58], [0.385, 0.53], [0.4, 0.39], [0.58, 0.4], [0.84, 0.32], [1.12, 0.2]];

const HOLE = [742, 412, 1080, 622]; // the box round the hole in the board: left, top, width, height

// board: the picture of the cover, once it is decoded
export function createCover(renderer, board) {
  const screen = document.getElementById('title-screen');
  const sheet = screen.querySelector('.board');
  const word = screen.querySelector('h1 svg');
  const texture = (image, more) => Object.assign(new THREE.Texture(image), { needsUpdate: image.naturalWidth > 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, ...more });
  const load = (url, more) => {
    const t = texture(new Image(), more);
    t.image.onload = () => (t.needsUpdate = true);
    t.image.src = url;
    return t;
  };
  const uniforms = {
    uGame: { value: null },
    uBoard: { value: texture(board, { premultiplyAlpha: true, anisotropy: 4 }) },
    uWord: { value: load(artUrl('ui-titre')) },
    uGrain: { value: load(grainUrl, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }) },
    uBox: { value: new THREE.Vector4() }, uTitle: { value: new THREE.Vector4() },
    uTime: { value: 0 }, uOn: { value: 0 }, uTurn: { value: 0.32 },
  };
  const quad = new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: PRINT, uniforms, depthTest: false, depthWrite: false }));
  const size = new THREE.Vector2();
  let time = 0;

  // ---------- The two of them ----------
  const [gullFilms, eweFilms] = [films('goeland', BIRD), films('titre-mouton', EWE)];
  const drawings = {}; // all of them now and kept, or a pose shows up late the first time
  for (const [pose] of [...Object.values(gullFilms), ...Object.values(eweFilms)].flat(2)) {
    drawings[pose] ||= Object.assign(new Image(), { src: artUrl(pose) });
  }
  const show = (img, pose) => {
    if (img.dataset.pose === pose || !drawings[pose].complete) return;
    img.dataset.pose = pose;
    img.src = drawings[pose].src;
  };
  const ewe = { ...actor(), img: sheet.querySelector('.ewe') };
  const gull = { ...actor(), img: screen.querySelector('.gull'), doing: 'comes', along: calm ? 1 : 0.16, face: -1, tilt: 0, wait: 0 };
  ewe.img.addEventListener('pointerenter', () => play(ewe, eweFilms.looks[0]));
  play(ewe, eweFilms.stands[0]);

  const path = new THREE.CatmullRomCurve3();
  const [spot, next] = [new THREE.Vector3(), new THREE.Vector3()];
  function fly(way, perch) {
    path.points = way.map((p) => (p ? new THREE.Vector3(p[0] * innerWidth, p[1] * innerHeight) : new THREE.Vector3(perch.x, perch.y)));
    path.updateArcLengths();
  }
  function gullLives(dt, perch, tall) {
    const flying = gull.doing === 'comes' || gull.doing === 'goes';
    if (gull.doing === 'away') {
      gull.wait -= dt;
      if (gull.wait < 0) Object.assign(gull, { doing: 'comes', along: 0, done: true });
      return;
    }
    if (flying) {
      const comes = gull.doing === 'comes';
      fly(comes ? COMES : GOES, perch);
      gull.along = Math.min(1, gull.along + (dt * (innerWidth + innerHeight) * 0.076 * (comes ? Math.min(1, 0.35 + (1 - gull.along) * 3.2) : Math.min(1, 0.45 + gull.along * 6))) / path.getLength());
      path.getPointAt(gull.along, spot);
      path.getPointAt(Math.min(1, gull.along + 0.012), next).sub(spot);
      const climb = Math.atan2(next.y, Math.abs(next.x) + 1);
      const k = 1 - Math.exp(-dt * 5);
      if (gull.along < 0.985) {
        gull.face += ((next.x < 0 ? -1 : 1) - gull.face) * k; // a paper bird turns round by going thin
        gull.tilt += (THREE.MathUtils.clamp(climb * 0.55, -0.5, 0.4) - gull.tilt) * k;
      }
      if (comes && gull.along > 0.93) {
        if (!gull.braked) play(gull, gullFilms.brakes[0]);
        gull.braked = true;
      } else if (gull.done) play(gull, oneOf(climb < -0.2 ? gullFilms.flaps : Math.random() < 0.5 ? gullFilms.beats : gullFilms.glides));
      if (gull.along === 1) {
        if (comes) {
          Object.assign(gull, { doing: 'stands', wait: 15 + Math.random() * 10, tilt: 0, braked: false });
          play(gull, gullFilms.lands[0]);
          play(ewe, eweFilms.watches[0]);
        } else Object.assign(gull, { doing: 'away', wait: 3 + Math.random() * 5 });
      }
    } else {
      spot.set(perch.x, perch.y, 0);
      gull.face = 1;
      gull.tilt = 0;
      gull.wait -= dt;
      if (gull.done && gull.doing === 'leaves') {
        Object.assign(gull, { doing: 'goes', along: 0 });
        play(gull, gullFilms.flaps[0]);
      } else if (gull.done && gull.wait < 0) {
        gull.doing = 'leaves';
        play(gull, gullFilms.leaves[0]);
      } else if (gull.done) play(gull, oneOf(gullFilms.stands));
    }
    show(gull.img, shoot(gull, dt));
    const bob = flying ? Math.sin(time * 1.7) * tall * 0.05 * Math.min(1, (1 - gull.along) * 8) : 0;
    gull.img.style.transform = `translate(${spot.x}px, ${spot.y + bob}px) translate(-50%, -100%) rotate(${gull.tilt * Math.sign(gull.face)}rad) scaleX(${gull.face})`;
  }

  // The shot is composed for the hole, and the rest of the screen sees what is around it: the same picture in a window of any shape
  function frame(camera) {
    const on = sheet.getBoundingClientRect();
    const [x, y, w, h] = HOLE.map((v) => (v * on.width) / 2000);
    Object.assign(camera, { fov: 22.7, zoom: 1, aspect: w / h });
    camera.setViewOffset(w, h, -on.left - x, -on.top - y, innerWidth, innerHeight);
  }

  // Draws over the picture of the game that is on the canvas now
  function render(dt) {
    const [on, title] = [sheet.getBoundingClientRect(), word.getBoundingClientRect()];
    const unit = on.width / 2000;
    time += dt;
    if (!calm) {
      uniforms.uTime.value = time;
      uniforms.uTurn.value = 0.32 + (time * Math.PI * 2) / 22; // one turn in 22 s
    }
    uniforms.uOn.value = Math.min(1, uniforms.uOn.value + dt / 2.4);
    uniforms.uBox.value.set(-on.left / unit, -on.top / unit, innerWidth / unit, innerHeight / unit);
    uniforms.uTitle.value.set((title.left - on.left) / unit, (title.top - on.top) / unit, title.width / unit, title.height / unit);

    renderer.getDrawingBufferSize(size);
    if (uniforms.uGame.value?.image.width !== size.x || uniforms.uGame.value.image.height !== size.y) {
      uniforms.uGame.value?.dispose();
      uniforms.uGame.value = Object.assign(new THREE.FramebufferTexture(size.x, size.y), { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    }
    renderer.copyFramebufferToTexture(uniforms.uGame.value);
    quad.render(renderer);

    const perch = { x: title.left + title.width * 0.4405, y: title.top + title.height * 0.47 }; // the top of the hyphen
    const tall = title.height * 0.4;
    gull.img.style.height = `${tall}px`;
    if (calm) gull.img.style.transform = `translate(${perch.x}px, ${perch.y}px) translate(-50%, -100%)`;
    else {
      gullLives(dt, perch, tall);
      if (ewe.done) play(ewe, oneOf(eweFilms.stands));
      show(ewe.img, shoot(ewe, dt));
    }
    screen.classList.add('live');
    held.remove();
  }

  // The picture stays with the letters while they fade together
  const held = document.createElement('canvas');
  function hold() {
    render(0);
    const { domElement } = renderer;
    Object.assign(held, { className: 'held', width: domElement.width, height: domElement.height });
    held.getContext('2d').drawImage(domElement, 0, 0);
    screen.prepend(held);
    for (const { value } of [uniforms.uBoard, uniforms.uWord]) value.dispose(); // 30 MB. They go back to the card by themselves if the title does.
  }

  return { frame, hold, render, uniforms, gull, ewe };
}
