"""The marks that lie on the sea: thin ripples, foam to be cut out, and the shapes of weed under it.

Run: uv run -q --with numpy --with scipy --with pillow tools/draw/water.py
Writes src/render/sea.webp. Every channel is a height, not a picture: the shader cuts it at a level of its choice, so a mark
grows, shrinks and tears without ever losing its clean edge.
"""
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

OUT = Path(__file__).parent.parent.parent / "src" / "render"
N = 1024
rng = np.random.default_rng(1998)


def noise(size, k=0):
    """Soft noise that repeats, between -1 and 1 or so."""
    n = gaussian_filter(np.random.default_rng(70 + k).normal(size=(N, N)), size, mode="wrap")
    return n / n.std() / 2


def even(f):
    """Spread the values evenly, so that a cut at 0.8 always keeps a fifth of the surface."""
    return (f.argsort(axis=None).argsort().reshape(f.shape) / f.size).astype(np.float32)


def cells(count, warp, k):
    """How far each point is from the border of its cell: 0 on the border, 1 in the middle of a big one."""
    pts = np.random.default_rng(k).random((count, 2)) * N
    tiles = np.concatenate([pts + (i * N, j * N) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    y, x = np.mgrid[0:N, 0:N].astype(float)
    at = np.stack([x + noise(26, k) * warp, y + noise(26, k + 1) * warp], -1).reshape(-1, 2)
    d = cKDTree(tiles).query(at, k=2)[0]
    return ((d[:, 1] - d[:, 0]).reshape(N, N) / (N / count**0.5)).clip(0, 1)


def foam():
    """A torn net: two sizes of holes, thick in places and gone in others."""
    big, small = cells(46, 34, 11), cells(300, 16, 21)
    # Holes get rounder as they close
    net = np.maximum(1 - big / 0.62, 0) ** 1.2 * 0.62 + np.maximum(1 - small / 0.7, 0) ** 1.1 * 0.34
    return even(gaussian_filter(net, 1.6, mode="wrap") + noise(60, 31) * 0.2 + noise(14, 32) * 0.05)


def lens(marks, sag):
    """Shapes pointed at both ends, highest in the middle: cut higher, they get shorter and thinner. marks: middle, length, angle, height, half width."""
    out = np.zeros((N, N), np.float32)
    y, x = np.mgrid[-26:27, -26:27]
    for cx, cy, run, a, peak, fat, touch in marks:
        bow = run * rng.uniform(-sag, sag)
        t = np.linspace(-1, 1, int(run / 1.5))
        u, v = t * run / 2, bow * (t * t - 0.5) + run * 0.02 * np.sin(t * 5 + cx)
        px, py = cx + u * np.cos(a) - v * np.sin(a), cy + u * np.sin(a) + v * np.cos(a)
        ix, iy = px.astype(int), py.astype(int)
        if not touch and out[iy % N, ix % N].any():
            continue
        mark = np.zeros_like(out)
        for k in range(len(t)):
            cone = peak * (1 - abs(t[k]) ** 1.6) - np.hypot(x - px[k] + ix[k], y - py[k] + iy[k]) / fat
            at = np.ix_((y[:, 0] + iy[k]) % N, (x[0] + ix[k]) % N)
            mark[at] = np.maximum(mark[at], cone)
        out = np.maximum(out, mark)
    return out


def ripples():
    """Above 0.4, long shallow arcs that do not touch. Below, short dabs for the sun, which close up as the cut goes down to 0."""
    arcs = lens([(*rng.uniform(0, N, 2), rng.uniform(80, 420), rng.normal(0, 0.3), rng.uniform(0.6, 1), rng.uniform(5, 9), False) for _ in range(230)], 0.14)
    dabs = lens([((i + rng.uniform(0.1, 0.9)) * N / 13, (j + rng.uniform(0.1, 0.9)) * N / 40, rng.uniform(60, 130), rng.normal(0, 0.08), rng.uniform(0.6, 1), rng.uniform(17, 24), True) for i in range(13) for j in range(40)], 0.05)
    return np.where(arcs > 0, 0.4 + 0.6 * arcs, 0.4 * even(dabs + noise(5, 61) * 0.02))


def weed():
    """Beds with a clean ragged side and a side that thins out."""
    clumps = 1 - cells(70, 60, 41)
    return even(noise(95, 51) + clumps * 0.35 + noise(9, 52) * 0.06)


if __name__ == "__main__":
    px = (np.dstack([ripples(), foam(), weed()]) * 255).round().astype(np.uint8)
    Image.fromarray(px).save(OUT / "sea.png")
    subprocess.run(["cwebp", "-quiet", "-q", "98", "-sharp_yuv", "-m", "6", OUT / "sea.png", "-o", OUT / "sea.webp"], check=True)
    (OUT / "sea.png").unlink()
    print("sea.webp", (OUT / "sea.webp").stat().st_size // 1024, "KB")
