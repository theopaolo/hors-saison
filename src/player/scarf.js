import * as THREE from 'three';
import { gustAt } from '../world/acting.js';
import { paint, wind } from '../world/paint.js';

// The loose end of the scarf. The drawings only have its knot: this is a strip of wool tied there, a chain of points that the wind pulls at.
const N = 9;
const LINK = 0.062; // metres between two of them
const WIDE = 0.078;
const TIED = 0.782; // how high the knot is on the card
const CORAL = '#d9604f';

export function createScarf(scene) {
  const pos = Array.from({ length: N }, () => new THREE.Vector3());
  const old = pos.map((p) => p.clone());
  const geo = new THREE.BufferGeometry();
  const array = new Float32Array(N * 2 * 3);
  const shade = new Float32Array(N * 2 * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(array, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 6).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(Array.from({ length: N - 1 }, (_, i) => [0, 1, 3, 0, 3, 2].map((k) => k + i * 2)).flat());
  const mesh = new THREE.Mesh(geo, paint({ vertexColors: true, side: THREE.DoubleSide }, { brushed: false }));
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  scene.add(mesh);

  const [ink, dark, pale] = [CORAL, '#a33f45', '#f2a084'].map((c) => new THREE.Color(c));
  const [root, right, eye, way, side, push, c] = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()).concat(new THREE.Color());
  let left = 0;
  let lost = true;

  // walker: the card. pose: the drawing it shows. offset: how far the knot is from its middle, in the picture. wet: 0 to 1. indoors: no wind.
  function update(dt, elapsed, walker, camera, { behind, offset, wet, indoors, speed, yaw, high = 1 }) {
    mesh.visible = walker.visible && high > 0;
    if (!mesh.visible) return (lost = true);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    eye.subVectors(camera.position, walker.position).setY(0).normalize();
    root.copy(walker.position).addScaledVector(right, offset * walker.scale.x - walker.rotation.z * walker.scale.y * 0.7).addScaledVector(eye, behind ? 0.05 : 0.035);
    root.y += walker.scale.y * TIED * high;
    if (lost || pos[0].distanceTo(root) > 1.5) {
      pos.forEach((p, i) => old[i].copy(p.copy(root).setY(root.y - i * LINK)));
      lost = false;
    }
    // Steps of the same length whatever the screen does
    left = Math.min(left + dt, 0.06);
    const h = 1 / 120;
    const force = indoors ? 0 : wind.uWind.value;
    const gust = indoors ? 0 : gustAt(root.x, root.z);
    while (left > h) {
      left -= h;
      const t = elapsed - left;
      pos[0].copy(root);
      for (let i = 1; i < N; i++) {
        const p = pos[i];
        const loose = i / (N - 1);
        // The wind of the grass, and the air you walk through. Wool full of rain hangs.
        const flap = Math.sin(t * (7 + force * 7) - i * 0.95) * (0.35 + gust) + Math.sin(t * 3.1 - i * 0.6) * 0.4;
        push.set(0.92, 0, 0.39).multiplyScalar(force * (4 + 17 * gust) * (1 - wet * 0.45));
        push.x += -0.39 * flap * force * 9 * loose + Math.sin(yaw) * speed * 1.5;
        push.z += 0.92 * flap * force * 9 * loose + Math.cos(yaw) * speed * 1.5;
        push.y = -9.8 * (0.82 + wet * 0.7) + flap * force * 6 * loose + gust * force * 5;
        way.copy(p);
        p.addScaledVector(side.subVectors(p, old[i]), 0.972).addScaledVector(push, h * h);
        old[i].copy(way);
      }
      for (let k = 0; k < 5; k++) {
        for (let i = 1; i < N; i++) {
          way.subVectors(pos[i], pos[i - 1]);
          const d = way.length() || 1e-4;
          way.multiplyScalar((d - LINK) / d);
          if (i === 1) pos[1].sub(way);
          else {
            pos[i].addScaledVector(way, -0.5);
            pos[i - 1].addScaledVector(way, 0.5);
          }
        }
        pos[0].copy(root);
      }
    }
    for (let i = 0; i < N; i++) {
      way.subVectors(pos[Math.min(i + 1, N - 1)], pos[Math.max(i - 1, 0)]).normalize();
      // Cut like paper: the strip turns over where it bends, and shows its other ink
      const bend = Math.sin(elapsed * 2.3 * (0.4 + wind.uWind.value * 2) - i * 0.8);
      eye.subVectors(camera.position, pos[i]).normalize();
      side.crossVectors(way, eye).normalize().multiplyScalar(WIDE * 0.5 * (i === 0 ? 0.7 : 1) * (0.72 + 0.28 * Math.abs(bend)));
      way.copy(pos[i]).addScaledVector(eye, i * 0.004);
      side.toArray(array, i * 6);
      for (let k = 0; k < 3; k++) {
        const s = array[i * 6 + k];
        array[i * 6 + k] = way.getComponent(k) - s;
        array[i * 6 + 3 + k] = way.getComponent(k) + s;
      }
      c.copy(i > N - 2 ? dark : bend > 0.55 && i > 1 ? pale : bend < -0.45 ? dark : ink).multiplyScalar(1 - wet * 0.32);
      c.toArray(shade, i * 6);
      c.multiplyScalar(0.86).toArray(shade, i * 6 + 3);
    }
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
  }
  return { update, mesh };
}
