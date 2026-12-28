import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../world/noise.js';
import { fromMap } from '../world/island.js';
import { artTexture } from '../world/paint.js';

// Two shots without you in them. The night from a hill: whose windows are lit, and whether yours is one of them.
// And the island from the water, going away.
const HILL = 13.5; // seconds
const SEA = 34;
const PIER = fromMap(846, 412);

export function createPassage({ scene, camera, world, props, car, weather }) {
  // Your lamp on the night air, from whichever side you see the van
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: artTexture('van-lueur'), color: '#ff8f35', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.scale.setScalar(5.2);
  glow.visible = false;
  scene.add(glow);
  const state = { shot: null, at: 0 }; // shot: 'hill' or 'sea'
  const [from, to, aim, eye] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let nights = [];
  let done = null;
  const ground = world.getTerrainHeight;

  // Can this point see that one over the land?
  function clear(a, x, y, z) {
    for (let t = 0.04; t < 0.97; t += 0.04) if (lerp(a.y, y, t) - ground(lerp(a.x, x, t), lerp(a.z, z, t)) < 0.6) return false;
    return true;
  }

  // Somewhere uphill of the van where its back windows show, with houses in the picture if there are any, and the land falling away behind
  function lookout() {
    const { x, y, z } = car.state.position;
    const back = [Math.sin(car.state.yaw), Math.cos(car.state.yaw)];
    let best = null;
    for (const far of [62, 84, 112, 150, 200]) {
      for (let a = 0; a < Math.PI * 2; a += 0.12) {
        const [px, pz] = [x + Math.sin(a) * far, z + Math.cos(a) * far];
        if (!world.inBounds(px, pz)) continue;
        const h = ground(px, pz);
        const rise = h + 2 - y;
        if (h < 1.5 || rise < 4 || rise > far * 0.62) continue;
        if (world.solids.some((s) => Math.hypot(s.x - px, s.z - pz) < s.r + 5)) continue;
        eye.set(px, h + 2.4, pz);
        if (!clear(eye, x, y + 1.6, z)) continue;
        const behind = Math.sin(a) * back[0] + Math.cos(a) * back[1]; // 1: right behind the van
        let homes = 0;
        for (const s of props.houses) {
          const [dx, dz] = [s.x - px, s.z - pz];
          const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - a - Math.PI), Math.cos(Math.atan2(dx, dz) - a - Math.PI)));
          if (off < 0.42 && Math.hypot(dx, dz) < 700 && clear(eye, s.x, ground(s.x, s.z) + 2.5, s.z)) homes++;
        }
        const score = smoothstep(-0.1, 0.75, behind) * 2.2 + Math.min(homes, 3) * 0.7 - Math.abs(rise / far - 0.24) * 2.5 - Math.abs(far - 95) / 160;
        if (!best || score > best.score) best = { score, x: px, y: h + 2.4, z: pz, a };
      }
    }
    // Nowhere uphill: from behind, as high as a gull
    return best || { x: x + back[0] * 60, y: y + 16, z: z + back[1] * 60, a: car.state.yaw };
  }

  // from the hill: until is the weather of the morning after, weeks the nights that go by
  function hill(until, onDone) {
    const spot = lookout();
    const { x, y, z } = car.state.position;
    from.set(spot.x, spot.y, spot.z);
    to.copy(from).add(eye.set(x, y, z).sub(from).multiplyScalar(0.1));
    to.y = Math.max(from.y - 0.5, ground(to.x, to.z) + 2);
    aim.set(x + Math.sin(spot.a + Math.PI) * 26, y + 5.5, z + Math.cos(spot.a + Math.PI) * 26);
    nights = [[5.2, 'rain'], [6.5, 'night'], [7.8, 'mist'], [9, 'night'], [10.4, until]];
    begin('hill', HILL, onDone);
    weather.show('night');
  }

  // Off the end of the pier, backwards over the water
  function sea(onDone) {
    const [px, pz] = PIER;
    const inland = car.state.position.clone().sub(eye.set(px, 0, pz)).setY(0);
    let out = null;
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      let wet = 0;
      for (let d = 40; d < 420; d += 20) if (ground(px + Math.sin(a) * d, pz + Math.cos(a) * d) < -0.5) wet++;
      const away = -(Math.sin(a) * inland.x + Math.cos(a) * inland.z) / (inland.length() || 1);
      if (!out || wet + away * 2 > out.score) out = { score: wet + away * 2, a };
    }
    from.set(px + Math.sin(out.a) * 46, 4.6, pz + Math.cos(out.a) * 46);
    to.set(px + Math.sin(out.a) * 330, 9, pz + Math.cos(out.a) * 330);
    aim.set(px - Math.sin(out.a) * 60, 9, pz - Math.cos(out.a) * 60);
    nights = [[9, 'night']];
    begin('sea', SEA, onDone);
    weather.show('dusk');
  }

  function begin(shot, long, onDone) {
    Object.assign(state, { shot, at: 0, long });
    done = onDone;
  }
  function finish() {
    if (!state.shot) return;
    const last = done;
    done = null;
    state.at = state.long;
    last?.();
  }

  // Returns how fast the sky goes
  function update(dt, clock) {
    state.at += dt;
    glow.visible = car.state.home > 0;
    glow.position.set(0, 1.9, 1.9).applyMatrix4(car.bodyGroup.matrixWorld);
    glow.material.opacity = 0.62 * weather.current.darkness;
    while (nights.length && state.at > nights[0][0]) weather.toward(nights.shift()[1]);
    const k = clamp(state.at / state.long, 0, 1);
    const swell = state.shot === 'sea' ? 1 : 0;
    camera.position.lerpVectors(from, to, state.shot === 'sea' ? k * k * (1.6 - 0.6 * k) : k);
    camera.position.y += swell * (Math.sin(clock * 0.9) * 0.22 + Math.sin(clock * 0.53 + 1) * 0.16);
    const fov = state.shot === 'sea' ? lerp(38, 31, k) : 31;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(aim);
    if (swell) camera.rotateZ(Math.sin(clock * 0.7) * 0.007);
    if (state.at >= state.long && done) finish();
    return state.shot === 'hill' && state.at > 5 ? 7 : 1;
  }

  return { state, hill, sea, update, finish, end: () => (glow.visible = !!(state.shot = null)) };
}
