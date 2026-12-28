"""What people and animals share on top of brush.py: shapes cut with a knife, their planes, limbs, hands.

    @drawing(900, 900, 512)              canvas size, then the height it is saved at
    def iain(c): ...                     becomes src/art/iain.webp
    run(sys.argv[1:])                    draws everything, or only what has one of the words in its name
"""
import math
import os
from contextlib import contextmanager
from multiprocessing import Pool

import numpy as np
import skia

from brush import Canvas, rgb, smooth

ART = os.path.join(os.path.dirname(__file__), "../../src/art")
DRAWINGS = {}


def drawing(w, h, out, name=None, crop=None, **kw):
    """crop: left, top, right, bottom of what is kept. A figure stands on the middle of the bottom edge."""
    def keep(fn):
        DRAWINGS[name or fn.__name__.replace("_", "-")] = (fn, w, h, out, crop or (0, 0, w, h), kw)
        return fn
    return keep


def carve(pts, r=10):
    """Straight cuts, with each corner barely taken off. A point may bring its own radius: (x, y, r)."""
    n, path = len(pts), skia.Path()
    for i, p in enumerate(pts):
        a, b = pts[i - 1], pts[(i + 1) % n]
        cut = p[2] if len(p) > 2 else r
        ends = []
        for q in (a, b):
            L = math.hypot(q[0] - p[0], q[1] - p[1]) or 1
            k = min(cut, L * 0.45) / L
            ends.append((p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))
        (path.lineTo if i else path.moveTo)(*ends[0])
        path.quadTo(p[0], p[1], *ends[1])
    path.close()
    return path


def sleeve(pts, widths, r=(26, 40, 8)):
    """A bent limb with a flat cut at the end. r: how round the start, the bend and the end are."""
    left, right, n = [], [], len(pts)
    for i, (x, y) in enumerate(pts):
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, n - 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        dx, dy, w = (b[0] - a[0]) / L, (b[1] - a[1]) / L, widths[i] / 2
        k = r[0] if i == 0 else r[2] if i == n - 1 else r[1]
        left.append((x + dy * w, y - dx * w, k))
        right.append((x - dy * w, y + dx * w, k))
    return carve(left + right[::-1])


def rotated(x, y, turn):
    """Places what hangs from (x, y)."""
    a = math.radians(turn)
    return lambda u, v, *r: (x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v, *r)


def bend(hip, foot, thigh, calf, way=1):
    """Where the knee is."""
    dx, dy = foot[0] - hip[0], foot[1] - hip[1]
    d = min(math.hypot(dx, dy), thigh + calf - 1)
    k = (thigh * thigh - calf * calf + d * d) / (2 * d)
    out = way * math.sqrt(max(0, thigh * thigh - k * k))
    n = math.hypot(dx, dy)
    return hip[0] + dx / n * k + dy / n * out, hip[1] + dy / n * k - dx / n * out


class Fig(Canvas):
    hold = 0.3  # flat ink, a little grain, flat ink again
    bold = 1  # a face made for a portrait needs bigger eyes when it is painted small

    def fresh(self, key):
        """Same strokes for the same part from one pose to the next, so only what moves changes."""
        self.rng = np.random.default_rng(sum(ord(ch) * 31 ** (i % 5) for i, ch in enumerate(key)))

    @contextmanager
    def cut(self, shape, ink, wander=2.2):
        """One flat ink, cut by hand. The planes are up to you: what is painted inside the block stays on it."""
        path = shape if isinstance(shape, skia.Path) else carve(shape)
        self.c.saveLayer(None, None)
        self.c.clipRect(skia.Rect.MakeWH(self.w, self.h))
        flat = skia.Paint(AntiAlias=True, Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=wander * 2)
        flat.setColor4f(self.tint(ink, 0.008))
        self.c.drawPath(path, flat)
        self.c.saveLayer(None, skia.Paint(BlendMode=skia.BlendMode.kSrcATop))
        yield path
        self.c.restore()
        self.c.drawImage(self._mask(path, wander), 0, 0, skia.SamplingOptions(), skia.Paint(BlendMode=skia.BlendMode.kDstIn))
        self.c.restore()

    def facet(self, shape, way, ink, reach=0, alpha=0.95):
        """A plane of shade or light. Its outline is clean, and its ink gives way in grain towards the angle way. No reach: flat."""
        path = shape if isinstance(shape, skia.Path) else carve(shape, 3)
        if not reach:
            flat = skia.Paint(AntiAlias=True)
            flat.setColor4f(self.tint(ink, 0.008))
            flat.setAlphaf(alpha)
            return self.c.drawPath(path, flat)
        a = math.radians(way)
        d = (math.cos(a), math.sin(a))
        at = min(((p.x(), p.y()) for p in path.getPoints(path.countPoints())), key=lambda p: p[0] * d[0] + p[1] * d[1])
        self.plane(path, (at[0] - d[0], at[1] - d[1]), d, reach, ink, alpha, self.hold)

    @contextmanager
    def small(self, frm, to, k, angle=0, bold=1.7):
        """Paints something made for a portrait smaller: its point frm lands on to."""
        self.c.save()
        self.c.translate(*to)
        self.c.rotate(angle)
        self.c.scale(k, k)
        self.c.translate(-frm[0], -frm[1])
        self.bold = bold
        yield
        self.bold = 1
        self.c.restore()

    @contextmanager
    def moved(self, dx=0, dy=0, turn=0, about=(0, 0), wide=1, tall=1):
        """Whatever is painted inside is shifted, and turned or stretched about a point. For the parts that move in one piece."""
        self.c.save()
        self.c.translate(about[0] + dx, about[1] + dy)
        self.c.rotate(turn)
        self.c.scale(wide, tall)
        self.c.translate(-about[0], -about[1])
        yield
        self.c.restore()

    def glaze(self, shape, color, alpha=0.4, blur=10):
        """The glow round a lamp."""
        path = shape if isinstance(shape, skia.Path) else smooth(shape)
        p = skia.Paint(AntiAlias=True, MaskFilter=skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
        p.setColor4f(skia.Color4f(*rgb(color), alpha))
        self.c.drawPath(path, p)

    def blot(self, x, y, rx, ry, color, turn=0, rough=0.08):
        """A small full mark: an eye, a nostril, a button."""
        rx, ry = rx * self.bold ** 0.8, ry * self.bold ** 0.8
        a = np.linspace(0, 2 * math.pi, 9)[:-1]
        k = 1 + self.rng.normal(0, rough, 8)
        ca, sa = math.cos(math.radians(turn)), math.sin(math.radians(turn))
        pts = [(x + math.cos(t) * rx * q * ca - math.sin(t) * ry * q * sa, y + math.cos(t) * rx * q * sa + math.sin(t) * ry * q * ca) for t, q in zip(a, k)]
        p = skia.Paint(AntiAlias=True)
        p.setColor4f(self.tint(color, 0.02))
        self.c.drawPath(smooth(pts), p)

    @contextmanager
    def rod(self, pts, widths, inks, r=(10, 40, 6), wander=1.4):
        """A limb in three planes, with its pale side to the sky, which is up and to the left. inks: ink, shade, light."""
        dx, dy = pts[-1][0] - pts[0][0], pts[-1][1] - pts[0][1]
        L = math.hypot(dx, dy) * (1 if dx * 0.6 - dy * 0.8 < 0 else -1)
        nx, ny = -dy / -L, dx / -L
        way = math.degrees(math.atan2(ny, nx))
        off = lambda k, part: sleeve([(x + nx * w * k, y + ny * w * k) for (x, y), w in zip(pts, widths)], [w * part for w in widths], (4, r[1], 2))
        with self.cut(sleeve(pts, widths, r), inks[0], wander):
            self.facet(off(0.36, 0.6), way, inks[1], max(widths) * 1.5)
            self.facet(off(-0.42, 0.32), way, inks[2])
            yield

    def hand(self, x, y, size, turn, fingers, inks, thumb=None, back=False):
        """(x, y): the middle of the palm. fingers: (offset across the knuckles, angle, length) in palm sizes. thumb: (along, across, angle, length)."""
        at = rotated(x, y, turn)
        q = lambda u, v, *k: at(u * size, v * size, *[n * size for n in k])
        def finger(u, v, a, long, w):
            a = math.radians(a)
            tip, mid = (u + math.cos(a) * long, v + math.sin(a) * long), (u + math.cos(a + 0.12) * long * 0.52, v + math.sin(a + 0.12) * long * 0.52)
            with self.rod([q(u, v), q(*mid), q(*tip)], [w * size, w * size * 1.04, w * size * 0.76], inks, (2, size * 0.2, size * w * 0.36), size * 0.012):
                pass
        if thumb and back:
            finger(*thumb, 0.26)
        for v, a, long in fingers:
            finger(0.26, v, a, long, 0.235)
        with self.cut([q(-0.62, -0.25, 0.04), q(-0.2, -0.36, 0.2), q(0.3, -0.43, 0.12), q(0.43, -0.1, 0.2), q(0.36, 0.42, 0.12), q(-0.1, 0.38, 0.2), q(-0.62, 0.25, 0.04)], inks[0], size * 0.014):
            self.facet([q(-0.7, 0.06), q(-0.1, 0.12), q(0.5, 0.02), q(0.6, 0.6), q(-0.7, 0.6)], turn + 90, inks[1], size * 0.7)
            if not back:
                self.facet([q(-0.36, -0.5), q(0.12, -0.5), q(0.2, -0.2), q(-0.04, 0.02), q(-0.44, -0.02)], turn - 90, inks[2], size * 0.6, 0.45)
        if thumb and not back:
            finger(*thumb, 0.27)


def _draw(name):
    fn, w, h, out, (x0, y0, x1, y1), kw = DRAWINGS[name]
    c = Fig(w, h, seed=7)
    fn(c, **kw)
    small = skia.Surface(round((x1 - x0) * out / (y1 - y0)), out)
    small.getCanvas().drawImageRect(c.surface.makeImageSnapshot().withDefaultMipmaps(), skia.Rect.MakeLTRB(x0, y0, x1, y1), skia.Rect.MakeWH(small.width(), out),
                                    skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), None, skia.Canvas.kFast_SrcRectConstraint)
    small.makeImageSnapshot().save(os.path.join(ART, name + ".webp"), skia.kWEBP, 80)
    return name


def run(args):
    names = [n for n in DRAWINGS if not args or any(a in n for a in args)]
    with Pool(8) as pool:
        for n in pool.imap_unordered(_draw, names):
            print(n)


def sheet(path, names, grounds=("#6b4426", "#46502a", "#66645f", "#8d7c62"), h=512, black=False, cols=6):
    """The drawings side by side on the colours they stand on. black: silhouettes only."""
    imgs = [skia.Image.open(os.path.join(ART, n + ".webp")) for n in names]
    size = [(round(i.width() * h / i.height()), h) for i in imgs]
    rows = [list(range(i, min(i + cols, len(imgs)))) for i in range(0, len(imgs), cols)]
    w = max(sum(size[i][0] + 24 for i in r) for r in rows)
    s = skia.Surface(w, len(rows) * (h + 30))
    c = s.getCanvas()
    c.clear(skia.Color(200, 200, 190))
    for k, r in enumerate(rows):
        x = 0
        for i in r:
            if not black:
                c.drawRect(skia.Rect.MakeXYWH(x, k * (h + 30), size[i][0] + 24, h + 30), skia.Paint(Color4f=skia.Color4f(*rgb(grounds[(i + k) % len(grounds)]), 1)))
            p = skia.Paint(ColorFilter=skia.ColorFilters.Blend(skia.ColorBLACK, skia.BlendMode.kSrcIn)) if black else None
            c.drawImageRect(imgs[i], skia.Rect.MakeXYWH(x + 12, k * (h + 30) + 15, *size[i]), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear), p)
            x += size[i][0] + 24
    s.makeImageSnapshot().save(path, skia.kPNG)
