// The shots of the film, in order. Everything here runs in the page: hs is the game (window.hs), f the helpers below.
//   stage   the season to open the game on, nothing for a new game (the crossing) or the title
//   warm    seconds that go by before the first picture, so that the van is at speed and the sky settled
//   cut     when it ends in the film, on a bar of the music (music.py prints them)
//   show    what stays of the interface
//   setup   once. frame: before every picture, t under 0 while it warms up
export async function helpers() {
  const { fromMap } = await import('/src/world/island.js');
  const story = await import('/src/story.js');
  const { car, foot, world, input, hands, cameraRig, passage } = hs;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  let want = {};
  let path = null; // the road the van follows
  let pace = 1;
  let herd = []; // sheep the van waits for
  let lens = null;
  let now = 0;
  hands.update = () => Object.assign(input, { x: 0, y: 0, run: false }, want);
  // The camera of the game, then ours if the shot has one
  for (const rig of [cameraRig, foot, passage]) {
    const theirs = rig.update;
    rig.update = (...args) => {
      const out = theirs(...args);
      lens?.(hs.camera, now);
      return out;
    };
  }
  const theirs = hs.rooms.frame;
  hs.rooms.frame = (camera, ...rest) => { theirs(camera, ...rest); lens?.(camera, now); };
  const focus = hs.view.focus;
  hs.view.focus = (...to) => focus(...(f.sharp || to));
  const f = {
    sharp: null, // metres, strength, blur in front, blur behind: when our camera looks at something else than you
    fromMap, story, wrap, clamp,
    ease: (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); },
    start() { document.getElementById('start-btn').click(); },
    push: (keys) => (want = keys),
    alone() { hs.traffic.update = () => {}; hs.traffic.root.position.y = -500; hs.traffic.state.position.y = -500; },
    // A room, closer: x and y in metres from the middle of its floor
    room(id, x, y, from, to, long) {
      const { root } = hs.rooms.rooms[id];
      lens = (c, t) => {
        c.fov = from + (to - from) * f.ease(t, -1, long + 1);
        c.updateProjectionMatrix();
        c.lookAt(root.position.x + x, c.position.y + y, 0);
      };
    },
    camera: (run) => (lens = run),
    // Eye and aim in metres from a point, turned like the van or the walker
    from({ x, y, z }, yaw, eye, aim, fov) {
      const at = ([side, up, back]) => [x + Math.cos(yaw) * side + Math.sin(yaw) * back, y + up, z - Math.sin(yaw) * side + Math.cos(yaw) * back];
      const c = hs.camera;
      c.position.set(...at(eye));
      c.lookAt(...at(aim));
      if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    },
    put(x, z, yaw) {
      car.state.position.set(x, world.standAt(x, z), z);
      Object.assign(car.state, { yaw, speed: 0 });
      car.root.position.copy(car.state.position);
      cameraRig.settle();
    },
    stand(x, z, yaw) {
      if (!foot.state.active) foot.enterFromCar(car.state);
      foot.state.position.set(x, world.standAt(x, z), z);
      foot.state.yaw = foot.state.camYaw = yaw;
    },
    // Along the runs of roads.json, from one point of the map to another. back: metres before the first one, for the warm-up
    drive(runs, from, to, { back = 45, speed = 1 } = {}) {
      const run = runs.flatMap((r) => world.roadRuns[r]);
      const near = ([u, v]) => {
        const [x, z] = fromMap(u, v);
        const off = run.map((id) => Math.hypot(world.roadSamples[id].x - x, world.roadSamples[id].z - z));
        return off.indexOf(Math.min(...off));
      };
      let [a, b] = [near(from), near(to)];
      const way = a < b ? 1 : -1;
      a = clamp(a - way * Math.round(back / 4), 0, run.length - 1);
      path = [];
      for (let i = a; i >= 0 && i < run.length; i += way) path.push(world.roadSamples[run[i]]);
      pace = speed;
      f.put(path[0].x, path[0].z, Math.atan2(path[0].x - path[2].x, path[0].z - path[2].z));
      car.state.speed = 15 * speed;
    },
    // Sheep on the road of drive(): metres from its start, metres off its middle, and how long each one looks at you before it leaves
    sheep(...spots) {
      herd = spots.map(([far, off, patience], i) => {
        const k = Math.round(far / 4);
        const [p, q] = [path[k], path[k + 1]];
        const long = Math.hypot(q.x - p.x, q.z - p.z);
        const sh = hs.sheep.sheepList[i];
        sh.x = sh.homeX = p.x + ((q.z - p.z) / long) * off;
        sh.z = sh.homeZ = p.z - ((q.x - p.x) / long) * off;
        sh.y = world.getTerrainHeight(sh.x, sh.z);
        return Object.assign(sh, { mode: 'graze', timer: 99, patience });
      });
    },
    tick(dt, t) {
      now = t;
      hs.cut();
      if (!path) return;
      const { position: { x, z }, yaw } = car.state;
      let [best, i] = [Infinity, 0];
      path.forEach((p, k) => { const d = Math.hypot(p.x - x, p.z - z); if (d < best) [best, i] = [d, k]; });
      const p = path[Math.min(path.length - 1, i + 3)];
      // A driver in no hurry stops well before them, and goes when the road is free
      const waits = herd.some((sh) => { const on = world.queryRoad(sh.x, sh.z); return Math.hypot(sh.x - x, sh.z - z) < 17 && on.dist < on.width + 0.3; });
      want = { ...want, y: !waits ? pace : car.state.speed > 0.6 ? -0.32 : 0, handbrake: waits && car.state.speed <= 0.6, x: clamp(-2.6 * wrap(Math.atan2(x - p.x, z - p.z) - yaw), -1, 1) };
    },
  };
  return f;
}

const G = 'golden';
export const SHOTS = [
  { id: 'mer', warm: 4,
    setup(hs, f) { f.start(); },
    frame(hs, f, t) { const c = hs.passage.crossing; if (t < -3.8) c.left = 0.5; c.near = 0; } },

  { id: 'jetee', warm: 2.4, show: ['#thought'],
    setup(hs, f) { f.start(); document.getElementById('pass').click(); hs.weather.show('mist'); f.sea = hs.foot.state.yaw + Math.PI; },
    frame(hs, f, t) {
      hs.foot.state.yaw = hs.foot.state.camYaw = f.sea;
      if (!f.once && t >= 3) { f.once = true; hs.narrative.think(f.story.ARRIVAL.left); }
    } },

  { id: 'fourgon', stage: 'october', warm: 2,
    setup(hs, f) { f.start(); f.drive([0], [846, 412], [831, 396], { back: 0, speed: 0 }); hs.room.enter(); hs.room.switchBulb(false); },
    frame(hs, f, t) { if (t > 1.9) hs.room.switchBulb(true); } },

  { id: 'livre', stage: 'october', warm: 2, show: ['#scenes'],
    setup(hs, f) { f.start(); f.drive([0], [846, 412], [831, 396], { back: 0, speed: 0 }); hs.room.enter(); setTimeout(() => hs.take.shelf('convois'), 900); },
    frame(hs, f, t) { if (!f.once && t >= 0.9) { f.once = true; document.querySelector('#scenes footer button').click(); } } },

  { id: 'depart', stage: 'october',
    setup(hs, f) { f.start(); hs.weather.show('golden'); f.drive([0, 1], [838, 402], [781, 368]); } },

  { id: 'cabine', stage: 'october',
    setup(hs, f) { f.start(); f.alone(); hs.weather.show('golden'); f.drive([8], [425, 333], [470, 336], { speed: 0.5 }); hs.cameraRig.toggleMode(); f.sheep([62, 0.3, 3.5], [63, -1.5, 2.6], [66, 1.3, 4.6]); } },

  { id: 'falaise', stage: 'october',
    setup(hs, f) { f.start(); hs.weather.show('golden'); f.drive([8], [425, 333], [470, 336]); } },

  { id: 'effie', stage: 'january', warm: 2, show: ['#speech'],
    setup(hs, f) {
      f.start(); hs.weather.show('rain');
      hs.props.people.find((p) => p.id === 'effie').said = 1;
      hs.foot.enterFromCar(hs.car.state);
      hs.rooms.enter('lampe', hs.foot);
      const at = hs.rooms.rooms.lampe.folk.find((w) => w.id === 'effie').position;
      hs.foot.state.position.set(at.x - 1.1, hs.foot.state.position.y, at.z + 0.2);
      f.room('lampe', -0.35, -0.95, 21, 19, 6);
    },
    frame(hs, f, t) { if (!f.once && t >= -0.3) { f.once = true; hs.narrative.use(); } } },

  { id: 'plage', stage: 'october',
    setup(hs, f) { f.start(); f.alone(); hs.weather.show('golden'); f.drive([5], [447, 296], [396, 294], { back: 10, speed: 0.8 }); } },

  { id: 'metier', stage: 'october', warm: 2,
    setup(hs, f) { f.start(); hs.weather.show('golden'); hs.foot.enterFromCar(hs.car.state); hs.rooms.enter('tissage', hs.foot); f.room('tissage', -0.7, -0.45, 19, 16.5, 2.8); } },

  { id: 'lucioles', stage: 'october', warm: 5,
    setup(hs, f) { f.start(); f.alone(); hs.weather.show('dusk'); f.drive([1], [705, 284], [700, 262], { back: 40, speed: 0.45 }); },
    frame(hs, f, t) { if (!f.once && t > 2.4) { f.once = true; hs.take.flash(); } } },

  { id: 'col', stage: 'january',
    setup(hs, f) { f.start(); hs.weather.show('golden'); f.drive([2], [580, 287], [564, 334], { back: -60 }); } },

  { id: 'pluie', stage: 'january', warm: 4,
    setup(hs, f) {
      f.start(); hs.weather.show('rain');
      const d = hs.props.doors.allume;
      const [s, c] = [Math.sin(d.turn), Math.cos(d.turn)];
      f.stand(d.x - s * 20 + c * 7, d.z - c * 20 - s * 7, d.turn + Math.PI - 0.12);
    },
    frame(hs, f, t) { f.push({ y: t > -0.5 && t < 6.6 ? 0.7 : 0 }); } }, // and stops to look in at the window

  { id: 'roy', stage: 'thursday',
    setup(hs, f) { f.start(); f.alone(); hs.weather.show('golden'); Object.assign(hs.journal.roy, { joined: true, mode: 'car' }); f.drive([3], [570, 351], [617, 392]); hs.cameraRig.toggleMode(); },
    frame(hs, f, t, dt) { hs.cameraRig.turn(-270 * dt, 0); } },

  { id: 'galet', stage: 'thursday', warm: 5,
    setup(hs, f) { f.start(); hs.weather.show('golden'); Object.assign(hs.journal.roy, { joined: true, mode: 'beach' }); const s = hs.props.beachSeat; f.stand(s.position.x + 5, s.position.z + 3, 0); },
    frame(hs, f, t) { if (!f.once && t >= 0.35) { f.once = true; hs.roy.action()?.run(); } } },

  { id: 'agneaux', stage: 'april',
    setup(hs, f) {
      f.start(); f.alone(); hs.weather.show('golden');
      f.drive([3], [546, 439], [535, 437], { back: 0, speed: 0 });
      const [x, z] = f.fromMap(528.36, 447.75);
      const y = hs.world.getTerrainHeight(x, z);
      f.sharp = [5, 30, 1, 0.3];
      f.camera((c, t) => {
        c.position.set(x + 4.5 - t * 0.05, y + 1.75, z + 2.9 - t * 0.16);
        c.lookAt(x - 4, y + 1.35, z - 2.4 - t * 0.1);
        c.fov = 40;
        c.updateProjectionMatrix();
      });
    } },

  { id: 'phare', stage: 'october', warm: 3,
    setup(hs, f) { f.start(); f.alone(); hs.weather.show('dusk'); f.drive([6], [243, 324], [224, 320], { back: 0, speed: 0.43 }); } },

  { id: 'banc', stage: 'october', warm: 12.5,
    setup(hs, f) { f.start(); hs.weather.show('dusk'); const s = hs.props.beachSeat; f.stand(s.position.x + 0.5, s.position.z + 0.5, 0); hs.foot.sit();
      for (const a of hs.props.animals.cast) if (a.who?.startsWith('vache')) a.mesh.removeFromParent(); } }, // nobody else on the beach

  { id: 'mareel', stage: 'october', warm: 4,
    setup(hs, f) {
      f.start(); hs.weather.show('night');
      const { position: p, lookTarget: to } = hs.props.beachSeat;
      const [dx, dz] = [to.x - p.x, to.z - p.z].map((v) => v / Math.hypot(to.x - p.x, to.z - p.z));
      let m = 0;
      while (m < 200 && hs.world.depthAt(p.x + dx * m, p.z + dz * m) < 0.08) m += 0.5;
      f.stand(p.x + dx * m, p.z + dz * m, Math.atan2(-dx, -dz) - 1.62);
    },
    frame(hs, f, t) { f.push({ y: t > -1.5 ? 0.7 : 0 }); } },

  { id: 'colline', stage: 'october', warm: 1,
    setup(hs, f) { f.start(); f.alone(); f.drive([6], [236, 323], [224, 320], { back: 0, speed: 0 }); hs.car.state.home = 1; hs.passage.hill('golden', () => {}); } },

  { id: 'titre', warm: 3, show: ['#title-screen'],
    setup() { const s = document.createElement('style'); s.textContent = '.cover button, .cover nav, .cover p { opacity: 0 !important }'; document.head.append(s); } },
];

// The film: few pictures, each long enough to look at. When each one ends, on the bars music.py prints.
// The people, the animals and the wonders stay in the list above and out of the film: they are for who plays.
const FILM = { cabine: 15.2, falaise: 25.4, col: 35.86, phare: 46.79, banc: 57.3, titre: 67.5 };

export const MELT = 1.2; // seconds two shots share, half before the cut and half after
let last = 0;
export const FILMED = Object.entries(FILM).map(([id, cut], i, all) => {
  const s = SHOTS.find((o) => o.id === id);
  [s.cut, s.from, s.long] = [cut, Math.max(0, last - MELT / 2), cut - last + (i && i < all.length - 1 ? MELT : MELT / 2)];
  last = cut;
  return s;
});
