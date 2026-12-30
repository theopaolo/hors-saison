import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../world/noise.js';
import { calm } from '../world/acting.js';
import { piece } from '../world/builders.js';
import { IRON, WOOD, wornMesh } from '../world/worn.js';
import { artTexture, createCutout } from '../world/paint.js';

// Two shots without you in them. The night from a hill: whose windows are lit, and whether yours is one of them.
// And the island from the water, coming out of the mist at the beginning, going away at the end.
const HILL = 13.5; // seconds
const SEA = 34;
const OFFING = 640; // metres from the pier when the crossing begins
const KNOTS = 13; // metres a second. It is faster than any ferry, and nobody minds.
const STANDS = [0.86, -1.27, -2.2]; // where the woman of the boat is, seen from you: to the right, her boots, in front

export function createPassage({ scene, camera, world, props, car, weather }) {
  // Your lamp on the night air, from whichever side you see the van
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: artTexture('van-lueur'), color: '#ff8f35', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.scale.setScalar(5.2);
  glow.visible = false;
  scene.add(glow);
  const rail = wornMesh([
    piece(new THREE.CylinderGeometry(0.038, 0.038, 6, 12).rotateZ(Math.PI / 2), WOOD, '#ab5b36'),
    piece(new THREE.CylinderGeometry(0.016, 0.016, 6, 8).rotateZ(Math.PI / 2).translate(0, -0.21, 0), IRON, '#d8d2ba'),
    ...[-1.3, 0.68, 2.66].map((x) => piece(new THREE.CylinderGeometry(0.028, 0.035, 1, 8).translate(x, -0.5, 0), IRON, '#e8dfcc')),
  ], world.land);
  rail.visible = rail.castShadow = false;
  scene.add(rail);
  const iain = props.people.find((p) => p.id === 'iain');
  const state = { shot: null, at: 0 }; // shot: 'hill', 'sea' or 'arrive'
  const woman = createCutout('passeuse', 1.66);
  woman.visible = woman.castShadow = false;
  scene.add(woman);
  // The crossing. left: metres still to go. near: how close the talk lets the boat come. aboard: is she there, 0 to 1.
  // One window in the village. Its light carries over the water before the walls do.
  const { x: shopX, z: shopZ, y: shopY } = props.doors.allume;
  const window_ = new THREE.Vector3(shopX, shopY + 2, shopZ);
  const crossing = { left: 0, near: 0, speed: 0, aboard: 0, wanted: false, frame: 'passeuse' };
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
    const pier = props.gangway;
    const out = eye.subVectors(pier, props.start.position).setY(0).normalize();
    from.copy(pier).addScaledVector(out, 13).setY(pier.y + 2.4);
    to.copy(pier).addScaledVector(out, 304).setY(9);
    aim.copy(pier).setY(pier.y + 1.4);
    iain.mesh.position.set(pier.x - out.z * 2.75, pier.y, pier.z + out.x * 2.75);
    iain.farewell = 'iain-3';
    rail.visible = true;
    nights = [[9, 'night']];
    begin('sea', SEA, onDone);
    weather.show('dusk');
  }

  // Towards the pier, for as long as you listen. systems/arrival.js says how near.
  function arrive() {
    const pier = props.gangway;
    const out = eye.subVectors(pier, props.start.position).setY(0).normalize();
    from.copy(pier).addScaledVector(out, OFFING).setY(6.5);
    to.copy(pier).addScaledVector(out, 15).setY(8);
    to.x -= out.z * 5;
    to.z += out.x * 5;
    aim.copy(props.start.position).setY(props.start.position.y + 3.5);
    Object.assign(crossing, { left: 1, near: 1, speed: 0, aboard: 0, wanted: false });
    rail.visible = true;
    nights = [];
    begin('arrive', Infinity, null);
    weather.show('mist');
  }
  function cross(dt, clock) {
    const { left, near } = crossing;
    const far = OFFING - 15;
    const want = clamp((left - near) * far * 0.2, 0, KNOTS);
    crossing.speed += (want - crossing.speed) * Math.min(1, dt * 0.8);
    crossing.left = Math.max(near, left - (crossing.speed * dt) / far);
    const k = 1 - crossing.left;
    camera.position.lerpVectors(from, to, k);
    // The hills first, then the pier: the head comes down as the land comes up
    eye.copy(aim);
    eye.y += (1 - k) * 16;
    crossing.aboard = clamp(crossing.aboard + (crossing.wanted ? dt : -dt) / 1.5, 0, 1);
    return k;
  }
  // She is on deck with you: she keeps her place in the picture, and the picture moves
  function placeWoman(clock) {
    const k = crossing.aboard * crossing.aboard * (3 - 2 * crossing.aboard);
    woman.visible = k > 0;
    if (!woman.visible) return;
    const blink = crossing.frame === 'passeuse' && clock % 4.3 < 0.14;
    woman.show(blink ? 'passeuse-cligne' : crossing.frame);
    woman.scale.y *= 1 + Math.sin(clock * 1.7) * 0.004;
    const [x, y, z] = STANDS;
    const paces = (1 - k) * 1.5;
    woman.position.set(x + paces, y + Math.abs(Math.sin(paces * 5)) * 0.025, z).applyMatrix4(camera.matrixWorld);
    woman.quaternion.copy(camera.quaternion);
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
    const arriving = state.shot === 'arrive';
    glow.visible = arriving || car.state.home > 0;
    if (arriving) glow.position.copy(window_);
    else glow.position.set(0, 1.9, 1.9).applyMatrix4(car.bodyGroup.matrixWorld);
    glow.material.opacity = arriving ? 0.95 * smoothstep(0.32, 0.5, 1 - crossing.left) : 0.62 * weather.current.darkness;
    glow.scale.setScalar(arriving ? 13 : 5.2);
    while (nights.length && state.at > nights[0][0]) weather.toward(nights.shift()[1]);
    const k = clamp(state.at / state.long, 0, 1);
    const swell = (arriving || state.shot === 'sea') && !calm ? 1 : 0;
    const come = arriving ? cross(dt, clock) : 0;
    if (!arriving) camera.position.lerpVectors(from, to, state.shot === 'sea' ? k * k * (1.6 - 0.6 * k) : k);
    camera.position.y += swell * (Math.sin(clock * 0.9) * 0.22 + Math.sin(clock * 0.53 + 1) * 0.16);
    const fov = arriving ? 36 : state.shot === 'sea' ? lerp(38, 31, k) : 31;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(arriving ? eye : aim);
    if (rail.visible) {
      if (swell) camera.rotateZ(Math.sin(clock * 0.7) * 0.007);
      rail.quaternion.copy(camera.quaternion);
      rail.position.copy(camera.position);
      rail.translateZ(arriving ? -2.7 : -2).translateY((arriving ? -0.6 : -0.435) + swell * Math.sin(clock * 34) * 0.0025);
      rail.rotateY(arriving ? 0.16 : -0.18);
      camera.updateMatrixWorld();
      if (arriving) placeWoman(clock);
      const wave = arriving ? (come > 0.8 ? state.at % 7 : -1) : state.at - 3.2;
      if (wave > 0) iain.farewell = !calm && wave < 3 && Math.sin(wave * 9) > 0 ? 'iain-salut-2' : 'iain-salut';
    }
    if (state.at >= state.long && done) finish();
    return state.shot === 'hill' && state.at > 5 ? 7 : 1;
  }

  function end() {
    state.shot = null;
    glow.visible = rail.visible = woman.visible = false;
    iain.mesh.position.copy(iain.position);
    iain.farewell = null;
  }
  return { state, crossing, hill, sea, arrive, update, finish, end };
}
