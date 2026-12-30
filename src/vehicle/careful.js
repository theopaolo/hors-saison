import { clamp } from '../world/noise.js';

// The library van is never in an accident. It eases off before whatever stands in its way, slides along a wall it grazes,
// and turns down ground where it could roll over, the water and the edge of the map.
export const SPINE = [1.45, 0, -1.45]; // three circles along the body stand for its shape: metres ahead of its middle
export const GIRTH = 1.04; // their radius
const LEVEL = 0.925; // the ground may lean 22 degrees. The steepest road leans 14.
const DRY = 1.35; // metres above the sea
const BRAKE = 11; // metres a second, each second: how hard it slows down by itself
const SHORT = 0.25; // metres it leaves in front of the bumper

const reach = (x, z, yaw, d) => [x - Math.sin(yaw) * d, z - Math.cos(yaw) * d];

// How bad a spot is to stand on, 0 for good ground
function risk(world, x, z) {
  if (!world.inBounds(x, z)) return 9;
  return Math.max(0, LEVEL - world.getTerrainNormal(x, z).y) * 4 + Math.max(0, DRY - world.getTerrainHeight(x, z));
}
export const danger = (world, x, z, yaw) => SPINE.reduce((sum, d) => sum + risk(world, ...reach(x, z, yaw, d)), 0);

// Which way leads out of a solid, as a direction one metre long
function out(world, s, x, z) {
  const e = 0.05;
  const [a, b] = [world.offSolid(s, x + e, z) - world.offSolid(s, x - e, z), world.offSolid(s, x, z + e) - world.offSolid(s, x, z - e)];
  const long = Math.hypot(a, b) || 1;
  return [a / long, b / long];
}
// How far the body is inside something, the worst of its three circles
const inside = (world, x, z, yaw) => Math.max(...SPINE.map((d) => {
  const [px, pz] = reach(x, z, yaw, d);
  const s = world.blockedBy(px, pz, GIRTH);
  return s ? GIRTH - world.offSolid(s, px, pz) : 0;
}));

// The fastest it may go and still stop in time. bend: how much it turns, radians a metre. bodies: { x, z, r }, whoever may walk or drive off again.
export function safeSpeed(world, { x, z, yaw }, speed, bend, bodies = []) {
  const way = Math.sign(speed);
  const v = Math.abs(speed);
  if (!way) return Infinity;
  const here = risk(world, ...reach(x, z, yaw, SPINE[0] * way));
  // What the end that goes first meets after d metres: 0 nothing, 1 something straight ahead, less if it only grazes it
  const meets = (d) => {
    const turned = yaw + bend * d * way;
    const [px, pz] = reach(...reach(x, z, yaw + (bend * d * way) / 2, d * way), turned, SPINE[0] * way);
    const [dx, dz] = [-Math.sin(turned) * way, -Math.cos(turned) * way];
    if (risk(world, px, pz) > here + 0.02) return 1;
    for (const o of bodies) {
      const [ox, oz] = [o.x - px, o.z - pz];
      const gap = Math.hypot(ox, oz);
      if (gap < GIRTH + o.r && ox * dx + oz * dz > 0.25 * gap) return 1;
    }
    const s = world.blockedBy(px, pz, GIRTH);
    if (!s) return 0;
    const [a, b] = out(world, s, px, pz);
    const into = -(a * dx + b * dz);
    return into > 0.25 ? into : 0;
  };
  for (let d = 0, far = (v * v) / (2 * BRAKE) + SHORT + 0.8; d < far; d += 0.4) {
    const into = meets(d);
    if (!into) continue;
    let [clear, hit] = [Math.max(0, d - 0.4), d];
    for (let k = 0; k < 5; k++) {
      const mid = (clear + hit) / 2;
      if (meets(mid)) hit = mid;
      else clear = mid;
    }
    const most = Math.sqrt(2 * BRAKE * Math.max(0, hit - SHORT)) / into + (1 - into) * 4; // it creeps round a corner
    if (most < v) return most;
  }
  return Infinity;
}

// One step of the way: where the van really gets to. It is pushed out of what it touches, and stays where it is rather than anywhere worse.
export function steer(world, { x, z, yaw }, turn, step) {
  const was = { risk: danger(world, x, z, yaw), deep: inside(world, x, z, yaw) };
  for (const share of [1, 0]) {
    const to = { yaw: yaw + turn };
    [to.x, to.z] = reach(x, z, to.yaw, step * share);
    for (let k = 0; k < 4; k++) {
      let clean = true;
      for (const d of SPINE) {
        const [px, pz] = reach(to.x, to.z, to.yaw, d);
        const s = world.blockedBy(px, pz, GIRTH);
        if (!s) continue;
        clean = false;
        const [a, b] = out(world, s, px, pz);
        const push = Math.min(GIRTH - world.offSolid(s, px, pz) + 0.002, 0.12);
        to.x += a * push;
        to.z += b * push;
        if (d) to.yaw -= clamp(((a * Math.cos(to.yaw) - b * Math.sin(to.yaw)) * push) / d, -0.03, 0.03) * 0.5; // it swings round, along the wall
      }
      const now = danger(world, to.x, to.z, to.yaw);
      if (now > 0 && now > was.risk) { // the shore and the slopes push too
        const e = 0.4;
        const [a, b] = [danger(world, to.x + e, to.z, to.yaw) - danger(world, to.x - e, to.z, to.yaw), danger(world, to.x, to.z + e, to.yaw) - danger(world, to.x, to.z - e, to.yaw)];
        const long = Math.hypot(a, b);
        if (long) [to.x, to.z, clean] = [to.x - (a / long) * 0.06, to.z - (b / long) * 0.06, false];
      }
      if (clean) break;
    }
    if (danger(world, to.x, to.z, to.yaw) <= was.risk + 1e-6 && inside(world, to.x, to.z, to.yaw) <= Math.max(0.01, was.deep)) return to;
  }
  return { x, z, yaw };
}
