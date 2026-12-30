import * as THREE from 'three';

// The air between the lens and things. It takes the place of three's fog, so every material breathes it without being told.
// Eight vec4: horizon + haze density, cool haze + mist density, sun direction + strength, sun colour + seconds, mist colour + thickness, drift x, drift z, mist floor,
// then the sea: its ink in the shallows + height of the waves, its ink in the deep + how much the foam glows.
// A typed array is passed by reference to each material, so writing here is enough.
export const air = { uAir: { value: new Float32Array(32) } };

export const AIR_GLSL = /* glsl */ `
  uniform vec4 uAir[8];
  float airHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
  float airNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(airHash(i), airHash(i + vec2(1, 0)), f.x), mix(airHash(i + vec2(0, 1)), airHash(i + vec2(1, 1)), f.x), f.y);
  }
  // Mist lies on the lowest ground around. Its density falls off with height, summed along the whole ray.
  float mistAlong(vec3 ray, float d) {
    float thick = uAir[4].w;
    vec2 far = cameraPosition.xz + ray.xz * min(1.0, 900.0 / d) - uAir[5].xy;
    vec2 near = cameraPosition.xz + ray.xz * min(0.45, 220.0 / d) - uAir[5].xy * 1.3;
    float banks = airNoise(far * vec2(0.0045, 0.0075)) * 0.65 + airNoise(near * 0.017 + 7.0) * 0.35;
    banks = mix(banks, 0.55, smoothstep(300.0, 1000.0, d));
    float a = max(cameraPosition.y - uAir[5].z, 0.0) / thick;
    float b = max(cameraPosition.y + ray.y - uAir[5].z, 0.0) / thick;
    float sum = abs(b - a) < 0.01 ? exp(-a) : (exp(-a) - exp(-b)) / (b - a);
    return 1.0 - exp(-uAir[1].w * d * sum * smoothstep(0.22, 0.8, banks) * 2.0);
  }
  // What is left when everything else has faded: warm under the sun, cool on the other side. The sky meets the sea in the same colour.
  vec3 farAir(vec3 dir) {
    float side = dot(normalize(dir.xz + 1e-4), normalize(uAir[2].xz)) * 0.5 + 0.5;
    vec3 pale = mix(mix(uAir[1].rgb, uAir[0].rgb, 0.45), uAir[0].rgb, smoothstep(0.0, 0.7, side));
    return mix(pale, uAir[3].rgb, pow(side, 4.0) * 0.28 * uAir[2].w);
  }
  // The long swell, under every other wave of the sea
  float swellAt(vec2 p) {
    float t = uAir[3].w;
    return (sin(p.x * 0.042 + t * 1.12 + p.y * 0.022) * 0.55 + cos(p.y * 0.058 - t * 0.9 + p.x * 0.018) * 0.38) * uAir[6].w * 0.22;
  }
  // Ink of the sea by depth: teal, petrol, navy
  vec3 seaInk(float deep) { return mix(uAir[6].rgb, uAir[7].rgb, smoothstep(0.0, 7.0, deep)); }
  // Foam where it breaks, white in the sun and grey without
  vec3 foamInk(float sun) { return mix(uAir[0].rgb * 0.62, mix(vec3(0.84, 0.87, 0.85), uAir[3].rgb, 0.2) * smoothstep(-0.12, 0.2, uAir[2].y), clamp(sun * uAir[2].w + 0.12, 0.0, 1.0)); }
  // Mareel: on a dark night the foam of the shallows burns blue. uAir[7].w: how much, see world/wonders.js
  vec3 seaFoam(float sun, float deep, vec2 p) {
    if (uAir[7].w < 0.01) return foamInk(sun);
    float live = smoothstep(0.3, 0.72, airNoise(p * 0.13 + uAir[3].w * vec2(0.11, -0.07)));
    return mix(foamInk(sun), mix(vec3(0.03, 0.2, 0.34), vec3(0.05, 0.6, 1.1), live), uAir[7].w * smoothstep(5.0, 1.0, deep));
  }
  // Whatever lies below the surface is seen through that much water, red going first
  vec3 throughSea(vec3 c, vec3 ray) {
    vec3 at = cameraPosition + ray;
    if (at.y > 0.6) return c;
    float deep = swellAt(at.xz) - at.y;
    if (deep <= 0.0) return c;
    float up = ray.y / length(ray);
    float murk = smoothstep(0.55, 1.05, uAir[6].w); // a rough sea is not as clear
    float way = deep * (1.0 + 1.2 * murk) * (1.0 + 1.0 / sqrt(1.0 - (1.0 - up * up) * 0.56)); // down from the sky, then bent on its way to the eye
    return c * exp(-way * mix(vec3(0.8, 0.27, 0.13), vec3(0.8, 0.45, 0.4), murk)) + seaInk(deep) * (1.0 - exp(-way * mix(0.2, 0.5, murk)));
  }
  vec3 hazed(vec3 c, vec3 ray) {
    float d = length(ray);
    vec3 dir = ray / d;
    float sun = pow(max(dot(dir, uAir[2].xyz), 0.0), 5.0) * uAir[2].w;
    // Red goes first: hills turn blue before they turn pale
    float x = d * uAir[0].w * exp(-max(cameraPosition.y + ray.y, 0.0) * 0.0021); // clearer air higher up
    vec3 gone = 1.0 - exp(-x * x * vec3(1.3, 1.0, 0.82) - x * 0.12);
    c = mix(c, mix(uAir[1].rgb, farAir(dir), smoothstep(0.1, 1.0, gone.g) * 0.72), gone * 0.94);
    return mix(c, mix(uAir[4].rgb, uAir[3].rgb, sun * 0.45), mistAlong(ray, d));
  }
  vec3 throughAir(vec3 c, vec3 ray) { return hazed(throughSea(c, ray), ray); }`;

THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vAirRay;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\n vAirRay = mvPosition.xyz * mat3(viewMatrix);\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG\n varying vec3 vAirRay;\n${AIR_GLSL}\n#endif`;
// In light, before the picture is turned into display values, like the sky and the sea
THREE.ShaderChunk.fog_fragment = '';
THREE.ShaderChunk.opaque_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = throughAir(gl_FragColor.rgb, vAirRay);\n#endif';
for (const lib of Object.values(THREE.ShaderLib)) if (lib.uniforms.fogColor) lib.uniforms.uAir = air.uAir;
