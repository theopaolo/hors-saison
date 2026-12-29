"""What Agnes engraves. White is what the tool has taken away, black what it has left: here too, the picture is made of white lines on a black block.

    uv run -q --with skia-python --with numpy tools/draw/engraved.py [part of a name ...]

gravure-vue, -2, -3   the bay from the road, a print still drying: nobody, then the van, then you
gravure-corbeau, -macareux, -mouton, -phare   small prints in their frames
"""
import math
import sys

import numpy as np
import skia

import figure
from brush import rgb
from figure import carve, drawing, run

figure.DRAWINGS.clear()
BLACK, PAPER = "#262230", "#efe6d0"


def path(*pts, r=0):
    return carve([p if len(p) > 2 else (*p, r) for p in pts], r)


def white(c, shape, alpha=1.0, ink=PAPER):
    p = skia.Paint(AntiAlias=True)
    p.setColor4f(skia.Color4f(*rgb(ink), alpha))
    c.c.drawPath(shape, p)


def lines(c, inside, way, step, tone, bend=None, start=None):
    """The tool goes along way (degrees), one furrow every step. tone(x, y): how wide it is there, 0 to 1 of the step. bend(t, k): how far it strays."""
    c.c.save()
    c.c.clipPath(inside, True)
    box = inside.getBounds()
    a = math.radians(way)
    (dx, dy), (nx, ny) = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    cx, cy, far = box.centerX(), box.centerY(), math.hypot(box.width(), box.height()) / 2 + 10
    p = skia.Paint(AntiAlias=True)
    p.setColor4f(skia.Color4f(*rgb(PAPER), 1))
    for k, off in enumerate(np.arange(-far, far, step)):
        off += c.rng.normal(0, step * 0.07)
        up, low = [], []
        slip = c.rng.uniform(0, 9)
        for t in np.arange(-far, far, 5):
            o = off + (bend(t, k) if bend else 0)
            x, y = cx + dx * t + nx * o, cy + dy * t + ny * o
            w = min(0.96, max(0, tone(x, y))) * step / 2 * (0.86 + 0.14 * math.sin(t * 0.21 + slip))
            up.append((x + nx * w, y + ny * w))
            low.append((x - nx * w, y - ny * w))
        q = skia.Path()
        q.addPoly([skia.Point(*v) for v in up + low[::-1]], True)
        c.c.drawPath(q, p)
    c.c.restore()


def flecks(c, inside, n, size, way, ink=PAPER):
    """Short digs, for grass and feathers."""
    c.c.save()
    c.c.clipPath(inside, True)
    box = inside.getBounds()
    for _ in range(n):
        x, y = c.rng.uniform(box.left(), box.right()), c.rng.uniform(box.top(), box.bottom())
        a = math.radians((way(x, y) if callable(way) else way) + c.rng.normal(0, 9))
        L = size * c.rng.uniform(0.6, 1.3)
        ux, uy = math.cos(a) * L, math.sin(a) * L
        white(c, path((x, y), (x + ux * 0.5 - uy * 0.09, y + uy * 0.5 + ux * 0.09), (x + ux, y + uy), (x + ux * 0.5 + uy * 0.09, y + uy * 0.5 - ux * 0.09)), ink=ink)
    c.c.restore()


def black(c, shape):
    white(c, shape, ink=BLACK)


# ---------- The view from the road, three times ----------
def view(c, van=False, you=False):
    # A sheet pegged on a string, a little curled
    white(c, path((34, 40), (866, 28), (872, 664), (28, 672), r=5), ink=PAPER)
    c.facet([(28, 600), (872, 590), (872, 664), (28, 672)], 270, "#cfc3aa", 80, 0.7)
    c.facet([(780, 28), (872, 28), (872, 664), (800, 664)], 0, "#d9cdb4", 80, 0.7)
    block = path((110, 96), (790, 90), (794, 566), (106, 570), r=3)
    black(c, block)
    c.c.save()
    c.c.clipPath(block, True)
    # Sky: furrows that part round the moon
    sky = path((100, 80), (800, 80), (800, 300), (100, 300))
    moon = (610, 168)
    lines(c, sky, 0, 8, lambda x, y: 0.16 + 0.62 * max(0, 1 - math.hypot(x - moon[0], (y - moon[1]) * 1.25) / 330) + 0.24 * math.sin(x * 0.011 + y * 0.05) ** 2, lambda t, k: 5 * math.sin(t * 0.013 + k * 0.5))
    moon_at = skia.Path().addOval(skia.Rect.MakeLTRB(moon[0] - 30, moon[1] - 30, moon[0] + 30, moon[1] + 30))
    white(c, moon_at)
    # The sea, and its road of light
    sea = path((100, 296), (800, 296), (800, 420), (100, 420))
    black(c, sea)
    lines(c, sea, 0, 6, lambda x, y: 0.1 + 0.85 * max(0, 1 - abs(x - 610 + 14 * math.sin(y * 0.4)) / (30 + (y - 290) * 0.6)) + 0.2 * max(0, math.sin(x * 0.05 + y * 1.7)), lambda t, k: 1.6 * math.sin(t * 0.05 + k * 1.3))
    rock = path((706, 302), (716, 284), (730, 290), (742, 302))
    black(c, rock)
    white(c, skia.Path().addOval(skia.Rect.MakeLTRB(722, 279, 728, 285)))
    # Two hills: their furrows follow the slope
    far = path((100, 330), (180, 262, 30), (300, 218, 40), (400, 262, 30), (520, 318, 20), (560, 334), (100, 440))
    black(c, far)
    lines(c, far, 28, 7, lambda x, y: 0.62 * max(0, 1 - (x - 100) / 420) ** 0.8 * (0.5 + 0.5 * math.sin(x * 0.03 + y * 0.02)) + 0.1, lambda t, k: 6 * math.sin(t * 0.02 + k * 0.3))
    near = path((100, 400), (260, 372, 60), (460, 382, 60), (620, 414, 40), (800, 392), (800, 580), (100, 580))
    black(c, near)
    lines(c, near, -7, 9, lambda x, y: 0.2 + 0.24 * math.sin(x * 0.014 + y * 0.03) ** 2, lambda t, k: 8 * math.sin(t * 0.012 + k * 0.21))
    flecks(c, near, 700, 13, -80)
    # The road comes down to you, white, after a bend
    road = path((300, 580), (452, 580), (430, 520, 40), (470, 476, 40), (560, 448, 40), (566, 430, 20), (520, 414, 20), (506, 416, 10), (536, 434, 16), (516, 446, 30), (416, 472, 40), (360, 520, 40))
    black(c, path((286, 580), (466, 580), (444, 522, 40), (482, 484, 40), (574, 454, 40), (582, 428, 20), (522, 406, 20), (490, 414, 10), (520, 434, 16), (504, 440, 30), (404, 464, 40), (346, 516, 40)))
    white(c, road)
    lines_dark = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=1.6)
    lines_dark.setColor4f(skia.Color4f(*rgb(BLACK), 1))
    for k in range(9):
        c.c.drawLine(372 + k * 7, 578, 398 + k * 5, 512, lines_dark)
    # Eleven houses. Rhona's has washing out
    for i, (x, y, k) in enumerate(((150, 412, 1.1), (196, 402, 1), (238, 408, 1.05), (286, 396, 0.9), (330, 402, 0.95), (612, 424, 0.9), (654, 418, 1), (700, 424, 1.05), (744, 412, 1), (172, 448, 1.25), (724, 462, 1.3))):
        w, h = 26 * k, 14 * k
        black(c, path((x - w / 2 - 3, y + 3), (x - w / 2 - 3, y - h - 2), (x, y - h - 13 * k), (x + w / 2 + 3, y - h - 2), (x + w / 2 + 3, y + 3)))
        white(c, path((x - w / 2, y), (x - w / 2, y - h), (x + w / 2, y - h), (x + w / 2, y)))
        lines(c, path((x - w / 2 - 2, y - h - 2), (x - w / 3, y - h - 10 * k), (x + w / 3, y - h - 10 * k), (x + w / 2 + 2, y - h - 2)), 60, 4, lambda *_: 0.4)
        for u in (-0.26, 0.18):
            black(c, path((x + u * w - 2, y - h * 0.3), (x + u * w - 2, y - h * 0.75), (x + u * w + 2.4, y - h * 0.75), (x + u * w + 2.4, y - h * 0.3)))
        if i == 10:
            for m in range(4):
                white(c, path((x - 58 + m * 9, y - 16), (x - 52 + m * 9, y - 16), (x - 51 + m * 9, y - 6 - m % 2 * 3), (x - 57 + m * 9, y - 5)))
    if van:
        x, y = 486, 470
        black(c, path((x - 25, y + 3), (x - 25, y - 23, 5), (x + 14, y - 25, 5), (x + 26, y - 11, 4), (x + 27, y + 3)))
        white(c, path((x - 22, y - 2), (x - 22, y - 20, 3), (x + 9, y - 21, 3), (x + 9, y - 2)))
        white(c, path((x + 12, y - 11), (x + 12, y - 20), (x + 15, y - 20), (x + 22, y - 11)))
        lines(c, path((x - 22, y - 7), (x + 25, y - 8), (x + 25, y - 1), (x - 22, y - 1)), 0, 3, lambda *_: 0.45)
        for u in (-13, 15):
            black(c, skia.Path().addOval(skia.Rect.MakeLTRB(x + u - 6, y - 4, x + u + 6, y + 8)))
            white(c, skia.Path().addOval(skia.Rect.MakeLTRB(x + u - 2, y, x + u + 2, y + 4)))
    if you:
        x, y = 448, 494
        black(c, path((x - 9, y + 3), (x - 7, y - 24), (x - 5, y - 36, 4), (x + 6, y - 36, 4), (x + 7, y - 24), (x + 10, y + 3)))
        white(c, path((x - 6, y - 4), (x - 4, y - 23), (x + 4, y - 23), (x + 7, y - 4)))
        white(c, skia.Path().addOval(skia.Rect.MakeLTRB(x - 3, y - 34, x + 4, y - 26)))
        c.c.drawLine(x + 1, y - 21, x + 2, y - 5, lines_dark)
        black(c, path((x - 7, y - 16), (x - 2, y - 14), (x - 2, y - 7), (x - 8, y - 8)))
    c.c.restore()
    # In pencil, under it: how many, and who. Nobody can read it
    pencil = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=3)
    pencil.setColor(skia.Color(120, 112, 112))
    for x0, n in ((116, 5), (650, 13)):
        q = skia.Path()
        q.moveTo(x0, 604)
        for k in range(n):
            q.quadTo(x0 + k * 10 + 4, 604 - c.rng.uniform(6, 18), x0 + k * 10 + 10, 604 + c.rng.uniform(-3, 4))
        c.c.drawPath(q, pencil)
    for x in (250, 640):
        c.facet([(x - 9, 12), (x + 9, 12), (x + 7, 62), (x - 7, 62)], 0, "#b08a5e")
        c.facet([(x + 1, 12), (x + 9, 12), (x + 7, 62), (x + 1, 62)], 0, "#7e5f43")


for n, how in enumerate(({}, dict(van=True), dict(van=True, you=True))):
    drawing(900, 700, 400, name="gravure-vue" + (f"-{n + 1}" if n else ""), **how)(view)


# ---------- In their frames ----------
def framed(c, ink, light, mat):
    white(c, path((30, 30), (670, 30), (670, 870), (30, 870), r=4), ink=ink)
    c.facet([(30, 30), (670, 30), (640, 60), (60, 60), (60, 840), (30, 870)], 0, light)
    white(c, path((62, 62), (638, 62), (638, 838), (62, 838)), ink=mat)
    c.facet([(62, 62), (638, 62), (638, 76), (76, 76), (76, 838), (62, 838)], 0, "#000000", alpha=0.18)
    white(c, path((196, 226), (504, 226), (504, 604), (196, 604)))
    b = path((222, 252), (478, 252), (478, 566), (222, 566), r=3)
    black(c, b)
    c.c.save()
    c.c.clipPath(b, True)


WOOD, IRON = ("#b08a5e", "#cfae80"), ("#3a3038", "#5c505a")


@drawing(700, 900, 420)
def gravure_corbeau(c):
    framed(c, *IRON, "#8d9279")
    lines(c, path((222, 252), (478, 252), (478, 566), (222, 566)), 12, 8, lambda x, y: 0.55 * max(0, 1 - (y - 250) / 330) + 0.08, lambda t, k: 4 * math.sin(t * 0.03 + k))
    bird = path((250, 470), (300, 420, 20), (330, 350, 30), (362, 312, 20), (402, 304, 20), (456, 330, 4), (408, 344, 8), (404, 400, 40), (376, 470, 40), (330, 500, 20), (262, 520, 4), (296, 484, 10))
    black(c, path((240, 474), (292, 414, 20), (322, 344, 30), (358, 302, 20), (404, 294, 20), (468, 330, 4), (416, 352, 8), (412, 404, 40), (384, 480, 40), (334, 510, 20), (246, 532, 4), (284, 486, 10)))
    flecks(c, bird, 420, 17, lambda x, y: 118 + (y - 300) * 0.12)
    black(c, path((398, 322), (456, 330), (404, 338)))
    white(c, skia.Path().addOval(skia.Rect.MakeLTRB(384, 317, 393, 326)))
    white(c, path((222, 512), (478, 498), (478, 508), (222, 524)))
    for x in (342, 366):
        white(c, path((x, 496), (x + 4, 494), (x + 6, 508), (x + 1, 508)))
    lines(c, path((222, 524), (478, 508), (478, 566), (222, 566)), 90, 11, lambda x, y: 0.4 * (y - 500) / 60)
    c.c.restore()


@drawing(700, 900, 420)
def gravure_macareux(c):
    framed(c, *WOOD, PAPER)
    lines(c, path((222, 252), (478, 252), (478, 480), (222, 480)), 0, 7, lambda x, y: 0.2 + 0.55 * max(0, (y - 300) / 200), lambda t, k: 3 * math.sin(t * 0.04 + k * 2))
    black(c, path((276, 520), (278, 400, 40), (300, 322, 30), (340, 292, 30), (388, 304, 30), (456, 348, 6), (412, 380, 14), (406, 440, 40), (398, 524, 20)))
    white(c, path((326, 516), (330, 420, 40), (352, 392, 20), (394, 396, 20), (398, 440, 40), (386, 520, 20)))
    white(c, path((324, 340, 16), (352, 314, 16), (384, 320, 14), (392, 352, 14), (366, 378, 16), (334, 370, 16)))
    black(c, path((356, 334), (368, 338), (358, 346)))
    for k in range(3):
        white(c, path((398 + k * 14, 330 + k * 4), (404 + k * 14, 332 + k * 4), (404 + k * 13, 368 - k * 5), (397 + k * 13, 370 - k * 5)))
    flecks(c, path((280, 420), (322, 400), (322, 510), (280, 510)), 90, 16, 80)
    flecks(c, path((222, 500), (478, 494), (478, 566), (222, 566)), 260, 20, -84)
    c.c.restore()


@drawing(700, 900, 420)
def gravure_mouton(c):
    framed(c, *WOOD, "#8d9279")
    lines(c, path((222, 252), (478, 252), (478, 440), (222, 440)), -8, 9, lambda x, y: 0.5 * max(0, 1 - (y - 252) / 220) + 0.1, lambda t, k: 5 * math.sin(t * 0.025 + k))
    white(c, path((254, 420, 30), (276, 370, 30), (340, 352, 30), (404, 364, 30), (428, 410, 30), (418, 466, 30), (350, 484, 30), (276, 474, 30)))
    p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=3.4, StrokeCap=skia.Paint.kRound_Cap)
    p.setColor4f(skia.Color4f(*rgb(BLACK), 1))
    for _ in range(64):  # the wool, one curl at a time
        x, y = c.rng.uniform(268, 412), c.rng.uniform(372, 470)
        c.c.drawArc(skia.Rect.MakeXYWH(x - 8, y - 7, 16, 14), c.rng.uniform(0, 360), 210, False, p)
    black(c, path((396, 372, 10), (424, 356, 10), (456, 376, 10), (460, 414, 14), (440, 432, 10), (414, 416, 12)))
    white(c, skia.Path().addOval(skia.Rect.MakeLTRB(432, 380, 440, 388)))
    white(c, path((398, 362), (378, 350), (392, 376)))
    for x in (290, 316, 376, 400):
        black(c, path((x, 470), (x + 11, 470), (x + 9, 522), (x + 1, 522)))
    flecks(c, path((222, 506), (478, 506), (478, 566), (222, 566)), 320, 22, -86)
    c.c.restore()


@drawing(700, 900, 420)
def gravure_phare(c):
    framed(c, *IRON, PAPER)
    beam = lambda x, y: max(0, 1 - abs((y - 322) + (x - 330) * 0.12) / (14 + abs(x - 330) * 0.28))
    lines(c, path((222, 252), (478, 252), (478, 480), (222, 480)), -7, 6, lambda x, y: 0.1 + 0.85 * beam(x, y), lambda t, k: 1.5 * math.sin(t * 0.05 + k))
    black(c, path((300, 500), (312, 338), (350, 338), (362, 500)))
    for k in range(3):
        y = 350 + k * 52
        white(c, path((312 - k * 3.4, y), (330, y), (330, y + 27), (310 - k * 3.4, y + 27)))
        lines(c, path((330, y), (352 + k * 3.4, y), (354 + k * 3.4, y + 27), (330, y + 27)), 90, 5, lambda *_: 0.45)
    black(c, path((304, 338), (308, 326), (354, 326), (358, 338)))
    white(c, path((318, 324), (318, 304), (344, 304), (344, 324)))
    black(c, path((312, 304), (331, 286, 8), (350, 304)))
    ground = path((222, 496), (300, 480, 30), (380, 488, 30), (478, 520), (478, 566), (222, 566))
    black(c, ground)
    flecks(c, ground, 260, 18, -78)
    lines(c, path((400, 470), (478, 470), (478, 512), (400, 496)), 0, 5, lambda x, y: 0.5)
    c.c.restore()


if __name__ == "__main__":
    run(sys.argv[1:])
