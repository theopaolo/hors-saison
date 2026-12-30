"""Paints the interface: papers, lettering, the satchel and what is in it, books, cards, finds.

    uv run -q --with skia-python --with numpy --with scipy --with contourpy --with fonttools --with brotli tools/draw/paper.py [ui-* livre-phares ...]

Writes src/art/<name>.webp, and src/ui/lettres.json (where each letter of a cut-out word stands, so that they can be laid down one by one on screen).
"""
import fnmatch
import functools
import io
import json
import math
import pathlib
import sys
import zlib
from contextlib import contextmanager

import numpy as np
import skia
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

import brush
from brush import Canvas, ellipse, rgb, smooth

ROOT = pathlib.Path(__file__).resolve().parents[2]

# The island: sea, ink, peat, lichen, heather, paper. Orange is for lit windows only.
INK, SEA, DEEP, PEAT, OCHRE = "#26364f", "#2f7470", "#17393f", "#3d2c2b", "#c2a14a"
CREAM, BONE, HEATHER, MOSS, SLATE, MADDER = "#f0e4c8", "#d9c7a0", "#80527a", "#6d7a45", "#6f7885", "#97352f"
GLOW, LAMP = "#ffd98a", "#f0932e"

ART = {}


def art(name, w, h, q=84):
    def keep(draw):
        ART[name] = (draw, w, h, q)
        return draw
    return keep


@functools.lru_cache
def face(name, weight=None):
    font = TTFont(ROOT / f"src/fonts/{name}.woff2")
    if weight:
        font = instantiateVariableFont(font, {axis.axisTag: weight if axis.axisTag == "wght" else axis.defaultValue for axis in font["fvar"].axes})
    font.flavor = None
    buf = io.BytesIO()
    font.save(buf)
    return skia.Typeface.MakeFromData(skia.Data.MakeWithCopy(buf.getvalue()))


FACES = {"text": ("cabin", 500), "bold": ("cabin", 700), "hand": ("reenie-beanie", None)}


def broken(*pts):
    """Straight lines, corners kept."""
    path = skia.Path()
    path.addPoly([skia.Point(*p) for p in pts], False)
    return path


def poly(*pts):
    path = skia.Path()
    path.moveTo(*pts[0])
    for p in pts[1:]:
        path.lineTo(*p)
    path.close()
    return path


def noise(w, h, fx, fy, rng):
    """Cloud of the given grain size in pixels, mean 0, spread 1."""
    n = np.fft.rfft2(rng.standard_normal((h, w)).astype(np.float32))
    n *= np.exp(-(np.fft.rfftfreq(w)[None] * fx) ** 2 - (np.fft.fftfreq(h)[:, None] * fy) ** 2)
    n = np.fft.irfft2(n, (h, w))
    return (n - n.mean()) / n.std()


def mix(a, b, t):
    return "#" + "".join(f"{int(round((x + (y - x) * t) * 255)):02x}" for x, y in zip(rgb(a), rgb(b)))


class Sheet(Canvas):
    @contextmanager
    def within(self, path):
        self.c.save()
        self.c.clipPath(path, skia.ClipOp.kIntersect, True)
        yield
        self.c.restore()

    @contextmanager
    def moved(self, x, y, rot=0, scale=1):
        self.c.save()
        self.c.translate(x, y)
        self.c.rotate(rot)
        self.c.scale(scale, scale)
        yield
        self.c.restore()

    def put(self, other, x, y, scale=1.0, rot=0, alpha=1.0, flip=False):
        """Another picture, by its middle."""
        img = other.surface.makeImageSnapshot() if isinstance(other, Canvas) else other
        with self.moved(x, y, rot, scale):
            if flip:
                self.c.scale(-1, 1)
            self.c.drawImage(img, -img.width() / 2, -img.height() / 2, skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), skia.Paint(Alphaf=alpha))

    def shade(self, path, color="#1c1626", alpha=0.35, blur=10, dx=0, dy=0, mode=skia.BlendMode.kSrcOver):
        p = skia.Paint(AntiAlias=True, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur), BlendMode=mode)
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        with self.moved(dx, dy):
            self.c.drawPath(path, p)

    def paper(self, base, grain=0.03, mottle=0.03, creases=(), age=0.0, box=None):
        """Lays paper over the whole canvas, or over box. creases: (x0, y0, x1, y1, depth)."""
        x0, y0, w, h = box or (0, 0, self.w, self.h)
        w, h = int(w), int(h)
        rng = self.rng
        light = 1 + grain * (0.22 * noise(w, h, 5, 5, rng) + 0.3 * noise(w, h, 26, 7, rng)) + mottle * (0.6 * noise(w, h, 260, 260, rng) + 0.16 * noise(w, h, 60, 60, rng))
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        for ax, ay, bx, by, k in creases:
            L = math.hypot(bx - ax, by - ay)
            d = ((xx - ax) * (by - ay) - (yy - ay) * (bx - ax)) / L + noise(w, h, 90, 90, rng) * 2.2
            along = ((xx - ax) * (bx - ax) + (yy - ay) * (by - ay)) / L / L
            on = np.clip(np.minimum(along, 1 - along) * 9 + 0.4, 0, 1)
            worn = 0.55 + 0.45 * np.clip(noise(w, h, 20, 20, rng), -1, 1)
            light += k * on * (-0.16 * np.exp(-(d / 1.3) ** 2) * worn + 0.13 * np.exp(-((d - 2.6) / 1.8) ** 2) * worn + 0.045 * np.sign(d) * np.exp(-np.abs(d) / 55))
        img = np.array(rgb(base))[None, None] * light[..., None]
        if age:
            edge = np.minimum(np.minimum(xx, w - xx) / w, np.minimum(yy, h - yy) / h)
            a = np.clip(age * (np.exp(-edge * 13) + 0.07 * noise(w, h, 130, 130, rng)), 0, 1)[..., None]
            img = img * (1 - a) + np.array(rgb("#a9793c"))[None, None] * light[..., None] * a
        out = np.dstack([np.clip(img * 255, 0, 255).astype(np.uint8), np.full((h, w), 255, np.uint8)])
        self.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(out), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType), x0, y0)
        for _ in range(int(w * h / 16000)):  # fibres
            x, y, a = x0 + rng.random() * w, y0 + rng.random() * h, rng.random() * 7
            n = 5 + rng.random() * 16
            p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=float(rng.uniform(0.5, 1.2)))
            p.setColor4f(skia.Color4f(*(rgb("#fffaf0") if rng.random() < 0.45 else rgb("#6b4a34")), float(rng.uniform(0.06, 0.18))))
            self.c.drawPath(smooth([(x, y), (x + math.cos(a) * n, y + math.sin(a) * n), (x + math.cos(a + 0.6) * n * 1.8, y + math.sin(a + 0.6) * n * 1.8)], False), p)

    def trimmed(self, x0, y0, x1, y1, rough=6):
        """Outline of a sheet cut with scissors: long straight snips, corners a little off. rough: how far off, in pixels."""
        pts = []
        for (ax, ay), (bx, by) in zip(((x0, y0), (x1, y0), (x1, y1), (x0, y1)), ((x1, y0), (x1, y1), (x0, y1), (x0, y0))):
            n = max(1, round(math.hypot(bx - ax, by - ay) / 420))
            for i in range(n):
                t = (i + (self.rng.uniform(-0.25, 0.25) if i else 0)) / n
                pts.append((ax + (bx - ax) * t + self.rng.normal(0, rough * 0.4), ay + (by - ay) * t + self.rng.normal(0, rough * 0.4)))
        return poly(*pts)

    def cut(self, path, out=False):
        """Keeps only what is inside the path (or outside of it), with an edge as clean as scissors leave it."""
        rest = skia.Path(path)
        if not out:
            rest.toggleInverseFillType()
        self.c.drawPath(rest, skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))

    def type(self, text, x, y, size, color, font="text", align=0, worn=0.0, rot=0, alpha=1.0, fit=None):
        """Printed or handwritten words. align 0 left, 0.5 middle, 1 right. worn: how much ink the paper refused."""
        f = skia.Font(face(*FACES[font]), size)
        f.setSubpixel(True)
        if fit and f.measureText(text) > fit:
            f.setSize(size * fit / f.measureText(text))
        wide = f.measureText(text)
        self.c.saveLayer(None, None)
        p = skia.Paint(AntiAlias=True)
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        with self.moved(x, y, rot):
            self.c.drawString(text, -wide * align, 0, f, p)
        if worn:
            n = 0.6 * noise(self.w, self.h, 3, 3, self.rng) + 0.7 * noise(self.w, self.h, 24, 24, self.rng)
            a = (np.clip(1.25 - worn * (n + 0.9), 0, 1) * 255).astype(np.uint8)
            self.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(np.dstack([np.full((self.h, self.w, 3), 255, np.uint8), a])), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kDstIn))
        self.c.restore()
        return wide

    def tube(self, pts, color, width, alpha=1.0, closed=False, cap=skia.Paint.kRound_Cap):
        path = pts if isinstance(pts, skia.Path) else smooth(pts, closed)
        p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=float(width), StrokeCap=cap, StrokeJoin=skia.Paint.kRound_Join)
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        self.c.drawPath(path, p)

    def rope(self, pts, width, color=CREAM, dark="#1a2430", closed=False):
        """Two-strand rope: dark outline, pale body, slanted lay."""
        path = pts if isinstance(pts, skia.Path) else smooth(pts, closed)
        cap = skia.Paint.kButt_Cap
        self.tube(path, dark, width * 1.42, cap=cap)
        self.tube(path, mix(color, dark, 0.25), width, cap=cap)
        self.tube(path, color, width * 0.62, cap=cap)
        m = skia.PathMeasure(path, False)
        L, step = m.getLength(), width * 0.95
        for i in range(int(L / step)):
            at, t = m.getPosTan((i + 0.5) * step + self.rng.normal(0, width * 0.05))
            k = width * 0.48
            a, b = (at.x() - t.y() * k - t.x() * k * 0.9, at.y() + t.x() * k - t.y() * k * 0.9), (at.x() + t.y() * k + t.x() * k * 0.9, at.y() - t.x() * k + t.y() * k * 0.9)
            self.line([a, (at.x(), at.y()), b], dark, width * 0.2, alpha=0.75)

    def grain(self, amount=0.05):
        """Tooth over everything already painted."""
        n = 0.4 * noise(self.w, self.h, 5, 5, self.rng) + 0.5 * noise(self.w, self.h, 30, 9, self.rng)
        for sign, colour in ((-1, (24, 18, 34)), (1, (255, 246, 226))):
            a = np.clip(n * sign - 0.2, 0, 2) * amount * 0.6 * 255
            out = np.dstack([np.full((self.h, self.w, 3), colour, np.uint8), np.clip(a, 0, 255).astype(np.uint8)])
            self.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(out), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kSrcATop))

    def line(self, pts, color, width=4, closed=False, alpha=1.0):
        """A loaded liner brush: swells in the middle, ends in a point."""
        path = pts if isinstance(pts, skia.Path) else smooth(pts, closed)
        m = skia.PathMeasure(path, False)
        L = m.getLength()
        n = max(6, int(L / 3))
        p = skia.Paint(AntiAlias=True)
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        slow = np.interp(np.linspace(0, 1, n + 1), np.linspace(0, 1, 7), self.rng.uniform(0.78, 1.15, 7))
        left, right = [], []
        for i in range(n + 1):
            at, tan = m.getPosTan(L * i / n)
            t = i / n
            k = width / 2 * slow[i] * (1 if closed else min(1, (min(t / 0.18, (1 - t) / 0.3)) ** 0.6 + 0.12)) + self.rng.normal(0, 0.12)
            left.append((at.x() - tan.y() * k, at.y() + tan.x() * k)); right.append((at.x() + tan.y() * k, at.y() - tan.x() * k))
        self.c.drawPath(poly(*left, *right[::-1]), p)


# ---------- Lettering ----------
# Cut from the outlines of the typeface with a knife: short straight cuts where the letter was round, no two alike.
LETTERS = {}


def corners(pts, off):
    """The fewest points that stay within off of a line (Douglas and Peucker)."""
    (ax, ay), (bx, by) = pts[0], pts[-1]
    L = math.hypot(bx - ax, by - ay) or 1
    d = np.abs((pts[:, 0] - ax) * (by - ay) - (pts[:, 1] - ay) * (bx - ax)) / L if L > 1 else np.hypot(*(pts - pts[0]).T)
    k = int(d.argmax())
    return pts[[0, -1]] if d[k] < off else np.vstack([corners(pts[:k + 1], off)[:-1], corners(pts[k:], off)])


def carved(glyph, font, x, base, heavy, rng):
    """One letter as a path, a little askew."""
    size, bold, out = font.getSize(), skia.Path(), skia.Path()
    skia.Paint(Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=size * heavy, StrokeJoin=skia.Paint.kMiter_Join).getFillPath(font.getPath(glyph), bold)
    m = skia.PathMeasure(skia.Simplify(bold), True)
    while True:
        L = m.getLength()
        ring = np.array([tuple(m.getPosTan(L * i / 400)[0]) for i in range(400)])
        ring = np.roll(ring, -int(np.hypot(*(ring - ring.mean(0)).T).argmax()), 0)
        pts = corners(np.vstack([ring, ring[:1]]), size * 0.0105)[:-1]
        out.addPoly([skia.Point(*map(float, p + rng.normal(0, size * 0.0042, 2))) for p in pts], True)
        if not m.nextContour():
            break
    out.setFillType(skia.PathFillType.kEvenOdd)
    b = out.getBounds()
    out.transform(skia.Matrix.RotateDeg(float(rng.normal(0, 1.1)), skia.Point(b.centerX(), b.centerY())))
    out.offset(float(x), float(base + rng.normal(0, size * 0.007)))
    return out


def word(name, text, size, color, seed, shade, shadow=None, q=88):
    """A cut-out word. Also notes where each letter stands, so that they can be laid down one by one on screen."""
    font = skia.Font(face("cabin", 700), size)
    heavy, pad = 0.05, size * 0.06
    glyphs = font.textToGlyphs(text)
    wide = font.getWidths(glyphs)
    width, height = int(sum(wide) + len(text) * size * heavy * 0.9 + pad * 2), int(size * (0.82 if shadow else 1.02) + pad * 2)  # the words of the menu all have room for a p
    def draw(c):
        x, cuts, letters = pad, [], []
        for g, w in zip(glyphs, wide):
            letters.append(carved(g, font, x + size * heavy * 0.45, pad + size * 0.76, heavy, c.rng))
            cuts.append([round(letters[-1].getBounds().left() - 3), round(letters[-1].getBounds().width() + size * 0.05 + 6)])
            x += w + size * heavy * 0.9
        for path in letters if shadow else ():
            ink = skia.Paint(AntiAlias=True)
            ink.setColor4f(skia.Color4f(*rgb(shadow), 1))
            with c.moved(size * 0.02, size * 0.028):
                c.c.drawPath(path, ink)
        for path in letters:
            ink = skia.Paint(AntiAlias=True)
            ink.setColor4f(skia.Color4f(*rgb(color), 1))
            c.c.drawPath(path, ink)
            b, r = path.getBounds(), c.rng.uniform
            c.plane(path, (b.left() + b.width() * r(0.35, 0.65), b.top() + b.height() * r(0.45, 0.7)), (r(0.2, 0.7), 1), size * 0.5, shade, 0.8)
            c.plane(path, (b.left() + b.width() * r(0.6, 0.85), b.top() + b.height() * 0.4), (1, r(-0.5, 0.2)), size * 0.3, shade, 0.4)
        LETTERS[name] = {"w": c.w, "h": c.h, "cuts": cuts}
    ART[name] = (lambda c: draw(c), width, height, q)
    ART[name][0].seed = seed


word("ui-titre", "Hors-saison", 420, "#f3e8cd", 5, "#d8c08f", shadow="#0f2a30")
for i, (key, text) in enumerate({"reprendre": "Reprendre", "couper": "Couper", "remettre": "Remettre", "voir": "Voir", "rendre": "Rendre"}.items()):
    word(f"ui-mot-{key}", text, 180, "#ffffff", 20 + i, "#c4c4c4")


# ---------- Little drawings used on covers, borders and pages ----------
def motif(w, h, seed=7):
    """A drawing painted once on its own sheet, then placed wherever it is needed."""
    def keep(draw):
        @functools.lru_cache(maxsize=None)
        def make(*args):
            s = Sheet(w, h, seed)
            draw(s, *args)
            return s
        return make
    return keep


def lumpy(cx, cy, rx, ry, n, bump, rng, turn=0.0):
    """Outline of a fleece, a cloud, a bush."""
    pts = []
    for i in range(n):
        for k, r in ((0, 1 - bump), (0.5, 1 + bump * rng.uniform(0.2, 0.9))):
            a = (i + k) / n * math.tau + turn
            pts.append((cx + math.cos(a) * rx * r, cy + math.sin(a) * ry * r))
    return smooth(pts)


@motif(340, 280)
def sheep(s, glasses=False):
    for x, back in ((118, 1), (206, 1), (100, 0), (224, 0)):
        s.fill(poly((x, 176), (x + 20, 176), (x + 15, 262), (x + 3, 262)), "#2a2530" if back else "#3b3440", angle=88, size=9, feather=2)
    body = lumpy(174, 124, 104, 74, 15, 0.07, s.rng)
    s.fill(body, "#e6dcc4", angle=24, size=26, tones=["#d9cdb3", "#f3ebd8", "#cfc3b0"], light=0.25, feather=4)
    with s.within(body):
        s.fill(smooth([(64, 150), (170, 186), (290, 140), (300, 230), (60, 230)]), "#a99fa6", angle=18, size=22, tones=["#948b9a", "#b9afae"], feather=12, under=0.55)
        for _ in range(26):
            x, y = s.rng.uniform(80, 268), s.rng.uniform(62, 184)
            r = s.rng.uniform(7, 13)
            s.line([(x - r, y + 2), (x - r * 0.4, y - r * 0.7), (x + r * 0.6, y - r * 0.5), (x + r * 0.7, y + r * 0.3), (x + r * 0.1, y + r * 0.4)], "#a8987f" if y > 120 else "#c3b496", 3.2, alpha=0.8)
    s.fill(smooth([(272, 108), (296, 104), (300, 122), (280, 134)]), "#d9cdb3", size=8, feather=3)
    s.fill(smooth([(58, 78), (28, 62), (20, 70), (40, 90)]), "#2a2530", size=7, feather=2)
    head = smooth([(56, 66), (84, 72), (92, 100), (72, 142), (50, 158), (32, 148), (34, 112), (40, 80)])
    s.fill(head, "#3a3340", angle=70, size=13, tones=["#4a4250", "#2c2632"], light=0.35, feather=2.5)
    s.fill(smooth([(82, 76), (112, 66), (120, 76), (96, 92)]), "#332c38", size=8, feather=2)
    s.fill(lumpy(74, 64, 28, 17, 7, 0.12, s.rng), "#ece2cc", size=10, tones=["#d9cdb3"], feather=3)
    s.line([(48, 104), (55, 109), (63, 105)], "#e9dcc0", 3)
    s.line([(37, 140), (44, 146), (52, 143)], "#8d7f86", 2.4)
    if glasses:
        for x in (42, 66):
            s.tube(ellipse(x, 105, 12, 11), "#c2a14a", 3)
        s.tube([(54, 103), (56, 102)], "#c2a14a", 3)


@motif(360, 200)
def gull(s, flying=True):
    wing = smooth([(180, 108), (150, 66), (96, 40), (22, 44), (70, 62), (112, 92), (150, 124)])
    s.fill(smooth([(180, 108), (206, 60), (262, 30), (338, 36), (286, 58), (244, 88), (208, 126)]), "#cdd3d3", angle=-24, size=11, tones=["#b7c0c4", "#e4e6e0"], feather=2.5)
    s.fill(wing, "#eceadd", angle=24, size=11, tones=["#dcdfd8", "#fbf7ea"], feather=2.5)
    for a, b in (((22, 44), (74, 54)), ((338, 36), (290, 46))):
        s.line([a, ((a[0] + b[0]) / 2, a[1] + 3), b], "#2e3440", 12)
    s.fill(smooth([(120, 118), (160, 98), (206, 100), (236, 116), (262, 112), (240, 132), (190, 142), (146, 136)]), "#f6f1e2", angle=6, size=11, tones=["#dfe0d8"], light=0.4, feather=2.5)
    s.fill(smooth([(100, 112), (118, 100), (140, 108), (136, 126), (114, 128)]), "#f8f4e6", size=8, feather=2)
    s.fill(poly((104, 112), (84, 120), (106, 122)), OCHRE, size=5, feather=1)
    s.tube(ellipse(116, 111, 1.6, 1.6), "#262130", 3)


@motif(420, 230)
def herring(s):
    s.fill(poly((330, 112), (404, 60), (386, 116), (402, 172)), "#5c7f86", angle=0, size=11, tones=["#7fa0a2"], feather=2.5)
    s.fill(smooth([(16, 122), (60, 84), (150, 58), (260, 74), (346, 112), (260, 150), (150, 166), (60, 150)]), "#9db8b4", angle=4, size=16, tones=["#c6d6cc", "#7fa3a4", "#dfe6da"], feather=3)
    s.fill(smooth([(30, 108), (80, 78), (160, 60), (262, 76), (330, 104), (200, 98), (90, 104)]), "#2f5964", angle=6, size=12, tones=["#3d6d74"], feather=3)
    s.line([(84, 88), (98, 118), (86, 148)], INK, 4)
    s.tube(ellipse(56, 114, 5, 5), "#1c2230", 6)
    for x in range(120, 310, 24):
        s.line([(x, 102), (x + 11, 114), (x, 128)], "#5c7f86", 3.4, alpha=0.8)


@motif(320, 250)
def van(s):
    """Ishbel's library van, side on, nose to the right."""
    s.fill(poly((22, 132), (22, 70), (32, 58), (214, 54), (232, 62), (258, 130)), "#e6dabb", angle=88, size=16, tones=["#f3ead2", "#d2c39c"], light=0.3, feather=3)
    s.fill(poly((20, 128), (256, 126), (296, 138), (300, 192), (20, 194)), "#25605a", angle=2, size=15, tones=["#317269", "#1a4a48"], light=0.35, feather=3)
    s.stroke([(20, 129), (150, 127), (258, 129)], 6, CREAM, dry=0.4)
    s.fill(poly((38, 78), (74, 77), (74, 112), (38, 114)), "#2f3f4c", size=9, tones=["#44606c"], feather=2)
    s.fill(poly((196, 74), (226, 74), (242, 116), (196, 117)), "#a9c1bd", angle=60, size=9, tones=["#d3dfd6", "#86a5a4"], feather=2)
    s.type("Lossay", 86, 102, 33, "#25605a", "bold", worn=0.2, fit=104)
    s.line([(88, 116), (134, 114), (184, 116)], MADDER, 5)
    s.line([(94, 158), (112, 150), (130, 158), (148, 150), (166, 158)], CREAM, 7)
    s.line([(22, 44), (130, 40), (236, 42)], "#3a2f36", 6)
    for x in (40, 128, 214):
        s.line([(x, 43), (x, 57)], "#3a2f36", 5)
    s.fill(smooth([(74, 42), (90, 24), (124, 18), (168, 22), (188, 40)]), "#7d3a34", angle=6, size=9, tones=["#94493f", "#5f2a2a"], feather=2.5)
    s.fill(ellipse(294, 158, 5, 8), "#fff0c4", size=4, feather=1.5)
    for x in (78, 246):
        s.fill(ellipse(x, 194, 29, 29), "#262230", size=11, tones=["#38323f"], feather=3)
        s.fill(ellipse(x, 194, 12, 12), "#dccfae", size=6, feather=1.5)


@motif(300, 230)
def lantern_book(s):
    """An open book with a warm page."""
    s.fill(poly((10, 66), (150, 86), (290, 60), (294, 196), (150, 218), (6, 200)), "#7d332f", size=14, feather=3)
    s.fill(smooth([(20, 58), (86, 38), (150, 72), (150, 202), (84, 176), (20, 190)]), CREAM, angle=10, size=16, tones=[BONE, "#fbf3de"], feather=2.5)
    s.fill(smooth([(150, 72), (214, 36), (280, 52), (280, 184), (216, 174), (150, 202)]), "#e4d5b2", angle=-10, size=16, tones=[BONE, CREAM], feather=2.5)
    for i in range(6):
        s.line([(40, 78 + i * 18), (84, 68 + i * 18), (132, 90 + i * 17)], "#7d7486", 3.4, alpha=0.75)
        if i > 2:
            s.line([(168, 92 + i * 17), (214, 68 + i * 18), (262, 72 + i * 18)], "#7d7486", 3.4, alpha=0.75)
    s.fill(smooth([(176, 110), (196, 84), (222, 72), (250, 100), (256, 112), (212, 112)]), "#3d5a68", size=9, feather=2)


# ---------- Strokes and papers ----------
@art("ui-coup", 1000, 230)
def coup(c):
    """The strip of cut paper behind a chosen word and under a name. White, CSS tints it."""
    path = poly((14, 34), (470, 20), (974, 28), (988, 118), (966, 204), (520, 212), (26, 198), (8, 112))
    c.flat(path, "#f4f4f4")
    c.plane(path, (700, 60), (0.5, 1), 420, "#c9c9c9", 0.55)


@art("ui-trait", 700, 60)
def trait(c):
    c.flat(poly((8, 32), (180, 22), (430, 26), (694, 20), (520, 36), (240, 40)), "#ffffff")


@art("ui-papier", 720, 720, 76)
def papier(c):
    c.paper(CREAM, creases=[], grain=0.028, mottle=0.022)


# ---------- The cover, the two sheets of the pause ----------
def rounded(x0, y0, x1, y1, r, wob, rng):
    """A window cut by hand."""
    pts = []
    for cx, cy, a0 in ((x1 - r, y0 + r, -90), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180)):
        for k in (0, 45, 90):
            a = math.radians(a0 + k)
            pts.append((cx + math.cos(a) * r + rng.normal(0, wob), cy + math.sin(a) * r + rng.normal(0, wob)))
    out = []
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        n = max(1, int(math.dist(a, b) / 110))
        out += [(a[0] + (b[0] - a[0]) * k / n + (rng.normal(0, wob) if k else 0), a[1] + (b[1] - a[1]) * k / n + (rng.normal(0, wob) if k else 0)) for k in range(n)]
    return smooth(out)


def knife(*pts, off=2.0, rng=None):
    """Straight cuts from point to point, each one a little off."""
    rng = rng or np.random.default_rng(len(pts))
    return poly(*[(x + rng.normal(0, off), y + rng.normal(0, off)) for x, y in pts])


# Lossay from the south: the moor climbs to the Kettle, and the cliff falls straight into the sea
ISLAND = [(742, 1034), (800, 1000), (872, 978), (936, 930), (1010, 900), (1074, 838), (1160, 792), (1222, 716), (1300, 662), (1346, 580), (1420, 520), (1476, 452), (1560, 430), (1650, 412), (1742, 428), (1800, 470), (1826, 566), (1862, 640), (1870, 760), (1908, 852), (1914, 960), (1948, 1034)]


@art("ui-couverture", 2000, 1190, 84)
def cover(c):
    """Front board of the picture book. The island is cut out of it, and shows the real one."""
    whole = poly((-20, -20), (2020, -20), (2020, 1210), (-20, 1210))
    sea = 906
    c.flat(whole, "#1b464e")
    c.plane(whole, (1000, sea), (0.06, -1), 330, "#143740", 0.9)
    # one light on the rock, and the sweep of its beam over the whole board
    lamp = (452, 838)
    beam = knife(lamp, (2040, 250), (2040, 800), off=0)
    c.flat(beam, "#24585d")
    c.plane(beam, lamp, (1, -0.2), 620, "#3b7674", 0.9)
    back = knife(lamp, (-20, 660), (-20, 850), off=0)
    c.flat(back, "#24585d")
    c.plane(back, lamp, (-1, -0.2), 300, "#3b7674", 0.9)

    # the sea in four cuts
    for y, tone, dark in ((sea, "#2a6869", "#215459"), (978, "#235a5f", "#1b474f"), (1062, "#1b4851", "#153a44"), (1140, "#143740", "#102d37")):
        n = 9
        edge = [(-20 + 2060 * i / n, y + (9 if i % 2 else -6) + c.rng.normal(0, 5)) for i in range(n + 1)] if y > sea else [(-20, y), (2040, y)]
        band = poly(*edge, (2040, 1210), (-20, 1210))
        c.flat(band, tone)
        c.plane(band, (900, y + 74), (0.02, -1), 74, dark, 0.7)

    crag = knife((292, 918), (318, 876), (352, 862), (384, 800), (420, 786), (446, 828), (476, 826), (500, 862), (548, 880), (584, 918), off=2, rng=c.rng)
    c.flat(crag, "#16212f")
    c.plane(crag, (424, 850), (-1, -0.25), 90, "#3d5263", 0.9)
    for y, a, b in ((932, 330, 560), (950, 372, 520), (972, 408, 496)):
        c.flat(knife((a, y), (b, y - 3), (b - 26, y + 6), (a + 30, y + 8), rng=c.rng), "#16212f", 0.75)
    for r, k in ((58, 0.16), (30, 0.28)):
        c.shade(ellipse(*lamp, r, r), LAMP, k, r * 0.5)
    c.flat(knife((442, 846), (443, 830), (452, 822), (462, 830), (462, 846), off=0.6, rng=c.rng), "#ffb347")
    for y, w in ((926, 26), (944, 17), (962, 24), (988, 12), (1012, 16)):
        c.flat(knife((452 - w, y), (452 + w, y - 1), (452 + w * 0.5, y + 6), (452 - w * 0.6, y + 7), off=1, rng=c.rng), LAMP, 0.9)

    # the island: a pale cut edge, then nothing
    shape = knife(*ISLAND, off=2.5, rng=c.rng)
    rim = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=26, StrokeJoin=skia.Paint.kMiter_Join)
    with c.moved(12, 12):
        rim.setColor4f(skia.Color4f(*rgb("#0f2a30"), 0.6))
        c.c.drawPath(shape, rim)
    rim.setColor4f(skia.Color4f(*rgb("#efe2c4"), 1))
    c.c.drawPath(shape, rim)
    c.c.drawPath(shape, skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))
    c.flat(knife((690, 1026), (2040, 1024), (2040, 1050), (1500, 1056), (1100, 1050), (716, 1048), rng=c.rng), "#1b4851")
    # what the pale edge leaves on the water
    for y, a, b, k in ((1052, 760, 1930, 0.85), (1078, 900, 1850, 0.6), (1104, 1060, 1790, 0.4), (1134, 1230, 1700, 0.25)):
        x0 = a
        while x0 < b:
            x1 = min(b, x0 + c.rng.uniform(60, 420))
            lean = c.rng.uniform(0.2, 0.8)
            c.flat(knife((x0, y), (x0 + (x1 - x0) * lean, y - 3), (x1, y), (x0 + (x1 - x0) * (1 - lean), y + 5), off=1, rng=c.rng), "#cfd9c4", k * 0.8)
            x0 = x1 + c.rng.uniform(20, 160)
    c.put(sheep(True), 846, 916, 0.62, -9, flip=True)
    c.put(gull(), 1240, 470, 0.5, 6)

    # spine: older cloth, and the hinge
    c.flat(poly((-20, -20), (92, -20), (92, 1210), (-20, 1210)), "#6b4231")
    c.plane(poly((-20, -20), (92, -20), (92, 1210), (-20, 1210)), (34, 600), (-1, 0.02), 60, "#4d2f28", 0.8)
    c.flat(poly((92, -20), (106, -20), (106, 1210), (92, 1210)), "#0f2a30", 0.7)
    c.flat(poly((106, -20), (109, -20), (109, 1210), (106, 1210)), "#3d7f7d", 0.8)
    for y in (70, 96, 1094, 1120):
        c.flat(poly((-4, y), (92, y + 1), (92, y + 8), (-4, y + 7)), OCHRE)


@art("ui-kraft", 900, 1200, 80)
def kraft(c):
    """Right-hand sheet: wrapping paper, and down its side the road, up to the pass."""
    c.paper("#c9aa7e", grain=0.03, mottle=0.03, creases=[(0, 420, 900, 395, 0.7), (300, 0, 330, 1200, 0.6)])
    side = [(662, -20), (648, 380), (622, 760), (596, 1220), (920, 1220), (920, -20)]
    c.shade(poly(*side), "#5a3c24", 0.5, 9, -7, 3)
    with c.within(poly(*side)):
        whole = poly((560, -20), (920, -20), (920, 1220), (560, 1220))
        c.flat(whole, "#2a6164")
        c.plane(whole, (700, 470), (0.08, -1), 420, "#7fa79c", 0.8)
        c.flat(ellipse(752, 236, 44, 44), "#f3e8cd")
        for y, a, b in ((214, 690, 796), (262, 720, 900), (330, 600, 760)):
            c.flat(poly((a, y + 5), ((a + b) / 2, y - 7), (b, y + 3), ((a + b) / 2, y + 10)), "#2a6164" if y < 300 else "#a9c4b4", 0.95)
        def hill(tone, dark, cut, *top):
            path = poly(*top, (920, 1220), (560, 1220))
            c.flat(path, tone)
            c.plane(path, *cut, dark, 0.85)
            return path
        def road(*q):
            path = poly(*q)
            c.flat(path, "#d9c9a2")
            c.plane(path, ((q[0][0] + q[1][0]) / 2, (q[0][1] + q[-1][1]) / 2), (0.6, 1), 90, "#a89a80", 0.7)
        hill("#51607a", "#3a4863", ((800, 400), (1, 0.25), 160), (560, 470), (668, 446), (724, 372), (770, 340), (840, 336), (856, 420), (880, 470), (920, 478))
        hill("#7d8a4e", "#56663f", ((748, 520), (1, 0.4), 220), (560, 560), (650, 520), (740, 500), (812, 506), (920, 548))
        road((770, 503), (782, 503), (764, 556), (806, 618), (786, 620), (738, 558))
        hill("#8a4f33", "#5f3529", ((700, 640), (1, 0.5), 260), (560, 672), (660, 640), (780, 612), (920, 650))
        road((784, 613), (808, 617), (800, 664), (712, 742), (704, 792), (662, 792), (674, 730), (768, 660))
        hill("#1f4f4c", "#153a40", ((760, 850), (1, 0.3), 300), (560, 800), (690, 780), (800, 806), (920, 772))
        road((660, 786), (706, 784), (730, 838), (920, 902), (920, 992), (700, 890))
        c.put(van(), 776, 880, 0.34, 17)
        hill("#122e38", "#0c222c", ((700, 1040), (0.8, 0.6), 200), (560, 960), (650, 952), (760, 1010), (840, 1026), (920, 1070))
        for x, y, h, d in ((664, 960, 64, -10), (676, 962, 88, 5), (690, 968, 58, 16), (822, 1030, 70, -6), (836, 1032, 92, 8), (850, 1036, 60, 20)):
            c.flat(poly((x - 4, y + 8), (x + d, y - h), (x + 5, y + 8)), "#b88d58")
    c.flat(poly(*[(x - 3, y) for x, y in side[:4]], *[(x + 5, y) for x, y in side[3::-1]]), "#efe2c4")


@art("ui-page", 760, 1200, 78)
def page(c):
    """Left-hand sheet, cut out of the van's notebook."""
    c.paper("#f1e8d1", grain=0.012, mottle=0.018, creases=[(0, 610, 760, 590, 0.8), (350, 0, 372, 1200, 0.6)])
    for i in range(33):
        y = 96 + i * 34
        c.line([(-10, y + 1), (280, y - 1), (560, y + 1), (770, y)], "#7f96ab", 2, alpha=0.4)
    c.line([(118, -10), (121, 400), (117, 800), (120, 1210)], "#b0564c", 2.4, alpha=0.5)
    c.cut(poly((-30, -30), (706, -30), (700, 330), (709, 700), (698, 1230), (-30, 1230)))
    for y in (170, 600, 1030):  # punched holes
        c.shade(ellipse(52, y, 15, 15), "#5a4636", 0.35, 3, dx=-2, dy=-2)
        c.cut(ellipse(52, y, 15, 15), out=True)


def sheet(c, x0, y0, x1, y1, tone="#efe4c9", rule="#8a7a58", inset=20, age=0.12):
    """A piece of paper cut with scissors, with a thin rule printed inside. What every frame of the interface is made of."""
    n = lambda a, b: c.rng.uniform(a, b)
    edge = poly((x0 + n(0, 5), y0 + n(0, 6)), (x0 + (x1 - x0) * n(0.3, 0.7), y0 + n(0, 3)), (x1 - n(0, 5), y0 + n(0, 6)), (x1 - n(0, 3), y0 + (y1 - y0) * n(0.3, 0.7)), (x1 - n(0, 6), y1 - n(0, 5)), (x0 + (x1 - x0) * n(0.3, 0.7), y1 - n(0, 3)), (x0 + n(0, 6), y1 - n(0, 6)), (x0 + n(0, 3), y0 + (y1 - y0) * n(0.3, 0.7)))
    c.paper(tone, grain=0.012, mottle=0.016, age=age)
    c.cut(edge)
    if rule:
        i = inset
        c.tube(broken((x0 + i, y0 + i + 2), (x1 - i, y0 + i), (x1 - i - 1, y1 - i), (x0 + i + 1, y1 - i - 1), (x0 + i, y0 + i + 2)), rule, 2.6, alpha=0.75, cap=skia.Paint.kButt_Cap)
    return edge


@art("ui-etiquette", 700, 250)
def label(c):
    """Pasted on the cover, with the van's key hanging over the corner."""
    sheet(c, 16, 18, 676, 232, rule=SEA, inset=18)
    with c.moved(622, 208, -38, 0.62):
        key = [(-20, -9), (118, -9), (118, 26), (98, 26), (98, 9), (84, 9), (84, 20), (66, 20), (66, 9), (-20, 9)]
        for dx, dy, tone, k in ((5, 8, "#1c1626", 0.3), (0, 0, "#7f7a68", 1)):
            with c.moved(dx, dy):
                c.flat(poly(*key), tone, k)
                c.tube(ellipse(-48, 0, 30, 28), tone, 17, k)
        c.flat(poly((-20, -9), (118, -9), (118, -2), (-20, -2)), "#c9c3ac")
        c.tube(broken((-74, -10), (-60, -27), (-38, -28)), "#c9c3ac", 7)


@art("ui-croquis", 560, 380)
def doodle(c):
    """Ishbel's pen, while waiting for the ferry: two sheep and what not to do."""
    pen = "#2c4668"
    for x, y, k in ((300, 170, 1.0), (120, 210, 0.66)):
        fleece = lumpy(x, y, 104 * k, 66 * k, 12, 0.09, c.rng)
        c.tube(fleece, "#f4ecd8", 6)
        c.pencil(fleece, pen, 3.4)
        for _ in range(int(15 * k)):
            a, r = c.rng.uniform(0, 6.3), c.rng.uniform(0, 0.78)
            q, w = (x + math.cos(a) * 100 * k * r, y + math.sin(a) * 60 * k * r), 9 * k
            c.pencil([(q[0] - w, q[1] + 2), (q[0] - w * 0.3, q[1] - w * 0.8), (q[0] + w * 0.6, q[1] - w * 0.3), (q[0] + w * 0.2, q[1] + w * 0.5)], pen, 2.2)
        for lx in (-54, -38, 40, 56):
            c.pencil([(x + lx * k, y + 62 * k), (x + lx * k + 2, y + 128 * k)], pen, 4.4)
        head = smooth([(x - 92 * k, y - 60 * k), (x - 64 * k, y - 42 * k), (x - 74 * k, y + 14 * k), (x - 106 * k, y + 34 * k), (x - 126 * k, y + 16 * k), (x - 120 * k, y - 34 * k)])
        c.c.drawPath(head, skia.Paint(AntiAlias=True, Color=skia.Color(243, 234, 214)))
        with c.within(head):
            for i in range(30):
                c.pencil([(x - 140 * k + i * 4 * k, y - 70 * k), (x - 150 * k + i * 4 * k, y + 44 * k)], pen, 2.4, alpha=0.8)
        c.pencil(head, pen, 3.4, closed=True)
        for d in (-1, 1):
            c.pencil([(x - (92 - d * 24) * k, y - 44 * k), (x - (92 - d * 54) * k, y - 58 * k), (x - (92 - d * 50) * k, y - 40 * k), (x - (92 - d * 24) * k, y - 34 * k)], pen, 3)
    for i in range(26):
        x = 40 + i * 19 + c.rng.normal(0, 4)
        c.pencil([(x, 316), (x + c.rng.normal(0, 6), 292)], pen, 2.4, alpha=0.7)
    c.pencil([(20, 318), (180, 312), (360, 320), (540, 312)], pen, 2.6)
    horn = [(448, 66), (486, 60), (524, 36), (528, 104), (488, 86), (450, 84)]
    c.pencil(poly(*horn), pen, 3)
    c.pencil(ellipse(438, 75, 14, 14), pen, 3)
    for a in (-0.5, 0, 0.5):
        c.pencil([(534 , 70 + a * 40), (552, 70 + a * 70)], pen, 2.4)
    for k in (1, -1):
        c.stroke([(434, 70 - 44 * k), (484, 72), (536, 72 + 44 * k)], 7, MADDER, dry=0.4, taper=0.3)


# ---------- Voices ----------
@art("ui-bulle", 1400, 440)
def bubble(c):
    """Worn paper on a teal card, with a thin rule inside."""
    c.flat(poly((14, 26), (640, 14), (1386, 22), (1378, 230), (1388, 420), (700, 428), (18, 416), (24, 200)), "#1f4a50")
    top = Sheet(1400, 440, 6)
    sheet(top, 36, 38, 1364, 402, tone=CREAM, inset=22)
    c.put(top, 700, 220)


@art("ui-icone", 128, 128)
def icon(c):
    """The lamp on the rock, for the tab of the browser."""
    c.fill(rounded(4, 4, 124, 124, 22, 0, c.rng), "#1d4f59", light=0.2, feather=1)
    c.flat(poly((64, 50), (124, 18), (124, 74)), "#3b7f86", 0.8)
    c.flat(poly((64, 50), (4, 22), (4, 72)), "#3b7f86", 0.8)
    c.flat(poly((22, 104), (40, 60), (58, 44), (80, 52), (108, 104)), "#141f2c")
    c.flat(poly((22, 104), (40, 60), (58, 44), (52, 104)), "#3a4b5c")
    c.flat(poly((54, 44), (64, 34), (76, 44), (75, 62), (55, 62)), "#ffa630")


@art("ui-pointe", 130, 110)
def nib(c):
    c.flat(poly((8, 112), (68, 6), (122, 112)), "#1f4a50")


def wood(c, shape, tone, angle=0, size=30, feather=3, knots=0):
    path = shape if isinstance(shape, skia.Path) else poly(*shape)
    c.fill(path, tone, angle=angle, size=size, tones=[mix(tone, "#e8c890", 0.16), mix(tone, "#21151a", 0.22), mix(tone, "#7a3f2a", 0.2)], light=0.25, feather=feather, spread=0.03)
    b = path.getBounds()
    with c.within(path):
        a = math.radians(angle)
        for _ in range(int(b.width() * b.height() / 15000)):
            x, y, n = c.rng.uniform(b.left(), b.right()), c.rng.uniform(b.top(), b.bottom()), c.rng.uniform(120, 420)
            c.line([(x, y), (x + math.cos(a) * n / 2, y + math.sin(a) * n / 2 + c.rng.normal(0, 3)), (x + math.cos(a) * n, y + math.sin(a) * n)], mix(tone, "#1e1218", 0.55), c.rng.uniform(1.2, 3), alpha=0.35)


def index_card(c, tone, age, seed, lines=9, top=118, step=62, red=True, creases=()):
    """Blank printed form. Text is laid over it by the page."""
    edge = rounded(14, 14, c.w - 14, c.h - 14, 20, 2.2, c.rng)
    c.paper(tone, grain=0.03, mottle=0.028, age=age, creases=creases)
    if red:
        c.line([(34, top - 4), (c.w / 2, top - 1), (c.w - 34, top - 5)], "#a8483f", 3.4, alpha=0.75)
        c.line([(34, top + 5), (c.w / 2, top + 7), (c.w - 34, top + 4)], "#a8483f", 1.6, alpha=0.6)
    for i in range(1, lines):
        y = top + i * step
        if y < c.h - 40:
            c.line([(34, y), (c.w * 0.4, y + 1.5), (c.w - 34, y)], "#6d86a0", 1.9, alpha=0.5)
    c.cut(edge)


@art("ui-fiche-note", 1180, 620)
def note_card(c):
    """What Ishbel writes to you."""
    index_card(c, "#efe5c8", 0.3, 5, lines=11, top=80, step=52)
    tea(c, 1066, 92, 58, 0.26)
    c.grain(0.03)


@art("ui-boite-bord", 1500, 210)
def lip(c):
    """Front board of the card box."""
    wood(c, [(10, 26), (520, 14), (1000, 20), (1488, 12), (1496, 230), (4, 230)], "#7a5238", 0, 34, feather=4)
    c.stroke([(10, 30), (520, 18), (1000, 24), (1490, 16)], 15, "#b58a5c", dry=0.35, taper=0.06)
    c.stroke([(14, 44), (520, 33), (1000, 38), (1486, 31)], 6, "#3a2424", dry=0.4, taper=0.06, alpha=0.7)
    frame = [(596, 74), (904, 70), (908, 178), (592, 182)]
    c.shade(poly(*frame), "#1c1016", 0.5, 6, 0, 6)
    c.fill(poly(*frame), "#a48d57", angle=4, size=14, tones=["#c7b27a", "#7e6a3e"], light=0.4, feather=2)
    c.fill(poly((616, 92), (884, 89), (887, 162), (613, 166)), "#efe5c8", size=20, feather=1.6)
    c.type("Fiches de prêt", 750, 143, 62, INK, "hand", 0.5, worn=0.2, fit=236)
    for x in (604, 896):
        c.fill(ellipse(x, 127, 5, 5), "#4c3d26", size=4, feather=1)
    c.grain(0.05)


# ---------- The box of cards ----------
@art("ui-boite", 1800, 820, 80)
def box(c):
    """Seen from the front and above: the pack of cards going back, wood on both sides."""
    c.fill(poly((130, 40), (1670, 40), (1800, 820), (0, 820)), "#20151b", size=50, tones=["#2a1c22"], feather=6)
    rows = 34
    for i in range(rows):
        t = i / (rows - 1)
        y = 96 + 560 * t ** 1.25
        half = 700 + 150 * t
        x0, x1 = 900 - half + c.rng.normal(0, 8), 900 + half + c.rng.normal(0, 8)
        tone = ["#e8dcbd", "#dfd0aa", "#eee4ca", "#d5c49a", "#cfc3a6", "#c9b283"][int(c.rng.integers(6))]
        tone = mix("#5b4638", tone, 0.42 + 0.58 * t)
        if c.rng.random() < 0.34:
            tx, tw = c.rng.uniform(x0 + 20, x1 - 190), c.rng.uniform(110, 170)
            c.fill(poly((tx, y + 6), (tx + 12, y - 26 - 8 * t), (tx + tw - 12, y - 27 - 8 * t), (tx + tw, y + 6)), mix(tone, ["#7d9a93", "#b9a05a", "#a56d63", "#8f7f9d"][int(c.rng.integers(4))], 0.45), angle=2, size=10, feather=2)
        sag = c.rng.normal(0, 3)
        c.fill(poly((x0, y), (900, y + sag), (x1, y + c.rng.normal(0, 3)), (x1, y + 60), (x0, y + 60)), tone, angle=1, size=16, tones=[mix(tone, "#7a5a3a", 0.18)], feather=1.6, spread=0.02)
        c.stroke([(x0, y + 26), (900, y + 28 + sag), (x1, y + 26)], 22, "#3a2824", dry=0.4, taper=0.05, alpha=0.35)
    for flip in (0, 1):
        f = (lambda x: 1800 - x) if flip else (lambda x: x)
        wood(c, [(f(96), 10), (f(196), 24), (f(108), 820), (f(-10), 820)], "#7c5338" if not flip else "#64412f", 96 if not flip else 84, 26, feather=4)
        c.stroke([(f(196), 24), (f(150), 420), (f(108), 820)], 12, "#b58a5c", dry=0.4, taper=0.05)
        c.stroke([(f(210), 40), (f(166), 420), (f(126), 820)], 16, "#1c1016", dry=0.2, taper=0.05, alpha=0.5)
    c.shade(poly((160, 20), (1640, 20), (1620, 150), (180, 150)), "#160d14", 0.55, 40)
    c.grain(0.05)


@art("ui-fiche", 1240, 780)
def loan_form(c):
    index_card(c, "#eadfc0", 0.3, 9, lines=0, top=112, creases=[(0, 520, 1240, 500, 0.35)])
    for i in range(9):  # loans on the right
        c.line([(640, 200 + i * 60), (900, 201 + i * 60), (1200, 199 + i * 60)], "#6d86a0", 2, alpha=0.55)
    for x in (632, 1016):
        c.line([(x, 122), (x + 2, 440), (x - 1, 748)], "#a8483f", 2, alpha=0.5)
    c.line([(640, 152), (1200, 152)], "#a8483f", 2, alpha=0.5)
    c.shade(ellipse(1180, 62, 14, 14), "#5a4030", 0.4, 3, -2, -2)
    c.c.drawPath(ellipse(1180, 62, 14, 14), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))
    c.grain(0.03)


@art("ui-fiche-vieille", 1240, 780)
def old_form(c):
    """1961. Handled every autumn since."""
    c.paper("#dcc48c", grain=0.05, mottle=0.06, age=0.85, creases=[(0, 400, 1240, 384, 1.5), (612, 0, 628, 780, 1.4), (0, 120, 190, 0, 1.1), (1060, 780, 1240, 610, 1.2)])
    for i in range(9):
        c.line([(640, 200 + i * 60), (900, 202 + i * 60), (1200, 199 + i * 60)], "#7d6a4c", 2, alpha=0.5)
    c.line([(34, 110), (600, 114), (1200, 109)], "#8c4a38", 3.4, alpha=0.6)
    for x in (632, 1016):
        c.line([(x, 122), (x + 2, 440), (x - 1, 748)], "#8c4a38", 2, alpha=0.4)
    edge = c.trimmed(16, 16, 1224, 764, rough=4)
    c.cut(edge)
    c.cut(smooth([(1140, 790), (1172, 736), (1206, 716), (1250, 690), (1260, 800)]), out=True)
    for x, y, r in ((612, 330, 88), (560, 500, 80)):  # mended with tape
        with c.moved(x, y, r):
            c.shade(poly((-90, -21), (88, -20), (91, 20), (-88, 22)), "#c9a85c", 0.55, 1.5)
            c.line([(-90, -20), (0, -21), (88, -20)], "#8f6f35", 2, alpha=0.4)
            c.line([(-88, 21), (0, 21), (90, 20)], "#8f6f35", 2, alpha=0.4)
    c.grain(0.06)


def tea(c, x, y, r, a=0.32):
    c.shade(ellipse(x, y, r, r * 0.97), "#8a5a34", a * 0.25, 8)
    c.tube(ellipse(x, y, r, r * 0.97), "#7d4c2a", r * 0.075, alpha=a)
    c.tube(ellipse(x + 3, y - 2, r * 0.94, r * 0.92), "#7d4c2a", r * 0.03, alpha=a)
    for k in range(5):
        c.shade(ellipse(x + c.rng.normal(0, r * 1.3), y + c.rng.normal(0, r * 1.2), r * 0.05, r * 0.05), "#7d4c2a", a, 1)


def tape(c, x, y, w, rot, tone="#dcc88e"):
    with c.moved(x, y, rot):
        c.shade(poly((-w / 2, -17), (w / 2, -16), (w / 2 + 3, 16), (-w / 2 - 2, 17)), tone, 0.75, 1.2)
        c.line([(-w / 2, -10), (0, -9), (w / 2, -10)], "#fff6d8", 3, alpha=0.5)


# Whatever happened to each card on the way
@art("ui-usure-ishbel", 1240, 780)
def wear_ishbel(c):
    """Tea, and the only photo of her there is: van, and a thumb."""
    tea(c, 1096, 640, 84, 0.26)
    pen = "#2c4668"
    for x in (398, 506):
        c.pencil(ellipse(x, 280, 44, 40), pen, 4.4)
    c.pencil([(441, 274), (452, 262), (463, 274)], pen, 4)
    c.pencil([(356, 268), (340, 236), (372, 214), (420, 206)], pen, 3.4)
    c.pencil([(549, 268), (580, 240), (560, 212), (520, 206)], pen, 3.4)
    c.pencil([(380, 268), (392, 256)], pen, 2.6, alpha=0.6)
    c.pencil([(488, 268), (500, 256)], pen, 2.6, alpha=0.6)
    with c.moved(196, 262, -4):
        frame = poly((-140, -126), (140, -126), (140, 146), (-140, 146))
        c.shade(frame, "#3a2620", 0.4, 8, 4, 8)
        c.c.drawPath(frame, skia.Paint(AntiAlias=True, Color=skia.Color(250, 244, 230)))
        shot = Sheet(248, 220, 3)
        shot.fill(poly((-9, -9), (260, -9), (260, 120), (-9, 120)), "#b9cbc8", angle=4, size=24, tones=["#d3dcd2"], feather=1)
        shot.fill(poly((-9, 104), (120, 92), (260, 110), (260, 230), (-9, 230)), "#8a7347", angle=2, size=22, tones=["#a58c56", "#6b6a3f"], feather=3)
        shot.put(van(), 112, 112, 0.66, 2)
        shot.shade(ellipse(246, 206, 92, 74), "#d69c80", 0.95, 12)
        shot.shade(ellipse(252, 216, 62, 50), "#e6b79a", 0.8, 14)
        c.put(shot, 0, -2)
    tape(c, 200, 132, 96, 3)


@art("ui-usure-iain", 1240, 780)
def wear_iain(c):
    """Paper clip, a fingerprint of engine grease, and his boat."""
    pen = "#2c4668"
    c.c.translate(0, -22)
    c.pencil(broken((362, 330), (566, 322), (536, 376), (388, 380), (362, 330)), pen, 3.2)
    c.pencil(broken((404, 328), (408, 288), (500, 285), (506, 324)), pen, 3)
    c.pencil(broken((436, 286), (438, 244), (464, 243), (468, 285)), pen, 3)
    c.pencil([(452, 238), (470, 212), (452, 190), (486, 170), (528, 178)], pen, 2.6, alpha=0.7)
    for x in (422, 448, 474):
        c.pencil(ellipse(x, 306, 6, 6), pen, 2.6)
    for k in range(3):
        c.pencil([(340 + i * 22 + k * 8, 396 + k * 13 + (0 if i % 2 else 7)) for i in range(11 - k)], pen, 2.6, alpha=0.8)
    c.c.translate(0, 22)
    for x, y, k, a in ((70, 700, 1.0, 0.34), (118, 728, 0.8, 0.2)):
        for r in range(5, 34, 5):
            c.pencil(ellipse(x, y, r * k * 0.8, r * k), "#2c2a34", 2.6, alpha=a)
    with c.moved(204, 92, 7):
        steel, dark = "#b9c1c6", "#4d545e"
        clip = [(0, 96), (0, 10), (18, -14), (38, 10), (38, 124), (22, 142), (8, 124), (8, 30)]
        c.tube(clip, dark, 9, alpha=0.5)
        c.tube(clip, steel, 6)
        c.line(clip, "#f4f6f2", 2)


@art("ui-usure-calum", 1240, 780)
def wear_calum(c):
    """The dog has read it. One of the eleven gates."""
    pen = "#2c4668"
    for x in (352, 560):
        c.pencil(broken((x, 380), (x + 2, 214)), pen, 5)
    for y in (240, 272, 304, 336):
        c.pencil([(352, y), (456, y + 3), (560, y - 1)], pen, 3)
    c.pencil(broken((354, 340), (558, 238)), pen, 3)
    for i in range(18):
        c.pencil([(336 + i * 14, 392), (338 + i * 14 + c.rng.normal(0, 5), 374)], pen, 2.4, alpha=0.7)
    c.type("× 11", 420, 206, 52, "#97352f", "hand", rot=-6)
    for x, y, r, k in ((548, 664, 18, 1.0), (440, 722, 6, 0.85)):
        with c.moved(x, y, r, k):
            for px, py, a, b in ((0, 12, 27, 22), (-31, -18, 10, 14), (-11, -34, 10, 15), (12, -34, 10, 15), (32, -17, 10, 14)):
                c.shade(ellipse(px, py, a, b), "#5a4430", 0.62, 2.4)
                c.dabs(ellipse(px, py, a, b), ["#4a3727", "#6d553b"], 5, 7)
    c.shade(smooth([(1090, 716), (1150, 690), (1206, 700), (1196, 742), (1120, 752)]), "#6d553b", 0.3, 5)


@art("ui-usure-effie", 1240, 780)
def wear_effie(c):
    """Lamp oil, a scorched corner, a used match, and the window."""
    pen = "#2c4668"
    c.shade(ellipse(462, 296, 66, 74), LAMP, 0.34, 24)
    c.pencil(broken((374, 196), (552, 190), (556, 386), (372, 390), (374, 196)), pen, 4)
    c.pencil(broken((462, 194), (464, 388)), pen, 2.6, alpha=0.7)
    c.pencil(broken((374, 290), (554, 286)), pen, 2.6, alpha=0.7)
    c.pencil(broken((356, 392), (572, 388)), pen, 4.4)
    c.pencil(smooth([(436, 386), (440, 356), (462, 346), (486, 356), (490, 386)]), pen, 3)
    c.pencil(smooth([(444, 344), (442, 300), (462, 268), (482, 300), (480, 344)]), pen, 3)
    c.fill(smooth([(456, 338), (453, 318), (463, 296), (472, 318), (468, 338)]), "#f0932e", size=6, tones=["#ffd98a"], feather=2)
    c.shade(smooth([(470, 580), (560, 560), (604, 640), (560, 720), (470, 710), (430, 640)]), "#a8853f", 0.2, 7)
    c.shade(smooth([(490, 580), (550, 566), (580, 620), (550, 676), (480, 668)]), "#a8853f", 0.16, 4)
    c.shade(smooth([(10, 690), (60, 712), (112, 790), (0, 790)]), "#2a1a14", 0.85, 9)
    c.shade(smooth([(0, 650), (90, 690), (160, 800), (0, 800)]), "#6a4020", 0.4, 16)
    with c.moved(140, 388, -7):
        c.stroke([(0, 0), (60, 2), (120, -1)], 9, "#c8a874", dry=0.2, taper=0.05)
        c.line([(0, 5), (60, 7), (118, 4)], "#7d5a36", 2, alpha=0.6)
        c.stroke([(-26, 1), (8, 0)], 10, "#211a20", dry=0.2, taper=0.1)
        c.shade(ellipse(-27, 1, 8, 7), "#191318", 0.95, 1)


@art("ui-usure-sorti", 1240, 780)
def wear_sorti(c):
    """A house with no roof, in the pencil of somebody who knew it with one."""
    p = "#4c4350"
    for pts in ([(64, 380), (70, 250), (150, 226)], [(330, 238), (346, 382)], [(64, 380), (200, 386), (346, 382)], [(150, 226), (170, 256), (210, 250), (240, 268), (282, 246), (330, 238)],
                [(150, 226), (152, 180), (188, 178), (190, 252)], [(160, 380), (162, 308), (202, 306), (204, 382)], [(92, 330), (92, 292), (128, 290), (130, 330), (92, 330)], [(248, 330), (247, 294), (292, 292), (294, 330), (248, 331)]):
        c.pencil(broken(*pts), p, 3.4)
    c.pencil(broken((52, 254), (200, 136), (352, 240)), p, 2.4, alpha=0.32)
    for i in range(34):
        x, y = c.rng.uniform(72, 336), c.rng.uniform(268, 374)
        c.pencil([(x, y), (x + 12, y - 1)], p, 1.8, alpha=0.45)
    for i in range(26):
        x = 40 + i * 13
        c.pencil([(x, 398), (x + c.rng.normal(2, 4), 382)], p, 2.2, alpha=0.6)
    tea(c, 1100, 640, 74, 0.26)


def polaroid(c, x, y, rot, shot):
    with c.moved(x, y, rot):
        frame = poly((-140, -126), (140, -126), (140, 146), (-140, 146))
        c.shade(frame, "#3a2620", 0.4, 8, 4, 8)
        c.c.drawPath(frame, skia.Paint(AntiAlias=True, Color=skia.Color(250, 244, 230)))
        c.put(shot, 0, -2)


@art("ui-usure-una", 1240, 780)
def wear_una(c):
    """Her window, lit. And the sauce."""
    s = Sheet(248, 220, 3)
    s.fill(poly((-9, -9), (260, -9), (260, 230), (-9, 230)), "#2c3a52", angle=8, size=26, tones=["#22304a", "#3a4a62"], feather=1)
    s.fill(poly((26, 66), (222, 60), (226, 230), (22, 230)), "#4a5a5e", angle=88, size=18, tones=["#56686a"], feather=3)
    s.fill(poly((10, 72), (124, 18), (240, 66)), "#262c3c", angle=-20, size=13, feather=3)
    s.shade(poly((44, 104), (150, 102), (152, 178), (42, 180)), LAMP, 0.7, 18)
    s.fill(poly((48, 106), (148, 104), (150, 172), (46, 174)), "#f2b45a", angle=88, size=13, tones=["#ffd98a", "#e09a40"], feather=2)
    for i, (h, t) in enumerate([(24, "#7d332f"), (30, "#2f6f6a"), (20, "#33496a"), (28, "#5b3a4a"), (25, "#7d332f"), (31, "#48603a"), (22, "#33496a")]):
        s.fill(poly((54 + i * 13, 170 - h), (65 + i * 13, 170 - h), (65 + i * 13, 171), (54 + i * 13, 171)), t, size=5, feather=1.4)
    s.line([(98, 104), (98, 172)], "#33272e", 4)
    s.fill(poly((166, 116), (204, 115), (206, 220), (166, 221)), "#7d332f", angle=88, size=11, feather=2)
    s.shade(poly((30, 190), (160, 188), (190, 226), (10, 226)), LAMP, 0.4, 12)
    polaroid(c, 196, 262, -3, s)
    tape(c, 190, 132, 96, -5)
    pen = "#2c4668"
    c.pencil(smooth([(384, 268), (390, 352), (430, 376), (500, 374), (530, 350), (534, 266)], False), pen, 4)
    c.pencil(ellipse(459, 266, 76, 17), pen, 4)
    for x in (372, 546):
        c.pencil([(x + (12 if x < 459 else -12), 288), (x, 292), (x + (12 if x < 459 else -12), 308)], pen, 3.4)
    c.pencil([(476, 262), (520, 196), (548, 168)], pen, 5)
    for x in (430, 462):
        c.pencil([(x, 238), (x + 9, 218), (x - 6, 200), (x + 5, 182)], pen, 2.6, alpha=0.7)
    for x, y, r in ((548, 700, 34), (590, 664, 9), (500, 726, 7), (604, 716, 5), (1130, 706, 13), (1154, 684, 5)):
        c.shade(smooth([(x - r, y), (x - r * 0.4, y - r * 0.9), (x + r * 0.8, y - r * 0.6), (x + r, y + r * 0.4), (x, y + r * 0.8)]), "#a2402c", 0.5, 2)
        c.tube(smooth([(x - r, y), (x - r * 0.4, y - r * 0.9), (x + r * 0.8, y - r * 0.6), (x + r, y + r * 0.4), (x, y + r * 0.8)]), "#7d2c20", 2.4, alpha=0.4)


@art("ui-usure-catriona", 1240, 780)
def wear_catriona(c):
    """She drew on it. The rock, the lamp, and somebody reading, in three felt pens."""
    s = Sheet(248, 220, 3)
    s.paper("#f3ecd8", grain=0.03)
    for i in range(34):  # night, filled in with a blue pencil
        s.pencil([(-6 + i * 8, 4), (6 + i * 8, 60), (-2 + i * 8, 150 + s.rng.normal(0, 6))], "#33588a", 5, alpha=0.75)
    s.fill(smooth([(50, 176), (76, 116), (120, 92), (160, 108), (196, 176)]), "#4a4452", angle=60, size=9, tones=["#5d5666"], feather=3)
    s.fill(ellipse(124, 76, 15, 17), "#ffd34a", size=6, feather=2)
    for i in range(9):
        a = i / 9 * math.tau
        s.line([(124 + math.cos(a) * 21, 76 + math.sin(a) * 23), (124 + math.cos(a) * 36, 76 + math.sin(a) * 38)], "#ffd34a", 5)
    s.pencil(ellipse(150, 82, 7, 7), "#97352f", 3)
    s.pencil([(150, 90), (152, 108)], "#97352f", 3.4)
    s.pencil([(152, 96), (138, 98)], "#97352f", 3)
    s.fill(poly((130, 92), (142, 90), (143, 100), (131, 102)), "#2f7f4a", size=4, feather=1.4)
    for k in range(4):
        s.pencil([(i * 22 - 4, 178 + k * 12 + (0 if i % 2 else 8)) for i in range(13)], "#2f7470", 4)
    polaroid(c, 196, 262, 4, s)
    tape(c, 206, 130, 90, 9)
    green = "#2f7f4a"
    for x, y, r in ((390, 200, 17), (470, 172, 12), (546, 214, 20), (436, 252, 10)):
        pts = [(x + math.cos(math.radians(-90 + i * 144)) * r, y + math.sin(math.radians(-90 + i * 144)) * r) for i in range(6)]
        c.pencil(broken(*pts), green, 3)
    for i, w in enumerate((0, 0, 0, 34)):  # V, in Morse
        x = 376 + i * 40
        c.pencil(broken((x, 330), (x + max(w, 3), 329)), green, 9)
    c.type("× 9", 510, 352, 62, green, "hand", rot=-8)
    c.pencil(ellipse(548, 332, 54, 34), green, 3)


@art("ui-intercalaire", 1200, 210)
def divider(c):
    """A card standing in the box, only its top shows."""
    c.paper("#e2d4ac", grain=0.04, mottle=0.03, age=0.25)
    c.cut(poly((8, 12), (400, 9), (800, 14), (1192, 10), (1196, 220), (4, 220)))
    c.shade(poly((0, 100), (1200, 100), (1200, 220), (0, 220)), "#3a2418", 0.5, 34)
    c.stroke([(10, 15), (600, 14), (1190, 14)], 5, "#fff6da", dry=0.5, taper=0.05)
    c.grain(0.04)


@art("ui-onglet", 380, 110)
def tab(c):
    c.paper("#e6d9b4", grain=0.04, mottle=0.03)
    c.cut(poly((6, 112), (30, 18), (44, 8), (336, 7), (350, 18), (374, 112)))
    c.shade(poly((-10, 88), (390, 88), (390, 130), (-10, 130)), "#7a5a3a", 0.25, 10)
    c.line([(36, 14), (190, 11), (344, 14)], "#fff8e0", 4, alpha=0.8)
    c.grain(0.04)


@art("ui-tampon", 420, 560)
def stamp(c):
    """Date stamp: turned handle, brass collar, rubber foot."""
    c.fill(smooth([(210, 14), (272, 40), (282, 104), (250, 164), (240, 236), (256, 300), (164, 300), (180, 236), (170, 164), (138, 104), (148, 40)]), "#6b3a30", angle=88, size=24, tones=["#7f4a3a", "#522a26"], light=0.3, feather=3)
    c.stroke([(172, 60), (166, 100), (190, 160), (196, 270)], 17, "#c08a76", dry=0.6, taper=0.4)
    c.fill(poly((150, 296), (270, 296), (282, 342), (138, 342)), "#b09a5c", angle=2, size=16, tones=["#d3bf86", "#86713f"], light=0.4, feather=2)
    c.fill(poly((92, 340), (328, 340), (346, 440), (74, 440)), "#40464f", angle=2, size=22, tones=["#535b66", "#30353d"], light=0.5, feather=3)
    c.stroke([(104, 356), (214, 352), (316, 356)], 9, "#8d97a0", dry=0.5)
    c.fill(poly((80, 438), (340, 438), (336, 476), (84, 476)), "#7d3f3a", angle=1, size=12, tones=["#5e2d2d"], feather=2)
    c.grain(0.05)


@art("ui-encre", 600, 200)
def ink(c):
    """How evenly a stamp prints. Used as a mask."""
    n = 0.5 * noise(600, 200, 3, 3, c.rng) + 0.8 * noise(600, 200, 38, 30, c.rng)
    a = np.clip(1.12 - 0.42 * np.clip(n + 0.35, 0, 3), 0.12, 1)
    c.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(np.dstack([np.full((200, 600, 3), 255, np.uint8), (a * 255).astype(np.uint8)])), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType), 0, 0)


# ---------- Things in the satchel ----------
def lit(c, path, blur=16, dark=0.4, light=0.35, d=12):
    """Weight: shade gathers at the lower right, light catches the upper left."""
    b = path.getBounds()
    big = skia.Path(path)
    big.addRect(b.makeOutset(80, 80))
    big.setFillType(skia.PathFillType.kEvenOdd)
    with c.within(path):
        c.shade(big, "#1a1228", dark, blur, -d, -d)
        c.shade(big, "#fff3d0", light, blur * 0.7, d * 0.7, d * 0.7)


def rod(a, b, wa, wb=None):
    """Tapered bar between two points."""
    wb = wa if wb is None else wb
    L = math.dist(a, b)
    nx, ny = (a[1] - b[1]) / L, (b[0] - a[0]) / L
    return poly((a[0] + nx * wa, a[1] + ny * wa), (b[0] + nx * wb, b[1] + ny * wb), (b[0] - nx * wb, b[1] - ny * wb), (a[0] - nx * wa, a[1] - ny * wa))


@art("ui-carte", 420, 420)
def thing_map(c):
    left, mid, right = [(38, 116), (146, 70), (150, 306), (46, 352)], [(146, 70), (272, 112), (270, 350), (150, 306)], [(272, 112), (384, 66), (376, 298), (270, 350)]
    for i, panel in enumerate((left, mid, right)):
        c.fill(poly(*panel), CREAM, size=20, feather=3)
    island = smooth([(86, 220), (104, 170), (150, 180), (176, 138), (232, 140), (250, 176), (316, 160), (346, 206), (318, 262), (262, 258), (234, 304), (180, 292), (150, 248), (110, 262)])
    whole = poly((54, 126), (147, 86), (271, 128), (370, 88), (363, 284), (269, 333), (150, 290), (60, 333))
    with c.within(whole):
        c.fill(whole, "#3f7f80", angle=12, size=24, tones=["#326a70", "#569490"], feather=2)
        c.tube(island, "#9cc7bb", 12, alpha=0.5)
        c.fill(island, "#8c5a3c", angle=40, size=20, tones=["#7a7a45", "#a5713f", "#5f6a3e"], feather=5)
        c.dabs(smooth([(200, 170), (238, 170), (240, 230), (206, 240)]), ["#8f8a88", "#6f6a72"], 9, 13, angle=70)
        c.line([(108, 226), (150, 214), (196, 232), (232, 204), (286, 214), (334, 196)], CREAM, 6)
        c.line([(196, 232), (206, 270)], CREAM, 5)
    for x, y in ((108, 226), (232, 204), (334, 196)):
        c.fill(ellipse(x, y, 8, 8), MADDER, size=5, feather=1.5)
    with c.within(poly(*mid)):
        c.shade(poly(*mid), "#1a1228", 0.26, 12)
    for pts, tone in (([(146, 70), (150, 306)], "#fff8e2"), ([(272, 112), (270, 350)], "#4a3830")):
        c.line(pts, tone, 4, alpha=0.6)
    lit(c, poly(*left), 10, 0.18, 0.2, 6)
    lit(c, poly(*right), 10, 0.22, 0.25, 6)


@art("ui-fiches", 420, 420)
def thing_cards(c):
    for i, (x, y, r, tone) in enumerate([(210, 176, -5, "#cdbb90"), (232, 170, 7, "#dccca4"), (200, 184, -2, "#e6dab8"), (216, 196, 3, "#efe5c8")]):
        with c.moved(x, y, r):
            card = Sheet(300, 250, 5 + i)
            card.paper(tone, grain=0.03)
            card.cut(poly((20, 58), (30 + i * 52, 56), (40 + i * 52, 26), (110 + i * 48, 26), (120 + i * 48, 56), (280, 58), (278, 240), (22, 240)))
            card.line([(34, 86), (150, 88), (266, 85)], "#a8483f", 3, alpha=0.7)
            for k in range(3):
                card.line([(34, 106 + k * 18), (266, 105 + k * 18)], "#6d86a0", 2, alpha=0.6)
            c.shade(poly((-128, -66), (134, -66), (134, 110), (-128, 110)), "#20151b", 0.28, 7)
            c.put(card, 0, 0)
    c.type("Iain", 298, 134, 27, INK, "hand", rot=3)
    side = poly((336, 226), (384, 196), (376, 334), (330, 380))
    wood(c, side, "#5a3a2b", 80, 16)
    front = poly((44, 230), (338, 224), (332, 382), (56, 384))
    wood(c, front, "#85593b", 1, 24)
    lit(c, front, 14, 0.42, 0.3)
    c.stroke([(44, 236), (190, 231), (384, 200)], 11, "#c2986a", dry=0.35, taper=0.06)
    c.fill(poly((130, 282), (252, 280), (252, 334), (130, 336)), "#b09a5c", size=11, tones=["#d3bf86"], feather=2)
    c.fill(poly((140, 291), (242, 289), (242, 326), (140, 327)), CREAM, size=11, feather=1.5)
    c.line([(154, 309), (190, 304), (228, 311)], INK, 4)
    c.shade(poly((330, 226), (344, 220), (340, 380), (328, 382)), "#160d14", 0.4, 5)


@art("ui-klaxon", 420, 420)
def thing_horn(c):
    c.fill(smooth([(34, 262), (54, 210), (104, 196), (138, 226), (128, 280), (86, 304), (46, 296)]), "#30272f", angle=30, size=20, tones=["#463a42", "#221b24"], feather=3)
    c.stroke([(56, 238), (78, 216), (104, 214)], 13, "#8b7d84", dry=0.6)
    bell = smooth([(170, 212), (246, 172), (316, 96), (352, 60), (366, 160), (352, 276), (300, 252), (240, 234), (180, 246)])
    c.fill(rod((122, 240), (190, 226), 17, 15), "#a58a45", angle=-10, size=9, tones=["#c9b06a", "#7e6630"], feather=2)
    c.fill(bell, "#b0924a", angle=-28, size=24, tones=["#ccb06a", "#8d7236", "#d9c58a"], light=0.3, feather=3)
    lit(c, bell, 16, 0.5, 0.45, 13)
    c.stroke([(196, 214), (262, 176), (330, 104)], 11, "#f1e4b4", dry=0.55, taper=0.6)
    mouth = ellipse(354, 168, 22, 112)
    c.fill(mouth, "#6d5628", angle=88, size=15, tones=["#4c3a20", "#8b7134"], feather=2.5)
    c.tube(mouth, "#d9c58a", 9)
    c.tube(mouth, "#7e6630", 2.5, alpha=0.8)
    for x in (150, 172):
        c.line([(x, 218), (x + 5, 236), (x + 2, 254)], "#6d5628", 8)
    c.tube([(168, 250), (160, 300), (200, 326), (250, 304), (246, 244)], "#7e6630", 13)
    c.tube([(168, 250), (160, 300), (200, 324), (248, 302), (246, 244)], "#c9b06a", 7)


@art("ui-roue", 420, 420)
def thing_wheel(c):
    """The steering wheel, thin and too big, with tape where the hands go."""
    for a in (90, 212, 328):
        x, y = 210 + math.cos(math.radians(a)) * 150, 212 + math.sin(math.radians(a)) * 146
        c.fill(rod((210, 216), (x, y), 19, 12), "#8d8a83", angle=a, size=9, tones=["#b5b0a4", "#66635f"], feather=2)
    ring = ellipse(210, 210, 160, 156)
    c.tube(ring, "#1d1a22", 33)
    c.tube(ring, "#3a3238", 24)
    c.stroke([(74, 150), (116, 88), (186, 58), (262, 66), (318, 106)], 10, "#8a7f82", dry=0.7, taper=0.8)
    c.stroke([(110, 322), (160, 354), (224, 364), (292, 338)], 9, "#5e5359", dry=0.7, taper=0.8)
    for a in (196, 344):
        for k in range(5):
            b = math.radians(a + k * 4.5 - 9)
            c.line([(210 + math.cos(b) * r, 210 + math.sin(b) * r * 0.975) for r in (142, 160, 177)], "#c9b99a", 11)
    c.fill(ellipse(210, 214, 45, 43), "#2f5f5d", angle=20, size=13, tones=["#3d7472", "#244b4a"], light=0.4, feather=2)
    c.stroke([(184, 200), (206, 188), (232, 194)], 8, "#a9c9bd", dry=0.6)


@art("ui-manette", 640, 440)
def thing_pad(c):
    """The pad on the settings page. Its buttons are drawn over it by src/ui/padPicture.js, which knows where they go."""
    for s in (1, -1):
        x = lambda v: 320 + s * (v - 320)
        c.fill(smooth([(x(86), 66), (x(146), 46), (x(208), 60), (x(214), 116), (x(82), 122)]), "#1d3d44", angle=4, size=14, tones=["#26505a"], feather=2.5)
    body = smooth([(74, 128), (126, 92), (214, 88), (320, 96), (426, 88), (514, 92), (566, 128), (602, 236), (614, 344), (588, 408), (540, 410),
                   (492, 356), (430, 326), (320, 322), (210, 326), (148, 356), (100, 410), (52, 408), (26, 344), (38, 236)])
    c.fill(body, SEA, angle=12, size=36, tones=["#3a847e", "#286663"], light=0.3, feather=3)
    lit(c, body, 24, 0.5, 0.32, 16)
    c.stroke([(112, 112), (208, 100), (320, 107), (428, 100), (526, 112)], 9, "#a9c9bd", dry=0.6, taper=0.6)


@art("ui-carnet", 420, 420)
def thing_book(c):
    with c.moved(0, 0):
        pages = poly((92, 92), (350, 70), (368, 330), (112, 364))
        c.fill(pages, "#e9dcb8", angle=-4, size=14, tones=["#cbb98e", "#f6ecd2"], feather=2)
        for i in range(7):
            c.line([(348 + i * 3, 74 + i * 3), (366 + i * 2, 332)], "#9c8a68", 1.8, alpha=0.6)
        cover = poly((70, 74), (330, 50), (350, 322), (92, 352))
        c.fill(cover, "#2b5a68", angle=84, size=30, tones=["#35697a", "#234a58", "#3f7684"], light=0.35, feather=3)
        lit(c, cover, 18, 0.42, 0.28)
        spine = poly((70, 74), (108, 70), (130, 348), (92, 352))
        c.fill(spine, "#23404f", angle=86, size=14, feather=2.5)
        c.line([(110, 72), (120, 210), (132, 346)], "#15272f", 4, alpha=0.8)
        for pts in ([(296, 53), (330, 50), (333, 86)], [(317, 326), (350, 322), (347, 286)]):
            c.fill(poly(*pts), "#8d3a36", size=10, feather=2)
        lab = poly((158, 116), (290, 104), (296, 188), (164, 200))
        c.fill(lab, CREAM, angle=-5, size=18, tones=[BONE], feather=2)
        c.line([(176, 144), (230, 138), (276, 136)], INK, 5)
        c.line([(178, 168), (220, 164), (256, 163)], INK, 3.5, alpha=0.7)
        c.stroke([(300, 50), (310, 190), (322, 326)], 12, "#9b4a44", dry=0.15, taper=0.04)
    pencil = [(196, 392), (306, 246)]
    c.shade(rod((206, 398), (316, 252), 11), "#10101c", 0.45, 6)
    c.fill(rod(*pencil, 11), "#c2a14a", angle=-53, size=8, tones=["#d9bd6c", "#9d7f34"], feather=1.6)
    c.fill(poly((297, 239), (328, 216), (315, 253)), "#e8d2a6", angle=-53, size=6, feather=1.2)
    c.fill(poly((317, 224), (328, 216), (323, 231)), "#262230", size=4, feather=1)
    c.fill(rod((192, 398), (203, 383), 12), "#a56d63", size=6, feather=1.5)


@art("ui-photo", 420, 420)
def thing_camera(c):
    c.tube([(70, 176), (24, 90), (90, 30), (210, 38), (336, 30), (396, 90), (352, 176)], "#4c2f26", 15)
    c.line([(72, 172), (30, 92), (92, 36), (210, 43), (332, 36), (388, 90), (350, 170)], "#8a5a44", 5, alpha=0.8)
    c.fill(poly((146, 116), (168, 82), (258, 80), (280, 116)), "#aab0b3", size=14, tones=["#c9cdcc", "#878e95"], light=0.4, feather=2.5)
    top = poly((48, 120), (372, 114), (376, 180), (46, 184))
    body = poly((46, 172), (376, 168), (378, 312), (366, 328), (58, 332), (46, 316))
    c.fill(body, "#3a2f33", angle=20, size=20, tones=["#4a3c3f", "#2a2127"], feather=3)
    c.dabs(body, ["#594a4c", "#241c22"], 150, 5, long=1.2)
    c.fill(top, "#b9bfc0", angle=1, size=16, tones=["#d7dad5", "#989fa5"], light=0.3, feather=2.5)
    lit(c, body, 16, 0.4, 0.12)
    for x, w, h in ((78, 42, 16), (302, 46, 18)):
        if w:
            c.fill(poly((x, 122 - h), (x + w, 121 - h), (x + w, 124), (x, 124)), "#8b9299", size=8, tones=["#c9cdcc"], feather=2)
            for i in range(5):
                c.line([(x + 5 + i * w / 5, 120 - h + 3), (x + 5 + i * w / 5, 122)], "#5a626b", 2)
    c.fill(poly((186, 92), (240, 91), (240, 108), (186, 109)), "#2b3a48", size=6, feather=1.5)
    c.stroke([(192, 97), (212, 96)], 5, "#a9c4c6", dry=0.3)
    c.shade(ellipse(222, 252, 88, 88), "#0e0a12", 0.5, 9)
    for r, tone in ((86, "#a4abae"), (76, "#3a3c46"), (62, "#22232c"), (48, "#1f3a4c"), (34, "#2f5f74")):
        c.fill(ellipse(212, 238, r, r), tone, angle=40, size=max(6, r * 0.18), tones=[mix(tone, "#ffffff", 0.14)], feather=2)
    for a in range(0, 360, 14):
        q = math.radians(a)
        c.line([(212 + math.cos(q) * 66, 238 + math.sin(q) * 66), (212 + math.cos(q) * 74, 238 + math.sin(q) * 74)], "#767c84", 3)
    c.fill(smooth([(182, 222), (196, 204), (216, 202), (204, 218), (194, 232)]), "#cfe5e2", size=6, feather=2)
    c.fill(ellipse(230, 258, 6, 5), "#8fb8c4", size=4, feather=1.5)


@art("ui-thermos", 420, 420)
def thing_thermos(c):
    flask = poly((102, 128), (226, 128), (232, 372), (220, 386), (108, 386), (96, 372))
    c.flat(flask, "#2c5f63")
    c.plane(flask, (172, 260), (1, 0.12), 80, "#173a42", 0.9)
    c.flat(poly((110, 146), (118, 146), (116, 364), (109, 364)), "#cfe3d6", 0.75)
    for y, h, tone in ((210, 22, CREAM), (238, 6, "#c8553d")):
        c.flat(poly((99, y), (229, y), (229, y + h), (99, y + h)), tone)
        c.flat(poly((186, y), (229, y), (229, y + h), (186, y + h)), "#1a1f2c", 0.28)
    for y in (128, 376):
        c.flat(poly((97, y), (231, y), (231, y + 12), (97, y + 12)), "#8f8c80")
        c.flat(poly((97, y), (231, y), (231, y + 4), (97, y + 4)), "#e4e0d2")
    cup = poly((114, 34), (214, 34), (222, 122), (106, 122))
    c.fill(cup, "#c2a14a", angle=88, size=16, tones=["#d9bd6c", "#a5863a"], feather=2.5)
    lit(c, cup, 14, 0.45, 0.35)
    c.stroke([(112, 118), (164, 121), (220, 118)], 8, "#7e6630", dry=0.4, taper=0.05)
    # a poured cup, still steaming
    mug = poly((256, 268), (374, 268), (362, 376), (350, 386), (280, 386), (268, 376))
    c.tube([(368, 290), (404, 296), (400, 344), (362, 350)], "#a5863a", 12)
    c.fill(mug, "#c2a14a", angle=88, size=15, tones=["#d9bd6c", "#a5863a"], feather=2.5)
    lit(c, mug, 14, 0.45, 0.35)
    c.fill(ellipse(315, 268, 60, 14), "#e2cd8c", size=6, feather=2)
    c.fill(ellipse(315, 270, 50, 10), "#7d4c2a", size=6, tones=["#93603a"], feather=1.6)
    for x, d in ((296, 12), (330, -10)):
        c.line([(x, 250), (x + d, 218), (x - d, 184), (x + d * 0.6, 148)], CREAM, 9, alpha=0.75)


@art("ui-bottes", 420, 420)
def thing_boots(c):
    """The walker's own: WELLIES in people.py."""
    for dx, dy, k, base in ((116, -14, 0.94, "#46552f"), (0, 8, 1.0, "#5f6e3b")):
        q = lambda x, y: (dx + x * k + 14, dy + y * k + 20)
        sock = poly(q(56, 14), q(140, 10), q(144, 62), q(54, 62))
        c.fill(sock, "#b7a996", angle=88, size=9, tones=["#d5cab6", "#93857a"], feather=4)
        boot = smooth([q(48, 50), q(98, 42), q(150, 50), q(148, 140), q(152, 222), q(196, 252), q(238, 276), q(244, 326), q(150, 336), q(54, 334), q(46, 270), q(54, 160)])
        c.fill(boot, base, angle=84, size=24, tones=[mix(base, "#d8d69a", 0.25), mix(base, "#16201c", 0.3)], light=0.3, feather=3)
        lit(c, boot, 20, 0.5, 0.3, 14)
        c.stroke([q(50, 62), q(98, 68), q(150, 60)], 13, mix(base, "#e8e4b4", 0.35), dry=0.3, taper=0.05)
        c.stroke([q(68, 100), q(66, 180), q(62, 260)], 11, mix(base, "#f4f0c8", 0.5), dry=0.6, taper=0.5)
        for y in (206, 222):
            c.line([q(70, y), q(110, y + 9), q(150, y + 2)], mix(base, "#10181a", 0.5), 4, alpha=0.7)
        sole = smooth([q(44, 322), q(150, 328), q(250, 318), q(246, 346), q(150, 354), q(48, 350)])
        c.fill(sole, "#2a2430", angle=1, size=10, tones=["#3b333f"], feather=2)
        c.dabs(smooth([q(50, 290), q(150, 300), q(240, 288), q(244, 344), q(50, 346)]), ["#6a4d36", "#4f3829", "#80634a"], 30, 11, angle=4, long=1.7)


@art("ui-sacoche", 460, 560)
def satchel_bag(c):
    """Always the same bag, always a bit too full."""
    pts = [(78, 250), (84, 130), (150, 50), (250, 26), (340, 70), (376, 150), (382, 250)]
    c.tube(pts, "#3a211c", 32)
    c.stroke(pts, 27, "#6a3d2c", dry=0.12, taper=0.03)
    c.line([(x + 3, y + 4) for x, y in pts], "#b58160", 4, alpha=0.6)
    # what sticks out
    c.fill(poly((134, 250), (120, 158), (214, 146), (226, 250)), "#2f6f6a", angle=84, size=16, tones=["#3b8078"], light=0.3, feather=3)
    c.fill(poly((212, 146), (222, 145), (236, 250), (226, 250)), CREAM, size=6, feather=1.6)
    c.fill(poly((240, 250), (250, 176), (344, 188), (334, 256)), "#efe5c8", angle=4, size=14, tones=[BONE], feather=2)
    c.line([(262, 200), (300, 205), (334, 208)], "#a8483f", 3)
    c.line([(260, 214), (296, 219), (330, 221)], "#6d86a0", 2.4)
    body = smooth([(56, 236), (230, 226), (406, 236), (424, 330), (428, 470), (402, 508), (230, 518), (60, 508), (34, 470), (40, 330)])
    c.fill(body, "#7a4732", angle=86, size=34, tones=["#8d573c", "#643626", "#98654a"], light=0.3, feather=4)
    lit(c, body, 26, 0.55, 0.22, 18)
    flap = smooth([(46, 232), (230, 218), (416, 232), (426, 320), (404, 400), (320, 424), (230, 430), (140, 424), (58, 400), (36, 320)])
    c.shade(flap, "#1c0f12", 0.55, 12, 3, 14)
    c.fill(flap, "#935b3f", angle=8, size=36, tones=["#a66d4c", "#7e4a33", "#b57d59"], light=0.4, feather=4)
    lit(c, flap, 22, 0.42, 0.34, 15)
    c.stroke([(66, 250), (230, 238), (398, 250)], 13, "#c99a72", dry=0.65, taper=0.5)
    stitch = smooth([(62, 260), (60, 320), (78, 386), (146, 406), (230, 411), (314, 406), (384, 386), (402, 320), (400, 260)], False)
    m = skia.PathMeasure(stitch, False)
    for i in range(0, int(m.getLength()), 21):
        a, b = m.getPosTan(i)[0], m.getPosTan(i + 11)[0]
        c.line([tuple(a), ((a.x() + b.x()) / 2, (a.y() + b.y()) / 2), tuple(b)], "#e2c294", 4)
    for x in (136, 320):
        strap = poly((x - 21, 330), (x + 21, 329), (x + 20, 470), (x - 19, 472))
        c.shade(strap, "#1c0f12", 0.5, 6, 3, 5)
        c.fill(strap, "#5a3226", angle=88, size=13, tones=["#6d4030", "#47261e"], feather=2)
        c.fill(poly((x - 32, 418), (x + 32, 417), (x + 32, 456), (x - 32, 457)), "#b09a5c", size=10, tones=["#d3bf86", "#86713f"], light=0.4, feather=1.8)
        c.fill(poly((x - 20, 428), (x + 20, 427), (x + 20, 446), (x - 20, 447)), "#5a3226", size=7, feather=1.2)
        c.line([(x, 422), (x + 1, 452)], "#efe0ac", 6)
    c.dabs(body, ["#b9835c", "#553022"], 26, 6, long=2.2)


# ---------- Found things ----------
@art("objet-verre", 440, 440)
def find_glass(c):
    edge = smooth([(96, 268), (84, 176), (150, 100), (252, 78), (340, 140), (364, 236), (306, 330), (196, 350)])
    c.shade(edge, "#2a7f78", 0.2, 26, 20, 36)
    c.fill(edge, "#5fae9f", angle=-36, size=40, tones=["#4a978c", "#7cc4b2", "#3d857f"], feather=5)
    lit(c, edge, 30, 0.34, 0.6, 20)
    with c.within(edge):
        c.fill(smooth([(170, 290), (250, 210), (330, 190), (350, 250), (290, 330), (200, 346)]), "#b9e2d0", angle=-40, size=26, tones=["#93d0bd"], feather=16, under=0.5)
        c.line([(130, 200), (176, 150), (250, 128)], "#eafaf0", 17, alpha=0.8)
        c.line([(280, 130), (300, 142)], "#eafaf0", 12, alpha=0.8)
        for _ in range(60):
            x, y = c.rng.uniform(90, 360), c.rng.uniform(80, 350)
            c.line([(x, y), (x + c.rng.normal(0, 6), y + c.rng.normal(0, 6))], "#e4f6ea", 2.4, alpha=0.5)
        c.fill(ellipse(206, 262, 8, 10), "#d9f3e6", size=5, feather=2)


@art("objet-coquillage", 440, 440)
def find_whelk(c):
    body = smooth([(356, 56), (322, 100), (286, 128), (250, 168), (170, 176), (96, 232), (92, 316), (156, 376), (246, 372), (318, 322), (352, 246), (350, 160), (364, 104)])
    c.fill(body, "#c0a07c", angle=-46, size=30, tones=["#d9c09a", "#a07a5c", "#e8d6b4"], light=0.2, feather=4)
    lit(c, body, 22, 0.5, 0.4, 16)
    for pts in ([(334, 86), (346, 104), (358, 96)], [(300, 118), (328, 142), (352, 138)], [(262, 156), (302, 190), (350, 184)], [(196, 178), (268, 236), (344, 246)]):
        c.line(pts, "#6e4d40", 9, alpha=0.75)
        c.line([(x - 3, y + 9) for x, y in pts], "#f2e4c6", 6, alpha=0.7)
    for i in range(8):
        c.line([(130 + i * 20, 200 + i * 2), (118 + i * 24, 280), (140 + i * 22, 360 - i * 5)], "#9b7860", 4, alpha=0.5)
    mouth = smooth([(112, 262), (150, 226), (214, 236), (236, 286), (206, 346), (146, 356), (106, 320)])
    c.fill(mouth, "#d7a78e", angle=-60, size=20, tones=["#e8c5a8", "#b98672"], feather=4)
    c.fill(smooth([(136, 276), (170, 252), (206, 268), (212, 306), (176, 336), (138, 320)]), "#7a4a44", angle=-60, size=16, tones=["#5d3338"], feather=6)
    c.stroke([(108, 268), (96, 312), (142, 362), (204, 356)], 12, "#f6ead0", dry=0.3, taper=0.4)
    c.dabs(body, ["#7f5c49", "#efe0c0"], 22, 7, long=1.5)


@art("objet-flotteur", 440, 440)
def find_float(c):
    ball = ellipse(220, 226, 146, 146)
    c.fill(ball, "#3c7d6c", angle=-34, size=40, tones=["#4d9480", "#2c6459", "#6aac92"], feather=4)
    lit(c, ball, 34, 0.6, 0.35, 24)
    with c.within(ball):
        c.shade(ellipse(272, 296, 74, 50), "#b9f0cf", 0.5, 22)
        c.fill(smooth([(112, 190), (132, 134), (184, 104), (168, 146), (136, 196)]), "#e4f7e6", angle=-50, size=11, feather=4)
        for x, y, r in ((250, 180, 7), (270, 206, 5), (232, 152, 4)):
            c.tube(ellipse(x, y, r, r), "#cdeeda", 2.4, alpha=0.7)
    net = "#c8ab78"
    for pts in ([(80, 180), (220, 246), (360, 176)], [(84, 280), (220, 340), (358, 276)], [(124, 116), (220, 158), (318, 114)], [(168, 84), (120, 220), (174, 366)], [(272, 84), (322, 220), (268, 366)], [(220, 78), (224, 226), (220, 374)]):
        c.tube([(x + 3, y + 6) for x, y in pts], "#142b2a", 9, alpha=0.4)
        c.rope(pts, 7, net, "#4d3a28")
    for x, y in ((143, 216), (298, 212), (222, 246), (222, 158), (134, 308), (302, 306), (221, 340)):
        c.fill(ellipse(x, y, 12, 11), net, size=6, tones=["#e4cd9c", "#8c6d45"], feather=2)
    c.rope([(212, 84), (196, 44), (222, 26), (248, 44), (230, 84)], 8, net, "#4d3a28")


@art("objet-plume", 440, 440)
def find_feather(c):
    vane = smooth([(86, 366), (104, 282), (160, 184), (246, 92), (350, 54), (366, 96), (336, 178), (258, 262), (170, 330)])
    c.fill(vane, "#2f3040", angle=-20, size=20, tones=["#43465a", "#20202c", "#59607a"], feather=5)
    with c.within(vane):
        c.fill(smooth([(262, 84), (352, 50), (370, 96), (338, 176), (300, 150)]), "#efe8d8", angle=-20, size=16, tones=["#d9d4cc", "#ffffff"], feather=10)
        for i in range(34):
            t = i / 34
            x, y = 100 + t * 240, 344 - t * 270
            for d in (-1, 1):
                c.line([(x, y), (x + (26 if d > 0 else -4) + 8, y - (2 if d > 0 else 34)), (x + (62 if d > 0 else 6), y - (12 if d > 0 else 66))], "#8b90a8" if t < 0.62 else "#b9b4b4", 2.4, alpha=0.5)
    for a, b in (((196, 306), (178, 270)), ((292, 226), (262, 196))):
        c.line([a, b], "#d6c8a8", 7, alpha=0.9)
    c.line([(56, 404), (150, 274), (244, 160), (344, 72)], "#f4ead2", 9)
    c.line([(58, 407), (152, 279), (246, 166)], "#7a6f68", 3, alpha=0.7)
    c.dabs(ellipse(100, 350, 26, 22), ["#d9d4cc", "#efe8d8"], 16, 10, angle=-120, long=2.4)


@art("objet-bruyere", 440, 440)
def find_heather(c):
    for x, lean, top in ((220, 6, 54), (190, -84, 116), (250, 92, 104), (206, -38, 82), (240, 50, 76)):
        c.line([(218, 408), ((218 + x) / 2 + 8, 290), (220 + lean, top)], "#63603a", 9)
        for i in range(16):
            t = i / 16
            k = 1 - t * 0.6
            px, py = 220 + lean * k, 408 - (408 - top) * k
            for d in (-1, 1):
                c.dabs(ellipse(px + d * (6 + 13 * t), py, 6, 6), ["#fbf4e4", "#efe2e0", "#ffffff", "#d9c6cc"], 2, 15, angle=62 * d, long=1.2)
                if i % 3 == 0:
                    c.dabs(ellipse(px + d * (8 + 13 * t), py + 5, 3, 3), ["#b88a9c", "#8fa06a"], 1, 8)
    c.dabs(smooth([(176, 300), (260, 300), (244, 400), (196, 400)]), ["#6d7a45", "#8fa06a", "#4f5c38"], 34, 15, angle=-60, long=2.4)
    c.stroke([(192, 372), (218, 384), (246, 370)], 14, MADDER, dry=0.25, taper=0.1)
    c.line([(244, 372), (276, 396), (290, 420)], MADDER, 8)
    c.line([(240, 378), (246, 408), (236, 428)], MADDER, 8)


@art("objet-laine", 440, 440)
def find_wool(c):
    wire = [(6, 316), (120, 300), (220, 282), (330, 288), (436, 262)]
    c.tube([(x, y + 6) for x, y in wire], "#2c3038", 11, alpha=0.35)
    c.rope(wire, 8, "#98a1a6", "#363c46")
    fleece = lumpy(214, 208, 128, 96, 14, 0.1, c.rng)
    c.shade(fleece, "#2a2438", 0.3, 14, 8, 14)
    c.fill(fleece, "#e6dcc6", angle=30, size=32, tones=["#f6efdc", "#cdbfae"], feather=11, light=0.35)
    lit(c, fleece, 24, 0.34, 0.4, 16)
    for _ in range(62):
        a, r = c.rng.uniform(0, 6.3), math.sqrt(c.rng.random())
        x, y, w = 214 + math.cos(a) * r * 118, 208 + math.sin(a) * r * 88, c.rng.uniform(12, 26)
        c.line([(x - w, y + 4), (x - w * 0.4, y - w * 0.7), (x + w * 0.6, y - w * 0.4), (x + w * 0.6, y + w * 0.35), (x, y + w * 0.3)], ["#b8a896", "#fff9ea", "#cbbca8"][int(c.rng.integers(3))], 4.5, alpha=0.75)
    for pts in ([(100, 190), (60, 160), (38, 176)], [(320, 250), (360, 300), (350, 350)], [(180, 296), (170, 350), (196, 384)]):
        c.line(pts, "#f0e6d0", 7, alpha=0.85)
    for x, y in ((96, 303), (344, 286)):
        c.line([(x - 18, y - 26), (x, y), (x + 20, y + 24)], "#5a626c", 9)
        c.line([(x + 20, y - 24), (x, y), (x - 18, y + 27)], "#aab3b6", 8)
        c.fill(ellipse(x, y, 10, 11), "#7f8890", size=6, tones=["#c1c8c8"], feather=2)


@art("objet-ammonite", 440, 440)
def find_ammonite(c):
    stone = smooth([(70, 250), (76, 150), (150, 78), (262, 62), (360, 130), (384, 238), (330, 340), (220, 384), (118, 350)])
    c.fill(stone, "#6f6a74", angle=24, size=36, tones=["#827c84", "#5a5562", "#918a88"], light=0.25, feather=6)
    lit(c, stone, 24, 0.5, 0.3, 16)
    centre = (218, 226)
    spiral = lambda a: 134 * 0.84 ** (a / 1.25)
    whorl = [(centre[0] + math.cos(a + 0.4) * spiral(a), centre[1] + math.sin(a + 0.4) * spiral(a)) for a in np.arange(0, 17, 0.3)]
    c.tube([(x + 5, y + 8) for x, y in whorl], "#2a2432", 44, alpha=0.35)
    for i in range(len(whorl) - 1):
        w = 50 * 0.84 ** (i * 0.3 / 1.25)
        c.tube(broken(whorl[i], whorl[i + 1]), mix("#c79f74", "#a77c58", c.rng.random()), w)
    for i in range(0, len(whorl) - 1):
        a = i * 0.3 + 0.4
        w = 25 * 0.84 ** (i * 0.3 / 1.25)
        for k in range(2):
            b = a + k * 0.15
            r = spiral(i * 0.3 + k * 0.15)
            u, v = math.cos(b), math.sin(b)
            x, y = centre[0] + u * r, centre[1] + v * r
            c.line([(x - u * w, y - v * w), (x - v * w * 0.16, y + u * w * 0.16), (x + u * w, y + v * w)], "#7a5440", max(1.6, w * 0.26), alpha=0.8)
            c.line([(x - u * w * 0.9 - v * w * 0.22, y - v * w * 0.9 + u * w * 0.22), (x + u * w * 0.8 - v * w * 0.22, y + v * w * 0.8 + u * w * 0.22)], "#f0d9b0", max(1.2, w * 0.2), alpha=0.7)
    inner = [(centre[0] + math.cos(a + 0.4) * spiral(a) * 0.835, centre[1] + math.sin(a + 0.4) * spiral(a) * 0.835) for a in np.arange(0, 14, 0.3)]
    c.line(inner, "#4c3238", 6, alpha=0.8)
    c.dabs(stone, ["#a9a29a", "#4b4654", "#a08a4e"], 34, 7, long=1.3)


@art("objet-chardon", 440, 440)
def find_thistle(c):
    c.stroke([(214, 428), (204, 340), (220, 250)], 17, "#5e7450", dry=0.15, taper=0.1)
    for side, y in ((-1, 392), (1, 366)):
        pts = [(210, y)]
        for i in range(1, 6):
            t = i / 6
            x = 210 + side * t * 168
            pts += [(x - side * 10, y - 66 * t + 4), (x + side * 4, y - 66 * t - 42 * (1 - t) - 8)]
        pts += [(210 + side * 178, y - 92)]
        for i in range(5, 0, -1):
            t = i / 6
            x = 210 + side * t * 168
            pts += [(x + side * 6, y - 60 * t + 34 * (1 - t) + 14), (x - side * 12, y - 56 * t + 8)]
        c.fill(poly(*pts), "#6f8b5c", angle=-24 * side, size=14, tones=["#86a270", "#557047"], feather=2.5)
        c.line([(210, y), (210 + side * 90, y - 42), (210 + side * 172, y - 88)], "#c4d3a0", 4, alpha=0.8)
    for i in range(58):  # the crown first, bulb over it
        a = math.radians(-168 + i * 2.72)
        r = c.rng.uniform(112, 152)
        tone = ["#a25a94", "#c583ae", "#7b3f7c", "#dba6c6"][int(c.rng.integers(4))]
        c.line([(220 + math.cos(a) * 26, 190 + math.sin(a) * 12), (220 + math.cos(a) * r * 0.55, 186 + math.sin(a) * r * 0.62), (220 + math.cos(a) * r, 186 + math.sin(a) * r)], tone, 9)
    bulb = smooth([(146, 206), (176, 168), (222, 158), (268, 168), (296, 206), (290, 256), (252, 292), (220, 298), (188, 292), (152, 256)])
    c.fill(bulb, "#5f7a50", angle=70, size=18, tones=["#76926a", "#486040"], feather=3)
    lit(c, bulb, 18, 0.5, 0.35, 13)
    for r in range(5):
        for k in range(6 - (r % 2)):
            x, y = 160 + (r % 2) * 12 + k * 24, 194 + r * 22
            if bulb.contains(x, y):
                c.line([(x - 7, y + 9), (x, y - 8), (x + 7, y + 9)], "#b7cc92", 4)
                c.line([(x, y - 6), (x, y - 17)], "#e9e3b4", 3)


@art("objet-billet", 440, 440)
def find_ticket(c):
    s = Sheet(400, 260, 9)
    s.paper("#e4cf9c", grain=0.04, mottle=0.04, age=0.35, creases=[(196, 0, 206, 260, 1.2)])
    body = poly((14, 20), (386, 16), (386, 96), (366, 112), (366, 146), (386, 162), (388, 240), (14, 244), (14, 164), (34, 148), (34, 114), (14, 98))
    s.cut(body)
    s.stroke([(48, 36), (200, 34), (352, 36)], 13, SEA, dry=0.3, taper=0.05)
    s.stroke([(48, 226), (200, 228), (352, 226)], 13, SEA, dry=0.3, taper=0.05)
    s.type("Lossay Ferry", 56, 84, 38, INK, "bold", worn=0.35)
    s.type("aller simple", 56, 112, 23, INK, worn=0.3)
    s.type("14 oct. 1997", 222, 204, 26, "#97352f", "bold", rot=-7, worn=0.7)
    hull = [(62, 166), (222, 162), (204, 204), (84, 206)]
    s.fill(poly(*hull), INK, size=12, feather=2)
    s.fill(poly((88, 164), (92, 138), (178, 136), (184, 163)), "#f3e8cf", size=9, feather=1.6)
    s.line(poly((88, 164), (92, 138), (178, 136), (184, 163)), INK, 2.5)
    s.fill(poly((130, 137), (132, 114), (152, 114), (154, 136)), MADDER, size=7, feather=1.5)
    for i in range(3):
        s.line([(56 + i * 52, 214), (76 + i * 52, 207), (100 + i * 52, 215)], SEA, 4)
    s.shade(ellipse(330, 78, 15, 15), "#1a1228", 0.3, 3, -1, -1)
    s.c.drawPath(ellipse(330, 78, 15, 15), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))
    with c.moved(220, 226, -9):
        c.shade(poly((-186, -110), (186, -112), (188, 112), (-186, 114)), "#1a1228", 0.4, 12, 6, 14)
        c.put(s, 0, 0)


@art("objet-cle", 440, 440)
def find_key(c):
    rust, hi, lo = "#8a5a3e", "#c69468", "#4d2f2a"
    bow = ellipse(136, 132, 74, 68)
    c.shade(rod((190, 196), (344, 366), 20), "#1a1228", 0.4, 10, 8, 14)
    for w, tone in ((44, lo), (34, rust)):
        c.tube(bow, tone, w)
        c.tube(broken((186, 184), (346, 362)), tone, w - 4)
    for bit in ([(268, 276), (306, 240), (328, 264), (292, 300)], [(306, 320), (352, 280), (366, 298), (354, 312), (366, 326), (332, 350)]):
        c.fill(poly(*bit), rust, angle=48, size=10, tones=[hi, lo], feather=2)
        lit(c, poly(*bit), 8, 0.4, 0.3, 6)
    c.fill(rod((178, 176), (206, 206), 32, 30), rust, angle=48, size=10, tones=[hi, lo], feather=2)
    c.stroke([(86, 96), (134, 62), (186, 90)], 10, hi, dry=0.5, taper=0.5)
    c.stroke([(204, 192), (262, 256), (336, 338)], 9, hi, dry=0.55, taper=0.4)
    c.dabs(rod((186, 184), (346, 362), 14), ["#b5764a", "#5e3a30", "#6f8a80"], 26, 7, long=1.4)
    c.rope([(70, 150), (28, 236), (64, 318), (52, 372)], 8, "#c8ab78", "#4d3a28")
    tag = poly((22, 356), (52, 338), (86, 352), (98, 420), (28, 426))
    c.fill(tag, "#e6d7ae", angle=80, size=14, tones=[BONE], feather=2)
    c.fill(ellipse(54, 358, 6, 6), "#4d3a28", size=4, feather=1.5)
    c.type("n°", 42, 398, 26, INK, "hand", worn=0.3)
    c.dabs(ellipse(74, 398, 14, 12), ["#b79a72", "#d5c49a"], 9, 9)


@art("objet-compas", 440, 440)
def find_compass(c):
    brass, hi, lo = "#a98d4a", "#dcc88e", "#6b5528"
    c.tube(ellipse(220, 52, 30, 28), lo, 17)
    c.tube(ellipse(220, 51, 30, 28), hi, 8)
    c.fill(poly((200, 74), (240, 74), (246, 104), (194, 104)), brass, size=9, tones=[hi, lo], feather=2)
    for r, tone in ((154, lo), (146, brass), (124, "#5a4826")):
        c.fill(ellipse(220, 242, r, r), tone, angle=40, size=20, tones=[mix(tone, hi, 0.35), mix(tone, lo, 0.4)], feather=3)
    lit(c, ellipse(220, 242, 154, 154), 18, 0.45, 0.45, 13)
    dial = ellipse(222, 246, 116, 116)
    c.fill(dial, CREAM, size=30, tones=[BONE, "#fbf4e0"], feather=2.5)
    with c.within(dial):
        for i in range(32):
            a = i * math.pi / 16
            r0 = 88 if i % 4 else 78
            c.line([(222 + math.cos(a) * r0, 246 + math.sin(a) * r0), (222 + math.cos(a) * 106, 246 + math.sin(a) * 106)], INK, 5 if i % 4 == 0 else 2.6, alpha=0.8)
        for t, x, y in (("N", 222, 188), ("S", 222, 330), ("O", 152, 256), ("E", 292, 256)):
            c.type(t, x, y, 28, INK, "bold", 0.5, worn=0.2)
        c.pencil(ellipse(222, 246, 46, 46), SEA, 3)
        c.shade(rod((172, 330), (276, 172), 10), "#1a1228", 0.35, 5, 5, 8)
        c.fill(poly((222, 246), (206, 236), (284, 166), (238, 258)), MADDER, angle=-60, size=7, feather=1.6)
        c.fill(poly((206, 236), (238, 258), (164, 330)), "#3b4756", angle=-60, size=7, feather=1.6)
        big = skia.Path(ellipse(222, 246, 116, 116))
        big.addRect(skia.Rect.MakeLTRB(60, 80, 400, 420))
        big.setFillType(skia.PathFillType.kEvenOdd)
        c.shade(big, "#1a1228", 0.6, 12, 8, 12)
    c.fill(ellipse(222, 247, 9, 9), hi, size=5, feather=1.5)
    c.fill(smooth([(140, 218), (156, 176), (196, 148), (186, 176), (158, 224)]), "#ffffff", size=9, feather=6, under=0.3)


@art("objet-lentille", 440, 440)
def find_lens(c):
    shard = [(96, 330), (82, 176), (176, 62), (300, 82), (366, 204), (318, 300), (344, 372), (206, 352)]
    path = poly(*shard)
    c.shade(path, "#e8c98a", 0.24, 30, 22, 34)
    c.fill(path, "#7fb4b4", angle=-32, size=34, tones=["#9ccac4", "#5f959c", "#b9ddd2"], feather=2.5)
    with c.within(path):
        for i in range(8):  # the prisms of an old optic
            r = 60 + i * 42
            ring = [(230 + math.cos(a) * r * 1.02, 420 + math.sin(a) * r) for a in np.arange(3.0, 6.5, 0.25)]
            c.tube(ring, "#2f646e", 7, alpha=0.7)
            c.stroke([(x, y - 13) for x, y in ring], 13, ["#e9f8ee", "#cbe9dc"][i % 2], dry=0.45, taper=0.3, alpha=0.75)
        c.fill(poly((176, 62), (300, 82), (250, 190), (140, 210)), "#f3fbf0", angle=-60, size=18, feather=16, under=0.3)
        c.shade(poly((300, 100), (366, 204), (318, 300), (344, 372), (260, 360)), "#27505c", 0.4, 18)
        c.shade(ellipse(214, 250, 46, 40), "#ffe3a0", 0.55, 20)
    c.line(poly(*shard), "#f4fff6", 5, closed=True, alpha=0.8)
    for pts in ([(176, 62), (150, 150), (176, 220)], [(366, 204), (300, 216), (262, 262)]):
        c.line(pts, "#f4fff6", 3.4, alpha=0.7)


# ---------- What they are painted on ----------
@art("fond-rivage", 620, 560, 80)
def back_shore(c):
    c.fill(poly((-20, -20), (640, -20), (640, 260), (-20, 260)), "#d5dccb", angle=3, size=46, tones=["#e6e2c9", "#bccfca", "#c9d6cc"], feather=2)
    c.fill([(-20, 220), (120, 186), (260, 214), (400, 178), (640, 214), (640, 300), (-20, 300)], "#8ea7a5", angle=3, size=24, tones=["#7a9698"], feather=6)
    for i, (y, tone) in enumerate([(248, "#5f9a98"), (300, "#3f7f82"), (356, "#2f6b72")]):
        c.fill([(-20, y)] + [(k * 62, y + (0 if k % 2 else 16)) for k in range(12)] + [(660, 580), (-20, 580)], tone, angle=2, size=32, tones=[mix(tone, CREAM, 0.2), mix(tone, DEEP, 0.3)], feather=6)
        for _ in range(9):
            x = c.rng.uniform(0, 600)
            c.line([(x, y + 22), (x + 24, y + 12), (x + 52, y + 21)], CREAM, 5, alpha=0.7)
    c.fill([(-20, 470), (160, 426), (340, 446), (640, 410), (640, 580), (-20, 580)], "#d9c49a", angle=-3, size=34, tones=["#e9d9b2", "#c0a87e"], feather=8)
    c.stroke([(-10, 462), (160, 420), (340, 440), (636, 404)], 15, "#fbf6e6", dry=0.5, taper=0.1)
    c.dabs(poly((0, 480), (620, 450), (620, 560), (0, 560)), ["#a98e68", "#f3e8cc", "#8a7a6a"], 60, 8)
    c.grain(0.05)


@art("fond-lande", 620, 560, 80)
def back_moor(c):
    c.fill(poly((-20, -20), (640, -20), (640, 280), (-20, 280)), "#d9d3c4", angle=-4, size=50, tones=["#e9e2cd", "#c3c4c0", "#cfc7bd"], feather=2)
    for y, tone, up in ((190, "#9a93a4", 60), (250, "#7a6a78", 44)):
        c.fill([(-20, y + 20), (110, y - up), (230, y), (380, y - up * 1.2), (520, y - 6), (640, y - up * 0.5), (640, 580), (-20, 580)], tone, angle=-12, size=36, tones=[mix(tone, CREAM, 0.15), mix(tone, "#2a2030", 0.2)], feather=8)
    c.fill([(-20, 330), (160, 292), (340, 330), (640, 290), (640, 580), (-20, 580)], "#8d5b3c", angle=-7, size=36, tones=["#a5744a", "#6f4534", "#7d7a45"], feather=9)
    c.fill([(-20, 430), (200, 400), (420, 440), (640, 396), (640, 580), (-20, 580)], "#5e4034", angle=-5, size=32, tones=["#75503c", "#47302c", "#5f6138"], feather=9)
    c.dabs(poly((0, 320), (620, 310), (620, 560), (0, 560)), ["#b98a54", "#7d8248", "#8d5f86", "#d0ad70"], 130, 12, angle=-76, long=2.4)
    c.grain(0.05)


@art("fond-gardiens", 620, 560, 80)
def back_light(c):
    c.fill(poly((-20, -20), (640, -20), (640, 580), (-20, 580)), "#22394c", angle=14, size=52, tones=["#2c485c", "#1a2c3e", "#34566a"], feather=2)
    for i in range(7):  # the beam goes round
        a = math.radians(-176 + i * 27)
        b = a + math.radians(10)
        beam = poly((310, 400), (310 + math.cos(a) * 700, 400 + math.sin(a) * 700), (310 + math.cos(b) * 700, 400 + math.sin(b) * 700))
        c.shade(beam, "#a9c6bd", 0.22, 9)
    for _ in range(46):
        c.dabs(ellipse(c.rng.uniform(10, 610), c.rng.uniform(10, 330), 2, 2), [CREAM, "#c9d9d0"], 1, 5, long=1)
    for y, tone in ((420, "#2a5361"), (468, "#1d3d4c"), (516, "#152c3a")):
        c.fill([(-20, y)] + [(k * 62, y + (0 if k % 2 else 15)) for k in range(12)] + [(660, 600), (-20, 600)], tone, angle=2, size=28, tones=[mix(tone, "#9cc3bb", 0.2)], feather=6)
        for _ in range(8):
            x = c.rng.uniform(0, 600)
            c.line([(x, y + 20), (x + 24, y + 11), (x + 50, y + 20)], "#b9d2c8", 4, alpha=0.6)
    c.grain(0.05)


# ---------- Nine books ----------
PAGE_W, SPINE, TALL = 400, 84, 560
SKY = poly((-10, -10), (410, -10), (410, 570), (-10, 570))


def waves(c, y0, tone, rows=3, step=44, w=400, foam=CREAM, bottom=580):
    for i in range(rows):
        y = y0 + i * step
        t = mix(tone, "#0f1c28", 0.16 * i)
        c.fill([(-20, y)] + [(k * 50, y + (0 if k % 2 else 13)) for k in range(int(w / 50) + 2)] + [(w + 50, bottom), (-20, bottom)], t, angle=2, size=22, tones=[mix(t, "#dfeadd", 0.16)], feather=4)
        for _ in range(int(w / 60)):
            x = c.rng.uniform(0, w)
            c.line([(x - 18, y + 17), (x, y + 9), (x + 20, y + 17)], foam, 4, alpha=0.65)


def freighter(c, x, y, k, tone="#1f2836"):
    p = lambda *q: [(x + a * k, y + b * k) for a, b in q]
    c.fill(poly(*p((-60, 0), (62, -4), (48, 24), (-46, 24))), tone, angle=2, size=9 * k + 3, feather=1.6)
    c.fill(poly(*p((-22, 0), (-20, -20), (16, -21), (18, 0))), mix(tone, "#ffffff", 0.18), size=7 * k + 3, feather=1.4)
    c.fill(poly(*p((-6, -20), (-5, -42), (8, -42), (9, -20))), tone, size=6 * k + 2, feather=1.3)
    for m in (-42, 38):
        c.line(p((m, 0), (m + 1, -44)), tone, 3.4 * k + 1)
    c.stroke(p((2, -46), (24, -66), (66, -76), (104, -70)), 15 * k, mix(tone, "#cfd6d4", 0.42), dry=0.5, alpha=0.8)


def art_convois(c):
    c.fill(SKY, "#21374a", angle=6, size=40, tones=["#1a2c3d", "#2d4a5a"], feather=2)
    for i, tone in enumerate(["#5fa088", "#7fbf9c", "#3f7f80", "#9ccfa8"]):
        c.stroke([(-20, 214 - i * 16), (90, 150 - i * 20), (220, 196 - i * 26), (420, 120 - i * 14)], 34, tone, dry=0.65, taper=0.4, alpha=0.65)
    waves(c, 330, "#4a6f7a", 5, 46)
    for x, y, k in ((318, 330, 0.5), (232, 360, 0.72), (110, 410, 1.12)):
        freighter(c, x, y, k)
    for x, y, r in ((300, 470, 1), (60, 510, 1.3), (370, 530, 0.9)):
        c.fill(poly((x - 50 * r, y), (x - 26 * r, y - 22 * r), (x + 14 * r, y - 27 * r), (x + 52 * r, y - 4), (x + 30 * r, y + 13), (x - 30 * r, y + 14)), "#e4ece6", angle=8, size=12, tones=["#b9cdd0"], light=0.4, feather=3)
    c.type("Les Convois", 30, 72, 58, CREAM, "bold", worn=0.18)
    c.type("de l’Arctique", 30, 118, 44, CREAM, "bold", worn=0.18)
    c.type("R. Munro", 30, 156, 27, "#b9d8c4", worn=0.15)


def art_harengs(c):
    c.fill(SKY, "#c2a663", angle=-24, size=44, tones=["#d3ba7c", "#ab8d4c"], feather=2)
    fish = herring()
    for i in range(7):
        for k in range(4):
            c.put(fish, -20 + k * 142 + (i % 2) * 70, 36 + i * 84, 0.36, -24 + c.rng.normal(0, 4))
    band = [(-20, 214), (130, 204), (280, 212), (420, 202), (420, 350), (260, 360), (120, 350), (-20, 358)]
    c.fill(poly(*band), "#1f4a50", angle=-1, size=24, tones=["#285a5e", "#183c44"], feather=5)
    c.type("Le Temps", 200, 266, 58, CREAM, "bold", 0.5, worn=0.2)
    c.type("des harengs", 200, 312, 48, CREAM, "bold", 0.5, worn=0.2)
    c.type("M. Sinclair", 200, 340, 24, "#e2cd8c", "text", 0.5, worn=0.15)


def art_moteurs(c):
    c.fill(SKY, "#e8dcba", angle=2, size=44, tones=["#d9c99e", "#f2e8cd"], feather=2)
    c.fill(poly((-20, 580), (-20, 372), (420, 222), (420, 580)), "#97392f", angle=-19, size=36, tones=["#a94a3b", "#7e2e2a"], feather=4)
    iron = "#35434d"
    c.fill(poly((92, 420), (308, 412), (316, 500), (86, 506)), iron, angle=2, size=22, tones=["#46565f", "#26323b"], light=0.3, feather=3)
    for i in range(3):
        x = 116 + i * 66
        c.fill(poly((x, 300), (x + 50, 298), (x + 52, 416), (x - 2, 418)), "#5f7a80", angle=88, size=13, tones=["#7b959a", "#465e66"], feather=2)
        py = 330 + [0, 34, 14][i]
        c.fill(poly((x + 6, py), (x + 44, py - 1), (x + 44, py + 27), (x + 6, py + 28)), CREAM, size=9, tones=[BONE], feather=1.5)
        c.line([(x + 25, py + 28), (x + 22, 440)], CREAM, 8)
        c.fill(poly((x + 14, 276), (x + 36, 276), (x + 36, 300), (x + 14, 300)), OCHRE, size=7, feather=1.5)
    c.fill(ellipse(338, 452, 46, 46), "#26323b", size=14, tones=["#46565f"], feather=2.5)
    c.fill(ellipse(338, 452, 15, 15), OCHRE, size=6, feather=1.5)
    c.stroke([(60, 270), (52, 190), (110, 176), (120, 262)], 12, iron, dry=0.2, taper=0.05)
    for x, y in ((64, 520), (200, 520), (300, 520)):
        c.fill(ellipse(x, y, 8, 8), CREAM, size=4, feather=1.4)
    c.type("Le Diesel marin", 26, 78, 50, "#7e2e2a", "bold", worn=0.22, fit=350)
    c.type("sans peine", 26, 128, 52, INK, "hand", worn=0.1)
    c.type("avec 48 planches et un mode d’emploi du calme", 26, 156, 17, INK, worn=0.2, fit=346)


def rider(c, x, y, k, tone="#2a1d25"):
    p = lambda *q: [(x + a * k, y + b * k) for a, b in q]
    c.fill(smooth(p((-60, -6), (-52, -28), (-10, -29), (22, -32), (38, -56), (48, -78), (57, -72), (72, -58), (86, -44), (82, -35), (66, -40), (55, -42), (48, -20), (42, 0), (0, 6), (-46, 8))), tone, size=9 * k + 2, feather=1.8)
    for a, b, d in ((-50, 0, -14), (-38, 2, 8), (28, 0, -10), (38, -2, 16)):
        c.line(p((a, b), (a + d, b + 26), (a + d * 0.5, b + 56)), tone, 8.5 * k)
    c.line(p((-56, -20), (-70, -4), (-66, 30)), tone, 9 * k)
    c.fill(smooth(p((-10, -26), (-12, -62), (2, -78), (16, -62), (14, -26))), tone, size=7 * k + 2, feather=1.5)
    c.fill(ellipse(x + 3 * k, y - 86 * k, 10 * k, 11 * k), tone, size=5, feather=1.2)
    c.fill(smooth(p((-15, -92), (2, -96), (22, -92), (12, -108), (-4, -108))), tone, size=5, feather=1.2)


def art_abilene(c):
    c.fill(SKY, "#d8b65e", angle=3, size=42, tones=["#e5c97a", "#c79f4a", "#dcae6c"], feather=2)
    c.fill(ellipse(250, 262, 96, 96), "#f2e2ac", angle=0, size=22, tones=["#f7edc6"], feather=5)
    for i, (y, tone) in enumerate([(300, "#a8687a"), (346, "#7f4552")]):
        c.fill(poly((-20, y + 40), (40, y + 30), (60, y - 34 + i * 20), (128, y - 38 + i * 20), (150, y + 26), (240, y + 34), (262, y - 10), (352, y - 14), (374, y + 24), (420, y + 30), (420, 580), (-20, 580)), tone, angle=86, size=24, tones=[mix(tone, "#f2e2ac", 0.2), mix(tone, "#2a1d25", 0.2)], feather=4)
    c.fill([(-20, 426), (140, 408), (300, 426), (420, 404), (420, 580), (-20, 580)], "#4c2c33", angle=-4, size=30, tones=["#633a3c", "#38222b"], feather=6)
    c.stroke([(-10, 452), (120, 440), (270, 452), (400, 436)], 30, "#c9a16c", dry=0.75, taper=0.5, alpha=0.6)
    rider(c, 224, 380, 1.35)
    c.type("La Piste", 28, 90, 74, "#7a2f30", "bold", worn=0.2)
    c.type("d’Abilene", 28, 150, 66, "#7a2f30", "bold", worn=0.2)
    c.type("J. T. Colter", 28, 532, 34, "#ecd9a4", "bold", worn=0.2)


def art_canyon(c):
    c.fill(SKY, "#e2cfa4", angle=4, size=42, tones=["#eedfba", "#d0b98c"], feather=2)
    c.fill(poly((-20, -20), (134, -20), (96, 90), (108, 200), (92, 300), (150, 430), (110, 580), (-20, 580)), "#6e3d4a", angle=84, size=32, tones=["#824d52", "#553040", "#96605a"], feather=5)
    c.fill(poly((420, -20), (270, -20), (306, 70), (294, 200), (316, 300), (268, 430), (300, 580), (420, 580)), "#4f2f42", angle=96, size=32, tones=["#63404c", "#3a2235"], feather=5)
    for y in range(40, 560, 58):
        c.stroke([(-10, y), (44, y + 8), (92, y - 3)], 10, "#c08a76", dry=0.75, taper=0.4, alpha=0.7)
        c.stroke([(310, y + 24), (360, y + 16), (410, y + 26)], 9, "#93687a", dry=0.75, taper=0.4, alpha=0.7)
    c.fill([(96, 480), (200, 462), (310, 484), (330, 580), (80, 580)], "#c7a069", angle=-4, size=24, tones=["#d9b98a", "#a8804e"], feather=5)
    for i in range(7):
        x, h = 128 + i * 25, 44 + [0, 8, -5, 6, -2, 10, 0][i]
        c.line([(x, 494), (x + 36, 540)], "#6e4a3a", 10, alpha=0.6)
        c.fill(smooth([(x - 8, 496), (x - 9, 496 - h * 0.7), (x, 496 - h), (x + 9, 496 - h * 0.7), (x + 8, 496)]), "#2a1d25", size=6, feather=1.4)
        c.line([(x - 13, 496 - h + 2), (x, 493 - h), (x + 13, 496 - h + 2)], "#2a1d25", 6)
    c.type("Sept", 200, 128, 86, "#7a2f30", "bold", 0.5, worn=0.22)
    c.type("hommes", 200, 190, 58, "#7a2f30", "bold", 0.5, worn=0.22, fit=172)
    c.type("au canyon", 200, 236, 44, "#3a2235", "bold", 0.5, worn=0.2, fit=164)
    c.type("J. T. Colter", 200, 272, 24, "#3a2235", "text", 0.5, worn=0.15)


def rose(c, x, y, r, tone):
    c.fill(lumpy(x, y, r, r * 0.92, 7, 0.09, c.rng), tone, angle=30, size=r * 0.32, tones=[mix(tone, "#ffffff", 0.25), mix(tone, "#5a1a34", 0.25)], feather=3)
    for k in range(5):
        q = r * (0.82 - k * 0.17)
        a0 = k * 1.9
        c.line([(x + math.cos(a0 + t) * q, y + math.sin(a0 + t) * q * 0.9) for t in (0, 0.7, 1.4, 2.1)], mix(tone, "#4a1630", 0.45), max(2.4, r * 0.08), alpha=0.8)
        c.line([(x + math.cos(a0 + 2.6 + t) * q, y + math.sin(a0 + 2.6 + t) * q * 0.9) for t in (0, 0.6, 1.2)], mix(tone, "#ffffff", 0.5), max(2.2, r * 0.07), alpha=0.8)


def art_roses(c):
    c.fill(SKY, "#a9bfa0", angle=78, size=44, tones=["#bccdb0", "#93ad8e"], feather=2)
    for pts in ([(60, 580), (80, 440), (50, 330), (92, 240)], [(330, 580), (322, 470), (356, 390), (322, 300)], [(200, 580), (196, 480), (216, 420)]):
        c.line(pts, "#4f6340", 13)
        for t in range(3):
            i = min(t, len(pts) - 2)
            x, y = (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2
            for d in (-1, 1):
                c.fill(smooth([(x, y), (x + d * 30, y - 25), (x + d * 56, y - 20), (x + d * 34, y + 6)]), "#5f7a4a", angle=-24 * d, size=10, tones=["#7a945c", "#48603a"], feather=2.4)
    for x, y, r, t in ((96, 236, 48, "#c4667c"), (322, 296, 56, "#b34a63"), (214, 410, 44, "#dc97a2"), (46, 400, 34, "#dc97a2"), (372, 470, 38, "#c4667c")):
        rose(c, x, y, r, t)
    for d in (1, -1):  # secateurs
        c.fill(smooth([(206, 500), (206 + d * 26, 540), (206 + d * 44, 590), (206 + d * 26, 592), (206 - d * 4, 520)]), MADDER, angle=70, size=9, feather=2)
        c.fill(smooth([(206, 506), (206 + d * 20, 466), (206 + d * 8, 436), (206 - d * 9, 476)]), "#aab3b6", angle=80, size=8, tones=["#d7dcd8"], feather=1.8)
    c.fill(ellipse(206, 504, 9, 9), "#4d545e", size=5, feather=1.4)
    c.type("Tailler", 200, 84, 74, "#2f4a35", "bold", 0.5, worn=0.2)
    c.type("ses rosiers", 200, 134, 50, "#2f4a35", "bold", 0.5, worn=0.2)
    c.type("V. Ashcombe", 200, 166, 24, "#7a2f45", "text", 0.5, worn=0.15)


def art_baleine(c):
    c.fill(poly((-10, -10), (410, -10), (410, 210), (-10, 210)), "#d9d6bd", angle=3, size=34, tones=["#e9e4cc", "#c2cbbb"], feather=2)
    waves(c, 186, "#3f7f82", 1, 40)
    c.fill([(-20, 228), (100, 220), (300, 232), (420, 222), (420, 580), (-20, 580)], "#1f5560", angle=4, size=44, tones=["#286570", "#173f4e", "#33757a"], feather=6, light=0.4)
    whale = smooth([(-30, 400), (40, 318), (150, 276), (270, 290), (350, 346), (396, 330), (440, 300), (430, 372), (392, 392), (340, 402), (240, 456), (110, 474), (10, 452)])
    c.fill(whale, "#17303f", angle=-10, size=34, tones=["#22414f", "#10232f", "#2f5360"], light=0.35, feather=5)
    belly = smooth([(-30, 420), (50, 432), (150, 430), (240, 416), (230, 456), (110, 474), (10, 456)])
    c.fill(belly, "#a9c4bd", angle=-3, size=16, tones=["#8aaba8"], feather=5)
    for i in range(7):
        c.line([(10 + i * 30, 430 - i), (50 + i * 28, 446 - i * 2), (92 + i * 24, 446 - i * 4)], "#17303f", 3, alpha=0.7)
    c.tube(ellipse(58, 392, 4.5, 4.5), "#e9e4cc", 5)
    c.line([(20, 420), (60, 410), (108, 418)], "#0c1a24", 4)
    c.fill(smooth([(150, 420), (190, 470), (232, 520), (196, 512), (140, 464)]), "#17303f", angle=50, size=14, feather=3)
    c.fill(poly((232, 178), (330, 174), (312, 200), (248, 202)), MADDER, size=9, feather=2)
    c.line([(282, 176), (283, 112)], "#3d2c2b", 5)
    c.fill(poly((288, 116), (288, 168), (326, 166)), CREAM, size=9, feather=1.8)
    for x, y in ((330, 470), (360, 440), (300, 520), (60, 540)):
        c.tube(ellipse(x, y, 6, 6), "#a9d0c8", 2.6, alpha=0.7)
    c.type("La Baleine", 24, 74, 62, "#17303f", "bold", worn=0.2)
    c.type("de Stornoway", 24, 122, 46, "#17303f", "bold", worn=0.2)
    c.type("A. Morrison", 24, 536, 32, "#cfe0d2", "bold", worn=0.2)


def art_phares(c):
    c.fill(SKY, "#2c3560", angle=8, size=42, tones=["#374273", "#222a4c", "#46507e"], feather=2)
    for d in (-1, 1):
        c.shade(poly((206, 178), (206 + d * 330, 96), (206 + d * 330, 254)), "#f0e0a8", 0.62, 7)
        c.stroke([(206 + d * 26, 178), (206 + d * 130, 174), (206 + d * 230, 178)], 40, "#f3e7bc", dry=0.8, taper=0.5, alpha=0.5)
    for _ in range(24):
        c.dabs(ellipse(c.rng.uniform(10, 390), c.rng.uniform(150, 400), 2, 2), [CREAM], 1, 5, long=1)
    tower = poly((174, 214), (238, 214), (262, 476), (150, 476))
    c.fill(tower, "#e9e0c8", angle=88, size=20, tones=["#d2c8b2", "#f7f0dc"], feather=2.5)
    with c.within(tower):
        for y in (258, 344, 430):
            c.fill(poly((130, y), (290, y - 7), (290, y + 36), (130, y + 42)), "#8d3a36", angle=-2, size=14, tones=["#a34d42"], feather=2)
        c.shade(poly((222, 200), (300, 200), (300, 490), (236, 490)), "#1a1a3a", 0.45, 13)
    c.fill(poly((166, 204), (246, 203), (246, 218), (166, 219)), "#20264a", size=7, feather=1.6)
    c.fill(poly((184, 154), (228, 154), (230, 204), (182, 204)), "#f7e6a6", angle=88, size=9, tones=["#fff6d2"], feather=2)
    c.fill(smooth([(176, 156), (206, 122), (236, 156)]), "#8d3a36", size=9, feather=2)
    c.line([(192, 156), (192, 204)], "#20264a", 4)
    c.line([(220, 156), (220, 204)], "#20264a", 4)
    c.fill([(60, 500), (120, 466), (206, 456), (300, 470), (350, 506), (360, 580), (40, 580)], "#1d2036", angle=20, size=24, tones=["#30344f"], feather=5)
    waves(c, 506, "#39517a", 2, 34)
    c.type("Gardiens", 200, 70, 66, CREAM, "bold", 0.5, worn=0.2)
    c.type("de phare", 200, 112, 44, CREAM, "bold", 0.5, worn=0.2)
    c.type("E. Laing", 330, 300, 28, "#cfc6e0", "text", 0.5, worn=0.15)


def art_coeur(c):
    c.fill(SKY, "#d9a3a4", angle=82, size=44, tones=["#e5b9b4", "#c98a92"], feather=2)
    heart = smooth([(200, 494), (96, 392), (52, 296), (84, 222), (150, 214), (200, 266), (250, 214), (318, 222), (350, 296), (304, 392)])
    c.fill(heart, "#a3324a", angle=62, size=34, tones=["#b8455a", "#85263c", "#c65a68"], light=0.35, feather=5)
    with c.within(heart):
        c.fill([(40, 420), (110, 372), (150, 350), (200, 340), (262, 352), (320, 390), (360, 440), (360, 520), (40, 520)], "#3d2440", angle=20, size=22, tones=["#54305a", "#2c1a30"], feather=4)
        for x, w, h in ((140, 24, 58), (166, 44, 40), (212, 30, 72), (244, 40, 44), (284, 20, 30)):
            c.fill(poly((x, 354), (x, 354 - h), (x + w, 354 - h - 1), (x + w, 356)), "#3d2440", angle=88, size=9, feather=1.8)
            for k in range(int(w / 10)):
                c.fill(poly((x + k * 10 + 1, 356 - h), (x + k * 10 + 1, 347 - h), (x + k * 10 + 6, 347 - h), (x + k * 10 + 6, 356 - h)), "#3d2440", size=4, feather=1)
        for x, y in ((176, 334), (224, 314), (258, 334)):
            c.fill(poly((x, y), (x + 7, y), (x + 7, y + 10), (x, y + 10)), "#f7d58a", size=4, feather=1)
    for d, tone in ((-1, "#2c1a30"), (1, "#6b2740")):  # two people under a lamp
        c.fill(smooth([(200 + d * 4, 540), (200 + d * 6, 470), (200 + d * 14, 446), (200 + d * 30, 462), (200 + d * 38, 545)]), tone, angle=88, size=10, feather=2)
        c.fill(ellipse(200 + d * 13, 434, 11, 13), "#e8c3a4", size=6, feather=1.5)
        c.fill(smooth([(200 + d * 8, 424), (200 + d * 20, 418), (200 + d * 27, 432), (200 + d * 23, 444)]), "#4a2a24", size=5, feather=1.4)
    c.stroke([(40, 548), (200, 542), (360, 549)], 13, "#85263c", dry=0.5)
    c.type("Un cœur", 200, 92, 78, "#7a1f38", "hand", 0.5, worn=0.05)
    c.type("à Édimbourg", 200, 152, 60, "#7a1f38", "hand", 0.5, worn=0.05)
    c.type("Dorothy Vane", 200, 190, 28, "#54305a", "bold", 0.5, worn=0.15)


BOOKS = {  # drawing, spine colour, spine title, shelf mark
    "convois": (art_convois, "#1a2c3d", "Les Convois de l’Arctique", "940 MUN"),
    "harengs": (art_harengs, "#1f4a50", "Le Temps des harengs", "R SIN"),
    "moteurs": (art_moteurs, "#7e2e2a", "Le Diesel marin sans peine", "621 COL"),
    "abilene": (art_abilene, "#7a2f30", "La Piste d’Abilene", "R COL"),
    "canyon": (art_canyon, "#4f2f42", "Sept hommes au canyon", "R COL"),
    "roses": (art_roses, "#48603a", "Tailler ses rosiers", "635 ASH"),
    "baleine": (art_baleine, "#17303f", "La Baleine de Stornoway", "R MOR"),
    "phares": (art_phares, "#222a4c", "Gardiens de phare", "387 LAI"),
    "coeur": (art_coeur, "#85263c", "Un cœur à Édimbourg", "R VAN"),
}


def jacket(key):
    draw, tone, title, mark = BOOKS[key]
    def paint(c):
        front = Sheet(PAGE_W, TALL, sum(map(ord, key)))
        draw(front)
        spine = Sheet(SPINE, TALL, 3)
        spine.fill(poly((-20, -20), (SPINE + 20, -20), (SPINE + 20, 580), (-20, 580)), tone, angle=89, size=17, tones=[mix(tone, "#ffffff", 0.12), mix(tone, "#0c0a14", 0.2)], feather=1)
        for y in (30, 46, 424):
            spine.stroke([(-4, y), (90, y)], 5, "#d8c48c", dry=0.5, taper=0.05)
        spine.type(title, 56, 408, 37, "#efe2c2", "bold", rot=-90, worn=0.25, fit=350)
        spine.fill(poly((8, 446), (78, 445), (79, 524), (7, 525)), "#efe7d2", size=14, tones=["#ded3b8"], feather=1.6)
        for i, w in enumerate(mark.split()):
            spine.type(w, 43, 482 + i * 28, 27, "#2b2833", "bold", 0.5, worn=0.3, fit=60)
        c.put(spine, SPINE / 2, TALL / 2)
        c.put(front, SPINE + PAGE_W / 2, TALL / 2)
        # thirty years of hands and sea air
        c.stroke([(SPINE + 13, -5), (SPINE + 14, 280), (SPINE + 12, 565)], 7, "#14101c", dry=0.3, taper=0.05, alpha=0.5)
        c.stroke([(SPINE + 21, -5), (SPINE + 22, 280), (SPINE + 20, 565)], 3, "#fff6e0", dry=0.8, taper=0.05, alpha=0.6)
        for pts in ([(SPINE, 4), (280, 3), (484, 5)], [(SPINE, 556), (280, 557), (484, 555)], [(480, 0), (481, 280), (480, 560)], [(4, 0), (3, 280), (4, 560)], [(SPINE - 1, 0), (SPINE, 280), (SPINE - 1, 560)]):
            c.stroke(pts, 7, "#e9dcc0", dry=0.93, taper=0.3, alpha=0.8)
        for x, y, r in ((478, 6, 26), (478, 554, 32), (6, 6, 16), (6, 554, 18)):
            c.dabs(ellipse(x, y, r, r), ["#e2d3b4", "#cbb994"], 12, 6, long=1.5)
        c.pencil([(470, 470), (440, 510), (432, 566)], "#fff3da", 3, alpha=0.6)
        c.pencil([(473, 472), (443, 512), (435, 566)], "#17101c", 2, alpha=0.4)
        c.shade(poly((180, -20), (300, -20), (60, 590), (-60, 590)), "#ffffff", 0.07, 18)  # plastic film
        c.shade(poly((360, -20), (396, -20), (170, 590), (134, 590)), "#ffffff", 0.08, 8)
        c.grain(0.04)
        c.cut(c.trimmed(3, 3, 481, 557, rough=1.1))
    return paint


for key in BOOKS:
    ART[f"livre-{key}"] = (jacket(key), SPINE + PAGE_W, TALL, 82)


@art("ui-garde", 400, 560)
def endpaper(c):
    """First page: the slip with the dates nobody reads."""
    c.paper("#eadfc2", grain=0.03, mottle=0.03, age=0.35)
    c.fill(poly((92, 90), (320, 86), (322, 430), (90, 434)), "#f6eed8", angle=89, size=30, tones=["#ece2c6"], feather=2)
    c.type("À rendre le", 206, 128, 32, INK, "bold", 0.5, worn=0.3)
    for i in range(8):
        y = 164 + i * 32
        c.line([(106, y), (206, y + 1), (306, y - 1)], "#6d86a0", 2, alpha=0.6)
    for i, d in enumerate(["3 févr. 1988", "10 mai 1989", "20 nov. 1991", "5 oct. 1994"]):
        c.type(d, 120 + (i % 2) * 74, 157 + i * 32, 21, ["#5a3a7c", "#97352f"][i % 2], "bold", rot=c.rng.normal(0, 2), worn=0.6)
    c.shade(poly((-20, -20), (60, -20), (40, 580), (-20, 580)), "#2a1a20", 0.4, 18)
    c.cut(poly((3, 3), (397, 3), (397, 557), (3, 557)))


# ---------- Collected cards ----------
FAMILY = {"rivage": "#2f7470", "lande": "#7a4f6a", "gardiens": "#26364f"}


def card_front(family):
    tone = FAMILY[family]
    def paint(c):
        """One flat ink round the picture, and a rule."""
        c.flat(poly((0, 0), (640, 0), (640, 900), (0, 900)), "#f1e7cd")
        band = skia.Path()
        band.addPath(poly((16, 18), (624, 16), (623, 884), (17, 882)))
        band.addPath(poly((56, 57), (584, 56), (583, 844), (57, 843)))
        band.setFillType(skia.PathFillType.kEvenOdd)
        c.flat(band, tone)
        c.plane(band, (420, 300), (0.6, 1), 620, mix(tone, "#12101c", 0.4), 0.8)
        c.tube(broken((36, 38), (604, 36), (603, 864), (37, 863), (36, 38)), CREAM, 2.4, alpha=0.7, cap=skia.Paint.kButt_Cap)
        hole = poly((72, 75), (568, 73), (567, 540), (73, 541))
        c.tube(hole, mix(tone, "#12101c", 0.2), 7)
        c.cut(hole, out=True)
        c.flat(poly((112, 638), (320, 635), (528, 638), (320, 641)), tone, 0.8)
        c.cut(c.trimmed(5, 5, 635, 895, rough=1.6))
    return paint


for family in FAMILY:
    ART[f"ui-cadre-{family}"] = (card_front(family), 640, 900, 82)


@art("ui-eclat", 320, 450, 60)
def shine(c):
    """A brush of light, only seen when the card leans."""
    c.c.scale(0.5, 0.5)
    for x, w, d in ((60, 150, 0.6), (270, 210, 0.45), (520, 120, 0.75)):
        c.stroke([(x + 250, -60), (x + 120, 300), (x + 10, 620), (x - 130, 960)], w, "#ffffff", dry=d, taper=0.1, spread=0)


# ---------- Marks over what is in reach ----------
def mark(name):
    def keep(draw):
        def paint(c):
            disc = poly(*[(120 + math.cos(a) * 92 * k, 122 + math.sin(a) * 92 * k) for a, k in zip(np.arange(11) / 11 * math.tau, c.rng.uniform(0.96, 1.04, 11))])
            c.flat(disc, "#1d4148")
            c.plane(disc, (130, 110), (0.5, 1), 130, "#12303a", 0.8)
            draw(c)
        ART[f"signe-{name}"] = (paint, 240, 240, 84)
        return draw
    return keep


@mark("main")
def mark_hand(c):
    mitt = smooth([(84, 206), (76, 150), (54, 128), (52, 102), (74, 100), (92, 118), (88, 66), (106, 40), (138, 34), (164, 50), (170, 96), (166, 150), (158, 206)])
    c.fill(mitt, "#e8dcc0", angle=84, size=16, tones=["#f6eedb", "#cdbd9c"], feather=3)
    lit(c, mitt, 12, 0.35, 0.3, 9)
    for y in (74, 100, 126):
        for x in range(98, 164, 13):
            c.line([(x - 5, y - 4), (x, y + 4), (x + 5, y - 4)], [MADDER, "#2f6f6a", MADDER][(y // 26) % 3], 4)
    c.fill(poly((78, 176), (164, 174), (166, 214), (78, 216)), "#97352f", angle=88, size=8, tones=["#a94a3f", "#7a2a28"], feather=3)


@mark("parole")
def mark_talk(c):
    bubble = smooth([(52, 104), (70, 62), (124, 50), (182, 66), (198, 108), (176, 146), (122, 158), (96, 192), (92, 154), (64, 138)])
    c.fill(bubble, CREAM, angle=12, size=22, tones=["#fbf4e0", BONE], feather=3.5)
    for i, x in enumerate((92, 125, 158)):
        c.fill(ellipse(x, 105 + (i % 2) * 3, 10, 11), "#1d4148", angle=60, size=7, feather=2.4)


@mark("lettre")
def mark_letter(c):
    env = poly((44, 82), (190, 70), (198, 164), (52, 178))
    c.shade(env, "#0c1a20", 0.45, 8, 4, 8)
    c.fill(env, CREAM, angle=-5, size=22, tones=["#fbf4e0", BONE], feather=2.5)
    c.line(broken((46, 86), (124, 136), (190, 74)), "#9d8a64", 5)
    c.line(broken((54, 174), (108, 126)), "#9d8a64", 3.5, alpha=0.8)
    c.line(broken((196, 160), (142, 122)), "#9d8a64", 3.5, alpha=0.8)
    c.fill(ellipse(123, 130, 15, 15), MADDER, size=8, tones=["#b34a42"], feather=2.5)


@mark("releve")
def mark_glass(c):
    c.fill(ellipse(122, 122, 76, 76), "#a48d57", angle=40, size=16, tones=["#cdb87e", "#7e6a3e"], feather=3)
    lit(c, ellipse(122, 122, 76, 76), 12, 0.45, 0.4, 9)
    c.fill(ellipse(122, 122, 58, 58), CREAM, size=18, tones=["#fbf4e0"], feather=2)
    for i in range(9):
        a = math.radians(-200 + i * 27.5)
        c.line([(122 + math.cos(a) * 43, 122 + math.sin(a) * 43), (122 + math.cos(a) * 53, 122 + math.sin(a) * 53)], INK, 3.6)
    c.line([(136, 164), (120, 130), (96, 84)], MADDER, 10)
    c.fill(ellipse(122, 134, 9, 9), INK, size=5, feather=1.5)
    c.stroke([(96, 160), (146, 159)], 6, INK, dry=0.2)


@mark("registre")
def mark_ledger(c):
    c.put(lantern_book(), 124, 126, 0.58, -4)


@mark("cle")
def mark_key(c):
    c.tube(ellipse(90, 92, 28, 27), "#5d5230", 19)
    c.tube(ellipse(90, 92, 28, 27), "#c9b06a", 12)
    c.fill(rod((108, 110), (182, 184), 9), "#c9b06a", angle=45, size=7, tones=["#e2cd8c", "#8d7236"], feather=2)
    for x, y in ((158, 160), (176, 178)):
        c.fill(rod((x, y), (x + 20, y - 20), 7), "#b89d58", angle=45, size=6, feather=1.6)
    c.line([(70, 112), (56, 142), (62, 166)], "#3a211c", 6)
    c.fill(smooth([(40, 162), (62, 152), (86, 164), (84, 200), (60, 212), (42, 196)]), MADDER, angle=70, size=10, tones=["#b34a42"], feather=2.5)
    c.fill(ellipse(62, 172, 4, 4), CREAM, size=4, feather=1.4)


@art("curseur", 44, 44, 95)
def cursor(c):
    """A sharpened pencil, painted four times too big."""
    s = Sheet(176, 176, 2)
    s.tube(broken((46, 38), (146, 138)), "#17202c", 50)
    s.fill(poly((22, 12), (78, 34), (42, 70)), "#17202c", size=10, feather=3)
    s.fill(rod((70, 62), (142, 134), 18), "#2f7470", angle=45, size=10, tones=["#4a918c", "#235a58"], feather=2)
    s.fill(poly((32, 24), (86, 48), (56, 78)), "#efdcb4", angle=45, size=9, feather=2)
    s.fill(poly((28, 20), (54, 32), (40, 46)), "#17202c", size=7, feather=1.5)
    s.fill(rod((138, 130), (154, 146), 18), "#c08a76", size=8, feather=2)
    c.put(s, 22, 22, 0.25)


# ---------- Paper for everything else ----------
@art("ui-rond", 900, 900, 80)
def ring_stroke(c):
    """A ring cut out in one go, never the same width twice. White, CSS tints it."""
    at = lambda t, r: (450 + math.cos(t) * r, 450 + math.sin(t) * r)
    turn = np.linspace(-math.pi / 2, math.pi * 1.5, 40)
    c.flat(poly(*[at(t, 409 + c.rng.normal(0, 1.5)) for t in turn], *[at(t, 400 - 4 * math.sin(t * 1.5) + c.rng.normal(0, 1.5)) for t in turn[::-1]]), "#ffffff")


@art("ui-lavis", 1000, 380, 76)
def wash(c):
    """Dark paper under words written on the view."""
    path = poly((44, 118), (420, 100), (962, 112), (948, 196), (956, 276), (560, 288), (56, 272), (38, 190))
    c.flat(path, "#14282f")
    c.plane(path, (640, 150), (0.5, 1), 380, "#0d1c22", 0.7)


@art("ui-bande", 1000, 230, 80)
def strip(c):
    """A piece cut out of the official map, with its white margin."""
    c.paper("#f4ecd8", grain=0.01, mottle=0.012)
    c.cut(poly((16, 26), (520, 16), (984, 22), (978, 120), (986, 208), (430, 214), (20, 204), (24, 110)))
    top = Sheet(1000, 230, 12)
    sea = poly((34, 42), (520, 33), (966, 38), (961, 120), (968, 191), (430, 197), (38, 188), (41, 110))
    top.flat(sea, "#2f6a70")
    top.plane(sea, (560, 60), (1, 0.6), 420, "#22525a", 0.7)
    with top.within(sea):
        land = [(690, 240), (742, 168), (826, 150), (872, 92), (950, 72), (1020, 30), (1020, 240)]
        for w, tone, a in ((46, "#4c8a8b", 0.55), (20, "#7fb0a8", 0.6)):  # shallows
            top.tube(broken(*land), tone, w, a)
        top.flat(poly(*land), "#8a7f4a")
        top.plane(poly(*land), (880, 130), (0.7, 1), 130, "#5f6a3e", 0.9)
    c.put(top, 500, 115)
    under = c.surface.makeImageSnapshot()
    c.c.clear(skia.ColorTRANSPARENT)
    c.c.drawImage(under, 0, 0, skia.SamplingOptions(), skia.Paint(ImageFilter=skia.ImageFilters.DropShadow(0, 7, 6, 6, skia.Color(12, 20, 28, 130))))


@art("ui-marge", 1500, 960, 70)
def map_margin(c):
    """The white margin of the big map, handled too much."""
    c.paper("#eee3c8", grain=0.035, mottle=0.03, age=0.3)
    c.cut(c.trimmed(10, 10, 1490, 950, rough=5))


def heights():
    """Lossay as the game has it, one row every 4 m. Same numbers as src/world/island.js."""
    data = json.loads((ROOT / "src/island/roads.json").read_text())
    (nx, nz), (low, high) = data["size"], data["range"]
    raw = np.frombuffer(zlib.decompress((ROOT / "src/island/height.bin").read_bytes()), np.uint8).astype(int)
    code = np.cumsum((raw[:nx * nz] * 256 + raw[nx * nz:]).reshape(nz, nx), 1) & 0xFFFF
    return low + code / 65535 * (high - low)


@art("ui-ile", 1680, 1060, 84)
def island(c):
    """The council map: every fifty metres of height is one more sheet of coloured paper, cut out and laid on the last."""
    from contourpy import contour_generator
    from scipy.ndimage import gaussian_filter, zoom
    h = heights()
    grid = lambda a: gaussian_filter(np.asarray(a, float), 1.2)
    k = 1680 / h.shape[1]
    pixels = lambda name: np.array(skia.Image.open(str(ROOT / f"src/island/{name}.webp")).convert(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType)) / 255.0

    def sheet_at(a, level, off=1.8, smallest=24):
        path = skia.Path()
        for ring in contour_generator(z=np.pad(a, 1, constant_values=-99)).lines(level):
            pts = (np.array(ring) - 0.5) * k
            if len(pts) < smallest:
                continue
            pts = np.roll(pts[:-1], -int(np.hypot(*(pts[:-1] - pts.mean(0)).T).argmax()), 0)
            path.addPoly([skia.Point(*map(float, p)) for p in corners(np.vstack([pts, pts[:1]]), off)[:-1]], True)
        path.setFillType(skia.PathFillType.kEvenOdd)
        return path

    whole = poly((-9, -9), (1690, -9), (1690, 1070), (-9, 1070))
    c.flat(whole, "#2a6169")
    c.flat(poly((-9, -9), (400, -9), (820, 1070), (-9, 1070)), "#255a63")
    c.flat(poly((1690, 260), (1690, 1070), (1080, 1070)), "#255a63")
    rough = gaussian_filter(h, 5)
    for level, tone in ((-9.5, "#37767a"), (-5, "#4f938f")):  # shallows
        c.flat(sheet_at(rough, level, 3), tone)
    soft = gaussian_filter(h, 2.6)
    inks = ["#8f9250", "#a8763f", "#8a5236", "#6f6470", "#8d8590", "#c3bbae"]
    levels = [0.4, 32, 70, 110, 155, 200]
    cover, wood = pixels("cover"), pixels("lines")[..., 2]
    for i, (level, tone) in enumerate(zip(levels, inks)):
        path = sheet_at(soft, level)
        with c.moved(4, 5):
            c.flat(path, "#1b1d2c", 0.5 if i == 0 else 0.34)
        c.flat(path, tone)
        c.tube(path, mix(tone, "#fff3d6", 0.45), 2, 0.8)
        if i == 0:
            with c.within(path):
                c.flat(sheet_at(grid(cover[..., 2]), 0.45, 1.2, 12), "#e6d6a8")  # sand
                fields = sheet_at(gaussian_filter(1 - cover[..., 1], 3), 0.62, 3)
                c.flat(fields, "#a7a65c", 0.7)
    trees = sheet_at(gaussian_filter(wood[::3, ::3], 1.5), 0.5)
    trees.transform(skia.Matrix.Scale(1680 / (wood[::3, ::3].shape[1] * k), 1060 / (wood[::3, ::3].shape[0] * k)))
    with c.moved(3, 4):
        c.flat(trees, "#1b1d2c", 0.4)
    c.flat(trees, "#24473f")
    # the side away from the light, in grain
    big = zoom(gaussian_filter(h, 6), (1060 / h.shape[0], 1680 / h.shape[1]), order=1)
    gy, gx = np.gradient(big)
    steep = np.clip((gx * 0.72 + gy * 0.7) * -4.4, -1, 1)
    g = np.tile(brush.noise(0.056, 0.19), (3, 4))[:1060, :1680]
    for sign, ink, strong in ((1, (24, 20, 40), 0.55), (-1, (255, 238, 204), 0.3)):
        a = np.clip((np.clip(steep * sign - 0.2, 0, 1) * 1.3 - g) / 0.5 + 0.3, 0, 1) * np.clip(steep * sign * 4 - 0.8, 0, 1) * strong * np.clip(big / 2, 0, 1)
        c.c.drawImage(skia.Image.fromarray(np.ascontiguousarray(np.dstack([np.full((1060, 1680, 3), ink, np.uint8), (a * 255).astype(np.uint8)])), skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType), 0, 0)


@art("ui-plis", 1100, 694, 72)
def folds(c):
    """Grey paper with its folds, laid over the map."""
    c.paper("#8a8580", grain=0.05, mottle=0.04, creases=[(366, 0, 370, 694, 1.9), (733, 0, 729, 694, 1.9), (0, 347, 1100, 349, 1.9), (0, 60, 90, 0, 1), (1010, 694, 1100, 600, 1.2)])


@art("ui-reliure", 1500, 1000, 58)
def binding(c):
    """The notebook lying open: cloth boards behind the pages."""
    board = poly((0, 0), (1500, 0), (1500, 1000), (0, 1000))
    c.flat(board, "#2b5a68")
    c.plane(board, (180, 0), (-1, 0.1), 200, "#21485a", 0.8)
    c.plane(board, (1180, 0), (1, 0.12), 420, "#21485a", 0.8)
    c.flat(poly((708, 0), (792, 0), (792, 1000), (708, 1000)), "#1c3a48")
    for x, y, a, b in ((0, 0, 1, 1), (1500, 0, -1, 1), (0, 1000, 1, -1), (1500, 1000, -1, -1)):
        c.flat(poly((x, y), (x + a * 124, y), (x, y + b * 118)), "#8d3a36")
    c.cut(rounded(10, 10, 1490, 990, 20, 0.6, c.rng))


@art("ui-feuillet", 760, 1000, 78)
def leaf(c):
    """Right-hand page. CSS mirrors it for the left."""
    c.paper("#efe4c9", grain=0.03, mottle=0.03, age=0.12, creases=[(560, 1000, 760, 800, 0.5)])
    for i in range(21):
        y = 90.9 + i * 45.45
        c.line([(-8, y), (380, y + 1.5), (768, y)], "#7f96ab", 2, alpha=0.5)
    c.shade(poly((-60, -20), (24, -20), (24, 1020), (-60, 1020)), "#3a2418", 0.6, 34)
    c.cut(c.trimmed(-20, 4, 754, 996, rough=1.6))


@art("ui-viseur", 1200, 800, 78)
def finder(c):
    """Inside of the viewfinder."""
    c.flat(poly((6, 6), (1194, 6), (1194, 794), (6, 794)), "#1c1a24")
    c.cut(rounded(44, 44, 1156, 756, 40, 1, c.rng), out=True)
    mark = "#f4ead2"
    for x, y, a, b in ((104, 100, 1, 1), (1096, 100, -1, 1), (104, 700, 1, -1), (1096, 700, -1, -1)):
        c.tube(broken((x + 54 * a, y), (x, y), (x, y + 54 * b)), mark, 6, alpha=0.9, cap=skia.Paint.kButt_Cap)
    c.tube(ellipse(600, 400, 38, 38), mark, 4, alpha=0.85)


@art("ui-scotch", 150, 50)
def sticky(c):
    c.shade(poly((6, 6), (144, 4), (146, 44), (4, 46)), "#dcc88e", 0.8, 1.2)
    for x in (6, 144):
        for i in range(7):
            c.line([(x - 3, 7 + i * 6), (x + 3, 10 + i * 6)], "#efe0b2", 2.4, alpha=0.7)
    c.line([(12, 14), (74, 12), (138, 14)], "#fff6d8", 4, alpha=0.5)
    c.line([(12, 38), (74, 40), (138, 37)], "#a98f58", 2.4, alpha=0.4)


@art("ui-volant", 260, 110)
def tag(c):
    """Luggage label, for the one key there is."""
    path = poly((8, 54), (38, 12), (250, 10), (252, 98), (38, 100))
    c.paper("#efe3c4", grain=0.01, mottle=0.012)
    c.cut(path)
    c.fill(ellipse(38, 55, 10, 10), "#97352f", size=5, feather=1.5)
    c.c.drawPath(ellipse(38, 55, 5, 5), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))
    c.line([(60, 20), (150, 18), (242, 20)], "#97352f", 2.4, alpha=0.6)
    c.line([(60, 90), (150, 91), (242, 89)], "#97352f", 2.4, alpha=0.6)


def main():
    names = sys.argv[1:] or ["*"]
    out = pathlib.Path(ROOT, "src/art")
    book = ROOT / "src/ui/lettres.json"
    known = json.loads(book.read_text()) if book.exists() else {}
    for name, (draw, w, h, q) in ART.items():
        if not any(fnmatch.fnmatch(name, n) for n in names):
            continue
        c = Sheet(w, h, seed=getattr(draw, "seed", sum(map(ord, name))))
        draw(c)
        c.save(str(out / f"{name}.webp"), q)
        print(f"{name} {w}x{h} {(out / f'{name}.webp').stat().st_size // 1024} kB", flush=True)
    book.write_text(json.dumps(dict(sorted({**known, **LETTERS}.items())), separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
