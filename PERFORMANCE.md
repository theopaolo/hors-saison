# Performance: what is worth doing

Phones get the game again since 2 January 2027, in a lighter form: see [Phones](#phones).

Research and measurements from 29 December 2026. The game ran in frozen copies of the working tree.

The frame time goes into painting pixels. JavaScript, vertices and shadows are already cheap, so WebGPU, WASM and shadow caching would gain little here. Rendering the 3D scene at 75% and letting the last pass bring it back to full size cuts the time of the whole frame by about 30%. That part is done.

## Done

The scene is painted at 75% of the canvas, and the last pass enlarges it. Whole frame, before and after:

| Scene | Before | After |
|---|---|---|
| Driving on the moor | 7.5 ms | 5.2 ms |
| Walking on the moor | 9.3 ms | 6.3 ms |
| Walking on the shore | 9.3 to 10.3 ms | 6.6 ms |
| In the cab, rain | 7.8 ms | 5.2 ms |
| Kilmoran at night | 7.5 ms | 5.1 ms |

- The scene never starts below one pixel per CSS pixel. A screen with large pixels keeps all of them, and a tablet gets 80%.
- [pace.js](src/render/pace.js) feels the refresh rate while the game loads and aims for it. Above 60 Hz it gives up one step of pixels at most. If that is not enough, the pixels come back and each picture stays up longer, for a steady 60. At 60 Hz it eases off as `easeOff()` did, on the scene alone.
- Whatever is sized in pixels has to count in pixels of the canvas, or it changes with the scale. The lens blur, the crayon specks of the sky, the exhaust puffs and the far lamps now do.
- The half-size picture for the blur keeps its old size. When it shrank with the scene, the rim of the dashboard turned into steps.

`node --test tools/tests/pace.test.mjs` plays the pacing on imaginary machines from 30 to 144 Hz. I have not seen it on a real 120 Hz screen.

### Leaving out what cannot be seen

In ten scenes, 58 to 77% of the draw calls put no pixel on the screen. The game now makes 18 to 35% fewer calls and draws 22 to 38% fewer triangles, shadows included. Whole frame, on top of the change above, old and new measured in turns:

| Scene | Before | After |
|---|---|---|
| Driving on the moor | 5.3 ms | 4.7 ms |
| Walking on the moor | 6.3 ms | 5.8 ms |
| Walking on the shore | 6.8 ms | 5.8 ms |
| In the cab, rain | 5.3 ms | 4.8 ms |
| Kilmoran at night | 5.2 ms | 4.5 ms |
| West road, between the walls | 7.7 ms | 6.7 ms |
| Mean of ten scenes | 6.0 ms | 5.3 ms |

- [unseen.js](src/render/unseen.js) leaves out things behind a hill, from 120 m on, by walking the height map from the eye to the top of the thing. It also leaves out pebbles, marram and seaweed when no shore is near. It looks at a fifth of the things in each picture, and at all of them when the camera jumps.
- Animals, sheep and people were drawn from anywhere on the island, in the picture and in the shadow map. three now skips those outside the lens (`createCutout()` in [paint.js](src/world/paint.js)).
- Walls are cut into runs of 10 lengths, the two spruce woods are apart, and each ring of foam round a rock is tested on its own.
- A plant or a pebble outside the picture stops its vertex shader before it reads the land (`outside()` in [flora.js](src/world/flora.js)).
- The lens blur stops where no disc around is wide enough to count (`WIDEST` in [view.js](src/render/view.js)).
- JavaScript stays at about 1 ms: the search costs about 0.1 ms, a little more than the missing draw calls save there. The gain is on the graphics card.

I froze the game and compared the picture with and without all this. At 27 places on the road I first moved the camera 3 m, so that the last look was out of date. In the title, the seat, photo mode, both cut-scenes, a room and the back of the van, it stayed where it was. No pixel changed. `node --test tools/tests/unseen.test.mjs` covers the hill test.

I did not try a narrower field of view or a closer far plane, and I expect little from them: most of the time goes into pixels, and the lens fills the same number of them. Trimming the sea and the ground to the lens would save part of 0.06 ms and of 0.06 to 0.27 ms, which is what all their vertices cost.

## Phones

What stopped phones was memory. On a screen of 844 x 390 points the game put 879 MB of textures on the graphics card and kept 380 MB on the JavaScript side, for a picture 487 pixels high. Measured on 2 January 2027 in headless Helium on the M5, with the screen of a phone:

| | Before | After |
|---|---|---|
| Textures | 879 MB | 307 MB |
| JavaScript memory | 380 MB | 195 to 238 MB |
| Multisampled buffers | 42 MB | 87 MB, for a canvas of 1688 x 780 where it was 1055 x 487 |
| Triangles at the pier, shadows included | 1.80 million | 1.57 million |

`PHONE` in [paint.js](src/world/paint.js) is true on a touch screen whose short side is under 600 points. Tablets and computers keep everything. A phone gets:

- Drawings at half size. Three workers open them ([raster.js](src/world/raster.js)). The computer uses the same workers: its button is ready in 5.1 s where it took 5.8 s, and 4.3 s on the second visit where it took 5.5 s.
- No copy of a drawing once the card has it (`letGo()`). If Android takes the card back, the page reloads and the saved game goes on. I lost the context on purpose to check it.
- 60% of the grass, coarser bumps on the walls, simpler corners on boxes.
- Sixty pictures a second at most. When 67% of the pixels along each side is still too slow, it gets thirty, evenly spaced, with its pixels back ([pace.js](src/render/pace.js)).

The first version painted 439 rows with 2x multisampling. Theo played it on a real phone: it ran well, and the people looked a little pixelated. I compared one talk with Iain, enlarged, with one change at a time. Drawings at full size changed nothing you can see, outdoors or in a room, and would cost 234 MB. 4x multisampling removed the teeth along the clothes, and more pixels gave the faces back. So on foot, in a room or behind the camera a phone paints 585 rows with 4x multisampling, on a canvas of two pixels to a point.

That made the road lag on the phone, and nobody looks at a face from the wheel. In the van the game keeps the first setting (`travelling()` in [main.js](src/main.js)), and [pace.js](src/render/pace.js) judges the two apart, so a slow road does not blur the people. On the M5 a picture of the road takes 2.1 to 3.0 ms where it took 4.5 to 5.5. The change itself takes about one picture and builds no shader.

Loading the rooms or the people later would not help the road: hiding them all there gave 3.02 ms against 3.00. It would save memory, and the time of the first load.

Driving with the processor slowed six times, the middle frame took 17 ms of JavaScript and the game showed 53 pictures a second. The time is spread over the whole frame, and the biggest function takes 0.14 ms of the 2 ms an M5 needs. A phone that slow should settle at thirty.

[sw.js](src/sw.js) keeps every file it has loaded, and the game starts without a network. Once the game is installed, it fetches the rest, 28 MB in all.

To try it on an Android phone over USB, run `npm run build`, `npm run preview` and `adb reverse tcp:4173 tcp:4173`, then open `localhost:4173` in Chrome on the phone. Chrome treats that address as safe, so the game can be installed from it.

## What the game cost before

MacBook Pro M5, headless Helium (Chromium 159), three 0.172, window 1512 x 982, picture 2268 x 1473. Times are for a whole frame, graphics card included, with no frame limit.

| Measure | Driving on the moor | Walking |
|---|---|---|
| Whole frame | 7.6 to 8.0 ms | 9.0 to 9.6 ms |
| 3D scene alone | 5.9 ms | 7.6 ms |
| Scene at half width and height | 2.3 ms | 3.1 ms |
| Scene at 2% (vertices and draw calls only) | 1.3 ms | 1.8 ms |
| 4x multisampling | 1.7 ms | 2.1 ms |
| All the grass | 1.1 ms | 1.0 ms |
| Lens blur | 0.9 ms | 0.9 ms |
| Drawing the shadow map | 0.15 ms or less | too small to measure |

- A 120 Hz screen leaves 8.3 ms per frame. Walking missed that on an M5, and `easeOff()` only reacted above 19 ms.
- JavaScript takes 2.1 ms per frame while driving. With the processor slowed six times it takes 7.8 ms, and the game still held 60 fps.
- A local production build is ready in 2.1 s: 473 requests, 6.7 MB. Two tasks block the page for about 0.5 s and 0.4 s near the end.
- The title screen uploads 410 poses, one per frame (`animate()` in [main.js](src/main.js)). At four bytes per pixel plus mipmaps that is about 358 MB. I calculated this from the file sizes.

## Do next

Medians of three runs, whole frame, measured before the change above:

| Change | Driving | Walking |
|---|---|---|
| As it was | 7.8 ms | 9.0 ms |
| Scene at 75% | 5.6 ms | 6.4 ms |
| 2x multisampling | 7.1 ms | 8.2 ms |
| `R11F_G11F_B10F` scene colour | 7.3 ms | 8.4 ms |
| Scene at 67%, with both of the above | 4.5 ms | 5.1 ms |

1. **Not worth it: the scene in `R11F_G11F_B10F`.** Worked out on 30 December 2026, not tried: the scene is kept in display values, where blue has only 5 bits of mantissa in this format. Between 0.5 and 1 its steps are 1/64, four levels of the screen, so a pale sky would show bands. The original advice: **Store the scene in `R11F_G11F_B10F`.** It takes 4 bytes per sample where half float takes 8, and it keeps values above 1 for the glow. Nothing in the game reads the scene's alpha. Look for banding in the night sky before keeping it.
2. **Try 2x multisampling.** Grass edges drop from five levels of coverage to three. The crayon grain hides most of it, but look at it in motion.
3. **Done on 2 January 2027: half-size drawings on phones.** See [Phones](#phones).
4. **Done on 30 December 2026: thirty pictures a second behind letters, books and the pause menu.** This is for heat and battery. `pace.js` does not judge the machine meanwhile.

## Do later, or only if a tablet asks for it

- **Tight outlines for plant cards.** Between 48% and 86% of each plant drawing is empty, and the card pays for it. Imagination gives the same advice: a circle in a square wastes 22% of its fragments, a twelve-sided shape 3% ([PowerVR guide](https://docs.imgtec.com/performance-guides/graphics-recommendations/html/topics/efficient-sprite-rendering.html)). Grass costs about 1 ms in all, so expect less than half of that back.
- **Lighter wall stones.** Each stone panel has 1,408 triangles, and some meshes hold 92 of them. Hiding them all saved 0.2 ms or less on the M5. A tablet may differ.
- **KTX2 textures.** They stay compressed on the card and upload faster, but the files are usually bigger than WebP ([Khronos guide](https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md)). Flat ink with clean outlines is also where block compression shows.

## Well-known tricks that do not pay here

- **Caching static shadows.** Insomniac scrolls a cached map ([SIGGRAPH 2012](https://advances.realtimerendering.com/s2012/insomniac/Acton-CSM_Scrolling(Siggraph2012).pdf)) and Cyberpunk 2077 spreads distant shadows over several frames ([SIGGRAPH 2021](https://history.siggraph.org/wp-content/uploads/2022/06/2021-Talks-Dybisz_Shadows-Optimizations-in-Cyberpunk-2077.pdf)). This game's shadow map costs 0.15 ms at most.
- **Opaque ground first.** Apple recommends opaque, then alpha-tested, then blended ([WWDC 2020](https://developer.apple.com/videos/play/wwdc2020/10632/)). Here that order is 0.5 ms slower driving and 1 ms slower walking. Keep the ground last ([island.js:508](src/world/island.js#L508)).
- **Culling plants in a compute shader.** Hiding every plant saves 0.4 ms of vertex and draw-call work. That is the most such culling could gain.
- **A fixed time step.** It keeps a physics simulation stable ([Fix Your Timestep](https://gafferongames.com/post/fix_your_timestep/)). The game has no physics engine and already caps its step at 50 ms.

## three.js: 0.172 to 0.188

r188 came out on 21 December 2026. I ran the game on it. The speed is the same within 3%, so upgrade for maintenance and not for frame rate. Three edits made it run:

- [island.js:596](src/world/island.js#L596): `texture2DCompare(map, uv, z)` becomes `texture(map, vec3(uv, z))`.
- [rocks.js:276](src/world/rocks.js#L276): `MultiplyBlending` now needs `premultipliedAlpha: true`.
- [main.js](src/main.js): `PCFSoftShadowMap` is deprecated. `PCFShadowMap` is soft now.

`Clock` is deprecated too, in favour of `Timer` ([migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide)). I did not compare the two versions picture by picture.

New since 0.172:

| Feature | Release | Renderer | Use here |
|---|---|---|---|
| Cascaded shadows, `SunLight` ([#34221](https://github.com/mrdoob/three.js/pull/34221)) | r186 | WebGL | Sharper shadows far away, at a cost |
| TSL materials in the old renderer ([#32851](https://github.com/mrdoob/three.js/pull/32851)) | r184 | WebGL | The way to port one material at a time |
| FSR 1 upscaling ([#33339](https://github.com/mrdoob/three.js/pull/33339)), temporal upscaling ([#33368](https://github.com/mrdoob/three.js/pull/33368)) | r184 | WebGPU | Would sharpen the enlarged scene, after a port |
| Transient multisampling targets ([#33977](https://github.com/mrdoob/three.js/pull/33977)) | r186 | WebGPU | Would cut multisampling memory traffic |
| Meshlets with GPU culling ([#35191](https://github.com/mrdoob/three.js/pull/35191)) | r187 | WebGPU | None, vertices are not the limit |
| Baked impostors ([#35803](https://github.com/mrdoob/three.js/pull/35803)) | r188 | WebGPU | None, the plants are cards already |

## WebGPU: not yet

- `WebGPURenderer` does not accept `ShaderMaterial` or `onBeforeCompile`. The game has 17 of the first and about as many of the second, in 25 files.
- The three.js manual still calls it experimental, and recommends `WebGLRenderer` for WebGL 2 applications ([manual](https://threejs.org/manual/en/webgpurenderer)).
- Its cost per object is higher. On an M1 Pro, three r187 holds 9,100 separately moving meshes at 60 fps on WebGL and 2,500 on WebGPU ([independent benchmark, one machine](https://github.com/endel/webgpu-webgl-benchmarks)).
- Chrome, Edge and Safari 26 have WebGPU, and so does Firefox on Windows and Apple Silicon. Firefox on Linux and Android does not have it on by default ([status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)).
- Safari can drop to a fraction of the screen's rate after a few slow frames. The fix is in a preview build ([STP 254](https://developer.apple.com/documentation/safari-technology-preview-release-notes/stp-release-254)), and I found no sign of it in stable Safari.

It wins where compute replaces processor work. PlayCanvas sorts splats 5.7 times faster with it at 35 million, and no faster at 1 million ([post](https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins/)). This game has no such work.

Look again when the manual drops "experimental" and Safari ships that fix. What would help here is transient targets, 16-bit shader arithmetic and temporal upscaling.

## WASM and workers: no

- In an August 2026 paper a particle loop ran 1.5 to 1.6 times faster in WASM on Chrome, and at 0.56 times the speed on Firefox. The complete frame got 14% slower on Chrome ([arXiv 2608.23609](https://arxiv.org/abs/2608.23609)).
- The same paper went from about 52 to 144 fps by moving the work to a worker. That helps when the main thread is full. Here it is busy for 2 ms in 16.7.
- WASM threads need two isolation headers from the host ([web.dev](https://web.dev/articles/coop-coep)).

Workers do open the drawings, since that waits for nothing else. Painting from a worker would save little: it is busy for 2 ms in 16.7 on the M5, and the talks, papers and menus are HTML that the game reads and writes as it goes.

WASM would make sense for a physics engine or a KTX2 decoder, if the game ever needs one.

## What I did not measure

- A real phone, a real tablet, an Intel or AMD graphics chip, Safari, Firefox. The M5 is fast and works in tiles, so the order of the list may change elsewhere. Test a phone, a tablet and a Windows laptop with integrated graphics before going further down the list.
- Firefox has no `WEBGL_multi_draw` ([source](https://github.com/mozilla-firefox/firefox/blob/main/dom/canvas/WebGLContextExtensions.cpp)). three then draws the rocks and their reflections one by one, 127 extra calls in the view I counted.
- Other programs were running. One run came out at twice the usual time and did not repeat, so I left it out.
