"""What you find when you walk far from the road: the drawings of the points of the map (src/points.js, tools/atelier/pistes.json).

    uv run -q --with skia-python --with numpy --with pillow --with fonttools --with brotli tools/draw/walks.py [--to folder] [part of a name ...]

Writes src/art/<name>.webp, already made light with the settings of pack.sh (needs magick and cwebp).
Cards: 440 x 440, in the manner of the objet-* of paper.py. Things that stay where they are stand on the bottom edge.
"""
import math
import sys

import numpy as np
import skia

import shore
from brush import ellipse, smooth
from paper import BONE, CREAM, INK, MADDER, SEA, Sheet, lit, mix
from paper import poly as snip
from shore import Table

NIGHT = "#1a1228"
THINGS = {}


def thing(name, w=440, h=440):
    return lambda f: THINGS.setdefault("objet-" + name, (f, w, h))


def grass(c, x, y, tall, lean, ink="#6f7f45", width=9):
    """One blade, standing on y."""
    c.stroke([(x, y), (x + lean * 0.25, y - tall * 0.55), (x + lean, y - tall)], width, ink, dry=0.05, taper=1.1)


# ---------- To pick up ----------
@thing("saint-jacques")
def scallop(c):
    """The hollow half, on its back. It has kept some rain, and somebody lives there."""
    hinge = (220, 372)
    spread = [math.radians(a) for a in np.linspace(-168, -12, 13)]
    reach = lambda a: 216 + 62 * abs(math.sin(a)) ** 1.4
    rim = []
    for i, a in enumerate(spread):
        rim.append((hinge[0] + math.cos(a) * reach(a) * 0.86, hinge[1] + math.sin(a) * reach(a)))
        if i < len(spread) - 1:
            b = (a + spread[i + 1]) / 2
            rim.append((hinge[0] + math.cos(b) * reach(b) * 0.815, hinge[1] + math.sin(b) * reach(b) * 0.95))
    ears = snip((128, 366), (142, 330), (298, 330), (312, 366), (292, 398), (148, 398))
    c.shade(smooth(rim + [(300, 384), (220, 402), (140, 384)]), NIGHT, 0.4, 12, 7, 14)
    c.fill(ears, "#c98d78", angle=4, size=14, tones=["#dcab92", "#9f6559"], feather=3)
    c.lit(ears, 12, 0.5, 0.3, 9)
    shell = smooth(rim + [(286, 368), (220, 390), (154, 368)])
    c.fill(shell, "#dba68f", angle=70, size=34, tones=["#ecc5ac", "#bd7f6e"], feather=3)
    c.lit(shell, 22, 0.45, 0.4, 14)
    inner = lambda k: smooth([(hinge[0] + (x - hinge[0]) * k, hinge[1] - 14 + (y - hinge[1] + 14) * k) for x, y in rim] + [(272, 360), (220, 374), (168, 360)])
    bowl = inner(0.9)
    c.fill(bowl, "#f0dcc4", angle=64, size=30, tones=["#fbf0dd", "#dcb9a2"], feather=3)
    with c.within(bowl):
        for i, a in enumerate(spread[1:-1]):  # flutes, cut like the folds of a fan
            r = reach(a)
            tip = (hinge[0] + math.cos(a) * r * 0.86, hinge[1] + math.sin(a) * r)
            side = (-math.sin(a), math.cos(a))
            c.fill(snip((hinge[0], hinge[1] - 16), (tip[0] + side[0] * 13, tip[1] + side[1] * 13), (tip[0] + side[0] * 1, tip[1] + side[1] * 1)), "#cf9f8b", size=8, feather=1.4)
            c.line([(hinge[0], hinge[1] - 20), ((hinge[0] + tip[0]) / 2 - side[0] * 3, (hinge[1] + tip[1]) / 2 - side[1] * 3), (tip[0] - side[0] * 5, tip[1] - side[1] * 5)], "#fff8ea", 5, alpha=0.75)
        c.shade(ellipse(330, 300, 90, 120), "#7a4a5a", 0.32, 26)
        for k, tone in ((0.8, "#c98d78"), (0.56, "#c98d78")):  # one line for each winter
            c.tube([(hinge[0] + math.cos(a) * reach(a) * 0.86 * k, hinge[1] - 8 + math.sin(a) * reach(a) * k) for a in spread[1:-1]], tone, 4, alpha=0.4)
    pool = smooth([(120, 262), (150, 214), (214, 200), (286, 212), (322, 256), (300, 312), (236, 340), (168, 326)])
    c.shade(pool, "#5a3b4a", 0.35, 6, -2, -4)
    c.fill(pool, "#5d9a98", angle=20, size=30, tones=["#86bab2", "#3a7278"], feather=3)
    with c.within(pool):
        c.fill(smooth([(110, 250), (150, 206), (230, 196), (212, 222), (164, 240), (138, 280)]), "#d6ece0", angle=-30, size=14, feather=4, under=0.4)
        for y, x0, x1 in ((286, 196, 262), (302, 214, 248)):
            c.line([(x0, y), ((x0 + x1) / 2, y + 5), (x1, y)], "#d6ece0", 5, alpha=0.75)
    c.tube(pool, "#fbf3e2", 3.4, alpha=0.6)
    with c.moved(306, 206, 14, 1.15):  # the sandhopper, waiting to be put back: a shrimp, more or less
        sand, pale, line = "#c9a067", "#efd6a4", "#6f4f3a"
        for x, dx in ((-24, -8), (-12, -5), (0, 0), (12, 6)):
            c.line([(x, 4), (x + dx, 16), (x + dx - 5, 27)], line, 3.4)
        for pts in ([(24, 4), (40, -22), (50, 14)], [(18, 6), (30, -12), (36, 20)]):  # the legs it jumps with
            c.line(pts, line, 5)
        c.line([(-36, -8), (-50, -22), (-66, -20)], line, 3)
        c.line([(-37, -4), (-52, -8), (-62, 2)], line, 2.6)
        back = smooth([(-44, 0), (-38, -16), (-18, -32), (8, -34), (30, -20), (38, 4), (32, 22), (22, 16), (18, 2), (2, -6), (-18, 0), (-34, 8)])
        c.fill(back, sand, angle=10, size=12, tones=[pale, "#a08c76"], feather=1.8)
        for x, y, w in ((-26, -25, 22), (-12, -33, 26), (3, -34, 26), (17, -28, 24), (28, -17, 20)):
            c.line([(x, y), (x + 1, y + w * 0.5), (x - 3 + (x > 10) * 6, y + w)], line, 2.6, alpha=0.75)
        c.line([(-34, -18), (-14, -31), (10, -32)], "#fffaf0", 3.4, alpha=0.9)
        c.fill(ellipse(-34, -6, 4.2, 4.8), "#1c1922", size=3, feather=0.8)


@thing("carte-postale")
def lost_postcard(c):
    """The side with the words. It has rained on them."""
    s = Table(404, 276, 21)
    s.paper("#e9dcb8", grain=0.03, mottle=0.05, age=0.4, creases=[(300, 0, 404, 96, 1.3)])
    s.cut(snip((10, 12), (394, 8), (396, 238), (372, 266), (12, 268)))
    s.tube([(212, 34), (213, 244)], "#a8906a", 2.6, alpha=0.8)
    blue = "#35557c"
    s.type("Il fait beau", 26, 76, 44, blue, "hand", rot=-3)
    # below it there were other lines
    for y, xs in ((116, (28, 188)), (144, (30, 176)), (172, (28, 186)), (200, (30, 128))):
        x = xs[0]
        while x < xs[1]:
            w = float(s.rng.uniform(12, 30))
            s.shade(snip((x, y - 9), (x + w, y - 11), (x + w, y + 3), (x, y + 4)), blue, 0.5, 5)
            s.line([(x, y), (x + w * 0.3, y - 8), (x + w * 0.6, y + 1), (x + w, y - 6)], blue, 3, alpha=0.35)
            x += w + 9
    for x, y, r in ((74, 168, 40), (150, 206, 30), (258, 218, 26)):  # drops that have dried
        s.shade(ellipse(x, y, r, r * 0.86), blue, 0.2, 7)
        s.tube(ellipse(x, y, r, r * 0.86), blue, 2.6, alpha=0.4)
    for x, y0, y1 in ((52, 80, 124), (112, 76, 148), (166, 74, 112)):  # and one word on its way down
        s.line([(x, y0), (x + 2, (y0 + y1) / 2), (x - 1, y1)], blue, 5, alpha=0.4)
    for y, x1 in ((150, 372), (180, 356), (210, 366)):
        s.tube([(232, y + 7), (x1, y + 6)], "#b39c74", 2, alpha=0.7)
    s.shade(snip((234, 132), (336, 130), (336, 148), (234, 150)), blue, 0.5, 6)
    s.type("Glasgow", 236, 212, 46, blue, "hand", rot=-2)
    with s.moved(336, 66, 4):  # an island, for 26 pence
        for i in range(8):
            for x0, y0 in ((-33 + i * 9.4, -42), (-33 + i * 9.4, 42)):
                s.fill(ellipse(x0, y0, 4, 4), "#f6eeda", size=3, feather=0.8)
        s.fill(snip((-37, -42), (37, -42), (37, 42), (-37, 42)), "#f6eeda", size=9, feather=1.6)
        s.fill(snip((-29, -33), (29, -33), (29, 33), (-29, 33)), "#7fa7a4", size=12, tones=["#a9c7bd"], feather=1.4)
        s.fill(snip((-29, 8), (-12, -14), (4, 2), (14, -8), (29, 10), (29, 33), (-29, 33)), "#4b5f45", size=9, tones=["#6d7a45"], feather=1.4)
        s.fill(snip((-29, 18), (29, 15), (29, 33), (-29, 33)), SEA, size=8, feather=1.2)
        s.type("26", -24, -14, 19, "#f6eeda", "bold")
    for r in (31, 25):
        s.tube(ellipse(286, 74, r, r), INK, 3, alpha=0.6)
    for k in range(4):
        s.line([(314, 56 + k * 12), (344, 52 + k * 12), (380, 58 + k * 12)], INK, 3.4, alpha=0.55)
    s.type("AVR", 286, 81, 19, INK, "bold", 0.5, worn=0.4, alpha=0.7)
    with c.moved(220, 224, -8):
        card = snip((-192, -126), (192, -130), (194, 100), (170, 128), (-190, 130))
        c.shade(card, NIGHT, 0.42, 12, 6, 14)
        c.put(s, 0, 0)
        c.fill(snip((195, 99), (170, 128), (160, 92)), "#cdb98a", angle=40, size=9, tones=["#f3e8cb"], feather=2)  # the corner has turned up
        c.line([(162, 94), (170, 126)], "#8f7a52", 3, alpha=0.6)


@thing("tasse")
def chipped_cup(c):
    """Sunday china on a flat stone. Tea, or rain."""
    slab = snip((28, 356), (84, 322), (226, 310), (372, 326), (420, 358), (398, 402), (270, 424), (110, 420), (40, 396))
    c.shade(slab, NIGHT, 0.35, 12, 4, 12)
    c.fill(slab, "#7b7880", angle=6, size=34, tones=["#99959a", "#55515e"], feather=4)
    with c.within(slab):
        c.fill(snip((20, 374), (120, 384), (260, 390), (424, 370), (424, 430), (20, 430)), "#514d5a", angle=2, size=18, tones=["#666270"], feather=4)
        c.dabs(ellipse(96, 350, 44, 18), ["#b7a85c", "#d0c27c", "#a9a29a"], 16, 13, angle=5, long=1.6)
        c.dabs(ellipse(356, 384, 40, 18), ["#b7a85c", "#8f9a72"], 9, 11, angle=5, long=1.6)
    c.shade(ellipse(226, 352, 96, 18), NIGHT, 0.5, 9)
    china, hi, lo = "#e9dfc8", "#fbf5e4", "#b3a28f"
    for w, tone in ((38, "#8d7c72"), (30, china)):
        c.tube([(306, 176), (362, 158), (392, 196), (372, 246), (296, 270)], tone, w)
    c.line([(316, 168), (362, 152), (386, 186)], hi, 8)
    body = smooth([(78, 142), (84, 210), (110, 276), (152, 322), (172, 346), (276, 346), (296, 322), (330, 276), (350, 210), (354, 142), (216, 160)])
    c.fill(body, china, angle=86, size=36, tones=[hi, lo], feather=3)
    with c.within(body):
        c.fill(smooth([(262, 130), (362, 130), (362, 250), (300, 350), (232, 356), (282, 290), (292, 210)]), "#a8968c", angle=74, size=26, tones=["#8d7c7a", "#c3b29f"], feather=8, under=0.5)
        for y, bow, tone, w in ((186, 24, SEA, 13), (204, 24, SEA, 3.4)):
            c.tube([(70, y), (120, y + bow * 0.75), (216, y + bow), (312, y + bow * 0.75), (362, y)], tone, w)
        for k in range(7):  # sprigs, painted by somebody in a hurry
            t = -1 + k / 3
            x, y = 216 + t * 118, 258 - 20 * t * t
            c.line([(x - 3, y + 17), (x, y)], "#6d7a45", 4)
            c.fill(ellipse(x, y - 5, 7.5, 7), MADDER, size=5, tones=["#c06055"], feather=1.6)
        c.stroke([(108, 176), (120, 244), (158, 306)], 15, hi, dry=0.4, taper=0.6)
    c.fill(snip((168, 338), (280, 338), (290, 360), (158, 360)), china, angle=88, size=12, tones=[hi, lo], feather=2.5)
    rim = ellipse(216, 142, 139, 45)
    c.fill(rim, hi, angle=4, size=18, tones=["#fffaf0", china], feather=2.5)
    well = ellipse(217, 146, 124, 36)
    c.fill(well, "#c9b9a4", angle=4, size=18, tones=["#a8968c", "#dccdb6"], feather=2)
    with c.within(well):
        tea = ellipse(217, 162, 116, 29)
        c.fill(tea, "#a8804f", angle=4, size=20, tones=["#c49c67", "#74553c"], feather=2)
        c.fill(smooth([(116, 158), (170, 140), (236, 138), (214, 152), (150, 162)]), "#dbe2d2", angle=4, size=12, feather=3, under=0.4)  # what is in it looks like the sky
        for r in (12, 23):
            c.tube(ellipse(268, 164, r * 1.7, r * 0.5), "#ecd9ae", 2.6, alpha=0.8)
    chip = snip((232, 171), (246, 192), (262, 197), (276, 218), (292, 196), (308, 190), (322, 164), (300, 170), (268, 176))
    c.fill(chip, "#9a7c66", angle=10, size=9, tones=["#c7a98d", "#6f5548"], feather=1.6)
    c.line([(233, 173), (247, 193), (262, 198), (276, 219), (292, 197), (309, 191), (322, 166)], "#fffaf0", 4)
    c.line([(276, 216), (270, 240), (284, 264), (276, 300)], "#6f5d58", 3.6, alpha=0.85)
    for x, tall, lean, ink in ((66, 92, -22, "#59683a"), (80, 124, 10, "#7d8a4c"), (52, 66, -30, "#8f9a5a"), (394, 78, 18, "#7d8a4c"), (408, 56, 26, "#59683a")):
        grass(c, x, 404, tall, lean, ink)


@thing("hareng")
def wooden_herring(c):
    """Smaller than the one in the van. The knife can still be seen, and the pencil under the paint."""
    wood, pale, deep = "#c79c68", "#e6c695", "#87603f"
    blue, light, night = "#4f7f90", "#86aeb2", "#2b4f60"
    c.rope([(198, 126), (168, 76), (192, 34), (232, 38), (226, 86), (204, 124)], 9, "#d9cfae", "#4d3a28")
    with c.moved(222, 232, -13):
        fish = snip((-196, 6), (-174, -30), (-116, -66), (-36, -82), (44, -64), (106, -30), (134, -20), (190, -76), (200, -66), (176, 0), (198, 72), (186, 82), (132, 24), (98, 38), (32, 66), (-48, 76), (-124, 56), (-176, 28))
        fins = [snip((-62, -72), (-34, -104), (-4, -120), (14, -114), (22, -92), (58, -56)), snip((-74, 62), (-40, 92), (-12, 112), (0, 106), (-6, 86), (14, 62)), snip((58, 44), (86, 72), (100, 74), (98, 58), (112, 26))]
        for f in fins:
            c.shade(f, NIGHT, 0.35, 8, 6, 12)
            c.fill(f, night, angle=70, size=12, tones=[blue, "#1f3a4a"], feather=2.5)
            c.lit(f, 8, 0.5, 0.4, 6)
        c.shade(fish, NIGHT, 0.42, 11, 7, 15)
        c.fill(fish, wood, angle=4, size=30, tones=[pale, deep], feather=3)
        with c.within(fish):
            c.fill(snip((-210, -100), (210, -100), (210, -6), (120, -4), (20, 4), (-90, 6), (-210, 2)), blue, angle=6, size=28, tones=[light, night], feather=3)
            c.fill(snip((-120, 6), (20, 5), (112, -2), (96, 44), (30, 70), (-50, 80), (-120, 60)), "#dfe0cf", angle=4, size=22, tones=["#f3efdc", "#b4b8ab"], feather=3)
            for row, y in enumerate((-44, -20, 4)):  # scales, one push of the gouge each
                for k in range(8 - row % 2):
                    x = -88 + k * 25 + (row % 2) * 12
                    c.fill(snip((x, y - 11), (x + 14, y - 2), (x + 3, y + 11), (x + 6, y)), night if row < 2 else "#8ba3a4", size=6, feather=1.2)
                    c.line([(x - 2, y - 9), (x + 3, y), (x, y + 9)], "#c3d6cf", 2.6, alpha=0.8)
            for pts in ([(-60, -84), (-22, -84), (-30, -62), (-54, -60)], [(82, -46), (120, -30), (112, -14), (90, -24)], [(150, -52), (184, -76), (190, -58), (164, -34)], [(-30, 56), (10, 60), (-2, 78), (-32, 80)], [(160, 40), (186, 74), (172, 72), (152, 48)]):  # bare again where it has been rubbed
                c.fill(snip(*pts), wood, angle=6, size=10, tones=[pale, deep], feather=2.5)
            for y0, y1 in ((-62, -66), (-30, -26), (52, 58)):
                c.line([(136, y0 * 0.4), (166, y0 * 0.7), (196, y1)], deep, 3, alpha=0.7)
            c.tube([(-110, -72), (-94, -34), (-94, 14), (-114, 62)], deep, 7)
            c.tube([(-116, -70), (-101, -34), (-101, 14), (-120, 60)], pale, 3)
            c.line([(-196, 10), (-174, 14), (-154, 8)], "#5b3b2c", 6)
            c.fill(ellipse(-146, -18, 15, 15), CREAM, size=7, tones=[BONE], feather=1.8)
            c.fill(ellipse(-148, -17, 7, 7.5), "#1c1922", size=5, feather=1.2)
            c.fill(ellipse(-6, -70, 7, 6), "#5b3b2c", size=5, feather=1.4)
        c.lit(fish, 14, 0.55, 0.35, 9)
        c.line([(-168, -30), (-112, -61), (-40, -76)], "#f0ead2", 5, alpha=0.8)


# ---------- To look at. They stand on the bottom edge. ----------
@thing("bouilloire", 440, 440)
def summit_kettle(c):
    """Carried up once. It has seen fires, and many winters since."""
    red, hi, lo, soot = "#9a4038", "#c8705c", "#61282c", "#2b272f"
    c.tube([(112, 176), (92, 96), (142, 34), (232, 18), (320, 38), (366, 100), (342, 180)], "#3a3d44", 13)
    c.line([(108, 168), (92, 98), (140, 40), (220, 22)], "#a5aaa6", 5, alpha=0.85)
    grip = [(156, 33), (228, 19), (302, 33)]
    c.tube(grip, "#4f3428", 30, cap=skia.Paint.kButt_Cap)
    c.tube([(x - 1, y - 5) for x, y in grip], "#8a6144", 13, cap=skia.Paint.kButt_Cap)
    spout = snip((108, 264), (62, 176), (18, 158), (26, 134), (86, 140), (134, 208), (142, 330), (110, 330))
    c.fill(spout, red, angle=62, size=20, tones=[hi, lo], feather=3)
    c.lit(spout, 14, 0.5, 0.4, 10)
    c.fill(snip((14, 160), (24, 130), (40, 132), (32, 164)), soot, size=7, feather=2)
    body = smooth([(134, 168), (108, 216), (84, 286), (74, 356), (92, 432), (228, 440), (364, 432), (384, 356), (372, 286), (346, 216), (318, 168), (226, 160)])
    c.fill(body, red, angle=82, size=40, tones=[hi, lo], feather=3, light=0.15)
    with c.within(body):
        c.fill(smooth([(300, 150), (400, 200), (400, 450), (250, 450), (312, 350), (322, 250)]), lo, angle=78, size=30, tones=["#4a2028"], feather=8, under=0.6)
        c.fill(snip((60, 366), (120, 350), (180, 374), (240, 352), (310, 376), (392, 354), (400, 450), (60, 450)), soot, angle=4, size=26, tones=["#45404a", "#1d1a22"], feather=6)  # the fire came up to there
        for pts in ([(150, 268), (176, 258), (190, 278), (178, 300), (152, 296)], [(268, 232), (284, 226), (292, 242), (276, 250)], [(208, 330), (222, 326), (224, 342), (210, 344)]):  # where it has been dropped
            c.fill(snip(*pts), "#2f2a30", size=9, feather=1.8)
            (x, y), n = pts[-1], len(pts)
            c.line([(x, y), (x + 12, y + 5), (pts[n - 2][0], pts[n - 2][1] + 1)], "#b5764a", 5)
        c.line([(176, 298), (180, 326), (176, 352)], "#b5764a", 5, alpha=0.8)
        c.stroke([(140, 206), (116, 270), (108, 340)], 17, "#e8a68c", dry=0.45, taper=0.6)
        c.dabs(ellipse(320, 300, 40, 60), ["#b9a75a", "#d2c27a", "#a9a29a"], 15, 15, long=1.1)  # lichen, on the side of the rain
    c.lit(body, 24, 0.4, 0.4, 16)
    for x in (110, 344):
        c.fill(snip((x - 14, 166), (x + 12, 164), (x + 13, 192), (x - 14, 193)), "#4a4d54", size=8, tones=["#8f9592"], feather=2)
    c.fill(snip((128, 158), (326, 157), (332, 178), (122, 179)), soot, angle=3, size=9, tones=["#5a5866"], feather=2)
    lid = smooth([(136, 160), (156, 128), (226, 112), (298, 128), (318, 160), (226, 166)])
    c.fill(lid, red, angle=12, size=20, tones=[hi, lo], feather=2.5)
    c.lit(lid, 14, 0.5, 0.35, 9)
    c.fill(smooth([(238, 120), (270, 112), (314, 132), (322, 158), (282, 162), (254, 146)]), "#6d7a45", angle=30, size=12, tones=["#93a05c", "#4b5a36"], feather=5)  # moss has the lid
    c.dabs(ellipse(284, 138, 30, 18), ["#a9b46a", "#59683a"], 26, 9, long=1.2)
    c.fill(snip((210, 90), (242, 90), (238, 118), (214, 118)), soot, size=8, tones=["#6a6874"], feather=2.5)
    for x, tall, lean, ink, w in ((70, 78, -24, "#a9853f", 10), (88, 52, 14, "#c9a557", 9), (352, 60, -10, "#c9a557", 9), (378, 96, 26, "#a9853f", 11), (394, 58, 30, "#8b6b35", 9)):
        grass(c, x, 440, tall, lean, ink, w)


@thing("bottes", 420, 440)
def waiting_boots(c):
    """Side by side, heels together, as in a hall. Something has started to grow in one of them."""
    def boot(x, ink, flip):
        q = lambda u, v: (x + u * flip, v)
        pale, deep = mix(ink, "#d8d69a", 0.34), mix(ink, "#12201e", 0.45)
        shaft = smooth([q(-50, 74), q(-54, 150), q(-47, 232), q(-50, 300), q(-56, 350), q(0, 370), q(56, 350), q(48, 300), q(46, 232), q(54, 150), q(52, 74)])
        c.fill(shaft, ink, angle=88, size=32, tones=[pale, deep], feather=3)
        with c.within(shaft):
            c.fill(smooth([(x + 14, 60), (x + 90, 60), (x + 90, 380), (x + 26, 380), (x + 32, 300), (x + 10, 220)]), deep, angle=84, size=22, tones=[mix(ink, "#12201e", 0.6)], feather=7, under=0.55)
            for y in (236, 258, 280):  # it has bent there ten thousand times
                c.line([q(-44, y), q(0, y + 13), q(44, y + 2)], mix(ink, "#10181a", 0.62), 6, alpha=0.8)
                c.line([q(-40, y - 7), q(0, y + 5), q(36, y - 5)], pale, 4, alpha=0.7)
            c.stroke([(x - 32, 114), (x - 34, 170), (x - 28, 218)], 13, mix(ink, "#f4f0c8", 0.55), dry=0.4, taper=0.6)
        c.lit(shaft, 16, 0.4, 0.3, 11)
        # the foot comes towards us, a little outwards
        sole = smooth([q(-56, 352), q(-54, 398), q(-34, 432), q(16, 443), q(64, 434), q(84, 402), q(74, 356), q(10, 330)])
        c.fill(sole, "#cdbd95", angle=8, size=16, tones=["#e8dcb8", "#8c7b5c"], feather=2.5)
        toe = smooth([q(-54, 344), q(-52, 384), q(-32, 414), q(14, 424), q(60, 415), q(78, 388), q(70, 346), q(44, 316), q(0, 308), q(-40, 318)])
        c.shade(toe, "#2a2420", 0.5, 4, 0, 5)
        c.fill(toe, ink, angle=12, size=24, tones=[pale, deep], feather=3)
        with c.within(toe):
            c.fill(smooth([q(-60, 392), q(-20, 404), q(30, 400), q(84, 372), q(90, 440), q(-60, 440)]), deep, angle=6, size=16, feather=6, under=0.6)
            c.line([q(-50, 352), q(-10, 326), q(40, 326), q(70, 352)], mix(ink, "#10181a", 0.55), 5, alpha=0.8)  # the cap of the toe
            c.fill(smooth([q(-14, 350), q(12, 340), q(40, 346), q(46, 362), q(14, 356), q(-10, 364)]), mix(ink, "#f4f0c8", 0.6), angle=8, size=9, feather=4, under=0.4)
        c.lit(toe, 14, 0.4, 0.3, 9)
        c.fill(ellipse(x, 76, 53, 21), "#d3c6ad", angle=4, size=14, tones=["#efe6d0", "#a89a86"], feather=2.5)
        hole = ellipse(x + 1, 79, 42, 14)
        c.fill(hole, "#2c2a33", size=12, tones=["#46424c"], feather=2)
        return hole
    boot(136, "#4d6f45", -1)
    hole = boot(284, "#557a4b", 1)
    for x, tall, lean, ink, w in ((272, 62, -30, "#93a05c", 9), (284, 74, 4, "#b4bd74", 9), (296, 54, 32, "#7d8a4c", 9)):
        grass(c, x, 86, tall, lean, ink, w)
    c.fill(ellipse(312, 32, 7, 7), "#f0e4c8", size=4, feather=1.4)
    c.fill(ellipse(286, 12, 8, 7.5), "#f0e4c8", size=4, tones=["#dba6b6"], feather=1.4)
    c.tube([(243, 84), (262, 95), (286, 98), (312, 93), (326, 84)], "#efe6d0", 7)  # the lip of the boot, in front of what grows
    c.dabs(smooth([(66, 384), (180, 392), (176, 420), (72, 412)]), ["#6a4d36", "#8a6a4c", "#4f3829"], 13, 9, angle=4, long=1.6)
    c.dabs(smooth([(240, 392), (354, 384), (348, 412), (244, 420)]), ["#6a4d36", "#8a6a4c", "#4f3829"], 10, 9, angle=4, long=1.6)
    for x, tall, lean, ink, w in ((52, 74, -18, "#a9853f", 10), (70, 50, 10, "#c9a557", 9), (208, 64, 8, "#a9853f", 9), (218, 40, 18, "#c9a557", 8), (366, 82, 20, "#a9853f", 10), (352, 46, -4, "#c9a557", 8)):
        grass(c, x, 440, tall, lean, ink, w)


@thing("caisse", 520, 400)
def nest_crate(c):
    """Property of the port of Mallaig. The tenants have left."""
    pine, pale, dark, deep = "#a98a5e", "#d6bb8b", "#775c40", "#30282b"
    back = snip((66, 128), (454, 126), (500, 214), (20, 216))
    c.fill(back, deep, angle=4, size=22, tones=["#46393a"], feather=2.5)
    c.fill(snip((64, 96), (456, 94), (460, 152), (60, 154)), dark, angle=2, size=16, tones=["#8f7250", "#5a4534"], feather=2.5)
    c.fill(snip((60, 92), (460, 90), (461, 102), (59, 104)), pale, angle=2, size=8, feather=1.8)
    for pts, tone in (([(14, 212), (56, 92), (74, 94), (40, 218)], pale), ([(506, 210), (464, 90), (448, 92), (480, 216)], dark)):
        c.fill(snip(*pts), tone, angle=72, size=10, tones=[mix(tone, deep, 0.3)], feather=2)
    # the nest, wider than its box
    straw = ["#b8955a", "#d6b878", "#8a6a40", "#e6d09a", "#6f5538"]
    bed = smooth([(64, 214), (92, 156), (160, 128), (262, 118), (362, 128), (430, 158), (458, 214), (400, 252), (120, 252)])
    c.fill(bed, "#94733f", angle=8, size=24, tones=["#b8955a", "#5f4830"], feather=7)
    for i in range(150):
        a = c.rng.uniform(0, math.tau)
        r = c.rng.uniform(0.62, 1.02)
        x, y = 262 + math.cos(a) * 186 * r, 184 + math.sin(a) * 58 * r
        t = a + math.pi / 2 + c.rng.normal(0, 0.34)
        n = c.rng.uniform(24, 52)
        dx, dy = math.cos(t) * n, math.sin(t) * n * 0.36
        c.line([(x - dx, y - dy), (x, y - 4), (x + dx, y + dy)], straw[int(c.rng.integers(5))], 5.4, alpha=0.95)
    cup = ellipse(262, 180, 118, 34)
    c.shade(cup, "#2c1f22", 0.75, 9)
    for i in range(46):  # it is lined with wool
        a = c.rng.uniform(0, math.tau)
        x, y = 262 + math.cos(a) * 92 * c.rng.random() ** 0.5, 188 + math.sin(a) * 20 * c.rng.random() ** 0.5
        c.line([(x - 13, y + 3), (x, y - 5), (x + 13, y + 2)], ["#d9cdb6", "#a99c8c", "#efe6d2"][i % 3], 5, alpha=0.7)
    egg, inside = "#8fb5a6", "#eee7d2"
    for x, y, turn, k in ((192, 178, -34, 1), (262, 188, 12, 1.12), (334, 174, 40, 0.96)):  # three halves
        with c.moved(x, y, turn, k):
            half = smooth([(-32, -8), (-30, 14), (-14, 31), (8, 32), (27, 17), (32, -6), (22, -14), (13, -3), (3, -15), (-8, -4), (-18, -16)])
            c.shade(half, "#2c1f22", 0.5, 6, 2, 6)
            c.fill(half, egg, angle=62, size=16, tones=["#b9d4c4", "#5f8a82"], feather=2)
            c.fill(smooth([(-29, -8), (-18, -15), (-8, -4), (3, -14), (13, -3), (22, -13), (29, -6), (14, 6), (-12, 6)]), inside, size=9, tones=["#ffffff", "#c9bfa8"], feather=1.8)
            for px, py in ((-16, 14), (0, 22), (12, 13), (-5, 12), (20, 6), (6, 28)):
                c.fill(ellipse(px, py, 2.8, 2.4), "#4c4a48", size=3, feather=0.9)
    c.fill(snip((24, 214), (496, 214), (496, 396), (24, 396)), deep, angle=4, size=20, tones=["#46393a"], feather=2)
    # its front, and what is left of the name
    for y0, y1, off, tone in ((224, 306, 0, pine), (314, 398, 4, mix(pine, dark, 0.2))):
        board = snip((18 + off, y0), (502 - off, y0 - 1), (499, y1), (20, y1 + 1))
        c.fill(board, tone, angle=2, size=30, tones=[pale, dark], feather=3)
        with c.within(board):
            for k in range(6):
                y = y0 + 8 + k * 13
                c.line([(24, y), (170, y + c.rng.normal(0, 5)), (330, y + c.rng.normal(0, 5)), (498, y)], "#5d4530", 2.6, alpha=0.4)
            c.shade(snip((380, y0), (510, y0), (510, y1), (350, y1)), "#3a2c30", 0.36, 18)
            c.line([(24, y0 + 3), (260, y0 + 1), (490, y0 + 3)], "#efdcae", 5, alpha=0.8)
    c.type("MALLAIG", 262, 293, 74, "#2c4a5c", "bold", 0.5, worn=0.4)
    c.type("N° 11", 262, 374, 42, "#2c4a5c", "bold", 0.5, worn=0.5)
    for x, tone in ((22, pale), (466, dark)):
        post = snip((x, 220), (x + 32, 219), (x + 31, 400), (x + 1, 400))
        c.fill(post, tone, angle=88, size=11, tones=[mix(tone, "#fff2d0", 0.2), mix(tone, deep, 0.35)], feather=2)
        for y in (246, 288, 334, 380):
            c.fill(ellipse(x + 15, y, 4, 4), "#4a3a34", size=4, feather=1)
            c.line([(x + 15, y + 3), (x + 15, y + 20)], "#7a4431", 4, alpha=0.6)
    lip = smooth([(70, 214), (120, 222), (262, 228), (410, 222), (452, 214), (420, 236), (262, 242), (110, 236)])
    c.fill(lip, "#94733f", angle=8, size=12, tones=["#b8955a", "#5f4830"], feather=4)
    for i in range(34):
        x, n = c.rng.uniform(84, 440), c.rng.uniform(18, 40)
        c.line([(x - n, 226 + c.rng.normal(0, 5)), (x, 222 + c.rng.normal(0, 4)), (x + n, 228 + c.rng.normal(0, 5))], straw[i % 5], 5)
    for pts in ([(120, 236), (108, 266), (96, 280)], [(404, 232), (420, 262), (436, 268)], [(236, 234), (232, 256), (240, 270)]):  # straw that hangs over the edge
        c.line([(pts[0][0] + (262 - pts[0][0]) * 0.1, 214), *pts], straw[1], 5)
    for x, tall, lean, ink in ((10, 74, 6, "#7d8a4c"), (30, 44, -14, "#a9853f"), (494, 84, 10, "#7d8a4c"), (478, 48, -8, "#a9853f")):
        grass(c, x, 400, tall, lean, ink, 9)


if __name__ == "__main__":
    args = sys.argv[1:]
    if args[:1] == ["--to"]:
        shore.ART, args = args[1], args[2:]
    for name, (draw, w, h) in THINGS.items():
        if args and not any(a in name for a in args):
            continue
        c = Table(w, h, seed=sum(map(ord, name)))
        draw(c)
        c.save(f"{shore.ART}/{name}.webp", 84)
        shore.pack(name, 60)
        print(name)
