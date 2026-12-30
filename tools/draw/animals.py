"""Everybody else on Lossay. uv run -q --with skia-python --with numpy tools/draw/animals.py [part of a name ...]"""
import math
import sys

import skia

from brush import ellipse
from figure import bend, carve, drawing, rotated, run, sleeve

# Inks come as: ink, shade, light. Light comes from the left.
INK = "#1c1922"


def fleece(c, outline, rows, key, light=None, lean=0.0):
    """Wool or long hair, cut in rows of big locks like a thatched roof. rows, the lowest first: y, how many locks, how long, inks. lean: where the locks point."""
    c.fresh(key)
    body = carve(outline, 60)
    box = body.getBounds()
    for y, n, long, inks in rows:
        above = skia.Path().addRect(skia.Rect.MakeLTRB(box.left() - 9, box.top() - 9, box.right() + 9, y))
        shape = skia.Op(body, above, skia.PathOp.kIntersect_PathOp)
        across = [x for x in range(int(box.left()), int(box.right()) + 1, 2) if body.contains(x, y - 2)]
        cuts = [i + c.rng.normal(0, 0.13) * (0 < i < n) for i in range(n + 1)]  # no two locks are as wide
        x0, step = across[0], (across[-1] - across[0]) / n
        locks = []
        for i in range(n):
            a, b = x0 + (cuts[i] - 0.06) * step, x0 + (cuts[i + 1] + 0.06) * step
            w = b - a
            down = long * c.rng.uniform(0.72, 1.12)
            tip = (a + w * (0.5 + lean + c.rng.normal(0, 0.12)), y + down)
            locks.append((a, b, tip))
            shape = skia.Op(shape, carve([(a, y - 24), (b, y - 24), (b + w * lean * 0.3, y + down * 0.45, 34), (*tip, 7), (a + w * lean * 0.3, y + down * 0.4, 34)]), skia.PathOp.kUnion_PathOp)
        with c.cut(shape, inks[0], 2):
            for a, b, tip in locks:
                mid = (a + b) / 2
                c.facet([(mid + w * 0.12, y - long * 0.55), (b + 2, y - long * 0.2), (b + w * lean * 0.3 + 3, y + long * 0.5), (tip[0] + 4, tip[1] + 6), (tip[0] - 5, tip[1])], 8, inks[1], w * 1.5)
            if len(inks) > 2:
                c.facet([(box.left() - 20, y + long * 1.4), (box.left() - 20, box.top() - 20), (box.left() + box.width() * 0.62, box.top() - 20), (box.left() + box.width() * 0.4, box.top() + box.height() * 0.1), (box.left() + box.width() * 0.15, box.top() + box.height() * 0.3), (box.left() + box.width() * 0.09, y + long * 1.4)], 50, inks[2])


def wool(c, back, hem, key, shade=("#cdc0b5", "#a2979e")):
    """A sheep is one big calm shape. back: its outline from the tail over the top to the chest. hem: the rest, back to the tail, with the few locks that hang. shade: inks under the belly."""
    c.fresh(key)
    path = carve([(*p[:2], p[2] if len(p) > 2 else 46) for p in back] + hem, 6)
    box = path.getBounds()
    x0, y0, x1, y1 = box.left(), box.top(), box.right(), box.bottom()
    w, h = x1 - x0, y1 - y0
    X, Y = lambda u: x0 + u * w, lambda v: y0 + v * h
    with c.cut(path, WOOL[0], 2.4):
        # Under the turn of the flank, where the sky does not reach. The wool hangs over it in two places.
        c.facet([(X(-0.1), Y(0.5)), (X(0.12), Y(0.62)), (X(0.17), Y(0.74)), (X(0.23), Y(0.64)), (X(0.46), Y(0.67)), (X(0.62), Y(0.62)), (X(0.68), Y(0.76)), (X(0.75), Y(0.58)), (X(1.1), Y(0.36)), (X(1.1), Y(1.1)), (X(-0.1), Y(1.1))], 90, shade[0])
        c.facet([(X(-0.1), Y(0.72)), (X(1.1), Y(0.66)), (X(1.1), Y(1.1)), (X(-0.1), Y(1.1))], 270, shade[1], h * 0.46, 0.9)
        # The sky lies on its back, in one cut
        c.facet([(X(-0.1), Y(0.46)), (X(-0.1), Y(-0.1)), (X(0.9), Y(-0.1)), (X(0.7), Y(0.12)), (X(0.36), Y(0.17)), (X(0.13), Y(0.33)), (X(0.07), Y(0.5))], 60, WOOL[2])


# ---------- Sheep, Scottish Blackface: a haystack with opinions ----------
WOOL = ("#eadfca", "#c9bbab", "#fdf8ec")
FACE = ("#38343f", "#211f28", "#75707e")
HORN = ("#b8a789", "#85745f", "#ded0b0")


def hoof_leg(c, pts, far=False):
    c.fresh("hoof leg")
    with c.rod(pts, [30, 20, 19], (FACE[1], "#14121a", FACE[0]) if far else FACE, (4, 16, 4), 1.2):
        (x0, y0), (x1, y1) = pts[-2:]
        c.facet([(x1 - 40, y1 - 16), (x1 + 40, y1 - 16), (x1 + 40, y1 + 9), (x1 - 40, y1 + 9)], 90, "#0f0d14")


def horn(c, at, size, inks=HORN):
    """One turn and a half, from the skull round the ear."""
    pts = [at(math.cos(math.radians(a)) * r * size, math.sin(math.radians(a)) * r * size) for a, r in ((-40, 0.5), (-100, 0.86), (-165, 1.0), (130, 1.0), (70, 0.92), (20, 0.8), (-20, 0.62))]
    c.fresh("horn")
    with c.cut(sleeve(pts, [size * k for k in (0.7, 0.74, 0.66, 0.54, 0.4, 0.26, 0.08)], (6, 40, 2)), inks[0], 1.2):
        c.facet(sleeve([(x + size * 0.1, y + size * 0.12) for x, y in pts], [size * k for k in (0.4, 0.42, 0.36, 0.3, 0.24, 0.16, 0.05)], (2, 40, 1)), 40, inks[1], size * 2.4)
        c.facet(sleeve([(x - size * 0.16, y - size * 0.18) for x, y in pts], [size * k for k in (0.2, 0.22, 0.2, 0.16, 0.12, 0.08, 0.03)], (2, 40, 1)), 40, inks[2])


def lidded(c, at, w, flip=1):
    """A yellow eye, half shut. It has seen your van before."""
    with c.cut([at(-w * flip, 0, 1), at(-w * 0.2 * flip, -w * 0.44, 3), at(w * flip, w * 0.24, 1), at(w * 0.2 * flip, w * 0.5, 3)], "#d9bd6c", 0.4):
        c.facet([at(-w * 0.45 * flip, -w), at(w * 0.45 * flip, -w), at(w * 0.45 * flip, w), at(-w * 0.45 * flip, w)], 0, "#0f0d14")
    c.facet([at(-w * 1.35 * flip, 0), at(-w * 0.2 * flip, -w * 0.95), at(w * 1.3 * flip, w * 0.1), at(w * 1.1 * flip, w * 0.3), at(-w * 0.1 * flip, -w * 0.12), at(-w * 1.1 * flip, w * 0.2)], 90, "#0f0d14")


def spectacles(c, at, rings, arm, w=4.6):
    """Brass wire. Nobody knows whose they are."""
    c.fresh("spectacles")
    wire = "#d9b04a"
    for x, y, rx, ry in rings:
        round_ = [at(x + math.cos(a * math.tau / 12) * rx, y + math.sin(a * math.tau / 12) * ry) for a in range(12)]
        c.glaze(round_, "#f3e8cd", 0.22, 1)
        with c.cut(sleeve(round_ + round_[:2], [w] * 14, (1, 9, 1)), wire, 0.3):
            pass
    for pts in arm:
        with c.cut(sleeve([at(*p) for p in pts], [w] * len(pts), (1, 9, 1)), wire, 0.3):
            pass


def sheep_head(c, x, y, turn=0, k=1.0, ear=0, jaw=0, shut=False, reads=False):
    """Side view, going right. (x, y) is where the skull meets the wool. ear: -1 flat back, 1 pricked. jaw: 0 to 1, open and a little askew, which is how they chew."""
    q = rotated(x, y, turn)
    at = lambda u, v, *r: q(u * k, v * k, *r)
    j = jaw * 13
    c.fresh("head")
    with c.cut([at(-34, -26, 14), at(8, -56, 14), at(50, -46, 14), at(108, 6, 16), at(126, 34, 10), at(118 - j * 0.5, 58 + j * 0.8, 12), at(84 - j * 0.4, 64 + j, 14), at(40, 44 + j * 0.5, 30), at(-20, 40, 20)], FACE[0], 1.6):
        c.facet([at(-40, 20), at(30, 14), at(78, 34), at(130, 40), at(130, 90), at(-40, 90)], 90 + turn, FACE[1], 120)
        c.facet([at(6, -62), at(54, -52), at(114, 4), at(106, 14), at(50, -30), at(10, -40)], 90 + turn, FACE[2])
        c.facet([at(92, 30), at(124, 26), at(134, 60 + j), at(84, 70 + j), at(80, 50)], 0, "#9a919b", 90)  # a pale nose
        c.facet([at(96, 52), at(124, 46), at(122, 51 + j * 0.5), at(98, 57 + j * 0.3)], 90, "#0f0d14")
        c.facet([at(110, 26), at(122, 28), at(118, 35)], 90, "#0f0d14")
    if shut:
        c.facet([at(38, -14), at(52, -8), at(68, -12), at(52, -4)], 90, "#0f0d14")
    else:
        lidded(c, lambda u, v, *r: at(52 + u, -14 + v, *r), 14)
    if reads:
        spectacles(c, at, [(56, -11, 24, 23)], [[(79, -14), (92, -22), (102, -14)], [(33, -15), (12, -22), (-8, -24)]])
    e = rotated(4, -32, {1: 52, 0: 0, -1: -26, 2: 26}[ear])
    lobe = lambda u, v, *r: at(*e(u - 4, v + 32), *r)
    c.fresh("ear")
    with c.cut([lobe(6, -36, 6), lobe(-26, -28, 20), lobe(-66, 2, 5), lobe(-40, 8, 16), lobe(0, -12, 8)], FACE[0], 1.2):
        c.facet([lobe(0, -24), lobe(-34, -14), lobe(-62, 3), lobe(-30, 2)], 90, "#7d6a72")
    horn(c, lambda u, v: at(-2 + u, -34 + v), 34 * k)


STANDING = [(112, 330), (104, 250), (122, 170), (182, 108), (270, 80), (372, 74), (478, 92), (556, 140), (586, 220), (588, 300)]
HEM = [(580, 372, 14), (562, 424, 6), (532, 384, 14), (488, 398, 30), (452, 392, 10), (420, 452, 6), (384, 396, 16), (318, 408, 40), (268, 402, 10), (246, 438, 6), (212, 398, 14), (174, 398, 20), (138, 432, 6), (118, 384, 14)]
RESTING = [(70, 470), (74, 380), (128, 288), (230, 232), (350, 220), (470, 242), (556, 304), (596, 400), (604, 480)]
RESTING_HEM = [(600, 536, 8), (560, 524, 14), (516, 542, 6), (470, 526, 30), (350, 534, 40), (292, 528, 10), (262, 546, 6), (226, 526, 14), (140, 530, 30), (96, 544, 6), (72, 516, 14)]


SHEEP = (40, 40, 740, 560)
WALK = 8  # drawings for the four feet. One turn of them covers STRIDE units, see sheep.js.
STRIDE = 260


def hooves(t):
    """Near hind, near fore, far hind, far fore, one after the other: where each hoof is along the walk, and how high."""
    for k, (x, far, way) in enumerate(((274, 0, -1), (492, 0, 1), (236, 1, -1), (452, 1, 1))):
        p = (t - k * 0.25) % 1
        down = 0.64  # how much of the turn a hoof stays where it is
        fwd = down / 2 - p if p < down else down / 2 * (-math.cos((p - down) / (1 - down) * math.pi))
        lift = 0 if p < down else 34 * math.sin((p - down) / (1 - down) * math.pi)
        yield x, far, way, fwd * STRIDE, lift


def standing_legs(c, feet=(0, 0, 0, 0)):
    """feet: how far each hoof is from under its hip, in the order of hooves()."""
    for k in (2, 3, 0, 1):
        x, far, way = ((274, 0, -1), (492, 0, 1), (236, 1, -1), (452, 1, 1))[k]
        foot = (x + feet[k], 530 if far else 540)
        hoof_leg(c, [(x, foot[1] - 200), bend((x, foot[1] - 200), foot, 102, 99, way), foot], far)


def mark(c, d=0):
    """The crofter's, so everybody knows who to blame."""
    c.fresh("mark")
    c.facet([(170, 176 + d), (214, 160 + d), (228, 214 + d), (204, 236 + d), (178, 220 + d)], 60, "#4a8bab", 130)


def hung(swing):
    """The locks along the belly come after the rest."""
    return [(x - swing * (y > 420), *r) for x, *r in HEM for y in r[:1]]


def grazing_neck(c, dx=0, dy=0, up=0.0):
    """up: 0 in the grass, 1 half way back to the horizon. Gives where the head goes, and how it hangs."""
    c.fresh("neck")
    if up:
        with c.cut([(478, 100), (570, 124, 60), (648, 186, 50), (664, 250, 30), (620, 316, 40), (540, 330, 60), (490, 260, 60)], WOOL[0], 1.8):
            c.facet([(560, 280), (680, 236), (680, 350), (540, 350)], 90, "#cbbfb8")
        return 634, 226, 34
    with c.cut([(480, 130), (572 + dx * 0.4, 178, 60), (626 + dx, 300 + dy, 40), (618 + dx, 404 + dy, 6), (586 + dx, 374 + dy, 12), (560 + dx, 414 + dy, 6), (500, 330, 60)], WOOL[0], 1.8):
        c.facet([(590 + dx, 170), (660 + dx, 170), (660 + dx, 430), (596 + dx, 430), (604 + dx, 300)], 0, "#cbbfb8")
    return 588 + dx, 372 + dy, 62


def sheep(c, walk=None, feet=(0, 0, 0, 0), graze=None, up=0.0, look=None, turn=-3, dip=0, swing=0, **head):
    """From the side. walk: 0 to 1. graze: where the muzzle is in the grass. look: how far the face has come round to you, 0 to 1."""
    if walk is not None:
        for x, far, way, fwd, lift in sorted(hooves(walk), key=lambda h: -h[1]):
            foot = (x + fwd, (530 if far else 540) - lift)
            hoof_leg(c, [(x, 334 if far else 344), bend((x, 334 if far else 344), foot, 102, 100, way), foot], far)
        dip = 5 * math.cos(walk * 4 * math.pi + 0.6)  # the back comes up twice a turn
        turn, swing = 0 if graze else 3 + 5 * math.sin(walk * 4 * math.pi), 9 * math.sin(walk * 4 * math.pi - 1)
    else:
        standing_legs(c, feet)
    with c.moved(0, dip):
        wool(c, STANDING, hung(swing), "fleece")
        mark(c)
        if graze:
            x, y, a = grazing_neck(c, *graze)
            sheep_head(c, x, y, a + turn + 3, **head)
        elif up:
            x, y, a = grazing_neck(c, up=up)
            sheep_head(c, x, y, a, **head)
        elif look is not None:
            sheep_front(c, 604, 186, 0.98, yaw=1 - look, **head)
        else:
            sheep_head(c, 580 + (3 * math.sin(walk * 4 * math.pi) if walk is not None else 0), 182, turn, **head)


def sheep_kneeling(c, far_down=False):
    """They go down at the front first, and get up at the back first."""
    c.fresh("folded")
    if not far_down:
        for x, far in ((236, 1), (274, 0)):
            foot = (x - 6, 530 if far else 540)
            hoof_leg(c, [(x + 8, 330), bend((x + 8, 330), foot, 106, 104, -1), foot], far)
        for x, far in ((470, 1), (508, 0)):
            hoof_leg(c, [(x, 440), (x + 22, 530 if far else 542), (x - 56, 534 if far else 546)], far)
        with c.moved(0, 26, 13, (250, 400)):
            wool(c, STANDING, HEM, "fleece")
            mark(c)
            sheep_head(c, 578, 178, -14, ear=2)
        return
    hoof_leg(c, [(300, 480), (356, 520), (292, 544)])
    hoof_leg(c, [(500, 500), (574, 534), (620, 540)])
    with c.moved(0, 0, 3, (300, 540)):
        wool(c, [(x, y * 0.86 + 34, *r) for x, y, *r in RESTING], [(x, y - 18, *r) for x, y, *r in RESTING_HEM], "fleece")
        mark(c, 108)
        sheep_head(c, 574, 282, -2)


def sheep_lying(c, turn=4, **head):
    c.fresh("folded")
    with c.rod([(480, 520), (560, 528), (622, 534)], [32, 28, 20], FACE, (4, 30, 8), 1.2):
        pass
    wool(c, RESTING, RESTING_HEM, "fleece")
    mark(c, 132)
    sheep_head(c, 574, 316, turn, **head)


def sheep_shaking(c, way):
    """The whole coat goes one way, the head the other, and the rain goes everywhere."""
    standing_legs(c, (-16, 14, -10, 18))
    c.fresh("rain off")
    for _ in range(20):
        a, r = c.rng.uniform(math.pi * 0.92, math.pi * 2.08), c.rng.uniform(0.94, 1.12)
        x, y, d = 350 + math.cos(a) * 316 * r, 268 + math.sin(a) * 206 * r, c.rng.uniform(16, 34)
        c.facet([(x, y), (x + math.cos(a) * d - 3, y + math.sin(a) * d), (x + math.cos(a) * d + 7, y + math.sin(a) * d + 5)], 0, "#dfe6e4", alpha=0.85)
    with c.moved(way * 9, 0, way * 2.4, (350, 300)):
        wool(c, STANDING, [(x + way * (30 if y > 420 else 8), y - (16 if y > 420 else 0), *r) for x, y, *r in HEM], "fleece")
        mark(c)
    with c.moved(0, 0, way * 26, (592, 190)):
        sheep_front(c, 604, 186, 0.98, yaw=0.5, ears=way)


def sheep_front(c, x, y, k=1.0, tilt=0, key="front", yaw=0.0, jaw=0, shut=False, ears=0, reads=False):
    """Head on, which is how they settle a matter. (x, y): between the eyes. yaw: 1 is three quarters to the right. jaw: which way it chews, -1 to 1."""
    q = rotated(x, y, tilt)
    turned = lambda u, v: u * (1 - 0.2 * abs(yaw)) + yaw * (6 + 0.28 * max(v + 10, -20))  # the muzzle comes out further than the brow
    at = lambda u, v, *r: q(turned(u, v) * k, v * k, *r)
    for s in (-1, 1):
        far = 1 - 0.3 * max(0, s * yaw)
        lift = ears * s * 26
        c.fresh(key + "ear")
        with c.cut([at(s * 24, -30, 6), at(s * 62 * far, -38 - lift * 0.5, 20), at(s * 112 * far, -12 - lift, 5), at(s * 72 * far, -4 - lift * 0.5, 16), at(s * 26, -10, 8)], FACE[0 if s < 0 else 1], 1.2):
            c.facet([at(s * 40, -22), at(s * 66 * far, -28 - lift * 0.5), at(s * 104 * far, -12 - lift), at(s * 66 * far, -13 - lift * 0.5)], 90, "#7d6a72")
    c.fresh(key)
    j = jaw * 11
    with c.cut([at(-36, -56, 14), at(0, -72, 30), at(36, -56, 14), at(38, -8, 20), at(26 + j * 0.6, 62, 16), at(j, 80 + abs(j) * 0.4, 20), at(-26 + j * 0.6, 62, 16), at(-38, -8, 20)], FACE[0], 1.6):
        c.facet([at(13, -80), at(50, -80), at(50, 90), at(14, 90), at(18, 20)], tilt, FACE[1], 90)
        c.facet([at(-13, -72), at(9, -72), at(12, 14), at(15, 52), at(-15, 52), at(-13, 14)], 90 + tilt, FACE[2], 190)
        c.facet([at(-34, 48), at(-14, 40), at(14, 40), at(34, 48), at(30 + j, 92), at(-30 + j, 92)], 90, "#9a919b", 120)
        for s in (-1, 1):
            c.facet([at(s * 14, 50), at(s * 5, 58), at(s * 8, 61)], 90, "#0f0d14")
        c.facet([at(-13 + j, 71), at(j, 68), at(14 + j, 72), at(j, 73 + abs(j) * 0.3)], 90, "#0f0d14")
    for s in (-1, 1):
        if shut:
            c.facet([at(s * 14, -11), at(s * 25, -6), at(s * 36, -9), at(s * 25, -3)], 90, "#0f0d14")
        else:
            lidded(c, lambda u, v, *r: at(s * 25 + u, -12 + v + s * u * 0.1, *r), 11, -s)
    if reads:
        spectacles(c, at, [(-25, -8, 21, 21), (25, -8, 21, 21)], [[(-5, -10), (0, -14), (5, -10)], [(-45, -11), (-56, -16)], [(45, -11), (56, -16)]])
    for s in (-1, 1):
        horn(c, lambda u, v: at(s * (40 - u * 0.8), -50 + v), 27 * k, HORN if s < 0 else (HORN[1], "#5f5148", HORN[0]))
    c.fresh(key + "fringe")
    with c.cut([at(-42, -60, 14), at(-10, -88, 24), at(38, -64, 14), at(34, -44, 4), at(18, -54, 6), at(4, -28, 4), at(-10, -52, 6), at(-28, -36, 4)], WOOL[0], 1.4):
        c.facet([at(6, -100), at(60, -100), at(60, -20), at(6, -20)], tilt, "#cbbfb8")


ROUND = [(246, 320), (238, 240), (262, 150), (320, 92), (392, 76), (464, 92), (520, 150), (544, 240), (536, 320)]
ROUND_HEM = [(534, 392, 14), (512, 434, 6), (484, 394, 14), (440, 402, 10), (404, 448, 6), (366, 398, 14), (318, 402, 14), (286, 438, 6), (254, 388, 14)]
# Three quarters: shorter than from the side, and the end that is near you is the bigger one
QUARTER = [(170, 322), (160, 250), (182, 166), (240, 106), (330, 80), (424, 80), (506, 104), (562, 162), (584, 244), (580, 320)]
QUARTER_HEM = [(574, 392, 14), (552, 438, 6), (520, 396, 14), (470, 404, 20), (432, 450, 6), (396, 400, 14), (320, 402, 30), (276, 440, 6), (244, 396, 14), (206, 424, 6), (182, 380, 14)]


def end_on(c, lift=0, back=False, look=None, **head):
    """From the front, or from behind. lift: which side has its feet in the air, -1 or 1."""
    for x, side, far in ((330, -1, 1), (450, 1, 1), (346, -1, 0), (434, 1, 0)):
        up = 30 if lift == (side if far else -side) else 0
        x -= lift * 5
        hoof_leg(c, [(x, 380), (x + side * up * 0.3, 460 - up * 0.4), (x + (2 if far else -2), (530 if far else 540) - up)], far)
    with c.moved(lift * 6, -4 * abs(lift), lift * 1.6, (390, 400)):
        if back:  # what you see of a head that has better things to look at
            c.fresh("far head")
            with c.cut([(352, 122, 20), (358, 64, 20), (422, 64, 20), (430, 122, 20)], FACE[1], 1.4):
                pass
            for s in (-1, 1):
                with c.cut([(390 + s * 30, 90, 6), (390 + s * 66, 78, 16), (390 + s * 104, 96, 5), (390 + s * 70, 108, 14)], FACE[0 if s < 0 else 1], 1.2):
                    pass
                horn(c, lambda u, v: (390 + s * (40 - u * 0.8), 80 + v), 25, HORN if s < 0 else (HORN[1], "#5f5148", HORN[0]))
        wool(c, ROUND, ROUND_HEM, "fleece front")
        if back:
            c.fresh("sheep tail")
            with c.cut([(364, 176, 20), (412, 176, 20), (420, 280, 20), (404, 338, 6), (390, 300, 6), (376, 330, 6), (362, 280, 20)], WOOL[0], 1.8):
                c.facet([(398, 160), (440, 160), (440, 350), (396, 350)], 0, "#cbbfb8", 60)
        else:
            sheep_front(c, 390 + lift * 3, 208, 1.06, tilt=lift * 2, **head)


def quarter(c, back=False, **head):
    """Between two views. Nobody stays there long."""
    for x, far in ((250, 1), (500, 1), (286, 0), (536, 0)) if not back else ((520, 1), (300, 1), (484, 0), (252, 0)):
        hoof_leg(c, [(x, 350), (x + (4 if back else -4), 440), (x, 526 if far else 540)], far)
    if back:  # the head is on the far side, seen past the shoulder
        with c.moved(0, 0, 0, (560, 170), 0.84):
            sheep_head(c, 566, 158, -8, 0.94)
    wool(c, QUARTER, QUARTER_HEM, "fleece quarter")
    if back:
        c.fresh("sheep tail")
        with c.cut([(214, 184, 20), (256, 172, 20), (268, 270, 20), (252, 330, 6), (240, 294, 6), (226, 322, 6), (212, 280, 20)], WOOL[0], 1.8):
            c.facet([(244, 160), (290, 160), (290, 350), (242, 350)], 0, "#cbbfb8", 60)
    else:
        mark(c, 30)
        sheep_front(c, 520, 196, 1.04, yaw=0.75, **head)


def ewe(name, fn=sheep, **pose):
    drawing(760, 580, 416, "mouton" + name, SHEEP, **pose)(fn)


ewe("")
ewe("-mache", jaw=1)
ewe("-oreille", ear=1, turn=-6)
ewe("-oreille-2", ear=-1)
ewe("-regarde", look=0.55)
ewe("-regarde-2", look=0.55, jaw=1)
ewe("-releve", up=0.5)
ewe("-broute", graze=(0, 0), feet=(0, -24, 0, 18))
ewe("-broute-2", graze=(5, 9), feet=(0, -24, 0, 18), jaw=0.8, turn=6)
ewe("-broute-3", graze=(16, 3), feet=(0, -24, 0, 18), turn=-9, ear=2)
ewe("-broute-pas", walk=0.3, graze=(2, 2))
ewe("-broute-pas-2", walk=0.8, graze=(8, 6), jaw=0.6)
for k in range(WALK):
    ewe("-marche" + (f"-{k + 1}" if k else ""), walk=k / WALK)
ewe("-genoux", sheep_kneeling)
ewe("-genoux-2", sheep_kneeling, far_down=True)
ewe("-couche", sheep_lying)
ewe("-couche-2", sheep_lying, jaw=1)
ewe("-couche-3", sheep_lying, ear=-1, shut=True, turn=9)
ewe("-secoue", sheep_shaking, way=1)
ewe("-secoue-2", sheep_shaking, way=-1)
ewe("-face", end_on)
ewe("-face-2", end_on, jaw=1)
ewe("-face-3", end_on, ears=1, shut=True)
ewe("-face-marche", end_on, lift=1)
ewe("-quart", quarter)
ewe("-quart-dos", quarter, back=True)
ewe("-dos", end_on, back=True)
ewe("-dos-marche", end_on, back=True, lift=1)
# The one on the title picture has found a pair of glasses
for name, pose in {"": {}, "-mache": dict(jaw=1), "-oreille": dict(ear=1, turn=-6), "-oreille-2": dict(ear=-1), "-regarde": dict(look=0.55), "-regarde-2": dict(look=0.55, jaw=1), "-leve": dict(turn=-19), "-leve-2": dict(turn=-19, jaw=0.7)}.items():
    drawing(760, 580, 520, "titre-mouton" + name, SHEEP, reads=True, **pose)(sheep)


@drawing(620, 1160, 900, "moutons-cabine", crop=(50, 20, 570, 1140))
def moutons_cabine(c):
    """The office. The receiver has been off the hook since Tuesday."""
    for x in (240, 380):
        hoof_leg(c, [(x, 960), (x, 1040), (x, 1128)])
    wool(c, [(156, 520), (158, 360), (190, 236), (256, 168), (330, 146), (410, 172), (466, 250), (490, 380), (488, 520)], [(480, 700), (160, 700)], "upper wool", ("#bfb2b0", "#a2979e"))
    sheep_front(c, 352, 284, 1.2, 9, "upper")
    wool(c, [(98, 860), (90, 740), (122, 612), (200, 520), (314, 486), (430, 514), (508, 604), (540, 730), (534, 860)],
         [(526, 960, 20), (506, 1036, 6), (470, 972, 14), (410, 982, 10), (374, 1048, 6), (330, 980, 14), (250, 986, 10), (214, 1030, 6), (178, 976, 14), (146, 978, 10), (122, 1020, 6), (102, 940, 14)], "lower wool")
    sheep_front(c, 262, 694, 1.3, -5, "lower")
    c.fresh("cord")
    with c.cut(sleeve([(520, 10), (470, 110), (524, 210), (478, 320), (514, 430), (486, 530)], [8] * 6, (2, 50, 2)), "#24212b", 0.6):
        pass
    with c.rod([(470, 520), (482, 590), (462, 664)], [26, 22, 26], ("#2c2934", "#17151c", "#77727f"), (6, 60, 6), 1):
        pass
    for y, u in ((526, 0), (660, -8)):
        with c.cut([(444 + u, y - 14, 8), (490 + u, y - 12, 8), (492 + u, y + 16, 8), (446 + u, y + 14, 8)], "#2c2934", 1):
            c.facet([(440 + u, y - 20), (500 + u, y - 18), (500 + u, y - 6), (440 + u, y - 8)], 90, "#77727f")


# ---------- Cattle that go to the beach on Sundays ----------
def cow_leg(c, x0, x1, x2, y2, far, deep, low, top=470):
    c.fresh("leg")
    ink = deep if far else low
    with c.cut([(x0 - 42, top), (x0 + 42, top), (x1 + 38, 570, 20), (x1 + 34, 628, 5), (x2 + 25, 612, 8), (x2 + 24, y2, 6), (x2 - 24, y2, 6), (x2 - 24, 616, 8), (x1 - 34, 634, 5), (x1 - 34, 570, 20)], ink[0], 1.8):
        c.facet([(x0 + 4, 460), (x0 + 60, 460), (x2 + 60, y2 + 10), (x2 + 4, y2 + 10)], 0, ink[1], 80)
        c.facet([(x2 - 60, y2 - 22), (x2 + 60, y2 - 22), (x2 + 60, y2 + 10), (x2 - 60, y2 + 10)], 90, INK)


def cow_tail(c, pts, low):
    """The last point is where the tuft hangs."""
    c.fresh("tail")
    (x0, y0), (x, y) = pts[-2:]
    turn = math.degrees(math.atan2(y - y0, x - x0)) - 90
    with c.rod(pts, [30] + [18] * (len(pts) - 2) + [16], low, (10, 60, 3), 1.4):
        pass
    at = rotated(x, y, turn)
    with c.cut([at(-14, -20), at(14, -20), at(28, 60, 20), at(8, 130, 5), at(-4, 90, 6), at(-18, 118, 5), at(-26, 50, 20)], low[0], 1.4):
        c.facet([at(2, -30), at(44, -30), at(44, 140), at(0, 140)], turn, low[1], 50)


TAILS = {0: [(206, 226), (160, 320), (166, 430)], 1: [(206, 226), (146, 268), (112, 340), (134, 420)], 2: [(206, 226), (176, 300), (214, 372), (262, 420)], -1: [(206, 226), (164, 310), (150, 420)]}


def cow_head(c, pose, tones, wind=0.0, jaw=0):
    """pose 1: out to sea. 1.5: on its way round. 2: at you, probably. wind: how far the hair goes with it."""
    deep, low, mid, top = tones
    j = jaw * 14
    if pose == 1:
        c.fresh("far horn")
        with c.rod([(836, 118), (908, 100), (930, 30)], [24, 22, 6], (HORN[1], "#5f5148", HORN[0]), (6, 40, 2), 1.2):
            pass
        c.fresh("muzzle side")
        with c.cut([(770, 130, 30), (836, 116, 20), (884, 150, 20), (936, 232, 20), (956, 270, 16), (940 - j * 0.6, 306 + j * 0.6, 16), (898 - j * 0.4, 314 + j, 16), (840, 288 + j * 0.6, 30), (770, 270)], mid[0], 2):
            c.facet([(760, 236), (860, 240), (910, 290), (900, 340), (760, 340)], 90, mid[1], 110)
            c.facet([(912, 236), (970, 230), (970, 340), (884, 340), (890, 280)], 0, "#93858b", 160)
            c.facet([(906, 296), (948, 292), (946, 298 + j * 0.4), (908, 304 + j * 0.3)], 90, INK)
            c.facet([(940, 258), (954, 266), (946, 276), (938, 270)], 90, INK)
            c.facet([(878, 178), (900, 188), (896, 196), (876, 188)], 90, INK)
        fleece(c, [(650, 230), (720, 130), (800, 124), (836, 200), (830, 330), (800, 420), (680, 420)], [(340, 3, 110, mid), (230, 3, 116, top)], "neck", lean=wind * 0.8)
        c.fresh("near horn")
        with c.rod([(796, 132), (862, 104), (878, 18)], [31, 28, 7], HORN, (8, 50, 2), 1.4):
            c.facet([(850, 0), (900, 0), (900, 46), (850, 52)], 270, "#574a4b", 60)
        fleece(c, [(766, 150), (780, 96), (830, 90), (876, 120), (880, 150), (770, 160)], [(140, 4, 104 - wind * 24, top)], "fringe", lean=0.34 + wind * 0.9)
        return
    front = pose == 2
    X = 790 if front else 806
    fleece(c, [(650, 240), (716, 140), (800, 130), (866, 190), (868, 330), (830, 430), (680, 430)] if front else [(650, 234), (720, 134), (800, 126), (850, 194), (848, 330), (816, 424), (680, 424)], [(350, 4, 110, mid), (240, 4, 110, low)], "neck", lean=wind * 0.8)
    for s in (-1, 1):
        k = 1 if front else 0.72 if s < 0 else 0.86
        c.fresh("horns")
        with c.rod([(X + s * 38 * k, 182 if front else 164), (X + s * 126 * k, 172 if front else 146), (X + s * 164 * k + (0 if front else 14), 84 if front else 60)], [32, 29, 7], HORN if s < 0 else (HORN[1], "#5f5148", HORN[0]), (8, 50, 2), 1.4):
            c.facet([(X + s * 60, 40), (X + s * 210, 40), (X + s * 210, 100), (X + s * 60, 104)], 270, "#574a4b", 60)
        c.fresh("ears")
        with c.cut([(X + s * 44 * k, 206), (X + s * 92 * k, 206, 16), (X + s * 138 * k, 252, 5), (X + s * 104 * k, 262, 8), (X + s * 96 * k, 290, 5), (X + s * 50 * k, 246, 10)], mid[0], 1.4):
            c.facet([(X + s * 44, 230), (X + s * 140, 250), (X + s * 100, 300), (X + s * 44, 260)], 90, mid[1], 50)
    c.fresh("head front")
    n = 0 if front else 34  # the nose leads, or lags behind
    with c.cut([(X - 56, 190, 20), (X + 56, 190, 20), (X + 48 + n * 0.6, 300, 30), (X + 46 + n + j * 0.5, 366, 20), (X + n + j, 386 + j * 0.4, 30), (X - 46 + n + j * 0.5, 366, 20), (X - 48 + n * 0.6, 300, 30)], mid[0], 2):
        c.facet([(X + 10, 180), (X + 90, 180), (X + 110, 410), (X + 14 + n, 410)], 0, mid[1], 90)
        c.facet([(X - 60, 334), (X - 24 + n, 318), (X + 24 + n, 318), (X + 100, 334), (X + 100, 410), (X - 60, 410)], 90, "#93858b", 160)
        for s in (-1, 1):
            c.facet([(X + n + s * 28, 338), (X + n + s * 14, 344), (X + n + s * 18, 352), (X + n + s * 28, 348)], 90, INK)
        c.facet([(X - 26 + n + j, 370), (X + n + j, 366), (X + 26 + n + j, 370), (X + n + j, 374 + abs(j) * 0.3)], 90, INK)
    fleece(c, [(X - 64, 210), (X - 50, 160), (X, 142), (X + 50, 160), (X + 64, 210), (X + 60, 222), (X - 60, 222)], [(206, 5, 108 - wind * 20, top)], "fringe", lean=wind * 1.1 + (0 if front else 0.2))


COAT = [(170, 330), (190, 214), (300, 176), (470, 194), (620, 164), (740, 190), (786, 290), (772, 480), (186, 480)]


def cow(c, pose, tones, tail=0, wind=0.0, down=0, **head):
    """down: 1 on its knees, 2 lying on the sand."""
    deep, low, mid, top = tones  # rows of hair, from the belly to the back
    rows = lambda up=0: [(440 + up, 8, 130, deep), (340 + up, 7, 130, low), (240 + up, 6, 130, top)]
    if down == 2:
        cow_tail(c, [(196, 480), (128, 560), (118, 630)] if not tail else [(196, 480), (120, 528), (96, 590)], low)
        c.fresh("folded")
        for pts, ink in (([(330, 640), (420, 690), (540, 686)], (*deep, deep[0])), ([(700, 650), (800, 684), (868, 690)], low)):
            with c.rod(pts, [70, 52, 44], ink, (6, 40, 8), 1.6):
                c.facet([(pts[-1][0] - 26, 600), (pts[-1][0] + 40, 600), (pts[-1][0] + 40, 720), (pts[-1][0] - 26, 720)], 0, INK)
        with c.moved(0, 214):
            fleece(c, [(150, 400), (178, 236), (300, 190), (470, 204), (620, 178), (740, 200), (790, 300), (776, 440), (170, 440)], [(384, 8, 92, deep), (320, 7, 110, low), (240, 6, 120, top)], "coat", lean=wind * 0.5)
        with c.moved(0, 196):
            cow_head(c, pose, tones, wind, **head)
        return
    if down == 1:
        for leg in ((300, 296, 300, 676, 1), (352, 346, 350, 700, 0)):
            cow_leg(c, *leg, deep, low, 440)
        c.fresh("folded")
        for x, y, ink in ((650, 684, (*deep, deep[0])), (706, 700, low)):
            with c.rod([(x, 500), (x + 34, y - 18), (x - 96, y - 6)], [80, 56, 42], ink, (6, 20, 8), 1.6):
                c.facet([(x - 130, y - 60), (x - 78, y - 60), (x - 78, y + 30), (x - 130, y + 30)], 180, INK)
        with c.moved(0, 64, 9, (320, 420)):
            cow_tail(c, TAILS[0], low)
            fleece(c, COAT, rows(), "coat")
            cow_head(c, pose, tones, wind, **head)
        return
    for leg in ((300, 296, 300, 676, 1), (640, 650, 640, 676, 1), (352, 346, 350, 700, 0), (700, 704, 700, 700, 0)):
        cow_leg(c, *leg, deep, low)
    if tail != 2:
        cow_tail(c, TAILS[tail], low)
    fleece(c, COAT, rows(), "coat", lean=wind * 0.5)
    if tail == 2:  # across the flank
        cow_tail(c, TAILS[tail], top)
    cow_head(c, pose, tones, wind, **head)


def coats(top, mid, low, deep):
    return deep, low, mid, top


for name, tones in (("vache", coats(("#3f3c4a", "#262430", "#716d80"), ("#34313e", "#211f29"), ("#2e2b37", "#1c1a23", "#4f4b5b"), ("#23212b", "#16141b"))),
                    ("vache-brune", coats(("#9c5b3d", "#6f3d30", "#cc9166"), ("#874c36", "#5f352d"), ("#77432f", "#532f2b", "#a4694a"), ("#58322c", "#3d2527")))):
    herd = {"": dict(pose=1), "-2": dict(pose=2), "-tourne": dict(pose=1.5), "-rumine": dict(pose=1, jaw=1), "-vent": dict(pose=1, wind=0.55, tail=-1), "-vent-2": dict(pose=1, wind=0.3), "-queue": dict(pose=1, tail=1), "-queue-2": dict(pose=1, tail=2)}
    if name == "vache-brune":  # the one who has seen enough sea for today
        herd |= {"-genoux": dict(pose=1, down=1), "-couche": dict(pose=1, down=2), "-couche-2": dict(pose=2, down=2), "-couche-3": dict(pose=1, down=2, tail=1, jaw=1), "-couche-4": dict(pose=1.5, down=2)}
    for suffix, how in herd.items():
        drawing(1000, 720, 560, name + suffix, (60, 0, 1000, 712), tones=tones, **how)(cow)


# ---------- Puffins, dressed for something ----------
def macareux(c, turned=False, step=None, wings=0, bow=0, straw=False):
    """step: 0 to 1, a hurried waddle. wings: 1 half open, 2 up. bow: degrees."""
    black, white, bill = ("#2e2b37", "#1c1a23", "#676273"), ("#ece5d8", "#b7b0b9", "#fffdf4"), ("#c9503c", "#8f3436", "#e98a66")
    c.c.translate(30, 0)  # room for a bill in a hurry
    sway = math.sin(step * 2 * math.pi) if step is not None else 0
    for x, side in ((206, -1), (268, 1)):
        c.fresh("feet")
        up = 26 * max(0, side * sway) if step is not None else 0
        x += 30 * side * math.cos(step * 2 * math.pi) if step is not None else 0
        with c.moved(x, -up, up * 0.9, (0, 540)):
            with c.cut([(-7, 500), (7, 500), (8, 566), (40, 584, 4), (-18, 584, 4), (-6, 566)], bill[0], 1.2):
                c.facet([(1, 490), (50, 490), (50, 590), (6, 590)], 0, bill[1], 60)
    with c.moved(sway * 8, -10 * abs(sway), sway * 7 + (9 if step is not None else 0) + bow * 0.3, (240, 540)):
        if wings:
            c.fresh("far wing")
            with c.cut([(300, 236), (330, 230, 20), (404, 250 if wings == 1 else 150, 30), (440, 330 if wings == 1 else 96, 5), (396, 350 if wings == 1 else 190, 20), (330, 320)], black[1], 1.6):
                pass
        c.fresh("body")
        with c.cut([(138, 340, 60), (166, 210, 50), (250, 170), (322, 220, 50), (340, 350, 70), (312, 480, 60), (244, 540, 40), (170, 512, 30), (112, 572, 5), (108, 470, 60)], black[0], 2.4):
            c.facet([(220, 260), (270, 250), (330, 250), (360, 360), (320, 500), (244, 560), (214, 470)], 0, white[0])
            c.facet([(286, 240), (360, 240), (360, 500), (240, 560), (270, 460), (300, 360)], 0, white[1], 150)
            c.facet([(100, 580), (100, 440), (134, 330), (166, 200), (184, 210), (160, 340), (140, 450), (132, 580)], 0, black[2])
            c.facet([(196, 250), (214, 300), (200, 470), (180, 520), (160, 500), (176, 380)], 180, black[1], 60)
        if wings:
            c.fresh("near wing")
            with c.cut([(188, 220, 20), (222, 262, 20), (190, 340, 20), (84, 360 if wings == 1 else 210, 20), (24, 340 if wings == 1 else 88, 5), (70, 270 if wings == 1 else 120, 40), (140, 226 if wings == 1 else 176, 30)], black[0], 1.8):
                c.facet([(20, 340 if wings == 1 else 80), (110, 240 if wings == 1 else 130), (200, 200), (190, 240), (100, 280 if wings == 1 else 180)], 90, black[2])
        s = -1 if turned else 1
        X = lambda u: 250 + s * u
        with c.moved(bow * 0.6, bow * 0.7, bow, (250, 230)):
            c.fresh("head")
            with c.cut([(X(-72), 190, 30), (X(-58), 92, 50), (X(14), 50, 50), (X(80), 90, 40), (X(90), 170, 40), (X(56), 240, 30), (X(-44), 244, 30)], black[0], 2):
                c.facet([(X(-26), 160), (X(8), 112), (X(64), 106), (X(100), 160), (X(70), 216), (X(12), 224), (X(-20), 204)], 90 - s * 90, white[0])
                c.facet([(X(-26), 190), (X(20), 196), (X(90), 176), (X(70), 224), (X(12), 230)], 90, white[1], 60)
                c.facet([(170, 100), (200, 60), (270, 40), (262, 58), (210, 78), (188, 130), (178, 190), (160, 190)], 0, black[2])
            c.fresh("bill")
            if straw:  # for the house, or for the look of it
                for y0, y1 in ((186, 150), (192, 232)):
                    with c.rod([(X(40), y0), (X(120), 190), (X(196), y1)], [6, 7, 4], ("#c9a85c", "#92763f", "#e6cf92"), (2, 20, 1), 0.6):
                        pass
            with c.cut([(X(72), 114, 8), (X(112), 120, 24), (X(156), 174, 10), (X(118), 200, 16), (X(76), 208, 8), (X(66), 160)], bill[0], 1.4):
                c.facet([(X(60), 172), (X(170), 172), (X(170), 220), (X(60), 220)], 90, bill[1], 70)
                c.facet([(X(56), 100), (X(90), 100), (X(84), 160), (X(92), 220), (X(56), 220)], 0, "#566b80")
                c.facet([(X(90), 100), (X(100), 100), (X(94), 160), (X(102), 220), (X(92), 220), (X(84), 160)], 0, "#e2d08c")
                c.facet([(X(70), 169), (X(154), 172), (X(154), 176), (X(70), 173)], 90, "#5b2529")
            c.facet([(X(16), 160), (X(30), 146), (X(48), 146), (X(62), 156), (X(46), 152), (X(32), 152)], 90, black[0])
            c.blot(X(38), 160, 6.5, 6.5, INK, rough=0.03)


for suffix, how in {"": {}, "-2": dict(turned=True), "-brin": dict(straw=True), "-salue": dict(bow=34), "-ailes": dict(wings=1), "-ailes-2": dict(wings=2), **{f"-court-{k + 1}": dict(step=k / 4) for k in range(4)}}.items():
    drawing(560, 600, 300, "macareux" + suffix, **how)(macareux)


# ---------- Grey seals, in no hurry ----------
SKIN = ("#7f8790", "#555b69", "#b9bfc0", "#383a48")


def seal_face(c, x, y, awake):
    skin = SKIN
    c.fresh("seal face")
    c.facet([(838 + x, 150 + y), (866 + x, 146 + y), (896 + x, 178 + y), (884 + x, 206 + y), (846 + x, 210 + y), (826 + x, 184 + y)], 90, skin[2], 110)
    with c.cut([(874 + x, 152 + y, 4), (892 + x, 166 + y, 5), (890 + x, 178 + y, 4), (876 + x, 170 + y, 4)], INK, 0.8):
        pass
    c.facet([(846 + x, 196 + y), (884 + x, 190 + y), (884 + x, 194 + y), (850 + x, 200 + y)], 90, INK)
    for k in (0, 1, 2):
        c.facet([(858 + x, 184 + y + k * 5), (822 + x, 196 + y + k * 12), (858 + x, 187 + y + k * 5)], 180, "#eee9df", alpha=0.8)
    if awake:
        c.blot(812 + x, 146 + y, 9.5, 9.5, INK, rough=0.03)
        c.blot(815 + x, 142 + y, 2.4, 2.4, "#eee9df")
    else:
        c.facet([(798 + x, 140 + y), (816 + x, 150 + y), (836 + x, 146 + y), (816 + x, 156 + y)], 90, INK)


def phoque(c, awake=True, shut=False, scratch=False, heave=0, back=False):
    """heave: 1 gathered, 2 thrown forward, which is all the walking they do. back: looks over its shoulder."""
    skin = SKIN
    c.fresh("tail")
    for d, far in ((-26, 1), (18, 0)):
        d += (0, 26, -30)[heave]
        with c.cut([(170, 350), (180, 400), (110, 370 + d, 20), (56, 334 + d * 1.6, 8), (28, 296 + d * 1.6, 8), (66, 292 + d * 1.6, 12), (112, 330 + d, 20)], skin[1] if far else skin[0], 1.6):
            c.facet([(20, 330 + d * 1.6), (110, 352 + d), (190, 390), (170, 420), (20, 380)], 90, skin[3] if far else skin[1], 60)
    c.fresh("body")
    neck = [(606, 244, 40), (650, 162, 60), (716, 100, 50), (800, 96, 40), (856, 140, 14), (892, 176, 12), (880, 210, 14), (822, 226, 30), (796, 280, 60), (800, 400, 60)]
    if back:
        neck = [(600, 246, 40), (636, 200, 20), (590, 206, 14), (576, 176, 12), (610, 138, 14), (664, 94, 40), (752, 100, 50), (806, 170, 60), (816, 290, 60), (800, 400, 60)]
    if awake:
        spine = [(110, 396, 30), (180, 322, 70), (330, 258, 90), (500, 236, 90)] if not heave else [(110, 396, 30), (200, 300, 70), (340, 208, 90), (500, 214, 90)] if heave == 1 else [(100, 400, 30), (180, 342, 70), (330, 306, 90), (500, 270, 90)]
        shape = [*spine, *neck, (756, 460, 30), (400, 466, 90), (170, 452, 40)]
    else:
        shape = [(110, 396, 30), (180, 322, 70), (330, 258, 90), (500, 236, 90), (650, 262, 80), (790, 296, 60), (868, 344, 30), (914, 396, 16), (902, 436, 16), (830, 456, 40), (400, 466, 90), (170, 452, 40)]
    with c.cut(shape, skin[0], 2.6):
        c.facet([(90, 420), (300, 372), (520, 382), (700, 330) if awake else (700, 400), (820, 300) if awake else (930, 420), (820, 480), (90, 480)], 90, skin[1], 190)
        h = (0, -50, 34)[heave]
        c.facet([(90, 400), (180, 310 + h * 0.5), (330, 240 + h), (520, 220 + h * 0.6), (620, 230), (540, 262 + h * 0.6), (350, 288 + h), (210, 348 + h * 0.5), (130, 420)], 90, skin[2])
        if back:
            c.facet([(600, 270), (640, 196), (600, 140), (664, 86), (720, 90), (690, 130), (668, 200), (640, 270)], 90, skin[2])
            c.facet([(720, 120), (820, 120), (830, 300), (820, 420), (760, 470), (740, 380), (720, 240)], 0, skin[1], 150)
        elif awake:
            c.facet([(600, 260), (640, 160), (710, 90), (800, 84), (770, 116), (714, 134), (672, 190), (640, 262)], 90, skin[2])
            c.facet([(720, 220), (830, 214), (810, 300), (820, 420), (760, 470), (730, 380), (700, 290)], 0, skin[1], 150)
        else:
            c.facet([(640, 250), (800, 290), (870, 336), (846, 344), (770, 318), (660, 290)], 90, skin[2])
        c.dabs([(230, 320), (560, 268), (720, 300), (700, 380), (260, 390)], [skin[1], skin[3], skin[1]], 13, 22, angle=8, long=1.5)
    c.fresh("flipper")
    if scratch:  # there is always somewhere that itches
        with c.cut([(560, 372, 20), (640, 366, 20), (690, 330, 20), (716, 282, 8), (700, 270, 6), (640, 296, 20), (566, 330, 20)], skin[1], 1.8):
            c.facet([(560, 330), (640, 290), (720, 260), (700, 290), (640, 320), (560, 350)], 0, skin[0])
    else:
        with c.moved(0, 0, (0, -24, 26)[heave], (600, 370)):
            with c.cut([(560, 372, 20), (640, 366, 20), (622, 430, 20), (560, 466, 10), (494, 470, 8), (520, 430, 20)], skin[1], 1.8):
                c.facet([(480, 480), (530, 420), (560, 366), (580, 366), (548, 430), (516, 480)], 0, skin[0])
    if back:
        with c.moved(0, 0, 0, (734, 0), -1):
            seal_face(c, 0, 0, not shut)
    else:
        seal_face(c, *((0, 0) if awake else (20, 222)), awake and not shut)


for suffix, how in {"": {}, "-2": dict(awake=False), "-cligne": dict(shut=True), "-dos": dict(back=True), "-gratte": dict(awake=False, scratch=True), "-glisse": dict(heave=1), "-glisse-2": dict(heave=2)}.items():
    drawing(940, 480, 320, "phoque" + suffix, **how)(phoque)


@drawing(400, 260, 220, "phoque-tete", pose=0)
@drawing(400, 260, 220, "phoque-tete-2", pose=1)
@drawing(400, 260, 220, "phoque-tete-3", pose=2)
def seal_head(c, pose):
    """What is left of it once it has gone in: a wet head and a stare. 0 at you, 1 blinks, 2 nose to the sky and going."""
    skin = ("#59616d", "#3a4050", "#98a3a9")
    c.c.translate(82, 104)  # it is a small head on a big sea
    c.c.scale(0.6, 0.6)
    c.fresh("wet head")
    with c.moved(0, 26 if pose == 2 else 0, -38 if pose == 2 else 0, (200, 230)):
        with c.cut([(112, 250), (120, 150, 50), (150, 70, 50), (200, 46, 50), (252, 70, 50), (282, 150, 50), (290, 250)], skin[0], 2):
            c.facet([(210, 30), (310, 30), (310, 270), (230, 270), (216, 160)], 0, skin[1], 130)
            c.facet([(100, 260), (108, 140), (146, 54), (200, 34), (180, 66), (146, 120), (136, 260)], 0, skin[2])
            c.facet([(160, 150), (200, 138), (240, 150), (246, 196), (200, 214), (154, 196)], 90, skin[2], 130)
        with c.cut([(182, 146, 6), (218, 146, 6), (210, 166, 6), (190, 166, 6)], INK, 1):
            pass
        c.facet([(199, 166), (202, 166), (222, 186), (202, 180), (180, 186)], 90, INK)
        for s in (-1, 1):
            if pose:
                c.facet([(200 + s * 28, 120), (200 + s * 42, 126), (200 + s * 56, 121), (200 + s * 42, 131)], 90, INK)
            else:
                c.blot(200 + s * 40, 124, 9.5, 10, INK, rough=0.03)
                c.blot(197 + s * 40, 120, 2.6, 2.6, "#eee9df")
    # The water closes round its neck
    c.fresh("ripple")
    with c.cut([(40, 250, 4), (100, 226, 30), (200, 236, 60), (300, 226, 30), (362, 250, 4), (300, 246, 30), (200, 258, 60), (100, 246, 30)], "#d9e4e2", 1.2):
        c.facet([(30, 244), (370, 244), (370, 264), (30, 264)], 90, "#7ea3a6")


# ---------- Gulls, and a raven ----------
GULL = dict(white=("#f1ece0", "#c3c6cb", "#fffdf6"), grey=("#a3acb8", "#7b8496", "#c9ced2"), dark="#2c2a36", bill="#d0b04a", legs=("#c08a7c", "#8f6460", "#dfb0a0"))
RAVEN = dict(white=("#262733", "#181820", "#4d5468"), grey=("#1f1f29", "#15151c", "#3a4052"), dark="#15151c", bill="#2f303c", legs=("#23232d", "#15151c", "#3a4052"))


def gull_body(c, white, bill, at=lambda x, y, *r: (x, y, *r), open_bill=False, head=(0, 0)):
    c.fresh("gull body")
    with c.cut([at(262, 276, 4), at(300, 226, 30), at(360, 186, 40), at(440, 174, 50), at(506, 168, 30), at(546, 194, 16), at(528, 230, 30), at(430, 264, 60), at(330, 268, 40)], white[0], 2):
        c.facet([at(250, 290), at(320, 246), at(440, 236), at(560, 206), at(560, 290)], 90, white[1], 90)
    with c.cut([at(536, 192, 4), at(572, 202, 6), at(580, 216, 3), at(566, 214, 4), at(536, 208, 4)], bill, 1):
        pass
    c.blot(*at(518, 192), 4.6, 4.6, INK, rough=0.03)


# How high the wrist and the tip of the wings are: up, down, gliding, and on the way back up, when they fold
BEAT = {"a": (96, 40), "b": (176, 330), "c": (124, 118), "d": (92, 176)}


def flying(c, wings, inks):
    white, grey, dark = inks["white"], inks["grey"], inks["dark"]
    mid, tip = BEAT[wings]
    half = (mid + tip) / 2
    lift = (tip < 180) - (tip > 250)  # 1 when the hand of the wing points up, -1 down
    for s, ink in ((1, grey), (-1, white)):
        c.fresh(f"wing {s}")
        X = lambda u: 400 + s * u * (0.94 if wings == "d" else 1)
        with c.cut([(X(6), 190), (X(110), mid, 50), (X(230), half - (30 if lift > 0 else 0), 60), (X(364), tip, 5), (X(250), half + 45, 50), (X(120), mid + 84, 40), (X(16), 246)], ink[0], 2):
            c.facet([(X(0), 214), (X(120), mid + 40), (X(240), half + 16), (X(380), tip + 4), (X(260), half + 80), (X(110), mid + 120), (X(0), 270)], 90, ink[1], 110)
            c.facet([(X(286), tip + 70 * lift), (X(262), tip - 20 + 30 * lift), (X(380), tip - 30), (X(390), tip + 30), (X(300), tip + 55 + 35 * lift)], 0, dark)
            if inks is GULL:
                c.facet([(X(322), tip - 8 + 20 * lift), (X(338), tip - 7 + 13 * lift), (X(334), tip + 6 + 14 * lift), (X(320), tip + 5 + 19 * lift)], 90, white[2])
    gull_body(c, white, inks["bill"])


def landed(c, inks, feet=(0, 0), wings=0, cry=False, preen=False, lean=0, chip=False):
    """Side on, on its feet, which are on the bottom edge. wings: 1 half open to leave, 2 high and braking."""
    white, grey, dark = inks["white"], inks["grey"], inks["dark"]
    for k, x in ((1, 372), (0, 400)):
        c.fresh("gull leg")
        fwd = feet[k]
        with c.rod([(x, 300), (x + 4 + fwd * 0.4, 340), (x + fwd, 392 - 14 * (fwd > 20))], [13, 10, 9], inks["legs"], (3, 10, 3), 0.8):
            pass
        with c.moved(x + fwd, -14 * (fwd > 20)):
            with c.cut([(-8, 386, 3), (6, 386, 3), (40, 397, 3), (-10, 398, 3)], inks["legs"][1 if k else 0], 0.8):
                pass
    with c.moved(0, 0, lean - 8, (390, 300)):
        if wings:
            c.fresh("far gull wing")
            tip = (300, 26) if wings == 2 else (226, 104)
            with c.cut([(420, 190), (380, 110 if wings == 2 else 140, 40), (*tip, 5), (260, 110 if wings == 2 else 190, 30), (340, 230)], grey[1], 1.6):
                pass
        c.fresh("gull standing")
        with c.cut([(196, 282, 4), (290, 216, 60), (400, 180, 60), (470, 150, 40), (520, 196, 40), (516, 262, 60), (440, 318, 50), (330, 320, 60), (250, 292, 30)], white[0], 2):
            c.facet([(190, 300), (330, 290), (460, 270), (540, 220), (540, 340), (190, 340)], 90, white[1], 90)
        if not wings:
            c.fresh("folded wing")
            with c.cut([(150, 290, 4), (270, 216, 50), (400, 190, 50), (454, 214, 40), (420, 268, 50), (300, 282, 50)], grey[0], 1.8):
                c.facet([(150, 300), (300, 262), (440, 240), (440, 300), (150, 310)], 90, grey[1], 70)
                c.facet([(140, 296), (240, 226), (280, 226), (240, 280), (150, 300)], 0, dark)
                c.facet([(280, 212), (400, 180), (440, 196), (400, 204), (300, 226)], 90, grey[2])
        else:
            c.fresh("near gull wing")
            tip = (350, 6) if wings == 2 else (190, 146)
            with c.cut([(440, 206, 20), (370, 120 if wings == 2 else 150, 40), (*tip, 5), (260, 140 if wings == 2 else 236, 40), (330, 262, 40), (420, 268, 30)], grey[0], 1.8):
                c.facet([(tip[0] - 20, tip[1] - 20), (tip[0] + 60, tip[1] + 10), (tip[0] + 40, tip[1] + 70), (tip[0] - 40, tip[1] + 60)], 0, dark)
                c.facet([(440, 200), (370, 110 if wings == 2 else 140), (330, 90 if wings == 2 else 150), (360, 140 if wings == 2 else 172), (420, 230)], 0, grey[2])
        with c.moved(*((-34, 26) if preen else (0, 0)), -42 if cry else 0, (486, 180), -1 if preen else 1):
            c.fresh("gull head")
            with c.cut([(446, 210, 30), (452, 130, 40), (500, 96, 36), (548, 116, 24), (556, 146, 14), (536, 176, 24), (520, 230, 30)], white[0], 1.8):
                c.facet([(446, 190), (520, 160), (570, 140), (570, 250), (446, 250)], 90, white[1], 90)
            if cry:
                with c.cut([(546, 122, 3), (590, 116, 6), (608, 126, 3), (560, 134, 3)], inks["bill"], 0.8):
                    pass
                with c.cut([(544, 146, 3), (560, 146, 3), (596, 162, 3), (548, 160, 3)], inks["bill"], 0.8):
                    pass
            else:
                with c.cut([(548, 126, 4), (590, 134, 8), (602, 152, 3), (588, 150, 4), (548, 152, 4)], inks["bill"], 0.8):
                    pass
            if chip:
                with c.cut([(560, 142, 2), (640, 128, 2), (644, 143, 2), (566, 157, 2)], "#e3b04a", 0.8):
                    c.facet([(556, 152), (650, 136), (650, 150), (560, 162)], 90, "#b97a34")
            c.blot(526, 130, 5.4, 5.4, INK if inks is GULL else "#8d94a6", rough=0.03)


for name, inks in (("goeland", GULL), ("corbeau", RAVEN)):
    for wings in BEAT:
        drawing(800, 400, 220, f"{name}-{wings}", wings=wings, inks=inks)(flying)
    down = {"-pose": {}, "-crie": dict(cry=True), "-envol": dict(wings=1, lean=-12)}
    if inks is GULL:
        down |= {"-pose-2": dict(preen=True), "-frite": dict(chip=True), "-pas": dict(feet=(34, -30)), "-pas-2": dict(feet=(-26, 24)), "-freine": dict(wings=2, feet=(30, 26), lean=-24)}
    for suffix, how in down.items():
        drawing(800, 400, 220, name + suffix, (90, 0, 690, 400), inks=inks, **how)(landed)


# ---------- Birds that are only ever far away: four drawings of a wing beat, side by side ----------
@drawing(640, 120, 96, "vol-oies")
def geese(c):
    for k, (mid, tip) in enumerate(((44, 14), (58, 66), (74, 108), (56, 40))):
        with c.moved(k * 160):
            c.fresh("goose")
            for s, ink in ((1, "#3c3a42"), (-1, "#57525a")):
                with c.cut([(88, 58), (82 + s * 8, mid, 12), (64 + s * 46, tip, 3), (58 + s * 14, (mid + tip) / 2 + 18, 14), (52, 70)], ink, 0.8):
                    pass
            with c.cut([(14, 62, 3), (46, 54, 12), (92, 54, 12), (128, 46, 6), (146, 46, 4), (150, 51, 3), (130, 56, 6), (94, 70, 14), (44, 72, 14)], "#6f665f", 0.8):
                c.facet([(108, 40), (160, 40), (160, 62), (112, 60)], 0, "#2c2a32")
                c.facet([(10, 56), (36, 54), (34, 76), (10, 76)], 0, "#e6e0d3")


@drawing(640, 120, 96, "vol-becasseaux")
def waders(c):
    """The two on the left show their backs, the two on the right their bellies."""
    for k, (mid, tip) in enumerate(((34, 16), (84, 104), (34, 16), (84, 104))):
        back, wing, bar = ("#6e6a68", "#4c4a50", "#e8e2d4") if k < 2 else ("#fbf7ec", "#e9e3d6", "#c9c5bf")
        with c.moved(k * 160):
            c.fresh("wader")
            for s in (1, -1):
                with c.cut([(84, 56), (80 + s * 14, mid, 14), (72 + s * 62, tip, 3), (72 + s * 22, (mid + tip) / 2 + 8, 12), (66, 68)], wing, 0.8):
                    c.facet([(78, 50), (78 + s * 60, tip - 2), (78 + s * 60, tip + 10), (78, 64)], 0, bar, alpha=0.9)
            with c.cut([(28, 62, 3), (56, 52, 12), (100, 50, 12), (114, 56, 8), (142, 62, 2), (112, 64, 6), (92, 74, 14), (50, 70, 12)], back, 0.8):
                pass


# ---------- Calum's dog, who reads ----------
COLLIE = ("#383543", "#211f29", "#6d697b"), ("#2b2833", "#191720"), ("#e9e2d6", "#b0a7b0", "#fffdf4")


def dog_head(c, X, Y, turn=0, awake=True, ear=None):
    """ear: 1 up, 0 asleep, 2 half way."""
    black, low, white = COLLIE
    at0 = rotated(500 + X, 150 + Y, turn)
    at = lambda u, v, *r: at0(u - 500, v - 150, *r)
    c.fresh("dog head")
    with c.cut([at(424, 150, 20), at(444, 88, 30), at(500, 64, 30), at(552, 84, 16), at(576, 122, 20), at(630, 144, 12), at(656, 166, 12), at(646, 190, 12), at(600, 206, 30), at(520, 230, 40), at(440, 212, 30)], black[0], 2):
        c.facet([at(430, 190), at(520, 176), at(570, 186), at(560, 250), at(430, 250)], 90, black[1], 90)
        c.facet([at(530, 56), at(560, 76), at(586, 118), at(640, 134), at(672, 170), at(660, 204), at(600, 216), at(584, 190), at(578, 152), at(554, 108)], 90, white[0])
        c.facet([at(580, 180), at(610, 184), at(660, 180), at(660, 220), at(580, 220)], 90, white[1], 60)
        c.facet([at(430, 150), at(450, 80), at(500, 56), at(520, 66), at(470, 94), at(446, 150)], 0, black[2])
    with c.cut([at(632, 142, 5), at(654, 146, 6), at(660, 162, 6), at(644, 170, 5), at(630, 158, 5)], INK, 1):
        c.facet([at(636, 144), at(652, 146), at(650, 151), at(636, 149)], 90, "#7d7788")
    c.facet([at(646, 180), at(604, 188), at(572, 184), at(604, 193)], 90, INK)
    if awake:
        with c.cut([at(520, 126, 1), at(532, 115, 6), at(550, 122, 1), at(536, 129, 6)], "#b07b42", 0.5):
            c.blot(*at(537, 121), 5.6, 5.8, INK, rough=0.03)
        c.facet([at(514, 124), at(530, 109), at(554, 120), at(532, 115)], 90, INK)
    else:
        c.facet([at(514, 122), at(532, 130), at(552, 124), at(532, 135)], 90, black[2])
    c.fresh("dog ear")
    shape = {1: [(430, 126, 12), (440, 56, 14), (470, 34, 8), (512, 56, 12), (526, 92, 5), (498, 96, 8), (478, 128, 12), (450, 146, 10)],
             0: [(430, 104, 14), (470, 70, 20), (512, 92, 14), (502, 136, 12), (474, 168, 6), (438, 144, 16)],
             2: [(430, 118, 14), (450, 62, 20), (494, 40, 6), (508, 92, 14), (490, 126, 12), (450, 142, 12)]}[awake * 1 if ear is None else ear]
    with c.cut([at(*q) for q in shape], low[0], 1.8):
        c.facet([at(430, 130), at(444, 50), at(474, 30), at(470, 60), at(456, 130)], 0, black[2])


def chien(c, awake=False, breath=0, **head):
    """Lying down. breath: the ribs come up."""
    black, low, white = COLLIE
    c.fresh("dog tail")
    with c.cut([(140, 380), (150, 436), (70, 440, 30), (14, 400, 5), (20, 366, 6), (72, 396, 20)], low[0], 1.8):
        c.facet([(0, 340), (44, 380), (50, 450), (0, 450)], 0, white[0])
    fleece(c, [(80, 420), (104, 300 - breath), (210, 232 - breath * 2), (370, 222 - breath * 1.4), (470, 260), (500, 350), (494, 430), (90, 430)], [(396, 6, 52, low), (318, 5, 74, black)], "dog body", lean=-0.2)
    for d, ink in ((-6, (white[1], "#857d8c", white[0])), (22, white)):
        c.fresh("dog paws")
        with c.rod([(440, 398 + d), (530, 414 + d * 0.7), (622, 420 + d * 0.6)], [48, 36, 34], ink, (8, 60, 14), 1.4):
            pass
    if awake:
        fleece(c, [(406, 300), (432, 190), (470, 160), (540, 170), (560, 260), (552, 400), (420, 400)], [(330, 3, 74, (white[1], "#857d8c")), (250, 3, 80, white)], "dog ruff")
    else:
        fleece(c, [(396, 340), (430, 260), (520, 262), (548, 340), (540, 410), (410, 410)], [(350, 3, 66, white)], "dog ruff")
    dog_head(c, *((0, 0) if awake else (44, 208)), awake=awake or head.pop("eye", False), **head)


def dog_rising(c):
    """Half way: the head is up, the elbows still think about it."""
    black, low, white = COLLIE
    c.fresh("dog tail")
    with c.cut([(140, 380), (150, 436), (70, 440, 30), (14, 400, 5), (20, 366, 6), (72, 396, 20)], low[0], 1.8):
        c.facet([(0, 340), (44, 380), (50, 450), (0, 450)], 0, white[0])
    fleece(c, [(84, 420), (110, 306), (214, 226), (370, 200), (470, 220), (506, 320), (494, 420), (90, 430)], [(390, 6, 54, low), (306, 5, 76, black)], "dog body", lean=-0.2)
    for d, ink in ((-14, (white[1], "#857d8c", white[0])), (12, white)):
        c.fresh("dog paws")
        with c.rod([(470 + d, 330), (500 + d, 390), (560 + d * 2, 426 + d * 0.3)], [50, 38, 32], ink, (8, 20, 12), 1.4):
            pass
    fleece(c, [(416, 280), (440, 180), (480, 150), (550, 170), (566, 260), (552, 370), (430, 370)], [(310, 3, 70, (white[1], "#857d8c")), (236, 3, 80, white)], "dog ruff")
    dog_head(c, 6, -12, -4)


def dog_up(c, walk=None, tail=0, sit=False):
    """On his feet, low in front, like everybody in that trade. walk: 0 to 1. tail: -1, 0 or 1."""
    black, low, white = COLLIE
    c.fresh("dog tail")
    root = (122, 400) if sit else (150, 250)
    pts = {0: [root, (84, 330 if not sit else 432), (44, 372 if not sit else 436)], 1: [root, (76, 270 if not sit else 404), (24, 226 if not sit else 352)], -1: [root, (70, 296 if not sit else 420), (14, 296 if not sit else 396)]}[tail]
    with c.rod(pts, [44, 40, 24], (*low, black[2]), (10, 40, 6), 1.8):
        (x0, y0), (x, y) = pts[-2:]
        at = rotated(x, y, math.degrees(math.atan2(y - y0, x - x0)))
        c.facet([at(-16, -40), at(30, -40), at(30, 40), at(-24, 40)], 0, white[0])
    if sit:
        for d, ink in ((-22, (white[1], "#857d8c", white[0])), (12, white)):
            c.fresh("dog paws")
            with c.rod([(462 + d, 260), (470 + d, 360), (478 + d, 444)], [52, 38, 36], ink, (8, 60, 10), 1.4):
                pass
        fleece(c, [(96, 440), (104, 350), (190, 270), (320, 200), (430, 170), (500, 220), (490, 330), (400, 420), (330, 446)], [(392, 4, 50, low), (300, 5, 80, black)], "dog body", lean=-0.1)
        c.fresh("dog haunch")
        with c.rod([(180, 390), (240, 420), (330, 438)], [90, 60, 32], (*low, black[2]), (30, 40, 10), 1.6):
            c.facet([(290, 380), (360, 380), (360, 460), (290, 460)], 0, white[0])
        fleece(c, [(400, 290), (426, 180), (466, 140), (530, 160), (550, 250), (520, 350), (420, 350)], [(290, 3, 74, (white[1], "#857d8c")), (216, 3, 84, white)], "dog ruff")
        return dog_head(c, -14, -30, -3)
    for k, (x, fore, far) in enumerate(((190, 0, 1), (424, 1, 1), (216, 0, 0), (458, 1, 0))):
        swing = math.cos((walk + (0 if k in (0, 3) else 0.5)) * 2 * math.pi) if walk is not None else (0.1 if far else -0.1)
        lift = 26 * max(0, -math.sin((walk + (0 if k in (0, 3) else 0.5)) * 2 * math.pi)) if walk is not None else 0
        c.fresh("dog leg")
        foot = (x + swing * 62, (436 if far else 446) - lift)
        ink = ((white[1], "#857d8c", white[0]) if far else white) if fore else ((low[1], "#121118", low[0]) if far else (*low, black[2]))
        with c.rod([(x, 280), bend((x, 280), foot, 88, 86, 1 if fore else -1), foot], [58, 34, 26], ink, (10, 22, 8), 1.4):
            c.facet([(foot[0] - 40, foot[1] - 36), (foot[0] + 40, foot[1] - 36), (foot[0] + 40, foot[1] + 20), (foot[0] - 40, foot[1] + 20)], 90, white[1] if far else white[0])
    bob = 4 * math.cos((walk or 0) * 4 * math.pi) if walk is not None else 0
    with c.moved(0, bob):
        fleece(c, [(134, 300), (150, 226), (240, 186), (370, 190), (470, 200), (500, 270), (470, 330), (150, 330)], [(306, 6, 60, low), (244, 5, 66, black)], "dog body", lean=-0.25)
        fleece(c, [(410, 270), (440, 180), (480, 150), (540, 176), (550, 250), (530, 330), (430, 330)], [(280, 3, 60, (white[1], "#857d8c")), (220, 3, 72, white)], "dog ruff")
        dog_head(c, 14, 14, 4)


def dog_face(c):
    """Head on, between one side and the other."""
    black, low, white = COLLIE
    c.fresh("dog tail")
    with c.rod([(400, 250), (440, 190), (474, 160)], [36, 34, 20], (*low, black[2]), (10, 40, 6), 1.8):
        c.facet([(454, 130), (500, 130), (500, 200), (450, 176)], 0, white[0])
    for x, ink in ((318, (low[1], "#121118", low[0])), (404, (low[1], "#121118", low[0])), (332, white), (388, (white[1], "#857d8c", white[0]))):
        c.fresh("dog leg")
        with c.rod([(x, 300), (x, 370), (x, 446 if ink[0] == white[0] or ink[0] == white[1] else 434)], [48, 36, 30], ink, (8, 60, 8), 1.4):
            pass
    fleece(c, [(280, 340), (284, 240), (320, 190), (400, 190), (436, 240), (440, 340)], [(310, 4, 60, low), (250, 4, 60, black)], "dog body")
    fleece(c, [(306, 320), (310, 210), (360, 180), (410, 210), (414, 320)], [(286, 3, 70, (white[1], "#857d8c")), (224, 3, 84, white)], "dog ruff")
    c.fresh("dog front")
    with c.cut([(292, 120, 20), (306, 66, 30), (360, 48, 40), (414, 66, 30), (428, 120, 20), (406, 170, 20), (384, 214, 16), (360, 226, 16), (336, 214, 16), (314, 170, 20)], black[0], 2):
        c.facet([(364, 40), (440, 40), (440, 240), (384, 240), (400, 150)], 0, black[1], 100)
        c.facet([(348, 40), (372, 40), (374, 110), (396, 168), (390, 236), (330, 236), (324, 168), (346, 110)], 90, white[0])
        c.facet([(366, 170), (400, 160), (396, 236), (366, 236)], 0, white[1], 60)
        for s in (-1, 1):
            c.facet([(360 + s * 24, 128), (360 + s * 36, 119), (360 + s * 48, 127), (360 + s * 36, 134)], 90, "#b07b42")
            c.blot(360 + s * 35, 126, 5, 5, INK, rough=0.03)
        c.facet([(338, 206), (360, 200), (382, 206), (360, 212)], 90, INK)
    with c.cut([(344, 172, 6), (376, 172, 6), (368, 192, 6), (352, 192, 6)], INK, 1):
        pass
    for s in (-1, 1):
        c.fresh("dog front ear")
        with c.cut([(360 + s * 34, 74, 12), (360 + s * 58, 24, 6), (360 + s * 84, 60, 14), (360 + s * 82, 100, 5), (360 + s * 58, 104, 12)], low[0], 1.6):
            c.facet([(360 + s * 40, 80), (360 + s * 58, 40), (360 + s * 66, 60), (360 + s * 56, 90)], 90, black[2] if s < 0 else black[0])


DOG = {"-face": (dog_face, {}), "": (chien, {}), "-souffle": (chien, dict(breath=7)), "-oreille": (chien, dict(ear=2, eye=True)), "-2": (chien, dict(awake=True)), "-2-oreille": (chien, dict(awake=True, ear=2)), "-leve": (dog_rising, {}),
       "-debout": (dog_up, {}), "-debout-2": (dog_up, dict(tail=1)), "-debout-3": (dog_up, dict(tail=-1)), "-assis": (dog_up, dict(sit=True)), "-assis-2": (dog_up, dict(sit=True, tail=1)), "-assis-3": (dog_up, dict(sit=True, tail=-1)),
       **{f"-pas-{k + 1}": (dog_up, dict(walk=k / 4, tail=-1 if k % 2 else 0)) for k in range(4)}}
for suffix, (fn, how) in DOG.items():
    drawing(720, 460, 320, "chien" + suffix, **how)(fn)


@drawing(512, 256, 128)
def ombre(c):
    """The dab of shade under everybody's feet."""
    c.fill(ellipse(256, 128, 214, 84), "#1a1630", angle=4, size=34, dry=0.55, feather=26, under=0.5, tones=["#241d3c", "#120f24"])


if __name__ == "__main__":
    run(sys.argv[1:])
