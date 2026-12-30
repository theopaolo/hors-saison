import * as THREE from 'three';
import { LAND_GLSL } from '../world/island.js';
import { lin, wind } from '../world/paint.js';
import { air, AIR_GLSL } from './air.js';

// What boots, tyres, birds and paws leave behind them, in sand and in soft ground. Yours fade, and the oldest make room for the new ones.
// Those that were there before you stay (leave).
const COUNT = 2600;
const FIXED = 1100;
// WAKE is water that wheels push apart, DRIP the wet tread after it, MUD and SAND what they carry onto the road, FILM the line they leave in the rain.
export const [BOOT, TYRE, WET, BIRD, PAW, WAKE, DRIP, MUD, SAND, FILM] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
// Seconds before a mark is gone. Where the waves come it goes with one of them.
const LASTS = { beach: 900, grass: 70, road: 26, swash: 14, field: 260, wake: 5, dirt: 160, film: 9 };
const [WET_FOR, DIRTY_FOR] = [26, 34]; // metres a wheel stays wet, or dirty

// splash(x, y, z, way, much, back): a wheel in water throws it to its side, way
export function createTracks(scene, world, splash) {
  const geo = new THREE.InstancedBufferGeometry();
  const sheet = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geo.index = sheet.index;
  for (const name of ['position', 'uv']) geo.setAttribute(name, sheet.attributes[name]);
  // Three corners of the mark on the ground are enough: its middle, and how far its side and its front reach
  const attribute = (name, size) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array((COUNT + FIXED) * size), size);
    geo.setAttribute(name, a);
    return a;
  };
  const [middle, side, front, life] = [attribute('aMiddle', 4), attribute('aSide', 4), attribute('aFront', 4), attribute('aLife', 1)]; // w: born, kind, strength
  geo.instanceCount = COUNT + FIXED;
  const uniforms = { ...air, ...world.land, uWet: wind.uWet, uNow: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: /* glsl */ `
      attribute vec4 aMiddle, aSide, aFront;
      attribute float aLife;
      uniform float uNow;
      varying vec2 vAt, vSun;
      varying vec3 vHere;
      varying vec3 vKind; // kind, how much is left of it, how deep the ground takes it
      varying vec2 vBorn; // seconds since then, metres across
      uniform vec4 uAir[8];
      void main() {
        vBorn = vec2(uNow - aMiddle.w, length(aSide.xyz) * 2.0);
        vHere = aMiddle.xyz + aSide.xyz * position.x * 2.0 - aFront.xyz * position.z * 2.0;
        vAt = uv - 0.5;
        float age = aLife <= 0.0 ? 0.0 : (uNow - aMiddle.w) / aLife;
        vKind = vec3(aSide.w, step(0.001, aFront.w) * smoothstep(1.0, 0.55, age), aFront.w);
        // Which side of a hollow the light comes from
        vSun = vec2(dot(normalize(aSide.xyz + 1e-5), uAir[2].xyz), dot(normalize(aFront.xyz + 1e-5), uAir[2].xyz)) * uAir[2].w;
        gl_Position = vKind.y < 0.01 || distance(vHere, cameraPosition) > 90.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vHere, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vAt, vSun;
      varying vec3 vHere;
      varying vec3 vKind;
      varying vec2 vBorn;
      uniform float uWet;
      ${AIR_GLSL}
      ${LAND_GLSL}
      float oval(vec2 p, vec2 r) { return 1.0 - length(p / r); }
      float bar(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return 1.0 - length(p - a - d * t) / w; }
      // How deep it is, 0 at its rim
      float hollow(vec2 p) {
        if (vKind.x < 0.5 || (vKind.x > 1.5 && vKind.x < 2.5)) {
          // A sole and a heel, and the bars of the rubber
          float sole = max(oval(p - vec2(0.02, 0.15), vec2(0.27, 0.29)), oval(p + vec2(0.0, 0.31), vec2(0.21, 0.15)));
          return sole + 0.06 * step(0.1, sole) * sin(p.y * 62.0);
        }
        if (vKind.x < 1.5 || (vKind.x > 5.5 && vKind.x < 8.5)) { // blocks of rubber, two rows of them
          float rows = fract(p.y * 4.0 + abs(p.x) * 1.2);
          return min(0.5 - abs(p.x), 0.3) * mix(0.4, 1.0, smoothstep(0.1, 0.25, rows) * smoothstep(0.9, 0.75, rows)) * smoothstep(0.02, 0.07, abs(p.x));
        }
        if (vKind.x < 3.5) return max(max(bar(p, vec2(0.0, -0.18), vec2(0.0, 0.42), 0.07), bar(p, vec2(0.0, -0.14), vec2(0.3, 0.26), 0.07)), bar(p, vec2(0.0, -0.14), vec2(-0.3, 0.26), 0.07));
        float pad = oval(p + vec2(0.0, 0.14), vec2(0.24, 0.2));
        for (int i = 0; i < 4; i++) { float a = (float(i) - 1.5) * 0.5; pad = max(pad, oval(p - vec2(sin(a) * 0.36, cos(a) * 0.34 - 0.06), vec2(0.1, 0.13))); }
        return pad;
      }
      // The wheel opens the water down to the tar. It closes again, and two crests go off to the sides.
      void wake() {
        // Its far end is older than its near one by the time the wheel took, or the crests would go in steps
        float water = puddleAt(vHere.xz, uWet), t = vBorn.x + fract(vKind.x) * 2.0 * (0.5 - vAt.y), x = abs(vAt.x) * vBorn.y;
        float ragged = (airNoise(vHere.xz * 5.0) - 0.5) * 0.07;
        float open = 0.17 * (1.0 - smoothstep(0.25, 2.4, t)) + ragged * smoothstep(0.0, 0.3, t);
        float tar = smoothstep(open + 0.02, open - 0.03, x) * smoothstep(2.6, 1.6, t) * 0.62;
        float pale = 0.0, dark = 0.0;
        for (int i = 0; i < 3; i++) {
          float at = 0.2 + (t - float(i) * 0.38) * 0.42 + ragged, k = step(float(i) * 0.38, t) * exp(-t * 0.75) * (1.0 - float(i) * 0.25);
          k *= smoothstep(0.25, 0.5, airNoise(vHere.xz * 2.2 + float(i) * 7.0) + 0.3 * exp(-t * 2.0)); // it does not hold all along
          pale = max(pale, smoothstep(0.026, 0.008, abs(x - at)) * k);
          dark = max(dark, smoothstep(0.05, 0.01, abs(x - at + 0.05)) * k);
        }
        float a = max(max(tar, pale * 0.75), dark * 0.5) * water * vKind.z * exp(-length(vHere - cameraPosition) * 0.013);
        if (a < 0.01) discard;
        gl_FragColor = vec4(hazed(mix(vec3(0.055, 0.06, 0.075), uAir[0].rgb, step(max(tar, dark * 0.5), pale * 0.75)), vHere - cameraPosition), a);
      }
      void main() {
        if (vKind.x > 4.9 && vKind.x < 5.5) {
          wake();
          #include <colorspace_fragment>
          return;
        }
        float h = hollow(vAt), e = 0.035;
        if (vKind.x > 5.5) { // on tar, where nothing sinks in
          float crumbs = airNoise(vHere.xz * 9.0) * 0.6 + airNoise(vHere.xz * 23.0) * 0.4;
          float tread = smoothstep(0.0, 0.12, h), band = smoothstep(0.5, 0.3, abs(vAt.x) + (crumbs - 0.5) * 0.34); // tar is rough, its edge is never straight
          float k = vKind.y * vKind.z * exp(-length(vHere - cameraPosition) * 0.013);
          vec3 ink = vec3(0.045, 0.05, 0.065);
          float a = band * mix(1.0, tread, 0.4) * 0.4 * smoothstep(0.62 - vKind.z, 0.95 - vKind.z, crumbs + 0.1); // it dries in patches
          if (vKind.x > 8.5) a = band * 0.26;
          else if (vKind.x > 6.5) { // it comes off in crumbs, thinner and thinner
            ink = (vKind.x < 7.5 ? ${lin('#5b4c3b')} : ${lin('#d3c29c')}) * (uAir[0].rgb * 0.75 + uAir[3].rgb * uAir[2].w * 0.35);
            a = max(tread * 0.8, band * 0.25) * smoothstep(1.0 - vKind.z, 1.3 - vKind.z, crumbs + 0.2) * (1.0 - puddleAt(vHere.xz, uWet));
          }
          a *= k;
          if (a < 0.01) discard;
          gl_FragColor = vec4(ink, a);
          #include <colorspace_fragment>
          return;
        }
        float floor_ = smoothstep(0.0, 0.16, h);
        if (vKind.x > 1.5 && vKind.x < 2.5) { // water off a boot, on something hard
          float a = floor_ * vKind.y * vKind.z * 0.42;
          if (a < 0.01) discard;
          gl_FragColor = vec4(mix(vec3(0.03, 0.035, 0.05), uAir[0].rgb * 0.3, 0.3), a);
          #include <colorspace_fragment>
          return;
        }
        // The side of the hollow that turns to the sun is pale, the other one dark. Sand pushed up around it does the opposite.
        vec2 fall = vec2(hollow(vAt + vec2(e, 0.0)) - hollow(vAt - vec2(e, 0.0)), hollow(vAt + vec2(0.0, e)) - hollow(vAt - vec2(0.0, e))) / e;
        float wall = smoothstep(-0.12, 0.02, h) * smoothstep(0.42, 0.1, h);
        float lit = clamp(dot(fall, vSun) * -0.55, -1.0, 1.0) * wall;
        lit *= lit > 0.0 ? smoothstep(0.45, 0.7, vKind.z) : 1.0; // grass does not catch the light the way sand does
        float a = (floor_ * 0.36 + max(-lit, 0.0) * 0.55 + max(lit, 0.0) * 0.5) * vKind.y * vKind.z * exp(-length(vHere - cameraPosition) * 0.013);
        if (a < 0.01) discard;
        vec3 deep = mix(vec3(0.05, 0.045, 0.06), uAir[1].rgb * 0.2, 0.4);
        if (vKind.x > 0.5 && vKind.x < 1.5 && vKind.z < 0.9) { // through turf: crushed stalks, and the earth shows between them
          float torn = airNoise(vHere.xz * 6.0) * 0.5 + airNoise(vHere.xz * 17.0) * 0.5;
          a = (smoothstep(0.5, 0.36, abs(vAt.x)) * 0.42 + floor_ * 0.36 * smoothstep(0.3, 0.55, torn)) * vKind.y * exp(-length(vHere - cameraPosition) * 0.013);
          deep = ${lin('#4b3d2e')} * (uAir[0].rgb * 0.6 + uAir[3].rgb * uAir[2].w * 0.3);
          lit = 0.0;
        }
        gl_FragColor = vec4(mix(deep, uAir[3].rgb * 0.85, smoothstep(0.02, 0.25, lit)), a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'tracks';
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);

  let slot = 0;
  let kept = 0;
  const [n, f, s] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  function press(x, z, yaw, wide, long, kind, strength, lasts, i = slot, y = world.getTerrainHeight(x, z)) {
    n.copy(world.getTerrainNormal(x, z));
    f.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    f.addScaledVector(n, -f.dot(n)).normalize();
    s.crossVectors(f, n);
    middle.setXYZW(i, x, y + 0.02, z, uniforms.uNow.value);
    side.setXYZW(i, s.x * wide, s.y * wide, s.z * wide, kind);
    front.setXYZW(i, f.x * long, f.y * long, f.z * long, strength);
    life.setX(i, lasts);
    if (i === slot) slot = (slot + 1) % COUNT;
    middle.needsUpdate = side.needsUpdate = front.needsUpdate = life.needsUpdate = true;
  }
  // Somebody else's, from before you came. They stay.
  const SIZE = { [BOOT]: [0.085, 0.15], [BIRD]: [0.05, 0.055], [PAW]: [0.045, 0.05] };
  function leave(x, z, yaw, kind, scale = 1, strength = 0.8) {
    if (kept === FIXED) return;
    const [w, l] = SIZE[kind];
    press(x, z, yaw, w * scale, l * scale, kind, strength, 0, COUNT + kept++);
  }
  // A line of steps through points of the island. gait: metres from one to the next, apart: how far left and right
  function trail(points, kind, { gait = 0.5, apart = 0.07, scale = 1, strength } = {}) {
    let [at, foot] = [0, 1];
    for (let i = 1; i < points.length; i++) {
      const [[ax, az], [bx, bz]] = [points[i - 1], points[i]];
      const long = Math.hypot(bx - ax, bz - az);
      const yaw = Math.atan2(ax - bx, az - bz);
      for (; at < long; at += gait) {
        foot = -foot;
        const [x, z] = [ax + ((bx - ax) * at) / long + Math.cos(yaw) * apart * foot, az + ((bz - az) * at) / long - Math.sin(yaw) * apart * foot];
        if (world.depthAt(x, z) < 0.02 && world.getTerrainHeight(x, z) > 0.4) leave(x, z, yaw + Math.sin(at * 3) * 0.08, kind, scale, strength);
      }
      at -= long;
    }
  }

  // Sand keeps everything, wet ground a little, the road nothing
  const soft = (x, z, on) => (world.depthAt(x, z) > 0.02 ? 0 : { beach: 1, grass: 0.4, road: 0 }[on]);
  const lasts = (x, z, on) => (on === 'beach' && world.getTerrainHeight(x, z) < 0.42 ? LASTS.swash : LASTS[on]) * (0.85 + Math.random() * 0.3);

  let left = 1;
  const last = new THREE.Vector3();
  function update(elapsed, car, foot) {
    uniforms.uNow.value = elapsed;
    if (foot.active && !foot.seated && !foot.room) {
      const { x, z } = foot.position;
      const gone = Math.hypot(x - last.x, z - last.z);
      if (gone > 0.52) {
        if (gone < 3) {
          const yaw = Math.atan2(last.x - x, last.z - z);
          left = -left;
          const [px, pz] = [x + Math.cos(yaw) * 0.12 * left, z - Math.sin(yaw) * 0.12 * left];
          const deck = world.standAt(px, pz);
          const hard = deck > world.getTerrainHeight(px, pz) + 0.1; // the jetty
          const on = hard ? 'road' : world.getSurfaceType(px, pz);
          const k = hard ? 0 : soft(px, pz, on);
          if (k) press(px, pz, yaw, 0.115, 0.2, BOOT, k, lasts(px, pz, on));
          else if (on === 'road' && foot.muddy > 0 && foot.depth < 0.02) press(px, pz, yaw, 0.115, 0.2, WET, Math.min(1, foot.muddy / 9), LASTS.road, slot, deck);
        }
        last.copy(foot.position);
      }
    }
    roll(elapsed, car);
  }

  /* ---------- Wheels ---------- */
  // Plants a wheel has gone over stay down for a while. A texel for every half metre around, which plants read: when, and which way. See pressed() in world/paint.js.
  const mown = new THREE.DataTexture(new Float32Array(256 * 256 * 2), 256, 256, THREE.RGFormat, THREE.FloatType);
  mown.needsUpdate = true;
  wind.uTrail.value = mown;
  function flatten(x, z, yaw) {
    const way = ((yaw % 6.2832) + 6.2832) % 6.2832;
    for (const [a, b] of [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]]) {
      const [cx, cz] = [Math.floor((x + a) * 2), Math.floor((z + b) * 2)];
      mown.image.data.set([uniforms.uNow.value, (((cx >> 8) & 15) * 16 + ((cz >> 8) & 15)) * 8 + way], ((cz & 255) * 256 + (cx & 255)) * 2);
    }
  }

  const marks = [[-0.9, 1.36], [0.9, 1.36], [-0.9, -1.5], [0.9, -1.5]].map(([x, z]) => ({ x, z, at: null, at0: 0, water: 0, dirt: 0, of: MUD })); // the back wheels first
  function roll(elapsed, car) {
    const [c, k] = [Math.cos(car.yaw), Math.sin(car.yaw)];
    let pressed = false;
    marks.forEach((w, i) => {
      const [x, z] = [car.position.x + c * w.x + k * w.z, car.position.z - k * w.x + c * w.z];
      const gone = w.at ? Math.hypot(x - w.at[0], z - w.at[1]) : 9;
      if (gone < 0.8) return;
      const [px, pz] = w.at || [x, z];
      const took = Math.min(0.49, (elapsed - w.at0) / 2);
      [w.at, w.at0] = [[x, z], elapsed];
      if (gone > 3) return; // it was put down somewhere else
      const [mx, mz, yaw, half] = [(x + px) / 2, (z + pz) / 2, Math.atan2(px - x, pz - z) + (car.speed < 0 ? Math.PI : 0), gone / 2 + 0.004];
      const on = world.getSurfaceType(mx, mz);
      const y = world.getTerrainHeight(mx, mz);
      const back = i < 2;
      if (on === 'road') {
        const speed = Math.min(1, Math.abs(car.speed) / 12);
        const puddle = world.puddleAt(mx, mz);
        if (puddle || world.depthAt(mx, mz) > 0.02) {
          if (!w.in) car.puddle = 1; // heard in audio/van.js
          w.in = true;
          w.water = 1;
          w.dirt *= 0.6;
          if (puddle && back) press(mx, mz, yaw, 1.2, half, WAKE + took, 0.4 + speed * 0.6, LASTS.wake);
          splash?.(mx, y + 0.03, mz, car.yaw + (w.x < 0 ? Math.PI / 2 : -Math.PI / 2), speed, back);
        } else {
          w.in = false;
          if (!back) return;
          if (w.dirt > 0.06) press(mx, mz, yaw, 0.14, half, w.of, w.dirt, LASTS.dirt);
          else if (w.water > 0.05 && wind.uWet.value < 0.5) press(mx, mz, yaw, 0.13, half, DRIP, w.water, LASTS.road);
          else if (wind.uWet.value > 0.3) press(mx, mz, yaw, 0.13, half, FILM, Math.min(1, wind.uWet.value * 1.2), LASTS.film);
        }
        w.water = Math.max(0, w.water - gone / WET_FOR);
        w.dirt = Math.max(0, w.dirt - gone / DIRTY_FOR);
        return;
      }
      // Off the road each wheel has its line, and in a bend the front ones go wide of the others
      if (world.depthAt(mx, mz) > 0.02) return splash?.(mx, y + 0.1, mz, car.yaw + (w.x < 0 ? Math.PI / 2 : -Math.PI / 2), 0.5, back);
      if (!back && Math.abs(car.steerAngle) < 0.12) return;
      w.dirt = Math.min(1, w.dirt + gone / (on === 'beach' ? 12 : 26 - 18 * wind.uWet.value)); // rain makes mud
      w.of = on === 'beach' ? SAND : MUD;
      press(mx, mz, yaw, 0.15, half, TYRE, on === 'beach' ? 1 : 0.7, on === 'beach' ? lasts(mx, mz, on) : LASTS.field);
      if (on === 'grass') flatten(mx, mz, yaw), (pressed = true);
    });
    if (pressed) mown.needsUpdate = true;
  }
  return { update, leave, trail };
}
