import * as THREE from 'three';
import { kit, pipe } from '../vehicle/shell.js';
import { calm } from '../world/acting.js';
import { softBox } from '../world/paint.js';
import { say } from '../language.js';

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// The same moss-green coat that lies beside the basket in Calum's kitchen.
function oldCoat() {
  const wool = kit().add(softBox(0.61, 0.13, 0.46, 0.06), '#59603f');
  wool.add(softBox(0.57, 0.08, 0.36), '#6d734c', [0, 0.06, 0.04], [0, 0.09, 0]);
  wool.add(pipe([[-0.24, 0.06, -0.15], [-0.29, 0.05, 0.16], [-0.22, -0.04, 0.24], [-0.12, -0.21, 0.27]], 0.068), '#59603f');
  for (const x of [-0.09, 0.04, 0.17]) wool.add(new THREE.SphereGeometry(0.017, 8, 5), '#d2b37d', [x, 0.063, 0.22 - x * 0.09]);
  return wool.mesh();
}

export function createRoy({ scene, world, car, foot, props, audio, narrative, journal, camera, cameraRig, room }) {
  const roy = (journal.roy ||= {});
  const dog = props.animals.roy;
  const { mesh, right } = dog;
  const calum = props.people.find(p => p.id === 'calum');
  const ball = narrative.lost.find(l => l.id === 'balle');
  const walker = foot.state;
  const van = car.state;
  const coat = oldCoat();
  const stone = kit().add(new THREE.IcosahedronGeometry(1, 2), '#fff9e6')
    .add(new THREE.TorusGeometry(0.98, 0.095, 5, 18), '#463f40', [0.12, 0, 0], [0, 1.28, 0.32]).mesh();
  const other = kit().add(new THREE.IcosahedronGeometry(1, 1), '#9a7462').mesh();
  for (const rock of [stone, other]) rock.scale.set(0.14, 0.085, 0.1);
  scene.add(coat, stone, other);
  coat.visible = stone.visible = other.visible = false;
  const at = new THREE.Vector3();
  const { homeX, homeZ } = dog;
  let time = 0;

  function show(frame, flip) {
    dog.frame = frame;
    dog.flip = flip;
    mesh.show(frame, flip);
    mesh.visible = true;
  }

  function walk(dt, x, z, stop = 0.12) {
    const dx = x - dog.x, dz = z - dog.z;
    const d = Math.hypot(dx, dz);
    const step = Math.min(d - stop, dt * Math.min(7.5, 2 + d * 1.65));
    if (step > 0) {
      dog.x += dx * step / d;
      dog.z += dz * step / d;
    }
    const across = dx * right.x + dz * right.z;
    const moving = d > stop + 0.05;
    show(moving ? 'chien-pas-' + (1 + Math.floor(time * 12) % 4) : 'chien-assis', Math.abs(across) < 0.1 ? dog.flip : across < 0);
    dog.y = world.standAt(dog.x, dog.z) - dog.sink;
    mesh.position.set(dog.x, dog.y, dog.z);
    roy.x = dog.x;
    roy.z = dog.z;
    return !moving;
  }

  function mouth(item, drop = 0) {
    const sitting = dog.frame.startsWith('chien-assis');
    const asleep = dog.frame === 'chien' || dog.frame === 'chien-souffle' || dog.frame === 'chien-oreille';
    const reach = dog.frame === 'chien-face' ? 0 : sitting ? 0.37 : 0.42;
    item.position.copy(mesh.position).addScaledVector(right, dog.flip ? -reach : reach);
    item.position.y += (asleep ? 0.09 : sitting ? 0.46 : dog.frame.startsWith('chien-2') ? 0.34 : 0.39) - drop;
    item.position.lerp(camera.position, 0.045 / Math.max(1, camera.position.distanceTo(item.position)));
    item.visible = true;
  }

  function ride(dt) {
    const speed = Math.abs(van.speed);
    const cab = cameraRig.getMode() === 'cockpit';
    const before = roy.turns || 0;
    roy.turns = calm || speed > 1 ? 3 : Math.min(3, before + dt * 0.9);
    const t = roy.turns;
    if (Math.floor(t) !== Math.floor(before)) audio.mixer.play('bird/claws', { pan: -0.6, gain: 0.45, rate: 0.84 });
    const angle = Math.PI * 2 * t;
    const window = !cab && speed > 1;
    const frame = t < 3 ? (t > 1.85 && t < 2.15 ? 'chien-face' : 'chien-pas-' + (1 + Math.floor(t * 12) % 4))
      : cab && speed > 1 ? 'chien-face' : 'chien-assis';
    show(frame, t < 3 ? Math.cos(angle) < 0 : !cab);
    mesh.position.set(window ? -0.86 : -0.49 + 0.09 * Math.sin(angle), window ? 1.32 : 1.15, -0.79 + 0.07 * Math.cos(angle));
    car.bodyGroup.localToWorld(mesh.position);
    mesh.castShadow = false;
    mesh.visible = !room.state.active;
    if (roy.mode === 'car' && mesh.visible) {
      coat.visible = true;
      coat.position.set(-0.49, 1.105, -0.72);
      car.bodyGroup.localToWorld(coat.position);
      car.bodyGroup.getWorldQuaternion(coat.quaternion);
      coat.rotateY(1.14);
    }
    if (!roy.rode && speed > 0.5 && !room.state.active) {
      roy.metres = (roy.metres || 0) + speed * dt;
      roy.rode = roy.metres >= 8;
    }
  }

  function onBeach() {
    const p = walker.position;
    const d = distance(p, props.beachSeat.position);
    return d < 12 || (d < 170 && world.getSurfaceType(p.x, p.z) === 'beach');
  }

  function sand(ahead, side) {
    const { x, z } = walker.position;
    const [px, pz] = props.settle(x + side * right.x + ahead * right.z, z + side * right.z - ahead * right.x,
      (y, a, b) => y > 0.45 && world.getSurfaceType(a, b) === 'beach' && !world.blockedBy(a, b, 0.3), 9);
    return { x: px, z: pz };
  }

  function toss(game) {
    const another = game.thrown;
    game.phase = another ? 'pass' : 'find';
    game.flight = { ...sand(6, another ? -3 : 2), fromX: walker.position.x, fromZ: walker.position.z, t: 0 };
    if (another) {
      game.x = stone.position.x;
      game.z = stone.position.z;
    } else Object.assign(game, game.flight, { thrown: true });
    audio.hand('coat');
  }

  function beach(dt, game) {
    const { flight } = game;
    if (flight) {
      const thrown = game.phase === 'find' ? stone : other;
      const t = flight.t = Math.min(1, flight.t + dt / 0.95);
      const x = THREE.MathUtils.lerp(flight.fromX, flight.x, t), z = THREE.MathUtils.lerp(flight.fromZ, flight.z, t);
      thrown.position.set(x, world.standAt(x, z) + 0.055 + (1 - t) * (1.3 + 5 * t), z);
      thrown.visible = true;
      if (t === 1 && !flight.landed) {
        flight.landed = true;
        audio.mixer.play('step/shingle', { gain: 0.36, rate: 1.4 });
      }
    }
    if (game.phase === 'find') {
      if (!flight) {
        stone.visible = true;
        stone.position.set(game.x, world.standAt(game.x, game.z) + 0.055, game.z);
      }
      if (walk(dt, game.x, game.z, 0.35) && (!flight || flight.landed)) {
        game.phase = 'bring';
        delete game.flight;
      }
      return;
    }
    if (game.phase === 'pass' || game.phase === 'wait') {
      stone.visible = true;
      stone.position.set(game.x, world.standAt(game.x, game.z) + 0.055, game.z);
      if (game.phase === 'pass') {
        if (walk(dt, flight.x + (flight.x - flight.fromX) * 0.25, flight.z + (flight.z - flight.fromZ) * 0.25)) game.phase = 'wait';
      } else if (walk(dt, game.x, game.z, 0.55) && distance(walker.position, game) > 3) {
        game.phase = 'keep';
        delete game.flight;
      }
      return;
    }
    const p = walker.position;
    const reached = walk(dt, p.x + right.x * 1.15, p.z + right.z * 1.15, 0.3);
    mouth(stone);
    if (game.phase === 'bring' && reached) {
      game.phase = 'offer';
      if (!roy.pebble) narrative.announce(say('Roy m’a apporté un galet blanc, avec un trait noir tout autour.', 'Roy’s brought me a white pebble with a black line all the way round.'));
      roy.pebble = true;
    }
  }

  function action() {
    if (journal.stage !== 'thursday' || !walker.active || walker.room || walker.seated) return null;
    if (!roy.joined && distance(walker.position, calum.position) < 7) {
      return { art: 'chien-face', name: say('Appeler Roy', 'Call Roy'), run() {
        if (roy.joined) return;
        roy.mode ||= calum.favour === calum.winter.choices[1] ? 'beach' : 'car';
        roy.joined = true;
        roy.rode = roy.pebble = false;
        audio.hand('coat');
        if (roy.mode === 'beach') narrative.aside(say('Sur le plan que Calum m’a dessiné, il y a une croix à Tràigh Bhàn.', 'On the map Calum drew me, there’s a cross at Tràigh Bhàn.'));
        else narrative.aside(say('Sur la serviette, Calum a écrit "Le deuxième biscuit est pour toi".', 'Calum’s written ‘The second biscuit’s yours’ on the towel.'));
      } };
    }
    const game = roy.game;
    if (game?.phase !== 'offer' || !onBeach()) return null;
    return { art: 'signe-main', name: game.thrown ? say('Lancer un autre galet', 'Throw a different pebble') : say('Lancer son galet', 'Throw his pebble'), run: () => toss(game) };
  }

  function update(dt) {
    time += dt;
    const out = journal.stage === 'thursday' && roy.joined;
    const spring = journal.stage === 'april' || journal.stage === 'stay';
    const gate = calum.position;
    stone.visible = other.visible = coat.visible = false;
    if (spring && !dog.indoors && roy.mode === 'car' && roy.rode && !walker.active && audio.van?.gear === 2 && distance(van.position, gate) < 65) roy.coat ||= 'fetch';
    const guided = !!(out || (spring && roy.coat && !dog.indoors));
    if (guided !== !!dog.guided) {
      dog.guided = guided;
      dog.x = out && roy.x != null ? roy.x : homeX;
      dog.z = out && roy.z != null ? roy.z : homeZ;
      dog.y = world.standAt(dog.x, dog.z) - dog.sink;
      mesh.position.set(dog.x, dog.y, dog.z);
      mesh.castShadow = true;
    }
    if (out && !walker.active) {
      ride(dt);
    } else if (out && !walker.room) {
      if (!mesh.castShadow || distance(walker.position, dog) > 60) {
        dog.x = walker.position.x;
        dog.z = walker.position.z;
        mesh.castShadow = true;
      }
      if (roy.mode === 'beach' && !roy.game && onBeach()) roy.game = { phase: 'find', ...sand(3, 2) };
      if (roy.game) beach(dt, roy.game);
      else walk(dt, walker.position.x, walker.position.z, 1.5);
    } else if (spring && !walker.room && (roy.pebble || guided)) {
      const wall = world.blockedBy(gate.x, gate.z, 1.2, s => s.climb === 1.05);
      if (!wall) return;
      const x = wall.x - 1.2 * wall.c, z = wall.z + 1.2 * wall.k;
      const item = roy.pebble ? stone : coat;
      item.visible = true;
      item.position.set(x, world.getTerrainHeight(x, z) + 1.08, z);
      if (guided) {
        if (roy.coat === 'fetch') {
          if (walk(dt, x - 0.7 * wall.k, z + 0.7 * wall.c)) roy.coat = 'return';
        } else {
          walk(dt, homeX, homeZ);
          mouth(coat, 0.1);
          coat.rotation.set(1, camera.rotation.y, 0.22, 'YXZ');
        }
      }
    }
    if (ball.state === 'back') {
      const view = at.copy(mesh.position).project(camera);
      if (Math.abs(view.x) > 1 || Math.abs(view.y) > 1 || view.z > 1 || camera.position.distanceTo(mesh.position) > 16) roy.ball = true;
      ball.mesh.visible = false;
      if (roy.ball && mesh.visible && !out && !coat.visible) {
        mouth(ball.mesh, 0.1);
        ball.mesh.scale.setScalar(0.18);
      }
    }
  }

  return { update, action, get ready() {
    return journal.stage === 'thursday' && !!roy.joined && !!(roy.early || (roy.mode === 'beach' ? roy.pebble : roy.rode));
  } };
}
