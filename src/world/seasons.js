import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { calm } from './acting.js';
import { piece } from './builders.js';
import { b } from './furniture.js';
import { fromMap } from './island.js';
import { artTexture, createCutout } from './paint.js';
import { PLACES } from './places.js';
import { IRON, PLAIN, WOOD, wornMesh } from './worn.js';
import { indoors } from '../systems/journey.js';

function gangway(land) {
  const parts = [];
  for (let i = 0; i < 17; i++) parts.push(b(1.62, 0.065, 0.19, 0, -0.035, -0.25 + i * 0.2, i % 3 ? '#897760' : '#9d8b72', WOOD));
  for (const x of [-0.78, 0.78]) {
    parts.push(b(0.085, 0.12, 3.4, x, 0, 1.35, '#a84634', IRON));
    for (const z of [-0.29, 0.81, 1.91, 3]) parts.push(b(0.055, 1, 0.055, x, 0.04, z, '#ede4c9', IRON));
    for (const y of [0.54, 1.03]) parts.push(b(0.06, 0.058, 3.4, x, y, 1.35, '#d6ae59', IRON));
  }
  return wornMesh(parts, land);
}

// Draw a different pane just inside the original reveal, keeping the painted frame.
function windows(scene, at, turn, panes) {
  const glass = panes.map(([x, y, z, w, h, cell]) => piece(new THREE.PlaneGeometry(w, h).translate(x, y, z), PLAIN, undefined, { cell }));
  const mesh = new THREE.Mesh(mergeGeometries(glass), new THREE.MeshBasicMaterial({ map: artTexture('maison') }));
  mesh.position.copy(at);
  mesh.rotation.y = turn;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

export function createSeasons({ scene, camera, world, car, foot, props, rooms, weather, room, passage, journal, narrative }) {
  const { x, z } = PLACES.find((place) => place.id === 'voisin');
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: artTexture('van-lueur'), color: '#ffa445', blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glow.position.set(x, world.getTerrainHeight(x, z) + 2.6, z);
  glow.scale.setScalar(16);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(1.35, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe49b', fog: false }));
  flame.position.copy(glow.position);
  const ramp = gangway(world.land);
  ramp.position.copy(props.gangway);
  ramp.rotation.y = props.doors.attente.turn + Math.PI / 2;
  glow.visible = flame.visible = ramp.visible = false;
  scene.add(glow, flame, ramp);

  const shop = props.doors.allume;
  const street = windows(scene, new THREE.Vector3(shop.x, shop.y - 0.2, shop.z), shop.turn + Math.PI, [
    [-3.1, 1.53, 2.87, 2.43, 1.7, 'empty'], [3.1, 1.53, 2.87, 2.43, 1.7, 'lamp'],
  ]);
  const hutLight = windows(scene, props.gangway, ramp.rotation.y + Math.PI, [[3.5, 0.96, 24.34, 1.02, 1.06, 'lamp']]);
  const iain = props.people.find((p) => p.id === 'iain');
  const calum = props.people.find((p) => p.id === 'calum');
  const glasses = narrative.lost.find(item => item.id === 'lunettes');
  const torch = narrative.lost.find((item) => item.id === 'torche');
  const lambs = [[528.45, 447.55, 'mouton-quart'], [528.4, 447.8, 'mouton-face'], [528.22, 447.97, 'mouton-broute']].map(([u, v, pose], i) => {
    const [x, z] = fromMap(u, v);
    const lamb = createCutout(pose, 0.54 + i * 0.03);
    lamb.userData.own = (2.72 + i * 0.12) / 8; // of Calum's flock, and still clean
    lamb.position.set(x, world.getTerrainHeight(x, z) - 0.02, z);
    lamb.show(pose, i === 2);
    lamb.visible = false;
    scene.add(lamb);
    return lamb;
  });

  // Nobody sees them go in or come out: it waits until you look elsewhere, or for the end of a shot without you.
  // They only come out once you have left: whoever you have just talked to indoors is not at his gate before you.
  const at = new THREE.Vector3();
  let cut = true;
  function unseen({ x, y, z }) {
    const far = camera.position.distanceTo(at.set(x, y + 1, z));
    return far > 120 || (far > 12 && (at.project(camera).z > 1 || Math.abs(at.x) > 1.2));
  }
  function shelter() {
    if (passage.state.shot) return void (cut = true);
    const { active, room: indoor, position } = foot.state;
    const you = !active ? car.state.position : indoor?.door || position;
    for (const [p, home] of [[iain, 'attente'], [calum, 'barrieres']]) {
      const inside = indoors(p.id, journal, weather.current, p.indoors);
      if (inside === p.indoors || (!cut && (indoor?.id === home || (!inside && you.distanceTo(rooms.rooms[home].door) < 45) || !unseen(p.position)))) continue;
      p.indoors = inside;
      rooms.out[inside ? 'delete' : 'add'](p.id);
    }
    props.animals.roy.indoors = calum.indoors;
    props.animals.roost.in = weather.current.darkness > 0.6 || weather.current.rain > 0.3;
    rooms.out[calum.indoors ? 'delete' : 'add']('roy');
    cut = false;
  }

  let elapsed = 0;
  let lit = false;
  function update(dt) {
    elapsed += dt;
    const spring = rooms.round === 2;
    const outside = !rooms.active;
    shelter();
    iain.mesh.visible = outside && (!iain.indoors || !!iain.farewell);
    calum.mesh.visible = outside && !calum.indoors && journal.stage !== 'thursday';
    hutLight.visible = outside && iain.indoors;
    ramp.visible = outside && journal.end === 'ticket';
    props.lighthouse.userData.automatic = spring;
    for (const lamb of lambs) lamb.visible = spring && outside && lamb.position.distanceToSquared(foot.state.active ? foot.state.position : car.state.position) < 150 ** 2;
    const { front, light } = props.cafe;
    const away = rooms.round === 1; // Donnie cooks in Inverness
    const shown = { before: !spring, after: spring, open: !away && journal.stage !== 'april', shut: away };
    for (const part of front.children) {
      part.visible = shown[part.name];
      for (const s of part.userData.solids || []) s.gone = !part.visible;
    }
    for (const l of light) l.visible = outside && !away;
    const birds = props.animals.puffins;
    for (let i = 4; i < birds.length; i++) birds[i].hidden = rooms.round === 1;
    rooms.rooms.barrieres.own.secateur.visible = calum.lent === 'roses';
    rooms.rooms.lampe.own.lunettes.visible = glasses.state === 'back';
    rooms.rooms.attente.own.torche.visible = torch.state === 'back' && weather.current.darkness > 0.65;
    rooms.rooms.attente.own.atlas.visible = journal.atlas === 'given';
    street.visible = outside && spring;
    if (street.visible) {
      const passing = calm ? 0 : Math.sin(elapsed * 0.73) + Math.sin(elapsed * 0.42);
      street.material.color.setScalar(journal.stage === 'stay' ? 1 : 0.35 + passing * 0.16);
    }

    // The log starts at 23:10. Once night settles there is no dawn until you sleep.
    const watch = journal.watch ||= {};
    const dark = weather.current.darkness > 0.92 && !passage.state.shot;
    const fast = foot.state.seated || (room.state.active && room.state.lying);
    const seconds = dark ? (watch.seconds || 0) + dt * (fast ? 8 : 1) : 0;
    watch.seconds = seconds % 600;
    if (!dark || seconds >= 600) watch.longer = false;
    const on = room.home;
    const { position, yaw } = car.state;
    if (dark && watch.seconds < 240 && on && !lit) {
      const dx = x - position.x, dz = z - position.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 1000 && dx * Math.sin(yaw) + dz * Math.cos(yaw) > distance * 0.65) watch.answered = watch.longer = true;
    }
    lit = on;
    const shining = dark && watch.seconds < (watch.longer ? 300 : 240);
    glow.visible = flame.visible = outside && shining;
    rooms.voisin = shining ? 1 : 0;
  }
  return { update };
}
