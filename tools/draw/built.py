"""Paints what people built on Lossay: walls of field stone, houses, the lighthouse, gates and signs.

    uv run --with skia-python --with numpy --with pillow tools/draw/built.py [name ...]

mur.webp          4.4 m of dry-stone wall unrolled: up one side, over the top, down the other. Tiles both ways.
mur-relief.png    how far each stone sticks out, the mesh is pushed out with it
maison.webp       doors, windows and small boards, cut out by CELLS in src/world/builders.js
phare.webp        the lighthouse tower unrolled, barriere.webp a field gate, panneau.webp the passing place sign
"""
import math
import sys

import numpy as np
import skia
from PIL import Image
from brush import Canvas, ellipse, smooth, toward
from plants import OUT, flat, save, walk

DRAW = {}
job = lambda f: DRAW.setdefault(f.__name__, f)
STONE = ["#7d7880", "#8f8886", "#69646f", "#a29a92", "#5c5764", "#87807a"]
LICHEN = ["#b0b394", "#a08246", "#c4c2ac", "#8f955f"]


def stone(c, x0, y0, x1, y1, tone, moss=0.0):
    """A field stone: strokes across it, a pale back, a dark belly, whatever grows on it."""
    rng = c.rng
    w, h = x1 - x0, y1 - y0
    n = 9
    pts = []
    for k in range(n):
        a = k / n * math.tau
        ex = lambda v: math.copysign(abs(v) ** 0.55, v)
        pts.append((x0 + w * (0.5 + 0.485 * ex(math.cos(a)) * rng.uniform(0.84, 1.05)), y0 + h * (0.5 + 0.485 * ex(math.sin(a)) * rng.uniform(0.76, 1.06))))
    shape = smooth(pts)
    c.fill(shape, tone, angle=rng.normal(4, 14), size=max(9, h * 0.24), dry=0.5, feather=3.5, light=0.42, spread=0.05, tones=[STONE[int(rng.integers(6))]])
    c.c.save()
    c.c.clipPath(shape, True)
    for _ in range(2):
        c.stroke([(x0 + w * 0.12, y1 - h * 0.1), (x0 + w * 0.5, y1 - h * 0.05), (x1 - w * 0.1, y1 - h * 0.14)], h * 0.2, "#3b3642", dry=0.85, alpha=0.8)
        c.stroke([(x0 + w * 0.14, y0 + h * 0.18), (x0 + w * 0.5, y0 + h * 0.1), (x1 - w * 0.2, y0 + h * 0.16)], h * 0.13, "#bfb6aa", dry=0.9, alpha=0.8)
    if rng.random() < 0.55:
        c.dabs(shape, LICHEN, int(rng.integers(2, 9)), rng.uniform(5, 12), long=1.1)
    if moss:
        for _ in range(int(3 + moss * 5)):
            x = rng.uniform(x0, x1)
            c.stroke([(x, y0 + h * rng.uniform(-0.05, 0.12)), (x + rng.normal(0, 9), y0 + h * rng.uniform(0.2, 0.55))], rng.uniform(9, 20), ["#4f5834", "#6b7040", "#3d4630"][int(rng.integers(3))], dry=0.8, taper=1)
    c.c.restore()


@job
def mur():
    W, H, M = 1760, 1040, 400  # M pixels to the metre
    c, rng = Canvas(W * 2, H, seed=6), np.random.default_rng(6)
    relief = np.zeros((H // 8, W * 2 // 8))
    c.c.clear(skia.Color(38, 33, 42))
    # Courses from the foot of one side, over the cope, to the foot of the other
    rows, y = [], 0
    while y < H - 40:
        side = abs(y - H / 2) / (H / 2)
        cope = side < 0.2
        h = 200 if cope else rng.uniform(54, 104) + 30 * side
        rows.append((y, h, cope))
        y += h
    k = H / y
    for y, h, cope in rows:
        y, h = y * k, h * k
        x = start = rng.uniform(0, W * 0.6)
        while x < start + W - 1:
            w = min(rng.uniform(1.1, 3.1) * (90 if cope else 78), start + W - x)
            if start + W - x - w < 60:
                w = start + W - x
            out = rng.uniform(0.45, 1)
            # Uneven courses that lean on each other. On the far side up is the other way.
            lift = 0 if cope else rng.normal(0, 7)
            c.c.save()
            if y < H / 2 and not cope:
                c.c.translate(0, 2 * y + h)
                c.c.scale(1, -1)
            c.c.clipRect(skia.Rect.MakeLTRB(*map(float, (x - 24, y - 40, x + w + 24, y + h + 40))))
            stone(c, x - 4, y - 5 + lift, x + w + 4, y + h + 5 + lift, STONE[int(rng.integers(6))], moss=(0.8 if cope else 0.25) * (rng.random() < 0.5))
            c.c.restore()
            yy, xx = np.mgrid[0:H // 8, 0:W * 2 // 8] * 8.0 + 4
            r = np.maximum(np.abs(xx - x - w / 2) / (w / 2), np.abs(yy - y - h / 2) / (h / 2))
            relief = np.maximum(relief, out * np.clip((1.02 - r) * 4, 0, 1) ** 0.6)
            x += w
    px = c.pixels().astype(float)
    # Each course starts somewhere else, so what ran over the edge fills the gap at its beginning
    a, b = px[:, :W], px[:, W:]
    bare = (np.abs(a[..., :3] - [38, 33, 42]).sum(-1) < 3)[..., None]
    wall = np.where(bare, b, a)
    Image.fromarray(wall[..., :3].astype(np.uint8)).save(OUT / "mur.webp", quality=86)
    both = np.maximum(relief[:, : W // 8], relief[:, W // 8:])
    Image.fromarray((both * 255).astype(np.uint8)).save(OUT / "mur-relief.png")


CELLS = {}  # name: x, y, w, h, the same as in builders.js


def cell(x, y, w, h):
    def wrap(f):
        CELLS[f.__name__] = (x, y, w, h, f)
        return f
    return wrap


rect = lambda a, b, cc, d: skia.Path().addRect(skia.Rect.MakeLTRB(*map(float, (a, b, cc, d))))
poly = lambda *pts: skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], True)


BONE = "#e9e2d2"


def sash(c, w, h, lit):
    """The two halves of a sash window. Its bars stand in the dark when there is a lamp behind."""
    bar, edge = (BONE, "#b9b0a6")
    for r in (rect(0, 0, 26, h), rect(w - 26, 0, w, h), rect(0, 0, w, 24), rect(0, h - 34, w, h), rect(0, h * 0.49 - 13, w, h * 0.49 + 13), rect(w / 2 - 7, 0, w / 2 + 7, h)):
        flat(c, r, bar)
    for r in (rect(26, 24, 32, h - 34), rect(w / 2 + 7, 24, w / 2 + 12, h - 34), rect(26, 24, w - 26, 31), rect(26, h * 0.49 + 13, w - 26, h * 0.49 + 20)):
        flat(c, r, "#7c3f1e" if lit else "#14161f")
    flat(c, rect(0, h * 0.49 + 9, w, h * 0.49 + 13), edge)


def room(c, w, h, lamp, stand=True):
    """A lit room in three inks, palest round the lamp."""
    c.c.clear(skia.Color(236, 142, 46))
    whole = rect(0, 0, w, h)
    c.plane(whole, (w * 0.5, h * 0.62), (0.15, 1), h * 0.5, "#c8661f", 0.9)
    c.plane(whole, (0, h * 0.1), (0.5, -0.6), h * 0.6, "#c8661f", 0.6)
    for r, tone in ((0.46, "#f7b04c"), (0.3, "#ffd07a"), (0.16, "#ffeab4")):
        r *= w
        c.fill([(lamp[0] + math.cos(a) * r * (1 + 0.05 * math.sin(a * 5)), lamp[1] + math.sin(a) * r) for a in np.linspace(0, math.tau, 11)[:-1]], tone, feather=1.5, angle=60, tones=[tone])
    flat(c, poly((lamp[0] - 40, lamp[1] + 12), (lamp[0] - 22, lamp[1] - 40), (lamp[0] + 22, lamp[1] - 40), (lamp[0] + 40, lamp[1] + 12)), "#fff6d8")
    if stand:
        flat(c, rect(lamp[0] - 4, lamp[1] + 12, lamp[0] + 4, lamp[1] + 74), "#7a3614")
        flat(c, rect(lamp[0] - 20, lamp[1] + 70, lamp[0] + 20, lamp[1] + 80), "#7a3614")


def curtain(c, w, h, side, reach, cloth, fold, tied):
    """One cloth cut in long folds, drawn aside."""
    x = lambda t: t * w if side < 0 else w - t * w
    low = reach * (0.42 if tied else 1)
    shape = [(x(0), 0), (x(reach), 0), (x(reach * 0.9), h * 0.3), (x(low), h * 0.62), (x(low * 1.25), h), (x(0), h)]
    c.fill(poly(*shape), cloth, feather=1, angle=88, tones=[fold])
    for k in (0.25, 0.52, 0.78):
        c.stroke([(x(reach * k), 0), (x(reach * k * 0.92), h * 0.32), (x(low * k), h * 0.62), (x(low * k * 1.2), h)], w * 0.028, fold, dry=0.1, taper=0.15)


def books(c, x0, x1, base, tall, tones, lean=0.05):
    """A row of spines, none the same height."""
    x = x0
    while x < x1 - 9:
        wide, high = c.rng.uniform(11, 24), tall * c.rng.uniform(0.62, 1)
        tilt = c.rng.normal(0, lean) * high if c.rng.random() < 0.25 else 0
        tone = tones[int(c.rng.integers(len(tones)))]
        flat(c, poly((x, base), (x + tilt, base - high), (x + wide + tilt, base - high), (x + wide, base)), tone)
        flat(c, rect(x + 3 + tilt * 0.8, base - high * 0.82, x + wide - 3 + tilt * 0.8, base - high * 0.74), toward(tone, 0.35))
        x += wide + 1.5


BROWN = ["#6b2f1a", "#8a4419", "#4f2620", "#a35a22", "#7a3a24"]


@cell(0, 0, 384, 480)
def lamp(c, w, h):
    room(c, w, h, (w * 0.62, h * 0.6))
    for side in (-1, 1):
        curtain(c, w, h, side, 0.3, "#d9772a", "#a84c18", True)
    sash(c, w, h, True)


@cell(388, 0, 384, 480)
def shelves(c, w, h):
    room(c, w, h, (w * 0.3, h * 0.58))
    for y in (0.2, 0.45):
        flat(c, rect(w * 0.48, h * y, w, h * y + 9), "#6b2f1a")
        books(c, w * 0.52, w * 0.98, h * y, 62, BROWN)
    books(c, w * 0.5, w * 0.92, h - 34, 84, BROWN)
    curtain(c, w, h, -1, 0.2, "#d9772a", "#a84c18", True)
    sash(c, w, h, True)


@cell(776, 0, 384, 480)
def cat(c, w, h):
    """Somebody keeps watch on the sill."""
    room(c, w, h, (w * 0.7, h * 0.36))
    curtain(c, w, h, 1, 0.24, "#d9772a", "#a84c18", True)
    curtain(c, w, h, -1, 0.2, "#d9772a", "#a84c18", False)
    ink, y = "#33202a", h - 34
    c.fill([(w * 0.32, y), (w * 0.3, y - 70), (w * 0.37, y - 122), (w * 0.47, y - 124), (w * 0.55, y - 60), (w * 0.57, y)], ink, feather=1.2, tones=["#43293a"])
    c.fill([(w * 0.34, y - 128), (w * 0.35, y - 168), (w * 0.42, y - 176), (w * 0.49, y - 166), (w * 0.49, y - 128), (w * 0.42, y - 112)], ink, feather=1.2, tones=["#43293a"])
    for x in (0.35, 0.445):
        flat(c, poly((w * x, y - 160), (w * (x + 0.012), y - 196), (w * (x + 0.052), y - 166)), ink)
    c.stroke([(w * 0.55, y - 8), (w * 0.68, y - 12), (w * 0.74, y - 42)], 17, ink, dry=0.05, taper=0.3)
    sash(c, w, h, True)


def night(c, w, h):
    """An empty house: the sky in the glass, and nobody."""
    c.c.clear(skia.Color(35, 41, 58))
    whole = rect(0, 0, w, h)
    c.plane(whole, (w * 0.34, h * 0.4), (-0.8, -0.6), h * 0.5, "#4a5a74", 0.9)
    c.plane(whole, (w * 0.4, h * 0.6), (0.7, 0.7), h * 0.5, "#161923", 0.9)


@cell(1164, 0, 384, 480)
def empty(c, w, h):
    night(c, w, h)
    curtain(c, w, h, -1, 0.2, "#5c5b6b", "#3d3e4e", True)
    curtain(c, w, h, 1, 0.24, "#5c5b6b", "#3d3e4e", True)
    c.fill([(w * 0.42, h - 34), (w * 0.4, h - 74), (w * 0.56, h - 74), (w * 0.54, h - 34)], "#6d5a5a", feather=1.2)  # a dead geranium
    for a in (62, 84, 104, 126):
        c.stroke(walk(c.rng, w * 0.48, h - 72, a, 66, bend=c.rng.normal(0, 40), n=4), 7, "#55504a", dry=0.1, taper=0.9)
    sash(c, w, h, False)


@cell(1552, 0, 384, 480)
def drawn(c, w, h):
    night(c, w, h)
    curtain(c, w, h, -1, 0.56, "#8b8590", "#625f70", False)
    curtain(c, w, h, 1, 0.47, "#8b8590", "#625f70", False)
    sash(c, w, h, False)


@cell(0, 484, 320, 640)
def door(c, w, h):
    """Four boards and a latch, in a near white: the house gives them their paint."""
    c.c.clear(skia.Color(205, 201, 195))
    whole = rect(0, 0, w, h)
    c.plane(whole, (w * 0.3, h * 0.3), (0.8, 0.6), h * 0.6, "#a5a1a3", 0.8)
    c.plane(whole, (w * 0.5, h * 0.3), (-0.6, -0.8), h * 0.4, "#ebe7df", 0.9)
    for k in range(1, 5):
        x = w * k / 5 + c.rng.normal(0, 2)
        flat(c, rect(x - 3, 0, x + 3, h), "#4c4854")
        flat(c, rect(x + 3, 0, x + 6, h), "#efebe3")
    c.plane(whole, (0, h * 0.86), (0, 1), h * 0.2, "#5d5960", 0.8)
    for y in (0.2, 0.78):
        flat(c, poly((0, h * y), (w * 0.7, h * y + 6), (w * 0.7, h * y + 14), (0, h * y + 22)), "#3d3a47")
    flat(c, rect(w * 0.8, h * 0.5, w * 0.88, h * 0.56), "#3d3a47")
    c.stroke([(w * 0.84, h * 0.53), (w * 0.72, h * 0.535)], 9, "#3d3a47", dry=0, taper=0.2)


@cell(324, 484, 320, 640)
def glazed(c, w, h):
    """The door of the bookshop, deep teal, with the shop shining through its upper half."""
    c.c.clear(skia.Color(47, 92, 104))
    whole = rect(0, 0, w, h)
    c.plane(whole, (w * 0.3, h * 0.6), (0.7, 0.7), h * 0.5, "#23424f", 0.8)
    c.plane(whole, (w * 0.4, h * 0.7), (-0.9, 0.1), w * 0.5, "#437c84", 0.7)
    x0, y0, x1, y1 = w * 0.17, h * 0.09, w * 0.83, h * 0.56
    c.c.save()
    c.c.clipPath(rect(x0, y0, x1, y1), True)
    c.c.translate(x0, y0)
    room(c, x1 - x0, y1 - y0, ((x1 - x0) * 0.7, (y1 - y0) * 0.44))
    c.c.restore()
    books(c, x0 + 6, x0 + 100, y1 - 4, 96, BROWN)
    for x in (w * 0.39, w * 0.61):
        flat(c, rect(x - 5, y0, x + 5, y1), "#2a5360")
    for y in (h * 0.245, h * 0.4):
        flat(c, rect(x0, y - 5, x1, y + 5), "#2a5360")
    flat(c, rect(x0 - 8, y0 - 8, x1 + 8, y0), "#1d3843")
    flat(c, rect(x0 - 8, y1, x1 + 8, y1 + 7), "#5e98a0")
    for a, b in ((0.17, 0.46), (0.54, 0.83)):  # two sunk panels
        flat(c, rect(w * a, h * 0.63, w * b, h * 0.92), "#1f3d49")
        flat(c, rect(w * a + 8, h * 0.63 + 9, w * b, h * 0.92), "#37707a")
    flat(c, rect(w * 0.88, h * 0.56, w * 0.93, h * 0.64), "#d9c07a")


@cell(648, 484, 720, 550)
def shop(c, w, h):
    """The window of the bookshop: shelves behind, the good ones in front."""
    room(c, w, h, (w * 0.5, h * 0.3), stand=False)
    flat(c, rect(w * 0.5 - 2, 0, w * 0.5 + 2, h * 0.24), "#7a3614")
    for x0, x1 in ((0.0, 0.32), (0.68, 1.0)):
        for y in (0.22, 0.42, 0.62):
            flat(c, rect(w * x0, h * y, w * x1, h * y + 9), "#7a3614")
            books(c, w * x0 + 34 * (x0 == 0), w * x1 - 34 * (x1 == 1), h * y, 74, BROWN)
    y = h - 62
    flat(c, rect(0, y, w, h), "#5a2a1c")
    # Standing open or face out, for whoever walks past
    for x, wide, high, tone, mark in ((0.12, 74, 104, "#2f6f6a", 0), (0.27, 66, 88, "#e8dcc0", 1), (0.62, 78, 110, "#35506e", 2), (0.76, 62, 84, "#cfae55", 1), (0.88, 58, 96, "#8d3f35", 0)):
        x *= w
        c.fill(poly((x - wide / 2, y + 12), (x - wide / 2 + 5, y - high), (x + wide / 2 + 5, y - high), (x + wide / 2, y + 12)), tone, feather=1, angle=70)
        flat(c, rect(x - wide / 2 + 14, y - high * 0.8, x + wide / 2 - 8, y - high * 0.7), "#f6e7c4" if tone != "#e8dcc0" else "#7a3614")
        if mark:
            flat(c, ellipse(x + 3, y - high * 0.32, 14, 14 if mark == 1 else 20), "#f2c26a" if mark == 2 else "#7a3614")
    x = w * 0.445
    flat(c, poly((x - 62, y - 12), (x - 50, y - 60), (x, y - 44), (x + 50, y - 60), (x + 62, y - 12), (x, y + 8)), "#fbeecb")
    c.pencil([(x, y - 44), (x, y + 6)], "#a35a22", 4)
    for k in range(4):
        for s in (-1, 1):
            flat(c, poly((x + s * 10, y - 34 + k * 9), (x + s * 46, y - 45 + k * 9), (x + s * 46, y - 42 + k * 9), (x + s * 10, y - 31 + k * 9)), "#c98f4a")
    for a, b, cc, d in ((0, 0, 26, h), (w - 26, 0, w, h), (0, 0, w, 24), (0, h - 34, w, h), (w / 3 - 7, 0, w / 3 + 7, h), (w * 2 / 3 - 7, 0, w * 2 / 3 + 7, h), (0, 118, w, 131)):
        flat(c, rect(a, b, cc, d), BONE)
    for a, b, cc, d in ((26, 24, w - 26, 31), (26, 131, w - 26, 138), (26, 24, 32, h - 34), (w / 3 + 7, 24, w / 3 + 12, h - 34), (w * 2 / 3 + 7, 24, w * 2 / 3 + 12, h - 34)):
        flat(c, rect(a, b, cc, d), "#7c3f1e")


@cell(1372, 484, 256, 256)
def louvre(c, w, h):
    """The white box of slats that keeps the sun off a thermometer."""
    c.c.clear(skia.Color(230, 224, 211))
    c.plane(rect(0, 0, w, h), (w * 0.6, h * 0.4), (0.8, 0.5), w * 0.7, "#b9b4b6", 0.7)
    for y in np.arange(30, h - 34, 21):
        for a, b in ((22, w / 2 - 9), (w / 2 + 9, w - 22)):
            flat(c, rect(a, y, b, y + 21), "#d5cec1")
            flat(c, poly((a, y + 12), (b, y + 12), (b, y + 21), (a, y + 21)), "#555668")
            flat(c, rect(a, y, b, y + 3), "#f6f1e4")


@cell(1632, 484, 256, 256)
def sign(c, w, h):
    """The board of the bookshop: an open book, for those who cannot read the name from the road."""
    c.c.clear(skia.Color(38, 76, 90))
    c.plane(rect(0, 0, w, h), (w * 0.6, h * 0.5), (0.7, 0.7), w * 0.7, "#1c3a48", 0.8)
    flat(c, rect(0, 0, w, 12), "#e2c56e"), flat(c, rect(0, h - 12, w, h), "#e2c56e"), flat(c, rect(0, 0, 12, h), "#e2c56e"), flat(c, rect(w - 12, 0, w, h), "#e2c56e")
    x, y = w / 2, h * 0.56
    for s in (-1, 1):
        flat(c, poly((x, y + 50), (x + s * 88, y + 30), (x + s * 88, y - 62), (x, y - 36)), "#cdbb92" if s < 0 else "#efe3c4")
        for k in range(4):
            flat(c, poly((x + s * 14, y - 18 + k * 15), (x + s * 74, y - 36 + k * 15), (x + s * 74, y - 31 + k * 15), (x + s * 14, y - 13 + k * 15)), "#7d7358")
    flat(c, rect(x - 3, y - 36, x + 3, y + 50), "#3a4a50")


@cell(1372, 744, 512, 116)
def kiosk(c, w, h):
    c.c.clear(skia.Color(240, 233, 215))
    c.plane(rect(0, 0, w, h), (w * 0.55, 0), (0.9, 0.3), w * 0.5, "#cfc6b4", 0.7)
    font = skia.Font(skia.Typeface("Helvetica", skia.FontStyle.Bold()), 76)
    c.c.drawString("Telephone", (w - font.measureText("Telephone")) / 2, 84, font, skia.Paint(AntiAlias=True, Color=skia.Color(38, 34, 48)))
    for r in (rect(0, 0, w, 6), rect(0, h - 6, w, h)):
        flat(c, r, "#2b2c36")


@cell(1372, 864, 256, 256)
def ring(c, w, h):
    """A lifebelt on its board of tarred wood."""
    c.c.clear(skia.Color(66, 80, 88))
    for x in (0, 64, 128, 192):
        flat(c, rect(x, 0, x + 4, h), "#262c36")
    for r, tone in ((112, "#e9e2d2"), (62, "#2b333c")):
        flat(c, ellipse(w / 2, h / 2, r, r), tone)
    c.c.save()
    hole = skia.Path(ellipse(w / 2, h / 2, 112, 112))
    c.c.clipPath(hole, True)
    c.c.clipPath(ellipse(w / 2, h / 2, 62, 62), skia.ClipOp.kDifference, True)
    c.plane(rect(0, 0, w, h), (w * 0.5, h * 0.5), (0.6, 0.8), w * 0.5, "#9f9aa6", 0.8)
    for a in (45, 135, 225, 315):
        r, s = math.radians(a - 13), math.radians(a + 13)
        flat(c, poly(*[(w / 2 + math.cos(t) * k, h / 2 + math.sin(t) * k) for t, k in ((r, 50), (r, 130), (s, 130), (s, 50))]), "#c2483c")
    c.c.restore()


@cell(1632, 864, 256, 256)
def board(c, w, h):
    """The timetable of the ferry, too far to read and out of date anyway."""
    c.c.clear(skia.Color(43, 58, 66))
    flat(c, rect(16, 16, w - 16, h - 16), "#e7dfca")
    c.plane(rect(16, 16, w - 16, h - 16), (w * 0.5, h * 0.6), (0.6, 0.8), w * 0.6, "#bdb4a4", 0.7)
    flat(c, rect(16, 16, w - 16, 62), "#2f6f6a")
    for k in range(6):
        y = 84 + k * 25
        flat(c, rect(34, y, 34 + c.rng.uniform(56, 88), y + 8), "#4c4854")
        for x in (140, 186):
            flat(c, rect(x, y, x + 32, y + 8), "#8b8480" if (k + x) % 3 else "#c2483c")


def letters(c, text, x, y, size, gap):
    """Painted capitals, a little wide apart, centred on x."""
    font = skia.Font(skia.Typeface("Times New Roman", skia.FontStyle.Bold()), size)
    long = sum(font.measureText(ch) + gap for ch in text) - gap
    x -= long / 2
    for ch in text:
        c.c.drawString(ch, x, y + c.rng.normal(0, size * 0.008), font, skia.Paint(AntiAlias=True, Color=skia.Color(38, 35, 45)))
        x += font.measureText(ch) + gap


NOTICES = ["#efe6d0", "#cfe0dc", "#f0c860", "#d9604f", "#e4ddcf", "#9fc0c4"]


@cell(0, 1132, 384, 480)
def notices(c, w, h):
    """The window of the general stores: tins at the back, and everything the island has to say to itself."""
    room(c, w, h, (w * 0.4, h * 0.3), stand=False)
    for y in (h * 0.36, h * 0.62):
        flat(c, rect(0, y, w, y + 9), "#7a3614")
        x = 34
        while x < w - 50:
            wide, high = c.rng.uniform(24, 40), c.rng.uniform(40, 66)
            flat(c, rect(x, y - high, x + wide, y), c.rng.choice(["#a8432f", "#3f6f6a", "#c98f4a", "#e8dcc0", "#6b3b2a", "#35506e"]))
            flat(c, rect(x, y - high * 0.66, x + wide, y - high * 0.32), "#f2e3bd")
            x += wide + c.rng.uniform(2, 8)
    for x, y, a, b, k in ((44, 250, 78, 100, 0), (132, 296, 66, 84, 1), (212, 262, 84, 60, 2), (262, 332, 70, 92, 3), (60, 366, 92, 64, 4), (176, 392, 62, 54, 5), (306, 236, 44, 60, 1)):
        flat(c, poly((x, y + 2), (x + a, y - 2), (x + a + 2, y + b), (x + 1, y + b + 2)), NOTICES[k])
        for m in range(3):
            flat(c, rect(x + 9, y + 14 + m * 13, x + a * (0.86 - 0.16 * (m % 2)), y + 18 + m * 13), "#7d7071" if k != 3 else "#f3ead9")
    DARK = "#26262f"
    for a, b, cc, d in ((0, 0, 26, h), (w - 26, 0, w, h), (0, 0, w, 24), (0, h - 34, w, h)):
        flat(c, rect(a, b, cc, d), DARK)
    flat(c, rect(26, 24, w - 26, 29), "#55535f")


@cell(388, 1132, 320, 640)
def shopdoor(c, w, h):
    """Black, nine panes, and a notice for each of them."""
    c.c.clear(skia.Color(38, 38, 47))
    c.plane(rect(0, 0, w, h), (w * 0.4, h * 0.2), (0.8, 0.5), w * 0.8, "#191920", 0.8)
    x0, y0, x1, y1 = 48, 54, w - 48, 372
    c.c.save()
    c.c.clipRect(skia.Rect.MakeLTRB(x0, y0, x1, y1), True)
    room(c, w, h * 0.66, (w * 0.62, h * 0.2), stand=False)
    c.c.restore()
    for i, (x, y, k) in enumerate(((60, 70, 1), (206, 84, 0), (134, 172, 4), (62, 286, 5), (208, 276, 2))):
        flat(c, rect(x, y, x + 54, y + 72), NOTICES[k])
        for m in range(3):
            flat(c, rect(x + 7, y + 12 + m * 13, x + 44 - m % 2 * 10, y + 16 + m * 13), "#7d7071")
    for x in (x0 + 72, x0 + 146):
        flat(c, rect(x, y0, x + 9, y1), "#26262f")
    for y in (y0 + 102, y0 + 208):
        flat(c, rect(x0, y, x1, y + 9), "#26262f")
    for x in (56, 174):
        flat(c, rect(x, 420, x + 92, 580), "#1b1b22")
        flat(c, rect(x + 7, 427, x + 92, 580), "#30303b")
    flat(c, rect(w - 38, 392, w - 24, 446), "#b99a5a")


@cell(712, 1132, 960, 118)
def stores(c, w, h):
    c.c.clear(skia.Color(236, 231, 219))
    c.plane(rect(0, 0, w, h), (w * 0.6, 0), (0.95, 0.2), w * 0.4, "#c9c3b8", 0.7)
    letters(c, "GENERAL STORES", w / 2, 84, 78, 10)
    for r in (rect(0, 0, w, 5), rect(0, h - 5, w, h)):
        flat(c, r, "#8d8a92")


@cell(712, 1254, 640, 190)
def engraver(c, w, h):
    """A raven on the left, and what is done here. The name is not on it: she thought it would look proud."""
    c.c.clear(skia.Color(238, 233, 222))
    c.plane(rect(0, 0, w, h), (w * 0.62, 0), (0.95, 0.3), w * 0.4, "#cdc7bc", 0.7)
    flat(c, poly((28, 130), (62, 92), (86, 58), (112, 44), (136, 48), (170, 66), (140, 70), (134, 98), (112, 126), (84, 138), (24, 152)), "#26232d")
    for x in (92, 110):
        flat(c, rect(x, 130, x + 5, 158), "#26232d")
    flat(c, ellipse(130, 58, 3.6, 3.6), "#eee9de")
    letters(c, "WOOD", 400, 84, 66, 8)
    letters(c, "ENGRAVINGS", 400, 150, 58, 4)
    for a, b, cc, d in ((0, 0, w, 5), (0, h - 5, w, h), (0, 0, 5, h), (w - 5, 0, w, h)):
        flat(c, rect(a, b, cc, d), "#5a2f2a")


@cell(1356, 1254, 330, 420)
def tweed(c, w, h):
    """Painted on boards by the road: a bobbin, an arrow, and how far."""
    c.c.clear(skia.Color(236, 233, 226))
    c.plane(rect(0, 0, w, h), (w * 0.55, 0), (0.9, 0.3), w * 0.6, "#c4c2c4", 0.7)
    for x in (66, 132, 198, 264):
        flat(c, rect(x, 0, x + 2, h), "#a7a3a6")
    letters(c, "TWEED", w / 2, 84, 70, 6)
    for y in (122, 236):
        flat(c, poly((w / 2 - 62, y), (w / 2 + 62, y), (w / 2 + 54, y + 20), (w / 2 - 54, y + 20)), "#8a6545")
    flat(c, rect(w / 2 - 46, 142, w / 2 + 46, 236), "#c2483c")
    for k in range(7):
        flat(c, poly((w / 2 - 46, 146 + k * 13), (w / 2 + 46, 152 + k * 13), (w / 2 + 46, 155 + k * 13), (w / 2 - 46, 149 + k * 13)), "#8d2f31")
    flat(c, poly((56, 300), (216, 300), (216, 278), (278, 312), (216, 346), (216, 324), (56, 324)), "#26232d")
    letters(c, "40 yds", w / 2, 396, 46, 2)


@cell(1690, 1132, 256, 256)
def post(c, w, h):
    """An enamel plate, chipped where the ladder goes."""
    c.c.clear(skia.Color(178, 58, 51))
    c.plane(rect(0, 0, w, h), (w * 0.55, h * 0.4), (0.7, 0.7), w * 0.7, "#7f2b32", 0.8)
    for a, b, cc, d in ((14, 14, w - 14, 22), (14, h - 22, w - 14, h - 14), (14, 14, 22, h - 14), (w - 22, 14, w - 14, h - 14)):
        flat(c, rect(a, b, cc, d), "#f0c860")
    for y0, y1, x0, x1 in ((82, 174, 48, w - 48),):  # an envelope says it in every language
        flat(c, rect(x0, y0, x1, y1), "#f3ead9")
        flat(c, poly((x0, y0), (x1, y0), (w / 2, y0 + 54)), "#d9cbb0")
        c.pencil([(x0, y0), (w / 2, y0 + 54), (x1, y0)], "#8a5a4c", 4)
    flat(c, ellipse(w - 26, h - 30, 9, 7), "#5a4038")


@cell(1700, 1400, 320, 220)
def cakes(c, w, h):
    """A slate with one word on it, cut by somebody who does headstones the rest of the week."""
    c.c.clear(skia.Color(58, 60, 72))
    c.plane(rect(0, 0, w, h), (w * 0.55, h * 0.3), (0.8, 0.6), w * 0.6, "#3a3b48", 0.8)
    font = skia.Font(skia.Typeface("Times New Roman", skia.FontStyle.Bold()), 60)
    wide = font.measureText("CAKES")
    c.c.drawString("CAKES", w / 2 - wide / 2, h / 2 + 20, font, skia.Paint(AntiAlias=True, Color=skia.Color(224, 186, 118)))
    for x in (30, w - 30):
        flat(c, ellipse(x, h / 2, 7, 7), "#c9a24e")


@cell(1700, 1630, 320, 130)
def nurse(c, w, h):
    """White enamel. She retired eleven years ago and nobody has dared to unscrew it."""
    c.c.clear(skia.Color(238, 235, 226))
    c.plane(rect(0, 0, w, h), (w * 0.6, 0), (0.9, 0.3), w * 0.4, "#cfccc6", 0.7)
    letters(c, "NURSE", w / 2, 86, 60, 7)
    for a, b, cc, d in ((8, 8, w - 8, 14), (8, h - 14, w - 8, h - 8), (8, 8, 14, h - 8), (w - 14, 8, w - 8, h - 8)):
        flat(c, rect(a, b, cc, d), "#35506e")
    flat(c, ellipse(w - 22, h - 20, 10, 7), "#8a5546")


@cell(712, 1460, 560, 300)
def onfoot(c, w, h):
    """Where the road stops. The arrow has been repainted more often than the words."""
    c.c.clear(skia.Color(48, 84, 78))
    c.plane(rect(0, 0, w, h), (w * 0.6, 0), (0.9, 0.35), w * 0.45, "#28504f", 0.8)
    for text, y, size in (("LIGHTHOUSE", 98, 74), ("on foot only", 176, 52)):
        font = skia.Font(skia.Typeface("Times New Roman", skia.FontStyle.Bold()), size)
        c.c.drawString(text, w / 2 - font.measureText(text) / 2, y, font, skia.Paint(AntiAlias=True, Color=skia.Color(240, 232, 214)))
    flat(c, poly((130, 226), (360, 226), (360, 204), (430, 238), (360, 272), (360, 250), (130, 250)), "#f0e8d6")


@cell(1356, 1680, 330, 92)
def eggs(c, w, h):
    """Painted by Rhona on the lid of a crate, with what was left of the henhouse green."""
    c.c.clear(skia.Color(238, 233, 222))
    c.plane(rect(0, 0, w, h), (w * 0.62, 0), (0.95, 0.3), w * 0.4, "#cdc7bc", 0.7)
    letters(c, "EGGS", w / 2 + 24, 68, 62, 8)
    flat(c, ellipse(42, 48, 19, 25), "#d9a57c")
    flat(c, ellipse(36, 40, 6, 9), "#efcfae")


@cell(1950, 1136, 96, 96)
def bandb(c, w, h):
    """One room, the one at the back."""
    c.c.clear(skia.Color(238, 235, 226))
    letters(c, "B&B", w / 2, 60, 38, 1)
    for r in (rect(5, 5, w - 5, 9), rect(5, h - 9, w - 5, h - 5), rect(5, 5, 9, h - 5), rect(w - 9, 5, w - 5, h - 5)):
        flat(c, r, "#35506e")


def stolen(c, w, h, twice):
    """The board of the café: a gull running away with a chip. In April a second one, from life."""
    c.c.clear(skia.Color(238, 226, 196) if twice else skia.Color(214, 203, 180))
    c.plane(rect(0, 0, w, h), (w * 0.6, 0), (0.95, 0.2), w * 0.4, "#d8c79c" if twice else "#b3a894", 0.7)
    letters(c, "THE STOLEN CHIP", w * 0.585, h * 0.61, 56, 4)

    def bird(x, y, k, ink, chip):
        q = lambda *p: poly(*[(x + u * k, y + v * k) for u, v in p])
        flat(c, q((-70, 6), (-20, -24), (40, -26), (58, -48), (84, -58), (104, -46), (138, -38), (104, -30), (84, -14), (50, 16), (-10, 28)), ink)
        for u in (-4, 20):
            flat(c, q((u, 22), (u + 6, 22), (u + 8, 54), (u + 26, 58), (u, 58)), ink)
        if chip:
            flat(c, q((132, -50), (184, -66), (190, -54), (138, -36)), "#d9952f")
    bird(92, h * 0.56, 0.74, "#2b3a4a", True)
    if twice:  # he sat down before it was dry
        for u, v, r in ((810, 132, 20), (834, 127, 24), (858, 131, 17)):
            flat(c, ellipse(u, v, r, r * 0.6), "#b9a888")
        bird(826, h * 0.5, 0.42, "#a8967a", False)
        for u in (796, 868):
            for t in (-10, 0, 10):
                flat(c, poly((u, 164), (u + t, 150), (u + t + 3, 151), (u + 3, 164)), "#8f7d66")
    for r in (rect(0, 0, w, 8), rect(0, h - 8, w, h), rect(0, 0, 8, h), rect(w - 8, 0, w, h)):
        flat(c, r, "#a8432f")


@cell(0, 1780, 900, 180)
def chip(c, w, h):
    stolen(c, w, h, False)


@cell(904, 1780, 900, 180)
def chips(c, w, h):
    stolen(c, w, h, True)


@cell(1808, 1780, 236, 264)
def aboard(c, w, h):
    """On the pavement, in chalk, when there is somebody inside."""
    c.c.clear(skia.Color(44, 54, 54))
    c.plane(rect(0, 0, w, h), (w * 0.6, 0), (0.8, 0.5), w * 0.6, "#262e2e", 0.7)
    font = lambda n: skia.Font(skia.Typeface("Times New Roman", skia.FontStyle.Bold()), n)
    for text, y, n, ink in (("OPEN", 78, 56, "#ece7da"), ("mind", 142, 34, "#b9c9c2"), ("the gull", 180, 34, "#b9c9c2")):
        c.c.drawString(text, w / 2 - font(n).measureText(text) / 2, y, font(n), skia.Paint(AntiAlias=True, Color=skia.Color(*[int(ink[k:k + 2], 16) for k in (1, 3, 5)])))
    flat(c, poly((56, 216), (180, 206), (180, 212), (56, 222)), "#e8b84a")


@cell(0, 1964, 420, 80)
def easter(c, w, h):
    """Pinned to the door in November. The rain has had some of it."""
    c.c.clear(skia.Color(240, 233, 214))
    letters(c, "BACK AT EASTER", w / 2, 52, 36, 2)


@job
def maison():
    """No rim here: every piece fills its cell, and the walls, roofs and boards are drawn by the shader in builders.js."""
    sheet = np.zeros((2048, 2048, 4), np.uint8)
    for k, (x, y, w, h, draw) in enumerate(CELLS.values()):
        c = Canvas(w, h, seed=70 + k)
        draw(c, w, h)
        sheet[y:y + h, x:x + w] = c.pixels()
    save("maison", sheet)


@job
def phare():
    """The tower of the lighthouse unrolled: once round from left to right, from the gallery down to the door."""
    W, H = 2048, 1536
    c = Canvas(W, H, seed=9)
    rng = c.rng
    c.c.clear(skia.Color(236, 230, 217))
    N = 14  # planes of the tower, see lighthouse() in builders.js

    def face(k, y0, y1, tone, dark):
        """What one side of the tower keeps of the weather: a clean edge, then grain."""
        box = rect(W * k / N, y0, W * (k + 1) / N, y1)
        y = rng.uniform(y0, y0 + (y1 - y0) * 0.5)
        c.plane(box, (W * k / N, y), (0.5 * rng.choice([-1, 1]), 1), (y1 - y0) * rng.uniform(0.4, 0.9), dark, rng.uniform(0.25, 0.6))

    bands = ((0, 300, "#ece6d9", "#b9b3b8"), (300, 620, "#b13a2f", "#7c2a32"), (620, 940, "#ece6d9", "#b9b3b8"), (940, 1236, "#b13a2f", "#7c2a32"), (1236, H, "#ece6d9", "#b3aeb2"))
    for y0, y1, tone, dark in bands:
        flat(c, rect(0, y0, W, y1), tone)
        for k in range(N):
            face(k, y0, y1, tone, dark)
    for y0, y1, *_ in bands[1::2]:  # where the brush ran along the rope
        flat(c, rect(0, y0, W, y0 + 5), "#cf5d4c")
        flat(c, rect(0, y1 - 5, W, y1), "#6b2530")
    for k in range(5):  # salt and a little rust under the gallery
        x = rng.uniform(0, W)
        c.plane(rect(x - 14, 0, x + 14, 260), (x, 0), (0, 1), rng.uniform(120, 250), "#a58d7c", 0.6)
    c.plane(rect(0, H - 330, W, H), (0, H), (0, -1), 320, "#8f9a74", 0.45)
    Image.fromarray(c.pixels()[..., :3].copy()).save(OUT / "phare.webp", quality=88)


def beam(c, a, b, wide, ink, lit, dark):
    """A length of wood: one ink, the edge that faces the sky, and its own shade."""
    (x0, y0), (x1, y1) = a, b
    long = math.hypot(x1 - x0, y1 - y0)
    nx, ny = (y1 - y0) / long * wide / 2, -(x1 - x0) / long * wide / 2
    if ny > 0 or (abs(ny) < 1 and nx > 0):
        nx, ny = -nx, -ny
    bow = c.rng.normal(0, wide * 0.09)
    mid = ((x0 + x1) / 2 + bow * (ny != 0), (y0 + y1) / 2 + bow)
    band = lambda lo, hi: poly((x0 + nx * hi, y0 + ny * hi), (mid[0] + nx * hi, mid[1] + ny * hi), (x1 + nx * hi, y1 + ny * hi), (x1 + nx * lo, y1 + ny * lo), (mid[0] + nx * lo, mid[1] + ny * lo), (x0 + nx * lo, y0 + ny * lo))
    whole = band(-1, 1)
    flat(c, whole, ink)
    c.plane(whole, (x0 + (x1 - x0) * c.rng.uniform(0.3, 0.7), mid[1]), (c.rng.choice([-1, 1]), 0.3), long * 0.5, dark, 0.55)
    flat(c, band(-1, -0.5), dark)
    flat(c, band(0.52, 1), lit)


@job
def barriere():
    """A field gate, 3.7 m by 1.6: five bars, a brace, two posts older than the gate."""
    w, h = 1184, 522
    c = Canvas(w, h, seed=12)
    woods = [("#8d7f70", "#c0b196", "#5a4c50"), ("#7c7068", "#ada08c", "#4d4249"), ("#978873", "#cdbd9e", "#62524f")]
    for k, y in enumerate((430, 362, 294, 226, 156)):
        beam(c, (66, y + c.rng.normal(0, 4)), (w - 70, y + c.rng.normal(4, 5)), 31, *woods[k % 3])
    beam(c, (100, 424), (w - 104, 168), 27, *woods[1])
    for x in (104, w / 2, w - 108):
        beam(c, (x, 456), (x + c.rng.normal(0, 3), 134), 32, *woods[2])
    for x, low in ((34, 52), (w - 36, 30)):
        post = poly((x - 28, h), (x - 25, low + 16), (x - 4, low), (x + 23, low + 20), (x + 28, h))
        flat(c, post, "#766a68")
        c.plane(post, (x - 28, h * 0.3), (1, 0.1), 40, "#b5a78f", 0.9)
        c.plane(post, (x + 4, h * 0.4), (1, 0.12), 60, "#4a3f48", 0.85)
        c.plane(post, (x, h), (0, -1), 130, "#4c5a43", 0.7)
        c.plane(post, (x, low), (0.2, 1), 46, "#a3a878", 0.8)
    c.stroke([(88, 150), (40, 132), (30, 168), (76, 186), (100, 160)], 9, "#3b7f94", dry=0, taper=0.1)  # blue baler twine holds everything on this island
    save("barriere", c.pixels())


@job
def casier():
    """What lies about on a pier: a creel, two creels, rope with its floats, a fish box."""
    w, h = 420, 360

    def creel(c, x, y, cw, ch):
        top = lambda t: (x + cw * t, y - ch * (1 - abs(2 * t - 1) ** 3.2))
        shape = poly((x, y), *[top(t) for t in np.linspace(0.0, 1, 17)], (x + cw, y))
        flat(c, shape, "#22303a")
        c.plane(shape, (x + cw * 0.3, y - ch), (1, 0.5), cw * 0.7, "#151c26", 0.9)
        c.c.save()
        c.c.clipPath(shape, True)
        for k in range(-4, 12):  # the net, a few diamonds
            for s in (-1, 1):
                p = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=3.4)
                p.setColor4f(skia.Color4f(*[v / 255 for v in ((104, 140, 132) if s > 0 else (68, 98, 98))], 1))
                c.c.drawLine(x + k * cw / 8, y, x + k * cw / 8 + s * ch * 0.9, y - ch, p)
        c.c.restore()
        for t, tone in ((0.0, "#8f7d69"), (0.5, "#a8977c"), (1.0, "#6f6057")):  # hoops
            lean = (t - 0.5) * cw * 0.12
            c.stroke([(x + cw * t, y), (x + cw * t - lean * 1.6, y - ch * 0.62), (x + cw * (0.5 + (t - 0.5) * 0.52), y - ch * 1.0)], 17, tone, dry=0, taper=0.05, spread=0)
        beam(c, (x - 10, y - 9), (x + cw + 10, y - 9), 22, "#8f7d69", "#c2b190", "#5a4c50")
        beam(c, (x + cw * 0.2, y - ch * 0.98), (x + cw * 0.8, y - ch * 0.98), 17, "#8f7d69", "#c2b190", "#5a4c50")

    def buoy(c, x, y, r, tone):
        flat(c, ellipse(x, y, r, r * 0.95), tone)
        c.plane(ellipse(x, y, r, r * 0.95), (x + r * 0.1, y), (0.8, 0.6), r * 1.4, toward(tone, -0.45), 0.8)
        flat(c, ellipse(x - r * 0.35, y - r * 0.38, r * 0.24, r * 0.16), toward(tone, 0.55))

    cells = []
    for i in range(4):
        c = Canvas(w, h, seed=90 + i)
        if i == 0:
            creel(c, 50, h - 8, 320, 188)
        elif i == 1:
            creel(c, 34, h - 8, 300, 156)
            creel(c, 88, h - 172, 290, 150)
            buoy(c, 368, h - 34, 27, "#d8c55a")
        elif i == 2:
            for k in range(9):  # rope, coiled from the outside in
                t = k / 8
                y, rx = h - 36 - 62 * t, 158 - 34 * t
                band = skia.Path(ellipse(w / 2, y, rx, rx * 0.27))
                flat(c, band, ["#3e6570", "#5b8a90"][k % 2])
                c.plane(band, (w / 2 + rx * 0.2, y), (1, 0.4), rx, "#274450", 0.8)
            flat(c, ellipse(w / 2, h - 100, 78, 19), "#1f313c")
            buoy(c, 344, h - 32, 32, "#d9d2c3")
            buoy(c, 74, h - 30, 28, "#b23a33")
        else:
            box = poly((44, h - 138), (w - 44, h - 138), (w - 58, h - 6), (58, h - 6))
            for k in range(9):  # net heaped in it
                x = 74 + k * 34
                c.fill([(x - 34, h - 120), (x - 18, h - 166 - 24 * math.sin(k * 1.7)), (x + 20, h - 170 - 20 * math.cos(k * 1.3)), (x + 36, h - 120)], ["#2f6f6a", "#24504f", "#4b8a80"][k % 3], feather=1.5, angle=70)
            flat(c, box, "#8e8a86")
            c.plane(box, (w * 0.55, h - 80), (1, 0.4), w * 0.5, "#5a5a6a", 0.85)
            flat(c, poly((36, h - 146), (w - 36, h - 146), (w - 42, h - 124), (42, h - 124)), "#c4bcae")
            for x in (0.32, 0.68):
                flat(c, rect(w * x - 26, h - 92, w * x + 26, h - 78), "#3a3c4a")
        cells.append(c.pixels().copy())
    save("casier", np.hstack(cells))


@job
def panneau():
    w, h = 384, 384
    c = Canvas(w, h, seed=15)
    plate = poly((10, 14), (w - 12, 9), (w - 9, h - 12), (13, h - 9))
    flat(c, plate, "#2b2c36")
    inner = poly((22, 26), (w - 24, 21), (w - 21, h - 24), (25, h - 21))
    flat(c, inner, "#ece7da")
    c.plane(inner, (w * 0.6, h * 0.3), (0.75, 0.65), w * 0.7, "#c3bdb6", 0.75)
    font = skia.Font(skia.Typeface("Helvetica", skia.FontStyle.Bold()), 82)
    for text, y in (("Passing", 180), ("place", 264)):
        c.c.drawString(text, (w - font.measureText(text)) / 2, y, font, skia.Paint(AntiAlias=True, Color=skia.Color(38, 36, 48)))
    for x, y in ((w * 0.5, 48), (w * 0.5, h - 48)):  # bolts, and the rust under them
        c.plane(rect(x - 6, y, x + 6, y + 60), (x, y), (0, 1), 56, "#94644c", 0.7)
        flat(c, ellipse(x, y, 7, 7), "#6d6a72")
    save("panneau", c.pixels())


if __name__ == "__main__":
    for name in sys.argv[1:] or DRAW:
        DRAW[name]()
        print(name)
