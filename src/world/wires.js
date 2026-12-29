import * as THREE from 'three';
import { AIR_GLSL } from '../render/air.js';
import { lin, wind } from './paint.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Wires are drawn as wide as they are, but not thinner than a pixel: past that they grow paler instead, so they never crawl.
// lines: { from, to, sag, thick (metres), swing (metres) }. sky: the uniforms of the sky.
export function createWires(lines, sky) {
  const [pos, way, rest, index] = [[], [], [], []];
  const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
  for (const { from, to, sag = 0, thick = 0.03, swing = 0 } of lines) {
    const n = sag > 0.2 ? 14 : 2;
    const at = (t, v) => v.lerpVectors(from, to, t).setY(from.y + (to.y - from.y) * t - 4 * sag * t * (1 - t));
    for (let i = 0; i <= n; i++) {
      at(i / n + 0.01, q).sub(at(i / n - 0.01, p));
      q.normalize();
      at(i / n, p);
      for (const side of [-1, 1]) {
        pos.push(p.x, p.y, p.z);
        way.push(q.x, q.y, q.z);
        rest.push(side, thick, calm ? 0 : swing * 4 * (i / n) * (1 - i / n));
      }
      const k = pos.length / 3 - 2;
      if (i) index.push(k - 2, k - 1, k, k, k - 1, k + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aWay', new THREE.Float32BufferAttribute(way, 3));
  geo.setAttribute('aRest', new THREE.Float32BufferAttribute(rest, 3)); // which edge, thickness, how far the wind takes it
  geo.setIndex(index);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...sky, ...wind },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 aWay, aRest;
      uniform float uFine, uTime, uWind; // uFine: a pixel, at one metre
      varying vec3 vRay, vWay;
      varying vec3 vEdge; // pixels from the middle, half its width in pixels, how much ink
      void main() {
        vec3 at = position + vec3(-aWay.z, 0.0, aWay.x) * sin(uTime * 1.1 + position.x * 0.05 + position.z * 0.07) * aRest.z * uWind;
        vec4 seen = viewMatrix * vec4(at, 1.0);
        vec3 along = mat3(viewMatrix) * aWay;
        vec2 on = normalize(seen.xy * along.z - along.xy * seen.z + 1e-5); // which way it runs on the screen
        float far = max(-seen.z, 0.1), pixel = uFine * far;
        float wide = aRest.y / pixel;
        vEdge = vec3(aRest.x * (max(wide, 1.2) * 0.5 + 1.0), max(wide, 1.2) * 0.5, pow(min(wide / 1.2, 1.0), 0.8) * smoothstep(620.0, 260.0, far) * smoothstep(3.0, 9.0, length(at - cameraPosition))); // one that passes right over the lens would strike the picture out
        seen.xy += vec2(-on.y, on.x) * vEdge.x * pixel;
        vRay = at - cameraPosition;
        vWay = aWay;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir, uSunColor;
      uniform float uSunStrength;
      varying vec3 vRay, vWay, vEdge;
      ${AIR_GLSL}
      void main() {
        // The sun runs along a wire for as long as the angle holds
        float h = dot(normalize(vWay), normalize(uSunDir - normalize(vRay)));
        float glint = pow(1.0 - h * h, 60.0) * uSunStrength;
        vec3 ink = mix(${lin('#23293a')} * (0.5 + uAir[1].rgb), uSunColor, glint * 0.85);
        gl_FragColor = vec4(hazed(ink, vRay), clamp(vEdge.y + 0.5 - abs(vEdge.x), 0.0, 1.0) * mix(vEdge.z, 1.0, glint * 0.3) * step(0.01, vEdge.z));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'wires';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// A window from far off: a dot that stays a few pixels wide, and goes out when you are near enough to see the window itself.
export function createLamps(points, sky) {
  const mat = new THREE.ShaderMaterial({
    uniforms: sky, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uFine;
      varying vec3 vRay;
      varying float vMuch;
      void main() {
        vec4 seen = viewMatrix * vec4(position, 1.0);
        vRay = position - cameraPosition;
        vMuch = smoothstep(130.0, 260.0, -seen.z);
        float rows = 2.0 / (uFine * projectionMatrix[1][1]), k = max(rows / 1473.0, 0.75); // drawn on a picture of 1473 rows
        gl_PointSize = clamp(1.6 / (uFine * -seen.z), 4.0 * k, 9.0 * k) * 2.0;
        gl_Position = projectionMatrix * seen;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vRay;
      varying float vMuch;
      ${AIR_GLSL}
      void main() {
        float off = length(gl_PointCoord - 0.5) * 2.0;
        float ink = smoothstep(0.55, 0.4, off) + 0.25 * smoothstep(1.0, 0.4, off);
        gl_FragColor = vec4(mix(${lin('#ffb347')}, hazed(${lin('#ffb347')}, vRay), 0.5), min(ink, 1.0) * vMuch);
        #include <colorspace_fragment>
      }`,
  });
  const lamps = new THREE.Points(new THREE.BufferGeometry().setFromPoints(points), mat);
  lamps.name = 'lamps';
  lamps.renderOrder = 3;
  return lamps;
}
