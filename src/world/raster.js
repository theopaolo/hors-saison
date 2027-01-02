// A worker: opens a drawing, far from the thread that paints.
// alpha: 'premultiply' or 'none', and the picture goes back as it is. Without it, as pixels whose transparent parts have its average colour, otherwise mipmaps draw a dark halo.
// half: at half size, for a telephone.
onmessage = async ({ data: { id, url, alpha, half } }) => {
  const blob = await (await fetch(url)).blob();
  if (alpha) {
    const as = { premultiplyAlpha: alpha, colorSpaceConversion: 'none' };
    let picture = await createImageBitmap(blob, { ...as, imageOrientation: 'flipY' });
    if (half) {
      const full = picture;
      picture = await createImageBitmap(full, { ...as, resizeWidth: full.width >> 1, resizeHeight: full.height >> 1, resizeQuality: 'high' });
      full.close();
    }
    return postMessage({ id, picture }, [picture]);
  }
  const img = await createImageBitmap(blob);
  const h = Math.min(512, Math.max(img.height, 256)) >> (half ? 1 : 0);
  const w = Math.round((img.width / img.height) * h);
  const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
  if (half) ctx.imageSmoothingQuality = 'high';
  // Canvas rows run top-down and texture rows bottom-up
  ctx.setTransform(1, 0, 0, -1, 0, h);
  ctx.drawImage(img, 0, 0, w, h);
  img.close();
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
