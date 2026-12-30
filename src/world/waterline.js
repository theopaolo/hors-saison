import * as THREE from 'three';
import { MARKS_GLSL, WAVES_GLSL } from './water.js';

// Whatever stands in the sea: the dark thing upside down under it, its foot going down into the deep, and rings of foam that breathe with the swell.
// Both lie on the surface, pulled a little towards the eye so that the waves do not swallow them.

const LAID = /* glsl */ `
  vec4 laid(vec2 p) {
    vec3 at = vec3(p.x, seaAt(p), p.y);
    vAt = at;
    return projectionMatrix * viewMatrix * vec4(cameraPosition + (at - cameraPosition) * 0.985, 1.0);
  }`;

// In still water a point h above the surface is seen where the line from the eye to its image, h below, goes through
const MIRROR_VERTEX = /* glsl */ `
  #include <common>
  #include <batching_pars_vertex>
  varying vec3 vAt;
  varying float vUp;
  ${WAVES_GLSL}
  ${LAID}
  void main() {
    #include <batching_vertex>
    vec3 p = (modelMatrix * batchingMatrix * vec4(position, 1.0)).xyz;
    float level = swellAt(p.xz), eye = max(cameraPosition.y - level, 0.5);
    vUp = max(p.y - level, 0.0);
    gl_Position = laid(cameraPosition.xz + (p.xz - cameraPosition.xz) * eye / (eye + vUp));
  }`;

const MIRROR_FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  varying float vUp;
  ${WAVES_GLSL}
  ${MARKS_GLSL}
  void main() {
    vec3 ray = vAt - cameraPosition;
    dx = dFdx(vAt.xz);
    dy = dFdy(vAt.xz);
    float oct = max(log2(sqrt(length(dx) * length(dy)) / 0.016), 0.0);
    // Whole at the foot, then in pieces, which are longer than they are high
    vec2 to = normalize(ray.xz);
    float bits = marks(vAt.xz, mat2(-to.y, to.x, to.x, to.y) * 0.09, vec2(0.0, uTime * 0.01), oct).r;
    float k = cut(bits + 0.3 - vUp * mix(0.035, 0.12, stormy())) * (0.35 + 0.6 * pow(1.0 - max(-ray.y / length(ray), 0.0), 3.0));
    vec3 ink = hazed(uAir[7].rgb * vec3(0.3, 0.36, 0.45), ray);
    gl_FragColor = vec4(mix(vec3(1.0), ink, k), 1.0);
    #include <colorspace_fragment>
  }`;

const RING_VERTEX = /* glsl */ `
  attribute vec4 band; // metres from the thing, metres along it, its size, how much it faces the wind
  varying vec3 vAt;
  varying vec4 vBand;
  ${WAVES_GLSL}
  ${LAID}
  void main() {
    vBand = band;
    gl_Position = laid(position.xz);
  }`;

const RING_FRAGMENT = /* glsl */ `
  varying vec3 vAt;
  varying vec4 vBand;
  ${WAVES_GLSL}
  ${MARKS_GLSL}
  void main() {
    vec3 ray = vAt - cameraPosition;
    vec2 p = vAt.xz;
    dx = dFdx(p);
    dy = dFdy(p);
    float pixel = sqrt(length(dx) * length(dy));
    float size = clamp(vBand.z * 0.16, 0.5, 2.0);
    float off = max(vBand.x, 0.0) / size;
    float rough = 1.0 + stormy();

    // Its foot, seen through more and more water
    lay(uAir[7].rgb * vec3(0.45, 0.5, 0.55), 0.75 * smoothstep(1.9, 0.0, off));

    // One thread that swells as the water climbs, and one that leaves and thins out. More of it on the side the wind comes from.
    float side = 0.45 + 0.55 * vBand.w;
    float beat = uTime * 0.11 + vBand.z * 3.7 + airNoise(p * 0.12) * 0.6;
    float breath = 0.5 + 0.5 * sin(beat * 6.2832);
    float want = side * mix(0.62, 0.95, breath) * smoothstep(mix(0.35, 1.1, breath) * rough + pixel / size, 0.0, off);
    float gone = fract(beat + 0.4);
    want = max(want, side * 0.6 * (1.0 - gone) * smoothstep(0.55, 0.0, abs(off - 0.4 - gone * 2.6 * rough)));
    float net = marks(p, mat2(0.17), vec2(sin(uTime * 0.2), cos(uTime * 0.17)) * 0.012, max(log2(pixel / 0.016), 0.0)).g;
    lay(seaFoam(0.75, 0.0, p), cut(net + want - 1.0) * step(0.01, want));
    if (page.a < 0.004) discard;

    gl_FragColor = vec4(hazed(page.rgb / page.a, ray), 1.0);
    #include <colorspace_fragment>
    gl_FragColor *= page.a;
  }`;

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
// The line round a set of points, turning always the same way
function around(points) {
  const sorted = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => list.reduce((out, p) => {
    while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
    return [...out, p];
  }, []).slice(0, -1);
  return [...half(sorted), ...half(sorted.reverse())];
}

export function createWaterline(scene, world, sea) {
  const rocks = scene.getObjectByName('rocks');
  const jetty = scene.getObjectByName('jetty');
  jetty.updateWorldMatrix(true, false);
  // Each shape once, and every place where it stands with its foot in the sea
  const shapes = new Map();
  for (let i = 0; i < rocks.instanceCount; i++) {
    const id = rocks.getGeometryIdAt(i);
    if (!shapes.has(id)) {
      const { vertexStart, vertexCount, indexStart, indexCount } = rocks.getGeometryRangeAt(id);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(rocks.geometry.attributes.position.array.slice(vertexStart * 3, (vertexStart + vertexCount) * 3), 3));
      geo.setIndex(Array.from(rocks.geometry.index.array.subarray(indexStart, indexStart + indexCount), (v) => v - vertexStart));
      shapes.set(id, { geo, at: [] });
    }
    const m = rocks.getMatrixAt(i, new THREE.Matrix4());
    if (world.getTerrainHeight(m.elements[12], m.elements[14]) < 0.1) shapes.get(id).at.push(m);
  }
  const deck = new THREE.BufferGeometry().setAttribute('position', jetty.geometry.attributes.position).setIndex(jetty.geometry.index || Array.from({ length: jetty.geometry.attributes.position.count }, (_, i) => i));
  shapes.set('jetty', { geo: deck, at: [jetty.matrixWorld] });

  const [standing, strips] = [[], []];
  for (const { geo, at } of shapes.values()) {
    const [{ array: xyz }, { array: tri }] = [geo.attributes.position, geo.index];
    for (const m of at) {
      // Where its sides go through the surface
      const e = m.elements;
      const [cut, v] = [[], new THREE.Vector3()];
      const ys = Float32Array.from({ length: xyz.length / 3 }, (_, i) => xyz[i * 3] * e[1] + xyz[i * 3 + 1] * e[5] + xyz[i * 3 + 2] * e[9] + e[13]);
      for (let i = 0; i < tri.length; i++) {
        const [a, b] = [tri[i], tri[i % 3 === 2 ? i - 2 : i + 1]];
        if (ys[a] < 0 === ys[b] < 0) continue;
        v.fromArray(xyz, a * 3).lerp(new THREE.Vector3().fromArray(xyz, b * 3), ys[a] / (ys[a] - ys[b])).applyMatrix4(m);
        cut.push([v.x, v.z]);
      }
      if (cut.length < 6) continue;
      standing.push([geo, m]);
      const [pos, band, index] = [[], [], []];
      const hull = around(cut);
      const [cx, cz] = [0, 1].map((k) => hull.reduce((sum, p) => sum + p[k], 0) / hull.length);
      const size = Math.max(...hull.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
      // A strip all round it, in steps of a few metres, each corner turned in a fan
      let along = 0;
      const REACH = [-0.7, 0, 0.4, 1, 2, 4].map((r) => r * THREE.MathUtils.clamp(size * 0.16, 0.5, 2) * 1.6);
      const row = (x, z, nx, nz) => {
        const start = pos.length / 3;
        for (const r of REACH) {
          pos.push(x + nx * r, 0, z + nz * r);
          band.push(r, along, size, THREE.MathUtils.clamp(0.5 - (nx * 0.62 + nz * 0.785) * 0.7, 0, 1));
        }
        return start;
      };
      const join = (a, b) => REACH.slice(1).forEach((_, k) => index.push(a + k, a + k + 1, b + k + 1, a + k, b + k + 1, b + k));
      let [first, last] = [null, null];
      hull.forEach((p, i) => {
        const [from, to] = [hull.at(i - 1), hull[(i + 1) % hull.length]];
        const normal = (a, b) => [b[1] - a[1], a[0] - b[0]].map((c) => c / Math.hypot(b[0] - a[0], b[1] - a[1]));
        const [n0, n1] = [normal(from, p), normal(p, to)];
        for (const k of [0, 0.5, 1]) {
          const n = [n0[0] + (n1[0] - n0[0]) * k, n0[1] + (n1[1] - n0[1]) * k];
          const l = Math.hypot(...n) || 1;
          const now = row(p[0], p[1], n[0] / l, n[1] / l);
          if (last !== null) join(last, now);
          first ??= now;
          last = now;
        }
        const length = Math.hypot(to[0] - p[0], to[1] - p[1]);
        for (let d = 3; d < length - 1; d += 3) {
          along += 3;
          const now = row(p[0] + ((to[0] - p[0]) * d) / length, p[1] + ((to[1] - p[1]) * d) / length, ...n1);
          join(last, now);
          last = now;
        }
      });
      join(last, first);
      const strip = new THREE.BufferGeometry();
      strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      strip.setAttribute('band', new THREE.Float32BufferAttribute(band, 4));
      strips.push(strip.setIndex(index));
    }
  }

  // After the water, before the sky
  const lying = { uniforms: sea, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending };
  const used = [...new Set(standing.map(([geo]) => geo))];
  const sum = (count) => used.reduce((n, geo) => n + count(geo), 0);
  // The darker of the two wins, so sides that overlap make one flat shape
  const mirror = new THREE.BatchedMesh(standing.length, sum((g) => g.attributes.position.count), sum((g) => g.index.count), new THREE.ShaderMaterial({ ...lying, vertexShader: MIRROR_VERTEX, fragmentShader: MIRROR_FRAGMENT, blendEquation: THREE.MinEquation }));
  const ids = new Map(used.map((geo) => [geo, mirror.addGeometry(geo)]));
  for (const [geo, m] of standing) mirror.setMatrixAt(mirror.addInstance(ids.get(geo)), m);
  mirror.colorTexture = null; // see rocks.js
  mirror.renderOrder = 1.6;

  // One batch too, so that only the rings in view are drawn. They are where they should be already.
  const rings = new THREE.BatchedMesh(strips.length, strips.reduce((n, g) => n + g.attributes.position.count, 0), strips.reduce((n, g) => n + g.index.count, 0), new THREE.ShaderMaterial({ ...lying, vertexShader: RING_VERTEX, fragmentShader: RING_FRAGMENT, blendSrc: THREE.OneFactor }));
  for (const strip of strips) rings.addInstance(rings.addGeometry(strip));
  rings.colorTexture = null;
  rings.renderOrder = 1.7;
  for (const mesh of [mirror, rings]) {
    mesh.frustumCulled = false; // each one is tested on its own
    mesh.sortObjects = false;
    scene.add(mesh);
  }
}
