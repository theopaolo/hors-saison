import * as THREE from 'three';
import { clamp, lerp } from '../world/noise.js';

const c = (hex) => new THREE.Color(hex);
const raw = (r, g, b) => new THREE.Color(r, g, b); // plain numbers for the final grade, not light
const sun = (x, y, z) => new THREE.Vector3(x, y, z).normalize();

// patches: contrast between sun and cloud shadow on the land. banks: how much of the far, middle and near clouds is painted. shade, light, family, unity: the grade in render/view.js.
const WEATHER_PRESETS = [
  {
    id: 'mist',
    zenith: c('#8fabb4'), horizon: c('#e6e9e4'), cloudDark: c('#a9bbbf'), cloudLight: c('#f6f1e2'),
    banks: new THREE.Vector3(0.35, 0.12, 0.3), curtain: 0, spill: 1, patches: 0.22,
    sunColor: c('#fff3dc'), sunDir: sun(-0.8, 0.17, -0.58), sunIntensity: 1.9, sunStrength: 0.62, shafts: 0.55,
    hemiSky: c('#cfdfe2'), hemiGround: c('#8b8a7c'), hemiIntensity: 1.5,
    fogDensity: 0.0024, haze: c('#a9c0c4'), mist: c('#dfe6e3'), mistDensity: 0.0078, mistHeight: 16,
    shade: raw(0.9, 0.99, 1.04), light: raw(1.02, 1.0, 0.97), family: raw(0.52, 0.62, 0.63), unity: 0.12, saturation: 1.18,
    rain: 0, wind: 0.2, waveAmp: 0.34, waterDeep: c('#27444a'), waterShallow: c('#6fa9a4'), darkness: 0.2, stars: 0,
  },
  {
    id: 'golden',
    zenith: c('#4d84a6'), horizon: c('#ece2cc'), cloudDark: c('#6b7a8b'), cloudLight: c('#fff1d8'),
    banks: new THREE.Vector3(1, 1, 0.4), curtain: 0, spill: 0.3, patches: 0.95,
    sunColor: c('#ffe6c4'), sunDir: sun(-0.78, 0.24, -0.58), sunIntensity: 2.8, sunStrength: 1, shafts: 1,
    hemiSky: c('#9dbccd'), hemiGround: c('#83706a'), hemiIntensity: 1.25,
    fogDensity: 0.00042, haze: c('#87a0b2'), mist: c('#ecdabb'), mistDensity: 0.0009, mistHeight: 9,
    shade: raw(0.92, 0.97, 1.08), light: raw(1.03, 1.0, 0.96), family: raw(0.52, 0.52, 0.5), unity: 0.08, saturation: 1.35,
    rain: 0, wind: 0.26, waveAmp: 0.38, waterDeep: c('#1b3b43'), waterShallow: c('#3b7776'), darkness: 0.05, stars: 0,
  },
  {
    id: 'rain',
    zenith: c('#6c7d88'), horizon: c('#b9c1c0'), cloudDark: c('#3a4854'), cloudLight: c('#a3b0b4'),
    banks: new THREE.Vector3(0.6, 0.35, 1), curtain: 1, spill: 0.75, patches: 0.3,
    sunColor: c('#dfe6e4'), sunDir: sun(-0.4, 0.48, -0.78), sunIntensity: 0.8, sunStrength: 0.08, shafts: 0.1,
    hemiSky: c('#adc0cb'), hemiGround: c('#6d706c'), hemiIntensity: 1.65,
    fogDensity: 0.0014, haze: c('#7b8e9b'), mist: c('#a9b5b7'), mistDensity: 0.0022, mistHeight: 22,
    shade: raw(0.86, 0.95, 1.1), light: raw(0.98, 1.0, 1.0), family: raw(0.38, 0.47, 0.54), unity: 0.12, saturation: 1.25,
    rain: 1, wind: 0.92, waveAmp: 1.05, waterDeep: c('#0c151f'), waterShallow: c('#2a474c'), darkness: 0.55, stars: 0,
  },
  {
    id: 'dusk',
    zenith: c('#2f4c66'), horizon: c('#dcbfa6'), cloudDark: c('#3d5068'), cloudLight: c('#e0b5a0'),
    banks: new THREE.Vector3(1, 0.3, 1), curtain: 0, spill: 0.4, patches: 0.7,
    sunColor: c('#ffcaa0'), sunDir: sun(-0.88, 0.09, -0.46), sunIntensity: 1.5, sunStrength: 0.85, shafts: 0.8,
    hemiSky: c('#6f94ae'), hemiGround: c('#47555d'), hemiIntensity: 1.8,
    fogDensity: 0.00055, haze: c('#5f7d96'), mist: c('#93a6ae'), mistDensity: 0.0016, mistHeight: 11,
    shade: raw(0.87, 0.97, 1.08), light: raw(1.04, 1.0, 0.96), family: raw(0.32, 0.42, 0.48), unity: 0.12, saturation: 1.35,
    rain: 0, wind: 0.48, waveAmp: 0.62, waterDeep: c('#172a30'), waterShallow: c('#336163'), darkness: 0.88, stars: 0.12,
  },
  {
    // The moon was full on 16 October 1997. On the evening of the 15th it comes up in the east, almost round.
    id: 'night', slow: 0.07,
    zenith: c('#10283a'), horizon: c('#4b6f7c'), cloudDark: c('#1c3140'), cloudLight: c('#9fb7bd'),
    banks: new THREE.Vector3(1, 0.42, 0.5), curtain: 0, spill: 0.3, patches: 0.6,
    sunColor: c('#d3e4e4'), sunDir: sun(0.82, 0.15, 0.36), sunIntensity: 1.15, sunStrength: 0.5, shafts: 0.25,
    hemiSky: c('#5f8ba0'), hemiGround: c('#2f4149'), hemiIntensity: 1.0,
    fogDensity: 0.0006, haze: c('#2f5061'), mist: c('#5d7d88'), mistDensity: 0.0016, mistHeight: 10,
    shade: raw(0.82, 0.98, 1.08), light: raw(0.98, 1.0, 1.02), family: raw(0.17, 0.31, 0.38), unity: 0.2, saturation: 1.2,
    rain: 0, wind: 0.22, waveAmp: 0.4, waterDeep: c('#081620'), waterShallow: c('#1f444c'), darkness: 1, stars: 1,
  },
];

// What the sky does by day, season after season. It goes round and round: nothing on the road is ever late.
const SKIES = {
  october: ['mist', 'golden', 'mist', 'golden', 'rain'], january: ['rain', 'mist', 'golden'], thursday: ['mist', 'golden'],
  april: ['golden', 'rain', 'golden', 'mist'], stay: ['golden'],
};
const DAY = 210; // seconds of road under one sky
const SHOWER = 25; // seconds from the first drop to the downpour, and back
const EVENING = 140; // seconds from the day to the dusk, and from the dusk to the night, eight times faster while you sit

export function createWeatherSystem(scene, sunLight, hemiLight, skyAndWater) {
  let targetIndex = 0;
  let autoCycleTimer = 0;
  let posed = null;
  let rested = false;
  let passing = false; // an evening that lasts as long as you stay where it fell, see world/wonders.js

  // The weather right now, on its way to the next preset
  const { id, slow, ...now } = WEATHER_PRESETS[0];
  const current = Object.fromEntries(Object.entries(now).map(([k, v]) => [k, v.clone ? v.clone() : v]));

  scene.fog = new THREE.FogExp2(current.horizon.getHex(), current.fogDensity);

  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const centre = new THREE.Vector3();

  let wet = 0; // water on the windscreen, 0 to 1

  // Straight to a weather, without the slow change. sunDir: for the cover, which may cheat with the light.
  function show(id, sunDir) {
    targetIndex = WEATHER_PRESETS.findIndex((w) => w.id === id);
    posed = sunDir && { ...WEATHER_PRESETS[targetIndex], sunDir };
    autoCycleTimer = 0;
    for (const [name, value] of Object.entries(current)) {
      const to = (posed || WEATHER_PRESETS[targetIndex])[name];
      if (value.copy) value.copy(to);
      else current[name] = to;
    }
  }

  // The slow change, to a weather you choose
  function toward(id) {
    posed = null;
    targetIndex = WEATHER_PRESETS.findIndex((w) => w.id === id);
    autoCycleTimer = 0;
  }

  const over = () => WEATHER_PRESETS[targetIndex].id; // the sky you are under
  let turn = 0; // which of the skies of the season comes next
  function nextSky(stage) {
    const skies = SKIES[stage];
    for (let i = 0; i < skies.length; i++) {
      const id = skies[turn++ % skies.length];
      if (id !== over()) return id;
    }
    return over();
  }

  // Evening comes to whoever sits down to look at it. Drive on through it and it becomes night, which stays until you sleep. By day the road only changes its light.
  function update(dt, carPos, cameraMode, _wipersMode, wiperSwipeTriggered, { stage = 'october', resting = false, evening = false } = {}) {
    const late = ['dusk', 'night'].includes(over());
    if (resting !== rested) [rested, autoCycleTimer] = [resting, 0]; // the sun waits for you to be sitting
    autoCycleTimer += dt;
    if (!posed && evening && !passing && !late && over() !== 'rain') {
      passing = true;
      toward('dusk');
    } else if (!evening && passing) {
      passing = false;
      if (over() === 'dusk') toward(nextSky(stage)); // sit through it and it has become a night like any other
    }
    if (!posed && resting && autoCycleTimer >= EVENING && over() !== 'night') toward(late ? 'night' : 'dusk');
    else if (!posed && !resting && !passing && autoCycleTimer >= DAY && over() !== 'night') toward(late ? 'night' : nextSky(stage));

    const tgt = posed || WEATHER_PRESETS[targetIndex];
    const k = clamp(dt * (tgt.slow || (passing ? 0.2 : 0.45)), 0, 1);
    // The sun does not run across the sky to become the moon: one goes out, then the other comes up
    const other = current.sunDir.dot(tgt.sunDir) < 0.3;

    for (const name in current) {
      const value = current[name];
      if (name === 'rain') {
        current.rain += clamp(tgt.rain - value, -dt / SHOWER, dt / SHOWER);
        continue;
      }
      if (other && (name === 'sunDir' || name === 'sunColor')) continue;
      if (other && (name === 'sunIntensity' || name === 'sunStrength' || name === 'shafts')) current[name] = lerp(value, 0, clamp(dt * 0.3, 0, 1));
      else if (value.lerp) value.lerp(tgt[name], k);
      else current[name] = lerp(value, tgt[name], k);
    }
    if (other && current.sunIntensity < 0.04) {
      current.sunDir.copy(tgt.sunDir);
      current.sunColor.copy(tgt.sunColor);
    }
    current.sunDir.normalize();

    // The fog object only switches the air on, render/air.js does the work
    scene.fog.color.copy(current.horizon);
    scene.fog.density = current.fogDensity;

    sunLight.color.copy(current.sunColor);
    sunLight.intensity = current.sunIntensity;
    // Move the shadow frame in whole texels, otherwise shadow edges crawl while driving
    const texel = (sunLight.shadow.camera.right * 2) / sunLight.shadow.mapSize.x;
    side.set(-current.sunDir.z, 0, current.sunDir.x).normalize();
    up.crossVectors(current.sunDir, side);
    centre.copy(carPos);
    centre.addScaledVector(side, Math.round(centre.dot(side) / texel) * texel - centre.dot(side));
    centre.addScaledVector(up, Math.round(centre.dot(up) / texel) * texel - centre.dot(up));
    sunLight.position.copy(centre).addScaledVector(current.sunDir, 150);
    sunLight.target.position.copy(centre);
    sunLight.target.updateMatrixWorld();

    hemiLight.color.copy(current.hemiSky);
    hemiLight.groundColor.copy(current.hemiGround);
    hemiLight.intensity = current.hemiIntensity;

    skyAndWater.dress(current);

    // Drops gather on the windscreen until the wipers come by
    if (cameraMode !== 'cockpit' || wiperSwipeTriggered) wet = 0;
    else wet = clamp(wet + dt * (current.rain * 0.55 - 0.08), 0, 1);
  }

  return {
    current,
    get passing() {
      return passing;
    },
    get wet() {
      return wet;
    },
    snapshot: () => ({ id: WEATHER_PRESETS[targetIndex].id, time: Math.floor(autoCycleTimer), passing }),
    restore(saved, fallback) {
      show(WEATHER_PRESETS.some(w => w.id === saved?.id) ? saved.id : fallback);
      autoCycleTimer = saved?.time || 0;
      passing = !!saved?.passing;
    },
    toward,
    show,
    morning: (stage) => show(nextSky(stage)),
    update,
  };
}
