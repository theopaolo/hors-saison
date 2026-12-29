import * as THREE from 'three';

// three leaves out whatever is outside the lens. This leaves out what is inside it and still cannot be seen: things behind a hill, and beach things when no beach is near.
// They move to another layer, so `visible` stays with whoever set it.
const NEAR = 120; // metres. Closer than that nothing goes, for its shadow may show (they reach 70 m around you)
const WIDE = 30; // a wider thing may show at both ends of a hill
const SLACK = 1.5; // metres a hill must rise above the line of sight: the eye moves on before the next look, and far ground is drawn coarser than it is
const HIDDEN = 1;
const TURNS = 5; // one thing in five is looked at in each picture, so that no picture is late

// Is there ground over the line from the eye to the top of a ball? A ridge that slips between two samples only means the thing is drawn.
export function behindHill(height, eye, { center: c, radius: r }) {
  const [dx, dz] = [c.x - eye.x, c.z - eye.z];
  const d = Math.hypot(dx, dz);
  if (r > WIDE || d - r < NEAR) return false;
  const up = c.y + r - eye.y;
  const rise = up / (up > 0 ? d - r : d + r); // the steepest way to any part of it
  const side = r < 3 ? 0 : Math.ceil(r / 15);
  for (let k = -side; k <= side; k++) {
    const off = side ? ((k / side) * r) / d : 0;
    const [x, z] = [dx / d - (dz / d) * off, dz / d + (dx / d) * off];
    let hidden = false;
    for (let s = 20; s < d - r && !hidden; s += Math.max(9, s * 0.05)) hidden = height(eye.x + x * s, eye.z + z * s) - SLACK - s * 0.01 > eye.y + rise * s;
    if (!hidden) return false;
  }
  return true;
}

export function createUnseen(scene, world, camera) {
  const height = world.getTerrainHeight;
  const from = new THREE.Vector3(Infinity); // the eye, one picture ago
  const ball = new THREE.Sphere();
  let turn = 0;
  let cut = true; // the eye has jumped: everything is looked at now

  // userData.shore: { under, within }. It only grows where the ground is lower than `under`, no further than `within` metres.
  function inland({ under, within }) {
    for (let x = -within; x <= within; x += 10) for (let z = -within; z <= within; z += 10) if (height(from.x + x, from.z + z) < under + 0.7) return false;
    return true;
  }
  function look(o) {
    if (!o.isMesh || (!cut && o.id % TURNS !== turn)) return;
    const { shore } = o.userData;
    if (!shore && !o.frustumCulled) return;
    let hidden;
    if (shore) hidden = inland(shore);
    else {
      const own = 'boundingSphere' in o ? o : o.geometry;
      if (!own.boundingSphere) own.computeBoundingSphere();
      hidden = behindHill(height, from, ball.copy(own.boundingSphere).applyMatrix4(o.matrixWorld));
    }
    o.layers.set(hidden ? HIDDEN : 0);
  }
  return () => {
    cut = from.distanceToSquared(camera.position) > 4;
    from.copy(camera.position);
    turn = (turn + 1) % TURNS;
    scene.traverse(look);
  };
}
