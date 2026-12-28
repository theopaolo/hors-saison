"""Lithograph crayon. Every painted picture of the game is made with these few marks.

    uv run --with skia-python --with numpy tools/draw/brush.py out.png   # test sheet

A shape is one flat ink. Two or three planes are laid over it, like facets cut in wood: a clean edge on one side,
and on the other a fade made of grain, the way a greasy crayon catches the tops of a stone.

    c = Canvas(600, 900, seed=3)
    c.fill(shape, "#7a3f22", angle=70)                a shape and its planes, which stand along the angle
    c.plane(path, at, toward, 90, "#33202a", 0.6)     one more plane, wherever you want it
    c.stroke([(x, y), ...], 40, "#7a3f22")            one mark, cut in a single gesture
    c.dabs(shape, ["#c9a23a", "#e2c766"], 80, 14)     chips: leaves, petals, lichen, gravel
    c.pencil([(x, y), ...], "#2b2233")                a thin broken line on top
    c.save("src/art/name.webp")                       transparent, trimmed to nothing: the size is yours
Shapes are lists of points (smoothed) or skia.Path. Units are pixels, y goes down.
"""
import colorsys
import functools
import math
import sys

import numpy as np
import skia

GRAIN = 1.6  # pixels of the drawing per speck


def rgb(hexa):
    return tuple(int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5))


def toward(hexa, k):
    """Paler when k is above 0, darker below."""
    return "#" + "".join(f"{int(max(0, min(1, v + k * (1 - v if k > 0 else v))) * 255):02x}" for v in rgb(hexa))


@functools.cache
def noise(low, high, size=512):
    """Tiling noise between two frequencies (cycles per pixel), its values spread evenly from 0 to 1."""
    f = np.hypot(np.fft.fftfreq(size)[:, None], np.fft.rfftfreq(size)[None])
    n = np.random.default_rng(4).random((size, size))
    n = np.fft.irfft2(np.fft.rfft2(n) * np.exp(-((f / high) ** 2)) * (1 - np.exp(-((f / low) ** 2))), (size, size))
    return (n.argsort(axis=None).argsort().reshape(n.shape) / n.size).astype(np.float32)


def grain():
    return noise(0.09, 0.3)


def picture(px, tile=False, scale=1.0, at=(0, 0)):
    """Shader out of an array of straight RGBA bytes."""
    mode = skia.TileMode.kRepeat if tile else skia.TileMode.kDecal
    return skia.Image.fromarray(px, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType).makeShader(mode, mode, skia.SamplingOptions(skia.FilterMode.kLinear), skia.Matrix.Translate(*at).preScale(scale, scale))


def smooth(pts, closed=True):
    """Catmull-Rom through the points."""
    n, path = len(pts), skia.Path()
    at = (lambda i: pts[i % n]) if closed else (lambda i: pts[min(max(i, 0), n - 1)])
    path.moveTo(*pts[0])
    for i in range(n if closed else n - 1):
        a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
        path.cubicTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, *c)
    if closed:
        path.close()
    return path


def ellipse(cx, cy, rx, ry):
    return skia.Path().addOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry))


class Canvas:
    def __init__(self, w, h, seed=1):
        self.w, self.h = w, h
        self.rng = np.random.default_rng(seed)
        self.surface = skia.Surface(w, h)
        self.c = self.surface.getCanvas()

    def tint(self, hexa, spread=0.05):
        """The same paint is never mixed twice."""
        h, l, s = colorsys.rgb_to_hls(*rgb(hexa))
        n = self.rng.normal(0, 1, 3)
        r, g, b = colorsys.hls_to_rgb((h + n[0] * spread * 0.18) % 1, min(max(l + n[1] * spread * 0.55, 0), 1), min(max(s + n[2] * spread, 0), 1))
        return skia.Color4f(r, g, b, 1)

    def stroke(self, pts, width, color, dry=0.45, taper=0.5, spread=0.05, alpha=1.0):
        """One mark, full in the middle and thin where the hand lifts. dry 0: full ink, 1: the crayon hardly touches."""
        path = pts if isinstance(pts, skia.Path) else smooth(pts, False)
        measure = skia.PathMeasure(path, False)
        length = measure.getLength()
        if length < 1:
            return
        n = max(6, int(length / 6))
        k = self.rng.uniform(0.92, 1.08) * (1 - 0.25 * dry)
        left, right = [], []
        for i in range(n + 1):
            t = i / n
            p, d = measure.getPosTan(length * t)
            near, far = min(1, t / max(0.04, 0.16 * (0.4 + dry))), min(1, (1 - t) / max(0.05, taper * 0.75))
            w = width / 2 * k * math.sin(near * math.pi / 2) ** 0.7 * math.sin(far * math.pi / 2) ** 0.8
            left.append((p.x() - d.y() * w, p.y() + d.x() * w))
            right.append((p.x() + d.y() * w, p.y() - d.x() * w))
        shape = smooth(left + right[::-1])
        ink = skia.Paint(AntiAlias=True)
        ink.setColor4f(self.tint(color, spread * 0.7))
        ink.setAlphaf(alpha)
        if width < 9:
            return self.c.drawPath(shape, ink)
        self.c.saveLayer(shape.getBounds().makeOutset(2, 2), None)
        self.c.drawPath(shape, ink)
        self.c.drawPaint(self.crayon(1.05 - dry * 0.55))
        self.c.restore()

    def crayon(self, press):
        """Keeps what a crayon would leave on the stone. press: 1 covers nearly all, 0.3 only the tops of the grain."""
        px = np.full((512, 512, 4), 255, np.uint8)
        px[..., 3] = np.clip((press - grain() * 0.9) / 0.3 + 0.5, 0, 1) * 255
        return skia.Paint(BlendMode=skia.BlendMode.kDstIn, Shader=picture(px, True, GRAIN))

    def flat(self, path, color, alpha=1.0):
        """One ink, nothing on it."""
        p = skia.Paint(AntiAlias=True)
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        self.c.drawPath(path, p)

    def plane(self, path, at, way, reach, color, alpha, hold=0.0):
        """A clean edge through at, then grain that thins out over reach in the direction way. hold: how much of it, at both ends, stays free of grain (0 to 0.4)."""
        box = path.getBounds().makeOutset(2, 2)
        x0, y0, x1, y1 = max(0, int(box.left())), max(0, int(box.top())), min(self.w, math.ceil(box.right())), min(self.h, math.ceil(box.bottom()))
        if x1 <= x0 or y1 <= y0:
            return
        n = np.array(way, float) / math.hypot(*way)
        bow = self.rng.normal(0, 0.05)  # nobody cuts quite straight
        fine = max(1, math.ceil(self.c.getTotalMatrix().mapRadius(1) - 0.01))  # a drawing shown bigger needs more dots, not bigger ones
        y, x = np.mgrid[y0 * fine:y1 * fine, x0 * fine:x1 * fine].astype(np.float32) / fine
        off = (x - at[0]) * n[0] + (y - at[1]) * n[1]
        side = (x - at[0]) * -n[1] + (y - at[1]) * n[0]
        off = off + bow * side * side / max(box.width(), box.height())
        g = noise(0.09 / GRAIN, 0.3 / GRAIN)[(y * fine).astype(int) % 512, (x * fine).astype(int) % 512]  # grain at its real size, or its specks would be little squares
        cover = np.clip(((1 - np.clip((off / reach - hold) / (1 - 2 * hold), 0, 1)) * (1.1 + hold) - g) / 0.35 + 0.5, 0, 1) * np.clip(1.2 * (1 - off / reach) * 5, 0, 1) * np.clip(off + 0.5, 0, 1)
        ink = self.tint(color, 0.02)
        px = np.zeros((*x.shape, 4), np.uint8)
        px[..., :3] = [int(v * 255) for v in (ink.fR, ink.fG, ink.fB)]
        px[..., 3] = cover * alpha * 255
        self.c.drawPath(path, skia.Paint(AntiAlias=True, Shader=picture(px, scale=1 / fine, at=(x0, y0))))

    def _mask(self, path, feather, angle=0, drop=0.0):
        """Alpha of a shape cut by hand: its rim wanders a little. feather: how far."""
        s = skia.Surface(self.w, self.h)
        s.getCanvas().drawPath(path, skia.Paint(AntiAlias=True, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, max(feather * 0.8, 0.4))))
        soft = s.toarray(colorType=skia.kRGBA_8888_ColorType)[..., 3].astype(np.float32) / 255
        n = np.tile(noise(0.004, 0.035), (self.h // 512 + 1, self.w // 512 + 1))[:self.h, :self.w]
        out = np.zeros((self.h, self.w, 4), np.uint8)
        out[..., 3] = np.clip((soft - (0.34 + 0.32 * n) - drop) / max(0.08, 0.5 / max(feather, 1)) + 0.5, 0, 1) * 255
        return skia.Image.fromarray(out, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType)

    def fill(self, shape, color, angle=80, size=None, dry=0.3, feather=5, under=0.9, spread=0.05, tones=None, light=0.0):
        """tones: inks for the planes, otherwise a paler and a darker one are mixed. light: how much paler the top is than the foot (-1 to 1)."""
        path = shape if isinstance(shape, skia.Path) else smooth(shape)
        box = path.getBounds()
        w, h, mid = box.width(), box.height(), np.array([box.centerX(), box.centerY()])
        whole = skia.Path().addRect(box.makeOutset(feather * 2, feather * 2))
        self.c.saveLayer(None, None)
        self.c.clipRect(skia.Rect.MakeWH(self.w, self.h))  # the mask below stops there
        flat = skia.Paint(AntiAlias=True, Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=feather * 2)
        flat.setColor4f(self.tint(color, 0.012))
        self.c.drawPath(path, flat)
        if light:
            k = abs(light)
            self.plane(whole, (mid[0], box.bottom()), (0.12, -1), h * 0.9, toward(color, -0.5 * light), min(1, 0.4 + k))
            self.plane(whole, (mid[0], box.top()), (0.1, 1), h * 0.7, toward(color, 0.5 * light), min(1, 0.4 + k))
        big = math.hypot(w, h)
        if big > 26:
            a = math.radians(angle)
            along = np.array([math.cos(a), math.sin(a)])
            across = np.array([-along[1], along[0]]) * (-1 if along[1] > 0 else 1)  # light comes from the left
            span = abs(w * across[0]) + abs(h * across[1])
            weigh = lambda ink: sum(rgb(ink))
            dark, pale = min([toward(color, -0.24), *(tones or [])], key=weigh), max([toward(color, 0.15), *(tones or [])], key=weigh)
            j = self.rng.normal
            tilt = lambda: across + along * j(0, 0.22)
            self.plane(whole, mid - across * span * (0.5 + j(0, 0.02)), tilt(), span * 0.42, pale, 0.75)
            self.plane(whole, mid + across * span * (0.16 + j(0, 0.05)), tilt(), span * 0.75, dark, 0.6)
            if big > 90:
                self.plane(whole, mid - across * span * (0.18 + j(0, 0.05)), -tilt(), span * 0.3, dark, 0.28)
            for tone in (tones or [])[:2]:
                turned = tilt() * (1 if self.rng.random() < 0.6 else -1) + along * j(0, 0.5)
                self.plane(whole, mid + across * span * j(0, 0.2) + along * big * j(0, 0.16), turned, span * 0.3, tone, 0.55)
        self.c.drawImage(self._mask(path, feather), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kDstIn))
        self.c.restore()

    def dabs(self, shape, colors, count, size, angle=None, long=2.0, spread=0.06, dry=0.15):
        path = shape if isinstance(shape, skia.Path) else smooth(shape)
        box = path.getBounds()
        for _ in range(count * 30):
            if count <= 0:
                break
            at = np.array([self.rng.uniform(box.left(), box.right()), self.rng.uniform(box.top(), box.bottom())])
            if not path.contains(*map(float, at)):
                continue
            count -= 1
            a = math.radians((self.rng.uniform(0, 180) if angle is None else angle + self.rng.normal(0, 14)))
            s = size * self.rng.uniform(0.6, 1.3)
            u, v = np.array([math.cos(a), math.sin(a)]) * s * long / 2, np.array([-math.sin(a), math.cos(a)]) * s * 0.42
            q = self.rng.uniform(0.75, 1.15, 5)
            chip = [at - u * q[0], at - u * 0.2 * q[1] - v * q[2], at + u * 0.55 - v * 0.7 * q[3], at + u * q[4], at + u * 0.1 + v * q[1], at - u * 0.6 + v * 0.6 * q[2]]
            ink = skia.Paint(AntiAlias=True)
            ink.setColor4f(self.tint(colors[int(self.rng.integers(len(colors)))], spread))
            cut = skia.Path()
            cut.addPoly([skia.Point(*map(float, p)) for p in chip], True)
            self.c.drawPath(cut, ink)

    def pencil(self, pts, color, width=2.2, alpha=0.85, closed=False):
        path = pts if isinstance(pts, skia.Path) else smooth(pts, closed)
        for k in range(2):
            p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=width * (1 if k == 0 else 0.5), StrokeCap=skia.Paint.kRound_Cap)
            p.setColor4f(skia.Color4f(*rgb(color), alpha * (0.8 if k == 0 else 0.5)))
            p.setPathEffect(skia.PathEffect.MakeCompose(skia.DiscretePathEffect.Make(5, width * 0.32, int(self.rng.integers(1, 9999))), skia.DashPathEffect.Make([38 + 20 * k, 1.5 + k, 17, 0.8], float(self.rng.uniform(0, 30)))))
            self.c.drawPath(path, p)

    def pixels(self):
        return self.surface.toarray(colorType=skia.kRGBA_8888_ColorType)

    def save(self, path, quality=90):
        img = self.surface.makeImageSnapshot()
        kind = skia.kWEBP if path.endswith("webp") else skia.kPNG
        img.save(path, kind, quality)


if __name__ == "__main__":
    c = Canvas(1200, 700, seed=2)
    c.c.clear(skia.Color(214, 200, 176))
    c.stroke([(60, 90), (260, 60), (520, 110)], 60, "#d2571f", dry=0.5)
    c.stroke([(60, 190), (300, 215), (520, 180)], 34, "#23333f", dry=0.2)
    boulder = [(80, 520), (110, 380), (240, 320), (390, 370), (430, 520), (260, 560)]
    c.fill(boulder, "#7d7b7c", angle=20, tones=["#8f8c88", "#66636c"], light=0.5)
    c.dabs(boulder, ["#c98a3a", "#d8a24e"], 16, 20, long=1.1)
    bush = [(560, 560), (590, 420), (700, 350), (840, 400), (880, 560), (720, 600)]
    c.fill(bush, "#4b2140", angle=95, tones=["#5c2a4c", "#3a1a38"], feather=14)
    c.dabs(bush, ["#a32a6b", "#c23c7e", "#7a2560"], 170, 9, angle=80)
    c.dabs(bush, ["#d9ab35", "#e8c95e"], 26, 17, angle=5, long=1.8)
    c.fill([(960, 640), (980, 300), (1040, 250), (1110, 300), (1120, 640)], "#2f6f6a", angle=86, tones=["#3b8078", "#285e5e"], light=0.4)
    c.pencil([(990, 620), (1005, 420), (1000, 310)], "#16302f")
    c.save(sys.argv[1] if len(sys.argv) > 1 else "brush-sheet.png")
