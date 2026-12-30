import * as THREE from 'three';
import { ROOF } from '../story.js';
import { clamp, lerp, smoothstep } from '../world/noise.js';
import { paint, softBox } from '../world/paint.js';
import { spring } from './cabin.js';
import { kit, pipe } from './shell.js';

// What the island ties to the roof of the van. Somebody you have helped leaves a thing beside the wheel, and you put it up.
// Each model stands on y = 0. at: its place on the rack, in the axes of the van. ground: how it leans while it waits.
const RACK = 2.955;
const ROPE = '#b9ab86';

// A sheet of paint seen from both sides
const cloth = (geo, options) => new THREE.Mesh(geo, paint({ side: THREE.DoubleSide, ...options }, { brushed: false }));

const MAKE = {
  // Hangs from a stick lashed across the rack, or it would swing inside the van. Its foot is the knot.
  flotteur() {
    const k = kit().add(new THREE.SphereGeometry(0.17, 20, 14), '#2f7f79', [0, -0.36, 0]).add(new THREE.SphereGeometry(0.075, 12, 8), '#a8d3c6', [0.07, -0.28, 0.1], [0, 0, 0], [1, 0.8, 0.6]);
    for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(0.173, 0.009, 5, 24), ROPE, [0, -0.36, 0], [0, (i * Math.PI) / 4, 0]);
    for (const [y, r] of [[-0.29, 0.158], [-0.36, 0.175], [-0.43, 0.158]]) k.add(new THREE.TorusGeometry(r, 0.008, 5, 24), ROPE, [0, y, 0], [Math.PI / 2, 0, 0]);
    k.add(pipe([[0, 0.02, 0], [0.012, -0.1, 0], [0, -0.2, 0]], 0.011, 5), ROPE);
    const root = new THREE.Group();
    const ball = k.mesh();
    const stick = kit().add(new THREE.CylinderGeometry(0.016, 0.02, 1.0, 7), '#8b6a49', [0.44, 0.012, 0], [0, 0, Math.PI / 2]).add(new THREE.TorusGeometry(0.03, 0.009, 5, 12), ROPE, [0.4, 0.004, 0], [0, 0, 0]).mesh();
    root.add(ball, stick);
    return { mesh: root, ball, stick, at: [-1.28, RACK, 2.12], ground: [0, 0.53, 0], hangs: true };
  },
  // The flag on a stick that marks a line of creels at sea
  fanion() {
    const root = new THREE.Group();
    root.add(kit().add(new THREE.CylinderGeometry(0.017, 0.021, 1.35, 7), '#a07c55', [0, 0.675, 0])
      .add(new THREE.CylinderGeometry(0.085, 0.095, 0.15, 12), '#c8553d', [0, 0.17, 0]).add(new THREE.CylinderGeometry(0.095, 0.085, 0.11, 12), '#e4dcc9', [0, 0.3, 0]).mesh());
    const flag = cloth(new THREE.PlaneGeometry(0.46, 0.3, 8, 2).translate(0.23, 0, 0), { color: '#c8553d' });
    flag.position.y = 1.17;
    root.add(flag);
    const { position: p } = flag.geometry.attributes;
    const flat = p.array.slice();
    return { mesh: root, at: [-0.82, RACK, 2.16], ground: [-0.1, 0, 0], sways: 0.5,
      // speed: metres a second, breeze: 0 to 1
      update(clock, speed, breeze) {
        const [pull, beat] = [clamp(breeze * 0.8 + speed / 9, 0.12, 1), clock * (5 + speed * 0.9)];
        for (let i = 0; i < p.count; i++) {
          const [x, y] = [flat[i * 3], flat[i * 3 + 1]];
          p.setXYZ(i, x * (0.45 + 0.55 * pull), y - (1 - pull) * x * 1.1, Math.sin(x * 11 - beat) * 0.16 * x * (0.5 + pull));
        }
        p.needsUpdate = true;
        flag.rotation.y = -Math.PI / 2 + Math.sin(clock * 0.9) * 0.18 * (1 - pull * 0.6); // it streams out behind
      } };
  },
  geranium() {
    const pot = new THREE.LatheGeometry([[0, 0], [0.095, 0], [0.13, 0.19], [0.15, 0.19], [0.15, 0.235], [0.125, 0.235], [0.12, 0.2], [0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    const k = kit().add(pot, '#a5583c');
    const leaf = new THREE.IcosahedronGeometry(0.075, 1);
    for (let i = 0; i < 13; i++) {
      const [a, r, y] = [i * 2.4, 0.05 + (i % 4) * 0.034, 0.3 + (i % 5) * 0.045];
      k.add(leaf, i % 3 ? '#4f6e4c' : '#77894e', [Math.cos(a) * r, y, Math.sin(a) * r], [Math.sin(a) * 0.6, a, 0.4], [1, 0.42, 1]);
    }
    for (const [x, y, z] of [[-0.06, 0.56, 0.03], [0.09, 0.6, -0.02], [0.01, 0.52, 0.12], [0.02, 0.5, -0.12]]) {
      k.add(pipe([[x * 0.4, 0.3, z * 0.4], [x * 0.8, 0.42, z * 0.8], [x, y, z]], 0.006, 4), '#77894e');
      for (let i = 0; i < 5; i++) k.add(new THREE.IcosahedronGeometry(0.032, 0), i % 2 ? '#d9604f' : '#b8434a', [x + Math.cos(i * 1.26) * 0.034, y + (i % 2) * 0.02, z + Math.sin(i * 1.26) * 0.034]);
    }
    return { mesh: k.mesh(), at: [0.14, RACK, 2.06], ground: [0, 0, 0], sways: 0.25 };
  },
  // Four pieces of an old chart, and a pin
  moulin() {
    const root = new THREE.Group();
    root.add(kit().add(new THREE.CylinderGeometry(0.012, 0.014, 0.78, 6), '#a07c55', [0, 0.39, 0]).add(new THREE.SphereGeometry(0.022, 8, 6), '#c8553d', [0, 0.74, 0.05]).mesh());
    const vanes = new THREE.Group();
    vanes.position.set(0, 0.74, 0.03);
    for (const [i, color] of ['#e6dcc0', '#2f7f79', '#e6dcc0', '#d9604f'].entries()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.27, 0, 0, 0.2, 0.19, 0.05, 0, 0, 0, 0.2, 0.19, 0.05, 0.03, 0.05, 0.045], 3));
      g.computeVertexNormals();
      const vane = cloth(g, { color });
      vane.rotation.z = (i * Math.PI) / 2;
      vanes.add(vane);
    }
    root.add(vanes);
    let turning = 0;
    return { mesh: root, at: [0.86, RACK, -0.84], ground: [0, 0, 0.12], sways: 0.7, update(clock, speed, breeze, dt) {
      turning = lerp(turning, speed * 1.7 + breeze * 6 * (0.6 + 0.4 * Math.sin(clock * 0.7)), clamp(dt * 1.6, 0, 1));
      vanes.rotation.z -= turning * dt;
    } };
  },
  chaise() {
    const blue = '#4c8a92';
    const k = kit().add(softBox(0.42, 0.035, 0.4, 0.014), '#a07c55', [0, 0.44, 0]);
    for (const [x, z] of [[-0.18, 0.17], [0.18, 0.17]]) k.add(new THREE.CylinderGeometry(0.018, 0.014, 0.44, 7), blue, [x, 0.22, z]);
    for (const x of [-0.18, 0.18]) k.add(pipe([[x, 0, -0.2], [x, 0.44, -0.18], [x * 1.03, 0.9, -0.25]], 0.018, 7), blue);
    for (const y of [0.62, 0.75, 0.87]) k.add(softBox(0.37, 0.065, 0.018, 0.008), blue, [0, y, -0.2 - (y - 0.44) * 0.13], [-0.13, 0, 0]);
    for (const [y, z] of [[0.17, 0.17], [0.13, -0.195]]) k.add(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 5), blue, [0, y, z], [0, 0, Math.PI / 2]);
    k.add(pipe([[-0.36, 0, 0.05], [-0.2, 0.45, 0.02], [0, 0.468, 0], [0.2, 0.45, 0.02], [0.36, 0, 0.05]], 0.011, 5), ROPE);
    return { mesh: k.mesh(), at: [-0.4, RACK, 2.0], turn: 0.07, ground: [0, 0, 0], sways: 0.2 };
  },
  poutre() {
    const k = kit().add(softBox(1.15, 0.15, 0.17, 0.02), '#57463a', [0, 0.078, 0]).add(softBox(0.5, 0.012, 0.12, 0.004), '#7d6652', [-0.2, 0.152, 0.01], [0, 0.03, 0]);
    for (const x of [-0.42, 0.05, 0.4]) k.add(new THREE.CylinderGeometry(0.017, 0.017, 0.03, 8), '#33271f', [x, 0.15, 0.03]);
    for (const x of [-0.3, 0.28]) k.add(new THREE.TorusGeometry(0.116, 0.012, 5, 14), ROPE, [x, 0.076, 0], [0, Math.PI / 2, 0], [1, 0.85, 1]);
    return { mesh: k.mesh(), at: [-0.28, RACK, -0.62], turn: 0.05, ground: [0, 0, 1.25], sways: 0 };
  },
  // A stick, and the coat hanger that hears the mainland
  antenne() {
    const steel = '#a9a79a';
    const k = kit().add(new THREE.CylinderGeometry(0.013, 0.017, 0.95, 7), '#8b6a49', [0, 0.475, 0]);
    k.add(pipe([[-0.27, 0.93, 0], [0, 1.09, 0], [0.27, 0.93, 0]], 0.011, 5), steel).add(new THREE.CylinderGeometry(0.011, 0.011, 0.54, 5), steel, [0, 0.93, 0], [0, 0, Math.PI / 2]);
    k.add(pipe([[0, 1.09, 0], [0, 1.15, 0], [0.045, 1.19, 0], [0.03, 1.25, 0], [-0.03, 1.24, 0]], 0.011, 5), steel).add(softBox(0.07, 0.09, 0.05, 0.01), '#c8553d', [0, 0.86, 0]);
    k.add(pipe([[0.02, 0.84, 0.03], [0.05, 0.4, 0.05], [0.02, 0.02, 0.02], [0.1, -0.12, -0.1]], 0.007, 4), '#2c2c33');
    return { mesh: k.mesh(), at: [-0.84, RACK, -0.72], turn: 0.5, ground: [0, 0, 0.14], sways: 0.8 };
  },
};

const SLOTS = [[1.5, 0.75], [1.45, 1.55], [1.62, 0.1], [1.7, 2.2], [2.05, 1.15], [2.1, 0.4], [2.2, 1.9]]; // beside the driver's door, where you get out
const LIFT = 0.95; // seconds

// had: for each id, whether it has been given to you yet
export function createRoof({ car, world, foot, journal, audio, narrative, checkpoint, had }) {
  const up = (journal.roof ||= []); // ids, in the order you tied them
  const things = ROOF.map((it) => {
    const made = MAKE[it.id]();
    const thing = { ...it, ...made, there: up.includes(it.id), done: up.includes(it.id) ? 1 : 0, lean: spring(made.hangs ? 26 : 120, made.hangs ? 1.1 : 3.2), nod: spring(made.hangs ? 26 : 120, made.hangs ? 1.1 : 3.2), slot: 0 };
    thing.mesh.rotation.order = 'YXZ';
    thing.mesh.visible = false;
    car.root.add(thing.mesh);
    return thing;
  });
  const [low, high] = [new THREE.Vector3(), new THREE.Vector3()];
  let clock = 0;

  const waiting = () => things.filter((t) => t.there && !up.includes(t.id));
  function fasten(thing) {
    up.push(thing.id);
    thing.done = 0.001;
    foot.stoop();
    audio.hand('touch');
    audio.hand('put', { at: audio.mixer.now + LIFT * 0.95 });
    narrative.aside(thing.text, 2600 + thing.text.length * 52);
    journal.history.push({ text: thing.text });
    checkpoint();
  }

  // Beside the van with something to tie on: that comes before getting in
  function action() {
    const { active, room, seated, position: p } = foot.state;
    const { x, z } = car.state.position;
    if (!active || room || seated || Math.hypot(p.x - x, p.z - z) > 3.7) return null;
    const [thing] = waiting();
    return thing ? { art: 'signe-main', name: thing.name, run: () => fasten(thing) } : null;
  }

  function update(dt, breeze) {
    clock += dt;
    const { state } = car;
    const { x, z } = state.position;
    const walks = foot.state.active;
    // It comes while you are not looking: on the road, or out of sight of the van
    const away = !walks || foot.state.room || Math.hypot(foot.state.position.x - x, foot.state.position.z - z) > 14;
    if (away) for (const t of things) t.there ||= !!had[t.id]();
    waiting().forEach((t, i) => (t.slot = i));

    const rattle = Math.sin(clock * 37) * (state.jolt || 0);
    for (const t of things) {
      const { mesh, at, ground } = t;
      const tied = up.includes(t.id);
      mesh.visible = tied || (t.there && walks);
      if (!mesh.visible) continue;
      if (tied && t.done < 1) {
        t.done = Math.min(1, t.done + dt / LIFT);
        if (t.done === 1) [t.lean.v, t.nod.v] = [1.6, 0.9]; // it lands, and settles
      }
      const k = smoothstep(0, 1, t.done);
      if (k < 1) {
        const [gx, gz] = SLOTS[t.slot];
        const [c, s] = [Math.cos(state.yaw), Math.sin(state.yaw)];
        low.set(gx, world.standAt(x + c * gx + s * gz, z - s * gx + c * gz) - state.position.y + ground[1], gz);
      }
      // The rack moves with the body on its springs, the ground does not
      high.set(...at).applyEuler(car.bodyGroup.rotation).add(car.bodyGroup.position);
      mesh.position.lerpVectors(low, high, k);
      mesh.position.y += Math.sin(k * Math.PI) * 0.55;
      const much = t.hangs ? 1 : t.sways || 0;
      const lean = t.lean.step(t.hangs ? -state.suspRoll * 2.4 - state.steerAngle * state.speed * 0.012 : 0, dt) + (t.hangs ? 0 : (state.suspRoll * 0.6 + rattle * 0.05) * much);
      const nod = t.nod.step(t.hangs ? clamp(-state.suspPitch * 3, -0.4, 0.4) : 0, dt) - clamp(state.speed * 0.012, -0.05, 0.2) * (t.hangs ? -1 : much) * k;
      if (t.ball) {
        // It knocks against the side of the van, and does not go through
        if (t.lean.x > 0.1) [t.lean.x, t.lean.v] = [0.1, Math.abs(t.lean.v) * -0.4];
        t.stick.visible = k === 1;
        t.ball.rotation.set(nod, 0, Math.min(lean, 0.1) * k);
        mesh.rotation.set(0, 0, t.stick.visible ? car.bodyGroup.rotation.z : 0);
      } else mesh.rotation.set(ground[0] * (1 - k) + nod, (t.turn || 0) * k, ground[2] * (1 - k) + lean * k);
      t.update?.(clock, state.speed * k, breeze, dt);
    }
  }
  return { action, update, get waiting() { return waiting().map((t) => t.id); } };
}
