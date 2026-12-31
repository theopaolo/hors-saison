import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAND_GLSL } from './island.js';
import { CLOUD_GLSL, lin, paint, wind } from './paint.js';

// What people left out in the weather. One material, so that everything on the island is a single mesh.
// Pieces come from builders.js: made is what it is made of, how much shade has gathered there, metres above the ground, and a number of its own.
export const [PLAIN, WOOD, IRON, TURF, PEAT, FILM, STONE, ROPE, NET] = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const INK = /* glsl */ `
  int what = int(vMade.x + 0.5);
  float away = length(vViewPosition);
  vec3 face = normalize(vFace), ink = diffuseColor.rgb;
  float slowly = textureLod(uBrush, vM * 0.21 + vMade.w, 2.0).b, low = vMade.z;
  float up = smoothstep(0.35, 0.85, face.y), gloss = 0.0;
  if (what == ${WOOD}) {
    // Silver, with the grain running along it
    float vein = texture2D(uStrokes, vec2(max(vM.x, vM.y) * 0.21, min(vM.x, vM.y) * 0.9) + vMade.w).r - 0.5;
    ink *= 1.0 + vein * 0.7 * smoothstep(30.0, 8.0, away) + (slowly - 0.5) * 0.5;
  } else if (what == ${IRON}) {
    // Paint above, rust below, and a clean border between the two
    float eaten = smoothstep(0.0, 0.03, slowly * 0.8 + texture2D(uBrush, vM * 0.7 + vMade.w).b * 0.3 + rough * 0.05 - 0.46 - 0.2 * smoothstep(0.2, 1.5, low) - 0.2 * step(0.5, vMade.w));
    ink = mix(ink, mix(${lin('#4e2f2b')}, ${lin('#935438')}, smoothstep(0.42, 0.5, wash + (rough - 0.5) * 0.1)), eaten);
    gloss = (1.0 - eaten) * 0.12;
  } else if (what == ${TURF}) {
    // The ground itself goes on over the top. The same words as in island.js.
    vec2 p = vAt.xz;
    vec3 cover = texture2D(uCover, gridUv(p)).rgb, mid = texture2D(uBrush, mat2(0.8, 0.6, -0.6, 0.8) * p * 0.031).rgb, far = texture2D(uBrush, mat2(0.6, -0.8, 0.8, 0.6) * p * 0.0045).rgb;
    ink = turf(smoothstep(0.38, 0.52, cover.g + (mid.b - 0.5) * 0.5 + (far.b - 0.5) * 0.5), bleach(p), 0.45 + (far.b - 0.5) + (mid.b - 0.5) * 0.5, rough);
  } else if (what == ${PEAT}) {
    float cuts = texture2D(uStrokes, vec2(vM.x * 0.3, vM.y * 0.9)).r - 0.5;
    ink *= 1.0 + cuts * 0.8 + (slowly - 0.5) * 0.7;
    gloss = 0.03;
  } else if (what == ${STONE}) {
    ink = stoneInk(towards(face, uAir[2].xyz, vMade.w - 0.5), rough) * ink;
    ink = mix(ink, mix(${lin('#4c5a43')}, ${lin('#939a5c')}, smoothstep(0.35, 0.6, wash)), smoothstep(0.0, 0.03, slowly + face.y * 0.3 - 0.86) * 0.85);
  } else if (what == ${ROPE}) {
    // Three strands laid round each other
    float twist = fract(vM.x + vM.y * 2.0);
    ink *= mix(1.0, mix(0.5, 1.2, smoothstep(0.02, 0.5, twist) * smoothstep(1.0, 0.8, twist)), smoothstep(26.0, 8.0, away)) * (1.0 + (slowly - 0.5) * 0.4);
  } else if (what == ${NET}) {
    // Knotted twine, and the dark of the heap between the meshes
    vec2 q = vM * 7.0 + (slowly - 0.5) * 4.0;
    float mesh = min(abs(fract(q.x + q.y) - 0.5), abs(fract(q.x - q.y) - 0.5));
    float twine = smoothstep(0.13, 0.05, mesh);
    ink = mix(mix(ink * 0.4, ink * 1.3, twine), ink * 0.72, smoothstep(9.0, 26.0, away)) * (1.0 + (rough - 0.5) * 0.2);
  } else {
    ink *= 1.0 + (slowly - 0.5) * 0.3;
    if (what == ${FILM}) gloss = 0.14 + 0.5 * smoothstep(0.02, 0.0, abs(reflect(normalize(vAirRay), face).y - 0.55) - 0.09); // one hard light where a fold faces the sky
  }
  // Shade gathers in the corners, and damp climbs from the ground
  ink *= mix(vec3(1.0), vec3(0.42, 0.44, 0.58), clamp((vMade.y * 1.35 - rough) / 0.55 + 0.35, 0.0, 1.0) * min(1.0, vMade.y * 2.0));
  if (what != ${TURF}) ink *= mix(vec3(0.5, 0.53, 0.55), vec3(1.0), smoothstep(-0.05, 0.45, low + (rough - 0.5) * 0.25));
  // Rain darkens it, and the sky lies on what faces up
  ink *= mix(vec3(1.0), what == ${FILM} ? vec3(0.9) : vec3(0.56, 0.6, 0.66), uWet);
  vec3 sent = reflect(normalize(vAirRay), face);
  float graze = pow(1.0 - max(dot(face, normalize(-vAirRay)), 0.0), 3.0);
  totalEmissiveRadiance += mix(uAir[1].rgb, uAir[0].rgb, smoothstep(0.0, 0.5, sent.y)) * step(0.0, sent.y) * (gloss * (0.25 + graze) + uWet * up * (0.06 + 0.4 * graze));
  diffuseColor.rgb = ink * cloudShade(vAt.xz);`;

let mat;
function wornMat(land) {
  if (mat) return mat;
  mat = paint({ vertexColors: true }, { clouds: 0 }); // INK does it
  const brushed = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader) => {
    brushed(shader);
    Object.assign(shader.uniforms, wind, land);
    shader.vertexShader = `attribute vec4 made;\nvarying vec4 vMade; varying vec3 vAt, vFace; varying vec2 vM;\n${shader.vertexShader}`.replace('#include <fog_vertex>', /* glsl */ `#include <fog_vertex>
      mat4 here = modelMatrix;
      #ifdef USE_INSTANCING
        here = modelMatrix * instanceMatrix;
      #endif
      vMade = made; vM = uv; vAt = (here * vec4(position, 1.0)).xyz; vFace = mat3(here) * normal;`);
    shader.fragmentShader = `varying vec4 vMade; varying vec3 vAt, vFace; varying vec2 vM;\n${LAND_GLSL}\n${CLOUD_GLSL}\n${shader.fragmentShader.replace('uniform sampler2D uBrush, uStrokes; uniform float uWet;', '')}`
      .replace('#include <alphamap_fragment>', INK);
  };
  mat.customProgramCacheKey = () => 'worn';
  return mat;
}

export function wornMesh(parts, land) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), wornMat(land));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
