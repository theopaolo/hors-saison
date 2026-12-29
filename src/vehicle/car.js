import * as THREE from 'three';
import { clamp, lerp } from '../world/noise.js';
import { artTexture } from '../world/paint.js';
import { createCabin, spring } from './cabin.js';
import { createExhaust, createVanModel } from './van.js';

const WIPER_REST = -1.38;

// The Lossay library van: how it drives. The body is in van.js, the inside in cabin.js.
export function createVan(scene, world, start) {
  const { root, body: bodyGroup, step, ladder, tarp, lamp, wheels, home, lining, headGlass, tailGlass, halo } = createVanModel();
  const cabin = createCabin(bodyGroup);
  let thermos;
  bodyGroup.traverse((o) => { if (o.material?.map === artTexture('van-thermos')) thermos = o; });
  const tip = spring(140, 8);
  const behind = [...home, halo, lamp]; // for whoever looks in from the road
  const exhaust = createExhaust(scene);

  // Two pools that overlap on the road. The lights stand higher than the lamps, so that they fall on the ground and not along it.
  const headlights = [-1, 1].map((s) => {
    const light = new THREE.SpotLight('#ffe3ab', 0, 60, Math.PI * 0.24, 1, 0.8);
    light.position.set(s * 0.66, 2.1, -2.3);
    light.target.position.set(s * 3, 0, -15);
    bodyGroup.add(light, light.target);
    return light;
  });
  // Somebody is home: the reading lamp spills out of the back windows
  const reading = new THREE.SpotLight('#ffa64d', 0, 13, 1.15, 1, 1.4);
  reading.position.set(0, 2.0, 2.3);
  reading.target.position.set(0, 0, 4.4);
  bodyGroup.add(reading, reading.target);

  // Spawn at Ferry Slipway facing along road direction!
  const startPos = start.position.clone();
  const startTang = new THREE.Vector3().subVectors(start.ahead, start.position).normalize();
  // Local -Z is forward, so yaw = atan2(-tang.x, -tang.z)
  const startYaw = Math.atan2(-startTang.x, -startTang.z);

  const state = {
    position: new THREE.Vector3(startPos.x, world.getTerrainHeight(startPos.x, startPos.z), startPos.z),
    yaw: startYaw,
    speed: 0, // m/s (forward positive)
    steerAngle: 0,
    suspPitch: 0,
    suspRoll: 0,
    wheelSpin: 0,
    onRoad: true,
    wipersMode: 0, // 0 = off, 1 = intermittent, 2 = fast
    wiperPhase: 0,
    wiperSwipeTriggered: false,
    headlights: false,
    windowOpen: false,
    braking: false,
    inCab: false,
    home: 1, // 0: no light in the back
    asleep: false,
  };

  root.position.copy(state.position);
  scene.add(root);

  const lean = spring(46, 7);
  const nod = spring(70, 9);
  const heave = spring(120, 8);
  const swing = spring(22, 0.9);
  let clock = 0;
  let running = false;
  let idle = 0;
  let cough = 0;
  let darkness = 0;
  let lived = 1;
  let held = false; // something was in the way a moment ago
  let flashLeft = 0;

  function headlightsAtRest() {
    headGlass.color.set(state.headlights ? '#fff3d2' : '#a9a89c');
    for (const light of headlights) light.intensity = state.headlights ? 30 : 0;
  }

  function flash() {
    flashLeft = 0.32;
    headGlass.color.setRGB(2, 1.9, 1.6);
    for (const light of headlights) light.intensity = 115;
  }

  function cycleWipers() {
    state.wipersMode = (state.wipersMode + 1) % 3;
  }

  // Wipers and lamps follow the weather. They only move when the weather changes, so what you set by hand stays.
  let wet = 0;
  function followWeather(rain, dark) {
    darkness = dark;
    const nowWet = rain > 0.55 ? 2 : rain > 0.12 ? 1 : 0;
    const nowDim = dark > 0.5 && !state.asleep;
    if (nowWet !== wet) state.wipersMode = wet = nowWet;
    if (nowDim !== state.headlights) {
      state.headlights = nowDim;
      if (!flashLeft) headlightsAtRest();
    }
  }

  function update(dt, input, sheepList, trafficPos = null) {
    if (flashLeft > 0) {
      flashLeft = Math.max(0, flashLeft - dt);
      if (!flashLeft) headlightsAtRest();
    }
    // Unhurried handling
    const maxForward = state.onRoad ? 15.8 : 10.5; // ~57 km/h on tarmac, ~38 km/h on moorland
    const maxReverse = -5.5;

    const throttle = input.y || 0;
    const steerInput = -(input.x || 0);

    state.braking = input.handbrake || (throttle < 0 && state.speed > 0.5);

    // Smooth steering wheel response
    const targetSteer = steerInput * 0.56;
    state.steerAngle = lerp(state.steerAngle, targetSteer, clamp(dt * 7.5, 0, 1));

    // Acceleration & natural coasting drag
    const pull = state.onRoad ? 6.4 : 4.6; // what the engine gives from a standstill. The faster it goes, the less is left.
    if (input.handbrake) {
      state.speed = lerp(state.speed, 0, clamp(dt * 5.2, 0, 1));
      if (Math.abs(state.speed) < 0.06) state.speed = 0;
    } else if (throttle > 0) {
      const over = throttle - state.speed / (maxForward * 1.04); // half a push goes half as fast
      state.speed += (over > 0 ? pull * over : over * 5) * dt;
    } else if (throttle < 0) {
      if (state.speed > 0.4) {
        state.speed += 13.5 * throttle * dt; // braking
      } else {
        state.speed += 4.8 * throttle * dt; // gentle reverse
      }
    } else {
      // Gentle Highland coasting resistance
      const drag = state.onRoad ? 0.65 : 1.75;
      state.speed *= Math.max(0, 1 - drag * dt);
      if (Math.abs(state.speed) < 0.03) state.speed = 0;
    }

    // Subtle slope gravity feel!
    const fwdX = -Math.sin(state.yaw);
    const fwdZ = -Math.cos(state.yaw);
    const rightX = Math.cos(state.yaw);
    const rightZ = -Math.sin(state.yaw);

    const hAhead = world.getTerrainHeight(state.position.x + fwdX * 1.8, state.position.z + fwdZ * 1.8);
    const hBehind = world.getTerrainHeight(state.position.x - fwdX * 1.8, state.position.z - fwdZ * 1.8);
    const grade = (hAhead - hBehind) / 3.6;
    Object.assign(state, { throttle, grade }); // the engine is heard working
    if (!input.handbrake) {
      state.speed -= clamp(grade * 7.5, -4, 4) * dt; // two tonnes of books, and always less than the engine pulls, or a steep field keeps the van
    }

    state.speed = clamp(state.speed, maxReverse, maxForward);

    // Turn vehicle proportionally to speed
    const speedFactor = clamp(Math.abs(state.speed) / 3.2, held ? 0.3 : 0, 1); // held between two stones, it still turns on the spot
    const dirSign = state.speed >= 0 ? 1 : -1;
    // Slightly gentler steering at higher speed so winding roads feel effortless
    const highSpeedDamp = lerp(1.0, 0.62, clamp(Math.abs(state.speed) / 16, 0, 1));
    state.yaw += state.steerAngle * 1.95 * speedFactor * highSpeedDamp * dirSign * dt;

    // Proposed movement
    const nextX = state.position.x + (-Math.sin(state.yaw)) * state.speed * dt;
    const nextZ = state.position.z + (-Math.cos(state.yaw)) * state.speed * dt;
    const nextH = world.getTerrainHeight(nextX, nextZ);
    const nextNorm = world.getTerrainNormal(nextX, nextZ);

    // Soft shoreline & steep cliff guardrails
    const tooWet = nextH < 1.35 && nextH < world.getTerrainHeight(state.position.x, state.position.z); // towards dry land is always allowed
    const tooSteep = nextNorm.y < 0.72;
    const outOfBounds = !world.inBounds(nextX, nextZ);

    // You cannot drive any closer, but you can always drive away: a sheep that comes up to the van does not pin it down
    const hits = (p, r) => {
      const d = Math.hypot(nextX - p.x, nextZ - p.z);
      return d < r && d < Math.hypot(state.position.x - p.x, state.position.z - p.z);
    };
    const closer = (s) => world.offSolid(s, nextX, nextZ) < world.offSolid(s, state.position.x, state.position.z);
    const solid = world.blockedBy(nextX, nextZ, 1, closer);
    const blocked = solid || sheepList.some((sh) => hits(sh, 2.25)) || (trafficPos && hits(trafficPos, 3.4));

    state.bump = !held && solid?.climb && Math.abs(state.speed) > 0.8 ? Math.min(1, Math.abs(state.speed) / 8) : 0;
    if (state.bump) {
      tip.v += Math.sign(state.speed) * state.bump * 2.4;
      nod.v -= Math.sign(state.speed) * state.bump * 0.32;
    }
    held = blocked || tooWet || tooSteep || outOfBounds;
    if (held) {
      state.speed *= -0.15;
    } else {
      state.position.x = nextX;
      state.position.z = nextZ;
    }

    // Road detection for drag & tire audio
    const rq = world.queryRoad(state.position.x, state.position.z);
    state.onRoad = rq.dist <= rq.width + 0.7;

    // Sample terrain at 4 wheel contact points for natural pitch & roll
    const hFL = world.getTerrainHeight(
      state.position.x + fwdX * 1.3 - rightX * 0.9,
      state.position.z + fwdZ * 1.3 - rightZ * 0.9
    );
    const hFR = world.getTerrainHeight(
      state.position.x + fwdX * 1.3 + rightX * 0.9,
      state.position.z + fwdZ * 1.3 + rightZ * 0.9
    );
    const hRL = world.getTerrainHeight(
      state.position.x - fwdX * 1.3 - rightX * 0.9,
      state.position.z - fwdZ * 1.3 - rightZ * 0.9
    );
    const hRR = world.getTerrainHeight(
      state.position.x - fwdX * 1.3 + rightX * 0.9,
      state.position.z - fwdZ * 1.3 + rightZ * 0.9
    );

    const before = state.position.y;
    const avgY = (hFL + hFR + hRL + hRR) * 0.25;
    state.position.y = lerp(state.position.y, avgY, clamp(dt * 16, 0, 1));

    const terrainPitch = Math.atan2(((hFL + hFR) * 0.5) - ((hRL + hRR) * 0.5), 2.6);
    const terrainRoll = Math.atan2(((hFL + hRL) * 0.5) - ((hFR + hRR) * 0.5), 1.8);

    // Tall body on soft springs: it leans out of bends, nods when braking, bobs on every rise
    const targetSuspRoll = -state.steerAngle * clamp(state.speed / 12, -1, 1) * 0.15;
    const targetSuspPitch = (state.braking ? -0.07 * clamp(Math.abs(state.speed) / 3, 0, 1) : throttle * 0.022) + Math.sin(state.wheelSpin * 2.1) * (state.onRoad ? 0.002 : 0.012);
    state.suspRoll = lean.step(targetSuspRoll, dt);
    state.suspPitch = nod.step(targetSuspPitch, dt);
    heave.v -= clamp(state.position.y - before, -0.12, 0.12) * 1.6;
    heave.step(Math.sin(state.wheelSpin * 1.6) * (state.onRoad ? 0.006 : 0.028) * clamp(Math.abs(state.speed) / 3, 0, 1), dt);

    root.position.copy(state.position);
    root.rotation.order = 'YXZ';
    root.rotation.set(terrainPitch, state.yaw, terrainRoll);

    // The engine turns over before it catches
    clock += dt;
    // Stop for a moment and it goes quiet: the wind, the water and the animals come up
    idle = Math.abs(state.speed) > 0.3 || throttle ? 0 : idle + dt;
    if (input.handbrake || idle > 4) running = false;
    else if (!running && !idle) {
      running = true;
      cough = 1.5;
    }
    state.running = running;
    cough = Math.max(0, cough - dt);
    const shake = (cough > 0 ? 0.011 * Math.abs(Math.sin(cough * 7)) : running ? 0.0011 : 0) * Math.sin(clock * 74);
    bodyGroup.rotation.set(state.suspPitch, 0, state.suspRoll + shake);
    bodyGroup.position.y = clamp(heave.x, -0.07, 0.07);
    exhaust.update(dt, clock, root, running, cough, throttle > 0 ? 1 : 0, scene.fog.color, Math.abs(state.speed));

    // What is only tied down rattles
    const jolt = clamp(Math.abs(heave.v) * 1.4 + Math.abs(state.speed) * (state.onRoad ? 0.012 : 0.05), 0, 0.6) + Math.abs(shake) * 20;
    state.jolt = jolt;
    const rattle = Math.sin(clock * 41) * Math.sin(clock * 13.7) * jolt;
    ladder.rotation.set(rattle * 0.012, rattle * 0.02 + state.suspRoll * 0.3, 0);
    ladder.position.y = 2.99 + Math.abs(rattle) * 0.03;
    tarp.scale.y = 1 + Math.sin(clock * 5.3) * 0.02 + Math.sin(clock * 23) * jolt * 0.1;
    lamp.rotation.z = swing.step(-state.suspRoll * 2.4 - state.steerAngle * state.speed * 0.012, dt);
    step.rotation.z = lerp(step.rotation.z, Math.abs(state.speed) > 0.6 ? -1.5 : 0, clamp(dt * 5, 0, 1));

    state.wheelSpin += (state.speed / 0.42) * dt;
    for (const w of wheels) {
      w.spin.rotation.x = -state.wheelSpin;
      if (w.front) w.steer.rotation.y = state.steerAngle * 0.72;
    }

    // Lamp light grows as the day goes
    const flicker = 1 + Math.sin(clock * 9) * Math.sin(clock * 3.1) * 0.03;
    lived = lerp(lived, state.home, clamp(dt * 4, 0, 1));
    reading.intensity = darkness * darkness * 26 * flicker * lived;
    for (const m of home) m.material.color.setScalar(lerp(0.16, 0.74 + darkness * 0.42, lived));
    halo.material.opacity = (0.06 + darkness * 0.5) * flicker * lived;
    tailGlass.color.set(state.braking && state.speed > 0.1 ? '#ff3a28' : state.headlights ? '#b92c22' : '#6e2420');

    cabin.sky.color.copy(scene.fog.color);
    cabin.update(dt, clock, state, darkness);
    if (thermos) thermos.rotation.x = tip.step(0, dt);
    state.inCab = false; // the camera says so every frame it is inside

    // Animate windshield wipers
    const { wipers } = cabin;
    state.wiperSwipeTriggered = false;
    if (state.wipersMode > 0) {
      const rate = state.wipersMode === 1 ? 0.55 : 1.35;
      const prevPhase = state.wiperPhase;
      state.wiperPhase = (state.wiperPhase + dt * rate) % 1;
      // Trigger wipe event once per sweep cycle for rain glass & soft rubber swish
      if (state.wipersMode === 1) {
        // Intermittent: active during first 45% of cycle, rests the other 55%
        const active = clamp(state.wiperPhase / 0.45, 0, 1);
        const sweep = Math.sin(active * Math.PI);
        const angle = lerp(WIPER_REST, 0.75, sweep);
        wipers.forEach((wp) => (wp.rotation.z = angle));
        if (prevPhase > 0.8 && state.wiperPhase < 0.2) state.wiperSwipeTriggered = true;
      } else {
        const sweep = Math.sin(state.wiperPhase * Math.PI);
        const angle = lerp(WIPER_REST, 0.78, sweep);
        wipers.forEach((wp) => (wp.rotation.z = angle));
        if (prevPhase > 0.8 && state.wiperPhase < 0.2) state.wiperSwipeTriggered = true;
      }
    } else {
      wipers.forEach((wp) => {
        wp.rotation.z = lerp(wp.rotation.z, WIPER_REST, clamp(dt * 6, 0, 1));
      });
    }
  }

  return {
    root,
    bodyGroup,
    state,
    cycleWipers,
    flash,
    followWeather,
    touchables: cabin.touchables,
    // From inside, the back of the van is a real room (room.js), and the picture of one is put away
    // back: you are in it, not at the wheel
    showRoom(on, back) {
      for (const mesh of behind) mesh.visible = !on;
      lining.visible = !back;
      cabin.showRoom(on, back);
    },
    update,
  };
}
