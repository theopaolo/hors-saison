"""The room at the back of the library van: walls, bed, counter, and what the islanders gave you.

    uv run -q --with skia-python --with numpy --with scipy --with pillow --with fonttools --with brotli tools/draw/room.py [name ...]

Writes src/art/chambre-*.webp and src/art/cadeau-*.webp. Walls are flat elevations at 400 pixels a metre, as in van.py.
"""
import math
import sys

import numpy as np
import skia

from brush import GRAIN, ellipse, noise, picture, rgb, smooth, toward
from figure import Fig as Figure, carve, rotated
from paper import Sheet
from van import BOOKS as VAN_BOOKS, CABIN, HAND, cut, glow, hole, joint, moved, rect, rim, save, sheet, stroked, turned, within, word


class Fig(Figure, Sheet):
    """Knife cuts from figure.py, rope and thread from paper.py."""


WOOD, WOOD_SHADE, SEAM, FRAME = "#ad8d64", "#87694a", "#5d4530", "#6b4f36"
PAINT, PAINT_SHADE, PAINT_LIGHT, PAINT_SEAM = "#54665d", "#46574f", "#62766b", "#37463f"
BONE, OAT, NAVY, DUSK, CORAL = "#efe6cc", "#d8caa6", "#2c3f5a", "#16303a", "#c8553d"
BRASS = ("#a98d4a", "#6b5528", "#dcc88e")  # ink, shade, light
BOOKS = ["#7a5142" if ink == "#96603f" else ink for ink in VAN_BOOKS]  # on these shelves nothing else may be orange
BRICK, TEAL, MOSS = "#9a4a3e", "#2f6670", "#6d7a45"
K = 400


def seams(c, xs, y0, y1, ink=SEAM, width=3.2, alpha=0.6):
    for x in xs:
        c.pencil([(x, y0), (x + 1.4, (y0 + y1) / 2), (x, y1)], ink, width, alpha)


# ---- books ----
def book(c, x, y, w, h, ink, kind=0, lean=0):
    """One spine standing on y. Pale edge to the left, shade to the right, and what the binder put on it."""
    pale = sum(rgb(ink)) > 1.75
    mark = "#4a3a34" if pale else "#dccb9a"
    c.c.save()
    if lean:
        c.c.rotate(lean, x + (w if lean > 0 else 0), y)
    spine = rect(x, y - h, x + w, y, w * 0.08)
    c.flat(spine, ink)
    c.plane(spine, (x + w * 0.56, y - h / 2), (1, 0.05), w * 0.8, toward(ink, -0.42), 0.85)
    c.flat(rect(x, y - h, x + w * 0.1, y, w * 0.05), toward(ink, 0.26))
    c.flat(rect(x, y - h, x + w, y - h + max(1.4, w * 0.07), w * 0.05), toward(ink, 0.34))
    if kind == 0:
        for t in (0.14, 0.2, 0.86):
            c.flat(rect(x, y - h * (1 - t), x + w, y - h * (1 - t) + h * 0.018), mark, 0.85)
    elif kind == 1:
        c.flat(rect(x + w * 0.16, y - h * 0.84, x + w * 0.84, y - h * 0.62), "#efe6cc" if not pale else "#7a4431", 0.95)
        c.flat(rect(x + w * 0.3, y - h * 0.75, x + w * 0.7, y - h * 0.735), "#4a3a34" if not pale else "#efe6cc", 0.9)
    elif kind == 2:
        c.flat(rect(x + w * 0.38, y - h * 0.8, x + w * 0.62, y - h * 0.38), mark, 0.85)
    elif kind == 3:
        c.flat(rect(x, y - h * 0.3, x + w, y - h * 0.12), toward(ink, -0.3))
        c.flat(rect(x + w * 0.2, y - h * 0.72, x + w * 0.8, y - h * 0.7), mark, 0.8)
    c.c.restore()


# ---- walls ----
def wall_counter():
    c = Fig(1000, 740, 81)
    X, Y = lambda z: (z + 0.22) * K, lambda y: (2.64 - y) * K
    sheet(c, rect(-20, -20, 1020, 760), WOOD, ((520, 200), (1, 0.3), 460, WOOD_SHADE, 0.8), grain=False)
    boards = [X(z) for z in np.arange(-0.15, 2.28, 0.14)]
    seams(c, boards, 0, Y(1.62))
    low = rect(-20, Y(1.62), 1020, 760)
    sheet(c, low, PAINT, ((330, 560), (1, 0.42), 250, PAINT_SHADE, 0.75), ((250, 600), (-1, 0.6), 170, PAINT_LIGHT, 0.55))
    seams(c, boards, Y(1.6), 740, PAINT_SEAM, 2.8, 0.55)
    c.flat(rect(-20, Y(1.62), 1020, Y(1.58)), FRAME)
    c.flat(rect(-20, Y(1.62), 1020, Y(1.612)), "#a67f55")
    c.flat(rect(-20, Y(1.58), 1020, Y(1.571)), "#33423d")
    # the petrol, not yet claimed back from the council
    for x, turn, tone, h in ((74, 9, "#d9c594", 96), (56, -4, BONE, 78)):
        q = rotated(x, 62, turn)
        c.flat(cut(q(-20, 0), q(20, 0), q(20, h), q(12, h - 5), q(4, h), q(-5, h - 5), q(-12, h), q(-20, h - 4)), tone)
        for i in range(4):
            c.flat(cut(q(-14, 26 + i * 9), q(4 + 7 * (i % 2), 26 + i * 9), q(4 + 7 * (i % 2), 28.4 + i * 9), q(-14, 28.4 + i * 9)), "#6a5a5a", 0.8)
    c.c.drawPath(ellipse(60, 129, 14, 7), stroked(2.6, CORAL))
    c.flat(cut((44, 50), (80, 50), (84, 72), (40, 72)), BRASS[0])
    c.flat(cut((44, 50), (80, 50), (81, 55), (43, 55)), BRASS[2])
    c.flat(cut((66, 55), (81, 55), (84, 72), (68, 72)), BRASS[1], 0.7)
    c.c.drawPath(ellipse(62, 43, 8, 8), stroked(4.4, BRASS[1]))
    pane = rect(X(1.5), Y(2.2), X(2.14), Y(1.62), 42)
    hole(c, pane)
    rim(c, pane, 16, FRAME)
    glow(c, 500, 0, 700, "#ffb04a", 0.22)
    save(c, "chambre-mur-comptoir")


def wall_books():
    c = Fig(1000, 740, 88)
    X, Y = lambda z: (2.28 - z) * K, lambda y: (2.64 - y) * K
    sheet(c, rect(-20, -20, 1020, 760), WOOD, ((150, 200), (1, 0.3), 330, WOOD_SHADE, 0.8), grain=False)
    seams(c, [X(z) for z in np.arange(2.21, 1.5, -0.14)], 0, 740)
    # behind the bookcase it is dark. The case and its books are real, see src/vehicle/books.js
    sheet(c, rect(X(1.5), -20, X(0.5), 760), "#3d2b26", ((X(1.5) + 230, 300), (1, 0.25), 260, "#2b1f20", 0.85), grain=False)
    # the side door
    seams(c, [X(0.45)], 0, 740)
    d0 = X(0.42)
    door = rect(d0, Y(2.44), 1060, 780, 16)
    c.flat(door, "#b89a70")
    with within(c, door):
        sheet(c, door, "#b89a70", ((880, 60), (1, 0.3), 200, WOOD_SHADE, 0.6), grain=False)
        low = rect(d0, Y(1.55), 1060, 780)
        sheet(c, low, PAINT, ((870, 600), (1, 0.5), 240, PAINT_SHADE, 0.9), ((850, 560), (-1, 0.5), 110, PAINT_LIGHT, 0.6))
        c.flat(rect(d0, Y(1.55), 1060, Y(1.535)), FRAME)
        c.flat(rect(d0, Y(1.55), 1060, Y(1.545)), "#a67f55")
    joint(c, door, "#3a2c24")
    pane = rect(X(0.3), Y(2.24), X(-0.2), Y(1.6), 42)
    hole(c, pane)
    rim(c, pane, 16, FRAME)
    x, y = X(0.36), Y(1.3)
    c.flat(rect(x - 9, y - 26, x + 9, y + 30, 5), BRASS[1])
    c.flat(rect(x - 9, y - 26, x + 5, y + 28, 5), BRASS[0])
    c.flat(rect(x - 4, y - 10, x + 62, y + 3, 6), "#33423d", 0.6)
    c.flat(rect(x - 6, y - 15, x + 60, y - 2, 6), BRASS[0])
    c.flat(rect(x - 3, y - 15, x + 57, y - 10, 3), BRASS[2])
    # a hook, kept free
    x, y = X(1.98), Y(2.28)
    c.flat(rect(x - 11, y - 20, x + 11, y + 14, 4), BRASS[0])
    c.flat(rect(x + 4, y - 20, x + 11, y + 14, 3), BRASS[1])
    for path, w, ink in ((smooth([(x, y - 4), (x + 1, y + 20), (x + 13, y + 27), (x + 21, y + 13)], False), 8, BRASS[1]), (smooth([(x - 1, y - 5), (x, y + 18), (x + 12, y + 25), (x + 20, y + 12)], False), 5, BRASS[2])):
        c.c.drawPath(path, stroked(w, ink))
    glow(c, 500, 0, 700, "#ffb04a", 0.18)
    save(c, "chambre-mur-livres")


def shelf_label(text, deg):
    """A strip of card on the edge of a shelf, in Ishbel's hand."""
    def paint():
        c = Fig(220, 88, len(text))
        c.flat(turned(cut((16, 14), (203, 11), (206, 74), (18, 77)), deg, 110, 44), "#e9dcb6")
        c.c.drawPath(word(text, HAND, 76, 110, 45, deg), skia.Paint(AntiAlias=True, Color=skia.Color(38, 48, 74), Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=2.4))
        save(c, f"chambre-rayon-{text.split()[-1]}", True)
    return paint


# ---- the bed ----
def curl(c, crest, wide, ink, alpha, hold=0.42):
    """brush.plane along a curved edge. It starts sharp on the crest, a line of (x, y) going down, and reaches further and further. wide: how far at the foot, negative to the left."""
    y, x = np.mgrid[0:c.h, 0:c.w].astype(np.float32)
    ys = np.arange(c.h)
    path = skia.PathMeasure(smooth(crest, False), False)
    pts = [path.getPosTan(path.getLength() * i / 60)[0] for i in range(61)]
    edge = np.interp(ys, [p.y() for p in pts], [p.x() for p in pts])[:, None]
    down = np.clip((ys - crest[0][1]) / (crest[-1][1] - crest[0][1]), 0, 1)[:, None]
    off, reach = (x - edge) * math.copysign(1, wide), np.maximum(abs(wide) * np.sin(down * math.pi / 2) ** 0.8, 0.5)
    g = noise(0.09 / GRAIN, 0.3 / GRAIN)[ys[:, None] % 512, np.arange(c.w)[None] % 512]
    cover = np.clip(((1 - np.clip((off / reach - hold) / (1 - hold), 0, 1)) * (1.1 + hold) - g) / 0.35 + 0.5, 0, 1) * np.clip(6 * (1 - off / reach), 0, 1) * np.clip(off + 0.5, 0, 1) * np.clip(down * 5, 0, 1)
    px = np.zeros((c.h, c.w, 4), np.uint8)
    px[..., :3] = [int(ink[i:i + 2], 16) for i in (1, 3, 5)]
    px[..., 3] = cover * alpha * 255
    c.c.drawPaint(skia.Paint(Shader=picture(px)))


def folds(c, k=1.0, ink=DUSK):
    """It lies flat on the mattress and falls down the front, so the creases open towards the foot."""
    for crest, wide in (([(168, 120), (190, 260), (186, 380), (214, 520)], 112), ([(424, -60), (440, 90), (418, 240), (426, 380), (404, 520)], 150), ([(664, 40), (650, 180), (668, 330), (660, 520)], 100)):
        curl(c, crest, -wide * 0.55, "#fff3d6", 0.34)
        curl(c, crest, wide, ink, 0.4 * k)


def ishbel_blanket():
    c = Fig(780, 500, 90)
    c.flat(rect(-5, -5, 790, 510), OAT)
    c.flat(rect(-5, 404, 790, 446), NAVY)
    c.flat(rect(-5, 394, 790, 398), NAVY, 0.8)
    folds(c, 0.85, "#33343f")
    c.flat(rect(-5, 491, 790, 510), "#a89a7a", 0.7)
    save(c, "chambre-drap")


STRIPES = ((OAT, 70), (NAVY, 12), (OAT, 12), (BRICK, 66), (OAT, 10), (TEAL, 74), (MOSS, 30), (OAT, 54), (BRICK, 12), (NAVY, 60), (OAT, 12), (MOSS, 58))


def una_blanket():
    """Una weaves with what is left. The fringe has the colour of the thread it ends."""
    c = Fig(780, 500, 91)
    bow = lambda y: 4 * math.sin(y / 110)
    x, i, ends = -6, 0, []
    while x < 790:
        ink, w = STRIPES[i % len(STRIPES)]
        ys = np.arange(-10, 500, 16)
        c.flat(cut(*[(x + bow(y), y) for y in ys], *[(x + w + 1 + bow(y), y) for y in ys[::-1]]), ink)
        ends.append((x + bow(462), x + w + bow(462), ink))
        x, i = x + w, i + 1
    c.c.save()
    c.c.clipRect(skia.Rect.MakeWH(780, 460))
    folds(c)
    c.c.restore()
    c.c.drawPath(rect(-20, 460, 800, 520), skia.Paint(BlendMode=skia.BlendMode.kClear))
    for x in np.arange(3, 780, 19):
        ink = next((t for a, b, t in ends if a <= x + 6 < b), OAT)
        d = c.rng.uniform(-3, 3)
        end = 493 + c.rng.uniform(-5, 5)
        c.flat(cut((x, 459), (x + 13, 459), (x + 12, 468), (x + 14 + d, end - 3), (x + 1 + d, end), (x + 1, 468)), ink)
        c.flat(cut((x + 8, 460), (x + 13, 460), (x + 12, 468), (x + 14 + d, end - 3), (x + 8 + d, end - 2)), DUSK, 0.32)
    save(c, "chambre-couverture", True)


def drawn_curtain():
    """Between the seats and the bed, 1.92 m wide, from the floor to the roof. Same cloth as the two in the cab."""
    c = Fig(768, 740, 103)
    red, dark, pale = "#8b5049", "#5a343b", "#a97262"
    rod = 136
    c.flat(rect(-5, -5, 780, 750), red)
    # Each fold: a crest that catches the lamp, and the hollow after it
    x, crests = -30, []
    while x < 780:
        wide = c.rng.uniform(52, 92)
        crests.append((x, wide))
        x += wide
    for i, (x, wide) in enumerate(crests):
        s = [c.rng.uniform(-7, 7) for _ in range(3)]
        crest = [(x, rod), (x + s[0], 300), (x + s[1], 520), (x + s[2], 760)]
        curl(c, crest, wide * 0.7, dark, 0.85, 0.3)
        curl(c, crest, -wide * 0.24, pale, 0.75, 0.6)
    # small flowers, washed many times. None in the hollows.
    for x, wide in crests:
        for y in np.arange(rod + 40, 720, 150):
            u, v = x + wide * c.rng.uniform(0.6, 0.84), y + c.rng.uniform(-60, 60)
            for k in range(3):
                a = k * 2.1 + c.rng.uniform(0, 1)
                c.flat(ellipse(u + math.cos(a) * 3.6, v + math.sin(a) * 3.6, 2.7, 2.3), "#ecd6b4", 0.9)
    c.flat(rect(-5, 706, 780, 709), dark, 0.7)
    c.flat(rect(-5, 728, 780, 745), DUSK, 0.45)
    # the boards above it, under the curve of the roof
    head = rect(-5, -5, 780, rod - 12)
    sheet(c, head, WOOD, ((420, 30), (1, 0.3), 320, WOOD_SHADE, 0.75), grain=False)
    seams(c, range(26, 768, 56), 0, rod - 12)
    c.flat(rect(-5, rod - 34, 780, rod - 8), FRAME)
    c.flat(rect(-5, rod - 34, 780, rod - 30), "#a67f55")
    c.flat(rect(-5, rod - 8, 780, rod + 8), DUSK, 0.5)
    c.flat(rect(-5, rod - 2, 780, rod + 5), BRASS[1])
    c.flat(rect(-5, rod - 2, 780, rod), BRASS[2])
    for x, wide in crests:
        c.c.drawPath(ellipse(x + 6, rod + 5, 6, 10), stroked(3, BRASS[0]))
    glow(c, 384, 60, 560, "#ffb04a", 0.12)
    save(c, "chambre-rideau")


# ---- furniture ----
def ceiling():
    c = Fig(760, 1000, 82)
    sheet(c, rect(-20, -20, 780, 1020), WOOD, ((400, 420), (1, 0.45), 420, WOOD_SHADE, 0.75), grain=False)
    seams(c, range(26, 760, 59), 0, 1000)
    # a winter of gulls on the roof, and then rain
    for pts, ink, alpha in (([(606, -20), (628, 46), (668, 72), (690, 122), (734, 136), (790, 164), (790, -20)], "#8a5138", 0.34), ([(654, -20), (668, 30), (708, 54), (722, 90), (790, 112), (790, -20)], "#7a4431", 0.42)):
        blot = carve(pts, 20)
        c.flat(blot, ink, alpha)
        c.c.drawPath(blot, stroked(3.4, "#6d3f2e", 0.55))
    for y in (262, 722):
        c.flat(rect(-10, y, 770, y + 42), FRAME)
        c.flat(rect(-10, y, 770, y + 6), "#a67f55")
        c.flat(rect(-10, y + 34, 770, y + 42), "#493527")
        k = 484 - (y - 262) * 0.45
        c.flat(cut((k, y + 6), (780, y + 6), (780, y + 34), (k - 13, y + 34)), "#493527", 0.4)
        for x in (52, 708):
            c.flat(ellipse(x, y + 20, 5, 5), "#3a2c24")
            c.flat(ellipse(x - 1, y + 18.6, 2.4, 2), "#c9a878")
    line = smooth([(10, 500), (200, 512), (400, 516), (590, 511), (750, 497)], False)
    c.c.drawPath(moved(line, 2.6), stroked(3, "#5d4530", 0.6))
    c.c.drawPath(line, stroked(3.4, "#e6dcc0"))
    for x, y in ((10, 500), (750, 497)):
        c.flat(ellipse(x, y, 7, 7), BRASS[1])
        c.flat(ellipse(x - 1, y - 1.5, 4.6, 4.4), BRASS[2])
    for x, y, turn in ((166, 510, 4), (312, 514, -7), (352, 515, 5), (566, 512, -3)):
        q = rotated(x, y, turn)
        c.flat(cut(q(-7, -13), q(7, -13), q(9, 32), q(1, 34), q(-8, 32)), "#d8b988")
        c.flat(cut(q(1, -13), q(7, -13), q(9, 32), q(1, 34)), "#a9834f")
        c.flat(cut(q(-1, 6), q(2, 6), q(2, 34), q(0, 34)), "#4a3526")
        c.flat(cut(q(-8, -2), q(8, -2), q(8, 3), q(-8, 3)), "#7d827e")
    glow(c, 380, 500, 620, "#ffb04a", 0.12)
    save(c, "chambre-plafond")


def cup_handle(c, x, y, w):
    path = smooth([(x - w, y - 4), (x - w * 0.8, y + 8), (x, y + 13), (x + w * 0.8, y + 8), (x + w, y - 4), (x, y - 6)])
    c.flat(moved(path, 3), "#2c3934")
    c.flat(path, BRASS[0])
    with within(c, path):
        c.flat(rect(x + w * 0.2, y - 10, x + w * 2, y + 20), BRASS[1], 0.75)
        c.flat(rect(x - w * 1.2, y - 8, x + w * 1.2, y - 2.6), BRASS[2])


def drawers():
    c = Fig(560, 300, 83)
    bare, line = "#a67f55", "#2c3934"
    sheet(c, rect(-10, -10, 570, 310), PAINT, ((330, 150), (1, 0.4), 200, PAINT_SHADE, 0.8))
    c.flat(rect(-10, -10, 570, 9), FRAME)
    c.flat(rect(-10, -10, 570, 2.4), "#c49a62")
    c.flat(rect(-10, 284, 570, 310), "#2f3d38")

    def front(path, chips):
        """A door or a drawer: the gap round it, the edge that takes the light, and where hands have rubbed it bare."""
        b = path.getBounds()
        c.c.drawPath(path, stroked(5, line))
        c.flat(path, PAINT_LIGHT)
        with within(c, path):
            c.plane(path, (b.left() + b.width() * 0.58, b.centerY()), (1, 0.35), b.width() * 0.42, PAINT, 0.95)
            c.flat(rect(b.left(), b.top(), b.right(), b.top() + 2.6), "#8ba092")
            for x, y, w, h in chips:
                x, y = b.left() + x * b.width(), b.top() + y * b.height()
                c.flat(cut((x - w, y - h * 0.4), (x - w * 0.2, y - h), (x + w * 0.9, y - h * 0.5), (x + w, y + h * 0.7), (x + w * 0.1, y + h), (x - w * 0.8, y + h * 0.5)), bare)

    wide = 130
    for i in range(4):
        x = 13 + i * 135
        if i == 2:  # it has not shut since the autumn
            c.flat(rect(x - 3, 20, x + wide + 3, 40), "#1d2426")
            for turn, tone in ((-6, "#d2c096"), (-11, BONE)):
                c.flat(turned(cut((x + 60, 14), (x + 104, 14), (x + 104, 60), (x + 60, 60)), turn, x + 82, 40), tone)
            box = turned(rect(x - 3, 33, x + wide + 3, 112, 3), 1.2, x, 70)
            front(box, ((0.02, 0.1, 6, 7), (0.98, 0.95, 9, 6), (0.62, 0, 16, 3.4)))
        else:
            box = rect(x, 23, x + wide, 101, 3)
            front(box, {0: ((0, 1, 9, 7), (0.5, 0.0, 14, 3)), 1: ((1, 0, 8, 7),), 3: ((1, 1, 10, 8), (0.3, 1, 9, 3))}[i])
        cup_handle(c, x + wide / 2, 68 if i == 2 else 58, 19)
    for x, side in ((13, 1), (283, -1)):
        door = rect(x, 116, x + 264, 276, 3)
        front(door, ((0, 1, 10, 9), (1, 0.98, 7, 9), (1 if side > 0 else 0, 0.16, 7, 12)))
        inner = rect(x + 30, 142, x + 234, 250, 2)
        c.flat(inner, PAINT)
        c.plane(inner, (x + 116, 200), (1, 0.4), 90, PAINT_SHADE, 0.8)
        c.flat(rect(x + 30, 142, x + 234, 146), line, 0.8)
        c.flat(rect(x + 30, 142, x + 33, 250), line, 0.6)
        c.flat(rect(x + 30, 247, x + 234, 250), "#8ba092")
        cup_handle(c, x + 132, 128, 17)
    save(c, "chambre-tiroirs")


def counter_top():
    c = Fig(560, 160, 84)
    sheet(c, rect(-10, -10, 570, 170), "#93683f", ((330, 80), (1, 0.5), 240, "#74502f", 0.8), ((150, 60), (-1, 0.8), 130, "#a87a4c", 0.6), grain=False)
    for y in (54, 107):
        c.pencil([(0, y), (280, y + 1), (560, y)], "#4a3123", 3, 0.6)
    c.flat(rect(-10, 151, 570, 170), "#5c3f29")
    c.flat(rect(-10, 149.4, 570, 152), "#c8996a")
    # somebody was called away
    ring = skia.Path().addArc(skia.Rect.MakeXYWH(382, 52, 37, 37), 40, 318)
    c.c.drawPath(ring, stroked(4.2, "#d9b586", 0.85))
    c.c.drawPath(skia.Path().addArc(skia.Rect.MakeXYWH(384, 53, 37, 37), 200, 120), stroked(1.8, "#4a3123", 0.5))
    save(c, "chambre-comptoir")


def pillow():
    c = Fig(420, 200, 85)
    case = smooth([(12, 170), (18, 132), (30, 84), (40, 50), (96, 32), (160, 30), (212, 44), (262, 32), (324, 26), (380, 44), (392, 82), (404, 132), (408, 168), (380, 188), (300, 192), (210, 190), (120, 193), (40, 190)])
    with c.cut(case, "#ece3cc", 1.6):
        for i in range(-8, 9):  # ticking, pulled apart by the weight of the feathers
            x = 212 + i * 24
            bow = smooth([(x - i * 3, 10), (x + i * 1.2, 80), (x + i * 2.2, 130), (x + i * 1.4, 204)], False)
            c.c.drawPath(bow, stroked(5, "#b9c2be"))
            c.c.drawPath(moved(bow, 0, 6), stroked(1.6, "#b9c2be"))
        slate = "#46525f"
        c.facet(smooth([(116, 20), (158, 52), (212, 66), (266, 54), (312, 20), (212, 0)]), 90, slate, alpha=0.26)  # where a head has been
        c.facet([(296, 0), (430, 0), (430, 210), (270, 210), (318, 120)], 0, slate, 130, 0.32)
        c.facet(smooth([(-10, 158), (90, 172), (210, 166), (330, 174), (430, 156), (430, 230), (-10, 230)]), 90, slate, alpha=0.32)
        for pts in ([(38, 44), (104, 92), (28, 68)], [(4, 158), (96, 146), (4, 178)], [(384, 42), (322, 94), (396, 70)]):
            c.facet(pts, 0, slate, alpha=0.4)
    save(c, "chambre-oreiller", True)


CLUSTERS = {
    1: ((38, 262, "#2f5561", 0, 0), (38, 262, "#2f5561", 0, 0), (27, 224, "#c9bd9e", 1, 0), (44, 272, "#5f2f35", 2, 0), (30, 240, "#8a7440", 3, 0), (33, 254, "#41553c", 1, 0)),
    2: ((28, 236, "#a3917a", 2, 0), (39, 270, "#37474f", 1, 0), (25, 246, "#7d3b34", 0, 0), (25, 246, "#7d3b34", 0, 0), (32, 228, "#6c7f7a", 3, 0), (27, 214, "#2c3f5a", 1, -6)),
    3: ((46, 278, "#41553c", 3, 0), (30, 232, "#b5a98c", 0, 0), (28, 232, "#b5a98c", 0, 0), (36, 252, "#2c3f5a", 1, 0), (24, 206, "#7a5142", 2, 0), (42, 266, "#5f2f35", 1, 0)),
}


def cluster(n):
    c = Fig(220, 300, 860 + n)
    books = CLUSTERS[n]
    x = (220 - sum(w for w, *_ in books) - (28 if n == 2 else 0)) / 2
    for i, (w, h, ink, kind, lean) in enumerate(books):
        if (n, i) in ((1, 3), (3, 3)):  # kept for somebody
            c.flat(turned(cut((x + 12, 282 - h), (x + 25, 281 - h), (x + 25, 310 - h), (x + 12, 310 - h)), 4, x + 18, 300 - h), BONE if n == 1 else CORAL)
        if lean:
            x += h * 0.106
        book(c, x, 301, w, h, ink, kind, lean)
        x += w + 0.6
    save(c, f"chambre-livres-{n}", True)


def lying(c, x, y, w, h, ink, turn=0, pages=False):
    """A closed book on its side, standing on y: its spine to us, or its pages."""
    q = rotated(x + w / 2, y - h / 2, turn)
    at = lambda u, v: q((u - 0.5) * w, (v - 0.5) * h)
    box = lambda u0, v0, u1, v1: cut(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1))
    whole = box(0, 0, 1, 1)
    c.flat(whole, ink)
    if pages:
        c.flat(box(0.015, 0.16, 0.985, 0.84), "#e6dab8")
        for v in (0.36, 0.52, 0.68):
            c.flat(box(0.03, v, 0.97, v + 0.03), "#a89a78", 0.8)
    with within(c, whole):
        c.plane(whole, at(0.6, 0.5), (1, 0.3), w * 0.4, toward(ink, -0.45), 0.55 if pages else 0.85)
    c.flat(box(0, 0, 1, 0.11), toward(ink, 0.3))
    if not pages:
        mark = "#4a3a34" if sum(rgb(ink)) > 1.75 else "#dccb9a"
        for u in (0.07, 0.9):
            c.flat(box(u, 0, u + 0.022, 1), mark, 0.85)
        c.flat(box(0.34, 0.32, 0.62, 0.7), "#efe6cc" if mark != "#4a3a34" else "#7a4431")


def pile():
    c = Fig(300, 240, 87)
    y = 241
    for w, h, ink, dx, turn, pages in ((252, 46, "#2f5561", 0, 0, False), (214, 36, "#7d3b34", 14, 0.6, True), (232, 40, "#8a7440", -12, -0.8, False), (190, 30, "#c9bd9e", 16, 1.4, False), (206, 40, "#41553c", -6, -1.6, True), (156, 28, "#5f2f35", 12, 4, False)):
        lying(c, 148 - w / 2 + dx, y, w, h, ink, turn, pages)
        if h == 40 and pages:
            c.flat(cut((92, y - 24), (106, y - 25), (110, y + 12), (102, y + 7), (94, y + 13)), CORAL)
        y -= h - 0.5
    save(c, "chambre-pile", True)


def kettle():
    c = Fig(320, 320, 89)
    ink, dark, pale, rim_ = "#35767a", "#1d4a53", "#79aeaa", "#1c2f3b"
    c.c.drawPath(carve_line([(92, 150), (84, 92), (112, 44), (214, 44), (242, 92), (234, 150)], 34), stroked(8, "#4d5557"))
    c.c.drawPath(moved(carve_line([(92, 150), (84, 92), (112, 44)], 34), -1, -2), stroked(2.4, "#c3c8bf"))
    with c.cut([(108, 30, 10), (218, 30, 10), (222, 56, 10), (104, 56, 10)], "#a87a4c", 1):
        c.facet([(90, 45), (240, 45), (240, 70), (90, 70)], 90, "#6b4430")
        c.facet([(110, 31), (150, 31), (146, 37), (108, 37)], 90, "#dcb988")
        for x in (128, 196):
            c.facet([(x, 20), (x + 4, 20), (x + 4, 70), (x, 70)], 0, "#5d4530")
    # spout to the light
    with c.cut([(70, 190, 4), (30, 124, 8), (12, 116, 3), (20, 104, 4), (58, 108, 10), (112, 160, 4), (100, 236, 6)], ink, 1.2):
        c.facet([(20, 90), (40, 100), (96, 196), (70, 210), (20, 126)], 0, pale, alpha=0.8)
        c.facet([(52, 90), (130, 150), (110, 260), (84, 220), (92, 176)], 0, dark, alpha=0.85)
        c.facet([(0, 96), (64, 104), (60, 113), (0, 124)], 90, rim_)
    body = [(104, 128, 10), (222, 128, 10), (262, 176, 40), (284, 260, 30), (272, 322, 8), (54, 322, 8), (42, 260, 30), (64, 176, 40)]
    with c.cut(body, ink, 1.4):
        c.facet([(192, 110), (320, 110), (320, 330), (182, 330), (206, 220)], 0, dark, 120)
        c.facet([(96, 140), (112, 140), (86, 196), (78, 262), (64, 262), (70, 188)], 0, pale)
        c.facet([(20, 306), (300, 306), (300, 330), (20, 330)], 90, rim_)
        for pts in ([(98, 240), (116, 230), (128, 244), (120, 262), (102, 262)], [(222, 286), (236, 282), (240, 296), (226, 300)], [(120, 292), (130, 290), (132, 300), (121, 301)]):
            c.flat(cut(*pts), "#22262e")
        c.flat(cut((102, 256), (120, 258), (124, 262), (120, 262), (102, 262)), "#8a5138")
    with c.cut([(98, 112, 4), (228, 112, 4), (232, 132, 4), (94, 132, 4)], rim_, 0.8):
        c.facet([(98, 112), (180, 112), (178, 117), (97, 117)], 90, "#6d8a92")
    with c.cut([(118, 92, 16), (208, 92, 16), (222, 114, 3), (104, 114, 3)], ink, 0.9):
        c.facet([(172, 80), (240, 80), (240, 120), (166, 120)], 0, dark, 40)
        c.facet([(118, 94), (134, 93), (124, 114), (108, 114)], 0, pale)
    with c.cut([(150, 72, 6), (176, 72, 6), (174, 94, 2), (152, 94, 2)], "#22262e", 0.8):
        c.facet([(152, 73), (160, 73), (159, 88), (154, 88)], 0, "#8a98a0")
    for x in (92, 234):  # lugs
        c.flat(rect(x - 9, 140, x + 9, 160, 3), "#4d5557")
        c.flat(rect(x - 9, 140, x - 2, 160, 3), "#aeb4ad")
    save(c, "chambre-bouilloire", True)


def fish_crate():
    c = Fig(480, 300, 95)
    pine, dark, pale, deep = "#b0905f", "#7d6040", "#d6b985", "#33292a"
    # inside, going back
    c.flat(cut((14, 116), (54, 54), (426, 54), (466, 116), (466, 140), (14, 140)), deep)
    c.flat(cut((54, 54), (426, 54), (430, 102), (50, 102)), dark)
    c.flat(cut((52, 50), (428, 50), (429, 60), (51, 60)), pale)
    c.flat(cut((50, 82), (430, 82), (430, 86), (50, 86)), deep)
    c.flat(cut((8, 118), (46, 50), (58, 54), (26, 122)), pale)
    c.flat(cut((472, 118), (434, 50), (424, 54), (454, 122)), dark)
    c.flat(rect(16, 190, 464, 220), deep)
    # two boards and what is left of a name
    for y0, y1, off in ((112, 200, 0), (206, 301, 3)):
        plank = [(8 + off, y0, 3), (474 - off, y0 + 1, 3), (471, y1, 3), (10, y1, 3)]
        with c.cut(plank, pine, 1.2):
            c.facet([(300 - off * 8, 100), (490, 100), (490, 310), (250 - off * 8, 310)], 0, dark, 210)
            c.facet([(0, y0 - 4), (490, y0 - 4), (490, y0 + 6), (0, y0 + 6)], 90, pale)
            c.facet([(0, y1 - 5), (490, y1 - 5), (490, y1 + 5), (0, y1 + 5)], 90, "#5d4530")
    font = skia.Font(CABIN, 78)
    text = "MALLAIG"
    name = word(text, CABIN, 78, 240, 157)
    c.c.saveLayer(None, None)
    c.flat(name, "#2c4a5c")
    x = name.getBounds().left() - 4
    gone = skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear)
    for letter, w in zip(text, font.getWidths(font.textToGlyphs(text))):  # the bridges of the stencil
        if letter in "AG":
            c.c.drawRect(skia.Rect.MakeXYWH(x + w * 0.5 + 1, 110, 5, 100), gone)
        x += w
    for pts in ([(292, 124), (330, 120), (312, 152)], [(330, 196), (360, 164), (384, 200)], [(96, 190), (136, 176), (150, 200)]):
        c.c.drawPath(cut(*pts), gone)
    c.c.drawPaint(c.crayon(0.74))
    c.c.restore()
    for x in (16, 436):  # corner posts
        with c.cut([(x, 106, 2), (x + 28, 106, 2), (x + 28, 302, 2), (x, 302, 2)], "#c3a26f" if x < 100 else dark, 0.8):
            c.facet([(x + 18, 100), (x + 40, 100), (x + 40, 310), (x + 18, 310)], 0, dark if x < 100 else "#59422f")
        for y in (134, 176, 230, 274):
            c.flat(ellipse(x + 11, y, 3.6, 3.6), "#4a3a34")
            c.facet([(x + 8, y + 3), (x + 14, y + 3), (x + 13, y + 16), (x + 9, y + 16)], 90, "#7a4431", alpha=0.6)
    save(c, "chambre-caisse", True)


# ---- gifts ----
def lamp(lit=False):
    c = Fig(260, 480, 92)
    ink, dark, pale = "#98834a", "#5b4f30", "#cfbb80"
    # wire handle, up
    c.c.drawPath(smooth([(50, 158), (52, 96), (84, 36), (130, 16), (176, 36), (208, 96), (210, 158)], False), stroked(7, "#4d4a42"))
    c.c.drawPath(smooth([(50, 154), (52, 96), (84, 34), (128, 14)], False), stroked(2.4, "#b9b39a"))
    # the two pipes that feed the flame
    for pts, s in (([(104, 112), (62, 122), (44, 158), (42, 330), (72, 386)], -1), ([(156, 112), (198, 122), (216, 158), (218, 330), (188, 386)], 1)):
        c.c.drawPath(carve_line(pts), stroked(17, ink if s < 0 else dark))
        c.c.drawPath(moved(carve_line(pts), -1, -4), stroked(4.6, pale if s < 0 else ink))
    # hood
    with c.cut([(112, 62), (148, 62), (150, 86), (172, 122), (170, 142), (90, 142), (88, 122), (110, 86)], ink, 1.2):
        c.facet([(136, 50), (190, 50), (190, 150), (146, 150)], 0, dark, 60)
        c.facet([(80, 126), (180, 126), (180, 134), (80, 134)], 0, dark)
        c.facet([(112, 60), (120, 60), (112, 122), (98, 122)], 0, pale)
    for x in (116, 128, 140):
        c.flat(rect(x, 70, x + 5, 82, 1), "#2b2a2c")
    # glass
    glass = [(102, 142), (158, 142), (180, 206, 30), (184, 246, 30), (160, 338), (100, 338), (76, 246, 30), (80, 206, 30)]
    with c.cut(glass, "#f4a645" if lit else "#91a8a1", 1.0):
        if lit:
            c.facet([(60, 130), (200, 130), (200, 172), (130, 186), (60, 166)], 90, "#d97a26", 70, 0.9)
            c.facet([(150, 130), (200, 130), (200, 350), (150, 350), (164, 240)], 0, "#dd842d", 60, 0.9)
            c.flat(smooth([(130, 168), (156, 224), (158, 268), (130, 304), (102, 268), (104, 224)]), "#ffcf73")
        else:
            c.facet([(142, 130), (200, 130), (200, 350), (140, 350), (154, 240)], 0, "#54706f", 80)
            c.facet([(60, 130), (200, 130), (200, 178), (128, 160), (60, 186)], 90, "#3b4648", 90, 0.85)  # soot
        c.flat(cut((112, 318), (148, 318), (152, 345), (108, 345)), dark)
        c.flat(cut((118, 318), (124, 318), (120, 345), (112, 345)), pale if not lit else "#ffe2a0")
        c.flat(rect(122, 300, 138, 320, 2), "#3a2f2e")
        if lit:
            c.flat(smooth([(131, 206), (142, 244), (148, 276), (140, 300), (120, 300), (112, 276), (121, 246)]), "#fff3c9")
            c.flat(smooth([(130, 270), (137, 288), (134, 302), (126, 302), (123, 288)]), "#ffb347")
        c.flat(cut((92, 196), (104, 166), (111, 166), (99, 210), (96, 262), (88, 250)), "#fff8e2" if lit else "#e6efe4", 0.9)
        c.flat(cut((96, 276), (100, 272), (106, 306), (101, 306)), "#fff8e2" if lit else "#e6efe4", 0.8)
    # burner, tank
    with c.cut([(94, 334), (166, 334), (176, 362), (84, 362)], ink, 1):
        c.facet([(136, 330), (190, 330), (190, 370), (140, 370)], 0, dark, 50)
        for x in range(100, 166, 11):
            c.flat(ellipse(x, 349, 2.6, 3.4), "#2b2a2c")
        if lit:
            c.facet([(80, 330), (180, 330), (180, 338), (80, 338)], 90, "#ffc566")
    with c.cut([(70, 360), (190, 360), (222, 384, 14), (232, 412), (230, 452), (214, 484), (46, 484), (30, 452), (28, 412), (38, 384, 14)], ink, 1.2):
        c.facet([(20, 408), (240, 408), (240, 416), (20, 416)], 90, dark)
        c.facet([(152, 350), (240, 350), (240, 490), (140, 490), (160, 414)], 0, dark, 110)
        c.facet([(40, 382), (70, 362), (92, 362), (66, 404), (34, 404)], 0, pale, 60)
        c.facet([(42, 420), (54, 420), (58, 462), (48, 462)], 0, pale)
        c.facet([(84, 430), (120, 422), (146, 444), (112, 458), (88, 452)], 40, "#7f7140", 40)  # a dent
        c.facet([(20, 470), (240, 470), (240, 490), (20, 490)], 90, dark, alpha=0.8)
        c.dabs(rect(180, 422, 226, 462), ["#7a9484", "#6b8577"], 5, 7, long=1.4)
        if lit:
            c.facet([(70, 356), (190, 356), (206, 372), (54, 372)], 90, "#f0b45c", 26, 0.8)
    with c.cut([(176, 352), (202, 352), (204, 372), (174, 372)], pale, 0.8):  # where the paraffin goes in
        c.facet([(190, 340), (210, 340), (210, 380), (190, 380)], 0, dark)
    save(c, "cadeau-lampe-allumee" if lit else "cadeau-lampe", True)


def carve_line(pts, r=26):
    """An open line with its corners rounded, like a bent pipe."""
    path = skia.Path().moveTo(*pts[0])
    for a, b, d in zip(pts, pts[1:], pts[2:]):
        ends = [(b[0] + (q[0] - b[0]) * min(r, math.dist(b, q) * 0.45) / math.dist(b, q), b[1] + (q[1] - b[1]) * min(r, math.dist(b, q) * 0.45) / math.dist(b, q)) for q in (a, d)]
        path.lineTo(*ends[0])
        path.quadTo(*b, *ends[1])
    return path.lineTo(*pts[-1])


def carved_figure():
    """Calum's: pine from a roof, one evening, one knife."""
    c = Fig(220, 440, 93)
    pine, dark, pale, deep = "#b58d5c", "#80603f", "#dfbd8b", "#3b2c2a"
    with c.cut([(108, 14, 6), (142, 34), (160, 84), (157, 128), (188, 162, 14), (198, 262), (183, 372), (183, 392, 3), (206, 396, 3), (208, 446), (16, 446), (16, 398, 3), (39, 392, 3), (39, 372), (24, 264), (34, 162, 14), (65, 128), (62, 84), (80, 32)], pine, 1.4):
        # big cuts first: the light side, the far side
        c.facet([(108, 0), (80, 20), (50, 84), (56, 132), (20, 160), (10, 264), (30, 396), (58, 396), (50, 262), (64, 170), (88, 130), (80, 84)], 0, pale)
        c.facet([(108, 0), (180, 20), (240, 160), (240, 400), (146, 400), (152, 270), (150, 170), (138, 132), (144, 90), (134, 54)], 0, dark, 130)
        # the hood, cut deeper than the shoulders
        c.facet([(66, 128), (90, 140), (111, 160), (134, 140), (158, 128), (166, 142), (136, 162), (111, 182), (86, 160), (56, 142)], 90, dark, alpha=0.8)
        # folds of the coat, three strokes of the knife
        c.facet([(74, 262), (86, 268), (84, 396), (64, 396)], 0, dark, alpha=0.75)
        c.facet([(104, 262), (118, 262), (124, 396), (98, 396)], 0, dark, 44)
        c.facet([(118, 262), (130, 268), (142, 396), (124, 396)], 0, pale, alpha=0.85)
        # what the beam was
        c.facet([(0, 390), (220, 390), (220, 401), (0, 401)], 90, deep, alpha=0.75)
        c.facet([(0, 401), (112, 401), (106, 450), (0, 450)], 0, "#cba271")
        c.facet([(158, 401), (220, 401), (220, 450), (152, 450)], 0, dark)
        # sleeves, wide, meeting over the belt
        c.facet([(22, 236), (74, 266), (104, 256), (104, 280), (74, 292), (24, 262)], 90, deep, 44, 0.8)
        c.facet([(200, 236), (150, 266), (118, 256), (118, 280), (150, 292), (200, 262)], 90, deep, 44, 0.8)
        c.facet([(28, 178), (58, 182), (104, 216), (104, 256), (74, 266), (20, 236)], 0, pale)
        c.facet([(46, 204), (90, 228), (104, 256), (74, 266), (20, 236)], 90, "#c99f6b")
        c.facet([(194, 178), (164, 182), (118, 216), (118, 256), (150, 266), (202, 236)], 0, "#94704a")
        c.facet([(176, 204), (132, 228), (118, 256), (150, 266), (202, 236)], 90, "#6f5138")
    with c.cut([(111, 186, 5), (128, 208, 4), (131, 252, 6), (111, 272, 6), (91, 252, 6), (94, 208, 4)], "#e0bd8c", 0.7):  # hands
        c.facet([(112, 170), (150, 180), (150, 280), (112, 280)], 0, "#9c774e")
        c.facet([(110, 186), (113, 186), (113, 274), (110, 274)], 0, deep)
        c.facet([(80, 246), (111, 262), (142, 246), (142, 290), (80, 290)], 90, dark, alpha=0.7)
    with c.cut([(110, 44, 6), (135, 66), (141, 102), (112, 146, 6), (82, 102), (86, 66)], deep, 1):  # the hood, and nobody's face in it
        c.facet([(111, 68), (129, 80), (129, 104), (112, 130), (95, 104), (95, 80)], 90, "#d0a874")
        c.facet([(112, 60), (140, 70), (140, 110), (112, 134)], 0, "#8a6745")
        c.facet([(84, 40), (140, 40), (140, 84), (111, 74), (84, 86)], 90, deep)
    # the split came later, by a stove
    c.flat(cut((136, 442), (142, 392), (138, 344), (143, 300), (146, 344), (150, 392), (147, 442)), deep)
    c.flat(cut((143, 300), (146, 344), (150, 392), (147, 442), (151, 442), (154, 392), (149, 344)), pale, 0.7)
    c.flat(cut((44, 412), (60, 411), (61, 427), (45, 428)), "#241c20")
    c.facet([(45, 428), (61, 427), (58, 446), (50, 446)], 90, "#7a4431", 22, 0.9)
    save(c, "cadeau-figure", True)


def van_keys():
    c = Fig(440, 440, 94)
    cx, cy, r = 218, 114, 76
    steel, dark, pale = "#a9aea8", "#626b6d", "#e3e5da"
    ring = lambda a, b: ellipse(cx, cy, r, r) if b == 360 else skia.Path().addArc(skia.Rect.MakeLTRB(cx - r, cy - r, cx + r, cy + r), a, b)

    def draw_ring(a, b):
        cap = lambda p: (p.setStrokeCap(skia.Paint.kButt_Cap), p)[1]
        c.c.drawPath(ring(a, b), cap(stroked(13, "#4d5557")))
        c.c.drawPath(ring(a, b), cap(stroked(9, "#8d9490")))
        c.c.drawPath(moved(ring(a, b), -1.6, -1.6), cap(stroked(2.6, pale)))

    def item(angle, paint):
        """Threads something on the ring. paint draws it hanging down from its hole."""
        a = math.radians(angle)
        q = rotated(cx + math.cos(a) * r, cy + math.sin(a) * r, angle - 90)
        paint(q, angle - 90)
        draw_ring(angle, 26)

    def eye(q, u, v, size):
        p = q(u, v)
        c.c.drawPath(ellipse(*p, size, size), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))

    def ignition(q, turn):
        with c.cut([q(-10, 78, 2), q(12, 78, 2), q(12, 214, 2), q(0, 232, 3), q(-10, 218, 2)], steel, 0.8):
            c.facet([q(2, 60), q(20, 60), q(20, 240), q(2, 240)], turn, dark)
            c.facet([q(-10, 60), q(-6, 60), q(-6, 240), q(-10, 240)], turn, pale)
        for v, w in ((112, 6), (134, 9), (152, 5), (172, 8), (192, 5)):
            c.c.drawPath(cut(q(14, v - 9), q(12 - w, v), q(14, v + 7)), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))
        with c.cut([q(-28, -18, 12), q(28, -18, 12), q(36, 30, 12), q(24, 84, 8), q(-24, 84, 8), q(-36, 30, 12)], "#2a3440", 1.0):
            c.facet([q(8, -30), q(50, -30), q(50, 100), q(4, 100)], turn, "#171d28", 44)
            c.facet([q(-34, 26), q(-26, -16), q(-20, -16), q(-28, 28), q(-18, 80), q(-24, 80)], turn, "#7e93a0")
            c.flat(cut(q(-13, 34), q(13, 34), q(13, 60), q(-13, 60)), "#c9c2ae")
            c.flat(cut(q(-13, 34), q(-2, 34), q(-13, 48)), "#f1ead6")
        eye(q, 0, 2, 11)

    def shed(q, turn):
        brass, shadow, shine = BRASS
        with c.cut([q(-7, 60, 1), q(8, 60, 1), q(8, 172, 2), q(-7, 172, 2)], brass, 0.8):
            c.facet([q(1, 40), q(20, 40), q(20, 180), q(1, 180)], turn, shadow)
            c.facet([q(-8, 40), q(-4, 40), q(-4, 180), q(-8, 180)], turn, shine)
        with c.cut([q(6, 124, 1), q(28, 124, 1), q(28, 140, 1), q(18, 140, 1), q(18, 148, 1), q(28, 148, 1), q(28, 164, 1), q(6, 164, 1)], shadow, 0.6):
            c.facet([q(0, 120), q(40, 120), q(40, 128), q(0, 128)], turn, brass)
        head = ellipse(*q(0, 22), 32, 30)
        with c.cut(head, brass, 1):
            c.facet([q(6, -20), q(50, -20), q(50, 70), q(6, 70)], turn, shadow, 40)
            c.facet([q(-32, 20), q(-22, -4), q(-14, -4), q(-24, 24), q(-16, 44), q(-24, 44)], turn, shine)
        c.c.drawPath(ellipse(*q(0, 20), 17, 15), skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear))

    def tag(q, turn):
        """Driftwood, painted at one end so that it floats where one can see it."""
        with c.cut([q(-20, -20, 14), q(22, -18, 14), q(30, 60, 20), q(24, 150, 10), q(0, 162, 16), q(-26, 148, 12), q(-29, 60, 20)], "#b99a72", 1.6):
            c.facet([q(6, -40), q(60, -40), q(60, 180), q(2, 180), q(12, 70)], turn, "#87694a", 50)
            c.facet([q(-40, -30), q(-14, -30), q(-20, 60), q(-15, 170), q(-40, 170)], turn, "#d9bf95", 30)
            c.facet([q(-50, 98), q(50, 90), q(50, 180), q(-50, 180)], turn + 90, TEAL)
            c.facet([q(4, 92), q(50, 90), q(50, 180), q(0, 180)], turn, "#1d4650", 40)
            c.facet([q(-3, 30), q(0, 28), q(3, 86), q(1, 88)], turn, "#5d4530")
        eye(q, 0, 0, 10)

    def wool(q, turn):
        """An end of the same wool as the scarf."""
        for u, ink in ((9, "#6b3230"), (-8, BRICK)):
            c.c.drawPath(smooth([q(0, -9), q(u, 6), q(u * 0.8, 30), q(0, 52)], False), stroked(9, ink))
        with c.cut([q(-36, 46, 8), q(37, 44, 8), q(40, 146, 5), q(-38, 150, 5)], BRICK, 1.2):
            c.facet([q(-60, 84), q(60, 82), q(60, 114), q(-60, 116)], turn + 90, "#3f7a82")
            for k in range(-3, 4):
                c.facet([q(k * 12 - 3, 30), q(k * 12 + 1, 30), q(k * 12 + 1, 160), q(k * 12 - 3, 160)], turn, DUSK, alpha=0.42)
            c.facet([q(12, 30), q(60, 30), q(60, 170), q(6, 170)], turn, DUSK, 60, 0.42)
            c.facet([q(-60, 138), q(60, 136), q(60, 170), q(-60, 170)], turn + 90, "#6f3533", alpha=0.6)
        c.c.drawPath(smooth([q(-28, 146), q(-38, 160), q(-24, 170), q(-34, 184)], False), stroked(6, BRICK))

    draw_ring(0, 360)
    item(141, tag)
    item(40, wool)
    item(74, shed)
    item(107, ignition)
    save(c, "chambre-cles", True)


def folded_blanket():
    c = Fig(420, 260, 96)
    lines, x = [], 0
    for ink, w in (*STRIPES[2:], *STRIPES[:3]):
        lines.append((x, x + w, ink))
        x += w
    total = x

    def stripes(path, top, foot, y0, y1, slip=0):
        """The same stripes from (left, right) at the top to (left, right) at the foot."""
        with within(c, path):
            for a, b, ink in lines:
                u, v = (a + slip) / total, (b + slip) / total
                at = lambda t, side: side[0] + (side[1] - side[0]) * t
                c.flat(cut((at(u, top), y0), (at(v, top) + 1, y0), (at(v, foot) + 1, y1), (at(u, foot), y1)), ink)
            for a, b, ink in ((-40, 0, OAT), (total, total + 40, NAVY)):
                u, v = (a + slip) / total, (b + slip) / total
                c.flat(cut((at(u, top), y0), (at(v, top) + 1, y0), (at(v, foot) + 1, y1), (at(u, foot), y1)), ink)

    # three thicknesses, then the end of the cloth turned over them
    for y0, y1, x0, x1, slip in ((194, 264, 10, 408, 7), (136, 200, 20, 414, -9), (82, 142, 8, 402, 0)):
        roll = carve([(x0 + 4, y0, 24), (x1 - 4, y0, 24), (x1 + 2, (y0 + y1) / 2, 20), (x1 - 4, y1, 24), (x0 + 4, y1, 24), (x0 - 2, (y0 + y1) / 2, 20)])
        stripes(roll, (x0, x1), (x0, x1), y0 - 4, y1 + 4, slip)
        with within(c, roll):
            c.facet([(-10, y1 - 26), (200, y1 - 20), (430, y1 - 28), (430, y1 + 8), (-10, y1 + 8)], 90, DUSK, alpha=0.4)
            c.facet([(-10, y1 - 9), (430, y1 - 9), (430, y1 + 8), (-10, y1 + 8)], 90, "#14202b", alpha=0.6)
            c.facet([(-10, y0), (430, y0), (430, y0 + 9), (-10, y0 + 9)], 90, "#fff3d6", alpha=0.3)
            c.facet([(300, y0 - 10), (440, y0 - 10), (440, y1 + 10), (284, y1 + 10)], 0, DUSK, 130, 0.42)
    lid = carve([(50, 28, 10), (366, 26, 10), (406, 90, 12), (404, 100, 6), (8, 102, 6), (6, 92, 12)])
    stripes(lid, (50, 366), (6, 404), 26, 102)
    with within(c, lid):
        c.facet([(286, 0), (440, 0), (440, 120), (320, 120)], 0, DUSK, 120, 0.3)
        c.facet([(60, 26), (170, 24), (120, 110), (10, 110)], 0, "#fff3d6", 100, 0.24)
    for x in np.arange(12, 398, 14):
        ink = next((t for a, b, t in lines if a <= (x - 1) / 398 * total < b), NAVY)
        d, end = c.rng.uniform(-3, 3), 126 + c.rng.uniform(-4, 5)
        c.flat(cut((x, 99), (x + 9.5, 99), (x + 10 + d, end - 2), (x + 1 + d, end)), ink)
        c.flat(cut((x + 9.5, 99), (x + 14, 99), (x + 14 + d, end - 3), (x + 10 + d, end - 3)), "#14202b", 0.35)
    save(c, "cadeau-couverture", True)


def bog_cotton():
    """From Catriona, 10. She has drawn on the tape what one is supposed to see from the shore."""
    c = Fig(260, 440, 97)
    stems = ((44, 100, 104), (76, 62, 114), (118, 36, 124), (152, 74, 134), (184, 34, 142), (210, 108, 152), (104, 104, 122))
    for x, y, foot in stems:
        c.c.drawPath(smooth([(foot + (130 - foot) * 0.9, 424), (foot, 286), ((foot + x) / 2 + (x - 130) * 0.1, (286 + y) / 2), (x, y + 8)], False), stroked(3.8, "#73563c"))
    for (x, y, _), k in zip(stems, (1.0, 1.08, 1.14, 0.98, 1.08, 1.0, 0.94)):
        q = rotated(x, y, (x - 130) * 0.16 + 8)
        at = lambda u, v, *r: q(u * k, v * k, *r)
        with c.cut([at(-2, 10, 4), at(8, -2, 10), at(28, -4, 8), at(47, 12, 2), at(30, 13, 4), at(34, 22, 2), at(14, 19, 6)], "#c2b8a5", 0.8):
            pass
        with c.cut([at(-5, 10, 5), at(-7, -9, 13), at(9, -23, 15), at(28, -18, 14), at(47, 0, 2), at(33, 0, 3), at(37, 9, 2), at(18, 6, 8), at(4, 12, 4)], "#f5efdf", 0.8):
            c.facet([at(20, -30), at(34, -22), at(24, -4), at(8, 14), at(4, 14), at(16, -8)], 0, "#ddd4c0")
        with c.cut([at(-9, 0, 4), at(0, 3, 4), at(4, 14, 4), at(-3, 18, 3), at(-9, 10, 4)], "#6b3f2e", 0.6):
            pass
    glass, dark, pale = "#8fb0a8", "#55787a", "#e6f1e6"
    jar = [(74, 270, 4), (186, 270, 4), (188, 288, 6), (204, 312, 16), (206, 442), (54, 442), (56, 312, 16), (72, 288, 6)]
    with c.cut(jar, glass, 1):
        for _, _, foot in stems:
            c.c.drawPath(smooth([(foot, 276), (130 + (foot - 130) * 0.4, 360), (130 - (foot - 130) * 0.5, 430)], False), stroked(4.4, "#5e6656", 0.85))
        c.facet([(156, 260), (220, 260), (220, 450), (150, 450), (168, 330)], 0, dark, 70, 0.85)
        c.facet([(40, 426), (220, 426), (220, 450), (40, 450)], 90, dark, alpha=0.75)
        c.facet([(66, 312), (78, 306), (76, 430), (66, 430)], 0, pale, alpha=0.9)
        c.facet([(60, 282), (200, 282), (200, 289), (60, 289)], 90, dark, alpha=0.75)
    with c.cut([(70, 262, 4), (190, 262, 4), (190, 278, 4), (70, 278, 4)], "#b7d0c6", 0.8):
        c.facet([(140, 255), (200, 255), (200, 285), (134, 285)], 0, dark, alpha=0.8)
        c.facet([(76, 264), (124, 264), (124, 268), (76, 268)], 0, pale)
    tape = cut((50, 334), (62, 330), (200, 326), (212, 328), (209, 342), (213, 356), (210, 384), (196, 387), (60, 391), (50, 388), (53, 372), (49, 356))
    sheet(c, tape, "#e9dbb2", ((164, 350), (1, 0.1), 46, "#c4b181", 0.85))
    green = "#3f7a4e"
    c.c.drawPath(smooth([(131, 351), (125, 357), (130, 364), (138, 361), (138, 352), (130, 349), (123, 355), (126, 364), (134, 366), (141, 358)], False), stroked(3.6, green))
    for a, b in (((115, 347), (102, 339)), ((114, 366), (101, 374)), ((149, 346), (161, 337)), ((150, 365), (164, 371))):
        c.c.drawPath(smooth([a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1), b], False), stroked(3.6, green))
    save(c, "cadeau-linaigrette", True)


def binoculars():
    """Iain's. They weigh as much as a lobster and see about as far."""
    c = Fig(360, 240, 98)
    black, dark, pale, brass = "#383943", "#20212a", "#7f8790", "#a98d4a"
    leather, belt = "#7a4b33", lambda pts, w=13: (c.c.drawPath(smooth(pts, False), stroked(w, "#4a2d22")), c.c.drawPath(moved(smooth(pts, False), -1.4, -0.6), stroked(w - 4, leather)))
    belt([(92, 96), (48, 104), (18, 150), (16, 204), (52, 230), (120, 226)])
    belt([(268, 96), (296, 98), (314, 114)])
    belt([(334, 188), (326, 220), (286, 232), (230, 226)])
    c.rope([(308, 106), (328, 126), (338, 158), (333, 196)], 10, "#6fa3bd", "#1f3f52")  # from the ferry, with their permission or not
    for x, y, turn in ((311, 111, 40), (334, 189, 100)):
        q = rotated(x, y, turn)
        for dv in (-4, 5):
            c.rope([q(dv, -13), q(dv + 1, 0), q(dv, 13)], 8, "#6fa3bd", "#1f3f52")
        c.c.drawPath(smooth([q(4, 11), q(12, 20), q(8, 28)], False), stroked(4, "#6fa3bd"))
    for s in (-1, 1):
        X = lambda u: 180 + s * u
        # objective, standing on its rim
        with c.cut([(X(34), 140, 4), (X(88), 140, 4), (X(98), 242, 2), (X(26), 242, 2)], black, 0.9):
            c.facet([(X(62) - 2, 130), (X(62) + 60, 130), (X(62) + 70, 250), (X(62) - 8, 250)], 0, dark, 44)
            left = min(X(34), X(88)) + 8
            c.facet([(left, 146), (left + 6, 146), (left + 1, 214), (left - 6, 214)], 0, pale)
        with c.cut([(X(24), 212, 3), (X(100), 212, 3), (X(102), 242, 2), (X(22), 242, 2)], brass, 0.7):
            c.facet([(X(62) + 6, 200), (X(62) + 60, 200), (X(62) + 60, 250), (X(62) + 2, 250)], 0, BRASS[1])
            c.facet([(0, 210), (360, 210), (360, 217), (0, 217)], 90, dark)
            c.facet([(0, 229), (360, 229), (360, 232), (0, 232)], 90, BRASS[1])
            c.facet([(X(62) - 28, 219), (X(62) - 18, 219), (X(62) - 18, 228), (X(62) - 29, 228)], 0, BRASS[2])
        # the box with the prisms
        with c.cut([(X(14), 74, 8), (X(60), 66, 10), (X(94), 84, 14), (X(98), 138, 10), (X(84), 152, 6), (X(18), 152, 6)], black, 1):
            c.facet([(X(54) + 6, 50), (X(54) + 70, 50), (X(54) + 70, 160), (X(54) - 6, 160)], 0, dark, 50)
            c.facet([(X(54) - 46, 78), (X(54), 60), (X(54) + 46, 78), (X(54) + 46, 82), (X(54), 73), (X(54) - 46, 86)], 90, pale)
            c.facet([(0, 142), (360, 142), (360, 146), (0, 146)], 90, "#5b5a52", alpha=0.8)
            edge = X(96)  # paint gone where the hands go
            c.facet([(edge - 9, 92), (edge + 9, 92), (edge + 9, 122), (edge - 6, 116)] if s > 0 else [(edge - 9, 90), (edge + 8, 90), (edge + 6, 112), (edge - 9, 126)], 0, brass)
        c.c.drawPath(ellipse(X(92), 96, 7, 7), stroked(4, brass))
        # eyepiece
        with c.cut([(X(20), 34, 2), (X(50), 34, 2), (X(52), 74, 2), (X(18), 74, 2)], brass, 0.7):
            c.facet([(X(35) + 3, 30), (X(35) + 30, 30), (X(35) + 30, 80), (X(35) + 3, 80)], 0, BRASS[1])
            for y in (50, 58, 66):
                c.facet([(0, y), (360, y), (360, y + 2.6), (0, y + 2.6)], 90, "#4a3b20", alpha=0.7)
        with c.cut([(X(14), 14, 5), (X(56), 14, 5), (X(52), 42, 3), (X(18), 42, 3)], dark, 0.8):
            c.facet([(X(35) - 16, 18), (X(35) - 9, 18), (X(35) - 9, 38), (X(35) - 14, 38)], 0, pale, alpha=0.8)
        c.flat(ellipse(X(35), 15, 20, 5.4), "#4b4d58")
        c.flat(ellipse(X(35), 15.6, 14, 3.4), "#7fa3a8")
    # the hinge between them
    with c.cut([(168, 64, 2), (192, 64, 2), (194, 176, 5), (166, 176, 5)], black, 0.8):
        c.facet([(182, 60), (200, 60), (200, 180), (181, 180)], 0, dark)
        c.facet([(160, 104), (200, 104), (200, 110), (160, 110)], 90, brass)
        c.facet([(160, 138), (200, 138), (200, 144), (160, 144)], 90, brass)
    with c.cut([(163, 46, 3), (197, 46, 3), (197, 68, 3), (163, 68, 3)], brass, 0.7):
        c.facet([(182, 40), (200, 40), (200, 70), (182, 70)], 0, BRASS[1])
        for x in range(166, 196, 6):
            c.facet([(x, 46), (x + 2, 46), (x + 2, 70), (x, 70)], 0, "#4a3b20", alpha=0.6)
    save(c, "cadeau-jumelles", True)


def frame(c, x0, y0, x1, y1, w, ink, dark, pale, off=0.0):
    """Four sticks and four corners that nearly meet."""
    c.flat(cut((x0, y0), (x1, y0 + off), (x1 - w, y0 + w + 1), (x0 + w, y0 + w)), pale)
    c.flat(cut((x0, y0), (x0 + w, y0 + w), (x0 + w, y1 - w), (x0 + off, y1)), ink)
    c.flat(cut((x1, y0 + off), (x1 - off, y1 - off), (x1 - w, y1 - w), (x1 - w, y0 + w)), dark)
    c.flat(cut((x0 + off, y1), (x0 + w, y1 - w), (x1 - w, y1 - w), (x1 - off, y1 - off)), toward(dark, 0.1))
    for a, b in (((x0, y0), (x0 + w, y0 + w)), ((x1, y0 + off), (x1 - w, y0 + w)), ((x0 + off, y1), (x0 + w, y1 - w)), ((x1 - off, y1 - off), (x1 - w, y1 - w))):
        c.c.drawPath(skia.Path().moveTo(*a).lineTo(*b), stroked(2.2, "#2c2422", 0.8))


def effie_seascape():
    """Effie paints with what is left of the boat paint."""
    c = Fig(480, 380, 99)
    pic = rect(38, 38, 442, 342)
    c.flat(rect(20, 20, 460, 360), "#33292a")
    c.flat(pic, "#1f3a55")
    with within(c, pic):
        q = lambda *pts: carve(pts, 5)
        c.flat(q((20, 20), (300, 20), (214, 84), (96, 120), (20, 112)), "#2c4f6c")
        c.flat(q((460, 60), (330, 92), (236, 138), (330, 160), (460, 140)), "#294a64")
        c.plane(pic, (300, 120), (0.2, -1), 110, "#152a40", 0.8)
        c.flat(q((20, 142), (130, 126), (250, 150), (200, 164), (20, 176)), "#3f6a7c")
        # the sea, one thick stroke at a time
        c.flat(q((20, 184), (180, 178), (320, 186), (460, 178), (460, 360), (20, 360)), "#1d4a55")
        for pts, ink in (([(20, 206), (110, 194), (196, 208), (120, 222), (20, 224)], "#2f6f74"), ([(300, 200), (400, 192), (460, 200), (460, 218), (360, 220)], "#2f6f74"), ([(20, 248), (150, 238), (300, 256), (460, 240), (460, 272), (290, 284), (130, 268), (20, 278)], "#163944"), ([(60, 296), (190, 284), (300, 302), (180, 316)], "#2f6f74"), ([(330, 296), (460, 282), (460, 312), (390, 316)], "#2a626a"), ([(20, 322), (200, 330), (460, 322), (460, 360), (20, 360)], "#12303c")):
            c.flat(q(*pts), ink)
        for pts in ([(70, 236), (92, 226), (120, 234), (94, 233)], [(150, 262), (178, 250), (206, 262), (178, 259)], [(352, 246), (380, 234), (412, 246), (380, 243)], [(232, 312), (262, 298), (296, 310), (262, 307)], [(76, 330), (104, 318), (130, 330), (104, 327)], [(388, 284), (410, 275), (432, 284), (410, 282)]):
            c.flat(q(*pts), "#dfe3cf")
        # the rock
        rock = q((132, 240), (150, 214), (172, 210), (186, 176), (202, 180), (212, 142), (238, 138), (250, 164), (268, 158), (284, 192), (306, 196), (322, 216), (352, 222), (372, 240))
        c.flat(rock, "#17171f")
        with within(c, rock):
            for pts in ([(136, 246), (156, 218), (178, 214), (166, 246)], [(186, 246), (192, 184), (204, 188), (216, 148), (228, 146), (214, 200), (218, 246)], [(256, 246), (258, 172), (268, 166), (272, 200), (264, 246)]):
                c.flat(q(*pts), "#3a4656")
        for pts in ([(122, 240), (152, 230), (186, 241), (152, 246)], [(206, 243), (240, 233), (274, 243), (240, 248)], [(300, 240), (340, 229), (384, 240), (340, 246)]):
            c.flat(q(*pts), "#dfe3cf")
        c.flat(carve([(218, 126, 5), (231, 124, 5), (234, 137, 5), (221, 140, 5)]), "#ff9a2e")
        # she started at the top and ran out of blue
        c.flat(q((400, 330), (452, 318), (452, 352), (392, 352)), "#d9cba6")
    frame(c, 8, 9, 472, 372, 34, "#8d7b64", "#6a5a4a", "#b3a083", 2)
    for x, y in ((24, 26), (456, 26), (24, 356), (456, 355)):
        c.flat(ellipse(x, y, 3.4, 3.4), "#3a3030")
    c.flat(cut((8, 190), (17, 196), (22, 232), (13, 244), (9, 240)), "#cdbfa2", 0.8)
    save(c, "cadeau-tableau", True)


def old_photograph():
    """About 1920. Nobody left to say who."""
    c = Fig(400, 320, 100)
    c.flat(rect(20, 20, 380, 300), "#ddceaa")
    pic = rect(56, 52, 344, 268)
    sheet(c, pic, "#c3a883", ((210, 90), (1, 0.4), 170, "#a98d69", 0.6), grain=False)
    sepia, mid, deep, bone = "#5a4030", "#83664b", "#38261f", "#dcc7a0"
    with within(c, pic):
        c.flat(cut((40, 128), (130, 112), (220, 126), (360, 108), (360, 150), (40, 150)), "#a88c69")  # the other side of the bay
        c.flat(rect(40, 144, 360, 180), "#b79c77")
        c.flat(cut((40, 158), (360, 152), (360, 156), (40, 163)), "#d8c39c")
        c.flat(cut((40, 184), (190, 172), (360, 178), (360, 290), (40, 290)), "#9a7d5c")
        c.flat(cut((40, 246), (210, 226), (360, 240), (360, 290), (40, 290)), mid)
        # the boat, pulled up
        hull = carve([(172, 178, 4), (212, 188, 30), (290, 190, 30), (350, 166, 3), (366, 166), (366, 232), (320, 244, 10), (222, 242, 30), (188, 220, 20)])
        c.flat(hull, sepia)
        with within(c, hull):
            c.flat(cut((160, 170), (212, 187), (290, 189), (370, 158), (370, 170), (290, 199), (212, 197), (160, 182)), bone)
            for y in (212, 226):
                c.c.drawPath(smooth([(176, y - 6), (222, y + 2), (300, y + 2), (366, y - 18)], False), stroked(2.4, deep))
            c.flat(cut((262, 150), (380, 150), (380, 260), (240, 260)), deep, 0.55)
        c.flat(cut((236, 118), (241, 118), (243, 190), (237, 190)), deep)  # a mast, and nothing on it

        def person(x, y, k, coat, hat, skirt=False, away=False):
            at = lambda u, v, *r: (x + u * k, y + v * k, *r)
            if skirt:
                c.flat(carve([at(-17, -66, 8), at(17, -66, 8), at(26, 0, 4), at(-26, 0, 4)]), coat)
                c.flat(carve([at(4, -66), at(17, -66, 8), at(26, 0, 4), at(6, 0)], 2), deep, 0.7)
                c.flat(carve([at(-20, -94, 10), at(18, -94, 10), at(24, -56, 6), at(0, -46, 8), at(-24, -56, 6)]), bone)  # a shawl
                c.flat(carve([at(2, -94), at(18, -94, 10), at(24, -56, 6), at(2, -46, 4)], 2), "#a98d69")
            else:
                c.flat(cut(at(-13, -46), at(-1, -46), at(-3, 0), at(-14, 0)), deep)
                c.flat(cut(at(1, -46), at(13, -46), at(15, 0), at(4, 0)), deep)
                c.flat(carve([at(-19, -94, 9), at(19, -94, 9), at(22, -40, 4), at(-22, -40, 4)]), coat)
                c.flat(carve([at(4, -94), at(19, -94, 9), at(22, -40, 4), at(2, -40)], 2), deep, 0.75)
            c.flat(carve([at(-9, -116, 8), at(9, -116, 8), at(8, -94, 7), at(-8, -94, 7)]), "#cdb48c")
            if away:  # he is looking for a sail
                c.flat(carve([at(-10, -116, 4), at(10, -116, 4), at(9, -101, 5), at(-9, -101, 5)]), deep)
                c.flat(cut(at(-1, -92), at(1.4, -92), at(1.4, -40), at(-1, -40)), deep)
                c.flat(carve([at(-17, -86, 6), at(-23, -84, 6), at(-25, -62, 6), at(-6, -54, 3), at(-4, -60, 3), at(-17, -66, 3)]), "#5e4433")
                c.flat(carve([at(17, -86, 6), at(23, -84, 6), at(25, -62, 6), at(6, -54, 3), at(4, -60, 3), at(17, -66, 3)]), "#2c1d19")
                c.flat(carve([at(-7, -61, 3), at(7, -61, 3), at(6, -52, 3), at(-6, -52, 3)]), "#cdb48c")
            else:
                c.flat(cut(at(2, -116), at(10, -116), at(8, -95), at(3, -95)), "#a08560")
            if hat == "cap":
                c.flat(carve([at(-14, -112, 2), at(-9, -123, 7), at(9, -123, 7), at(11, -111, 2)]), deep)
            elif hat == "hat":
                c.flat(carve([at(-18, -108, 2), at(-10, -112, 2), at(-8, -125, 5), at(9, -125, 5), at(11, -112, 2), at(19, -108, 2)]), deep)
            else:
                c.flat(carve([at(-11, -100, 5), at(-11, -120, 8), at(11, -120, 8), at(11, -96, 5), at(6, -108, 8), at(-5, -108, 8)]), sepia)

        person(108, 250, 1.02, "#6f543f", "cap")
        person(158, 254, 0.96, sepia, None, skirt=True)
        person(306, 262, 1.12, "#4b352a", "hat", away=True)
        c.flat(cut((40, 40), (112, 40), (78, 84), (40, 104)), "#ecdcb6", 0.55)  # light got in
    c.c.drawPath(pic, stroked(2, "#7a6246"))
    c.flat(cut((56, 268), (56, 250), (74, 268)), "#efe3c4")
    frame(c, 8, 8, 392, 312, 22, "#5d3f30", "#3d2a24", "#8a6248")
    save(c, "cadeau-photo", True)


# ---- the scarf ----
RAN_OUT = "#b0695a"  # the second brick, the nearest the shop had


def knitting(c, spine, wide, bands, ribs=6):
    """A length of ribbed knitting. spine: its middle line. wide: at each end. bands: (how much of the length, ink), then a fringe."""
    line = skia.PathMeasure(smooth(spine, False), False)
    long = line.getLength()

    def at(t, side):
        p, d = line.getPosTan(long * min(max(t, 0), 1))
        w = np.interp(t, np.linspace(0, 1, len(wide)), wide) / 2
        return p.x() - d.y() * w * side, p.y() + d.x() * w * side

    def patch(t0, t1, a, b, ink, alpha=1.0):
        ts = np.linspace(t0, t1, 12)
        c.flat(cut(*[at(t, a) for t in ts], *[at(t, b) for t in ts[::-1]]), ink, alpha)

    t, edge = 0, sum(n for n, _ in bands)
    last = bands[-1][1]
    for i in range(7):  # fringe first, the knitting covers its knots
        side = -0.88 + i * 0.29
        (x, y), (u, v) = at(1, side), at(0.97, side)
        n = math.dist((x, y), (u, v)) or 1
        dx, dy, r = (x - u) / n, (y - v) / n, c.rng.uniform(17, 23)
        tip = (x + dx * r + c.rng.uniform(-2, 2), y + dy * r)
        c.c.drawPath(skia.Path().moveTo(u, v).lineTo(*tip), stroked(8, last if i < 4 else toward(last, -0.3)))
    for n, ink in bands:
        patch(t / edge, (t + n) / edge + 0.004, -1, 1, ink)
        t += n
    for i in range(ribs):
        s = -1 + 2 * (i + 1) / (ribs + 1)
        patch(0, 1, s - 0.035, s + 0.035, DUSK, 0.42)
    patch(0, 1, 1 - 2 / (ribs + 1), 1, DUSK, 0.3)  # at is mirrored: side 1 is the left of someone walking down
    return at, patch


def hung_scarf():
    c = Fig(220, 520, 101)
    b, t, r = BRICK, TEAL, RAN_OUT
    # the short end behind, then the long one
    at, patch = knitting(c, [(114, 14), (138, 60), (156, 160), (160, 270), (156, 366)], (34, 66, 76, 80, 80), ((38, b), (54, t), (54, b), (54, t), (54, b), (40, t), (16, b)))
    patch(0, 1, -1, 1, DUSK, 0.3)
    at, patch = knitting(c, [(106, 12), (88, 66), (68, 180), (66, 320), (72, 488)], (36, 70, 82, 86, 88), ((44, t), (54, b), (54, t), (54, b), (54, t), (30, b), (26, r), (54, t), (54, r), (30, t), (18, r)))
    body = cut(*[at(k, -1) for k in np.linspace(0, 1, 20)], *[at(k, 1) for k in np.linspace(1, 0, 20)])
    with within(c, body):
        c.plane(body, (88, 260), (1, 0.05), 60, DUSK, 0.5)
        c.facet([(20, 90), (54, 70), (40, 200), (34, 330), (44, 500), (24, 500), (14, 330)], 0, "#fff3d6", alpha=0.14)
    # over the hook
    with c.cut([(88, 16, 12), (112, 6, 14), (134, 18, 12), (142, 48, 10), (116, 58, 16), (84, 50, 10)], t, 1):
        c.facet([(112, 0), (150, 0), (150, 70), (108, 70)], 0, "#1d4650")
        for x in (96, 106, 118, 128):
            c.facet([(x, 0), (x + 3, 0), (112 + (x - 112) * 1.5, 70), (109 + (x - 112) * 1.5, 70)], 0, DUSK, alpha=0.45)
    c.c.drawPath(smooth([(110, 2), (111, 24), (120, 32), (128, 22)], False), stroked(8, BRASS[1]))
    c.c.drawPath(smooth([(109, 2), (110, 22), (119, 30), (127, 20)], False), stroked(4.4, BRASS[2]))
    save(c, "cadeau-echarpe-pendue", True)


def folded_scarf():
    """Four times on itself, the way it comes out of a drawer. The ribs run along it, the bands go across."""
    c = Fig(360, 220, 102)
    b, t, r = BRICK, TEAL, RAN_OUT

    def bands(path, seq, y0, y1, x0, lean=0.0):
        """lean: how much of the way to the middle the far edge has gone."""
        with within(c, path):
            x = x0
            for n, ink in seq:
                far = lambda v: v + (180 - v) * lean
                c.flat(cut((far(x), y0), (far(x + n) + 1, y0), (x + n + 1, y1), (x, y1)), ink)
                x += n

    for y, x0, x1, slip, seq in ((172, 10, 344, -30, ((74, t), (74, b), (74, t), (74, b), (74, t), (74, b))), (130, 18, 352, -8, ((74, b), (74, t), (74, b), (74, t), (74, b)))):
        roll = carve([(x0, y, 22), (x1, y, 22), (x1, y + 52, 24), (x0, y + 52, 24)])
        bands(roll, seq, y, y + 54, x0 + slip)
        with within(c, roll):
            c.facet([(0, y + 24), (360, y + 24), (360, y + 28), (0, y + 28)], 90, DUSK, alpha=0.4)
            c.facet([(0, y + 36), (360, y + 34), (360, y + 60), (0, y + 60)], 90, "#14202b", alpha=0.5)
            c.facet([(232, y - 4), (370, y - 4), (370, y + 60), (214, y + 60)], 0, DUSK, 130, 0.4)
    # the last turn lies on top, and its end does not quite reach
    for i in range(7):
        k = i / 6
        x, y = 292 + 22 * k, 50 + 88 * k
        c.c.drawPath(skia.Path().moveTo(x - 10, y).lineTo(x + 27 + c.rng.uniform(-3, 4), y + c.rng.uniform(-1, 5)), stroked(8, toward(r, -0.12 if i % 2 else -0.3)))
    top = carve([(46, 40, 16), (296, 44, 3), (318, 146, 3), (24, 150, 22), (12, 128, 20), (20, 84, 20)])
    bands(top, ((96, t), (74, b), (74, t), (30, b), (38, r), (30, t)), 40, 150, -20, 0.16)
    with within(c, top):
        for k in (0.17, 0.33, 0.49, 0.65):
            y = 40 + 100 * k
            c.facet([(0, y), (360, y + 2), (360, y + 5 + k * 2), (0, y + 3 + k * 2)], 90, DUSK, alpha=0.4)
        c.facet([(0, 122), (360, 120), (360, 160), (0, 160)], 90, "#14202b", alpha=0.42)
        c.facet([(0, 30), (150, 30), (112, 124), (0, 124)], 0, "#fff3d6", alpha=0.13)
        c.facet([(222, 30), (360, 30), (360, 160), (204, 160)], 0, DUSK, 120, 0.36)
    save(c, "cadeau-echarpe", True)


# ---- two cups ----
def own_cup():
    """Wider than Ishbel's old enamel one, and nobody has dropped it more than once."""
    c = Fig(300, 270, 103)
    c.c.drawPath(carve_line([(222, 118), (276, 112), (280, 168), (246, 206), (206, 214)], 40), stroked(17, "#cdc3a8"))
    c.c.drawPath(moved(carve_line([(222, 118), (276, 112), (280, 168)], 40), -4), stroked(4, "#f4edda"))
    body = cut((22, 84), (240, 84), (232, 176), (206, 244), (188, 268), (74, 268), (56, 244), (30, 176))
    sheet(c, body, "#eee6cf", ((156, 180), (1, 0.18), 88, "#b8ac8d", 0.9))
    with within(c, body):
        c.flat(cut((0, 136), (300, 136), (300, 146), (0, 146)), TEAL)
        c.flat(cut((158, 136), (300, 136), (300, 146), (156, 146)), "#1d4650")
        c.flat(cut((44, 158), (54, 158), (72, 226), (64, 228)), "#fffaf0", 0.9)
        c.flat(rect(0, 260, 300, 270), "#8d8368", 0.7)
    c.flat(ellipse(131, 84, 109, 29), "#27436b")
    inside = ellipse(131, 87, 96, 21)
    c.flat(inside, "#c9bfa2")
    with within(c, inside):
        c.flat(cut((20, 60), (150, 60), (112, 112), (20, 112)), "#a2977a")
        c.flat(ellipse(134, 101, 74, 13), "#7b5236")  # the last of the tea
        c.flat(cut((134, 80), (230, 80), (230, 120), (110, 120)), "#5d3b28", 0.8)
    c.flat(cut((203, 100), (214, 95), (227, 98), (231, 108), (220, 118), (209, 113)), "#33363f")
    c.flat(cut((203, 100), (214, 95), (220, 97), (210, 104)), "#8a5138")
    save(c, "cadeau-tasse", True)


def ishbel_cup():
    """Older than the van."""
    c = Fig(300, 270, 104)
    glaze, dark, pale, clay = "#85552f", "#4f3024", "#c08a4e", "#b99a78"
    c.c.drawPath(carve_line([(206, 112), (262, 104), (272, 158), (246, 196), (206, 200)], 36), stroked(25, dark))
    c.c.drawPath(moved(carve_line([(206, 112), (262, 104), (272, 158), (246, 196), (206, 200)], 36), -2, -3), stroked(15, glaze))
    body = [(48, 66, 6), (212, 66, 6), (222, 120, 40), (232, 186, 40), (214, 236, 14), (196, 274, 2), (64, 274, 2), (46, 236, 14), (28, 186, 40), (38, 120, 40)]
    with c.cut(body, glaze, 1.4):
        c.facet([(148, 50), (260, 50), (260, 290), (150, 290), (166, 180)], 0, dark, 100, 0.95)
        c.facet([(62, 92), (74, 90), (60, 160), (62, 210), (50, 204), (48, 150)], 0, pale)
        # the glaze ran, and stopped where it liked
        c.facet([(0, 60), (260, 60), (260, 100), (206, 104), (190, 126), (172, 104), (120, 108), (106, 138), (90, 106), (0, 102)], 90, "#5e3826", alpha=0.75)
        c.facet([(0, 238), (70, 244), (152, 236), (152, 290), (0, 290)], 90, clay)
        c.facet([(152, 236), (190, 246), (260, 238), (260, 290), (149, 290)], 90, "#836a51")
    c.flat(ellipse(130, 67, 84, 22), "#a2703f")
    inside = ellipse(130, 69, 72, 15)
    c.flat(inside, "#38231d")
    with within(c, inside):
        c.flat(cut((140, 50), (220, 50), (220, 90), (112, 90)), "#5e3826")
    c.flat(cut((84, 81), (87, 82), (93, 112), (86, 136), (98, 160), (95, 182), (94, 160), (82, 136), (88, 112)), "#2a1a18")
    save(c, "cadeau-tasse-ishbel", True)


def end_of_roll():
    """What Murdo had left: the colour of the hill, a white thread for the sheep, an orange one for the twine."""
    c = Fig(300, 230, 104)
    heath, dark, pale = "#6f6a4c", "#474736", "#8f8a66"
    roll = carve([(28, 60, 26), (246, 60, 26), (252, 130, 30), (246, 224, 24), (28, 224, 24), (18, 140, 30)])
    c.flat(roll, heath)
    with within(c, roll):
        for x in range(26, 262, 13):
            c.flat(rect(x, 50, x + 5, 230), dark, 0.32)
        for y in range(66, 226, 13):
            c.flat(rect(0, y, 270, y + 4), pale, 0.28)
        for x, ink in ((84, "#efe6cc"), (172, "#d9793a")):
            c.flat(rect(x, 50, x + 6, 230), ink)
        c.facet([(0, 168), (280, 160), (280, 232), (0, 232)], 90, "#262a24", alpha=0.55)
        c.facet([(0, 60), (280, 60), (280, 82), (0, 86)], 90, "#fff3d6", alpha=0.26)
    end = carve([(226, 60, 30), (276, 60, 30), (288, 142, 40), (276, 224, 30), (226, 224, 30), (214, 142, 40)])
    c.flat(end, dark)
    with within(c, end):
        for r, ink in ((66, pale), (55, dark), (45, heath), (35, "#35362b"), (24, pale), (14, "#241f1c")):
            c.flat(ellipse(251, 142, r * 0.5, r * 1.2), ink)
    # the last hand of it, too short for a scarf
    flap = cut((30, 196), (150, 190), (156, 218), (150, 229), (20, 229), (14, 214))
    c.flat(flap, pale)
    with within(c, flap):
        for x in range(20, 160, 13):
            c.flat(rect(x, 180, x + 5, 230), dark, 0.32)
        c.flat(rect(84, 180, 90, 230), "#efe6cc")
    for x in range(22, 150, 8):
        c.pencil([(x, 222), (x + c.rng.uniform(-2, 2), 229)], heath, 2.4, 0.9)
    save(c, "cadeau-rouleau", True)


def first_proof():
    """Agnes prints it, and there you are on the road: a millimetre and a half, with the coat."""
    c = Fig(300, 390, 105)
    paper, black = "#ece3cb", "#24242c"
    leaf = cut((14, 26), (287, 22), (290, 378), (10, 381))
    c.flat(leaf, paper)
    with within(c, leaf):
        c.facet([(200, 20), (300, 20), (300, 390), (150, 390)], 0, "#cfc3a3", 120, 0.5)
    pic = cut((40, 56), (262, 53), (264, 286), (38, 288))
    c.flat(pic, black)
    with within(c, pic):
        for y in range(62, 132, 9):  # a sky in strokes of the burin
            c.pencil([(36, y), (110, y - 2 + c.rng.uniform(-2, 2)), (266, y + c.rng.uniform(-2, 2))], paper, 1.8 + (132 - y) / 34, 0.95)
        c.flat(ellipse(212, 88, 17, 17), paper)
        c.flat(cut((36, 168), (92, 112), (128, 138), (176, 96), (268, 160), (268, 200), (36, 200)), black)
        for x, y, w in ((86, 124, 26), (170, 108, 34), (112, 146, 18), (204, 128, 30), (150, 136, 14)):
            for k in range(4):
                c.pencil([(x + k * 5, y + k * 6), (x + w + k * 5, y + 16 + k * 7)], paper, 1.7, 0.85)
        c.flat(cut((36, 196), (268, 184), (268, 214), (36, 222)), paper)  # the loch
        for y in (201, 208):
            c.pencil([(60, y), (230, y - 5)], black, 1.6, 0.8)
        road = smooth([(120, 292), (150, 262), (206, 246), (196, 226), (146, 218), (150, 212), (206, 222), (226, 244), (184, 268), (166, 292)])
        c.flat(road, paper)
        for x in range(44, 262, 12):  # heather
            y = 232 + (x * 37) % 46
            c.pencil([(x, y + 9), (x + 3, y)], paper, 1.8, 0.8)
        c.flat(rect(186, 211, 203, 221, 2), black)  # the van
        c.flat(rect(188, 213, 193, 217), paper)
        c.flat(cut((158, 250), (163, 250), (165, 264), (156, 264)), black)  # and you
        c.flat(ellipse(160.5, 247, 2.8, 2.8), black)
    c.pencil([(48, 306), (74, 304)], "#6a5f58", 2.2, 0.9)
    c.c.drawPath(word("1/1", HAND, 30, 62, 312, -2), skia.Paint(AntiAlias=True, Color=skia.Color(90, 80, 78)))
    c.c.drawPath(word("Agnes", HAND, 36, 226, 312, -3), skia.Paint(AntiAlias=True, Color=skia.Color(90, 80, 78)))
    c.flat(ellipse(116, 350, 15, 13), "#a77a4c", 0.35)  # her tea
    for x in (96, 206):  # it is drying
        c.flat(rect(x, 6, x + 14, 52, 2), "#d8b988")
        c.flat(rect(x + 8, 6, x + 14, 52, 2), "#a9834f")
        c.flat(rect(x - 1, 24, x + 15, 29), "#7d827e")
    save(c, "cadeau-epreuve", True)


def parcel():
    """Hector's. Biscuits, whatever it says."""
    c = Fig(330, 250, 106)
    kraft, dark, pale = "#b08a58", "#7d5c39", "#cfae7b"
    lid = cut((44, 44), (276, 40), (316, 84), (14, 90))
    front = cut((14, 88), (316, 83), (308, 246), (22, 248))
    c.flat(front, kraft)
    c.flat(lid, pale)
    with within(c, front):
        c.facet([(210, 70), (330, 70), (330, 260), (180, 260)], 0, dark, 130, 0.7)
        c.facet([(0, 226), (330, 222), (330, 260), (0, 260)], 90, dark, alpha=0.5)
    c.flat(cut((14, 88), (316, 83), (316, 89), (14, 94)), dark, 0.6)
    for pts in ([(158, 42), (164, 88), (163, 247)], [(16, 168), (166, 164), (313, 163)]):
        c.rope(pts, 7, "#e2d4b0", "#6b5740")
    for pts in ([(163, 64), (138, 38), (120, 50), (160, 66)], [(163, 64), (190, 34), (208, 48), (166, 66)], [(163, 66), (150, 84), (142, 104)], [(163, 66), (180, 82), (190, 98)]):
        c.c.drawPath(smooth(pts, False), stroked(5.4, "#6b5740"))
        c.c.drawPath(moved(smooth(pts, False), -1), stroked(3.4, "#e2d4b0"))
    tag = turned(cut((30, 106), (150, 103), (152, 154), (32, 157)), -2, 90, 130)
    c.flat(tag, "#efe6cc")
    ink = skia.Paint(AntiAlias=True, Color=skia.Color(38, 48, 74), Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=0.8)
    c.c.drawPath(word("pièces", HAND, 34, 90, 120, -3), ink)
    c.c.drawPath(word("détachées", HAND, 34, 91, 141, -3), ink)
    c.flat(ellipse(262, 196, 20, 13), "#8a6a40", 0.8)  # butter
    save(c, "cadeau-colis", True)


def ferry_poster():
    """Iain's summer poster. The rock is the one Effie paints, but she never put anybody on it."""
    c = Fig(300, 410, 107)
    paper, night, deep, sea, flame = "#e6d9b4", "#1f3d50", "#16303a", "#2b6268", "#ff9a2e"
    leaf = cut((12, 16), (288, 12), (291, 398), (9, 401))
    c.flat(leaf, paper)
    pic = cut((26, 30), (274, 27), (276, 300), (25, 302))
    c.flat(pic, night)
    with within(c, pic):
        c.flat(carve([(20, 20), (280, 20), (280, 96), (190, 74), (104, 104), (20, 84)], 8), "#2f5a6b")
        for r, ink in ((92, "#355a60"), (66, "#5d6a58"), (42, "#a3804a")):  # what a lantern does to fog
            c.flat(ellipse(182, 134, r, r), ink, 0.75)
        c.flat(cut((20, 226), (280, 218), (280, 310), (20, 310)), sea)
        for pts in ([(20, 250), (120, 240), (280, 252), (280, 268), (110, 260), (20, 270)], [(20, 286), (160, 276), (280, 288), (280, 310), (20, 310)]):
            c.flat(carve(pts, 6), deep, 0.7)
        rock = carve([(66, 244), (84, 212), (104, 208), (118, 178), (134, 182), (142, 160), (176, 158), (188, 184), (204, 180), (222, 212), (240, 218), (256, 242)], 4)
        c.flat(rock, "#14161e")
        with within(c, rock):
            for pts in ([(72, 250), (92, 216), (108, 214), (100, 250)], [(120, 250), (126, 186), (138, 188), (146, 166), (156, 166), (146, 250)], [(196, 250), (196, 190), (206, 186), (214, 250)]):
                c.flat(carve(pts, 3), "#3a4656")
        # the Lady: a shawl, a skirt the wind takes, one arm out
        c.flat(carve([(134, 160), (142, 112), (150, 104), (160, 110), (166, 160), (150, 163)], 5), BONE)
        c.flat(carve([(134, 160), (120, 158), (138, 134)], 3), BONE)
        c.flat(carve([(138, 124), (142, 94), (150, 82), (160, 90), (163, 122), (150, 130)], 7), "#a8483a")
        c.flat(carve([(154, 100), (180, 108), (181, 114), (156, 114)], 3), "#a8483a")
        c.flat(ellipse(153, 90, 6, 7), "#e8cfa8")
        c.flat(rect(180, 112, 183, 124), "#14161e")
        c.flat(carve([(174, 122), (190, 122), (192, 144), (172, 144)], 3), "#14161e")
        c.flat(rect(176, 126, 188, 141, 2), flame)
        c.flat(ellipse(182, 133, 3.4, 5.4), "#ffe7a6")
        for x, y in ((74, 258), (228, 256), (150, 268), (52, 292), (204, 294)):
            c.flat(carve([(x - 20, y), (x, y - 5), (x + 21, y), (x, y + 2)], 3), "#dfe3cf")
        # Seònaid II, full of people who have paid
        c.flat(carve([(36, 270), (100, 268), (92, 288), (44, 288)], 4), CORAL)
        c.flat(cut((36, 270), (100, 268), (99, 273), (37, 275)), BONE)
        for x in (48, 58, 67, 77, 87):
            c.flat(ellipse(x, 263 + (x % 3), 4, 4.6), "#e8cfa8" if x % 2 else "#d9b98c")
            c.flat(rect(x - 4, 266 + (x % 3), x + 4, 271), (TEAL, MOSS, BRICK)[x % 3])
    ink = lambda k: skia.Paint(AntiAlias=True, Color=skia.Color(38, 48, 74), Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=k)
    c.c.drawPath(word("La Dame à la lanterne", CABIN, 25, 150, 326), ink(0.2))
    c.c.drawPath(word("Tour du rocher au couchant", CABIN, 16, 150, 352), ink(0))
    c.c.drawPath(word("tous les soirs, selon", HAND, 32, 136, 379, -2), skia.Paint(AntiAlias=True, Color=skia.Color(168, 60, 48), Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=0.8))
    with within(c, leaf):  # a summer in a window: folded in four, and paler on one side
        c.flat(rect(148, 0, 150, 410), "#fff6dc", 0.3)
        c.flat(rect(0, 205, 300, 207), "#fff6dc", 0.3)
        c.flat(rect(150, 0, 153, 410), "#3a3030", 0.12)
        c.facet([(212, 0), (300, 0), (300, 410), (170, 410)], 0, "#fff0c8", 110, 0.16)
    for x, y in ((24, 22), (277, 20), (22, 391), (279, 389)):
        c.flat(ellipse(x, y, 4.6, 4.6), BRASS[1])
        c.flat(ellipse(x - 1, y - 1, 3, 3), BRASS[2])
    save(c, "cadeau-affiche", True)


def baler_twine():
    """Calum's. The orange one, that ties up half the island. Few strands and thick ones, or on a shelf it is a fruit."""
    c = Fig(320, 220, 108)
    ink, dark, pale = "#c96f39", "#6f3524", "#efaf72"
    c.rope([(186, 196), (222, 206), (262, 200), (292, 178), (304, 190), (286, 211), (240, 214)], 11, ink, dark)  # the loose end
    ball = carve([(58, 34, 40), (134, 16, 50), (196, 44, 44), (218, 112, 50), (196, 186, 44), (128, 218, 60), (52, 204, 40), (12, 142, 50), (22, 72, 40)])
    strand = lambda y, sag: smooth([(-20, y + sag), (56, y + sag * 0.25), (116, y), (176, y + sag * 0.25), (252, y + sag)], False)

    def wound(shape, turn, y, gap, sag):
        """One way of winding, strand by strand, with the dark between them."""
        c.flat(shape, ink)
        with within(c, shape):
            for i in range(-10, 11):
                line = strand(y + i * gap, sag(i))
                c.c.drawPath(turned(line, turn, 116, 118), stroked(gap * 0.36, dark, 0.92))
                c.c.drawPath(turned(moved(line, -gap * 0.42), turn, 116, 118), stroked(gap * 0.22, pale, 0.85))

    wound(ball, 62, 118, 15, lambda i: i * 3)
    with within(c, ball):
        wound(turned(carve([(-20, 78, 30), (116, 62, 60), (252, 78, 30), (252, 156, 30), (116, 146, 60), (-20, 160, 30)]), -26, 116, 118), -26, 108, 15, lambda i: 14)
        c.facet([(158, 0), (240, 0), (240, 230), (112, 230), (182, 140)], 0, "#4a2622", 90, 0.5)
        c.facet([(0, 184), (230, 176), (230, 230), (0, 230)], 90, "#4a2622", alpha=0.45)
    save(c, "cadeau-ficelle", True)


ART = {"chambre-mur-comptoir": wall_counter, "chambre-mur-livres": wall_books, "chambre-drap": ishbel_blanket, "chambre-couverture": una_blanket,
       "cadeau-lampe": lamp, "cadeau-lampe-allumee": lambda: lamp(True), "cadeau-figure": carved_figure, "chambre-cles": van_keys,
       "chambre-plafond": ceiling, "chambre-rideau": drawn_curtain, "chambre-tiroirs": drawers, "chambre-comptoir": counter_top, "chambre-oreiller": pillow, "chambre-livres-1": lambda: cluster(1), "chambre-livres-2": lambda: cluster(2),
       "chambre-livres-3": lambda: cluster(3), "chambre-pile": pile, "chambre-bouilloire": kettle, "chambre-caisse": fish_crate,
       "cadeau-couverture": folded_blanket, "cadeau-linaigrette": bog_cotton, "cadeau-jumelles": binoculars, "cadeau-tableau": effie_seascape, "cadeau-photo": old_photograph,
       "cadeau-echarpe": folded_scarf, "cadeau-echarpe-pendue": hung_scarf, "cadeau-tasse": own_cup, "cadeau-rouleau": end_of_roll, "cadeau-epreuve": first_proof, "cadeau-colis": parcel, "cadeau-affiche": ferry_poster, "cadeau-ficelle": baler_twine,
       "chambre-rayon-mer": shelf_label("la mer", -2), "chambre-rayon-crimes": shelf_label("crimes", 1.5), "chambre-rayon-tricot": shelf_label("tricot", -1), "cadeau-tasse-ishbel": ishbel_cup}

if __name__ == "__main__":
    for name in sys.argv[1:] or ART:
        ART[name]()
