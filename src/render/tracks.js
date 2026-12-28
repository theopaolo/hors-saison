import * as THREE from 'three';
import { air, AIR_GLSL } from './air.js';

// What boots, tyres, birds and paws leave behind them, in sand and in soft ground. Yours fade, and the oldest make room for the new ones.
// Those that were there before you stay (leave).
const COUNT = 1500;
const FIXED = 1100;
export const [BOOT, TYRE, WET, BIRD, PAW] = [0, 1, 2, 3, 4];
// Seconds before a mark is gone. Where the waves come it goes with one of them.
const LASTS = { beach: 900, grass: 70, road: 26, swash: 14 };

export function createTracks(scene, world) {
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
  const uniforms = { ...air, uNow: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: /* glsl */ `
      attribute vec4 aMiddle, aSide, aFront;
      attribute float aLife;
      uniform float uNow;
      varying vec2 vAt, vSun;
      varying vec3 vHere;
      varying vec3 vKind; // kind, how much is left of it, how deep the ground takes it
      uniform vec4 uAir[8];
      void main() {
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
      ${AIR_GLSL}
      float oval(vec2 p, vec2 r) { return 1.0 - length(p / r); }
      float bar(vec2 p, vec2 a, vec2 b, float w) { vec2 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return 1.0 - length(p - a - d * t) / w; }
      // How deep it is, 0 at its rim
      float hollow(vec2 p) {
        if (vKind.x < 0.5 || (vKind.x > 1.5 && vKind.x < 2.5)) {
          // A sole and a heel, and the bars of the rubber
          float sole = max(oval(p - vec2(0.02, 0.15), vec2(0.27, 0.29)), oval(p + vec2(0.0, 0.31), vec2(0.21, 0.15)));
          return sole + 0.06 * step(0.1, sole) * sin(p.y * 62.0);
        }
        if (vKind.x < 1.5) { // blocks of rubber, two rows of them
          float rows = fract(p.y * 4.0 + abs(p.x) * 1.2);
          return min(0.5 - abs(p.x), 0.3) * mix(0.4, 1.0, smoothstep(0.1, 0.25, rows) * smoothstep(0.9, 0.75, rows)) * smoothstep(0.02, 0.07, abs(p.x));
        }
        if (vKind.x < 3.5) return max(max(bar(p, vec2(0.0, -0.18), vec2(0.0, 0.42), 0.07), bar(p, vec2(0.0, -0.14), vec2(0.3, 0.26), 0.07)), bar(p, vec2(0.0, -0.14), vec2(-0.3, 0.26), 0.07));
        float pad = oval(p + vec2(0.0, 0.14), vec2(0.24, 0.2));
        for (int i = 0; i < 4; i++) { float a = (float(i) - 1.5) * 0.5; pad = max(pad, oval(p - vec2(sin(a) * 0.36, cos(a) * 0.34 - 0.06), vec2(0.1, 0.13))); }
        return pad;
      }
      void main() {
        float h = hollow(vAt), e = 0.035;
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
  let rolled = 0;
  let turned = 0; // of the wheels, in radians. They stop while you read, the speed does not.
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
    rolled += Math.abs(car.wheelSpin - turned) * 0.42;
    turned = car.wheelSpin;
    if (rolled < 0.8) return;
    rolled = 0;
    const [c, k] = [Math.cos(car.yaw), Math.sin(car.yaw)];
    for (const w of [-0.82, 0.82]) {
      const [x, z] = [car.position.x + c * w + k * 1.4, car.position.z - k * w + c * 1.4];
      const on = world.getSurfaceType(x, z);
      const strength = soft(x, z, on);
      if (strength) press(x, z, car.yaw, 0.14, 0.44, TYRE, strength, lasts(x, z, on));
    }
  }
  return { update, leave, trail };
}
