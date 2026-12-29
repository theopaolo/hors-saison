import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUT, outside } from './flora.js';
import { LAND_GLSL } from './island.js';
import { seededRandom } from './noise.js';
import { CLOUD_GLSL, lin, paint, wind } from './paint.js';

// Loose stones on the flat shores, in the beds of the burns and along the tide lines of the sand. Like the plants of flora.js they live on a square
// that follows the camera, so a fixed number of them covers the island.
const SPAN = 44;

export function createPebbles(scene, world) {
  const rand = seededRandom(88);
  scene.add(stones(world, 1500, 0.045, 0.13, SPAN, rand), stones(world, 420, 0.13, 0.34, 70, rand));
}

function stones(world, count, least, most, span, rand) {
  // One stone, worn round, its underside cut off
  const one = mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal'));
  const p = one.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.84 + rand() * 0.26;
    p.setXYZ(i, p.getX(i) * k, Math.max(p.getY(i) * k, -0.3), p.getZ(i) * k);
  }
  const flat = one.toNonIndexed();
  flat.computeVertexNormals();
  const geo = new THREE.InstancedBufferGeometry();
  for (const name of ['position', 'normal']) geo.setAttribute(name, flat.attributes[name]);
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(count * 4).map(rand), 4));
  geo.instanceCount = count;

  const mat = paint({}, { brushed: false });
  mat.defines.CRAYON = '0.5';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wind, world.land);
    shader.vertexShader = `attribute vec4 aSeed;\nvarying vec3 vInk;\n${LAND_GLSL}\n${CLOUD_GLSL}\n${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', /* glsl */ `
        vec2 middle = cameraPosition.xz + normalize(-vec2(viewMatrix[0][2], viewMatrix[2][2]) + 1e-4) * ${(span * 0.3).toFixed(1)};
        vec2 cell = aSeed.xy * ${span.toFixed(1)};
        vec2 root = cell + floor((middle - cell) / ${span.toFixed(1)} + 0.5) * ${span.toFixed(1)};
        float far = distance(root, cameraPosition.xz), ground = landHeight(root), a = aSeed.z * 40.0;
        if (far > ${(span * 0.62).toFixed(1)} || ground > 2.3) { ${OUT} }
        ${outside(1)}
        vec4 lines = textureLod(uLines, linesUv(root), 0.0);
        vec3 cover = textureLod(uCover, gridUv(root), 0.0).rgb, mid = textureLod(uBrush, mat2(0.8, 0.6, -0.6, 0.8) * root * 0.031, 0.0).rgb;
        float slow = textureLod(uBrush, root.yx * 0.011, 4.0).b, level = landNormal(textureLod(uRelief, gridUv(root), 0.0)).y;
        // In the bars of strand() (island.js), and here and there on the sand below the tide lines
        float bar = mid.b * 0.42 + slow * 0.4 + 0.09 + 0.16 * smoothstep(1.2, 1.9, ground);
        float here = smoothstep(2.3, 1.9, ground) * smoothstep(0.88, 0.93, level) * mix(smoothstep(0.42, 0.54, bar), smoothstep(0.62, 0.7, mid.b) * 0.24 * smoothstep(1.7, 1.2, ground), smoothstep(0.3, 0.5, cover.b));
        here *= step(3.4, lines.x * 16.0) * step(-0.5, ground);
        float size = mix(${least.toFixed(3)}, ${most.toFixed(3)}, aSeed.w * aSeed.w) * step(fract(aSeed.z * 71.3), here) * smoothstep(${(span * 0.62).toFixed(1)}, ${(span * 0.5).toFixed(1)}, far);
        mat3 turned = mat3(cos(a), 0.0, -sin(a), 0.0, 1.0, 0.0, sin(a), 0.0, cos(a));
        vec3 shape = vec3(1.0, 0.42 + 0.3 * fract(a), 0.62 + 0.36 * fract(a * 3.7));
        vec3 objectNormal = turned * normalize(normal / shape);`)
      .replace('#include <begin_vertex>', /* glsl */ `
        vec3 transformed = turned * (position * shape) * size + vec3(root.x, ground + size * 0.1, root.y);
        float own = fract(aSeed.w * 91.7 + aSeed.x * 13.0), wet = smoothstep(1.0, 0.45, ground + (slow - 0.5) * 0.6);
        vInk = own < 0.36 ? ${lin('#8d959c')} : own < 0.58 ? ${lin('#bbb4a7')} : own < 0.76 ? ${lin('#6b7078')} : own < 0.88 ? ${lin('#a08079')} : ${lin('#e2dccc')};
        vInk *= mix(1.0, 0.66, max(wet, uWet * 0.8)) * cloudShade(root) * mix(0.72, 1.12, smoothstep(-0.1, 0.5, position.y));`);
    shader.fragmentShader = `varying vec3 vInk;\n${shader.fragmentShader}`.replace('#include <color_fragment>', 'diffuseColor.rgb = vInk;');
  };
  mat.customProgramCacheKey = () => `pebbles${span}`;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'galets';
  mesh.userData.shore = { under: 2.3, within: span * 0.62 };
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}
