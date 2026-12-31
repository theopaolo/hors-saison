"""The Lossay library van, the post van, Rhona's old Hillman, and everything Ishbel keeps on the dashboard.

    uv run -q --with skia-python --with numpy --with scipy --with pillow --with fonttools --with brotli tools/draw/van.py [name ...]

Writes src/art/van-*.webp. Panels are painted as flat elevations in metres, src/vehicle/shell.js wraps them on the body.
"""
import math
import os
import sys
import tempfile
from contextlib import contextmanager

import numpy as np
import skia
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from scipy.ndimage import gaussian_filter

from air import bleed
import brush
from brush import ellipse, rgb, smooth, toward
from figure import carve

ROOT = os.path.join(os.path.dirname(__file__), "../../src/")
CREAM, GREEN, RUBBER = "#e6dcc0", "#2b5a57", "#2a2a33"
CREAMS, GREENS = ["#efe7d0", "#d9ccab", "#dcd3bd", "#e9dcb8"], ["#24494b", "#346a62", "#1f4146", "#3b6f63"]
RUST = ["#7a4431", "#8a5138", "#5d3529"]
BOOKS = ["#7d3b34", "#2f5561", "#8a7440", "#41553c", "#a3917a", "#2c3f5a", "#b5a98c", "#5f2f35", "#37474f", "#96603f", "#6c7f7a", "#c9bd9e"]


class Canvas(brush.Canvas):
    def _mask(self, path, feather, angle=0, drop=0.0):
        """Metal, enamel and card: the edge does not wander."""
        s = skia.Surface(self.w, self.h)
        s.getCanvas().drawPath(path, skia.Paint(AntiAlias=True, Color=skia.ColorWHITE))
        return s.makeImageSnapshot()


def typeface(file, wght=None):
    font = TTFont(ROOT + "fonts/" + file)
    if wght:
        font = instancer.instantiateVariableFont(font, {"wght": wght})
    font.flavor = None
    path = os.path.join(tempfile.mkdtemp(), "f.ttf")
    font.save(path)
    return skia.Typeface.MakeFromFile(path)


CABIN, HAND = typeface("cabin.woff2", 700), typeface("reenie-beanie.woff2")


def rect(x0, y0, x1, y1, r=0):
    return skia.Path().addRoundRect(skia.Rect.MakeLTRB(min(x0, x1), min(y0, y1), max(x0, x1), max(y0, y1)), r, r)


def turned(path, deg, cx, cy):
    out = skia.Path(path)
    out.transform(skia.Matrix().setRotate(deg, cx, cy))
    return out


def word(text, face, size, cx, cy, deg=0):
    font = skia.Font(face, size)
    path, x = skia.Path(), 0.0
    glyphs = font.textToGlyphs(text)
    for g, adv in zip(glyphs, font.getWidths(glyphs)):
        p = font.getPath(g)
        if p:
            path.addPath(p, x, 0)
        x += adv
    b = path.getBounds()
    path.offset(cx - b.centerX(), cy - b.centerY())
    return turned(path, deg, cx, cy)


def hole(c, path):
    """Nearly transparent rather than empty: the dark left in the hole keeps its rim dark when the picture is shrunk."""
    c.c.drawPath(path, skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kSrc, Color=skia.Color(30, 32, 40, 14)))


def rim(c, path, width, color):
    """A bead of rubber or steel all round a shape, with a thin light on its upper edge."""
    c.c.drawPath(path, stroked(width, color))
    c.c.drawPath(moved(path, -width * 0.3), stroked(max(1.4, width * 0.16), toward(color, 0.45), 0.7))


def moved(path, dy, dx=0):
    out = skia.Path(path)
    out.offset(dx, dy)
    return out


def stroked(width, color, alpha=1.0):
    p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=width, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
    p.setColor4f(skia.Color4f(*rgb(color), alpha))
    return p


def joint(c, path, color="#2c3a3c", pale="#fff4d8"):
    """Where two sheets of metal meet: a dark line, and the light on the edge next to it."""
    c.c.drawPath(moved(path, 2.4), stroked(1.6, pale, 0.45))
    c.c.drawPath(path, stroked(2.8, color, 0.9))


def sheet(c, path, color, *cuts, grain=True):
    """A big calm panel. cuts: (at, way, reach, ink, how strong), one crisp edge each.
    grain False: the wall is so close to the eye that specks would be spots, so the cut fades evenly."""
    path = path if isinstance(path, skia.Path) else smooth(path)
    c.flat(path, color)
    for (x, y), (dx, dy), reach, ink, strong in cuts:
        if grain:
            c.plane(path, (x, y), (dx, dy), reach, ink, strong)
            continue
        k = reach / math.hypot(dx, dy)
        tone = lambda a: skia.Color4f(*rgb(ink), a).toColor()
        fade = skia.GradientShader.MakeLinear([(x, y), (x + dx * k, y + dy * k)], [tone(0), tone(strong), tone(strong * 0.35), tone(0)], [0, 1.2 / reach, 0.5, 1])
        c.c.drawPath(path, skia.Paint(AntiAlias=True, Shader=fade))


def cut(*pts):
    """Straight snips from point to point."""
    return skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], True)


def window(c, h, width=10):
    """A hole in the painting with rubber round it. The glass goes on another sheet, see glass()."""
    hole(c, h)
    rim(c, h, width, RUBBER)
    c.panes = [*getattr(c, "panes", []), h]


def glow(c, cx, cy, r, color, alpha):
    a = [int(color[i:i + 2], 16) for i in (1, 3, 5)]
    shader = skia.GradientShader.MakeRadial((cx, cy), r, [skia.Color(*a, int(255 * alpha)), skia.Color(*a, int(90 * alpha)), skia.Color(*a, 0)], [0, 0.4, 1])
    c.c.drawPaint(skia.Paint(Shader=shader, BlendMode=skia.BlendMode.kSrcATop))


def soften(px):
    """Blurs only the edge of the cut-out. The game cuts where alpha is a half, and out of a soft edge it gets a smooth line however close the eye is."""
    rgba = bleed(px.astype(np.float32) / 255)
    rgba[..., 3] = gaussian_filter(rgba[..., 3], 1.7, mode="nearest")
    return np.ascontiguousarray((rgba * 255).round().astype(np.uint8))


def save(c, name, cut=False):
    px = np.array(c.surface.makeImageSnapshot().convert(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType))
    skia.Image.fromarray(soften(px) if cut else px, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType).save(f"{ROOT}art/{name}.webp", skia.kWEBP, 92)


# ---- body panels. One sheet: right side, left side, back, front, top ----
PX = 208
SIDE, WIDE = 1040, 458
TOP, WAIST = 2.85, 1.43
AXLES = (-1.5, 1.36)


def cell(w, seed, green=True):
    """Two coats of paint, kept clean: big cuts, and an edge of light where the metal turns."""
    c = Canvas(w, 512, seed)
    whole = rect(-30, -30, w + 30, 540)
    y = (TOP - WAIST) * PX
    if not green:
        sheet(c, whole, CREAM, ((w * 0.62, 260), (1, 0.2), w * 0.3, "#cdbf98", 0.7), ((w * 0.3, 0), (0.1, 1), 200, "#f6eed8", 0.8))
        return c
    sheet(c, whole, CREAM, ((w * 0.66, 200), (1, 0.42), w * 0.42, "#cbbd96", 0.75), ((w * 0.34, 200), (-1, 0.5), w * 0.3, "#dccfa9", 0.7), ((w / 2, y), (0.01, -1), 60, "#cbbd96", 0.5))
    c.flat(rect(-30, -30, w + 30, (TOP - 2.62) * PX), "#b9b39c")
    c.flat(rect(-30, (TOP - 2.62) * PX, w + 30, (TOP - 2.595) * PX), "#fff8e4")  # the shoulder catches the light
    coat = rect(-30, y, w + 30, 560)
    sheet(c, coat, GREEN, ((w * 0.58, y), (1, 0.7), w * 0.4, "#1f4649", 0.85), ((w * 0.2, y), (-1, 0.5), w * 0.3, "#234e4e", 0.8), ((w / 2, y + 18), (0.01, 1), 62, "#4f8a7e", 0.6))
    c.flat(rect(-30, y - 3, w + 30, y + 5), "#1f4144")
    c.flat(rect(-30, y + 10, w + 30, y + 15), "#efe6c9")
    c.plane(coat, (w / 2, 520), (0, -1), 150, "#5a4c3c", 0.75)  # a winter of roads
    return c


def side(right, seed):
    c = cell(SIDE, seed)
    X = (lambda z: (2.5 - z) * PX) if right else (lambda z: (z + 2.5) * PX)
    Y = lambda y: (TOP - y) * PX
    line = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], False)
    # doors and joints
    joint(c, rect(X(-1.42), Y(2.36), X(-0.52), Y(0.62), 12))
    for z in (-0.44, 1.02 if right else 0.52):
        c.c.drawPath(line((X(z), Y(2.56)), (X(z), Y(0.5))), stroked(1.8, "#4a4a45", 0.5))
    handle = lambda z: (c.flat(rect(X(z), Y(1.29), X(z + 0.12), Y(1.25), 4), "#8d897c"), c.flat(rect(X(z), Y(1.29), X(z + 0.12), Y(1.275), 3), "#efe9d8"))
    handle(-0.72)
    panes = [rect(X(-1.36), Y(2.22), X(-0.58), Y(1.5), 26)]
    if right:
        panes.append(rect(X(1.5), Y(2.2), X(2.14), Y(1.62), 22))
        c.flat(word("Lossay", CABIN, 104, X(0.5) + 4, Y(2.1) + 4), "#b7a67c")
        c.flat(word("Lossay", CABIN, 104, X(0.5), Y(2.1)), "#26504f")
        c.flat(word("Mobile Library", CABIN, 53, X(0.5) + 2, Y(1.69) + 2), "#b7a67c")
        c.flat(word("Mobile Library", CABIN, 53, X(0.5), Y(1.69)), "#7a3a35")
        c.flat(smooth([(X(1.22), Y(1.86)), (X(0.5), Y(1.882)), (X(-0.22), Y(1.862)), (X(0.5), Y(1.862))]), "#26504f")
        # a book, open like a gull
        bx, by = X(0.5), Y(1.1)
        for s in (-1, 1):
            wing = [(bx, by + 8), (bx + s * 34, by - 12), (bx + s * 70, by - 4), (bx + s * 66, by + 26), (bx + s * 34, by + 18), (bx, by + 36)]
            sheet(c, wing, "#e6dcb9", ((bx + s * 30, by), (1, 0.3), 60, "#b9ae8a", 0.7))
        c.c.drawPath(smooth([(bx - 84, by + 46), (bx - 40, by + 38), (bx, by + 47), (bx + 40, by + 38), (bx + 84, by + 46)], False), stroked(4, "#8fb0a2"))
    else:
        joint(c, rect(X(-0.32), Y(2.44), X(0.42), Y(0.6), 12))
        panes.append(rect(X(-0.2), Y(2.24), X(0.3), Y(1.6), 22))
        handle(0.24)
        for t, s, y, col in (("Lossay", 96, 2.13, "#26504f"), ("Mobile Library", 51, 1.71, "#7a3a35")):
            c.flat(word(t, CABIN, s, X(1.42) + 3, Y(y) + 3), "#b7a67c")
            c.flat(word(t, CABIN, s, X(1.42), Y(y)), col)
        c.flat(word("frappez, puis entrez", HAND, 44, X(0.05), Y(1.12), -3), "#d9cfae")
    for a in AXLES:
        arch = ellipse(X(a), Y(0.44), 104, 104)
        c.c.drawPath(ellipse(X(a), Y(0.44), 113, 113), stroked(3, "#6fa597", 0.8))  # the lip of the arch
        c.c.drawPath(ellipse(X(a), Y(0.44), 108, 108), stroked(9, "#1c3438"))
        for t in c.rng.uniform(0.1, math.pi - 0.1, 5):
            c.dabs(ellipse(X(a) + 114 * math.cos(t), Y(0.44) - 114 * math.sin(t), 7, 5), RUST, 2, 7, long=1.4)
        hole(c, arch)
    for h in panes:
        window(c, h, 9)
        c.dabs(rect(h.getBounds().left() + 20, h.getBounds().bottom() + 6, h.getBounds().right() - 20, h.getBounds().bottom() + 12), RUST, 2, 5, long=1.6)
    return c


BACK_WINDOWS = [(-0.84, 2.3, -0.1, 1.52), (0.1, 2.3, 0.84, 1.52)]


def back():
    c = cell(WIDE, 7)
    X, Y = lambda x: (x + 1.1) * PX, lambda y: (TOP - y) * PX
    c.flat(word("Lossay Library", CABIN, 39, X(0) + 2, Y(2.48) + 2), "#b7a67c")
    c.flat(word("Lossay Library", CABIN, 39, X(0), Y(2.48)), "#26504f")
    joint(c, rect(X(-0.96), Y(2.39), X(0.96), Y(0.58), 14))
    c.flat(rect(X(-0.013), Y(2.39), X(0.013), Y(0.58)), "#1b3236")
    c.flat(rect(X(0.013), Y(2.39), X(0.021), Y(0.58)), "#efe6c9", 0.5)
    for s in (-1, 1):
        for y in (2.2, 1.35, 0.78):
            c.flat(rect(X(s * 0.97), Y(y + 0.05), X(s * 0.87), Y(y - 0.05), 4), "#7d7f70")
            c.flat(rect(X(s * 0.97), Y(y + 0.05), X(s * 0.87), Y(y + 0.02), 3), "#c9c7b3")
    c.flat(rect(X(0.05), Y(1.34), X(0.1), Y(1.12), 5), "#c9c2ae")
    c.c.drawPath(smooth([(X(0.075), Y(1.31)), (X(0.17), Y(1.25))], False), stroked(7, "#d6d0bd"))
    foot = rect(-20, Y(1.38), WIDE + 20, 530)
    c.plane(foot, (229, 540), (0.04, -1), 210, "#7f8570", 0.6)  # road dust, thicker towards the bumper
    # somebody drew a sheep in the dust
    sx, sy = X(-0.5), Y(1.03)
    cloud = [(sx + (40 + 5 * math.sin(k * 2.9)) * math.cos(k * math.tau / 11), sy + (24 + 4 * math.cos(k * 3.7)) * math.sin(k * math.tau / 11)) for k in range(11)]
    pale = "#b3bba4"
    c.pencil(cloud, pale, 4, 0.9, closed=True)
    c.pencil([(sx + 36, sy - 14), (sx + 60, sy - 17), (sx + 64, sy + 2), (sx + 44, sy + 6)], pale, 4, 0.9)
    for dx in (-22, -12, 12, 22):
        c.pencil([(sx + dx, sy + 24), (sx + dx - 1, sy + 34), (sx + dx, sy + 45)], pale, 3.6, 0.9)
    # plate, Stornoway registration
    c.flat(rect(X(0.24), Y(0.98), X(0.84), Y(0.82), 4), "#17191d")
    c.flat(word("BJS 284K", CABIN, 27, X(0.54), Y(0.9)), "#dcd6c4")
    for x0, y0, x1, y1 in BACK_WINDOWS:
        window(c, rect(X(x0), Y(y0), X(x1), Y(y1), 26))
    return c


def front():
    c = cell(WIDE, 9)
    X, Y = lambda x: (1.1 - x) * PX, lambda y: (TOP - y) * PX
    board = rect(X(-0.72), Y(2.6), X(0.72), Y(2.34), 8)
    sheet(c, board, "#26504f", ((X(-0.2), Y(2.5)), (1, 0.5), 160, "#1b3d40", 0.8))
    c.flat(word("Lossay", CABIN, 46, X(0), Y(2.47)), "#e6dcc0")
    c.flat(rect(X(-0.46), Y(1.15), X(0.46), Y(0.82), 26), "#17262b")
    for k in range(6):
        c.flat(rect(X(-0.42), Y(1.12 - k * 0.05), X(0.42), Y(1.1 - k * 0.05), 2), "#8f9488")
        c.flat(rect(X(-0.42), Y(1.12 - k * 0.05), X(0.42), Y(1.113 - k * 0.05), 1), "#e4e4d4")
    c.flat(rect(X(-0.3), Y(0.77), X(0.3), Y(0.62), 4), "#17191d")
    c.flat(word("BJS 284K", CABIN, 26, X(0), Y(0.695)), "#dcd6c4")
    h = rect(X(-0.93), Y(2.24), X(0.93), Y(1.47), 34)
    window(c, h)
    c.flat(rect(X(-0.03), Y(2.26), X(0.03), Y(1.45)), "#d9ccab")
    c.flat(rect(X(0.012), Y(2.26), X(0.03), Y(1.45)), "#fff6dd")
    return c


def top():
    c = cell(SIDE, 11, green=False)
    X = lambda z: (z + 2.5) * PX
    bonnet = rect(-20, -20, X(-1.78), 530)
    sheet(c, bonnet, GREEN, ((60, 256), (-1, 0.1), 90, "#4f8a7e", 0.8), ((90, 330), (0.3, 1), 160, "#1f4649", 0.8))
    c.dabs(rect(X(-1.2), 20, SIDE, 480), ["#b3ad8c", "#a7a884"], 22, 13, long=1.5)  # lichen, gulls
    return c


def glass(cells, name="van-verre", bright=1, mirrored=None):
    """The sky in every pane, on a sheet of its own at half the size: one wide cut and a narrow one, thin elsewhere.
    mirrored: the cell where the wide one goes to the right, or it would hide whoever sits there."""
    out, x0 = Canvas(sum(c.w for c in cells) // 2, 256, 5), 0
    out.c.scale(0.5, 0.5)
    for i, c in enumerate(cells):
        for h in getattr(c, "panes", []):
            b, over = h.getBounds(), i == mirrored
            w, t = b.width(), b.height()
            q = lambda *pts: skia.Path().addPoly([skia.Point(x0 + b.left() + (1 - x if over else x) * w, b.top() + y * t) for x, y in pts], True)
            out.c.save()
            out.c.clipPath(moved(h, 0, x0), skia.ClipOp.kIntersect, True)
            out.flat(q((0, 0), (1, 0), (1, 1), (0, 1)), "#ffffff", 0.1)
            out.flat(q((-0.1, 0.75), (0.42, -0.1), (0.72, -0.1), (0.05, 1.1), (-0.1, 1.1)), "#ffffff", 0.34 * bright)
            out.flat(q((0.2, 1.1), (0.86, -0.1), (0.94, -0.1), (0.3, 1.1)), "#ffffff", 0.24 * bright)
            out.c.restore()
        x0 += c.w
    save(out, name)


def body():
    cells = [side(True, 3), side(False, 4), back(), front(), top()]
    img = soften(np.hstack([c.pixels() for c in cells]))
    skia.Image.fromarray(img, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType).save(ROOT + "art/van-caisse.webp", skia.kWEBP, 90)
    glass(cells)


# ---- inside, seen through the back windows ----
def spines(c, x0, x1, y, height, tilt=0.12):
    """A row of books standing on y, with gaps and one that leans."""
    x = x0 + c.rng.uniform(0, 8)
    while x < x1 - 8:
        w, h = c.rng.uniform(8, 19), height * c.rng.uniform(0.62, 0.95)
        if c.rng.random() < 0.05:
            x += c.rng.uniform(14, 34)
            continue
        if x + w > x1:
            break
        col = BOOKS[int(c.rng.integers(len(BOOKS)))]
        lean = c.rng.uniform(5, 11) if c.rng.random() < tilt else 0
        book = turned(rect(x, y - h, x + w, y, 2), lean, x + w, y)
        c.fill(book, col, angle=90 + lean, size=max(5, w * 0.45), feather=1, light=0.25)
        if w > 11:
            t = y - h * c.rng.uniform(0.7, 0.85)
            c.stroke([(x + 2, t), (x + w - 2, t)], 3, "#d9c99a" if c.rng.random() < 0.6 else "#2a2222", dry=0.2, taper=0.1, alpha=0.8)
        x += w + (h * 0.18 if lean else 0) + c.rng.uniform(0, 1.6)


def shelves():
    c = Canvas(832, 512, 21)
    c.c.clear(skia.Color(48, 33, 28))
    c.fill(rect(-20, -20, 860, 530), "#3b2a24", angle=88, size=24, tones=["#46322a", "#2f211f"], feather=1)
    rows = [106, 214, 322, 430, 512]
    for k, y in enumerate(rows):
        for a, b in ((14, 272), (286, 545), (559, 818)):
            spines(c, a, b, y, 92 if k < 4 else 70)
        c.stroke([(-10, y + 7), (420, y + 8), (842, y + 7)], 15, "#8a6242", dry=0.15, taper=0.02)
        c.stroke([(-10, y + 1), (420, y + 2), (842, y + 1)], 4, "#c49a62", dry=0.4, taper=0.02)
    for x in (6, 279, 552, 826):
        c.stroke([(x, -10), (x + 1, 250), (x, 522)], 15, "#7a5438", dry=0.15, taper=0.02)
    for x, y, t, d in ((150, 116, "la mer", -2), (410, 224, "crimes", 1), (690, 116, "tricot", 2), (690, 332, "voyages", -1)):
        tag = turned(rect(x - 40, y - 12, x + 40, y + 13, 2), d, x, y)
        c.fill(tag, "#e4d6ae", angle=0, size=7, feather=1)
        c.c.drawPath(word(t, HAND, 32, x, y, d), skia.Paint(AntiAlias=True, Color=skia.Color(58, 40, 62), Style=skia.Paint.kStrokeAndFill_Style, StrokeWidth=0.7))
    glow(c, 416, 110, 620, "#ffb04a", 0.42)
    glow(c, 416, 90, 260, "#ffd890", 0.35)
    save(c, "van-rayons")


def curtains():
    """Behind the back doors: two gathered curtains, a sill, dried thrift in a jar."""
    c = Canvas(900, 400, 5)
    X, Y = lambda x: (x + 0.95) * 473, lambda y: (2.36 - y) * 473
    for x0, _, x1, _ in BACK_WINDOWS:
        a, b = X(x0 - 0.03), X(x1 + 0.03)
        for s, x in ((1, a), (-1, b)):
            cloth = [(x, 0), (x + s * 120, 4), (x + s * 104, 80), (x + s * 66, 190), (x + s * 40, 232), (x + s * 62, 300), (x + s * 74, 392), (x, 396)]
            c.fill(cloth, "#9c5f56", angle=90 - s * 9, size=15, tones=["#ab7064", "#87504c", "#b88274"], feather=4)
            for k in range(4):
                c.stroke([(x + s * (16 + k * 26), 6), (x + s * (12 + k * 17), 120), (x + s * (8 + k * 9), 230)], 6, "#6f3f42", dry=0.6, alpha=0.7)
            c.dabs(cloth, ["#e8d5b4"], 46, 3.4, long=1.0)
            c.stroke([(x, 228), (x + s * 26, 236), (x + s * 48, 226)], 11, "#e0cfa8", dry=0.2)
        c.stroke([(a, 8), ((a + b) / 2, 14), (b, 8)], 9, "#c7a86a", dry=0.15, taper=0.02)
    # on the sill, left: books left lying about. right: a jar
    y = 376
    for w, h, col, dx in ((112, 17, "#2f5561", 0), (96, 14, "#8a7440", 7), (104, 20, "#7d3b34", -3), (70, 12, "#b5a98c", 10)):
        x = X(-0.5) - w / 2 + dx
        c.fill(rect(x, y - h, x + w, y, 3), col, angle=1, size=7, feather=1.5)
        c.stroke([(x + w - 5, y - h + 3), (x + w - 4, y - 3)], 6, "#e6d9b4", dry=0.2)
        y -= h
    jx = X(0.44)
    for k in range(9):
        a = -1.57 + (k - 4) * 0.13
        tip = (jx + math.cos(a) * 92, 330 + math.sin(a) * (84 + 16 * (k % 3)))
        c.stroke([(jx, 344), ((jx + tip[0]) / 2 + 2, 290), tip], 3, "#6c7350", dry=0.2)
        c.dabs(ellipse(tip[0], tip[1], 9, 7), ["#b98a92", "#a06f80", "#cfa8a2"], 6, 7, long=1.1)
    c.fill([(jx - 21, 338), (jx + 21, 338), (jx + 25, 356), (jx + 23, 392), (jx - 23, 392), (jx - 25, 356)], "#7d9a98", angle=88, size=8, tones=["#94aca6", "#69868a"], feather=2)
    glow(c, 450, 60, 560, "#ffb04a", 0.3)
    save(c, "van-rideaux", True)


def rear_wall():
    """Back doors from inside. 2.1 m wide, from 0.75 m to 2.6 m high."""
    k = 512 / 1.85
    c = Canvas(int(2.1 * k), 512, 35)
    X, Y = lambda x: (1.05 - x) * k, lambda y: (2.6 - y) * k
    sheet(c, rect(-20, -20, 640, 540), "#ad8d64", ((360, 200), (1, 0.3), 320, "#87694a", 0.8), grain=False)
    for x in np.arange(-1, 1.05, 0.14):
        c.pencil([(X(x), 0), (X(x) + 1, 256), (X(x), 512)], "#5d4530", 2.4, 0.6)
    c.fill(rect(X(-0.92), Y(1.42), X(0.92), Y(0.8), 6), "#54665d", angle=2, size=18, tones=["#5f7268", "#495a53"], feather=3)
    c.stroke([(X(0), Y(2.4)), (X(0), Y(1.6)), (X(0), Y(0.75))], 7, "#2c2a28", dry=0.1, taper=0.02)
    # drawn by somebody small
    c.fill(turned(rect(X(0.72), Y(1.34), X(0.36), Y(1.06), 3), 3, X(0.54), Y(1.2)), "#e6dcc0", angle=2, size=11, feather=2)
    c.pencil([(X(0.68), Y(1.13)), (X(0.6), Y(1.115)), (X(0.52), Y(1.13)), (X(0.4), Y(1.11))], "#3d6a80", 3)
    c.fill(rect(X(0.6), Y(1.24), X(0.47), Y(1.15), 6), "#2b5a57", angle=0, size=6, feather=1)
    c.pencil(ellipse(X(0.42), Y(1.27), 7, 7), "#c9a94a", 4)
    c.fill(turned(rect(X(-0.3), Y(1.33), X(-0.76), Y(1.11), 3), -2, X(-0.53), Y(1.22)), "#d9c594", angle=2, size=10, feather=2)
    c.flat(word("parlez fort,", HAND, 25, X(-0.53), Y(1.25), -2), "#26364f")
    c.flat(word("il pleut", HAND, 25, X(-0.53), Y(1.18), -2), "#26364f")
    for x0, y0, x1, y1 in BACK_WINDOWS:
        h = rect(X(x0), Y(y0), X(x1), Y(y1), 30)
        hole(c, h)
        rim(c, h, 11, "#6b4f36")
    glow(c, 256, 0, 500, "#ffb04a", 0.4)
    round_ = skia.Path().addRoundRect(skia.Rect.MakeLTRB(X(0.99), 0, X(-0.99), 640), 84, 84)
    c.c.clipPath(round_, skia.ClipOp.kDifference, True)
    c.c.clear(skia.Color(0, 0, 0, 0))
    save(c, "van-fond", True)


def lamp():
    c = Canvas(200, 512, 3)
    c.stroke([(100, 0), (99, 140), (100, 300)], 5, "#2d2424", dry=0.05)
    c.fill([(100, 286), (128, 304), (164, 360), (172, 382), (100, 390), (28, 382), (36, 360), (72, 304)], "#5a6f5e", angle=86, size=14, tones=["#6b806a", "#47594f"], feather=3)
    c.fill(ellipse(100, 398, 48, 30), "#ffd27a", angle=0, size=12, tones=["#ffe6a8", "#ffbe55"], feather=5)
    c.fill(ellipse(100, 400, 24, 18), "#fff3cf", angle=0, size=8, feather=3)
    save(c, "van-lampe", True)


def panel():
    """Between the door and the shelves: planks, a hook, her oilskin and a torch. 0.62 m by 1.85 m."""
    k = 512 / 1.85
    c = Canvas(int(0.62 * k), 512, 36)
    sheet(c, rect(-20, -20, 200, 540), "#ad8d64", ((140, 200), (1, 0.3), 100, "#87694a", 0.8), grain=False)
    for x in (14, 50, 88, 126, 160):
        c.pencil([(x, 0), (x + 1, 256), (x, 512)], "#5d4530", 2.4, 0.6)
    c.stroke([(20, 92), (86, 90), (154, 92)], 12, "#6b4f36", dry=0.2)
    coat = [(62, 104), (84, 96), (106, 104), (128, 140), (138, 260), (136, 392), (84, 402), (32, 392), (30, 260), (40, 140)]
    c.fill(coat, "#39485a", angle=87, size=14, tones=["#445569", "#2d3a4a"], feather=4)
    for x in (54, 84, 112):
        c.stroke([(x, 150), (x + 2, 270), (x - 2, 390)], 9, "#26313f", dry=0.5, alpha=0.7)
    c.stroke([(84, 104), (86, 250), (84, 396)], 4, "#7f90a0", dry=0.4)
    c.stroke([(62, 112), (84, 128), (106, 112)], 11, "#26313f", dry=0.2)
    c.fill(rect(140, 100, 156, 160, 4), "#8a3b38", angle=88, size=6, feather=1.4)
    c.fill(rect(136, 154, 160, 172, 4), "#b3b1a3", angle=0, size=6, feather=1.2)
    glow(c, 140, 40, 420, "#ffb04a", 0.25)
    save(c, "van-paroi", True)


def tarpaulin():
    """An old tan sail, in the folds the boxes make."""
    c = Canvas(330, 512, 8)
    path = skia.Path().addPoly([skia.Point(*q) for q in ((12, 14), (160, 8), (318, 16), (323, 170), (317, 340), (322, 500), (170, 505), (10, 496), (7, 330), (13, 170))], True)
    sheet(c, path, "#7a4a3c", ((120, 60), (1, 0.35), 150, "#5a3430", 0.85), ((210, 190), (-0.6, 1), 130, "#925d49", 0.7), ((150, 330), (1, 0.6), 160, "#5a3430", 0.8), ((90, 430), (-1, -0.4), 90, "#925d49", 0.6))
    for y in (128, 256, 384):
        c.flat(rect(8, y, 322, y + 2.4), "#3f2729", 0.7)
    patch = skia.Path().addPoly([skia.Point(*q) for q in ((196, 286), (262, 280), (268, 346), (200, 352))], True)
    sheet(c, patch, "#8a7a62", ((236, 316), (1, 0.5), 60, "#6d5f4a", 0.7))
    c.pencil([(196, 286), (262, 280), (268, 346), (200, 352)], "#e0d2ac", 2, 0.8, closed=True)
    save(c, "van-bache", True)


def puff():
    """Exhaust: one of the puffs of tools/draw/air.py."""
    c = Canvas(128, 128, 2)
    c.c.drawImageRect(skia.Image.open(ROOT + "render/puffs.webp"), skia.Rect.MakeXYWH(20, 30, 472, 472), skia.Rect.MakeWH(128, 128), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
    save(c, "van-fumee")


def halo():
    c = Canvas(256, 256, 1)
    c.c.clear(skia.Color(255, 255, 255, 1))
    shader = skia.GradientShader.MakeRadial((128, 128), 124, [skia.Color(255, 255, 255, a) for a in (150, 70, 22, 0)], [0, 0.3, 0.62, 1])
    c.c.drawPaint(skia.Paint(Shader=shader))
    save(c, "van-lueur")


# ---- the cab, as the driver sees it ----
@contextmanager
def within(c, shape):
    path = shape if isinstance(shape, skia.Path) else smooth(shape)
    c.c.save()
    c.c.clipPath(path, skia.ClipOp.kIntersect, True)
    yield path.getBounds()
    c.c.restore()


def model(c, shape, dark="#2a2438", pale="#fff3d6", d=0.4, p=0.22):
    """Shade on the right, light on the left, both in broad strokes that stay inside the shape."""
    with within(c, shape) as b:
        w, h = b.width(), b.height()
        for k in range(3):
            x = b.right() - w * (0.03 + 0.08 * k)
            c.stroke([(x, b.top() - 4), (x + 1, b.centerY()), (x, b.bottom() + 4)], w * 0.13, dark, dry=0.2, taper=0.05, alpha=d / (1.6 + k * 1.6))
        x = b.left() + w * 0.13
        c.stroke([(x, b.top() + h * 0.08), (x - 1, b.centerY()), (x, b.bottom() - h * 0.1)], w * 0.1, pale, dry=0.12, taper=0.3, alpha=p)


def shape(c, pts, color, tones=None, angle=80, size=None, feather=2, light=0.2, d=0.4, p=0.22):
    c.fill(pts, color, angle=angle, size=size, tones=tones, feather=feather, light=light)
    model(c, pts, d=d, p=p)


SAGE, SAGES = "#6f8f82", ["#7f9e8f", "#5f7f74", "#86a193", "#678578"]


def windscreen():
    """Inner frame of the windscreen. 1.98 m wide, 1.11 m along the slope, from 1.30 m to 2.35 m high."""
    k = 512 / 1.11
    c = Canvas(int(1.98 * k), 512, 31)
    X, Y = lambda x: (x + 0.99) * k, lambda y: (2.35 - y) * 1.058 * k
    sheet(c, rect(-20, -20, 1040, 530), "#cbbd98", ((620, 20), (1, 0.12), 460, "#a99a78", 0.8), ((200, 20), (-1, 0.2), 260, "#b8aa86", 0.7), grain=False)
    c.flat(rect(-20, Y(1.49), 1040, 540), "#54665d")
    h = rect(X(-0.915), Y(2.205), X(0.915), Y(1.49), 34)
    joint(c, skia.Path().moveTo(X(-1), Y(2.285)).lineTo(X(1), Y(2.285)), "#7b7058")
    for x, y in ((-0.6, 2.315), (0.3, 2.315), (0.72, 2.315), (-0.2, 2.315)):
        c.flat(ellipse(X(x), Y(y), 5, 5), "#7a7058")
        c.flat(ellipse(X(x) - 1, Y(y) - 1.5, 3, 2.4), "#ece2c4")
    hole(c, h)
    post = [(X(-0.028), Y(2.26)), (X(0.026), Y(2.26)), (X(0.03), Y(1.45)), (X(-0.032), Y(1.45))]
    c.flat(skia.Path().addPoly([skia.Point(*q) for q in post], True), "#cbbd98")
    c.flat(rect(X(0.008), Y(2.26), X(0.03), Y(1.45)), "#8f8265")
    rim(c, h, 13, RUBBER)
    save(c, "van-pare-brise", True)


def door():
    """Driver's door from inside. 1.4 m from front (left) to back, 1.2 m from 1.15 m to 2.35 m high."""
    k = 512 / 1.2
    c = Canvas(int(1.4 * k), 512, 32)
    X, Y = lambda z: (z + 1.95) * k, lambda y: (2.35 - y) * k
    sheet(c, rect(-20, -20, 640, 530), "#c3b591", ((150, 200), (-1, 0.24), 170, "#978968", 0.85), ((420, 20), (1, 0.4), 260, "#aa9c79", 0.7), grain=False)
    skin = rect(-20, Y(1.42), 640, 540)
    sheet(c, skin, SAGE, ((330, 420), (1, 0.6), 260, "#4c6a60", 0.8), ((300, Y(1.4)), (0.01, 1), 40, "#93b09f", 0.7), grain=False)
    joint(c, rect(X(-1.45), Y(2.32), X(-0.49), 560, 14), "#4a443c")
    c.flat(rect(-20, Y(1.425), 640, Y(1.405)), "#40544d")
    h = rect(X(-1.37), Y(2.23), X(-0.57), Y(1.49), 28)
    hole(c, h)
    rim(c, h, 13, RUBBER)
    # a ferry timetable gone yellow in the rubber, and a hook with the shelf keys
    c.fill(turned(rect(X(-1.86), Y(1.9), X(-1.62), Y(1.62), 3), -3, X(-1.74), Y(1.76)), "#d8c99c", angle=88, size=12, tones=["#e2d6b0", "#cbb988"], feather=2)
    c.flat(word("Mallaig", HAND, 30, X(-1.74), Y(1.85), -3), "#4a3a48")
    for i in range(6):
        c.pencil([(X(-1.83), Y(1.8 - i * 0.026)), (X(-1.74), Y(1.803 - i * 0.026)), (X(-1.66 - 0.03 * (i % 2)), Y(1.806 - i * 0.026))], "#5a4a50", 1.6, 0.6)
    c.fill(rect(X(-0.76), Y(1.34), X(-0.58), Y(1.305), 5), "#a9a48f", angle=0, size=7, feather=1)
    hole(c, skia.Path().addPoly([skia.Point(X(z), Y(y)) for z, y in ((-1.97, 2.4), (-1.55, 2.4), (-1.86, 1.46), (-1.86, 1.0), (-1.97, 1.0))], True))
    save(c, "van-porte", True)


def dashboard():
    """Unrolled: the shelf (0.4 m), the lip, then the face (0.55 m). 2.05 m wide."""
    k = 512 / 0.95
    c = Canvas(int(2.05 * k), 512, 33)
    X, Y = lambda x: (x + 1.025) * k, lambda v: v * k
    sheet(c, rect(-20, -20, 1130, Y(0.4)), "#6b4f3f", ((640, 90), (1, 0.3), 420, "#4b3730", 0.85), ((380, 90), (-1, 0.5), 300, "#5a4236", 0.7), ((550, 0), (0, 1), 70, "#94735a", 0.6), grain=False)  # the sun has bleached the back of it
    face = rect(-20, Y(0.4), 1130, 540)
    sheet(c, face, SAGE, ((700, 300), (1, 0.45), 420, "#4c6a60", 0.85), ((330, 300), (-1, 0.7), 330, "#577569", 0.7), ((550, Y(0.45)), (0.01, 1), 46, "#93b09f", 0.7), grain=False)
    c.flat(rect(-20, Y(0.395), 1130, Y(0.432)), "#86604a")
    c.flat(rect(-20, Y(0.395), 1130, Y(0.404)), "#d6ae82")
    c.flat(rect(-20, Y(0.432), 1130, Y(0.446)), "#33463f")
    c.dabs(rect(0, Y(0.87), 1105, 512), RUST, 7, 6, long=1.4)
    # glovebox, with what the children stuck on it
    g = rect(X(-0.95), Y(0.49), X(-0.5), Y(0.74), 14)
    joint(c, g, "#2f3f3a", "#b7cfc0")
    c.fill(ellipse(X(-0.725), Y(0.53), 10, 10), "#a9a48f", angle=30, size=6, feather=1)
    c.fill(ellipse(X(-0.86), Y(0.63), 21, 21), "#c9b768", angle=20, size=8, feather=1.5)
    c.pencil([(X(-0.88), Y(0.625)), (X(-0.865), Y(0.64)), (X(-0.84), Y(0.615))], "#26364f", 2.6)
    c.fill(turned(rect(X(-0.64), Y(0.58), X(-0.55), Y(0.66), 3), 8, X(-0.6), Y(0.62)), "#7d9fae", angle=10, size=7, feather=1.2)
    c.fill([(X(-0.625), Y(0.632)), (X(-0.6), Y(0.6)), (X(-0.57), Y(0.632)), (X(-0.6), Y(0.645))], "#e6dcc0", angle=0, size=5, feather=1)
    # wireless
    c.c.save()
    c.c.translate(X(-0.26), Y(0.55))
    c.c.scale(0.8, 0.8)
    c.c.translate(-X(-0.26), -Y(0.55))
    r = rect(X(-0.42), Y(0.5), X(-0.1), Y(0.64), 9)
    c.fill(r, "#3a332f", angle=0, size=12, tones=["#463d37"], feather=2)
    c.fill(rect(X(-0.36), Y(0.52), X(-0.16), Y(0.565), 3), "#d9c995", angle=0, size=8, tones=["#e6d9ae"], feather=1.2)
    for i in range(9):
        c.pencil([(X(-0.35 + i * 0.022), Y(0.53)), (X(-0.35 + i * 0.022), Y(0.545))], "#4a3a30", 1.6, 0.8)
    c.stroke([(X(-0.27), Y(0.522)), (X(-0.27), Y(0.563))], 3, "#a33d34", dry=0)
    for x in (-0.395, -0.125):
        c.fill(ellipse(X(x), Y(0.6), 13, 13), "#b8ae95", angle=45, size=6, tones=["#d0c6ab"], feather=1.4)
    for i in range(4):
        c.fill(rect(X(-0.345 + i * 0.05), Y(0.585), X(-0.305 + i * 0.05), Y(0.615), 3), "#c9bd9c", angle=90, size=5, feather=1)
    c.c.restore()
    # heater
    for i in range(6):
        c.flat(rect(X(-0.04), Y(0.5 + i * 0.03), X(0.17), Y(0.512 + i * 0.03), 3), "#26322f")
        c.flat(rect(X(-0.04), Y(0.512 + i * 0.03), X(0.17), Y(0.5155 + i * 0.03), 1), "#b7cfc0", 0.7)
    # a plate for the pull knobs and the key, which are solid
    c.flat(rect(X(0.675), Y(0.495), X(0.925), Y(0.565), 9), "#3a332f")
    c.flat(rect(X(0.675), Y(0.495), X(0.925), Y(0.5), 3), "#8f7055", 0.8)
    save(c, "van-tableau")


def dials():
    """Two round faces under a hood. 0.46 m wide. Speed on the left, petrol on the right."""
    c = Canvas(640, 330, 34)
    hood = [(20, 326), (16, 190), (70, 60), (200, 12), (330, 22), (460, 14), (580, 72), (626, 200), (622, 326), (320, 330)]
    c.fill(hood, "#4d3c35", angle=6, size=26, tones=["#5d493e", "#40312d", "#6a5446"], feather=4, light=0.35)
    c.stroke([(28, 190), (90, 66), (210, 26), (330, 34), (450, 27), (560, 74), (612, 190)], 10, "#8f7055", dry=0.5, alpha=0.8)
    for cx, cy, r, big in ((204, 188, 124, True), (470, 198, 96, False)):
        c.fill(ellipse(cx, cy, r + 13, r + 13), "#a9a18a", angle=40, size=12, tones=["#c2baa0", "#87806f"], feather=2)
        c.fill(ellipse(cx, cy, r, r), "#e9deba", angle=15, size=20, tones=["#efe6c8", "#ddd0a8"], feather=2)
        c.stroke([(cx - r * 0.8, cy + r * 0.52), (cx, cy + r * 0.86), (cx + r * 0.8, cy + r * 0.52)], 16, "#c4b083", dry=0.6, alpha=0.6)
        n = 13 if big else 5
        for i in range(n):
            a = math.radians((-220 if big else -200) + i * (260 if big else 220) / (n - 1))
            long = 0.74 if i % 2 == 0 else 0.83
            c.stroke([(cx + r * long * math.cos(a), cy + r * long * math.sin(a)), (cx + r * 0.93 * math.cos(a), cy + r * 0.93 * math.sin(a))], 6 if i % 2 == 0 else 4, "#33303f", dry=0, taper=0)
    for t, i in (("0", 0), ("20", 4), ("40", 8), ("60", 12)):
        a = math.radians(-220 + i * 260 / 12)
        c.flat(word(t, CABIN, 28, 204 + 72 * math.cos(a), 188 + 72 * math.sin(a)), "#33303f")
    c.fill(rect(172, 236, 236, 260, 4), "#33303f", angle=0, size=7, feather=1)
    c.flat(word("83 124", CABIN, 19, 204, 248), "#e9deba")
    c.flat(word("vide", HAND, 34, 412, 250), "#7a3a35")
    c.flat(word("plein", HAND, 34, 528, 250), "#33303f")
    save(c, "van-cadrans", True)


# ---- what Ishbel left lying about ----
def card_box():
    c = Canvas(420, 330, 41)
    for x0, x1, y, tone in ((52, 372, 78, "#d8c79c"), (40, 384, 92, "#e6d8b2"), (30, 392, 108, "#efe6cc")):  # the pack, going back
        c.flat(cut((x0, y), (x1, y + 2), (x1, 180), (x0, 180)), tone)
        c.flat(rect(x0, y, x1, y + 2), "#a08c66", 0.8)
    for x, y, t, d in ((66, 52, "Iain", -2), (166, 40, "Calum", 2), (272, 50, "Effie", -1)):
        c.flat(turned(cut((x - 4, y + 48), (x + 4, y), (x + 82, y), (x + 90, y + 48)), d, x + 42, y + 20), "#efe6cc")
        c.flat(word(t, HAND, 40, x + 42, y + 21, d), "#26364f")
    front = cut((14, 138), (406, 136), (398, 322), (22, 322))
    sheet(c, front, "#93613e", ((270, 220), (1, 0.4), 190, "#6b4430", 0.9), ((60, 220), (-1, 0.2), 90, "#a87750", 0.8))
    c.flat(cut((14, 138), (406, 136), (405, 148), (15, 150)), "#c99a68")
    c.flat(cut((126, 182), (294, 182), (292, 252), (128, 252)), "#8f7f5c")
    c.flat(cut((126, 182), (294, 182), (293, 188), (127, 188)), "#cbb98a")
    c.flat(cut((138, 192), (282, 192), (281, 243), (139, 243)), "#efe6cc")
    c.flat(word("les fiches", HAND, 44, 210, 217), "#26364f")
    c.flat(cut((184, 268), (236, 268), (226, 286), (194, 286)), "#cbb98a")
    c.flat(cut((190, 272), (230, 272), (222, 282), (198, 282)), "#4a3026")
    save(c, "van-fiches", True)


def stamp():
    c = Canvas(330, 256, 42)
    # ink pad, open tin
    c.flat(cut((14, 178), (172, 170), (206, 190), (202, 242), (20, 244)), "#5a6570")
    c.flat(cut((14, 178), (172, 170), (206, 190), (30, 198)), "#8b98a0")
    c.flat(cut((30, 181), (168, 175), (192, 189), (38, 193)), "#26364f")
    # date stamp
    foot = cut((218, 152), (308, 152), (314, 240), (214, 242))
    sheet(c, foot, "#a7aaa2", ((274, 196), (1, 0.2), 44, "#70766f", 0.9))
    for i in range(4):
        c.flat(rect(228 + i * 20, 178, 244 + i * 20, 212, 2), "#26282f")
        c.flat(rect(231 + i * 20, 192, 241 + i * 20, 196), "#efe6cc")
    c.flat(cut((250, 106), (278, 106), (282, 153), (246, 153)), "#6b4430")
    c.flat(cut((266, 106), (278, 106), (282, 153), (268, 153)), "#4a3026")
    knob_ = smooth([(264, 16), (292, 30), (298, 62), (284, 98), (264, 110), (244, 98), (230, 62), (236, 30)])
    sheet(c, knob_, "#9a4a3e", ((272, 62), (1, 0.4), 34, "#6b3230", 0.9))
    c.flat(cut((246, 40), (254, 36), (250, 76), (242, 66)), "#d99a84", 0.9)
    save(c, "van-tampon", True)


def pencils():
    c = Canvas(200, 400, 43)
    for x0, x1, y, col in ((70, 40, 60, "#b5583f"), (86, 82, 22, "#c9a94a"), (104, 118, 44, "#2f7470"), (118, 158, 74, "#4a6a8a"), (96, 100, 96, "#8b8446")):
        dx, dy = x1 - x0, y - 300
        n = math.hypot(dx, dy)
        ux, uy = dx / n, dy / n
        at = lambda along_, side_: (x1 - ux * along_ - uy * side_, y - uy * along_ + ux * side_)
        c.flat(cut(at(240, -7), at(26, -7), at(26, 7), at(240, 7)), col)
        c.flat(cut(at(240, 2), at(26, 2), at(26, 7), at(240, 7)), "#1a1f2c", 0.28)
        c.flat(cut(at(26, -7), at(0, 0), at(26, 7)), "#e8d3a8")
        c.flat(cut(at(9, -2.6), at(0, 0), at(9, 2.6)), "#26282f")
    # her glasses hang on the rim
    jar = cut((42, 206), (158, 206), (162, 300), (154, 392), (46, 392), (38, 300))
    sheet(c, jar, "#d8cfb7", ((112, 300), (1, 0.1), 60, "#a69c82", 0.9))
    c.flat(cut((42, 206), (158, 206), (158, 213), (42, 213)), "#f6eedb")
    c.flat(rect(40, 232, 160, 244), "#2f6670")
    c.flat(rect(40, 249, 160, 253), "#2f6670")
    for cx in (72, 124):
        c.c.drawPath(ellipse(cx, 306, 21, 19), stroked(5, "#4a3026"))
    c.c.drawPath(smooth([(92, 302), (98, 297), (104, 302)], False), stroked(4.4, "#4a3026"))
    save(c, "van-crayons", True)


def chart():
    """The council map, folded with the island showing."""
    c = Canvas(400, 380, 44)
    sheet_ = cut((24, 40), (120, 24), (208, 44), (298, 24), (380, 40), (376, 350), (294, 336), (206, 358), (116, 338), (22, 354))
    c.flat(sheet_, "#efe6cc")
    with within(c, sheet_):
        c.c.drawImageRect(skia.Image.open(ROOT + "art/ui-ile.webp"), skia.Rect.MakeLTRB(38, 58, 364, 324), skia.SamplingOptions(skia.FilterMode.kLinear, skia.MipmapMode.kLinear))
        for x0, x1, tone, k in ((120, 208, "#16202c", 0.24), (298, 384, "#16202c", 0.3), (16, 120, "#fff6dd", 0.1)):  # folds: every other panel turns away
            c.flat(rect(x0, 0, x1, 380), tone, k)
        for x in (120, 208, 298):
            c.flat(rect(x - 1.5, 0, x + 1.5, 380), "#fff6dd", 0.7)
        c.c.drawPath(ellipse(330, 200, 15, 14), stroked(4.4, "#c8553d"))
    save(c, "van-carte", True)


def notebook():
    """Unbleached linen, so that it shows against the green of the dashboard. Same inks as ui-carnet and ui-reliure in paper.py."""
    c = Canvas(360, 320, 45)
    c.flat(cut((46, 268), (330, 262), (336, 292), (56, 300)), "#efe6cc")
    for k in (6, 13, 20):
        c.flat(cut((52, 272 + k), (333, 265 + k), (333, 266.6 + k), (52, 273.6 + k)), "#a89a78")
    cover = cut((36, 34), (326, 30), (334, 272), (46, 282))
    sheet(c, cover, "#c7ae7e", ((210, 150), (1, 0.5), 170, "#957b50", 0.9))
    c.flat(cut((36, 34), (62, 33.6), (72, 281), (46, 282)), "#2b3d57")
    c.flat(cut((62, 33.6), (65, 33.6), (75, 281), (72, 281)), "#8d744b")
    c.flat(turned(rect(114, 78, 278, 158, 2), -2, 196, 118), "#2b3d57")
    c.flat(turned(rect(118, 82, 274, 154, 2), -2, 196, 118), "#f3ebd4")
    c.flat(word("Lossay", HAND, 62, 197, 116, -3), "#26364f")
    c.flat(cut((296, 30.4), (306, 30.2), (314, 273), (304, 273.4)), "#c8553d")
    c.flat(cut((322, 50), (335, 50), (347, 278), (334, 278)), "#c9a94a")
    c.flat(cut((330, 50), (335, 50), (347, 278), (342, 278)), "#8f7630")
    c.flat(cut((334, 278), (347, 278), (342, 300)), "#e8d3a8")
    c.flat(cut((338, 290), (344, 290), (342, 300)), "#26282f")
    save(c, "van-carnet", True)


def camera():
    c = Canvas(380, 300, 46)
    c.c.drawPath(smooth([(30, 110), (8, 200), (70, 276), (180, 288), (300, 280), (370, 200), (350, 112)], False), stroked(11, "#6b4430"))
    c.flat(cut((128, 92), (142, 38), (238, 36), (256, 92)), "#a7aaa2")
    c.flat(cut((196, 37), (238, 36), (256, 92), (206, 92)), "#7d827e")
    case = cut((26, 90), (354, 88), (362, 170), (352, 256), (30, 258), (18, 170))
    sheet(c, case, "#3b3a44", ((250, 180), (1, 0.4), 130, "#24232b", 0.9))
    c.flat(cut((26, 90), (354, 88), (358, 118), (22, 120)), "#c3c6bd")
    c.flat(cut((250, 89), (354, 88), (358, 118), (238, 118.6)), "#8f938c")
    for x, w in ((66, 34), (314, 30)):
        c.flat(rect(x - w / 2, 68, x + w / 2, 90, 3), "#8f938c")
        c.flat(rect(x - w / 2, 68, x + w / 2, 74, 2), "#dfe0d6")
    c.flat(rect(164, 48, 216, 76, 3), "#22333f")
    c.flat(cut((168, 72), (186, 52), (198, 52), (178, 72)), "#9ec0c6")
    for r, col in ((76, "#c3c6bd"), (66, "#26262e"), (48, "#2f5868"), (31, "#16242f")):
        c.flat(ellipse(190, 178, r, r), col)
    with within(c, ellipse(190, 178, 48, 48)):
        c.flat(cut((136, 190), (178, 126), (200, 126), (150, 206)), "#cfe3dc", 0.75)
    save(c, "van-photo", True)


def thermos():
    """A tartan flask, the only red thing on the shelf, and its cup."""
    c = Canvas(200, 512, 47)
    body_ = cut((34, 132), (166, 132), (170, 146), (168, 484), (160, 498), (40, 498), (32, 484), (30, 146))
    sheet(c, body_, "#a8483a")
    with within(c, body_):
        for x in (52, 116):
            c.flat(rect(x, 120, x + 30, 510), "#33283a", 0.5)
        for y in (160, 252, 344, 436):
            c.flat(rect(20, y, 180, y + 34), "#33283a", 0.5)
        for x in (99, 163):
            c.flat(rect(x, 120, x + 4, 510), "#e8dcbd", 0.8)
        for y in (221, 313, 405, 494):
            c.flat(rect(20, y, 180, y + 4), "#e8dcbd", 0.8)
    c.plane(body_, (122, 300), (1, 0.12), 90, "#2a1c2a", 0.75)
    c.flat(rect(42, 150, 48, 470, 3), "#f3d9c0", 0.6)
    cup = cut((46, 18), (154, 18), (162, 118), (38, 118))
    sheet(c, cup, "#e4d9ba", ((112, 60), (1, 0.1), 60, "#b3a57f", 0.9))
    c.flat(rect(50, 26, 57, 110, 3), "#fffaf0", 0.8)
    c.flat(rect(36, 118, 164, 134, 3), "#8f8c80")
    c.flat(rect(36, 118, 164, 123, 2), "#d9d5c6")
    save(c, "van-thermos", True)


def mug():
    c = Canvas(300, 270, 48)
    c.c.drawPath(smooth([(218, 104), (268, 108), (272, 166), (214, 192)], False), stroked(17, "#cfc6ae"))
    body_ = cut((32, 74), (228, 74), (218, 240), (206, 256), (56, 256), (44, 240))
    sheet(c, body_, "#ece5d1", ((150, 170), (1, 0.15), 90, "#b5ab92", 0.9))
    c.flat(ellipse(130, 74, 98, 25), "#2f4b70")
    c.flat(ellipse(130, 76, 86, 18), "#4a2c20")
    with within(c, ellipse(130, 76, 86, 18)):
        c.flat(cut((40, 60), (150, 60), (96, 100), (40, 100)), "#7a4a30")
    c.flat(cut((66, 214), (84, 206), (93, 224), (76, 237)), "#33363f")
    c.flat(cut((180, 130), (191, 124), (197, 136), (186, 145)), "#33363f")
    save(c, "van-tasse", True)


def shell_():
    c = Canvas(300, 256, 49)
    fan = cut((150, 226), (64, 176), (26, 128), (24, 90), (52, 50), (98, 26), (150, 18), (202, 26), (248, 50), (276, 90), (274, 128), (236, 176))
    c.flat(cut((116, 208), (184, 208), (194, 240), (106, 240)), "#c78a72")
    c.flat(fan, "#ead3bd")
    with within(c, fan):
        rims = [(14, 118), (40, 62), (96, 20), (150, 8), (204, 20), (260, 62), (286, 118)]
        for (ax, ay), (bx, by), tone in zip(rims, rims[1:], ("#f6e8d6", "#e6c6ac", "#f1dcc6", "#d9ae93", "#e6c6ac", "#c4937c")):
            c.flat(cut((150, 226), (ax, ay), ((ax + bx) / 2, (ay + by) / 2 - 12), (bx, by)), tone)
    save(c, "van-coquillage", True)


def wool():
    """Lichen-dyed, two needles through it."""
    c = Canvas(400, 330, 50)
    for a, b in (((52, 34), (290, 290)), ((366, 54), (100, 272))):
        c.c.drawPath(skia.Path().moveTo(*a).lineTo(*b), stroked(9, "#d8c79c"))
        c.flat(ellipse(*a, 12, 12), "#c8553d")
    c.c.drawPath(smooth([(292, 272), (336, 302), (376, 288), (394, 308)], False), stroked(7, "#8b8446"))
    ball = cut(*[(206 + math.cos(t) * 118 * k, 200 + math.sin(t) * 110 * k) for t, k in zip(np.arange(14) / 14 * math.tau, c.rng.uniform(0.98, 1.02, 14))])
    sheet(c, ball, "#aca35a", ((236, 230), (0.8, 0.6), 130, "#6f6a38", 0.9))
    with within(c, ball):
        # three turns of yarn, each a band laid over the last
        for turn, x, y, tone in ((-34, 150, 150, "#c2b96c"), (28, 260, 190, "#99914e"), (74, 190, 262, "#b5ab60")):
            c.c.save()
            c.c.rotate(turn, x, y)
            band = ellipse(x, y, 128, 40)
            c.flat(band, tone)
            for k in (-22, -8, 6, 20):
                c.c.drawPath(smooth([(x - 120, y + k * 0.4), (x, y + k), (x + 120, y + k * 0.4)], False), stroked(3, "#6f6a38", 0.7))
            c.c.restore()
        c.plane(ball, (250, 240), (0.8, 0.6), 110, "#4f4c2a", 0.6)
    save(c, "van-laine", True)


def brother():
    """Never commented."""
    c = Canvas(256, 330, 51)
    c.flat(cut((12, 12), (244, 14), (243, 318), (13, 316)), "#efe6cc")
    pic = rect(30, 30, 226, 270)
    sheet(c, pic, "#b3a892", ((160, 80), (1, 0.5), 120, "#8f8573", 0.8), grain=False)
    with within(c, pic):
        c.flat(cut((20, 164), (236, 156), (236, 280), (20, 280)), "#7d7467")
        jersey = cut((44, 280), (56, 218), (100, 192), (156, 192), (200, 218), (212, 280))
        sheet(c, jersey, "#46413b", ((140, 230), (1, 0.2), 70, "#2a2624", 0.9), grain=False)
        c.flat(cut((108, 160), (148, 160), (154, 196), (128, 208), (102, 196)), "#b8a78a")
        face = cut((100, 84), (130, 74), (156, 84), (163, 118), (150, 152), (128, 168), (106, 152), (93, 118))
        sheet(c, face, "#d8c8a9", ((136, 118), (1, 0.15), 40, "#ab9878", 0.9), grain=False)
        c.flat(cut((86, 112), (88, 70), (112, 50), (150, 52), (170, 74), (171, 108), (160, 98), (150, 84), (112, 86), (98, 98)), "#3a312c")
        for x in (114, 143):
            c.flat(ellipse(x, 117, 2.6, 2.6), "#3a312c")
            c.flat(rect(x - 7, 106, x + 7, 109), "#3a312c")
        c.flat(cut((117, 143), (139, 142), (138, 145), (118, 146)), "#5d4438")
        c.flat(cut((128, 118), (134, 134), (125, 134)), "#a08b6c")
    c.flat(cut((222, 318), (243, 296), (243, 318)), "#cbbd98")
    save(c, "van-frere", True)


def herring():
    """Cut out of a plank and painted, swings under the mirror."""
    c = Canvas(300, 420, 52)
    c.c.drawPath(skia.Path().moveTo(150, 0).lineTo(149, 200), stroked(4, "#d9cfae"))
    fish = cut((16, 262), (58, 216), (128, 194), (196, 214), (240, 252), (286, 212), (276, 266), (290, 322), (238, 284), (190, 316), (122, 328), (56, 304))
    sheet(c, fish, "#4f7f90", ((120, 266), (0.05, 1), 60, "#d9ddcc", 1), ((190, 200), (1, 0.6), 100, "#2f5868", 0.8))
    for x in (124, 152, 180, 206):
        c.flat(cut((x, 226), (x + 12, 246), (x, 266), (x + 5, 246)), "#2f5868", 0.8)
    c.flat(cut((92, 222), (104, 258), (90, 298), (96, 258)), "#c8553d")
    c.flat(ellipse(62, 252, 8, 8), "#efe6cc")
    c.flat(ellipse(62, 252, 4, 4), "#1c2230")
    save(c, "van-hareng", True)


def tax_disc():
    c = Canvas(256, 256, 53)
    c.flat(ellipse(128, 128, 118, 118), "#3c3f48")
    c.flat(ellipse(128, 128, 100, 100), "#e4dcc2")
    c.flat(rect(30, 104, 226, 150), "#2c5f63")
    c.flat(word("OCT 97", CABIN, 40, 128, 128), "#efe6cc")
    c.flat(word("BJS 284K", CABIN, 24, 128, 186), "#33303f")
    save(c, "van-vignette", True)


def tides():
    c = Canvas(300, 400, 54)
    paper = cut((10, 12), (290, 10), (288, 390), (12, 388))
    sheet(c, paper, "#ece3c8", ((200, 300), (1, 0.7), 140, "#cdbf98", 0.7), grain=False)
    c.flat(cut((10, 12), (290, 10), (290, 74), (10, 76)), "#2c5f63")
    c.flat(word("Marées", CABIN, 40, 150, 44), "#efe6cc")
    for i in range(9):
        y = 104 + i * 30
        c.flat(rect(28, y + 12, 272, y + 13.4), "#a89a78", 0.7)
        for x in (34, 84, 156, 214):
            c.flat(rect(x, y, x + 34, y + 3.4, 1), "#3b3f55", 0.85)
    c.c.drawPath(ellipse(174, 226, 34, 15), stroked(4, "#c8553d"))
    save(c, "van-marees", True)


def postcard():
    c = Canvas(420, 300, 55)
    c.flat(cut((8, 10), (412, 8), (411, 292), (9, 290)), "#efe6cc")
    pic = rect(26, 26, 394, 274)
    c.flat(pic, "#a9c4c0")
    with within(c, pic):
        c.flat(cut((26, 26), (250, 26), (120, 170), (26, 170)), "#c3d6cc")
        c.flat(cut((20, 214), (96, 128), (150, 168), (200, 214)), "#7d7a50")
        c.flat(cut((96, 128), (150, 168), (200, 214), (120, 214)), "#5c5c40")
        c.flat(cut((130, 214), (238, 84), (330, 160), (400, 130), (400, 214)), "#8a7a4e")
        c.flat(cut((238, 84), (330, 160), (400, 130), (400, 214), (262, 214)), "#5f5a40")
        c.flat(rect(20, 210, 400, 280), "#2f6670")
        c.flat(cut((20, 240), (400, 226), (400, 280), (20, 280)), "#245059")
        c.flat(cut((150, 212), (400, 208), (400, 214), (120, 218)), "#e2d3a4")
        c.flat(rect(186, 172, 250, 210), "#efe6cc")
        c.flat(cut((224, 172), (250, 172), (250, 210), (224, 210)), "#b9ae90")
        c.flat(cut((176, 176), (204, 146), (240, 146), (260, 176)), "#3c3f48")
    save(c, "van-postale", True)


def night_card():
    """A lighthouse, on a night with nothing to do."""
    c = Canvas(420, 300, 65)
    c.flat(cut((9, 8), (412, 10), (410, 292), (8, 291)), "#efe6cc")
    pic = rect(26, 26, 394, 274)
    c.flat(pic, "#1f3a55")
    with within(c, pic):
        c.flat(cut((204, 92), (20, 60), (20, 130)), "#3f6276")
        c.flat(cut((204, 92), (400, 44), (400, 116)), "#2f4f66")
        for x, y in ((92, 48), (146, 160), (268, 56), (330, 150), (366, 60), (60, 178), (300, 186)):
            c.flat(ellipse(x, y, 2.2, 2.2), "#e4dcc2")
        c.flat(rect(20, 216, 400, 280), "#17303f")
        c.flat(cut((20, 246), (400, 236), (400, 280), (20, 280)), "#102430")
        c.flat(cut((128, 226), (166, 200), (232, 194), (286, 228)), "#3a4250")
        c.flat(cut((186, 204), (193, 106), (217, 106), (226, 204)), "#efe6cc")
        c.flat(cut((208, 106), (217, 106), (226, 204), (208, 204)), "#b3a88c")
        c.flat(rect(190, 84, 220, 106), "#ffd27a")
        c.flat(cut((186, 84), (205, 68), (224, 84)), "#17222e")
    save(c, "van-nocturne", True)


def visor():
    """Padded, sun-bleached, an elastic band across."""
    c = Canvas(700, 240, 56)
    v = [(60, 24), (350, 16), (640, 24), (676, 60), (678, 180), (636, 218), (350, 224), (64, 218), (22, 180), (24, 60)]
    sheet(c, v, "#a99c82", ((430, 100), (1, 0.35), 240, "#837760", 0.85), ((350, 224), (0.02, -1), 60, "#6f634f", 0.8), ((350, 18), (0.01, 1), 26, "#d8ccb0", 0.8), grain=False)
    c.c.drawPath(smooth([(70, 44), (350, 37), (630, 44), (654, 74), (655, 170), (628, 200), (350, 206), (72, 200), (45, 170), (46, 74)]), stroked(2, "#5f5342", 0.7))
    c.flat(rect(22, 146, 678, 159), "#43525c")
    c.flat(rect(22, 146, 678, 149), "#8fa0a6")
    save(c, "van-pare-soleil", True)


def mirror():
    """The shelves behind you, and the back windows left open so that the sky shows through."""
    c = Canvas(768, 256, 57)
    frame = rect(12, 10, 756, 246, 44)
    c.flat(frame, "#25262e")
    c.c.drawPath(rect(16, 14, 752, 242, 40), stroked(3, "#7d828c", 0.8))
    with within(c, rect(34, 30, 734, 226, 30)):
        c.flat(rect(0, 0, 768, 256), "#4b352a")
        c.flat(cut((0, 256), (290, 176), (478, 176), (768, 256)), "#6a4c38")
        for s in (-1, 1):
            for row in range(4):
                for i in range(15):  # rows of books running to the vanishing point
                    f0, f1 = 1 - i / 15 * 0.72, 1 - (i + 0.86) / 15 * 0.72
                    x0, x1 = 384 + s * 370 * f0, 384 + s * 370 * f1
                    up, yb = -150 + row * 78 + c.rng.uniform(0, 16), -150 + row * 78 + 62
                    c.flat(cut((x0, 118 + up * f0), (x1, 118 + up * f1), (x1, 118 + yb * f1), (x0, 118 + yb * f0)), BOOKS[int(c.rng.integers(len(BOOKS)))])
                y = -150 + row * 78 + 62
                c.flat(cut((384 + s * 384, 118 + y * 1.02), (384 + s * 100, 118 + y * 0.28), (384 + s * 100, 120 + y * 0.28 + 2), (384 + s * 384, 118 + y * 1.02 + 11)), "#b58a5a")
        c.flat(rect(282, 60, 486, 180), "#cdbf9b")
        glow(c, 384, 40, 420, "#ffb04a", 0.5)
        for x in (296, 390):
            hole(c, rect(x, 74, x + 82, 146, 9))
            rim(c, rect(x, 74, x + 82, 146, 9), 5, RUBBER)
        c.flat(ellipse(384, 58, 22, 11), "#ffe0a0")
        c.flat(cut((34, 200), (150, 30), (196, 30), (60, 230)), "#ffffff", 0.12)
    save(c, "van-retro", True)


def seat():
    """Passenger's seat, seen from the wheel: her cardigan, and the books people gave back."""
    c = Canvas(400, 512, 58)
    leather = ["#6a4d3d", "#4d372d", "#73573f"]
    back_ = [(62, 70), (120, 22), (200, 14), (280, 22), (338, 70), (356, 220), (350, 372), (200, 384), (50, 372), (44, 220)]
    shape(c, back_, "#5b4235", leather, angle=86, size=26, feather=5)
    c.stroke([(66, 90), (56, 230), (64, 366)], 7, "#8a6a52", dry=0.4, alpha=0.8)
    c.stroke([(334, 90), (344, 230), (336, 366)], 7, "#33241f", dry=0.4, alpha=0.8)
    # cardigan on the shoulders of the seat, sleeves hanging
    moss, mosses, rib = "#66755a", ["#74846a", "#586850", "#7f8e72"], "#4c5b45"
    shape(c, [(70, 62), (124, 18), (168, 10), (200, 78), (232, 10), (276, 18), (330, 62), (322, 180), (312, 286), (200, 296), (88, 286), (78, 180)], moss, mosses, angle=87, size=17, feather=4)
    for s, arm_ in ((-1, [(98, 34), (46, 84), (26, 190), (22, 300), (66, 306), (84, 200), (104, 120)]), (1, [(302, 34), (354, 84), (376, 180), (366, 268), (322, 262), (318, 190), (296, 120)])):
        shape(c, arm_, moss, mosses, angle=90 + s * 7, size=14, feather=4)
        y = 296 if s < 0 else 258
        c.stroke([(200 + s * 176, y), (200 + s * 156, y + 5), (200 + s * 134, y)], 21, rib, dry=0.15, taper=0.04)
    c.stroke([(92, 284), (200, 294), (308, 284)], 20, rib, dry=0.15, taper=0.03)
    for x in list(range(96, 190, 11)) + list(range(216, 310, 11)):
        c.pencil([(x, 60), (x + 1, 170), (x - 1, 276)], "#3f4d39", 2, 0.4)
    c.stroke([(166, 10), (184, 50), (200, 86), (201, 190), (199, 292)], 15, rib, dry=0.12, taper=0.02)
    c.stroke([(234, 10), (218, 46), (206, 84)], 15, rib, dry=0.12, taper=0.02)
    for y in (112, 156, 200, 244):
        c.fill(ellipse(200, y, 6.5, 6.5), "#c9b98e", angle=20, size=5, feather=1)
    shape(c, [(20, 366), (200, 340), (380, 366), (394, 436), (384, 506), (200, 510), (16, 506), (6, 436)], "#644838", leather, angle=4, size=24, feather=4)
    y = 486
    for w, h, col, dx in ((206, 34, "#7d3b34", 0), (184, 27, "#37474f", 8), (196, 36, "#8a7440", -8), (156, 24, "#a3917a", 12), (172, 28, "#2f5561", -3)):
        x = 196 - w / 2 + dx
        shape(c, rect(x, y - h, x + w, y, 4), col, angle=1, size=10, feather=2)
        c.fill(rect(x + 8, y - h + 5, x + 22, y - 5), "#e2d5b0", angle=0, size=6, feather=1)
        y -= h
    for x in (152, 236):
        c.stroke([(x, y - 3), (x + 2, 410), (x - 1, 488)], 12, "#3b2720", dry=0.12, taper=0.01)
    c.fill(rect(145, 394, 163, 420, 3), "#c9b98e", angle=0, size=6, feather=1)
    c.fill(turned(rect(232, y - 22, 292, y + 6, 2), -12, 262, y), "#efe4c4", angle=0, size=7, feather=1.6)
    save(c, "van-siege", True)


def boards():
    """Floor: planks and a rag rug. 2 m wide, 2.9 m long."""
    c = Canvas(353, 512, 64)
    sheet(c, rect(-20, -20, 380, 540), "#5e4636", ((200, 260), (1, 0.4), 200, "#46332a", 0.8), grain=False)
    for x in range(0, 360, 29):
        c.pencil([(x, 0), (x + 1, 256), (x, 512)], "#2c2020", 2.6, 0.7)
    rug = rect(116, 60, 238, 456, 5)
    c.fill(rug, "#6b4a3a", angle=1, size=14, feather=4)
    with within(c, rug):
        for i, y in enumerate(range(66, 460, 15)):
            c.stroke([(110, y), (177, y + 2), (244, y)], 13, ["#8d5a48", "#4d6a70", "#b5a37c", "#2c3f5a", "#5f6b52"][(i * 3) % 5], dry=0.3, taper=0.02)
    for y in (54, 460):
        for x in range(120, 238, 8):
            c.pencil([(x, y), (x + 1, y + 4), (x, y + 9)], "#c9b98e", 2, 0.8)
    save(c, "van-plancher", True)


def strapped():
    c = Canvas(400, 360, 59)
    y = 350
    for w, h, col, dx in ((330, 58, "#2f5561", 0), (290, 44, "#8a4238", 10), (310, 62, "#6f7a52", -10), (250, 40, "#cfc3a4", 14), (276, 50, "#2c3f5a", -6)):
        x = 196 - w / 2 + dx
        book = cut((x, y - h), (x + w, y - h + 1), (x + w - 1, y), (x + 1, y))
        sheet(c, book, col, ((x + w * 0.6, y - h / 2), (1, 0.3), w * 0.45, toward(col, -0.42), 0.9))
        c.flat(rect(x, y - h, x + w, y - h + 4), toward(col, 0.3))
        for bx in (22, w - 30):
            c.flat(rect(x + bx, y - h, x + bx + 6, y), "#d9c594", 0.85)
        c.flat(rect(x + w * 0.38, y - h * 0.7, x + w * 0.64, y - h * 0.32), "#efe6cc")
        y -= h
    c.flat(turned(cut((120, y - 14), (192, y - 14), (192, y + 30), (120, y + 30)), -9, 150, y), "#efe6cc")
    for x in (112, 270):
        c.flat(rect(x - 9, y - 4, x + 9, 352), "#6b4430")
        c.flat(rect(x + 3, y - 4, x + 9, 352), "#432a20")
    c.flat(rect(256, 150, 284, 188, 3), "#cbb98a")
    c.flat(rect(262, 156, 278, 182, 2), "#432a20")
    c.c.drawPath(smooth([(112, y - 2), (150, y - 28), (232, y - 28), (270, y - 2)], False), stroked(13, "#6b4430"))
    save(c, "van-livres", True)


def curtain():
    c = Canvas(180, 512, 60)
    cloth = [(6, 0), (150, 6), (168, 90), (120, 210), (92, 270), (116, 380), (124, 506), (8, 508), (4, 250)]
    c.fill(cloth, "#9c5f56", angle=88, size=17, tones=["#ab7064", "#87504c", "#b88274"], feather=5)
    for k in range(5):
        c.stroke([(18 + k * 28, 4), (14 + k * 17, 260), (16 + k * 21, 506)], 8, "#6f3f42", dry=0.55, alpha=0.7)
    c.dabs(cloth, ["#e8d5b4"], 60, 4, long=1.0)
    c.stroke([(2, 256), (50, 268), (98, 254)], 14, "#e0cfa8", dry=0.2)
    save(c, "van-rideau", True)


def knob():
    """The second gear is worn off."""
    c = Canvas(256, 256, 61)
    ball = ellipse(128, 128, 118, 118)
    sheet(c, ball, "#3a3338", ((170, 128), (1, 0.6), 90, "#211d22", 0.9), grain=False)
    for box_ in ((79, 74, 85, 182), (125, 74, 131, 182), (171, 74, 177, 182), (82, 125, 174, 131)):
        c.flat(rect(*box_, 2), "#e4dcc2")
    for t, x, y in (("1", 60, 66), ("3", 112, 58), ("4", 146, 200), ("R", 196, 66)):
        c.flat(word(t, CABIN, 34, x, y), "#e4dcc2")
    c.flat(cut((44, 176), (70, 160), (104, 172), (108, 200), (82, 218), (52, 204)), "#6b5a50")
    c.flat(cut((40, 110), (62, 66), (98, 40), (104, 48), (72, 74), (50, 112)), "#8f848a", 0.7)
    save(c, "van-pommeau", True)


def knit():
    """Tiling ribs for the mittens, pale enough to take any colour."""
    c = Canvas(256, 256, 62)
    c.c.clear(skia.Color(232, 230, 224))
    for x in range(0, 256, 32):
        c.flat(rect(x + 18, -2, x + 32, 260), "#c9c5ba")
        for y in range(0, 256, 32):  # a stitch, now and then
            c.flat(cut((x + 2, y + 4), (x + 9, y + 12), (x + 16, y + 4), (x + 9, y + 17)), "#d6d3c9")
    save(c, "van-tricot")


def grime():
    """Windscreen: salt and dust, except where the wipers go."""
    c = Canvas(1024, 430, 63)
    c.flat(rect(0, 0, 1024, 430), "#e9e4d2", 0.13)
    c.dabs(rect(0, 0, 1024, 430), ["#d9d2ba", "#b9b196"], 26, 3, long=1.3)
    k = 1024 / 1.9
    for x in (-0.36, 0.5):
        px, r = (x + 0.95) * k, 0.62 * k
        wedge = skia.Path().moveTo(px, 440).arcTo(skia.Rect.MakeLTRB(px - r, 440 - r, px + r, 440 + r), 188, 156, False).close()
        c.c.drawPath(wedge, skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kDstOut, Color=skia.Color(0, 0, 0, 232)))
        arc = skia.Path().addArc(skia.Rect.MakeLTRB(px - r, 440 - r, px + r, 440 + r), 188, 156)
        c.c.drawPath(arc, stroked(2.4, "#fbf6e6", 0.4))
    save(c, "van-vitre")


# ---- the post van, on the same sheet of metres as the library ----
RED = "#8b3231"
POST_AXLES = (-1.32, 1.3)


def post_cell(w, seed):
    c = Canvas(w, 512, seed)
    whole, Y = rect(-30, -30, w + 30, 540), lambda y: (TOP - y) * PX
    sheet(c, whole, RED, ((w * 0.64, 200), (1, 0.42), w * 0.4, "#6f2529", 0.8), ((w * 0.3, 260), (-1, 0.5), w * 0.3, "#7a292b", 0.7), ((w / 2, Y(1.1)), (0.01, -1), 70, "#a5463c", 0.6))
    c.flat(rect(-30, -30, w + 30, Y(1.86)), "#74292b")
    c.flat(rect(-30, Y(1.86), w + 30, Y(1.838)), "#d08268")  # the shoulder catches the light
    c.plane(whole, (w / 2, 520), (0, -1), 120, "#66503f", 0.8)  # every lane of the island, six days a week
    return c


def post_side(right, seed):
    c = post_cell(SIDE, seed)
    X = (lambda z: (2.5 - z) * PX) if right else (lambda z: (z + 2.5) * PX)
    Y = lambda y: (TOP - y) * PX
    line = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], False)
    dark, pale = "#3f1519", "#d98d74"
    joint(c, carve([(X(-1.04), Y(0.52)), (X(-1.04), Y(1.32)), (X(-0.8), Y(1.825)), (X(-0.15), Y(1.825)), (X(-0.15), Y(0.52))], 16), dark, pale)
    c.c.drawPath(line((X(-0.02), Y(1.84)), (X(-0.02), Y(0.45))), stroked(1.8, dark, 0.6))
    c.c.drawPath(line((X(-2.1), Y(1.05)), (X(-1.12), Y(1.17))), stroked(2, dark, 0.7))  # where the bonnet shuts
    for x0, x1, y in ((-2.2, -1.06, 1.12), (-1.02, -0.17, 1.12), (-0.11, 2.1, 1.12)):
        c.flat(rect(X(x0), Y(y + 0.028), X(x1), Y(y - 0.028)), "#d9b765")
        c.flat(rect(X(x0), Y(y - 0.016), X(x1), Y(y - 0.028)), "#a8853f")
    c.flat(rect(X(-0.36), Y(1.235), X(-0.22), Y(1.2), 4), "#8d897c")
    c.flat(rect(X(-0.36), Y(1.235), X(-0.22), Y(1.222), 3), "#efe9d8")
    c.flat(word("Post", CABIN, 104, X(1.02) + 4, Y(1.5) + 4), "#5a1d20")
    c.flat(word("Post", CABIN, 104, X(1.02), Y(1.5)), "#ecdcae")
    c.flat(word("Lossay", CABIN, 40, X(0.42) + 2, Y(0.97) + 2), "#5a1d20")
    c.flat(word("Lossay", CABIN, 40, X(0.42), Y(0.97)), "#d9b765")
    if not right:
        cap = ellipse(X(1.86), Y(0.95), 15, 15)
        c.flat(cap, "#6a2528")
        joint(c, cap, dark, pale)
    for a in POST_AXLES:
        c.c.drawPath(ellipse(X(a), Y(0.38), 101, 101), stroked(3, "#c06a58", 0.8))
        c.c.drawPath(ellipse(X(a), Y(0.38), 96, 96), stroked(9, "#31131a"))
        for t in c.rng.uniform(0.15, math.pi - 0.15, 5):
            c.dabs(ellipse(X(a) + 102 * math.cos(t), Y(0.38) - 102 * math.sin(t), 7, 5), RUST, 2, 6, long=1.4)
        hole(c, ellipse(X(a), Y(0.38), 92, 92))
    window(c, carve([(X(-0.98), Y(1.28)), (X(-0.98), Y(1.38)), (X(-0.775), Y(1.785)), (X(-0.21), Y(1.785)), (X(-0.21), Y(1.28))], 17), 9)
    return c


def post_back():
    c = post_cell(WIDE, 73)
    X, Y = lambda x: (x + 1.1) * PX, lambda y: (TOP - y) * PX
    dark, pale = "#3f1519", "#d98d74"
    joint(c, rect(X(-0.77), Y(1.86), X(0.77), Y(0.55), 14), dark, pale)
    c.flat(rect(X(-0.012), Y(1.86), X(0.012), Y(0.55)), "#2c1014")
    c.flat(rect(X(0.012), Y(1.86), X(0.02), Y(0.55)), pale, 0.6)
    for s in (-1, 1):
        for y in (1.72, 1.2, 0.72):
            c.flat(rect(X(s * 0.79), Y(y + 0.045), X(s * 0.7), Y(y - 0.045), 4), "#5a1d20")
            c.flat(rect(X(s * 0.79), Y(y + 0.045), X(s * 0.7), Y(y + 0.02), 3), "#b8604f")
        window(c, rect(X(s * 0.1), Y(1.77), X(s * 0.64), Y(1.36), 16), 8)
    c.flat(rect(X(0.05), Y(1.24), X(0.095), Y(1.04), 5), "#c9c2ae")
    c.flat(word("Post", CABIN, 52, X(-0.38) + 2, Y(1.13) + 2), "#5a1d20")
    c.flat(word("Post", CABIN, 52, X(-0.38), Y(1.13)), "#ecdcae")
    c.plane(rect(-20, Y(1.0), WIDE + 20, 530), (229, 540), (0.04, -1), 150, "#8a7460", 0.7)  # what its own wheels throw up
    c.flat(rect(X(-0.29), Y(0.8), X(0.29), Y(0.67), 4), "#d2b04e")
    c.flat(word("L55 AYP", CABIN, 26, X(0), Y(0.735)), "#26242a")
    return c


def post_front():
    c = post_cell(WIDE, 74)
    X, Y = lambda x: (1.1 - x) * PX, lambda y: (TOP - y) * PX
    c.flat(rect(X(-0.44), Y(0.98), X(0.44), Y(0.72), 16), "#1f1519")  # the bars stand in front of it, see traffic.js
    c.flat(rect(X(-0.28), Y(0.655), X(0.28), Y(0.53), 4), "#e2dac2")
    c.flat(word("L55 AYP", CABIN, 25, X(0), Y(0.592)), "#26242a")
    h = carve([(X(-0.77), Y(1.345)), (X(-0.69), Y(1.775), 26), (X(0), Y(1.795), 60), (X(0.69), Y(1.775), 26), (X(0.77), Y(1.345)), (X(0), Y(1.325), 60)], 22)
    window(c, h, 10)
    return c


def post_top():
    c = post_cell(SIDE, 75)
    X, Z = lambda z: (z + 2.5) * PX, lambda x: (x + 1.1) / 2.46 * 512
    sheet(c, rect(-20, -20, SIDE + 20, 540), "#8b3231", ((X(0.9), 256), (1, 0.35), 300, "#74292b", 0.8), ((X(-1.5), 200), (-1, 0.3), 160, "#a5463c", 0.7))
    line = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], False)
    for s in (-1, 1):  # the bonnet between its wings
        joint(c, line((X(-2.2), Z(s * 0.46)), (X(-1.3), Z(s * 0.62))), "#3f1519", "#d98d74")
    joint(c, line((X(-1.3), Z(-0.62)), (X(-1.3), Z(0.62))), "#3f1519", "#d98d74")
    c.dabs(rect(X(-0.6), 60, SIDE, 440), ["#b9a98c", "#a08a72"], 9, 10, long=1.4)  # gulls
    return c


def post_van():
    cells = [post_side(True, 71), post_side(False, 72), post_back(), post_front(), post_top()]
    glass(cells, "van-poste-verre", 0.6, 3)
    img = np.ascontiguousarray(np.hstack([k.pixels() for k in cells]))
    skia.Image.fromarray(img, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType).save(ROOT + "art/van-poste.webp", skia.kWEBP, 90)


# ---- Rhona's Hillman, on the same sheet of metres, 30 cm higher than it stands (src/world/hillman.js) ----
DUCK, FLAKED = "#93b3ae", ["#8a5138", "#74412f", "#a06242"]


def rusted(c, pts, ink=None):
    """Where the paint has let go. The rust is a plane of its own, with crumbs along its edge."""
    x, y = np.array(pts, float).T
    k = np.linspace(0, len(pts), 26, endpoint=False)
    x, y = (np.interp(k, range(len(pts) + 1), np.r_[v, v[0]]) + c.rng.normal(0, 4.5, 26) for v in (x, y))
    path = smooth(list(zip(x, y)))
    sheet(c, path, ink or FLAKED[0], ((path.getBounds().centerX(), path.getBounds().centerY()), (0.4, 1), max(24, path.getBounds().height() * 0.7), FLAKED[1], 0.9))
    for x, y in pts:
        c.dabs(ellipse(x, y, 22, 16), FLAKED, 5, 6, long=1.3)


def car_cell(w, seed):
    c = Canvas(w, 512, seed)
    whole, Y = rect(-30, -30, w + 30, 540), lambda y: (TOP - y) * PX
    sheet(c, whole, DUCK, ((w * 0.62, 300), (1, 0.42), w * 0.4, "#7b9b9a", 0.8), ((w * 0.3, 320), (-1, 0.5), w * 0.3, "#83a4a1", 0.7), ((w / 2, Y(0.98)), (0.01, -1), 46, "#b3cdc4", 0.7))
    c.plane(whole, (w / 2, Y(0.47)), (0, -1), 76, "#7a4a35", 0.95)  # it goes from below
    return c


def car_side(right, seed):
    c = car_cell(SIDE, seed)
    X = (lambda z: (2.5 - z) * PX) if right else (lambda z: (z + 2.5) * PX)
    Y = lambda y: (TOP - y) * PX
    line = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], False)
    dark, pale = "#33474a", "#d3e4da"
    doors = [carve([(X(-0.62), Y(0.54)), (X(-0.66), Y(1.22)), (X(-0.4), Y(1.69)), (X(0.13), Y(1.69)), (X(0.13), Y(0.54))], 14), carve([(X(0.17), Y(0.54)), (X(0.17), Y(1.69)), (X(0.72), Y(1.69)), (X(0.86), Y(1.2)), (X(0.7), Y(0.54))], 14)]
    if right:  # this door comes off another car
        sheet(c, doors[0], "#d8ccae", ((X(-0.3), Y(0.9)), (1, 0.4), 90, "#b8a983", 0.8), ((X(-0.2), Y(0.58)), (0, -1), 40, "#7a4a35", 0.8))
    for d in doors:
        joint(c, d, dark, pale)
    c.flat(rect(X(-1.86), Y(1.045), X(1.86), Y(1.02)), "#cfccbd")
    c.flat(rect(X(-1.86), Y(1.028), X(1.86), Y(1.02)), "#80827c")
    if right:
        c.flat(rect(X(-0.63), Y(1.06), X(0.13), Y(1.01)), "#d8ccae")
    for z in (0.0, 0.62):
        c.flat(rect(X(z), Y(1.16), X(z + 0.11), Y(1.13), 4), "#8d897c")
        c.flat(rect(X(z), Y(1.16), X(z + 0.11), Y(1.15), 3), "#efe9d8")
    for pts in ([(-1.62, 0.95), (-1.5, 1.02), (-1.2, 1.03), (-0.92, 0.93), (-0.86, 0.72), (-0.98, 0.52), (-1.6, 0.52)], [(0.78, 0.7), (0.9, 0.94), (1.2, 1.0), (1.5, 0.92), (1.62, 0.66), (1.5, 0.5), (0.86, 0.5)],
                [(-1.98, 0.84), (-1.8, 0.9), (-1.72, 0.72), (-1.8, 0.55), (-1.98, 0.56)], [(0.2, 0.62), (0.44, 0.7), (0.66, 0.58), (0.5, 0.48), (0.22, 0.48)]):
        rusted(c, [(X(z), Y(y)) for z, y in pts])
    for a in (-1.22, 1.18):
        arch = carve([(X(a - 0.42), Y(0.4)), (X(a - 0.38), Y(0.74), 40), (X(a), Y(0.9), 90), (X(a + 0.38), Y(0.74), 40), (X(a + 0.42), Y(0.4))], 10)
        c.c.drawPath(arch, stroked(9, "#3a2722"))
        hole(c, arch)
    window(c, carve([(X(-0.56), Y(1.31)), (X(-0.36), Y(1.65)), (X(0.09), Y(1.66)), (X(0.09), Y(1.31))], 13), 7)
    window(c, carve([(X(0.2), Y(1.31)), (X(0.2), Y(1.66)), (X(0.66), Y(1.64)), (X(0.8), Y(1.31))], 13), 7)
    return c


def car_back():
    c = car_cell(WIDE, 93)
    X, Y = lambda x: (x + 1.1) * PX, lambda y: (TOP - y) * PX
    joint(c, carve([(X(-0.5), Y(0.62)), (X(-0.46), Y(1.2)), (X(0.46), Y(1.2)), (X(0.5), Y(0.62))], 20), "#33474a", "#d3e4da")
    rusted(c, [(X(-0.7), Y(0.72)), (X(-0.5), Y(0.86)), (X(-0.2), Y(0.74)), (X(-0.3), Y(0.5)), (X(-0.7), Y(0.5))])
    rusted(c, [(X(0.36), Y(0.94)), (X(0.6), Y(1.02)), (X(0.72), Y(0.8)), (X(0.5), Y(0.62)), (X(0.38), Y(0.7))])
    c.flat(rect(X(-0.25), Y(0.88), X(0.25), Y(0.77), 4), "#1d1f24")
    c.flat(word("JS 3307", CABIN, 21, X(0), Y(0.825)), "#cfc9b8")
    h = carve([(X(-0.5), Y(1.3)), (X(-0.42), Y(1.62)), (X(0.42), Y(1.62)), (X(0.5), Y(1.3))], 16)
    hole(c, h)  # no glass: this is the way in
    rim(c, h, 7, RUBBER)
    for x, y in ((-0.32, 1.27), (0.05, 1.26), (0.3, 1.27)):  # and they do not wipe their feet
        c.dabs(ellipse(X(x), Y(y - 0.03), 14, 16), ["#ece6d4", "#d9d2bc"], 4, 7, long=1.8)
    return c


def car_front():
    c = car_cell(WIDE, 94)
    X, Y = lambda x: (1.1 - x) * PX, lambda y: (TOP - y) * PX
    c.flat(carve([(X(-0.4), Y(0.66)), (X(-0.44), Y(0.84), 24), (X(-0.3), Y(0.92), 24), (X(0.3), Y(0.92), 24), (X(0.44), Y(0.84), 24), (X(0.4), Y(0.66))], 12), "#1c1a1e")
    rusted(c, [(X(0.44), Y(0.74)), (X(0.62), Y(0.78)), (X(0.74), Y(0.62)), (X(0.6), Y(0.48)), (X(0.42), Y(0.5))])
    c.flat(rect(X(-0.25), Y(0.62), X(0.25), Y(0.51), 4), "#1d1f24")
    c.flat(word("JS 3307", CABIN, 21, X(0), Y(0.565)), "#cfc9b8")
    window(c, carve([(X(-0.55), Y(1.32)), (X(-0.47), Y(1.65)), (X(0.47), Y(1.65)), (X(0.55), Y(1.32))], 18), 8)
    return c


def car_top():
    c = Canvas(SIDE, 512, 95)
    X, Z = lambda z: (z + 2.5) * PX, lambda x: (x + 1.1) / 2.46 * 512
    sheet(c, rect(-20, -20, SIDE + 20, 540), "#a5c1ba", ((X(0.6), 200), (1, 0.4), 210, "#87a7a4", 0.8), ((X(-1.2), 220), (-1, 0.3), 130, "#8dada9", 0.8))
    line = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], False)
    for s in (-1, 1):
        joint(c, line((X(-1.96), Z(s * 0.34)), (X(-0.98), Z(s * 0.56))), "#33474a", "#d3e4da")
        joint(c, line((X(1.32), Z(s * 0.5)), (X(1.94), Z(s * 0.44))), "#33474a", "#d3e4da")
    joint(c, line((X(-0.98), Z(-0.56)), (X(-0.98), Z(0.56))), "#33474a", "#d3e4da")
    rusted(c, [(X(-1.92), Z(0.1)), (X(-1.76), Z(-0.24)), (X(-1.5), Z(-0.3)), (X(-1.42), Z(0.0)), (X(-1.6), Z(0.26)), (X(-1.84), Z(0.3))])
    rusted(c, [(X(1.5), Z(-0.62)), (X(1.7), Z(-0.4)), (X(1.95), Z(-0.44)), (X(1.95), Z(-0.7))])
    rusted(c, [(X(0.52), Z(0.28)), (X(0.7), Z(0.16)), (X(0.86), Z(0.34)), (X(0.7), Z(0.48))])
    c.dabs(rect(X(-0.4), Z(-0.5), X(0.9), Z(0.5)), ["#ece6d4", "#d9d2bc"], 16, 12, long=1.5)
    c.dabs(rect(X(-1.9), Z(-0.6), X(1.9), Z(0.6)), ["#8c9a5c", "#a9a765", "#6f8052"], 34, 13, long=1.3)  # moss and lichen
    return c


def hillman():
    cells = [car_side(True, 91), car_side(False, 92), car_back(), car_front(), car_top()]
    glass(cells, "hillman-verre", 0.8, 3)
    img = soften(np.hstack([k.pixels() for k in cells]))
    skia.Image.fromarray(img, skia.kRGBA_8888_ColorType, skia.kUnpremul_AlphaType).save(ROOT + "art/hillman.webp", skia.kWEBP, 90)


def headlamp():
    """Ribbed glass, painted already bright. The game tints it."""
    c = Canvas(256, 256, 78)
    c.fill(ellipse(128, 128, 120, 120), "#d9d3bf", angle=88, size=22, tones=["#e8e3d2", "#c4bda8", "#f1ecdd"], feather=3)
    for x in range(40, 226, 23):
        h = math.sqrt(max(0, 112 ** 2 - (x - 128) ** 2))
        c.stroke([(x, 128 - h), (x + 1, 128), (x, 128 + h)], 7, "#a39c8a", dry=0.45, taper=0.1, alpha=0.6)
    c.fill(ellipse(128, 128, 46, 42), "#fbf6e8", angle=20, size=12, feather=8)
    c.stroke([(62, 92), (84, 62), (122, 46)], 13, "#ffffff", dry=0.3, alpha=0.9)
    rim(c, ellipse(128, 128, 117, 117), 9, "#7d7768")
    save(c, "van-phare")


def map_icon():
    """The van seen from very far above, on Ishbel's map."""
    c = Canvas(340, 256, 77)
    body_ = [(26, 60), (60, 40), (230, 40), (262, 58), (284, 122), (314, 140), (318, 204), (20, 204), (18, 120)]
    c.fill(body_, "#f3ead0", angle=2, size=16, feather=7, under=1)
    c.fill([(34, 66), (66, 52), (224, 52), (250, 66), (272, 130), (30, 134)], CREAM, angle=2, size=15, tones=CREAMS, feather=3)
    c.fill([(28, 130), (272, 128), (302, 146), (306, 196), (30, 196)], GREEN, angle=2, size=14, tones=GREENS, feather=3)
    c.fill(rect(206, 68, 246, 116, 8), "#33454f", angle=20, size=10, feather=2)
    c.fill(rect(48, 70, 98, 112, 8), "#ffc067", angle=20, size=10, tones=["#ffd592"], feather=2)
    c.fill([(70, 44), (96, 20), (150, 24), (178, 44)], "#6d4138", angle=8, size=10, feather=3)
    for x in (84, 246):
        c.fill(ellipse(x, 200, 30, 30), "#2a2a33", angle=30, size=11, feather=3)
        c.fill(ellipse(x, 200, 13, 13), CREAM, angle=30, size=7, feather=2)
    c.save(ROOT + "art/carte-van.webp", 92)


def cassette(name, title, under, plastic, stripe, pencil="#33303f"):
    """One of the tapes that go in the wireless. The label is written by whoever made it."""
    c = Canvas(440, 288, sum(map(ord, name)))
    shell = rect(8, 10, 432, 278, 20)
    c.fill(shell, plastic, angle=4, size=22, tones=[toward(plastic, 0.12), toward(plastic, -0.16)], feather=2, light=0.25)
    c.fill([(96, 278), (112, 226), (328, 226), (344, 278)], toward(plastic, -0.2), angle=2, size=12, feather=1.5)
    for x, y in ((28, 30), (412, 30), (28, 258), (412, 258), (220, 252)):
        c.flat(ellipse(x, y, 6, 6), toward(plastic, -0.35))
        c.flat(ellipse(x - 1, y - 1.5, 3, 2.4), toward(plastic, 0.4))
    paper = rect(38, 28, 402, 206, 9)
    c.fill(paper, "#e9dfc3", angle=3, size=20, tones=["#f3ebd4", "#d8caa6"], feather=1.6)
    c.flat(rect(38, 100, 402, 116), stripe)
    c.flat(rect(38, 122, 402, 126), stripe, 0.7)
    c.flat(word(title, HAND, min(62, 920 / len(title)), 220, 66, -1.5), pencil)
    if under:
        c.flat(word(under, HAND, 34, 220, 188, 1), pencil, 0.85)
    hole_ = rect(112, 108, 328, 172, 30)
    c.fill(hole_, "#2a2a33", angle=0, size=10, feather=1.4)
    c.fill(rect(170, 116, 270, 164, 8), "#574637", angle=88, size=9, tones=["#6a5644"], feather=1)  # the tape, more of it on one side
    for x, r in ((144, 21), (296, 21)):
        c.fill(ellipse(x, 140, r, r), "#e6dcc0", angle=30, size=7, feather=1)
        c.flat(ellipse(x, 140, 9, 9), "#2a2a33")
        for k in range(6):
            a = k * math.pi / 3
            c.flat(turned(rect(x - 2.5, 140 - 14, x + 2.5, 140 - 8), math.degrees(a), x, 140), "#2a2a33")
    save(c, f"van-cassette-{name}", True)


def cassettes():
    cassette("ete", "Kilmoran, août 74", "Ishbel", "#4b6d6a", "#c9a24a")
    cassette("brahms", "Brahms, pour pédaler", "", "#3b3a44", "#7d3b34", "#2c3f5a")
    cassette("selon", "SELON", "sans D. / avec D.", "#b5a98c", "#2f5561", "#7d3b34")


def wireless():
    """The set in the dashboard, taken out of it, for the satchel."""
    c = Canvas(440, 300, 81)
    r = rect(10, 60, 430, 268, 16)
    c.fill(r, "#3a332f", angle=0, size=20, tones=["#463d37", "#2c2623"], feather=2, light=0.3)
    c.fill(rect(88, 86, 352, 148, 6), "#d9c995", angle=0, size=14, tones=["#e6d9ae", "#c9b67d"], feather=1.6)
    for i in range(13):
        c.pencil([(106 + i * 19, 98), (106 + i * 19, 116 if i % 3 else 126)], "#4a3a30", 2.6, 0.85)
    c.stroke([(196, 90), (197, 145)], 6, "#a33d34", dry=0)
    c.fill(rect(120, 168, 320, 190, 5), "#1f1b1c", angle=0, size=8, feather=1)  # where the tapes go in
    for x in (48, 392):
        c.fill(ellipse(x, 164, 29, 29), "#b8ae95", angle=45, size=10, tones=["#d0c6ab", "#938a74"], feather=1.6)
        c.stroke([(x, 164), (x + 12, 146)], 5, "#4a3a30", dry=0)
    for i in range(4):
        c.fill(rect(126 + i * 50, 208, 164 + i * 50, 236, 5), "#c9bd9c", angle=90, size=8, tones=["#ded3b4"], feather=1.2)
    save(c, "van-radio", True)


def corner():
    """The van from behind, the way you see it on the road. It takes the place of the satchel in the corner while you drive."""
    c = Canvas(460, 560, 58)
    for x in (92, 368):
        c.fill(rect(x - 40, 470, x + 40, 552, 14), "#2a2a33", angle=88, size=18, tones=["#383843", "#1f1f27"], feather=2)
    # the load, under its tarpaulin, on the rack
    load = [(96, 92), (120, 46), (178, 20), (262, 16), (330, 44), (362, 92)]
    c.fill(load, "#7a4a3c", angle=12, size=26, tones=["#925d49", "#5a3430"], feather=3, light=0.3)
    c.stroke([(176, 24), (168, 56), (172, 92)], 6, "#d9c7a0", dry=0.1, taper=0.1)
    c.stroke([(276, 20), (290, 56), (288, 92)], 6, "#d9c7a0", dry=0.1, taper=0.1)
    for x in (70, 160, 300, 390):
        c.c.drawPath(smooth([(x, 72), (x, 108)], False), stroked(8, RUBBER))
    c.c.drawPath(smooth([(58, 76), (402, 76)], False), stroked(9, RUBBER))
    shape = skia.Path()
    shape.moveTo(28, 500)
    shape.lineTo(28, 300)
    shape.cubicTo(28, 200, 34, 160, 50, 134)
    shape.cubicTo(66, 104, 110, 94, 230, 94)
    shape.cubicTo(350, 94, 394, 104, 410, 134)
    shape.cubicTo(426, 160, 432, 200, 432, 300)
    shape.lineTo(432, 500)
    shape.quadTo(430, 516, 412, 516)
    shape.lineTo(48, 516)
    shape.quadTo(30, 516, 28, 500)
    shape.close()
    c.fill(shape, CREAM, angle=84, size=34, tones=CREAMS, feather=3, light=0.25)
    c.c.save()
    c.c.clipPath(shape, skia.ClipOp.kIntersect, True)
    c.fill(rect(10, 352, 450, 540), GREEN, angle=6, size=30, tones=GREENS, feather=2, light=0.2)
    c.flat(rect(10, 344, 450, 352), "#1b3236")
    c.flat(rect(10, 338, 450, 344), "#fbf3da")
    c.plane(rect(10, 352, 450, 540), (230, 530), (0.04, -1), 90, "#7f8570", 0.6)  # road dust
    c.c.restore()
    c.flat(word("Lossay Library", CABIN, 40, 232, 143), "#b7a67c")
    c.flat(word("Lossay Library", CABIN, 40, 230, 141), "#26504f")
    joint(c, rect(58, 170, 402, 482, 14))
    c.flat(rect(227, 170, 233, 482), "#1b3236")
    c.flat(rect(233, 170, 235, 482), "#efe6c9", 0.5)
    for x0 in (74, 246):
        pane = rect(x0, 190, x0 + 140, 316, 22)
        c.fill(pane, "#f0932e", angle=70, size=22, tones=["#ffb347", "#c45a10"], feather=1.5, light=0.3)
        c.c.save()
        c.c.clipPath(pane, skia.ClipOp.kIntersect, True)
        for y in (252, 312):  # the shelves
            x = x0 + 24
            while x < x0 + 114:
                w, h = c.rng.uniform(8, 14), c.rng.uniform(32, 44)
                c.flat(rect(x, y - h, x + w - 1.5, y), BOOKS[c.rng.integers(len(BOOKS))])
                x += w
            c.flat(rect(x0, y, x0 + 140, y + 6), "#5d3529")
        for a, b in ((x0 - 4, x0 + 30), (x0 + 144, x0 + 110)):  # the curtains
            c.fill([(a, 184), (b, 184), ((a + b) / 2 + (b - a) * 0.12, 252), (b - (b - a) * 0.3, 322), (a, 322)], "#a8554a", angle=88, size=10, tones=["#c06f5d", "#873f3b"], feather=1.5)
        c.c.restore()
        rim(c, pane, 9, RUBBER)
        c.stroke([(x0 + 20, 204), (x0 + 58, 200)], 5, "#fff4d8", dry=0.4, alpha=0.7)
    c.c.drawPath(smooth([(246, 372), (246, 408)], False), stroked(9, "#c9c2ae"))
    c.c.drawPath(smooth([(248, 376), (274, 388)], False), stroked(8, "#d6d0bd"))
    plate = rect(262, 432, 390, 464, 4)
    c.flat(plate, "#17191d")
    c.flat(word("BJS 284K", CABIN, 25, 326, 448), "#dcd6c4")
    for x in (43, 417):
        c.fill(rect(x - 11, 392, x + 11, 446, 8), "#97352f", angle=80, size=9, tones=["#c4504a", "#70262a"], feather=1.4)
        c.flat(rect(x - 5, 399, x - 1, 414, 2), "#f0b8a0", 0.8)
    bumper = rect(12, 498, 448, 526, 12)
    c.fill(bumper, "#b9b4a2", angle=2, size=14, tones=["#d9d4c0", "#8b887b"], feather=1.6, light=0.4)
    save(c, "van-coin", True)


def horn_button():
    """In the middle of the wheel. The sheep somebody drew in the dust of the back door, cast in the factory of nowhere."""
    c = Canvas(300, 300, 63)
    c.flat(ellipse(150, 150, 146, 146), "#7a3a35")
    disc = ellipse(150, 150, 126, 126)
    sheet(c, disc, "#e2d6b4", ((196, 150), (1, 0.5), 110, "#b3a57f", 0.8))
    c.c.drawPath(ellipse(150, 150, 110, 110), stroked(3, "#8f7055", 0.8))
    ink = "#26364f"
    cloud = [(146 + (56 + 6 * math.sin(k * 2.9)) * math.cos(k * math.tau / 11), 142 + (36 + 5 * math.cos(k * 3.7)) * math.sin(k * math.tau / 11)) for k in range(11)]
    for x in (112, 126, 162, 176):
        c.flat(cut((x, 166), (x + 9, 166), (x + 8, 208), (x + 1, 208)), ink)
    c.flat(smooth(cloud), ink)
    c.flat(cut((190, 112), (222, 116), (232, 134), (226, 150), (200, 146)), ink)
    c.flat(cut((190, 112), (180, 104), (196, 104)), ink)
    c.flat(ellipse(212, 128, 3, 3), "#e2d6b4")
    save(c, "van-moyeu", True)


def label():
    """On the key of the van."""
    c = Canvas(160, 300, 64)
    tag = cut((44, 14), (116, 14), (146, 52), (146, 286), (14, 286), (14, 52))
    sheet(c, tag, "#dccba0", ((92, 180), (1, 0.2), 80, "#b39d6e", 0.7))
    c.c.drawPath(ellipse(80, 46, 13, 13), stroked(7, "#8a3b38"))
    c.flat(word("BJS", HAND, 62, 80, 128, -4), "#26364f")
    c.flat(word("284 K", HAND, 58, 82, 188, -4), "#26364f")
    c.pencil([(36, 226), (80, 221), (126, 225)], "#26364f", 3)
    save(c, "van-etiquette", True)


PROPS = {"moyeu": horn_button, "etiquette": label, "fiches": card_box, "tampon": stamp, "crayons": pencils, "carte": chart, "carnet": notebook, "photo": camera, "thermos": thermos, "tasse": mug, "coquillage": shell_,
         "laine": wool, "frere": brother, "hareng": herring, "vignette": tax_disc, "marees": tides, "postale": postcard, "nocturne": night_card, "pare-soleil": visor, "retro": mirror, "siege": seat, "plancher": boards, "paroi": panel,
         "livres": strapped, "rideau": curtain, "pommeau": knob, "tricot": knit, "vitre": grime}
ART = {**PROPS, "cassettes": cassettes, "radio": wireless, "coin": corner, "poste": post_van, "hillman": hillman, "phare": headlamp, "carte-van": map_icon, "fond": rear_wall, "pare-brise": windscreen, "porte": door, "tableau": dashboard, "cadrans": dials, "lueur": halo, "bache": tarpaulin, "fumee": puff, "caisse": body, "rayons": shelves, "rideaux": curtains, "lampe": lamp}

if __name__ == "__main__":
    for name in sys.argv[1:] or ART:
        ART[name]()
