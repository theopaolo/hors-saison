"""Everything that floats: clouds, puffs, seeds.

Run: uv run -q --with skia-python --with numpy --with pillow tools/draw/air.py [clouds puffs bits leaves]
Writes grey paintings to src/render/. The shaders mix the colours, so one painting does for every weather.
"""
import math
import sys
from pathlib import Path

import numpy as np
import skia
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

from brush import Canvas, noise, smooth

OUT = Path(__file__).parent.parent.parent / "src" / "render"
grey = lambda v: "#" + f"{int(max(0, min(1, v)) * 255):02x}" * 3


def over(top, under):
    """Alpha compositing of two float RGBA pictures, colours not multiplied."""
    a = top[..., 3:] + under[..., 3:] * (1 - top[..., 3:])
    rgb = (top[..., :3] * top[..., 3:] + under[..., :3] * under[..., 3:] * (1 - top[..., 3:])) / np.maximum(a, 1e-4)
    return np.concatenate([rgb, a], -1)


def straight(c):
    """Pixels of a canvas as 0..1 with straight alpha."""
    px = np.array(c.surface.makeImageSnapshot().convert(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType))
    return px.astype(np.float32) / 255


def seam(px, margin):
    """What runs off one side comes back on the other, so the strip closes into a ring."""
    w = px.shape[1] - 2 * margin
    mid = px[:, margin:margin + w].copy()
    mid[:, :margin] = over(px[:, margin + w:], mid[:, :margin])
    mid[:, w - margin:] = over(px[:, :margin], mid[:, w - margin:])
    return mid


def bleed(px, steps=5):
    """Paint under the transparent part, or filtering would draw a dark line round every shape."""
    rgb, a = px[..., :3].copy(), px[..., 3]
    acc, w = rgb * a[..., None], a.copy()
    for k in range(steps):
        r = 2 ** k
        for ax in (0, 1):
            acc = acc + np.roll(acc, r, ax) + np.roll(acc, -r, ax)
            w = w + np.roll(w, r, ax) + np.roll(w, -r, ax)
        m = np.maximum(w, 1e-6)
        acc, w = acc / 9, w / 9
    fill = np.where(w[..., None] > 1e-6, acc / np.maximum(w, 1e-6)[..., None], 0.6)
    return np.concatenate([np.where(a[..., None] > 0.02, rgb, fill), a[..., None]], -1)


def save(px, name, inks=False, **how):
    img = (np.clip(px, 0, 1) * 255).round().astype(np.uint8)
    if img.shape[-1] == 4 and not inks:
        img[..., :3] = img[..., :3].mean(-1, keepdims=True).round()
    Image.fromarray(img).save(OUT / name, **{"quality": 88, "method": 6, "exact": True, **how})
    print(name, (OUT / name).stat().st_size // 1024, "KB")


def scallop(cx, cy, rx, ry, rng, corner=0.45):
    """Outline of one mass of cloud, cut by hand: a many-sided middle, and on its shoulders a few lumps, one of them big, no two alike."""
    def cut(x, y, a, b):
        n = int(rng.integers(8, 13))
        t = (np.arange(n) + rng.uniform(-0.3, 0.3, n)) / n * math.tau
        k = rng.uniform(0.9, 1.08, n)
        path = skia.Path()
        path.addPoly([skia.Point(float(x + math.cos(q) * a * r), float(y + math.sin(q) * b * r)) for q, r in zip(t, k)], True)
        out = skia.Path()
        skia.Paint(PathEffect=skia.CornerPathEffect.Make(min(a, b) * corner)).getFillPath(path, out)
        return out
    path = cut(cx, cy, rx, ry)
    sizes = [rng.uniform(0.42, 0.62), *rng.uniform(0.12, 0.34, int(rng.integers(2, 6)))]
    for q in sizes:
        a = rng.uniform(-3.05, -0.1)
        path = skia.Op(path, cut(cx + math.cos(a) * rx * (1.02 - q * 0.5), cy + math.sin(a) * ry * (1.02 - q * 0.5), rx * q * rng.uniform(0.9, 1.5), ry * q * rng.uniform(0.7, 1.05)), skia.PathOp.kUnion_PathOp)
    return path


class Sky:
    """One strip. Two tones, for a sun on the left and a sun on the right, and how much is covered.
    M: room on both sides, folded back at the end so the strip closes into a ring.
    grain: laid here, or left to the shader, which knows how big a pixel is. Smooth fades also weigh four times less."""

    def __init__(self, seed, w=2048, h=512, M=500, grain=False):
        self.w, self.h, self.M, self.grain = w + 2 * M, h, M, grain
        self.rng = np.random.default_rng(seed)
        self.px = np.zeros((h, self.w, 4), np.float32)  # left, right, unused, alpha
        self.g = np.tile(noise(0.12, 0.36), (h // 512 + 1, self.w // 512 + 1))[:h, :self.w]
        self.yy, self.xx = np.mgrid[0:h, 0:self.w].astype(np.float32)

    def cover(self, k, box=None):
        """0 to 1 laid with a crayon: the middle of a fade is made of grain."""
        if not self.grain:
            return np.clip(k, 0, 1)
        x0, y0, x1, y1 = box or (0, 0, self.w, self.h)
        return np.clip((k - self.g[y0:y1, x0:x1]) / 0.8 + 0.5, 0, 1) * np.clip(k * 5, 0, 1) * np.clip(0.3 + k, 0, 1)

    def mass(self, px, path, body, light, reach, low=1e4):
        """A flat ink with a clean edge, light on the side of the sun, fading into the body in grain. Below low there is no light."""
        b = path.getBounds()
        x0, y0, x1, y1 = max(0, int(b.left()) - 2), max(0, int(b.top()) - 2), min(self.w, int(b.right()) + 3), min(self.h, int(b.bottom()) + 3)
        if x1 - x0 < 8 or y1 - y0 < 8:
            return
        s = skia.Surface(x1 - x0, y1 - y0)
        s.getCanvas().translate(-x0, -y0)
        s.getCanvas().drawPath(path, skia.Paint(AntiAlias=True))
        mask = s.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 3].astype(np.float32) / 255
        pad = np.pad(mask, 60)
        deep = distance_transform_edt(pad > 0.5)[60:-60, 60:-60]
        gy, gx = np.gradient(gaussian_filter(pad, reach * 0.4))
        size = np.hypot(gx, gy) + 1e-5
        gx, gy = (-gx / size)[60:-60, 60:-60], (-gy / size)[60:-60, 60:-60]
        near = np.clip(1 - deep / reach, 0, 1)
        out = px[y0:y1, x0:x1]
        ink = mask / np.maximum(mask + out[..., 3] * (1 - mask), 1e-4)  # nothing behind: the rim keeps its full tone
        for c, side in ((0, -0.7), (1, 0.7)):
            v = self.cover(np.clip(gx * side - gy * 0.72, 0, 1) * near ** 0.8 * np.clip(1 - (self.yy[y0:y1, x0:x1] - low) / reach, 0, 1), (x0, y0, x1, y1)) * light
            out[..., c] += ((body + (1 - body) * v) - out[..., c]) * ink
        out[..., 3] = np.maximum(out[..., 3], mask)

    def lay(self, px, x, base, w, h, melt, torn=0):
        """Puts a finished cloud on the strip. It gets darker towards its foot, which dissolves over melt pixels. torn: the side the wind takes away, -1 or 1."""
        px[..., :2] *= 1 - 0.3 * np.clip(1 - (base - self.yy) / (h * 0.8), 0, 1)[..., None]
        foot = base + np.interp(self.xx[0], np.linspace(0, self.w, 24), self.rng.normal(0, melt * 0.09, 24))
        k = np.clip((foot - self.yy) / melt, 0, 1)
        if torn:
            comb = gaussian_filter(self.rng.normal(size=(self.h, self.w)), (7, 60))
            k = np.minimum(k, np.clip((w * 0.52 - (self.xx - x) * torn) / (w * 0.42) + comb / comb.std() * 0.12, 0, 1))
        a, back = px[..., 3] * self.cover(k) ** 0.8, self.px
        behind = back[..., 3] * np.clip((0.6 - a) / 0.3, 0, 1)  # as soon as there is half a cloud in front, the one behind is gone
        self.px = np.concatenate([(px[..., :3] * a[..., None] + back[..., :3] * behind[..., None]) / np.maximum(a + behind, 1e-4)[..., None], (a + back[..., 3] * (1 - a))[..., None]], -1)

    def tower(self, x, base, w, h, body=0.5, melt=0.34, heads=5, torn=0):
        """A heap that leans: heads of all sizes, some pressed flat, and lower masses in their shade."""
        rng, px = self.rng, np.zeros_like(self.px)
        lean = -torn or rng.choice([-1, 1])
        at = np.sort(np.append(rng.uniform(-0.42, 0.42, heads - 1), 0.08 * lean))
        tops = [max(0.24, 1 - abs(a - 0.08 * lean) * rng.uniform(1.4, 2.4)) for a in at]
        for a, top in sorted(zip(at, tops), key=lambda q: -q[1]):
            r = h * (0.1 + 0.18 * top) * rng.uniform(0.8, 1.2)
            flat = rng.uniform(1.05, 1.7)
            cx, cy = x + a * w, base - max(h * top - r, r * 0.3)
            whole, y = scallop(cx, cy, r * flat, r, rng), cy + r * 0.7
            while y < base:  # below it the cloud widens in lumps too
                t = (y - cy) / (base - cy)
                whole = skia.Op(whole, scallop(cx + rng.uniform(-0.3, 0.3) * r, y, r * flat * (1 + 0.7 * t) * rng.uniform(0.85, 1.1), r * 0.85, rng), skia.PathOp.kUnion_PathOp)
                y += r * 0.8
            self.mass(px, whole, body * (0.9 + 0.16 * top), 1, r * rng.uniform(0.5, 0.75), cy + r * 0.5)
            for _ in range(int(rng.integers(1, 3))):  # a fold inside, rounded like the rest
                q = rng.uniform(0.4, 0.7)
                fold = scallop(cx + rng.uniform(-0.4, 0.4) * r * flat, cy + r * rng.uniform(0.3, 0.8), r * flat * q, r * q, rng)
                self.mass(px, skia.Op(fold, whole, skia.PathOp.kIntersect_PathOp), body * (0.86 + 0.14 * top), 0.3, r * q * 0.7, cy + r)
        for _ in range(heads):  # in the shade of the others
            r = h * rng.uniform(0.09, 0.2)
            self.mass(px, scallop(x + rng.uniform(-0.38, 0.38) * w, base - h * rng.uniform(0.08, 0.2), r * rng.uniform(1.5, 2.6), r, rng), body * 0.88, 0.4, r * 0.7)
        self.lay(px, x, base, w, h, h * melt, torn)

    def shelf(self, x, base, w, h, body=0.46, melt=0.6, light=0.75, lumps=5, torn=0):
        """A wide quiet layer: a clean back, pointed ends, its foot gone in grain."""
        rng, px = self.rng, np.zeros_like(self.px)
        peak, path = rng.uniform(0.3, 0.7), skia.Path()
        for i in range(lumps):
            t = (i + 0.5 + rng.normal(0, 0.12)) / lumps
            env = max(0.16, 1 - abs(t - peak) / max(peak, 1 - peak))
            rx, ry = w / lumps * rng.uniform(0.62, 0.95), h * (0.2 + 0.42 * env) * rng.uniform(0.85, 1.1)
            path = skia.Op(path, scallop(x + (t - 0.5) * w * 0.82, base - ry * 0.75, rx, ry, rng, 0.9), skia.PathOp.kUnion_PathOp)
        tail = smooth([(x - w * 0.6, base - h * 0.03), (x - w * 0.36, base - h * 0.2), (x, base - h * 0.26), (x + w * 0.38, base - h * 0.18), (x + w * 0.62, base - h * 0.05), (x + w * 0.3, base + h * 0.05), (x - w * 0.3, base + h * 0.05)])
        self.mass(px, skia.Op(path, tail, skia.PathOp.kUnion_PathOp), body, light, h * 0.34)
        self.lay(px, x, base, w, h, h * melt, torn)

    def done(self):
        px = seam(self.px, self.M)
        px[..., 2] = (px[..., 0] + px[..., 1]) / 2
        return px


def clouds():
    """Red: how lit a cloud is when the sun stands on its left. Green: on its right."""
    far = Sky(11)  # quiet layers and small distant heaps, smaller and closer together as they sink
    for x, y, w, h in ((300, 150, 1100, 62), (1450, 205, 1300, 70), (700, 268, 900, 44), (1900, 300, 760, 40), (1150, 345, 1200, 46), (250, 392, 800, 34), (1650, 425, 900, 30)):
        far.shelf(far.M + x, y, w, h, body=0.55)
    for x, y, w, h in ((640, 262, 330, 96), (1790, 382, 300, 84), (1120, 424, 220, 60)):
        far.tower(far.M + x, y, w, h, 0.55)

    mid = Sky(12)  # towers with room between them, no two of the same kind
    mid.shelf(mid.M + 1560, 250, 620, 70, body=0.52, torn=1)
    mid.tower(mid.M + 330, 430, 800, 330, heads=5, torn=-1)
    mid.tower(mid.M + 1180, 472, 1050, 440, heads=7, torn=1)
    mid.tower(mid.M + 1880, 462, 420, 150, heads=4)
    mid.shelf(mid.M + 800, 462, 900, 70, body=0.5)

    near = Sky(13)  # wide dark shelves above, long bars below
    for x, y, w, h, n, t in ((460, 190, 1300, 170, 6, 1), (1560, 262, 1350, 210, 6, -1), (700, 372, 1500, 105, 4, 0), (1750, 455, 1300, 90, 4, 1), (380, 480, 1000, 56, 3, 0)):
        near.shelf(near.M + x, y, w, h, melt=0.5, lumps=n, torn=t)

    save(bleed(np.concatenate([far.done(), mid.done(), near.done(), tails()])), "clouds.webp", inks=True, quality=82, alpha_quality=80)


def tails():
    """Mares' tails: long veils combed by the wind, denser along the back and gone on the other side."""
    W, H = 2048, 512
    rng = np.random.default_rng(14)
    comb = lambda x, y: (lambda n: (n - n.min()) / np.ptp(n))(gaussian_filter(rng.normal(size=(H, W)), (y, x), mode="wrap"))
    fine, wide, bend = comb(170, 2.2), comb(260, 9), comb(300, 60)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    a = np.zeros((H, W), np.float32)
    for _ in range(9):
        x, y, run, thick = rng.uniform(0, W), rng.uniform(60, H - 60), rng.uniform(420, 900), rng.uniform(50, 120)
        along = (xx - x + W / 2) % W - W / 2
        off = yy - y + along * 0.09 + (bend - 0.5) * 90 + (along / run) ** 2 * 60
        env = np.clip(1 - np.abs(along) / run, 0, 1) ** 0.8
        veil = np.clip(off / 40, 0, 1) * np.clip(1 - off / (thick * (0.4 + env)), 0, 1) ** 1.4 * env
        a = np.maximum(a, veil)
    a = a * np.clip(0.25 + 1.5 * (fine * 0.55 + wide * 0.45 - 0.28), 0, 1) * np.clip(np.minimum(yy, H - yy) / 40, 0, 1)
    return np.dstack([np.full((H, W, 3), 0.9, np.float32), np.clip(a * 1.25, 0, 1)])


def puffs():
    """Four puffs, two by two, for smoke, mist, spray and dust: a clean lit back, the rest gone in grain."""
    cells = []
    for k in range(4):
        s = Sky(21 + k, 512, 512, 0, True)
        px = np.zeros_like(s.px)
        for dx, dy, r in ((-0.1, -40, 120), (0.17, 8, 100), (-0.24, 36, 86), (0.02, 62, 110)):
            dx, dy = dx + s.rng.normal(0, 0.05), dy + s.rng.normal(0, 14)
            s.mass(px, scallop(256 + dx * 512, 256 + dy, r * 1.3, r, s.rng, 0.8), 0.6, 0.9, r * 0.9)
        away = np.hypot((s.xx - 256) / 1.12, s.yy - 236) / 206
        px[..., 3] *= s.cover(np.clip((1 - away) * 1.6, 0, 1)) * np.clip((470 - s.yy) / 250, 0, 1)
        cells.append(px)
    save(bleed(np.concatenate([np.concatenate(cells[:2], 1), np.concatenate(cells[2:], 1)])), "puffs.webp")


def bits():
    """Four things the wind carries: a seed on its parachute, a grass blade, a flake of bracken, a downy tuft."""
    c = Canvas(512, 128, seed=41)
    def down(cx, cy, r, a, b, n):  # hairs so thin that from a few steps away they are only a softness
        for t in np.linspace(a, b, n):
            k = r * c.rng.uniform(0.8, 1.05)
            c.stroke([(cx, cy), (cx + math.cos(t + 0.12) * k * 0.6, cy + math.sin(t + 0.12) * k * 0.6), (cx + math.cos(t) * k, cy + math.sin(t) * k)], 3, grey(0.9), dry=0, taper=0.5)
    c.stroke([(64, 114), (62, 88), (64, 60)], 6, grey(0.35), dry=0, taper=0.3)
    down(64, 62, 48, -2.85, -0.3, 13)
    c.fill([(138, 98), (180, 56), (246, 36), (200, 74)], grey(0.62), feather=2, light=0.5)
    c.fill([(280, 74), (310, 40), (356, 46), (372, 70), (330, 92)], grey(0.45), angle=20, feather=2, light=0.5)
    down(448, 70, 46, 0, 6, 17)
    save(bleed(straight(c)), "bits.webp")


def leaves():
    """Four dead things a gust picks up, stem down: a rowan leaflet, a birch leaf, a curled one, the tip of a bracken frond."""
    c = Canvas(512, 128, seed=43)
    def leaf(cx, half, foot, top, bend, teeth, pale):  # half as wide as half, cut like the edge of a saw
        rows = np.linspace(0, 1, 13)
        wide = half * np.sin(math.pi * rows ** 0.8) ** 0.85
        mid = cx + bend * np.sin(math.pi * rows)
        y = foot + (top - foot) * rows
        jag = 1 - teeth * (np.arange(13) % 2)
        path = skia.Path()
        path.addPoly([skia.Point(float(a), float(b)) for a, b in [*zip(mid - wide * jag, y), *zip((mid + wide * jag)[::-1], y[::-1])]], True)
        c.flat(path, grey(pale))
        right = skia.Path()  # folded along the middle: one half is in the shade
        right.addPoly([skia.Point(float(a), float(b)) for a, b in [*zip(mid, y), *zip((mid + wide * jag)[::-1], y[::-1])]], True)
        c.flat(right, grey(pale * 0.55))
        c.stroke([(cx - bend * 0.4, 124), (cx, foot), (float(mid[6]), float(y[6]))], 5, grey(0.15), dry=0, taper=0.4)
    leaf(64, 24, 104, 6, 7, 0.14, 0.92)
    leaf(192, 42, 98, 10, -4, 0.12, 0.85)
    leaf(320, 25, 106, 10, 20, 0.0, 0.8)
    for side in (-1, 1):  # the frond
        for k in range(8):
            y, long = 104 - k * 12, 44 * (1 - k / 8.6) ** 0.8
            c.fill([(448, y + 5), (448 + side * long * 0.5, y - 5), (448 + side * long, y - 16), (448 + side * long * 0.55, y - 14), (448, y - 5)], grey(0.9 if side < 0 else 0.55), feather=1)
    c.stroke([(446, 126), (449, 70), (448, 6)], 6, grey(0.25), dry=0, taper=0.6)
    save(bleed(straight(c)), "leaves.webp")


if __name__ == "__main__":
    for name in sys.argv[1:] or ["clouds", "puffs", "bits", "leaves"]:
        globals()[name]()
