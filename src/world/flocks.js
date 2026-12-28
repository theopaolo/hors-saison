import * as THREE from 'three';
import { calm } from './acting.js';
import { artTexture, wind } from './paint.js';
import { air, AIR_GLSL } from '../render/air.js';

// Birds that are only ever far away. Each flock is one mesh of small cards, four drawings of a wing beat on one strip, moved by the graphics card.
function flock(name, slots, size, body, uniforms) {
  const geo = new THREE.InstancedBufferGeometry();
  const card = new THREE.PlaneGeometry(1, 1);
  geo.index = card.index;
  for (const k of ['position', 'uv']) geo.setAttribute(k, card.attributes[k]);
  geo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(new Float32Array(slots.flat()), 4));
  geo.instanceCount = slots.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air, ...uniforms, uTime: wind.uTime, uMap: { value: artTexture(name) }, uSize: { value: size } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec4 aSlot;
      uniform float uTime, uSize;
      varying vec2 vAt;
      varying vec3 vHere;
      varying float vPale;
      ${body}
      void main() {
        vec3 at, go; // where it is, and where it goes
        float drawing;
        fly(at, go, drawing);
        vec3 right = vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]);
        float left = dot(go, right) < 0.0 ? -1.0 : 1.0;
        vAt = vec2((drawing + 0.5 + position.x * left) * 0.25, uv.y);
        // It leans the way it climbs
        float lean = clamp(go.y / max(length(go.xz), 0.1), -0.5, 0.5) * left;
        vHere = at + (right * (position.x * 1.3333 - position.y * lean) + vec3(0.0, position.y + position.x * lean, 0.0)) * uSize;
        gl_Position = projectionMatrix * viewMatrix * vec4(vHere, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      varying vec2 vAt;
      varying vec3 vHere;
      varying float vPale;
      ${AIR_GLSL}
      void main() {
        vec4 paint = texture2D(uMap, vAt);
        if (paint.a < 0.05) discard;
        gl_FragColor = vec4(throughAir(paint.rgb * mix(uAir[1].rgb * 0.7 + 0.12, uAir[3].rgb * uAir[2].w * 0.35 + uAir[0].rgb * 0.75, vPale), vHere - cameraPosition), paint.a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.name = name;
  return mesh;
}

// Small waders over the shore. They all follow one line, each a little later than the one before, so a turn runs through them,
// and whoever banks away from you shows a white belly.
const WADERS = /* glsl */ `
  uniform vec4 uHome; // x, y, z, and how far along the shore they go
  uniform vec2 uShoreway;
  vec3 lineAt(float t) {
    float along = sin(t * 0.21) * 0.8 + sin(t * 0.093 + 1.7) * 0.5, off = sin(t * 0.47) * 13.0 + sin(t * 0.83 + 2.0) * 7.0;
    return uHome.xyz + vec3(uShoreway * along * uHome.w + vec2(-uShoreway.y, uShoreway.x) * off, 0.0).xzy + vec3(0.0, sin(t * 0.61) * 1.8 + sin(t * 0.37 + 1.0) * 2.4, 0.0);
  }
  void fly(out vec3 at, out vec3 go, out float drawing) {
    float t = uTime - aSlot.w * 0.55;
    vec3 before = lineAt(t - 0.35), here = lineAt(t), after = lineAt(t + 0.35);
    go = after - before;
    vec3 turn = after + before - 2.0 * here;
    // The flock breathes: it is a long ribbon in a straight line, and a ball in a turn
    float tight = mix(1.25, 0.6, smoothstep(0.1, 0.9, length(turn.xz)));
    at = here + aSlot.xyz * tight + 0.25 * sin(uTime * vec3(2.1, 2.7, 1.9) + aSlot.w * 40.0);
    vPale = smoothstep(0.02, 0.22, dot(turn.xz, normalize(at.xz - cameraPosition.xz)));
    drawing = (vPale > 0.5 ? 2.0 : 0.0) + step(0.5, fract(uTime * 5.5 + aSlot.w * 7.0));
  }`;

// Geese on their way somewhere better, very high, in one long uneven V
const GEESE = /* glsl */ `
  uniform vec3 uLead;
  uniform vec2 uWay;
  void fly(out vec3 at, out vec3 go, out float drawing) {
    go = vec3(uWay.x, 0.0, uWay.y);
    float own = sin(uTime * 0.5 + aSlot.w * 9.0) * 0.5;
    at = uLead - go * (aSlot.x + own) + vec3(-uWay.y, 0.0, uWay.x) * (aSlot.y + own * 0.6) + vec3(0.0, aSlot.z + sin(uTime * 0.7 + aSlot.w * 20.0) * 0.5, 0.0);
    float beat = fract(uTime * 0.85 - abs(aSlot.y) * 0.045 + aSlot.w * 0.12); // the beat goes down the line
    drawing = floor(beat * 4.0);
    vPale = 0.35;
  }`;

// seat, gaze: where people sit down to look at the sea, and which way
export function createFlocks(scene, rand, seat, gaze) {
  const [hx, hz] = [seat.x + gaze.x * 105 + gaze.z * 34, seat.z + gaze.z * 105 - gaze.x * -34];
  const ball = () => {
    const [a, r, y] = [rand() * 6.28, Math.sqrt(rand()), rand() - 0.5];
    return [Math.cos(a) * r * 6, y * 2.6, Math.sin(a) * r * 6, rand()];
  };
  const waders = flock('vol-becasseaux', Array.from({ length: 54 }, ball), 0.62, WADERS, { uHome: { value: new THREE.Vector4(hx, 6, hz, 44) }, uShoreway: { value: new THREE.Vector2(-gaze.z, gaze.x).multiplyScalar(0.8).add(new THREE.Vector2(gaze.x, gaze.z).multiplyScalar(0.6)) } });
  const lead = { value: new THREE.Vector3() };
  const way = { value: new THREE.Vector2(1, 0) };
  // One arm is longer than the other, and somebody is always out of line
  const geese = flock('vol-oies', Array.from({ length: 15 }, (_, i) => {
    const [side, k] = i < 6 ? [-1, i + 1] : [1, i - 6];
    return [k * 2.7 + rand() * 0.7, side * k * 2.2 + rand() * 0.6, (rand() - 0.5) * 0.8, rand()];
  }), 3.2, GEESE, { uLead: lead, uWay: way });
  geese.visible = false;
  scene.add(waders, geese);

  let wait = 25; // seconds before the geese come over
  const right = new THREE.Vector3();
  return (dt, camera, light, darkness) => {
    waders.visible = !calm && darkness < 0.8 && Math.hypot(camera.position.x - hx, camera.position.z - hz) < 420;
    if (geese.visible) {
      lead.value.x += way.value.x * dt * 15;
      lead.value.z += way.value.y * dt * 15;
      geese.visible = (wait -= dt) > 0;
      if (!geese.visible) wait = 110 + rand() * 120;
      return;
    }
    // At golden hour, when the sun is out and low
    if (calm || light < 0.75 || darkness > 0.3 || (wait -= dt) > 0) return;
    // Across the view, a long way off, from one side to the other
    right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
    const side = rand() < 0.5 ? -1 : 1;
    const { position: eye } = camera;
    lead.value.set(eye.x + right.z * 330 - right.x * side * 300, Math.max(eye.y, 0) + 82, eye.z - right.x * 330 - right.z * side * 300);
    way.value.set(right.x * side + right.z * 0.12, right.z * side - right.x * 0.12).normalize();
    geese.visible = true;
    wait = 48;
  };
}
