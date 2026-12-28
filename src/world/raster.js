// A worker: reads the pixels of a drawing and fills its transparent parts with its average colour, otherwise mipmaps draw a dark halo
onmessage = async ({ data: { id, url } }) => {
  const img = await createImageBitmap(await (await fetch(url)).blob());
  const h = Math.min(512, Math.max(img.height, 256));
  const w = Math.round((img.width / img.height) * h);
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  // Canvas rows run top-down and texture rows bottom-up
  ctx.setTransform(1, 0, 0, -1, 0, h);
  ctx.drawImage(img, 0, 0, w, h);
  const px = ctx.getImageData(0, 0, w, h).data;
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < px.length; i += 52) {
    if (px[i + 3] < 200) continue;
    for (let c = 0; c < 3; c++) sum[c] += px[i + c];
    n++;
  }
  const whole = new Uint32Array(px.buffer);
  const fill = ((sum[2] / (n || 1)) << 16) | ((sum[1] / (n || 1)) << 8) | (sum[0] / (n || 1));
  for (let i = 0; i < whole.length; i++) if (whole[i] >>> 24 <= 8) whole[i] = (whole[i] & 0xff000000) | fill;
  postMessage({ id, px, w, h }, [px.buffer]);
};
