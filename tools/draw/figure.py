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

from brush import GRAIN, Canvas, noise, picture, rgb, smooth, toward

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


def spine(pts, widths, bend, least=0):
    """The middle of a limb, its corners turned over a length bend: x, y, the unit across it, half its width, how much that side sees the sky (-1 to 1), and how much of the shade there is."""
    out = []
    for i, (x, y) in enumerate(pts):
        w = widths[i]
        if i in (0, len(pts) - 1):
            out.append((x, y, w))
            continue
        turn = []
        for j in (i - 1, i + 1):
            L = math.dist(pts[j], (x, y)) or 1
            k = min(max(bend, w * 0.55), L * 0.45) / L
            turn.append((x + (pts[j][0] - x) * k, y + (pts[j][1] - y) * k, w + (widths[j] - w) * k))
        for t in (n / 7 for n in range(8)):
            out.append(tuple(a * (1 - t) ** 2 + 2 * m * t * (1 - t) + b * t * t for a, m, b in zip(turn[0], (x, y, w), turn[1])))
    line = []
    for i, (x, y, w) in enumerate(out):
        a, b = out[max(i - 1, 0)], out[min(i + 1, len(out) - 1)]
        L = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        nx, ny = (b[1] - a[1]) / L, (a[0] - b[0]) / L
        sky = -(nx + ny) * 0.707
        k = (abs(sky) - 0.22) / 0.42
        line.append((x, y, nx, ny, w / 2, math.copysign(min(1, max(least, k if k > 0.3 else 0)), sky), 1))  # no slivers
    return line


def ribbon(line, span, ends=lambda i: (0, 0)):
    """What lies between two lines that run along a spine. span: from how much a side sees the sky, and how much of the shade there is, to where both lines are. 1 is the edge. It is laid in lengths, so it can fold over itself."""
    path = skia.Path()
    path.setFillType(skia.PathFillType.kWinding)
    at = lambda q, u: (q[0] + q[2] * q[4] * u, q[1] + q[3] * q[4] * u)
    for i, (a, b) in enumerate(zip(line, line[1:])):
        (a0, a1), (b0, b1), (ra, rb) = span(*a[5:]), span(*b[5:]), ends(i)
        quad = [(*at(a, a0), ra), (*at(a, a1), ra), (*at(b, b1), rb), (*at(b, b0), rb)]
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(quad, quad[1:] + quad[:1]))
        path.addPath(carve(quad if area > 0 else quad[::-1], 0))
    return skia.Simplify(path)  # in one piece, or a hair of what is behind shows between two lengths


def opened(line):
    """Out of a shoulder or an elbow the shade opens like a fan."""
    a, b = line[:2]
    line[:1] = [(*(p + (q - p) * t for p, q in zip(a[:6], b)), f) for t, f in ((0, 0), (0.2, 0.3), (0.4, 0.62), (0.6, 0.86), (0.8, 1))]


def folded(pts):
    """Which corner of a limb is bent more than a right angle, if there is one."""
    for i in range(1, len(pts) - 1):
        (ax, ay), (x, y), (bx, by) = pts[i - 1:i + 2]
        if (x - ax) * (bx - x) + (y - ay) * (by - y) < 0.05 * math.dist(pts[i - 1], pts[i]) * math.dist(pts[i], pts[i + 1]):
            return i


def limb(line, r, joints):
    """The outline of a limb along its spine. At a joint it ends in a ball, and the spine is made longer so that the planes go on under the curve."""
    shape = ribbon(line, lambda *_: (-1, 1), lambda i: (r[0] if i == 0 else 0, r[2] if i == len(line) - 2 else 0))
    for joint, (x, y, nx, ny, half, *_), way, i in zip(joints, (line[0], line[-1]), (1, -1), (0, -1)):
        if joint:
            shape = skia.Op(shape, skia.Path().addCircle(x, y, half), skia.kUnion_PathOp)
            line[i] = (x + ny * half * way, y - nx * half * way, *line[i][2:])
    return shape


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

    @property
    def close(self):
        """A portrait: there is room for what would be lost on somebody painted small."""
        return self.bold == 1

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
    def rod(self, pts, widths, inks, r=(10, 40, 6), wander=1.4, least=0, joints=(False, False)):
        """A limb in three planes. The sky is up and to the left, so the shade goes to the other side where a limb folds back. inks: ink, shade, light. least: how much shade and light there is even where a limb points at the sky. joints: which ends are an elbow, round, with the other half of the arm on it."""
        if i := folded(pts):  # the second half lies over the first
            with self.rod(pts[:i + 1], widths[:i + 1], inks, (r[0], r[1], 0), wander, least, (joints[0], True)):
                pass
            with self.rod(pts[i:], widths[i:], inks, (0, r[1], r[2]), wander, least, (True, joints[1])):
                yield
            return
        line = spine(pts, widths, r[1], least)
        shape = limb(line, r, joints)
        if r[0] > 20 or joints[0]:
            opened(line)
        with self.cut(shape, inks[0], wander):
            for side in (-1, 1):
                self.facet(ribbon(line, lambda k, f: (side * 1.09, side * (1.09 - 0.9 * f * max(0, -k * side)))), 0, inks[1])
                self.facet(ribbon(line, lambda k, f: (side * 1.09, side * (1.09 - 0.5 * max(0, k * side)))), 0, inks[2])
            yield

    def rub(self, path, ink, press=0.5):
        """The crayon passed lightly over a shape: only the tops of the grain take it."""
        self.c.saveLayer(path.getBounds().makeOutset(2, 2), None)
        self.facet(path, 0, ink, alpha=1)
        self.c.drawPaint(self.crayon(press))
        self.c.restore()

    def lift(self, edge, ink, dx, dy=0, press=0.44):
        """Along the edge of a shade, the crayon lifts: five strips, each shifted by (dx, dy), each with less on it."""
        for k in range(5):
            strip = [(x + dx * k, y + dy * k) for x, y in edge] + [(x + dx * (k + 1), y + dy * (k + 1)) for x, y in edge[::-1]]
            self.rub(carve(strip, 0), ink, press - k * 0.1)

    @contextmanager
    def woolly(self, pts, widths, inks, r=(40, 40, 8), wander=2, side=0, joints=(False, False), fan=False):
        """A sleeve of thick cloth: one long light and one long shade from the shoulder to the wrist, with crayon where each gives way.
        side: 1 or -1 keeps the light on the same side from one pose to the next, 0 finds the one nearest the sky.
        fan: the shade opens from the shoulder, for an arm that lies on a coat of the same cloth."""
        if i := folded(pts):
            with self.woolly(pts[:i + 1], widths[:i + 1], inks, (r[0], r[1], 0), wander, side, (joints[0], True), fan):
                pass
            with self.woolly(pts[i:], widths[i:], inks, (0, r[1], r[2]), wander, side, (True, joints[1])):
                yield
            return
        line = spine(pts, widths, r[1])
        shape = limb(line, r, joints)
        dx, dy = pts[-1][0] - pts[0][0], pts[-1][1] - pts[0][1]
        side = side or (1 if dx * 0.6 - dy * 0.8 >= 0 else -1)  # 1: above an arm that points to the right
        if fan:
            opened(line)
        band = lambda a, b: ribbon(line, lambda _, f: (side * (f * (a + 1.1) - 1.1), side * (f * (b + 1.1) - 1.1)))
        with self.cut(shape, inks[0], wander):
            self.facet(band(-1.1, -0.1), 0, inks[1])
            for k in range(5):  # the crayon lifts
                self.rub(band(-0.12 + k * 0.08, -0.03 + k * 0.08), inks[1], 0.44 - k * 0.1)
                self.rub(band(-1.1, -0.98 + k * 0.07), inks[0], 0.07)
            self.facet(ribbon(line, lambda *_: (side * 0.46, side * 1.1)), 0, inks[2])
            yield

    def blush(self, x, y, rx, ry, color, alpha=0.8, turn=0):
        """The side of the crayon, rubbed in a round: a cheek the wind has been at."""
        path = skia.Path().addOval(skia.Rect.MakeLTRB(x - rx, y - ry, x + rx, y + ry))
        path.transform(skia.Matrix.RotateDeg(turn, (x, y)))
        fine = max(1, math.ceil(self.c.getTotalMatrix().mapRadius(1) - 0.01))
        R = math.ceil(max(rx, ry))
        v, u = np.mgrid[-R * fine:R * fine, -R * fine:R * fine].astype(np.float32) / fine
        a = math.radians(turn)
        d = np.hypot((u * math.cos(a) + v * math.sin(a)) / rx, (v * math.cos(a) - u * math.sin(a)) / ry)
        i, j = ((np.arange(2 * R * fine) + int(k * fine)) % 512 for k in (y, x))
        ink = self.tint(color, 0.01)
        px = np.zeros((*d.shape, 4), np.uint8)
        px[..., :3] = [int(k * 255) for k in (ink.fR, ink.fG, ink.fB)]
        px[..., 3] = np.clip((np.clip(1.9 * (1 - d), 0, 1.35) - 0.5 - (noise(0.09 / GRAIN, 0.3 / GRAIN)[np.ix_(i, j)] - 0.5) * min(1, R / 45)) / 0.5 + 0.35, 0, 1) * np.clip((1 - d) * 6, 0, 1) * alpha * 255
        self.c.drawPath(path, skia.Paint(AntiAlias=True, Shader=picture(px, scale=1 / fine, at=(x - R, y - R))))

    def cuff(self, pts, width, ink, long=34, shade=None):
        """The band at the end of a sleeve, cut on its own: it goes round the wrist, whatever is behind it."""
        (x0, y0), (x1, y1) = pts[-2:]
        L = math.dist(pts[-2], pts[-1])
        at = lambda d: (x1 + (x1 - x0) / L * d, y1 + (y1 - y0) / L * d)
        with self.rod([at(-long), at(4)], [width * 1.06, width * 1.02], (ink, shade or toward(ink, -0.28), toward(ink, 0.16)), (5, 5, 7), 1.4):
            pass

    def nail(self, x, y, r, turn, inks):
        self.facet(smooth([rotated(x, y, turn)(u * r, v * r) for u, v in ((-1.1, -0.6), (0.4, -0.85), (1.15, 0), (0.4, 0.85), (-1.1, 0.6), (-1.35, 0))]), 0, toward(inks[2], 0.25), alpha=0.8)

    def hand(self, x, y, size, turn, fingers, inks, thumb=None, back=False):
        """(x, y): the middle of the palm. fingers: (offset across the knuckles, angle, length) in palm sizes. thumb: (along, across, angle, length)."""
        at = rotated(x, y, turn)
        q = lambda u, v, *k: at(u * size, v * size, *[n * size for n in k])
        def finger(u, v, a, long, w):
            a = math.radians(a)
            tip, mid = (u + math.cos(a) * long, v + math.sin(a) * long), (u + math.cos(a + 0.12) * long * 0.52, v + math.sin(a + 0.12) * long * 0.52)
            with self.rod([q(u, v), q(*mid), q(*tip)], [w * size, w * size * 1.04, w * size * 0.76], inks, (2, size * 0.2, size * w * 0.36), size * 0.012, 0.5):
                if back and size > 90:
                    self.nail(*q(tip[0] - math.cos(a) * 0.1, tip[1] - math.sin(a) * 0.1), size * w * 0.3, turn + math.degrees(a), inks)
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
    small.makeImageSnapshot().save(os.path.join(ART, name + ".webp"), skia.kWEBP, 100)  # nothing is lost here, pack.sh does the rest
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
