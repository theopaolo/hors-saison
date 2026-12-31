"""Paints everything that grows on Lossay in winter, four of each side by side, and one of each bent tree.

    uv run --with skia-python --with numpy --with pillow tools/draw/plants.py [name ...]   # all of them without a name

Writes src/art/<name>.webp. STRIPS in src/world/paint.js says how many drawings each strip holds.
Orange belongs to lit windows, so nothing here goes near it: bracken is rust and brown.
"""
import math
import sys
from pathlib import Path

import numpy as np
import skia
from PIL import Image
from brush import Canvas, rgb, smooth

OUT = Path(__file__).parent.parent.parent / "src" / "art"
KINDS = {}


def kind(w, h):
    return lambda f: KINDS.setdefault(f.__name__, (w, h, f))


def walk(rng, x, y, angle, length, bend=0.0, jitter=0.05, n=6):
    """Points along a stem: angle in degrees, 90 is up, bend turns it over its length."""
    pts = [(x, y)]
    for i in range(n):
        angle += bend / n + rng.normal(0, jitter * 60 / n)
        a = math.radians(angle)
        x, y = x + math.cos(a) * length / n, y - math.sin(a) * length / n
        pts.append((x, y))
    return pts


def at(pts, t):
    k = min(int(t * (len(pts) - 1)), len(pts) - 2)
    f = t * (len(pts) - 1) - k
    (ax, ay), (bx, by) = pts[k], pts[k + 1]
    return ax + (bx - ax) * f, ay + (by - ay) * f, math.degrees(math.atan2(ay - by, bx - ax))


def dab(c, x, y, size, tone, angle, long=1.8):
    c.dabs(skia.Path().addRect(skia.Rect.MakeLTRB(x - 0.5, y - 0.5, x + 0.5, y + 0.5)), [tone], 1, size, angle=angle, long=long)


def flat(c, path, color):
    """One ink, a clean edge, no grain."""
    ink = skia.Paint(AntiAlias=True)
    ink.setColor4f(skia.Color4f(*rgb(color), 1))
    c.c.drawPath(path, ink)


def blade(c, pts, width, ink, pale=None, belly=0.35, foot=0.5):
    """A leaf cut out of paper: widest at belly, a point at the tip, foot of its width at the root. The side that faces the sky takes the pale ink."""
    measure = skia.PathMeasure(smooth(pts, False), False)
    length, n = measure.getLength(), 14
    mid, left, right = [], [], []
    for i in range(n + 1):
        t = i / n
        p, d = measure.getPosTan(length * t)
        w = width / 2 * (foot + (1 - foot) * math.sin(math.pi / 2 * min(1, t / belly))) * math.cos(math.pi / 2 * max(0, (t - belly) / (1 - belly))) ** 0.8
        mid.append((p.x(), p.y()))
        left.append((p.x() + d.y() * w, p.y() - d.x() * w))
        right.append((p.x() - d.y() * w, p.y() + d.x() * w))
    poly = lambda q: skia.Path().addPoly([skia.Point(*map(float, v)) for v in q], True)
    flat(c, poly(left + right[::-1]), ink)
    if pale:
        k = n // 2
        lit = left if (left[k][0] - mid[k][0]) * 0.8 + (left[k][1] - mid[k][1]) < 0 else right
        flat(c, poly(lit + mid[::-1]), pale)


def fan(rng, count, spread):
    """Angles of leaves growing from one root, the ones at the back first."""
    a = np.linspace(-1, 1, count) + rng.normal(0, 0.5 / count, count)
    return [float(v) * spread for v in sorted(a, key=lambda v: -abs(v) + rng.normal(0, 0.25))]


@kind(384, 256)
def herbe(c, w, h, i):
    """A bed of grass in greys, the land gives it its colour: long blades that all lean with the wind, pale on one side."""
    rng = c.rng
    lean = [24, 34, 16, 30][i]
    for k in range(21):
        t = k / 20
        x = rng.uniform(-1, 1)
        pts = walk(rng, w * (0.45 + x * 0.24), h * 1.01, 92 - x * 20 - lean * 0.2, h * rng.uniform(0.5, 1.02) * (1 - 0.3 * abs(x)), bend=-lean * rng.uniform(0.9, 2.6) - x * 14, jitter=0.02, n=7)
        if min(p[0] for p in pts) < 6 or max(p[0] for p in pts) > w - 6 or min(p[1] for p in pts) < 4:
            continue
        tone = 0.2 + 0.42 * t + rng.normal(0, 0.05)
        grey = lambda v: "#" + f"{int(np.clip(v, 0.1, 0.98) * 255):02x}" * 3
        blade(c, pts, rng.uniform(7, 12), grey(tone), grey(tone + 0.17), belly=0.25, foot=0.8)


@kind(420, 280)
def bruyere(c, w, h, i):
    """Heather after the season: a low cushion cut in planes, and dry sprigs along its back."""
    rng = c.rng
    dome = lambda t, r: (w * (0.5 + 0.4 * r * math.cos(t)), h * (1 - 0.62 * r * math.sin(t) ** 0.8))
    for t in sorted(np.linspace(0.12, math.pi - 0.12, 26) + rng.normal(0, 0.05, 26), key=lambda t: rng.random()):
        x, y = dome(t, 0.8)
        a = 90 + (math.degrees(t) - 90) * 0.6 + rng.normal(0, 7)
        ink, pale = [("#5c434c", "#7d6167"), ("#745860", "#a88c89"), ("#4b3540", None)][int(rng.integers(3))]
        blade(c, walk(rng, x, y, a, h * rng.uniform(0.3, 0.44), bend=rng.normal(0, 16), n=3), rng.uniform(12, 17), ink, pale if t > 1.1 else None, foot=0.6)
    c.fill([dome(t, rng.uniform(0.84, 0.98)) for t in np.linspace(0, math.pi, 8)], "#49343f", angle=65, tones=["#38283a", "#6d525a"], feather=2)
    for _ in range(22):
        t, r = rng.uniform(0.3, 2.85), rng.uniform(0.25, 0.8)
        x, y = dome(t, r)
        blade(c, walk(rng, x, y, 90 + (math.degrees(t) - 90) * 0.6, h * rng.uniform(0.16, 0.26), n=3), 12, "#5c434c", "#a88c89" if t > 1.3 else "#745860", foot=0.6)


def frond(c, pts, reach, ink, pale, count=13):
    """A rib and two rows of leaflets, the row that faces the sky paler."""
    for k in range(count):
        s = 0.2 + 0.78 * k / count
        x, y, a = at(pts, s)
        long = reach * (1 - ((s - 0.2) / 0.8) ** 1.5) * min(1, 0.55 + s)
        for flank in (-1, 1):
            tip = math.radians(a + flank * 58)
            sky = -math.sin(tip) - 0.5 * math.cos(tip)
            end = (x + math.cos(tip) * long, y - math.sin(tip) * long + long * 0.1)
            mid = ((x + end[0]) / 2 + math.cos(math.radians(a)) * long * 0.08, (y + end[1]) / 2 - math.sin(math.radians(a)) * long * 0.08)
            blade(c, [(x, y), mid, end], reach * 0.26 * (1.05 - s * 0.6), pale if sky < 0 else ink, belly=0.3, foot=0.7)
    blade(c, pts, 8, ink, foot=1)


@kind(480, 420)
def fougere(c, w, h, i):
    """Bracken gone to rust and folding over itself: five fronds, no more."""
    rng = c.rng
    for k, a in enumerate(fan(rng, 5 + i % 2, 52)):
        a += math.copysign(9, a) if abs(a) < 12 else 0  # none stands to attention
        long = h * rng.uniform(0.8, 0.95) * (1 - 0.3 * abs(a) / 52)
        pts = walk(rng, w * (0.5 + a / 52 * 0.05), h, 90 - a * 0.7, long, bend=-a * 1.5 + rng.normal(0, 10), jitter=0.02, n=8)
        ink, pale = [("#452c33", "#61403c"), ("#5c3a37", "#835a49"), ("#6e483e", "#97705b")][min(2, k * 3 // 5)]
        frond(c, pts, h * 0.18, ink, pale)


@kind(320, 512)
def roseaux(c, w, h, i):
    """Rushes, half green and half straw, with the seed hanging a hand below the tip."""
    rng = c.rng
    inks = [("#33413c", "#4f5f4b"), ("#56603f", "#838a56"), ("#7b7050", "#a3966a")]
    for k, a in enumerate(fan(rng, 17, 24)):
        pts = walk(rng, w * (0.5 + a / 24 * 0.12), h, 90 - a, h * rng.uniform(0.6, 0.96), bend=-a * 0.5 + rng.normal(0, 7), jitter=0.01, n=6)
        if min(p[0] for p in pts) < 6 or max(p[0] for p in pts) > w - 6:
            continue
        ink, pale = inks[min(2, int(k / 17 * 3))]
        blade(c, pts, rng.uniform(9, 13), ink, pale, belly=0.2, foot=0.8)
        if rng.random() < 0.4:
            x, y, _ = at(pts, rng.uniform(0.76, 0.86))
            blade(c, [(x, y - 22), (x + 5, y), (x + 5, y + 22)], 9, "#54332c", "#7d5240", foot=0.6)


@kind(480, 420)
def ajonc(c, w, h, i):
    """Gorse: a dark cushion cut in planes, bristling at the edge, one or two flowers even in December."""
    rng = c.rng
    dome = lambda t, r: (w * (0.5 + 0.36 * r * math.cos(t)), h * (0.99 - 0.66 * r * math.sin(t)))
    for t in np.linspace(0.04, math.pi - 0.04, 30):
        x, y = dome(t, 0.84)
        a = math.degrees(t) + rng.normal(0, 13)
        blade(c, walk(rng, x, y, a, rng.uniform(46, 84), bend=rng.normal(0, 12), n=3), rng.uniform(13, 20), "#26332e", "#3f4f38" if a > 80 else None, foot=0.8)
    body = [dome(t, rng.uniform(0.86, 1)) for t in np.linspace(0, math.pi, 9)]
    c.fill(body, "#2b3932", angle=60, tones=["#1f2a2b", "#4a5a3b"], feather=2)
    for _ in range(26):
        t, r = rng.uniform(0.25, 2.9), rng.uniform(0.25, 0.85)
        x, y = dome(t, r)
        lit = math.cos(t) < 0.25
        blade(c, walk(rng, x, y, math.degrees(t) + rng.normal(0, 18), rng.uniform(40, 66), n=3), 15, "#3d4c36" if lit else "#26332e", "#6f7d47" if lit else "#3d4c36", foot=0.6)
    for _ in range([9, 3, 13, 6][i]):
        x, y = dome(rng.uniform(1.2, 2.8), rng.uniform(0.6, 1))
        for k in range(3):
            dab(c, x + rng.normal(0, 7), y + rng.normal(0, 6), 11, ["#d8bf55", "#ecdc8a"][k % 2], rng.uniform(0, 180), 1.2)


def gorse_in_flower(c, w, h, i):
    """The same four cushions in April, yellow on the side of the light and at the tips."""
    KINDS["ajonc"][2](c, w, h, i)
    rng = c.rng
    for _ in range([62, 48, 70, 54][i]):
        t = math.pi - abs(rng.normal(0, 0.85)) - 0.35 if rng.random() < 0.72 else rng.uniform(0.3, 2.9)
        r = rng.uniform(0.35, 1) ** 0.6
        x, y = w * (0.5 + 0.37 * r * math.cos(t)), h * (0.98 - 0.64 * r * abs(math.sin(t)))
        lit = math.cos(t) < 0.3
        for k in range(rng.integers(3, 6)):
            tone = ["#dcc04a", "#efdd80", "#c9ab3c"][k % 3] if lit else ["#a89338", "#8b8036"][k % 2]
            dab(c, x + rng.normal(0, 9), y + rng.normal(0, 8), rng.uniform(9, 14), tone, rng.uniform(0, 180), 1.2)


KINDS["ajonc-fleuri"] = (480, 420, gorse_in_flower)


@kind(280, 400)
def linaigrette(c, w, h, i):
    """Cotton grass, each head blown to the same side."""
    rng = c.rng
    for a in fan(rng, 9, 34):
        blade(c, walk(rng, w * (0.5 + a / 34 * 0.1), h, 90 - a, h * rng.uniform(0.26, 0.42), bend=-a * 1.2, n=4), 11, "#6b4a38", "#a08058", foot=0.7)
    for a in fan(rng, 5 + i % 2, 17):
        pts = walk(rng, w * (0.44 + a / 17 * 0.1), h, 90 - a, h * rng.uniform(0.56, 0.86), bend=-14, jitter=0.02)
        x, y, _ = at(pts, 1)
        if not 26 < x < w - 66:
            continue
        blade(c, pts, 6, "#5d4a3a", foot=1)
        for lean, long, tone in ((-6, 50, "#bdb7b0"), (18, 56, "#dcd6c8"), (40, 44, "#f3eee0")):
            t = math.radians(lean)
            blade(c, [(x - 4, y + 4), (x + math.cos(t) * long * 0.5, y - math.sin(t) * long * 0.5 - 4), (x + math.cos(t) * long, y - math.sin(t) * long + 6)], 26, tone, foot=0.5)
        dab(c, x - 2, y + 4, 11, "#5a4030", 70)


@kind(400, 768)
def ombelle(c, w, h, i):
    """Dead umbellifers: a stem, a few arms, and on each a fan of spokes with its small pale plates."""
    rng = c.rng
    dark, brown, pale = "#3f2c33", "#6b4a40", "#b3916c"

    def head(x, y, a, r):
        for spoke in np.linspace(-64, 64, 7):
            t = math.radians(a + spoke)
            long = r * (1 - abs(spoke) / 330)
            end = (x + math.cos(t) * long, y - math.sin(t) * long)
            mid = (x + math.cos(math.radians(a + spoke * 1.35)) * long * 0.5, y - math.sin(math.radians(a + spoke * 1.35)) * long * 0.5)
            c.stroke([(x, y), mid, end], max(4, r * 0.05), dark, dry=0, taper=0.2)
            s, turn = r * 0.2, math.radians(90 - (a + spoke * 0.55))
            cap = [(end[0] + (u * math.cos(turn) - v * math.sin(turn)) * s, end[1] + (u * math.sin(turn) + v * math.cos(turn)) * s) for u, v in ((-1, 0.1), (-0.6, -0.55), (0, -0.75), (0.6, -0.55), (1, 0.1), (0, 0.4))]
            flat(c, smooth(cap), brown)
            flat(c, smooth([cap[0], cap[1], cap[2], ((cap[2][0] + cap[5][0]) / 2, (cap[2][1] + cap[5][1]) / 2)]), pale)

    for a in fan(rng, 7, 36):
        blade(c, walk(rng, w * (0.5 + a / 36 * 0.08), h, 90 - a, h * rng.uniform(0.12, 0.24), bend=-a * 1.2, n=4), 15, "#5a4034", "#94784f", foot=0.7)
    for x, lean, tall in ([(-0.05, 6, 0.74), (0.1, -10, 0.5)] if i % 2 else [(0.04, -4, 0.79), (-0.1, 11, 0.52)]):
        pts = walk(rng, w * (0.5 + x), h, 90 + lean, h * tall, bend=-lean * 1.4, jitter=0.01, n=8)
        for s, flank in ((0.5, 1), (0.66, -1)) if tall > 0.6 else ((0.6, rng.choice([-1, 1])),):
            sx, sy, sa = at(pts, s)
            arm = walk(rng, sx, sy, sa + flank * 42, h * rng.uniform(0.12, 0.16), bend=-flank * 34, jitter=0.02, n=4)
            blade(c, arm, 9, dark, foot=1.2)
            bx, by, ba = at(arm, 0.92)
            if 56 < bx < w - 56:
                head(bx, by, ba, w * 0.13)
        blade(c, pts, 15, dark, brown, belly=0.05, foot=1)
        head(*at(pts, 0.95), w * 0.24)


@kind(640, 460)
def ronce(c, w, h, i):
    """Bramble: a few long canes that arch over and come down again, with the leaves winter has left."""
    rng = c.rng
    cane, back = "#4a2f3a", "#9a6f62"

    def leaf(x, y, a, size, dead):
        ink, pale = ("#573a36", "#85644a") if dead else ("#2f4239", "#667850")
        for turn, k in ((-58, 0.78), (58, 0.78), (0, 1)):
            t = math.radians(a + turn)
            u = (math.cos(t), -math.sin(t))
            blade(c, [(x, y), (x + u[0] * size * k * 0.5 + u[1] * 3, y + u[1] * size * k * 0.5), (x + u[0] * size * k, y + u[1] * size * k + size * 0.12)], size * 0.52 * k, ink, pale, belly=0.42, foot=0.15)

    root = 0.42 + 0.03 * i
    for k, (end, low, peak) in enumerate([(0.93, 0.12, 0.74), (0.06, 0.2, 0.66), (0.74, 0.0, 0.5), (0.12, 0.0, 0.4)][: 3 + i % 2]):
        end, peak = end + rng.normal(0, 0.025), peak * rng.uniform(0.9, 1.04)
        # From the root up, over, and down to where the tip hangs
        pts = [(w * (root + (end - root) * t ** 1.25), h * (1 - 0.84 * peak * math.sin(math.pi * t ** 0.8 * (1 - low * 0.42)) ** 0.9)) for t in np.linspace(0, 1, 10)]
        blade(c, pts, 19 - k * 2, cane, back, belly=0.1, foot=1)
        for s in np.arange(0.2, 1.0, 0.07):  # thorns point back down the cane
            px, py, b = at(pts, min(s, 0.97))
            t = math.radians(b + rng.choice([-1, 1]) * 122)
            blade(c, [(px, py), (px + math.cos(t) * 8, py - math.sin(t) * 8), (px + math.cos(t) * 15, py - math.sin(t) * 15)], 7, cane, foot=1)
        for n, s in enumerate(np.arange(0.4, 0.98, 0.25)):
            px, py, b = at(pts, min(s + rng.normal(0, 0.02), 0.95))
            leaf(px, py, b + (1 if n % 2 else -1) * 66, rng.uniform(46, 66), rng.random() < 0.22)
    for a in fan(rng, 6, 40):
        blade(c, walk(rng, w * (root + a / 40 * 0.08), h, 90 - a, h * rng.uniform(0.14, 0.26), bend=-a, n=4), 14, "#5a4536", "#9a8156", foot=0.7)


@kind(360, 420)
def prele(c, w, h, i):
    """Water horsetail: a few thin stems that come out of the loch far apart, jointed, some of them broken or turned to rust."""
    rng = c.rng
    for k in range([11, 7, 13, 9][i]):
        x = w * rng.uniform(0.12, 0.88)
        lean = rng.normal(0, 3.2)
        pts = walk(rng, x, h, 90 - lean, h * rng.uniform(0.34, 0.95), bend=rng.normal(0, 9), jitter=0.01, n=6)
        if rng.random() < 0.22:  # the wind has folded it
            bx, by, a = at(pts, 1)
            pts = pts + walk(rng, bx, by, a - rng.choice([-1, 1]) * rng.uniform(70, 125), h * rng.uniform(0.08, 0.18), n=2)[1:]
        if min(p[0] for p in pts) < 6 or max(p[0] for p in pts) > w - 6:
            continue
        ink, pale = [("#46574a", "#7f9076"), ("#5a6a50", "#a2a981"), ("#6b5141", "#a98766")][int(rng.choice(3, p=[0.45, 0.35, 0.2]))]
        blade(c, pts, rng.uniform(5.5, 7.5), ink, pale, belly=0.1, foot=1)
        for t in np.arange(0.24, 0.94, 0.17):  # joints, and here and there a short whorl
            jx, jy, a = at(pts, t)
            dab(c, jx, jy, 5, ink, a + 90, 1.3)
            if t > 0.5 and rng.random() < 0.4:
                for flank in (-1, 1):
                    blade(c, walk(rng, jx, jy, a + flank * 38, h * rng.uniform(0.03, 0.07), bend=-flank * 16, n=2), 4.5, ink, foot=1)


@kind(560, 400)
def myriophylle(c, w, h, i):
    """Water milfoil on the bed of a loch: a dark tangle, and soft strands that all lean the way the water goes, paler towards the light."""
    rng = c.rng
    lean = [16, 26, 10, 21][i]
    for k in range(30):
        t = k / 29  # the ones at the back first, dark
        x = rng.normal(0, 0.13)
        pts = walk(rng, w * (0.42 + x), h * 1.02, 92 - x * 60, h * rng.uniform(0.45, 1.0) * (1 - 0.9 * abs(x)), bend=-lean * rng.uniform(1.2, 3.4), jitter=0.09, n=10)
        if min(p[0] for p in pts) < 14 or max(p[0] for p in pts) > w - 14 or min(p[1] for p in pts) < 10:
            continue
        ink, mid, tip = [("#2c2a26", "#3f3a2c", "#5b5434"), ("#46302a", "#6b4a34", "#8a7742"), ("#4d4a30", "#77733f", "#a7a457")][min(2, int(t * 3 + rng.uniform(-0.5, 0.5)))]
        for s in np.arange(0.12, 0.99, 0.034):
            px, py, b = at(pts, s)
            for flank in (-1, 1):
                blade(c, walk(rng, px, py, b + flank * rng.uniform(24, 44), h * 0.05 * (1.05 - 0.6 * s) * rng.uniform(0.6, 1.2), bend=-flank * 20, n=2), 4.2, ink if s < 0.4 else mid if s < 0.8 else tip, foot=0.8)
        blade(c, pts, 6, ink, mid, belly=0.05, foot=1)


@kind(900, 300)
def paille(c, w, h, i):
    """Bulrush leaves that lie on the water, seen from above: long, all combed the same way, bleached to straw and pink."""
    rng = c.rng
    inks = [("#7d6c64", "#c3b1a2"), ("#93766d", "#cfb3aa"), ("#5f684c", "#959d74"), ("#6b584e", "#a58f80")]
    for k in range([70, 46, 84, 34][i]):
        x, y = w * rng.uniform(0.02, 0.62), h * (0.5 + rng.normal(0, 0.15))
        pts = walk(rng, x, y, rng.normal(0, 7), w * rng.uniform(0.22, 0.46), bend=rng.normal(0, 16), jitter=0.02, n=6)
        if max(p[0] for p in pts) > w - 8 or min(p[1] for p in pts) < 8 or max(p[1] for p in pts) > h - 8:
            continue
        ink, pale = inks[int(rng.choice(4, p=[0.38, 0.27, 0.15, 0.2]))]
        blade(c, pts, rng.uniform(6, 9.5), ink, pale, belly=0.3, foot=0.5)


@kind(420, 1000)
def epicea(c, w, h, i):
    """Planted spruce, grown tall for the light: a bare mast, and a dark crown cut in tiers."""
    rng = c.rng
    mid, stop = w * 0.5, [0.63, 0.57, 0.67, 0.6][i]  # where the living branches end
    # Points across from the middle and up from the bottom. The foot spreads into roots: its last 12 pixels are under the ground, the hollows between two roots stop above them.
    left, right = [(29, 19), (19, 31), (33, 24), (23, 17)][i]
    trunk = lambda pts, ink: flat(c, skia.Path().addPoly([skia.Point(float(mid + x), float(h - y)) for x, y in pts], True), ink)
    trunk([(-12, 95), (-5, h * 0.9), (5, h * 0.9), (12, 95), (14, 52), (right * 0.62, 27), (right + 6, 0), (right * 0.64, 7), (14, 20), (9, 15), (6, 0), (-5, 0), (-6, 40)], "#3b2b35")
    trunk([(-12, 95), (-5, h * 0.7), (-1, h * 0.7), (-3.6, 95), (-4, 40), (-6, 20), (-4, 0), (-10, 0), (-12, 15), (-16, 20), (-left * 0.68, 7), (-left - 6, 0), (-left * 0.62, 28), (-14, 54)], "#78605a")
    # and darkens towards the ground, to meet the shade that lies there
    dusk = skia.GradientShader.MakeLinear([skia.Point(0, h - 62), skia.Point(0, h - 12)], [skia.Color(26, 20, 30, 0), skia.Color(26, 20, 30, 165)])
    c.c.drawRect(skia.Rect.MakeLTRB(0, h - 62, w, h), skia.Paint(Shader=dusk, BlendMode=skia.BlendMode.kSrcATop))
    for y in np.arange(stop + 0.03, 0.9, 0.045):  # dead sticks, short and few
        flank = rng.choice([-1, 1])
        blade(c, walk(rng, mid, h * y, 90 - flank * rng.uniform(74, 100), w * rng.uniform(0.08, 0.22), bend=-flank * 14, n=3), 7, "#46343c", foot=1)
    tiers = 12
    for k in range(tiers):  # each falls over the one below, no two sides alike
        t = 1 - k / (tiers - 1)
        for flank, ink, pale in ((1, "#17252d", "#24383d"), (-1, "#1f3238", "#48645a")):
            if 0.15 < t < 0.95 and rng.random() < 0.12:
                continue
            y = h * (0.05 + (stop - 0.1) * t) + rng.normal(0, h * 0.008)
            reach, drop = w * (0.04 + 0.33 * t ** 0.85) * rng.uniform(0.74, 1.12), h * (0.03 + 0.085 * t) * rng.uniform(0.85, 1.2)
            n = 2 + round(2.4 * t)
            pts = [(mid - flank * 5, y - drop * 0.5)]
            for j in range(n):  # a ragged hem: long hanging points, and the notch between two
                a, b = 1 - j / n, 1 - (j + rng.uniform(0.5, 0.72)) / n
                pts += [(mid + flank * reach * a * rng.uniform(0.9, 1.08), y + drop * (0.9 + 0.3 * (1 - a) + rng.uniform(-0.2, 0.2))), (mid + flank * reach * b, y + drop * (0.4 + 0.28 * (1 - b) + rng.uniform(-0.08, 0.08)))]
            pts.append((mid - flank * 5, y + drop * 0.7))
            shape = skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], True)
            flat(c, shape, ink)
            # Seen from very close, grain would fall apart into squares: the light is a second flat ink with a clean edge
            lit = skia.Path().addPoly([skia.Point(*map(float, p)) for p in ((mid - flank * 6, y - drop * 0.6), (mid + flank * reach * 1.2, y + drop * 0.55), (mid + flank * reach * 1.2, y + drop * 1.05), (mid + flank * reach * 0.3, y + drop * 0.42))], True)
            flat(c, skia.Op(shape, lit, skia.PathOp.kIntersect_PathOp), pale)
    blade(c, [(mid, h * 0.12), (mid + 1, h * 0.06), (mid, h * 0.008)], 13, "#22363a", "#3d5750", foot=1)


# One of each, because of the wind: they are all pushed to the right
def twigs(c, rng, pts, width, deep, toward, reach, ink, pale):
    """Branches off a branch, each half as thick. toward: the angle they all turn to in the end."""
    for s in np.arange(0.3, 0.98, 0.62 / (3 + deep * 2)):
        x, y, a = at(pts, min(0.97, s + rng.normal(0, 0.03)))
        out = a + rng.choice([-1, 1]) * rng.uniform(22, 48)
        turn = ((toward - out + 180) % 360 - 180) * 0.7
        length = reach * rng.uniform(0.6, 1.1) * (1.1 - s * 0.45)
        kid = walk(rng, x, y, out, length, bend=turn, n=5)
        blade(c, kid, width, ink, pale if width > 5 else None, belly=0.08, foot=1)
        if deep > 1:
            twigs(c, rng, kid, max(2.6, width * 0.56), deep - 1, toward, reach * 0.55, ink, pale)
        else:
            ENDS.append(kid[-1])


ENDS = []


@kind(700, 700)
def sorbier(c, w, h, i):
    """Rowan in winter: three thin trunks from one foot, twigs going up, and the berries the thrushes have left."""
    rng = c.rng
    ENDS.clear()
    for lean, tall, wide in ((104, 0.62, 20), (84, 0.74, 25), (66, 0.6, 18)):
        stem = walk(rng, w * 0.4 + (90 - lean) * 0.7, h, lean, h * tall, bend=-14, n=6)
        twigs(c, rng, stem, wide * 0.46, 3, 62, h * 0.27, "#3f3540", "#7d6c6c")
        blade(c, stem, wide, "#463a42", "#948581", belly=0.05, foot=1)
    for x, y in [ENDS[k] for k in rng.choice(len(ENDS), 26, replace=False)]:  # they hang in flat bunches
        for _ in range(7):
            bx, by = x + rng.normal(0, 7), y + abs(rng.normal(0, 5)) + 3
            flat(c, skia.Path().addCircle(float(bx), float(by), float(rng.uniform(3.2, 4.8))), "#9c3530" if rng.random() < 0.4 else "#c4483c")


@kind(820, 600)
def aubepine(c, w, h, i):
    """Hawthorn on an open hill. The wind has combed it into three flat wedges, one above the other, thin side first."""
    rng = c.rng
    ENDS.clear()
    dark, warm, pale = "#37313d", "#5b4a51", "#84706b"
    P = lambda x, y: (w * x, h * y)
    trunk = [P(0.225, 1), P(0.2, 0.84), P(0.24, 0.68), P(0.33, 0.54), P(0.46, 0.42), P(0.6, 0.33)]
    limbs = [[P(0.215, 0.78), P(0.29, 0.69), P(0.42, 0.62), P(0.56, 0.57)], [P(0.25, 0.66), P(0.27, 0.52), P(0.35, 0.38), P(0.48, 0.27)], [P(0.36, 0.52), P(0.5, 0.49), P(0.66, 0.46)]]
    # x and y of the windward tip, how long, how thick, how much it climbs
    for x, y, long, thick, climb in ((0.27, 0.65, 0.42, 0.13, 0.07), (0.25, 0.47, 0.62, 0.17, 0.16), (0.36, 0.3, 0.55, 0.15, 0.13)):
        n = 9
        top = [(x + long * t, y - climb * t ** 0.7 - thick * 0.75 * math.sin(math.pi * min(1, t * 1.06)) ** 0.7) for t in np.linspace(0, 1, n)]
        low = [(x + long * t, y - climb * t ** 0.7 + thick * 0.3 * math.sin(math.pi * t) + rng.normal(0, 0.008)) for t in np.linspace(1, 0, n)]
        shape = skia.Path().addPoly([skia.Point(*map(float, P(*q))) for q in top + low], True)
        flat(c, shape, dark)
        shade = [(px, py + thick * 0.42) for px, py in top]
        flat(c, skia.Op(shape, skia.Path().addPoly([skia.Point(*map(float, P(*q))) for q in top + shade[::-1]], True), skia.PathOp.kIntersect_PathOp), warm)
        # Twigs: off the back and out of the lee end, a few against the sky below
        for _ in range(150):
            t = rng.random() ** 0.8
            up = rng.random() < 0.62
            px, py = x + long * t, y - climb * t ** 0.7 + (-thick * 0.72 * math.sin(math.pi * min(1, t * 1.06)) ** 0.7 if up else thick * 0.24 * math.sin(math.pi * t))
            a = rng.uniform(16, 52) if up else rng.uniform(-30, 6)
            blade(c, walk(rng, w * px - 8, h * py + (5 if up else -5), a, w * rng.uniform(0.03, 0.085) * (0.6 + t), bend=-24 if up else 14, n=3), rng.uniform(3, 5.5), (pale if rng.random() < 0.3 else warm) if up else dark, foot=1)
    # Holes where the sky comes through
    hole = skia.Paint(AntiAlias=True, BlendMode=skia.BlendMode.kClear)
    for _ in range(20):
        x, y = w * rng.uniform(0.34, 0.86), h * rng.uniform(0.18, 0.62)
        c.c.drawPath(skia.Path().addPoly([skia.Point(float(x), float(y)), skia.Point(float(x + rng.uniform(22, 52)), float(y - rng.uniform(4, 12))), skia.Point(float(x + rng.uniform(14, 30)), float(y + rng.uniform(2, 6)))], True), hole)
    for limb in limbs:
        blade(c, limb, 15, dark, pale, belly=0.05, foot=1)
        twigs(c, rng, limb, 7, 1, 14, h * 0.16, dark, warm)
    blade(c, trunk, 38, "#3f343c", "#9b8a82", belly=0.04, foot=1.15)


def save(name, pixels):
    """The colour of the paint is carried on under the transparent part, or a rim of nothing shows when it shrinks."""
    px = pixels.astype(float) / 255
    paint, load = px[..., :3] * px[..., 3:], px[..., 3:]
    for reach in (1, 1, 2, 4, 8, 16):
        near = [(np.roll(paint, s, (0, 1)), np.roll(load, s, (0, 1))) for s in ((0, 0), (reach, 0), (-reach, 0), (0, reach), (0, -reach))]
        fill, weight = sum(a for a, _ in near), sum(b for _, b in near)
        bare = load < 0.02
        paint, load = np.where(bare, fill, paint), np.where(bare, weight, load)
    px[..., :3] = np.where(px[..., 3:] > 0.5, px[..., :3], paint / np.maximum(load, 1e-3))
    Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8)).save(OUT / f"{name}.webp", quality=88, exact=True)


if __name__ == "__main__":
    for name in sys.argv[1:] or KINDS:
        w, h, draw = KINDS[name]
        cells = []
        for i in range(1 if name in ('sorbier', 'aubepine') else 4):
            c = Canvas(w, h, seed=40 + i)
            draw(c, w, h, i)
            cells.append(c.pixels().copy())
        save(name, np.hstack(cells))
        print(name, w * len(cells), h)
