"""Who lives between the tide and the fields, and what grows or washes up there.

    uv run -q --with skia-python --with numpy --with pillow --with fonttools --with brotli tools/draw/shore.py [part of a name ...]

Writes src/art/<name>.webp, already made light with the settings of pack.sh (needs magick and cwebp).
Animals: one file per pose, feet on the bottom edge. Plants: strips of four, see STRIPS below.
Lost things: 440 x 440, in the manner of the objet-* of paper.py.
"""
import math
import subprocess
import sys
from contextlib import contextmanager

import numpy as np
import skia

from brush import ellipse, smooth
from figure import ART, DRAWINGS, Fig, bend, drawing, rotated, run
from paper import CREAM, GLOW, LAMP, MADDER, Sheet, lit, mix
from paper import poly as snip
from plants import at, blade, fan, flat, save, walk

# Inks come as: ink, shade, light. Light comes from the upper left.
INK = "#1c1922"
SPARK = "#eee9df"


def beat(k, n=4):
    """Where two feet are at drawing k of a run of n: (forward, lift) for the near one and the far one, forward from -1 to 1."""
    for p in (k / n, k / n + 0.5):
        yield math.cos(p * 2 * math.pi), max(0, -math.sin(p * 2 * math.pi))


# ---------- Sanderling, which has never once stood still ----------
def becasseau(c, step=None, peck=0, sleep=False):
    """step: 0 to 3, running. peck: 1 the bill goes in, 2 it goes deeper. sleep: on one leg."""
    white, grey, black = ("#f3eee3", "#b9bcc6", "#fffdf6"), ("#a9afb8", "#7d8492", "#d3d6d6"), ("#2c2a36", "#1c1922", "#5b5866")
    hip = (196, 222)
    c.c.translate(38, 0)
    c.fresh("leg")
    if step is None:
        feet = [(212, 0)] if sleep else [(178, 0), (214, 0)]
        for x, up in feet:
            with c.rod([(x - 4, 214), (x - 8, 262), (x, 314)], [15, 11, 9], black, (3, 10, 3), 0.7):
                pass
            with c.cut([(x - 8, 309, 3), (x + 4, 307, 3), (x + 32, 317, 2), (x - 8, 318, 2)], black[0], 0.7):
                pass
    else:
        legs = lambda k, back: [(196 + 8 + fwd * 70, 311 - lift * 46) for fwd, lift in beat(k - back)]
        for back, ink in ((0.75, "#8d8f94"), (0.4, "#6a6974")):  # where the feet were a moment ago
            for foot in legs(step, back):
                with c.rod([(200, 214), bend((200, 214), foot, 50, 58, -1), foot], [10, 8, 6], (ink, ink, ink), (3, 6, 3), 0.6):
                    pass
        for (fwd, lift), foot, ink in list(zip(beat(step), legs(step, 0), (black, (black[1], black[1], black[0]))))[::-1]:
            with c.rod([(200, 214), bend((200, 214), foot, 50, 58, -1), foot], [15, 11, 9], ink, (3, 6, 3), 0.7):
                pass
            with c.moved(*foot, -30 if fwd > 0.5 else 40 if lift > 0.1 or fwd < -0.5 else 0):
                with c.cut([(-6, -2, 3), (6, -4, 3), (30, 6, 2), (-6, 7, 2)], ink[0], 0.7):
                    pass
    tilt = {0: 0, 1: 36, 2: 41}[peck] + (6 if step is not None else 0)
    bob = 0 if step is None else (-3, 4, -3, 4)[step]
    with c.moved(0, bob, tilt, hip):
        puff = 8 if sleep else 0
        c.fresh("body")
        with c.cut([(80, 204, 5), (112, 146, 50), (176, 98 - puff, 70), (270, 92 - puff, 50), (322 + puff, 150, 60), (296 + puff, 222, 60), (212, 250 + puff, 70), (128, 230, 40)], white[0], 1.6):
            c.facet([(60, 220), (190, 214), (290, 186), (340, 140), (340, 270), (60, 270)], 90, white[1], 80)
        c.fresh("wing")
        with c.cut([(52, 212, 3), (106, 144, 40), (174, 95 - puff, 60), (250, 94 - puff, 40), (280, 138, 30), (232, 186, 40), (140, 210, 40)], grey[0], 1.4):
            c.facet([(40, 220), (150, 186), (250, 154), (296, 130), (290, 210), (40, 236)], 90, grey[1], 60)
            c.facet([(90, 158), (172, 86 - puff), (262, 86 - puff), (250, 112), (184, 116), (122, 160)], 90, grey[2])
            c.facet([(40, 220), (90, 160), (116, 170), (98, 220)], 0, black[0])
            c.facet([(258, 124), (296, 120), (290, 170), (252, 178), (246, 152)], 0, black[0])
        c.fresh("head")
        if sleep:
            with c.cut([(206, 116, 20), (210, 66, 30), (246, 44, 30), (284, 60, 26), (296, 96, 24), (280, 134, 30), (226, 140, 20)], white[0], 1.4):
                c.facet([(200, 100), (206, 60), (246, 36), (290, 52), (296, 76), (246, 74), (216, 96)], 90, grey[0])
                c.facet([(206, 80), (222, 58), (250, 40), (262, 42), (240, 62), (218, 92)], 0, grey[2])
                c.facet([(250, 110), (310, 80), (310, 150), (230, 150)], 60, white[1], 60)
            c.facet([(240, 92), (252, 98), (266, 93), (252, 102)], 90, INK)
            with c.cut([(226, 94, 5), (228, 112, 5), (176, 124, 3), (172, 118, 3)], black[0], 0.7):
                pass
            with c.cut([(120, 150, 20), (176, 112, 20), (214, 112, 10), (220, 128, 10), (180, 146, 20)], grey[0], 1):  # its own blanket
                c.facet([(120, 140), (176, 104), (214, 108), (180, 124)], 90, grey[2])
        else:
            with c.moved(0, 0, {0: 0, 1: 46, 2: 49}[peck] - (9 if step is not None else 0), (268, 130)):
                with c.cut([(222, 128, 30), (240, 70, 40), (290, 42, 36), (336, 58, 28), (346, 90, 16), (334, 130, 40), (304, 176, 40), (250, 160, 30)], white[0], 1.4):
                    c.facet([(214, 140), (236, 60), (290, 32), (346, 54), (340, 74), (296, 76), (268, 98), (256, 126), (240, 150)], 90, grey[0])
                    c.facet([(222, 110), (246, 64), (290, 34), (312, 42), (276, 60), (254, 92), (238, 124)], 0, grey[2])
                    c.facet([(290, 140), (350, 100), (360, 190), (280, 190)], 60, white[1], 60)
                with c.cut([(338, 74, 4), (354, 77, 5), (398, 92, 3), (396, 98, 3), (350, 97, 5), (338, 96, 4)], black[0], 0.7):
                    pass
                c.blot(318, 84, 7.5, 7.5, INK, rough=0.03)


for suffix, how in {"": {}, **{f"-court-{k + 1}": dict(step=k) for k in range(4)}, "-pique": dict(peck=1), "-pique-2": dict(peck=2), "-dort": dict(sleep=True)}.items():
    drawing(480, 320, 160, "becasseau" + suffix, **how)(becasseau)


# ---------- Oystercatcher, always in the middle of a complaint ----------
PIED = dict(black=("#2a2833", "#1a1922", "#5d5a6a"), white=("#f1ece0", "#b9bac4", "#fffdf6"), red=("#c4392d", "#8c2830", "#e27862"), legs=("#c98f8b", "#91606a", "#e3b8ae"))


def huitrier(c, feet=(0, 0), peck=False, cry=False):
    black, white, red, legs = PIED["black"], PIED["white"], PIED["red"], PIED["legs"]
    c.c.translate(42, 0)
    for k, x in ((1, 270), (0, 300)):
        c.fresh("leg")
        fwd = feet[k]
        up = 16 * (fwd > 20)
        with c.rod([(x, 290), (x - 4 + fwd * 0.35, 336), (x + fwd, 392 - up)], [18, 14, 13], (legs[1], legs[1], legs[0]) if k else legs, (3, 10, 3), 0.8):
            pass
        with c.moved(x + fwd, -up):
            with c.cut([(-9, 385, 3), (6, 383, 3), (38, 397, 3), (-10, 398, 3)], legs[1] if k else legs[0], 0.8):
                pass
    with c.moved(0, 0, 30 if peck else 10 if cry else 0, (290, 290)):
        c.fresh("body")
        with c.cut([(100, 270, 5), (170, 206, 50), (270, 162, 70), (370, 150, 50), (428, 196, 50), (416, 262, 60), (340, 314, 60), (240, 310, 60), (160, 290, 30)], white[0], 2):
            c.facet([(100, 300), (240, 282), (360, 270), (440, 210), (440, 330), (100, 330)], 90, white[1], 90)
            c.facet([(240, 130), (450, 130), (450, 250), (408, 262), (368, 236), (344, 200), (260, 190)], 0, black[0])  # the bib
            c.facet([(400, 170), (450, 170), (450, 270), (404, 264), (392, 230)], 0, black[1], 70)
        c.fresh("wing")
        with c.cut([(74, 282, 4), (164, 204, 50), (270, 158, 60), (356, 158, 40), (376, 196, 40), (330, 252, 50), (200, 276, 50)], black[0], 1.8):
            c.facet([(150, 206), (268, 150), (366, 148), (352, 170), (270, 182), (180, 222)], 90, black[2])
            c.facet([(70, 290), (220, 250), (330, 214), (390, 190), (350, 270), (190, 290)], 90, black[1], 60)
            c.facet([(196, 262), (300, 232), (352, 206), (346, 226), (306, 252), (206, 276)], 90, white[0])
        about = (392, 176)
        with c.moved(0, 0, 34 if peck else 16 if cry else 0, about):
            c.fresh("head")
            with c.cut([(346, 200, 30), (366, 112, 40), (408, 78, 36), (456, 92, 28), (468, 124, 16), (450, 160, 24), (430, 224, 40), (380, 236, 30)], black[0], 1.8):
                c.facet([(350, 180), (364, 104), (408, 70), (430, 76), (394, 104), (380, 180)], 0, black[2])
                c.facet([(400, 170), (470, 130), (470, 240), (400, 240)], 60, black[1], 70)
            c.fresh("bill")
            for turn, shape in ((-9, ((452, 103, 4), (478, 104, 8), (584, 122, 3), (584, 127, 3), (478, 120, 4), (452, 120, 4))), (9, ((452, 118, 4), (478, 118, 4), (572, 125, 3), (570, 130, 3), (478, 134, 8), (452, 134, 4)))) if cry else ((0, ((452, 102, 4), (480, 104, 8), (590, 122, 4), (590, 130, 4), (480, 132, 8), (452, 132, 4))),):
                with c.moved(0, 0, turn, (456, 118)):
                    with c.cut(list(shape), red[0], 1):
                        c.facet([(440, 119), (600, 126), (600, 140), (440, 140)], 90, red[1])
                        c.facet([(470, 98), (560, 116), (560, 119), (470, 108)], 90, red[2])
            c.blot(430, 112, 10, 10, red[0], rough=0.03)
            c.blot(431, 112, 5, 5, INK, rough=0.03)


for suffix, how in {"": {}, "-pas-1": dict(feet=(34, -30)), "-pas-2": dict(feet=(-26, 24)), "-pique": dict(peck=True), "-crie": dict(cry=True)}.items():
    drawing(680, 400, 200, "huitrier" + suffix, **how)(huitrier)

# How high the wrist and the tip of the wings are, like the gull's
BEAT = {"a": (96, 40), "b": (176, 330), "c": (124, 118), "d": (92, 176)}


def huitrier_vole(c, wings):
    black, white, red = PIED["black"], PIED["white"], PIED["red"]
    mid, tip = BEAT[wings]
    half = (mid + tip) / 2
    lift = (tip < 180) - (tip > 250)
    for s, ink in ((1, (black[1], INK, black[0])), (-1, black)):
        c.fresh(f"wing {s}")
        X = lambda u: 390 + s * u * (0.94 if wings == "d" else 1)
        with c.cut([(X(6), 186), (X(110), mid, 50), (X(220), half - (26 if lift > 0 else 0), 60), (X(338), tip, 6), (X(236), half + 50, 50), (X(120), mid + 88, 40), (X(16), 246)], ink[0], 2):
            c.facet([(X(0), 176), (X(110), mid - 10), (X(220), half - 36 * (lift > 0) - 6), (X(350), tip - 10), (X(220), half + 10 - 20 * (lift > 0)), (X(112), mid + 22), (X(0), 206)], 90, ink[2])
            c.facet([(X(20), 226), (X(116), mid + 54), (X(216), half + 28), (X(290), (half + tip) / 2 + 18), (X(236), half + 56), (X(120), mid + 96), (X(16), 256)], 90, white[0] if s < 0 else white[1])  # the bar everybody knows them by
    c.fresh("body")
    with c.cut([(224, 258, 4), (300, 216, 30), (360, 182, 40), (440, 170, 50), (506, 168, 30), (540, 192, 18), (522, 226, 30), (430, 262, 60), (330, 270, 40), (244, 288, 4)], white[0], 2):
        c.facet([(250, 290), (330, 252), (440, 236), (560, 206), (560, 290)], 90, white[1], 80)
        c.facet([(346, 160), (560, 150), (560, 230), (520, 240), (470, 246), (440, 220), (380, 204)], 0, black[0])
        c.facet([(380, 176), (500, 158), (530, 170), (500, 182), (400, 196)], 90, black[2])
        c.facet([(210, 250), (256, 236), (276, 262), (268, 296), (210, 296)], 0, black[0])
    with c.cut([(528, 186, 4), (556, 190, 8), (652, 218, 3), (650, 225, 3), (550, 212, 8), (528, 208, 4)], red[0], 1):
        c.facet([(520, 200), (660, 224), (660, 236), (520, 220)], 90, red[1])
    c.blot(510, 190, 8, 8, red[0], rough=0.03)
    c.blot(511, 190, 4, 4, INK, rough=0.03)


for wings in BEAT:
    drawing(800, 400, 200, f"huitrier-vole-{wings}", wings=wings)(huitrier_vole)


# ---------- Shore crab, seen by somebody who has crouched ----------
SHELL = ("#59663f", "#34403a", "#98a062")
UNDER = ("#b3aa74", "#7f7a5a", "#d6cf9c")


def claw(c, side, elbow, x, y, turn, flip, gape=8, k=1.0):
    """The arm, then the hand. side: -1 on the left. (x, y) is the wrist, turn where the hand points, flip which side its thumb is on."""
    c.fresh("arm")
    with c.rod([(260 + side * 58, 234), elbow, (x, y)], [30, 34, 28], SHELL, (6, 12, 6), 1.2):
        pass
    c.fresh("claw")
    q = rotated(x, y, turn)
    at_ = lambda u, v, *r: q(u * k, v * k * flip, *r)
    with c.moved(0, 0, gape * flip, at_(40, 14)):
        with c.cut([at_(30, 0, 6), at_(70, 8, 14), at_(112, -6, 3), at_(106, 16, 14), at_(74, 36, 16), at_(34, 32, 6)], SHELL[1], 1.2):
            c.facet([at_(84, -14), at_(124, -14), at_(124, 30), at_(90, 30)], 0, INK, alpha=0.8)
    with c.cut([at_(-14, -14, 10), at_(24, -40, 20), at_(76, -38, 20), at_(120, -8, 3), at_(76, -4, 10), at_(54, 14, 8), at_(18, 34, 16), at_(-14, 14, 10)], SHELL[0], 1.4):
        c.facet([at_(-24, 10), at_(40, 0), at_(80, -10), at_(60, 44), at_(-24, 44)], 90, UNDER[0], 0)
        c.facet([at_(-14, -18), at_(24, -48), at_(76, -48), at_(104, -24), at_(70, -26), at_(24, -22)], 90, SHELL[2])
        c.facet([at_(94, -44), at_(134, -20), at_(124, 4), at_(90, 0)], 0, INK, alpha=0.8)


def crabe(c, step=0, up=False, buried=False):
    """step: 1 or 2, the legs of one side reach while the others pull. up: both claws at you."""
    c.c.translate(10, 0)
    c.fresh("legs")
    sink = 106 if buried else 0
    tilt = {0: 0, 1: -3, 2: 3}[step]
    if not buried:
        for s in (-1, 1):
            for k, (kx, ky, tx, ty) in enumerate(((150, 122, 206, 262), (170, 150, 222, 294), (166, 180, 206, 314), (146, 204, 176, 317))):
                reach = 0 if not step else (1 if (k + step) % 2 else -1) * 18
                far = k in (0, 1)
                foot = (260 + s * tx + reach, ty - (14 if step and (k + step + (s > 0)) % 2 else 0))
                knee = (260 + s * (kx + 12 * up) + reach * 0.4, ky + 34 * up - (6 if step and (k + step) % 2 else 0))
                ink = (SHELL[1], "#26302f", SHELL[0]) if far else SHELL
                with c.rod([(260 + s * 84, 196 + k * 8), knee, foot], [28, 29, 8], ink, (4, 10, 2), 1):
                    pass
    if up:
        claw(c, -1, (128, 206), 142, 134, -82, 1, 26)
        claw(c, 1, (392, 206), 378, 134, -98, -1, 26)
    with c.moved(0, sink + (-16 if up else 0), tilt, (260, 200)):
        c.fresh("face")
        with c.cut([(186, 196, 10), (334, 196, 10), (318, 244, 20), (290, 262, 14), (230, 262, 14), (202, 244, 20)], UNDER[0], 1.4):
            c.facet([(180, 180), (340, 180), (330, 226), (260, 236), (190, 226)], 90, UNDER[1], 50)
            c.facet([(256, 214), (262, 214), (264, 270), (256, 270)], 0, UNDER[1])
        c.fresh("shell")
        with c.cut([(196, 104, 40), (260, 92, 60), (324, 104, 40), (374, 136, 16), (366, 150, 2), (386, 158, 2), (364, 169, 2), (380, 180, 2), (354, 187, 2), (362, 200, 2), (336, 212, 6), (296, 212, 4), (286, 220, 5), (260, 214, 5), (234, 220, 5), (224, 212, 4), (184, 212, 6), (158, 200, 2), (166, 187, 2), (140, 180, 2), (156, 169, 2), (134, 158, 2), (154, 150, 2), (146, 136, 16)], SHELL[0], 1.6):
            c.facet([(130, 196), (200, 178), (260, 186), (320, 178), (390, 150), (390, 240), (130, 240)], 90, SHELL[1], 60)
            c.facet([(140, 156), (194, 100), (260, 84), (300, 92), (240, 108), (204, 130), (170, 166)], 90, SHELL[2])
            c.facet([(214, 140), (232, 132), (240, 164), (222, 176)], 0, "#4c5a3c")
            c.facet([(306, 140), (288, 132), (280, 164), (298, 176)], 0, "#4c5a3c")
            c.dabs([(180, 140), (260, 104), (344, 146), (320, 180), (200, 180)], [UNDER[0], SHELL[2]], 9, 9, angle=8, long=1.2)
        for s in (-1, 1):
            with c.rod([(260 + s * 30, 214), (260 + s * 34, 198)], [13, 15], SHELL, (3, 3, 6), 0.7):
                pass
            c.blot(260 + s * 36, 190, 14, 13, UNDER[2], rough=0.03)
            c.blot(260 + s * 36, 191, 10.5, 10, INK, rough=0.03)
            c.blot(256 + s * 36, 187, 3, 3, SPARK)
        if buried:
            c.dabs([(190, 130), (260, 96), (330, 130), (350, 166), (170, 166)], ["#cdbf9f", "#a99a7f"], 20, 9, long=1.1)
    if not up and not buried:
        d = {0: 0, 1: -7, 2: 7}[step]
        claw(c, -1, (138, 250), 132 + d, 280, 6, -1, 8, 0.92)
        claw(c, 1, (382, 250), 388 + d, 280, 174, 1, 8, 0.92)


for suffix, how in {"": {}, "-pas-1": dict(step=1), "-pas-2": dict(step=2), "-pinces": dict(up=True), "-enfoui": dict(buried=True)}.items():
    drawing(540, 320, 140, "crabe" + suffix, **how)(crabe)


# ---------- Otter, just out of the water ----------
FUR = ("#57443f", "#352a30", "#806a60")
WET = "#aaa5a4"
THROAT = ("#bcab9a", "#8d7d7c", "#dccfbc")


def otter_head(c, x, y, turn=0, jaw=0, awake=True):
    """Side view. (x, y): where the skull meets the neck."""
    at_ = rotated(x, y, turn)
    c.fresh("otter head")
    if jaw:
        with c.cut([at_(-10, 20, 10), at_(80, 0, 8), at_(110, 4 + jaw, 8), at_(100, 20 + jaw, 12), at_(56, 40 + jaw * 0.4, 20), at_(0, 56, 20)], THROAT[1], 1.4):
            pass
    with c.cut([at_(-50, -24, 20), at_(-30, -68, 34), at_(26, -82, 34), at_(76, -70, 20), at_(108, -58, 14), at_(124, -34, 12), at_(120, -6, 16), at_(96, 16 - jaw * 0.5, 20), at_(50, 38, 30), at_(-10, 54, 30), at_(-54, 40, 20)], FUR[0], 1.8):
        c.facet([at_(140, -40), at_(92, -40), at_(64, -16), at_(20, -2), at_(-20, 22), at_(-60, 44), at_(-20, 80), at_(140, 60)], 90, THROAT[0])
        c.facet([at_(140, 0), at_(92, 4), at_(44, 18), at_(-20, 40), at_(-20, 80), at_(140, 60)], 90, THROAT[1], 50)
        c.facet([at_(-54, -30), at_(-34, -76), at_(26, -92), at_(86, -74), at_(66, -64), at_(24, -70), at_(-16, -54), at_(-36, -20)], 90, FUR[2])
        c.facet([at_(0, -72), at_(26, -82), at_(56, -77), at_(28, -73)], 90, WET)
        c.facet([at_(126, -10), at_(98, 0), at_(74, -6), at_(98, -5)], 90, INK)
    with c.cut([at_(102, -62, 6), at_(122, -56, 7), at_(130, -40, 7), at_(116, -34, 6), at_(104, -46, 6)], INK, 1):
        c.facet([at_(104, -64), at_(122, -58), at_(120, -52), at_(106, -56)], 90, "#7d7788")
    with c.cut([at_(-26, -56, 8), at_(-18, -76, 10), at_(4, -74, 10), at_(6, -54, 8), at_(-10, -46, 8)], FUR[1], 1.2):
        c.facet([at_(-28, -60), at_(-18, -80), at_(4, -78), at_(-10, -67)], 90, FUR[2])
    if awake:
        c.blot(*at_(62, -47), 7, 7, INK, rough=0.03)
        c.blot(*at_(60, -50), 2, 2, SPARK)
    else:
        c.facet([at_(50, -50), at_(62, -44), at_(76, -48), at_(62, -39)], 90, INK)
    for k in range(3):
        c.facet([at_(102, -24 + k * 6), at_(68 + k * 6, 4 + k * 13), at_(102, -20 + k * 6)], 90, SPARK, alpha=0.8)


def paw(c, x, y, turn=0, far=False, k=1.0):
    """Webbed, flat on the ground when turn is 0."""
    at_ = rotated(x, y, turn)
    with c.cut([at_(-17 * k, -14 * k, 6), at_(10 * k, -16 * k, 8), at_(44 * k, -2, 5), at_(42 * k, 7, 3), at_(-18 * k, 7, 4)], FUR[1], 1.2):
        if not far:
            c.facet([at_(-20 * k, -20 * k), at_(16 * k, -20 * k), at_(48 * k, -4), at_(10 * k, -6 * k)], 90, FUR[0])


# Each pose: the spine from the tip of the tail to the neck, the head and how it hangs, then the feet: far hind, near hind, far fore, near fore (x, y, turn)
THICK = [12, 40, 76, 138, 140, 128, 112, 98]
LOPE = [
    ([(66, 404), (158, 388), (250, 350), (344, 304), (444, 236), (550, 302), (624, 302), (676, 282)], (686, 292, 7), ((420, 460, 0), (462, 469, 0), (540, 460, 0), (580, 469, 0))),
    ([(44, 432), (134, 422), (230, 394), (328, 352), (444, 292), (560, 290), (638, 268), (690, 246)], (700, 256, -1), ((306, 460, 0), (344, 469, 0), (650, 396, 40), (676, 414, 30))),
    ([(30, 392), (126, 372), (228, 348), (328, 332), (450, 310), (572, 330), (652, 314), (704, 290)], (716, 300, 4), ((212, 414, 130), (244, 434, 125), (690, 438, 20), (716, 462, 8))),
    ([(44, 348), (138, 346), (238, 326), (338, 292), (446, 254), (564, 324), (640, 330), (692, 310)], (702, 320, 10), ((348, 420, 40), (388, 438, 30), (596, 460, 0), (632, 469, 0))),
]


def otter_leg(c, k, spine, foot):
    """k: 0 far hind, 1 near hind, 2 far fore, 3 near fore."""
    x, y, turn = foot
    far, fore = k % 2 == 0, k > 1
    hip = spine[5 if fore else 3]
    hip = (hip[0] + (-16 if far else 16), hip[1] + 20)
    c.fresh("otter leg")
    with c.rod([hip, bend(hip, (x, y - 8), 72, 74, -1 if fore else 1), (x, y - 8)], [66, 46, 32] if fore else [76, 50, 32], (FUR[1], "#282026", FUR[0]) if far else FUR, (20, 30, 8), 1.6):
        pass
    paw(c, x, y, turn, far)


def otter_back(c, spine, thick=THICK):
    c.fresh("otter body")
    with c.rod(spine, thick, FUR, (3, 60, 20), 2.2):
        c.facet([(p[0] - 10, p[1] - w * 0.4) for p, w in zip(spine[3:7], thick[3:7])] + [(p[0] + 8, p[1] - w * 0.3) for p, w in list(zip(spine[4:6], thick[4:6]))[::-1]], 90, WET)


def loutre(c, lope=None):
    spine, head, feet = LOPE[lope] if lope is not None else (
        [(34, 448), (128, 428), (232, 384), (330, 338), (446, 308), (566, 332), (646, 292), (692, 244)], (702, 246, -2), ((316, 460, 0), (352, 469, 0), (560, 460, 0), (602, 469, 0)))
    for k in (0, 2):
        otter_leg(c, k, spine, feet[k])
    otter_back(c, spine)
    for k in (1, 3):
        otter_leg(c, k, spine, feet[k])
    otter_head(c, *head)


for suffix, how in {"": {}, **{f"-court-{k + 1}": dict(lope=k) for k in range(4)}}.items():
    drawing(900, 480, 220, "loutre" + suffix, **how)(loutre)


def otter_face(c, x, y):
    """Head on. (x, y): between the eyes."""
    at_ = lambda u, v, *r: (x + u, y + v, *r)
    c.fresh("otter face")
    for s in (-1, 1):
        with c.cut([at_(s * 40, -34, 8), at_(s * 52, -48, 10), at_(s * 70, -38, 10), at_(s * 66, -16, 8), at_(s * 48, -16, 8)], FUR[1], 1.2):
            c.facet([at_(s * 40, -40), at_(s * 54, -54), at_(s * 74, -40), at_(s * 54, -40)], 90, FUR[2] if s < 0 else FUR[0])
    with c.cut([at_(-66, 14, 24), at_(-60, -26, 30), at_(-30, -50, 30), at_(4, -54, 30), at_(36, -48, 30), at_(62, -24, 30), at_(68, 16, 24), at_(56, 52, 24), at_(26, 68, 20), at_(-22, 68, 20), at_(-54, 50, 24)], FUR[0], 1.8):
        c.facet([at_(24, -70), at_(90, -70), at_(90, 90), at_(30, 90), at_(48, 10)], 0, FUR[1], 70)
        c.facet([at_(-80, 20), at_(-70, -34), at_(-32, -62), at_(6, -64), at_(-10, -40), at_(-42, -20), at_(-52, 16)], 0, FUR[2])
        c.facet([at_(-28, -48), at_(0, -54), at_(24, -48), at_(0, -45)], 90, WET)
        c.facet([at_(-70, 34), at_(-40, 14), at_(-18, 4), at_(18, 4), at_(40, 14), at_(70, 34), at_(60, 90), at_(-60, 90)], 90, THROAT[0])
        c.facet([at_(6, 40), at_(70, 26), at_(70, 90), at_(-30, 90), at_(-14, 56)], 60, THROAT[1], 60)
    with c.cut([at_(-17, 2, 6), at_(17, 2, 6), at_(13, 20, 7), at_(0, 26, 6), at_(-13, 20, 7)], INK, 1):
        c.facet([at_(-14, 2), at_(8, 2), at_(4, 8), at_(-12, 8)], 90, "#7d7788")
    c.facet([at_(-1.5, 24), at_(1.5, 24), at_(2, 36), at_(24, 44), at_(1, 41), at_(-24, 44), at_(-2, 36)], 90, INK)
    for s in (-1, 1):
        c.blot(x + s * 34, y - 8, 7.5, 7.5, INK, rough=0.03)
        c.blot(x + s * 34 - 2, y - 11, 2.2, 2.2, SPARK)
        for k in range(3):
            c.facet([at_(s * 26, 22 + k * 6), at_(s * (78 - k * 4), 24 + k * 14), at_(s * 26, 25 + k * 6)], 90, SPARK, alpha=0.8)


def loutre_debout(c):
    c.fresh("otter tail")
    with c.rod([(420, 420), (320, 448), (210, 452), (110, 462)], [96, 56, 34, 10], FUR, (20, 60, 3), 1.8):
        pass
    paw(c, 494, 462, 0, True, 1.15)
    c.fresh("otter up")
    with c.cut([(368, 440, 40), (356, 350, 60), (384, 250, 60), (404, 170, 40), (500, 170, 40), (524, 250, 60), (540, 350, 60), (528, 440, 40), (450, 474, 30)], FUR[0], 2.2):
        c.facet([(340, 440), (346, 340), (374, 240), (396, 160), (424, 160), (404, 250), (384, 350), (388, 460)], 0, FUR[2])
        c.facet([(376, 390), (384, 330), (400, 262), (410, 262), (396, 336), (388, 400)], 0, WET)
        c.facet([(430, 150), (510, 150), (518, 240), (508, 340), (476, 400), (440, 330), (426, 240)], 90, THROAT[0])
        c.facet([(490, 150), (570, 150), (570, 480), (420, 480), (470, 410), (510, 320)], 0, FUR[1], 100)
    c.fresh("otter thigh")
    with c.cut([(372, 452, 20), (362, 392, 40), (404, 360, 40), (446, 392, 30), (450, 452, 20), (410, 470, 20)], FUR[0], 1.8):
        c.facet([(350, 430), (356, 380), (404, 350), (440, 372), (400, 380), (376, 440)], 90, FUR[2])
        c.facet([(420, 380), (470, 380), (470, 480), (380, 480)], 0, FUR[1], 60)
    paw(c, 424, 469, 0, False, 1.25)
    for pts, far in (([(506, 232), (520, 290), (488, 322)], True), ([(402, 230), (410, 296), (456, 326)], False)):  # held in front, like somebody waiting for change
        c.fresh("otter arm")
        with c.rod(pts, [46, 36, 28], (FUR[1], "#282026", FUR[0]) if far else FUR, (20, 24, 10), 1.5):
            pass
        x, y = pts[-1]
        d = -1 if far else 1
        with c.cut([(x - 14 * d, y - 14, 6), (x + 12 * d, y - 12, 8), (x + 22 * d, y + 8, 6), (x + 4 * d, y + 18, 6), (x - 14 * d, y + 12, 6)], FUR[1], 1.1):
            pass
    otter_face(c, 454, 112)


def prey(c, x, y, turn):
    """What is left of a cousin of the shore crab."""
    at_ = rotated(x, y, turn)
    c.fresh("prey")
    for k, (u, v) in enumerate(((-34, 34), (-14, 46), (12, 46), (34, 32))):
        with c.rod([at_(u * 0.5, 6), at_(u * 1.1, v * 0.5), at_(u, v)], [9, 8, 4], SHELL, (2, 4, 1), 0.8):
            pass
    with c.cut([at_(-40, 2, 8), at_(-26, -20, 14), at_(24, -22, 14), at_(42, 0, 8), at_(20, 18, 10), at_(-20, 18, 10)], SHELL[0], 1.2):
        c.facet([at_(-50, 6), at_(50, 0), at_(50, 30), at_(-50, 30)], 90, UNDER[0])
        c.facet([at_(-46, 0), at_(-28, -28), at_(28, -30), at_(20, -16), at_(-20, -12)], 90, SHELL[2])


def loutre_mange(c, chew=0):
    """chew: 0 the teeth go in, 1 the head comes up and it crunches."""
    spine = [(64, 462), (160, 454), (262, 430), (366, 384), (440, 296), (516, 240), (566, 206), (596, 178)]
    c.fresh("otter arm")
    paws = (656, 306 + 10 * chew)
    with c.rod([(552, 262), (590, 344), paws], [56, 42, 30], (FUR[1], "#282026", FUR[0]), (20, 26, 10), 1.5):
        pass
    paw(c, 480, 462, 0, True, 1.15)
    otter_back(c, spine, [12, 42, 84, 156, 158, 130, 112, 98])
    c.fresh("otter thigh")
    with c.cut([(330, 456, 20), (322, 392, 40), (374, 350, 40), (428, 384, 30), (440, 448, 20), (390, 470, 20)], FUR[0], 1.8):
        c.facet([(310, 430), (316, 380), (374, 340), (418, 362), (366, 372), (338, 440)], 90, FUR[2])
        c.facet([(390, 380), (460, 370), (460, 480), (340, 480)], 0, FUR[1], 70)
    paw(c, 424, 469, 0, False, 1.25)
    if chew:
        prey(c, paws[0] + 18, paws[1] - 16, 14)
    otter_head(c, 594, 192 - 10 * chew, 40 - 34 * chew, jaw=13 if chew else 8, awake=not chew)
    if not chew:
        prey(c, paws[0] + 18, paws[1] - 16, 6)
    c.fresh("otter near arm")
    with c.rod([(520, 270), (560, 356), (paws[0] - 4, paws[1] + 6)], [60, 44, 30], FUR, (20, 26, 10), 1.5):
        pass
    x, y = paws
    with c.cut([(x - 20, y - 8, 8), (x + 6, y - 14, 8), (x + 30, y - 8, 6), (x + 28, y + 8, 6), (x - 8, y + 20, 8)], FUR[1], 1.1):
        c.facet([(x - 20, y - 14), (x + 34, y - 18), (x + 30, y - 4), (x - 10, y)], 90, FUR[2])


def loutre_nage(c, stroke=0):
    """What shows. The bottom edge is the water."""
    d = 10 * stroke
    c.fresh("otter tail tip")
    with c.cut([(150, 500), (120, 462 + d, 20), (84, 436 + d * 1.8, 4), (134, 440 + d, 20), (206, 500)], FUR[1], 1.6):
        c.facet([(70, 430 + d), (130, 432 + d), (190, 480), (160, 480), (120, 452 + d)], 90, FUR[2])
    c.fresh("otter hump")
    with c.cut([(262, 500), (308, 454 - d * 0.6, 40), (388, 430 - d, 60), (476, 442 - d * 0.6, 50), (566, 500)], FUR[0], 2):
        c.facet([(240, 500), (330, 466 - d), (480, 466 - d), (590, 500), (590, 520), (240, 520)], 90, FUR[1], 40)
        c.facet([(330, 456 - d), (390, 438 - d), (456, 446 - d), (392, 448 - d)], 90, WET)
    c.fresh("otter nape")
    with c.cut([(540, 500), (590, 452 + d * 0.7, 30), (640, 390 + d * 0.7, 20), (700, 420, 10), (700, 500)], FUR[0], 1.8):
        c.facet([(530, 490), (584, 444 + d * 0.7), (640, 376 + d * 0.7), (650, 396 + d * 0.7), (606, 458 + d * 0.7), (566, 500)], 90, FUR[2])
    otter_head(c, 654, 440 + d * 0.7, -4 - 3 * stroke)


for suffix, (fn, how) in {"-debout": (loutre_debout, {}), "-mange": (loutre_mange, {}), "-mange-2": (loutre_mange, dict(chew=1)), "-nage": (loutre_nage, {}), "-nage-2": (loutre_nage, dict(stroke=1))}.items():
    drawing(900, 480, 220, "loutre" + suffix, **how)(fn)


# ---------- Wild rabbit ----------
COAT = ("#93857a", "#665c68", "#bdae9a")
SCUT = ("#f0e9dc", "#b9b0b9", "#fffdf6")


def rabbit_head(c, x, y, turn=0, ears=0, chew=0):
    """Side view. (x, y): where the skull meets the neck. ears: how far they lean back from straight up, degrees."""
    at_ = rotated(x, y, turn)
    for far in (1, 0):
        c.fresh("rabbit ear")
        e = rotated(*at_(14 + far * 14, -44), ears + turn * 0.4 + far * 11)
        with c.cut([e(-13, 10, 8), e(-19, -52, 24), e(-3, -104, 6), e(15, -56, 24), e(13, 10, 8)], COAT[1] if far else COAT[0], 1.3):
            if not far:
                c.facet([e(-1, 10), e(3, -50), e(-1, -96), e(26, -60), e(20, 10)], 0, "#a98a86")
                c.facet([e(-30, 0), e(-26, -60), e(-3, -112), e(-8, -56), e(-9, 0)], 0, COAT[2])
    c.fresh("rabbit head")
    with c.cut([at_(-30, 10, 20), at_(-24, -36, 30), at_(16, -58, 34), at_(62, -44, 24), at_(92, -14, 14), at_(90, 8 + chew * 5, 12), at_(68, 22 + chew * 5, 18), at_(24, 34, 30), at_(-20, 40, 20)], COAT[0], 1.6):
        c.facet([at_(110, 2), at_(70, 4), at_(30, 18), at_(-40, 20), at_(-40, 60), at_(110, 60)], 90, COAT[1], 60)
        c.facet([at_(-34, 0), at_(-28, -44), at_(16, -68), at_(70, -48), at_(50, -40), at_(14, -44), at_(-10, -24), at_(-16, 6)], 90, COAT[2])
        c.facet([at_(110, -2), at_(82, -2), at_(66, 12), at_(76, 40), at_(110, 40)], 90, SCUT[1])
    c.blot(*at_(40, -20), 13, 12, COAT[2], rough=0.03)
    c.blot(*at_(41, -20), 9, 9, INK, rough=0.03)
    c.blot(*at_(38, -23), 2.6, 2.6, SPARK)
    with c.cut([at_(84, -18, 3), at_(96, -12, 4), at_(92, -3, 3)], "#5d4148", 0.7):
        pass


def scut(c, x, y, k=1.0):
    c.fresh("scut")
    with c.cut([(x - 26 * k, y + 4, 12), (x - 18 * k, y - 22 * k, 14), (x + 12 * k, y - 26 * k, 12), (x + 24 * k, y + 8, 12), (x + 4 * k, y + 24 * k, 14), (x - 18 * k, y + 20 * k, 10)], SCUT[0], 1.2):
        c.facet([(x - 30 * k, y + 8), (x + 30 * k, y), (x + 30 * k, y + 40 * k), (x - 30 * k, y + 40 * k)], 90, SCUT[1], 30 * k)


def lapin(c, pose="assis", chew=0):
    c.c.translate(30, 20)
    P = {"assis": dict(back=[(92, 296, 30), (84, 226, 50), (128, 158, 60), (212, 128, 60), (288, 142, 40), (328, 190, 40), (320, 250, 40), (300, 300, 20)], head=(300, 146, 0), ears=-34, chest=300),
         "broute": dict(back=[(92, 296, 30), (80, 226, 50), (120, 156, 60), (200, 126, 60), (278, 160, 50), (332, 218, 40), (324, 268, 40), (300, 300, 20)], head=(322, 244 - 7 * chew, 40 - 6 * chew), ears=-66, chest=296),
         "oreilles": dict(back=[(96, 296, 30), (90, 230, 50), (136, 160, 60), (212, 118, 60), (284, 126, 40), (320, 180, 40), (318, 244, 40), (298, 300, 20)], head=(290, 138, -5), ears=4, chest=296)}[pose]
    scut(c, 84, 270)
    c.fresh("rabbit far leg")
    with c.rod([(P["chest"] + 14, 220), (P["chest"] + 22, 270), (P["chest"] + 26, 310)], [34, 24, 20], (COAT[1], COAT[1], COAT[0]), (8, 20, 6), 1.2):
        pass
    c.fresh("rabbit body")
    with c.cut([*P["back"], (200, 314, 30)], COAT[0], 2):
        hi = P["back"][1:5]
        c.facet([(60, 270), (180, 250), (260, 232), (340, 190), (350, 330), (60, 330)], 90, COAT[1], 100)
        c.facet([(x - 14, y - 14) for x, y, *_ in hi] + [(x + 4, y + 22) for x, y, *_ in hi[::-1]], 90, COAT[2])
    c.fresh("rabbit near leg")
    with c.rod([(P["chest"] - 6, 230), (P["chest"], 276), (P["chest"] + 2, 306)], [36, 26, 22], COAT, (8, 20, 6), 1.2):
        pass
    with c.cut([(P["chest"] - 10, 300, 6), (P["chest"] + 14, 298, 6), (P["chest"] + 32, 312, 6), (P["chest"] + 30, 318, 3), (P["chest"] - 10, 318, 3)], COAT[2], 1):
        pass
    c.fresh("rabbit thigh")
    with c.cut([(104, 292, 20), (110, 230, 40), (166, 204, 40), (216, 236, 40), (220, 286, 20), (170, 308, 20)], COAT[0], 1.6):
        c.facet([(100, 250), (110, 222), (166, 196), (200, 212), (160, 220), (124, 250), (116, 290)], 90, COAT[2])
        c.facet([(150, 300), (190, 250), (230, 230), (230, 310), (150, 316)], 0, COAT[1], 60)
    with c.cut([(110, 292, 12), (200, 290, 12), (244, 306, 10), (246, 317, 4), (112, 318, 8)], COAT[0], 1.2):
        c.facet([(100, 286), (204, 284), (250, 304), (200, 302), (110, 304)], 90, COAT[2])
        c.facet([(110, 311), (250, 311), (250, 325), (110, 325)], 90, SCUT[1])
    rabbit_head(c, *P["head"], ears=P["ears"], chew=chew)


for suffix, how in {"": {}, "-broute": dict(pose="broute"), "-broute-2": dict(pose="broute", chew=1), "-oreilles": dict(pose="oreilles")}.items():
    drawing(500, 340, 160, "lapin" + suffix, **how)(lapin)


def lapin_bond(c, tucked):
    """Going. tucked: the hind feet have come past the front ones."""
    c.c.translate(30, 20)
    if tucked:
        back = [(104, 236, 40), (108, 164, 60), (170, 104, 70), (262, 100, 60), (330, 150, 50), (326, 212, 40), (250, 232, 40), (180, 262, 40)]
        fore, hind = [(308, 200), (296, 252), (262, 300)], [(166, 206), (236, 250), (276, 296)]
        foot, tail, head, ears = [(264, 280, 8), (296, 282, 10), (356, 306, 10), (352, 316, 5), (270, 312, 8)], (102, 176), (326, 166, 12), -84
    else:
        back = [(108, 196, 30), (124, 140, 50), (206, 112, 60), (300, 122, 50), (354, 158, 40), (344, 212, 40), (250, 226, 50), (150, 226, 40)]
        fore, hind = [(326, 194), (378, 230), (436, 254)], [(160, 186), (104, 236), (56, 250)]
        foot, tail, head, ears = [(74, 232, 8), (78, 254, 8), (30, 288, 8), (12, 296, 5), (16, 280, 8), (52, 240, 8)], (116, 150), (352, 158, 4), -86
    dark = (COAT[1], "#554c59", COAT[0])
    for far in (1, 0):
        if not far:
            scut(c, *tail, 1.15)
            c.fresh("rabbit body")
            with c.cut(back, COAT[0], 2):
                hi = back[1:5]
                c.facet([(back[0][0] - 20, 210), (220, 196), (340, 176), (380, 200), (360, 290), (80, 290)], 90, COAT[1], 90)
                c.facet([(x - 12, y - 14) for x, y, *_ in hi] + [(x + 2, y + 20) for x, y, *_ in hi[::-1]], 90, COAT[2])
        ink = dark if far else COAT
        with c.moved(18 if far else 0, -8 if far else 0):
            c.fresh("rabbit fore")
            with c.rod(fore, [40, 26, 18], ink, (14, 20, 8), 1.2):
                pass
            c.fresh("rabbit hind")
            with c.rod(hind, [88, 50, 26], ink, (34, 24, 8), 1.4):
                pass
            with c.cut(foot, ink[0], 1.2):
                c.facet([(0, 300), (60, 262), (90, 270), (90, 320), (0, 320)] if not tucked else [(250, 304), (370, 306), (370, 330), (250, 330)], 90, SCUT[1])
    rabbit_head(c, *head, ears=ears)


for k in (0, 1):
    drawing(500, 340, 160, f"lapin-bond-{k + 1}", tucked=k)(lapin_bond)


# ---------- The old tabby, who was here before the ferry ----------
TABBY = ("#8b8076", "#5d5560", "#b3a793")
STRIPE = "#463e49"
BIB = ("#e8dfd1", "#b3a9b1", "#fbf6ea")


def cat_face(c, x, y, turn=0, awake=True, k=1.0):
    """Turned to you and a little to the right. (x, y): between the eyes. One ear has been in an argument."""
    q = rotated(x, y, turn)
    at_ = lambda u, v, *r: q(u * k, v * k, *r)
    c.fresh("cat ears")
    with c.cut([at_(-62, -14, 6), at_(-56, -78, 5), at_(-12, -40, 6)], TABBY[0], 1.6):
        c.facet([at_(-52, -28), at_(-51, -62), at_(-24, -38)], 0, "#8f6f70")
        c.facet([at_(-72, -10), at_(-62, -88), at_(-53, -76), at_(-56, -20)], 0, TABBY[2])
    with c.cut([at_(14, -42, 6), at_(40, -64, 2), at_(42, -54, 2), at_(54, -80, 4), at_(66, -14, 6)], TABBY[1], 1.6):
        c.facet([at_(28, -40), at_(50, -62), at_(56, -28)], 0, "#6f5359")
    c.fresh("cat face")
    with c.cut([at_(-74, 12, 30), at_(-62, -34, 30), at_(-16, -52, 30), at_(26, -52, 30), at_(66, -32, 30), at_(76, 14, 30), at_(54, 52, 30), at_(8, 66, 24), at_(-50, 52, 30)], TABBY[0], 2):
        c.facet([at_(30, -60), at_(90, -60), at_(90, 80), at_(30, 80), at_(50, 20)], 0, TABBY[1], 70)
        c.facet([at_(-80, 30), at_(-70, -40), at_(-16, -62), at_(-10, -42), at_(-48, -26), at_(-58, 26)], 0, TABBY[2])
        for u, v, lean in ((-14, -58, -3), (6, -60, 0), (26, -58, 3)):
            c.facet([at_(u - 5, v), at_(u + 6, v), at_(u + 3 - lean, v + 34), at_(u - 1 - lean, v + 34)], 90, STRIPE)
        for s in (-1, 1):
            for v in (12, 26):
                c.facet([at_(s * 84 + 3, v - 8), at_(s * 84 + 3, v + 3), at_(s * 48 + 6, v + 4)], 90, STRIPE)
        c.facet([at_(-20, 14), at_(8, 4), at_(38, 14), at_(46, 40), at_(30, 74), at_(-14, 74), at_(-30, 38)], 90, BIB[0])
        c.facet([at_(12, 30), at_(48, 26), at_(40, 80), at_(6, 80)], 30, BIB[1], 50)
    c.fresh("cat eyes")
    for s in (-1, 1):
        u = 6 + s * 30
        if awake:
            with c.cut([at_(u - 14, 0, 2), at_(u - 4, -8, 5), at_(u + 13, -1, 2), at_(u + 2, 8, 6)], "#c3b768", 0.5):
                c.facet([at_(u - 3, -14), at_(u + 3, -14), at_(u + 3, 14), at_(u - 3, 14)], 0, INK)
            c.facet([at_(u - 18, 0), at_(u - 12, -11), at_(u + 12, -11), at_(u + 18, 0), at_(u + 12, -3), at_(u - 12, -3)], 90, STRIPE)
        else:
            c.facet([at_(u - 16, -1), at_(u, 6), at_(u + 16, -1), at_(u, 12)], 90, INK)
    with c.cut([at_(-1, 18, 3), at_(17, 18, 3), at_(8, 29, 3)], "#a8605e", 0.8):
        pass
    c.facet([at_(7, 28), at_(10, 28), at_(10, 38), at_(28, 44), at_(10, 43), at_(8, 40), at_(-12, 44), at_(7, 37)], 90, INK)
    for s in (-1, 1):
        for v in (0, 9):
            c.facet([at_(8 + s * 24, 32 + v * 0.6), at_(8 + s * 84, 28 + v * 2), at_(8 + s * 24, 34 + v * 0.6)], 90, SPARK, alpha=0.8)


def striped(c, pts, widths, stripes, tip=True, ink=TABBY):
    """A tail or a leg with its rings."""
    with c.rod(pts, widths, ink, (10, 60, 16), 1.6):
        for k in stripes:
            i = min(int(k), len(pts) - 2)
            f = k - i
            (ax, ay), (bx, by) = pts[i], pts[i + 1]
            at_ = rotated(ax + (bx - ax) * f, ay + (by - ay) * f, math.degrees(math.atan2(by - ay, bx - ax)))
            c.facet([at_(-6, -40), at_(6, -40), at_(4, 40), at_(-4, 40)], 0, STRIPE)
        if tip:
            at_ = rotated(*pts[-1], math.degrees(math.atan2(pts[-1][1] - pts[-2][1], pts[-1][0] - pts[-2][0])))
            c.facet([at_(-16, -40), at_(30, -40), at_(30, 40), at_(-16, 40)], 0, STRIPE)


def chat_assis(c, tail=0, lick=False):
    c.fresh("cat tail")
    striped(c, [(120, 332), (70, 344), (34, 326), (26, 282)] if not tail else [(120, 332), (74, 342), (36, 338), (8, 316)], [40, 36, 32, 24], (0.6, 1.2, 1.9))
    c.fresh("cat body")
    with c.cut([(96, 346, 30), (86, 270, 60), (120, 196, 60), (176, 136, 50), (250, 124, 40), (306, 170, 50), (318, 250, 60), (300, 344, 20), (200, 354, 30)], TABBY[0], 2.2):
        c.facet([(70, 330), (76, 260), (112, 184), (170, 124), (200, 126), (146, 200), (116, 270), (110, 340)], 0, TABBY[2])
        c.facet([(280, 120), (340, 160), (340, 360), (210, 360), (240, 280), (290, 220)], 0, TABBY[1], 100)
        for x, y, long, lean in ((150, 160, 80, 30), (124, 204, 74, 34), (184, 136, 84, 22), (106, 254, 50, 40)):
            c.facet([(x - 12, y - 8), (x + 8, y - 14), (x + lean + 12, y + long * 0.5), (x + lean + 14, y + long), (x + lean - 6, y + long * 0.55)], 90, STRIPE)
        c.facet([(232, 120), (300, 130), (314, 200), (296, 262), (262, 290), (236, 220)], 90, BIB[0])
        c.facet([(280, 130), (330, 130), (320, 290), (262, 300), (290, 220)], 0, BIB[1], 60)
    for x, ink in (((292, (TABBY[1], "#4b444e", TABBY[0])),) if not lick else ((284, TABBY),)) + (((254, TABBY),) if not lick else ()):
        c.fresh("cat leg")
        striped(c, [(x, 236), (x + 2, 296), (x + 6, 344)], [46, 34, 32], (0.7, 1.3), False, ink)
        with c.cut([(x - 13, 334, 8), (x + 20, 332, 10), (x + 36, 348, 8), (x + 34, 357, 3), (x - 13, 357, 4)], BIB[0] if ink is TABBY else BIB[1], 1.2):
            pass
    c.fresh("cat haunch")
    with c.cut([(112, 350, 20), (110, 280, 50), (160, 240, 50), (218, 268, 40), (232, 330, 20), (214, 354, 10)], TABBY[0], 1.8):
        c.facet([(104, 330), (100, 270), (160, 230), (200, 246), (150, 258), (124, 300), (120, 350)], 90, TABBY[2])
        c.facet([(180, 350), (206, 290), (240, 270), (244, 360)], 0, TABBY[1], 50)
        for d in (0, 30):
            c.facet([(150 + d, 262), (164 + d, 262), (176 + d, 300), (166 + d, 326), (160 + d, 296)], 90, STRIPE)
    with c.cut([(150, 338, 8), (224, 334, 12), (246, 348, 8), (246, 357, 3), (150, 357, 4)], BIB[0], 1.2):
        c.facet([(140, 350), (250, 346), (250, 364), (140, 364)], 90, BIB[1])
    if not lick:
        return cat_face(c, 240, 98)
    c.fresh("cat raised leg")
    with c.rod([(262, 250), (360, 262), (330, 184)], [52, 42, 34], TABBY, (24, 24, 10), 1.6):
        for u, v in ((346, 238), (338, 214)):
            c.facet([(u - 40, v + 10), (u + 40, v - 16), (u + 40, v - 6), (u - 40, v + 20)], 90, STRIPE)
    with c.cut([(312, 198, 10), (296, 178, 12), (300, 156, 12), (322, 148, 12), (344, 164, 10), (350, 192, 10)], BIB[0], 1.2):
        c.facet([(326, 140), (360, 150), (360, 210), (318, 210)], 0, BIB[1], 40)
    cat_face(c, 244, 104, -18, awake=False)
    with c.cut([(262, 142, 4), (276, 138, 4), (300, 158, 8), (302, 170, 7), (286, 168, 8)], "#c46a62", 0.8):
        c.facet([(262, 138), (300, 164), (296, 170), (260, 144)], 90, "#8f4750")


for suffix, how in {"-assis": {}, "-assis-2": dict(tail=1), "-leche": dict(lick=True)}.items():
    drawing(440, 360, 180, "chat" + suffix, **how)(chat_assis)


def chat_dort(c, breath=0):
    c.fresh("cat ball")
    b = breath
    with c.cut([(46, 344, 30), (30, 266, 60), (82, 196 - b, 80), (190, 164 - b * 1.4, 90), (300, 184 - b, 80), (384, 250, 60), (396, 320, 40), (350, 354, 30), (110, 356, 30)], TABBY[0], 2.2):
        c.facet([(20, 330), (20, 250), (76, 184 - b), (190, 150 - b * 1.4), (290, 170 - b), (270, 192 - b), (190, 188 - b * 1.4), (100, 220 - b), (60, 270), (56, 340)], 90, TABBY[2])
        c.facet([(60, 340), (130, 300), (260, 290), (400, 250), (410, 370), (60, 370)], 90, TABBY[1], 100)
        for x, y, long, lean in ((96, 190, 78, -26), (142, 172, 92, -18), (192, 164, 96, -4), (242, 168, 90, 8), (292, 180, 70, 20)):
            y -= b
            c.facet([(x - 11, y - 10), (x + 11, y - 12), (x + lean + 13, y + long * 0.5), (x + lean + 4, y + long), (x + lean - 9, y + long * 0.5)], 90, STRIPE)
    c.fresh("cat curled tail")
    striped(c, [(66, 316), (110, 338), (190, 342), (268, 338)], [44, 38, 34, 28], (0.4, 1.2, 1.9))
    with c.cut([(270, 340, 12), (330, 328, 14), (392, 336, 12), (396, 355, 6), (274, 356, 6)], BIB[0], 1.4):
        c.facet([(260, 350), (400, 346), (400, 364), (260, 364)], 90, BIB[1])
    cat_face(c, 310, 278, 8, awake=False, k=0.94)


for suffix, how in {"-dort": {}, "-dort-2": dict(breath=7)}.items():
    drawing(440, 360, 180, "chat" + suffix, **how)(chat_dort)


# ---------- What grows, and what the sea has finished with ----------
STRIPS = {}


def strip(w, h):
    """Four drawings side by side, foot on the bottom edge."""
    return lambda f: STRIPS.setdefault(f.__name__, (w, h, f))


def inside(c, pts, room=5):
    return all(room < p[0] < c.w - room and p[1] > room for p in pts)


def poly(c, pts, ink):
    flat(c, skia.Path().addPoly([skia.Point(*map(float, p)) for p in pts], True), ink)


SWARD = [("#3a4a3c", "#55684a"), ("#55643f", "#7d8a55"), ("#7f7a52", "#a9a06c")]


def sward(c, x0, x1, tall, n, wide=(5, 8), inks=SWARD, lean=0):
    """Grass that sheep have been at."""
    for k in range(n):
        x = x0 + (x1 - x0) * c.rng.random()
        edge = (x - (x0 + x1) / 2) / (x1 - x0) * 2
        pts = walk(c.rng, x, c.h + 2, 90 - edge * 26 - lean, tall * c.rng.uniform(0.5, 1) * (1 - 0.35 * abs(edge)), bend=-edge * 30 - lean + c.rng.normal(0, 14), jitter=0.02, n=4)
        if inside(c, pts):
            blade(c, pts, c.rng.uniform(*wide), *inks[int(c.rng.integers(len(inks)))], belly=0.2, foot=0.9)


@strip(480, 420)
def oyat(c, w, h, i):
    """Marram: long thin blades, the wind has combed them all the same way for years."""
    rng = c.rng
    inks = [("#4c5a52", "#71806f"), ("#6f7860", "#98a083"), ("#93885f", "#bfb283"), ("#b3a271", "#dccc9c")]
    comb = [62, 78, 50, 70][i]
    drawn = 0
    for k in range(200):
        t = drawn / 46
        if drawn == 46:
            break
        u = rng.uniform(-1, 1)
        pts = walk(rng, w * (0.34 + u * 0.13), h + 2, 98 - u * 13, h * rng.uniform(0.5, 1.06) * (1 - 0.2 * abs(u)), bend=-comb * rng.uniform(0.55, 1.45) - u * 10, jitter=0.012, n=8)
        if not inside(c, pts, 8):
            continue
        drawn += 1
        ink = inks[min(3, int(t * 3 + rng.random() * 1.3))]
        blade(c, pts, rng.uniform(6, 9.5), *ink, belly=0.2, foot=0.8)
        if drawn in (20, 34, 43)[: 1 + i % 3]:  # the ear, dense and pale like a cat's tail
            x, y, a = at(pts, 0.8)
            t0 = math.radians(a)
            long = 34
            blade(c, [(x - math.cos(t0) * long, y + math.sin(t0) * long), (x, y), (x + math.cos(t0) * long, y - math.sin(t0) * long + 3)], 14, "#a58f5e", "#e6d8ae", belly=0.45, foot=0.4)


def plantain(c, w, h):
    rng = c.rng
    for a in fan(rng, 9, 66):
        pts = walk(rng, w * (0.5 + a / 66 * 0.06), h + 2, 90 - a, h * rng.uniform(0.42, 0.58), bend=-a * 0.7, jitter=0.02, n=5)
        ink, pale = [("#34483b", "#506a48"), ("#47603f", "#728a52")][int(rng.integers(2))]
        blade(c, pts, 27, ink, pale, belly=0.45, foot=0.3)
        blade(c, pts, 3, "#93a468", belly=0.1, foot=1)
    for a, tall in ((-25, 0.74), (17, 0.86), (-8, 0.95), (31, 0.66), (4, 0.7)):
        pts = walk(rng, w * (0.5 + a / 30 * 0.05), h + 2, 90 - a, h * tall, bend=a * 0.3, jitter=0.01, n=5)
        blade(c, pts, 5, "#5b5a3f", "#8a8558", belly=0.05, foot=1)
        x, y, b = at(pts, 0.95)
        t = math.radians(b)
        q = lambda u, v: (x + math.cos(t) * u + math.sin(t) * v, y - math.sin(t) * u + math.cos(t) * v)
        for u in range(-3, 4):  # the last pale stamens, in a ring
            c.stroke([q(-4, u * 2), q(-7, u * 4.4)], 3, "#d8cfae", dry=0)
        blade(c, [q(-14, 0), q(5, 0), q(22, 0)], 17, "#3b2a30", "#6a4c44", belly=0.4, foot=0.6)


def thistle(c, w, h):
    rng = c.rng
    dark, brown, pale = "#4a3a3c", "#7d6654", "#b39c78"

    def leaf(x, y, a, long):
        spine = walk(rng, x, y, a, long, bend=-34 if a < 90 else 34, jitter=0.02, n=6)
        for s in np.arange(0.15, 0.95, 0.16):
            px, py, b = at(spine, s)
            for flank in (-1, 1):
                t = math.radians(b + flank * 58)
                r = long * 0.3 * (1.1 - s)
                blade(c, [(px, py), (px + math.cos(t) * r * 0.5, py - math.sin(t) * r * 0.5), (px + math.cos(t) * r, py - math.sin(t) * r)], 11, brown, pale if flank * (1 if a < 90 else -1) > 0 else None, belly=0.2, foot=1)
        blade(c, spine, 11, brown, pale, belly=0.2, foot=0.9)

    def head(x, y, a, r):
        t = math.radians(a)
        q = lambda u, v: (x + (math.cos(t) * u + math.sin(t) * v) * r, y + (-math.sin(t) * u + math.cos(t) * v) * r)
        for v in np.linspace(-1, 1, 9):  # the down it has not let go of
            blade(c, [q(0.4, v * 0.4), q(1.1, v * 0.72), q(1.72 - 0.35 * abs(v), v * 1.12)], r * 0.36, "#c9bda4", "#f0e8d6", foot=0.6)
        poly(c, [q(-0.75, -0.25), q(-0.2, -0.74), q(0.6, -0.56), q(0.72, 0), q(0.6, 0.56), q(-0.2, 0.74), q(-0.75, 0.25)], dark)
        poly(c, [q(-0.75, -0.25), q(-0.2, -0.74), q(0.6, -0.56), q(0.66, -0.2), q(-0.1, -0.3)], brown)
        for v in (-0.8, 0.8):
            for u in (-0.3, 0.1, 0.5):
                blade(c, [q(u, v * 0.7), q(u + 0.14, v), q(u + 0.3, v * 1.3)], r * 0.17, brown, foot=1)

    leaf(w * 0.5, h * 0.98, 148, h * 0.5)
    leaf(w * 0.5, h * 0.98, 34, h * 0.54)
    stem = walk(rng, w * 0.5, h + 2, 94, h * 0.72, bend=-8, jitter=0.01, n=6)
    for s, a, long in ((0.4, 138, 0.3), (0.55, 42, 0.32)):
        x, y, _ = at(stem, s)
        arm = walk(rng, x, y, a, h * long, bend=(88 - a) * 0.8, jitter=0.01, n=4)
        blade(c, arm, 8, dark, brown, belly=0.05, foot=1)
        leaf(x, y, a + (18 if a > 90 else -18), h * 0.24)
        head(*at(arm, 0.99), 17)
    blade(c, stem, 12, dark, brown, belly=0.05, foot=1)
    head(*at(stem, 0.99), 23)


def dock(c, w, h):
    rng = c.rng
    rust, deep, pale = "#7b4238", "#512c33", "#a96a58"
    for a, long, wide in ((-62, 0.62, 44), (56, 0.6, 42), (-34, 0.42, 34)):
        pts = walk(rng, w * 0.5 + a * 0.12, h + 2, 90 - a, h * long, bend=-a * 0.75, jitter=0.02, n=6)
        blade(c, pts, wide, deep if a < 0 else rust, rust if a < 0 else pale, belly=0.42, foot=0.3)
        blade(c, pts, 4, "#b98374", belly=0.1, foot=1)
    for x, lean, tall in ((0.44, 9, 0.7), (0.52, -5, 0.95)):
        stem = walk(rng, w * x, h + 2, 90 + lean, h * tall, bend=-lean * 1.6, jitter=0.008, n=7)
        blade(c, stem, 9, deep, rust, belly=0.05, foot=1)
        for s in np.arange(0.34, 1, 0.062):  # seeds in whorls, tighter towards the top
            px, py, b = at(stem, min(s, 0.985))
            r = 19 * (1.15 - s) + 4
            for _ in range(8):
                dx = rng.uniform(-1, 1)
                qx, qy = px + dx * r, py + rng.normal(0, 4) + abs(dx) * 4
                ink = rust if dx < 0.35 else deep
                if rng.random() < 0.34 and dx < 0.2:
                    ink = pale
                c.dabs(ellipse(qx, qy, 1, 1), [ink], 1, 11, angle=90 + dx * 40, long=1.2, spread=0.02)


def clover(c, w, h):
    rng = c.rng

    def trefoil(x, y, r, tone):
        ink, pale = tone
        for a in (90, 212, 328):
            t = math.radians(a + rng.normal(0, 7))
            q = lambda u, v: (x + (math.cos(t) * u + math.sin(t) * v) * r, y - (math.sin(t) * u - math.cos(t) * v) * r * 0.74)
            flat(c, smooth([q(0.02, 0), q(0.5, -0.5), q(0.98, -0.36), q(0.9, 0), q(0.98, 0.36), q(0.5, 0.5)]), ink)
            flat(c, smooth([q(0.02, 0), q(0.5, -0.5), q(0.98, -0.36), q(0.9, 0)]), pale)
            poly(c, [q(0.4, -0.36), q(0.62, 0), q(0.4, 0.36), q(0.5, 0)], "#c4cba0")  # the pale chevron

    for a in fan(rng, 7, 66):  # yarrow, cut fine as a feather
        pts = walk(rng, w * (0.6 + a / 66 * 0.05), h + 2, 90 - a, h * rng.uniform(0.44, 0.62), bend=-a * 0.6, jitter=0.02, n=6)
        if not inside(c, pts, 20):
            continue
        for s in np.arange(0.18, 0.97, 0.055):
            px, py, b = at(pts, s)
            for flank in (-1, 1):
                t = math.radians(b + flank * 52)
                r = 24 * math.sin(math.pi * min(1, s * 0.8 + 0.2)) + 5
                blade(c, [(px, py), (px + math.cos(t) * r * 0.6, py - math.sin(t) * r * 0.6), (px + math.cos(t) * r, py - math.sin(t) * r)], 5, "#4c6049", "#7f9164" if flank * a < 0 else None, foot=1)
        blade(c, pts, 5, "#4c6049", "#93a274", foot=1)
    stem = walk(rng, w * 0.64, h + 2, 86, h * 0.8, bend=8, jitter=0.01, n=5)
    x, y, _ = at(stem, 1)
    for u in np.linspace(-1, 1, 6):
        blade(c, [at(stem, 0.78)[:2], (x + u * 22, y + 14), (x + u * 40, y + abs(u) * 7)], 4, "#5f6247", foot=1)
    blade(c, stem, 7, "#5f6247", "#8f8f63", belly=0.05, foot=1)
    for u, v in ((-42, 6), (42, 8), (-22, -3), (23, -2), (0, -7), (-33, -5), (12, 4), (-10, 5), (33, -2)):  # one last head of it
        flat(c, ellipse(x + u, y + v + 3, 12, 7), "#b9b0b4")
        flat(c, ellipse(x + u - 1, y + v, 11, 6), "#efe8da")
    for px, py, r in ((0.3, 0.5, 25), (0.17, 0.68, 22), (0.42, 0.66, 24), (0.27, 0.82, 26), (0.5, 0.84, 23), (0.13, 0.9, 19), (0.39, 0.92, 22)):
        px, py = w * px + rng.normal(0, 4), h * py
        blade(c, [(px, py), (px + (w * 0.33 - px) * 0.3, (py + h) / 2), (w * 0.33 + (px - w * 0.33) * 0.5, h + 2)], 5, "#50603f", foot=1)
        trefoil(px, py, r, [("#3c573f", "#5b7a4b"), ("#4d6b42", "#7c9654")][int(rng.integers(2))])


@strip(384, 256)
def pre(c, w, h, i):
    """What the sheep leave: they eat the grass round it."""
    sward(c, w * 0.12, w * 0.88, h * 0.34, 30)
    (plantain, thistle, dock, clover)[i](c, w, h)
    sward(c, w * 0.16, w * 0.84, h * 0.2, 20)


def cushion(c, x, r, tall, ink, tones):
    """A mound of moss, cut in planes."""
    c.fill([(x + math.cos(t) * r * c.rng.uniform(0.95, 1.03), c.h + 6 - math.sin(t) ** 0.8 * tall * c.rng.uniform(0.94, 1.03)) for t in np.linspace(0, math.pi, 9)], ink, angle=62, tones=tones, feather=2)
    return lambda t, k: (x + math.cos(t) * r * k, c.h + 4 - math.sin(t) ** 0.8 * tall * k)


def stars(c, dome, n, r, inks, rim=0.96):
    """Sphagnum heads: a rosette of short points, seen from above and a little squashed."""
    for x, y, j in sorted(((*dome(c.rng.uniform(0.2, 2.94), rim * math.sqrt(c.rng.uniform(0.12, 1))), int(c.rng.integers(len(inks)))) for _ in range(n)), key=lambda q: q[1]):
        ink, pale = inks[j]
        if y > c.h - r * 0.4:
            continue
        s, a0 = r * c.rng.uniform(0.75, 1.15), c.rng.uniform(0, 60)
        for k in range(7):
            t = math.radians(a0 + k * 360 / 7)
            blade(c, [(x, y), (x + math.cos(t) * s * 0.5, y - math.sin(t) * s * 0.38), (x + math.cos(t) * s, y - math.sin(t) * s * 0.72)], s * 0.42, ink, pale if math.sin(t) - math.cos(t) * 0.6 > 0 else None, foot=0.7)
        flat(c, ellipse(x, y - 1, s * 0.24, s * 0.2), pale)


WINE = [("#5e2a3c", "#8d4450"), ("#7a3646", "#ac5f62")]
LIME = [("#67753f", "#98a656"), ("#83914a", "#bcc777")]


@strip(384, 256)
def mousse(c, w, h, i):
    """A bog in four cushions."""
    rng = c.rng
    if i == 0:  # sphagnum
        back = cushion(c, w * 0.66, w * 0.25, h * 0.4, "#5f6b3c", ["#4a5638", "#8a9650"])
        stars(c, back, 34, 17, LIME)
        front = cushion(c, w * 0.38, w * 0.3, h * 0.58, "#5b2b3b", ["#452435", "#7d3f4b"])
        stars(c, front, 58, 18, WINE)
        stars(c, cushion(c, w * 0.76, w * 0.17, h * 0.22, "#6d3543", ["#4e2738", "#8d4c52"]), 14, 15, WINE)
        stars(c, lambda t, k: (w * 0.3 + math.cos(t) * 46 * k, h * 0.76 - math.sin(t) * 40 * k), 9, 15, LIME)
        for a, tall in ((12, 0.62), (-8, 0.74), (20, 0.5)):
            blade(c, walk(rng, w * 0.6, h * 0.8, 90 - a, h * tall, bend=-20, n=4), 5, "#6b6a49", "#a09a68", foot=1)
    elif i == 1:  # deer grass
        stars(c, cushion(c, w * 0.5, w * 0.29, h * 0.24, "#5b2b3b", ["#452435", "#6d7a42"]), 26, 15, WINE + LIME)
        inks = [("#5d3d38", "#7f5a4b"), ("#7d5443", "#a87d60"), ("#94714f", "#c6a67a")]
        for k, a in enumerate(fan(rng, 44, 50)):
            pts = walk(rng, w * (0.5 + a / 50 * 0.08), h * 0.97, 90 - a, h * rng.uniform(0.56, 0.9) * (1 - 0.22 * abs(a) / 50), bend=-a * 0.8 - 8, jitter=0.01, n=6)
            if inside(c, pts):
                ink, pale = inks[min(2, int(k / 44 * 2.4 + rng.random() * 0.8))]
                blade(c, pts, rng.uniform(4.5, 6.5), ink, pale, belly=0.15, foot=0.9)
                if rng.random() < 0.4:
                    x, y, b = at(pts, 0.985)
                    blade(c, [(x - 4, y + 8), (x, y), (x + 3, y - 8)], 7, "#4b3034", "#8a6450", foot=0.6)
        stars(c, lambda t, k: (w * 0.5 + math.cos(t) * w * 0.24 * k, h * 1.0 - math.sin(t) * h * 0.13 * k), 16, 14, WINE[1:] + LIME)
    elif i == 2:  # bog myrtle
        for lean, tall, x in ((26, 0.72, 0.44), (-22, 0.8, 0.56), (6, 0.92, 0.5), (-42, 0.56, 0.6), (44, 0.52, 0.4)):
            stem = walk(rng, w * x, h * 0.98, 90 + lean, h * tall, bend=-lean * 0.7, jitter=0.03, n=6)
            for s in np.arange(0.36, 0.95, 0.15):
                px, py, b = at(stem, s)
                flank = 1 if rng.random() < 0.5 else -1
                kid = walk(rng, px, py, b + flank * 34, h * 0.24 * (1.25 - s), bend=-flank * 20, n=4)
                blade(c, kid, 5, "#54333a", "#8a5a54", foot=1)
                for t in (0.45, 0.7, 0.96):  # next year's catkins, already waiting
                    qx, qy, e = at(kid, t)
                    e = math.radians(e + (0 if t > 0.9 else (28 if t < 0.6 else -28)))
                    blade(c, [(qx, qy), (qx + math.cos(e) * 6, qy - math.sin(e) * 6), (qx + math.cos(e) * 14, qy - math.sin(e) * 14)], 8.5, "#7c4640", "#b98468", belly=0.45, foot=0.5)
            blade(c, stem, 8, "#4a2f38", "#8a5f5a", belly=0.05, foot=1)
            for s in np.arange(0.5, 1, 0.12):
                qx, qy, e = at(stem, min(s, 0.98))
                e = math.radians(e + rng.choice([-1, 1]) * 30 * (s < 0.95))
                blade(c, [(qx, qy), (qx + math.cos(e) * 7, qy - math.sin(e) * 7), (qx + math.cos(e) * 16, qy - math.sin(e) * 16)], 9.5, "#84504a", "#b98c74", belly=0.45, foot=0.5)
        stars(c, cushion(c, w * 0.5, w * 0.3, h * 0.24, "#66733e", ["#4a5638", "#8a9650"]), 30, 16, LIME + WINE[1:])
    else:  # cladonia
        cushion(c, w * 0.5, w * 0.33, h * 0.36, "#4a4f45", ["#363c3b", "#6f7460"])
        pale = [("#7f8f82", "#b3bfa9"), ("#98a693", "#d0d8c0")]
        spots = sorted(((w * 0.5 + u * w * 0.29, rng.uniform(0, 1), u) for u in np.linspace(-1, 1, 17) + rng.normal(0, 0.04, 17)), key=lambda q: q[1])
        for k, (x, back, u) in enumerate(spots):
            base = h * (0.8 + 0.14 * back + 0.08 * abs(u))
            tall = h * (0.52 - 0.16 * back) * (1 - 0.35 * u * u) * rng.uniform(0.75, 1.1)
            ink, light = pale[k % 2]
            top, rim = base - tall, rng.uniform(13, 18)
            lean = u * 10 + rng.normal(0, 4)
            red = k % 4 == 1  # devil's matchsticks, among the cups
            if red:
                blade(c, [(x, base), (x + lean * 0.4, base - tall * 0.5), (x + lean, top)], 12, ink, light, belly=0.05, foot=1)
                c.fill([(x + lean - 9, top + 4), (x + lean - 6, top - 8), (x + lean + 4, top - 10), (x + lean + 10, top + 1), (x + lean + 2, top + 7)], "#b03a38", feather=1)
                flat(c, ellipse(x + lean - 3, top - 4, 3, 2.4), "#d97b6c")
                continue
            poly(c, [(x - 4, base), (x + lean - 4, top + tall * 0.4), (x + lean - rim, top), (x + lean + rim, top), (x + lean + 4, top + tall * 0.4), (x + 5, base)], ink)
            poly(c, [(x - 4, base), (x + lean - 4, top + tall * 0.4), (x + lean - rim, top), (x + lean - rim * 0.1, top), (x + lean - 1, top + tall * 0.4), (x, base)], light)
            flat(c, ellipse(x + lean, top, rim, rim * 0.36), light)
            flat(c, ellipse(x + lean + 1, top + 1, rim * 0.72, rim * 0.22), "#59675f")
        stars(c, lambda t, k: (w * 0.5 + math.cos(t) * w * 0.3 * k, h * 1.0 - math.sin(t) * h * 0.16 * k), 18, 14, LIME[:1] + WINE[:1])


KELP = [("#4a4a2f", "#75733f", "#c3c08a"), ("#4b352c", "#765540", "#bfa58b"), ("#4a2836", "#75404b", "#c3929a"), ("#343b30", "#59633f", "#aeb88c")]


def strap(c, pts, width, inks, wave=0.0, wet=True):
    """A ribbon of kelp: its two halves do not catch the light alike, and there is water on it."""
    measure = skia.PathMeasure(smooth(pts, False), False)
    long, n = measure.getLength(), 22
    phase = c.rng.uniform(0, 6)
    rows = []
    for k in range(n + 1):
        t = k / n
        p, d = measure.getPosTan(long * t)
        w = width / 2 * min(1, 0.4 + t * 5) * math.cos(math.pi / 2 * max(0, (t - 0.72) / 0.28)) ** 0.5
        a, b = (1 + wave * math.sin(phase + t * 19)), (1 + wave * math.sin(phase + 2 + t * 23))
        up = -1 if d.x() >= 0 else 1  # the side that looks at the sky
        rows.append(((p.x() - up * d.y() * w * a, p.y() + up * d.x() * w * a), (p.x(), p.y()), (p.x() + up * d.y() * w * b, p.y() - up * d.x() * w * b)))
    top, mid, low = zip(*rows)
    poly(c, top + low[::-1], inks[0])
    poly(c, top + mid[::-1], inks[1])
    if wet:
        s0 = c.rng.uniform(0.12, 0.4)
        a, b = int(s0 * n), int((s0 + c.rng.uniform(0.2, 0.34)) * n)
        mix = lambda p, q, k: (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
        poly(c, [mix(top[k], mid[k], 0.3) for k in range(a, b + 1)] + [mix(top[k], mid[k], 0.62) for k in range(b - 1, a, -1)], inks[2])


def wrack(c, x, y, a, long, inks, deep=2, width=19):
    """Bladder wrack: it forks, and there are two bubbles at each fork."""
    pts = walk(c.rng, x, y, a, long, bend=(-26 if a < 90 else 26) + c.rng.normal(0, 16), jitter=0.03, n=4)
    pts = [(px, min(py, c.h - 7)) for px, py in pts]  # it lies on the sand
    if not inside(c, pts, 26):
        return
    blade(c, pts, width, inks[0], inks[1], belly=0.3, foot=0.8)
    ex, ey, e = at(pts, 0.94)
    if deep:
        for turn in (-26, 26):
            wrack(c, ex, ey, e + turn + c.rng.normal(0, 8), long * 0.8, inks, deep - 1, width * 0.88)
    else:
        for turn in (-19, 19):  # swollen tips
            t = math.radians(e + turn)
            blade(c, [(ex, ey), (ex + math.cos(t) * 12, ey - math.sin(t) * 12), (ex + math.cos(t) * 25, ey - math.sin(t) * 25)], 14, inks[0], inks[1], belly=0.55, foot=0.6)
    for flank in (-1, 1) if deep else ():
        px, py, b = at(pts, 0.66)
        t = math.radians(b + 90 * flank)
        px, py = px + math.cos(t) * width * 0.4, py - math.sin(t) * width * 0.4
        flat(c, ellipse(px, py, 10, 8.6), inks[0])
        flat(c, ellipse(px - 1, py - 1.2, 8.2, 6.9), inks[1])
        flat(c, ellipse(px - 3, py - 3.2, 3.1, 2.3), inks[2])


def pile(c, x0, x1, tall, count, width, inks, long, wave=0.14, wet=True, skew=0.5):
    """Straps lying on one another. They follow the back of the heap, the far ones over the top, the near ones along its foot."""
    rng = c.rng
    bumps = rng.uniform(0, 6, 2)
    over = lambda u: tall * math.sin(math.pi * min(1, max(0, u)) ** (math.log(0.5) / math.log(skew))) ** 0.75 * (1 + 0.1 * math.sin(u * 11 + bumps[0]) + 0.06 * math.sin(u * 23 + bumps[1]))
    c.fill([(x0 + (x1 - x0) * u, c.h + 6 - over(u) * 0.84 * math.sin(math.pi * (u - 0.1) / 0.8) ** 0.4) for u in np.linspace(0.101, 0.899, 12)], inks[-1][0], angle=20, feather=2)
    for k in range(count):
        layer = 1 - 0.86 * k / max(1, count - 1)
        n, way = 7, rng.choice([-1, 1])
        reach = rng.uniform(*long)
        mid = rng.uniform(0.1 + reach * 0.3, 0.9 - reach * 0.3)
        falls = rng.uniform(0.1, 0.4) * tall  # its end slides down towards you
        swing, phase = tall * rng.uniform(0.05, 0.13), rng.uniform(0, 6)
        pts = []
        for j in range(n):
            u = mid + way * reach * (j / (n - 1) - 0.5)
            y = over(u) * layer + swing * math.sin(phase + j * 1.5) - falls * (j / (n - 1)) ** 3
            pts.append((x0 + (x1 - x0) * u, c.h - max(9 + 3 * (j % 2), y)))
        if inside(c, pts, 14):
            strap(c, pts, rng.uniform(*width), inks[k % len(inks)], wave, wet and rng.random() < 0.6)
    return over


def holdfast(c, x, y, a, r):
    """The claw at the foot of a stalk."""
    for turn in (-74, -48, -22, 4, 30, 56, 78):
        t = math.radians(a + turn)
        long = r * c.rng.uniform(0.8, 1.15)
        u, v = math.cos(t), -math.sin(t)
        blade(c, [(x, y), (x + u * long * 0.55 - v * turn * 0.06, y + v * long * 0.55 + u * turn * 0.06), (x + u * long, y + v * long)], r * 0.27, "#5b3d30", "#96705a", belly=0.1, foot=1)


@strip(640, 300)
def varech(c, w, h, i):
    """What a night of westerly leaves on the sand."""
    rng = c.rng
    stem = ("#5b3d30", "#96705a")
    if i == 0:  # oarweed: straps, and the stalks they came on
        pile(c, 36, w - 36, h * 0.5, 15, (30, 42), KELP, (0.3, 0.55), skew=0.44)
        for pts, claw_at in (([(w * 0.8, h * 0.6), (w * 0.7, h * 0.7), (w * 0.6, h * 0.66), (w * 0.52, h * 0.78)], None), ([(w * 0.17, h * 0.36), (w * 0.27, h * 0.42), (w * 0.4, h * 0.56), (w * 0.56, h * 0.64), (w * 0.68, h * 0.8)], 168)):
            blade(c, pts, 22, *stem, belly=0.05, foot=1)
            blade(c, [(x - 1, y - 5) for x, y in pts[1:4]], 4, "#d2b49c", belly=0.4, foot=0.4)
            if claw_at:
                holdfast(c, *pts[0], claw_at, 42)
            else:  # snapped
                flat(c, ellipse(pts[0][0] + 1, pts[0][1], 7, 11), "#c7a98c")
        for pts, k in (([(w * 0.2, h * 0.72), (w * 0.3, h * 0.66), (w * 0.42, h * 0.8), (w * 0.5, h * 0.93)], 2), ([(w * 0.46, h * 0.84), (w * 0.58, h * 0.83), (w * 0.7, h * 0.93), (w * 0.84, h * 0.95)], 1), ([(w * 0.56, h * 0.6), (w * 0.66, h * 0.66), (w * 0.76, h * 0.84), (w * 0.88, h * 0.93)], 0), ([(w * 0.62, h * 0.9), (w * 0.5, h * 0.8), (w * 0.38, h * 0.88), (w * 0.24, h * 0.94)], 1)):
            strap(c, pts, 34, KELP[k], 0.14)
    elif i == 1:  # bladder wrack
        c.fill([(w * 0.22, h + 6), (w * 0.3, h * 0.84), (w * 0.5, h * 0.88), (w * 0.7, h * 0.86), (w * 0.79, h + 6)], "#33352c", angle=20, tones=["#282a2c", "#4a4a2f"], feather=2)
        with c.moved(about=(0, h), tall=0.8):
            mix = [KELP[3], KELP[0], KELP[1], KELP[0]]
            for k, a in enumerate(fan(rng, 17, 84)):
                wrack(c, w * (0.5 + a / 86 * 0.2), h - 12, 90 - a, rng.uniform(62, 84), mix[k % 4])
            for k, u in enumerate((-0.9, 0.95, -0.55, 0.6, -0.2, 0.25, 0.1, -0.05)):  # and these fall over the front
                wrack(c, w * (0.5 + u * 0.15), h * (0.68 + 0.12 * abs(u)), ((172 if u < 0 else 8) if k < 6 else 90 + 300 * u) + rng.normal(0, 8), rng.uniform(46, 60), mix[(k + 1) % 4], 1, 18)
    elif i == 2:  # one stalk, that would not let go
        c.fill([(w * 0.08, h + 6), (w * 0.07, h * 0.82), (w * 0.12, h * 0.68), (w * 0.21, h * 0.64), (w * 0.27, h * 0.78), (w * 0.27, h + 6)], "#7d7f86", angle=66, tones=["#5c5f6c", "#a4a5a3"], feather=2)
        root = (w * 0.172, h * 0.55)
        for ex, ey in ((0.085, 0.78), (0.12, 0.9), (0.262, 0.8), (0.235, 0.92), (0.15, 0.82), (0.2, 0.86), (0.172, 0.95)):
            out = w * ex - root[0]
            blade(c, [(root[0], root[1] - 6), (root[0] + out * 0.72, root[1] + h * (ey - 0.55) * 0.36), (w * ex, h * ey)], 15, *stem, belly=0.1, foot=1)
        with c.rod([(w * x, h * y) for x, y in ((0.172, 0.6), (0.185, 0.49), (0.235, 0.44), (0.3, 0.56), (0.38, 0.8), (0.47, 0.9), (0.56, 0.88), (0.64, 0.82))], [26, 25, 23, 21, 20, 20, 22, 24], (stem[0], "#432d2a", stem[1]), (8, 26, 4), 1.2):
            pass
        blade(c, [(w * 0.245, h * 0.45), (w * 0.3, h * 0.545), (w * 0.37, h * 0.76)], 4.5, "#d2b49c", belly=0.4, foot=0.4)
        for k, pts in enumerate(([(0.62, 0.8), (0.7, 0.66), (0.79, 0.64), (0.88, 0.8), (0.95, 0.92)], [(0.62, 0.83), (0.72, 0.75), (0.8, 0.8), (0.87, 0.93)], [(0.61, 0.87), (0.69, 0.86), (0.76, 0.94), (0.83, 0.93)])):
            strap(c, [(w * x, h * y) for x, y in pts], 36 - k * 3, KELP[k], 0.15)
        poly(c, [(w * 0.57, h * 0.86), (w * 0.62, h * 0.76), (w * 0.67, h * 0.73), (w * 0.69, h * 0.8), (w * 0.67, h * 0.92), (w * 0.6, h * 0.94)], KELP[0][0])  # the palm the fingers grow from
        poly(c, [(w * 0.57, h * 0.86), (w * 0.62, h * 0.76), (w * 0.67, h * 0.73), (w * 0.68, h * 0.78), (w * 0.62, h * 0.84)], KELP[0][1])
    else:  # the last tide but three: dry, low, nearly black
        dry = [("#4a3a36", "#75605a", "#a08c80"), ("#3f3f38", "#66644f", "#94907a"), ("#3b3138", "#5d4d50", "#8d7d78")]
        over = pile(c, 30, w - 30, h * 0.31, 30, (13, 21), dry, (0.14, 0.34), 0.26, False, 0.58)
        for _ in range(8):
            u = rng.uniform(0.14, 0.86)
            x, y = 30 + u * (w - 60), h - over(u) * rng.uniform(0.4, 1)
            blade(c, walk(rng, x, y + 6, rng.uniform(20, 160), rng.uniform(34, 60), bend=rng.normal(0, 60), n=4), 5.5, "#7d6a60", "#b8a590", foot=1)
        blade(c, [(w * 0.66, h * 0.84), (w * 0.72, h * 0.66), (w * 0.79, h * 0.55)], 10, "#c9c0ae", "#eee7d8", belly=0.4, foot=0.4)  # and a feather in it


def toadstool(c, x, y, lean, tall, r, high, cap, stem, turned=0.0):
    """(x, y): the foot. r, high: the cap. turned: how much the rim has lifted, 0 a bell, 1 a dish showing its gills."""
    tx, ty = x + lean, y - tall
    with c.rod([(x, y + 8), (x + lean * 0.35, y - tall * 0.5), (tx - lean * 0.02, ty - high * 0.3)], [r * 0.46, r * 0.36, r * 0.38], stem, (3, 30, 3), 1):
        pass
    at_ = rotated(tx, ty, lean * 0.6)
    rim = -high * 0.42 * turned
    if turned:
        with c.cut([at_(-r * 0.94, rim, 4), at_(0, rim - 3, 20), at_(r * 0.94, rim, 4), at_(r * 0.3, high * 0.34, 14), at_(-r * 0.3, high * 0.34, 14)], stem[1], 1):
            for u in np.linspace(-0.8, 0.8, 9):
                c.facet([at_(u * r - 1.6, rim - 6), at_(u * r + 1.6, rim - 6), at_(u * r * 0.34 + 0.8, high * 0.4), at_(u * r * 0.34 - 0.8, high * 0.4)], 90, stem[2])
    with c.cut([at_(-r, rim + 3, 7), at_(-r * 0.82, -high * 0.56, r * 0.4), at_(-r * 0.2, -high, r * 0.4), at_(r * 0.3, -high * 0.98, r * 0.4), at_(r * 0.86, -high * 0.5, r * 0.4), at_(r, rim + 3, 7), at_(r * 0.4, rim + high * 0.12, 20), at_(-r * 0.4, rim + high * 0.12, 20)], cap[0], 1.3):
        c.facet([at_(r * 0.12, -high * 1.2), at_(r * 1.2, -high * 1.2), at_(r * 1.2, high), at_(r * 0.02, high), at_(r * 0.3, -high * 0.3)], 0, cap[1], r * 2)
        c.facet([at_(-r * 0.86, -high * 0.3), at_(-r * 0.66, -high * 0.62), at_(-r * 0.16, -high * 0.92), at_(r * 0.02, -high * 0.8), at_(-r * 0.44, -high * 0.5), at_(-r * 0.62, -high * 0.2)], 0, cap[2])


SCARLET, YELLOW = ("#b22f33", "#7a2230", "#df7a70"), ("#cfb54f", "#97843f", "#eee0a0")
IVORY, PARROT = ("#ece5d6", "#b3adb6", "#fffcf2"), ("#7f9c58", "#51704f", "#bccb86")
GREYCAP = ("#a39d9c", "#6d6871", "#d3cdc4")


@strip(256, 200)
def champignon(c, w, h, i):
    """Waxcaps: they only come where nobody has ploughed."""
    turf = [("#3d5138", "#61793f"), ("#566a3c", "#86994f"), ("#7d7a50", "#aaa46a")]
    sward(c, w * 0.12, w * 0.88, h * 0.5, 26, (6, 9), turf)
    if i == 0:
        toadstool(c, 172, h, 12, 74, 34, 28, SCARLET, ("#d6c17c", "#9c7f58", "#ece0ac"), 0.8)
        toadstool(c, 96, h, -8, 108, 46, 40, SCARLET, ("#d6c17c", "#9c7f58", "#ece0ac"))
        toadstool(c, 136, h, 4, 36, 18, 20, SCARLET, ("#d6c17c", "#9c7f58", "#ece0ac"))
    elif i == 1:
        toadstool(c, 88, h, -12, 70, 32, 26, YELLOW, ("#d8c677", "#a3924f", "#efe6b0"))
        toadstool(c, 148, h, 10, 104, 48, 34, YELLOW, ("#d8c677", "#a3924f", "#efe6b0"), 1)
        toadstool(c, 116, h, -2, 34, 17, 18, YELLOW, ("#d8c677", "#a3924f", "#efe6b0"))
    elif i == 2:
        toadstool(c, 164, h, 12, 100, 40, 36, IVORY, ("#e4dccb", "#aaa3ab", "#faf5e8"), 0.7)
        toadstool(c, 92, h, -8, 82, 38, 36, PARROT, ("#c3c386", "#8a9660", "#e2deaa"))
        toadstool(c, 130, h, 3, 40, 19, 22, PARROT, ("#c3c386", "#8a9660", "#e2deaa"))
    else:
        for x, lean, tall, r, high in ((84, -14, 76, 24, 50), (170, 13, 88, 25, 54), (128, -2, 112, 29, 62)):
            toadstool(c, x, h, lean, tall, r, high, GREYCAP, ("#e2dccf", "#a9a3a8", "#f7f2e6"))
            q = rotated(x + lean, h - tall, lean * 0.6)
            for u in np.linspace(-0.8, 0.8, 7):  # the rim splits and turns to ink
                c.facet([q(u * r - 3.4, 9), q(u * r, -high * 0.3), q(u * r + 3.4, 9)], 90, "#37333f")
    sward(c, w * 0.16, w * 0.84, h * 0.24, 17, (6, 9), turf)


def plant(name):
    w, h, draw = STRIPS[name]
    cells = []
    for i in range(4):
        c = Fig(w, h, seed=40 + i)
        draw(c, w, h, i)
        px = c.pixels().copy()
        rim = np.concatenate([px[:, :2, 3].ravel(), px[:, -2:, 3].ravel(), px[:2, :, 3].ravel()])
        assert rim.max() < 8, f"{name} {i} touches the edge of its cell"
        assert px[-2:, :, 3].max() > 200, f"{name} {i} does not reach the ground"
        cells.append(px)
    save(name, np.hstack(cells))


# ---------- Lost, and not by the sea ----------
THINGS = {}


class Table(Sheet):
    """fill() and lit() only know the pixels of the sheet. On a turned canvas the shape is turned first, and the light stays at the upper left."""
    @contextmanager
    def level(self, shape):
        m = self.c.getTotalMatrix()
        path = skia.Path(shape if isinstance(shape, skia.Path) else smooth(shape))
        path.transform(m)
        self.c.save()
        self.c.resetMatrix()
        yield path, math.degrees(math.atan2(m.getSkewY(), m.getScaleX()))
        self.c.restore()

    def fill(self, shape, color, angle=80, **kw):
        with self.level(shape) as (path, turn):
            super().fill(path, color, angle + turn, **kw)

    def lit(self, shape, *how):
        with self.level(shape) as (path, _):
            lit(self, path, *how)


def thing(name):
    return lambda f: THINGS.setdefault("objet-" + name, f)


@thing("lunettes")
def lost_glasses(c):
    """Reading glasses, half out of their case. One arm has been mended with what there was."""
    brass, hi, lo = "#a98d4a", "#e4d3a0", "#5f4a28"
    leather, worn, dark = "#6b4143", "#a87f70", "#3f2730"
    with c.moved(226, 238, -27):
        lining = snip((8, -68), (27, -44), (31, 0), (27, 44), (8, 70))
        c.fill(lining, "#3d4f48", size=12, tones=["#2c3a38"], feather=2)
        lenses = [ellipse(x, 0, 54, 50) for x in (-8, 124)]
        c.tube([(168, 10), (90, 30), (20, 26)], lo, 11)  # the good arm, folded behind
        for lens in lenses:
            c.shade(lens, "#1a1228", 0.35, 8, 5, 10)
            c.fill(lens, "#a9c4c0", angle=-50, size=30, tones=["#c9dcd3", "#86a7a8"], feather=2)
            with c.within(lens):
                x = lens.getBounds().centerX()
                c.fill(snip((x - 52, -8), (x - 8, -56), (x + 14, -56), (x - 44, 30)), "#eef6ec", size=10, feather=3, under=0.4)
                c.line([(x + 18, 36), (x + 38, 16)], "#eef6ec", 7, alpha=0.7)
        for w, tone in ((17, lo), (10, brass)):
            c.tube([(38, -14), (58, -30), (78, -14)], tone, w)
            for lens in lenses:
                c.tube(lens, tone, w)
        for lens in lenses:
            b = lens.getBounds()
            c.line([(b.left() + 2, -14), (b.left() + 20, -40), (b.centerX(), -50)], hi, 6)
        arm = [(176, -14), (182, -62), (168, -116), (132, -152), (96, -156), (78, -136)]  # the one that broke
        for w, tone in ((16, lo), (9.5, brass)):
            c.tube(arm, tone, w)
        c.line([(170, -30), (175, -62), (162, -112), (130, -144)], hi, 4)
        c.fill(snip((168, -24), (190, -22), (190, -2), (168, -2)), brass, size=8, tones=[hi, lo], feather=2)
        for k in range(9):  # red thread, a good deal of it
            y = -50 - k * 6.4
            x = 182 - k * 1.2
            c.tube([(x - 13, y + 4), (x + 13, y - 4)], "#6a2528", 7.6)
            c.tube([(x - 12, y + 3), (x + 11, y - 4)], MADDER if k % 3 else "#c06055", 5)
        c.line([(168, -102), (150, -92), (146, -70), (134, -62)], MADDER, 5)
        c.line([(170, -58), (156, -48), (152, -34)], MADDER, 4.4)
        case = snip((-192, -46), (-176, -72), (-60, -82), (22, -78), (12, -30), (10, 24), (24, 80), (-60, 84), (-178, 72), (-194, 44))
        c.shade(case, "#1a1228", 0.4, 10, 4, 14)
        c.fill(case, leather, angle=8, size=30, tones=["#855653", "#4f3038"], feather=4)
        c.lit(case, 20, 0.5, 0.3, 14)
        with c.within(case):
            c.stroke([(18, -76), (8, -30), (6, 24), (20, 78)], 13, worn, dry=0.35, taper=0.2)  # rubbed bare where the thumb goes
            c.fill(smooth([(-196, -50), (-172, -78), (-148, -76), (-168, -50), (-178, -20)]), worn, size=9, feather=5, under=0.4)
            c.fill(smooth([(-196, 40), (-176, 76), (-140, 78), (-166, 52)]), worn, size=9, feather=5, under=0.4)
            c.dabs(snip((-150, -50), (-20, -50), (-20, 50), (-150, 50)), [worn, dark, "#8d5f58"], 16, 7, angle=10, long=2.2)
        for k in range(12):  # saddle stitch
            x = -160 + k * 14.5
            for y in (-63 - 5 * min(1, k / 6), 62 + 6 * min(1, k / 6)):
                c.line([(x, y), (x + 9, y)], "#d9c7a0", 3.6, alpha=0.9)


@thing("balle")
def lost_ball(c):
    """Rubber, once red. Somebody has thought about it for a long time, always on the same side."""
    red, deep, pale = "#a8443f", "#742c35", "#cf7466"
    ball = ellipse(214, 226, 150, 150)
    left, raw = skia.Path(ball), skia.Path(ball)
    for a, r, k in ((-47, 24, 149), (-27, 33, 152), (-5, 38, 146), (17, 31, 150), (35, 25, 147)):  # one bite after the other
        t = math.radians(a)
        left = skia.Op(left, ellipse(214 + math.cos(t) * k, 226 + math.sin(t) * k, r, r * 0.92), skia.PathOp.kDifference_PathOp)
        raw = skia.Op(raw, ellipse(214 + math.cos(t) * (k + 9), 226 + math.sin(t) * (k + 9), r - 9, r * 0.92 - 9), skia.PathOp.kDifference_PathOp)
    c.shade(left, "#1a1228", 0.35, 14, 8, 18)
    c.fill(raw, "#d69a86", angle=70, size=16, tones=["#e8bfa8", "#a8655c"], feather=3)  # inside, where the paint stops
    c.lit(raw, 12, 0.5, 0.1, 10)
    c.fill(left, red, angle=-34, size=40, tones=[pale, deep, "#b9564c"], feather=3.5)
    c.lit(left, 32, 0.55, 0.32, 22)
    with c.within(left):
        band = [(50, 262), (130, 292), (220, 290), (300, 262), (370, 214)]
        c.tube(band, "#8f7f78", 46, cap=skia.Paint.kButt_Cap)
        c.tube([(x, y - 3) for x, y in band], CREAM, 38, cap=skia.Paint.kButt_Cap)
        c.shade(ellipse(330, 330, 150, 110), "#3a1c33", 0.45, 30)
        c.fill(smooth([(98, 196), (118, 138), (166, 104), (178, 116), (138, 158), (118, 206)]), "#f0c4b0", angle=-50, size=11, feather=5, under=0.4)
        for x, y, r in ((286, 126, 7), (270, 158, 9), (292, 172, 6), (262, 196, 8), (276, 222, 10), (258, 246, 6), (284, 304, 8), (266, 326, 6), (250, 122, 5), (238, 174, 5)):  # teeth
            c.fill(ellipse(x + 1, y + 3, r + 2, r), pale, size=5, feather=1.6)
            c.fill(ellipse(x, y, r, r * 0.86), "#4f2130", size=5, feather=1.6)
        c.dabs(left, [deep, pale, "#e3b39e"], 26, 6, long=1.5)


@thing("sifflet")
def lost_whistle(c):
    """The ferryman's. It can be heard from the mainland, he says."""
    brass, hi, lo = "#ab8f4c", "#e8d8a4", "#5f4a26"
    blue, night = "#4d7fa3", "#1d3047"
    c.rope([(338, 214), (392, 176), (396, 96), (322, 52), (212, 44), (108, 66), (64, 118), (84, 150), (112, 128)], 17, blue, night)
    c.rope([(338, 214), (404, 236), (418, 300), (396, 372), (404, 404)], 17, blue, night)
    for x in (-9, -2, 5, 12):  # its end has come undone
        c.line([(404 + x * 0.6, 396), (404 + x * 1.3, 414), (400 + x * 2, 430)], [blue, "#7fa9c4"][x % 2], 6)
    with c.moved(202, 262, -9):
        drum = ellipse(46, 34, 98, 98)
        pipe = snip((-168, -58), (-160, -66), (46, -66), (60, -20), (-20, 14), (-168, 4))
        whole = skia.Op(drum, pipe, skia.PathOp.kUnion_PathOp)
        c.shade(whole, "#1a1228", 0.4, 12, 8, 16)
        c.tube(ellipse(146, -36, 22, 22), lo, 15)
        c.tube(ellipse(146, -37, 22, 22), hi, 7)
        c.fill(whole, brass, angle=-24, size=36, tones=[mix(brass, hi, 0.4), mix(brass, lo, 0.45)], feather=3)
        c.lit(whole, 20, 0.5, 0.5, 14)
        slot = snip((-44, -72), (14, -72), (2, -26), (-30, -26))
        c.fill(slot, "#33261f", size=10, tones=["#4a3725"], feather=2)
        with c.within(slot):
            c.fill(ellipse(-4, -24, 21, 20), "#b98f66", size=9, tones=["#d9b78c", "#7d5a40"], feather=2)  # the pea
        c.line([(-46, -70), (-31, -26), (2, -26)], hi, 6)
        for r, tone, w in ((74, lo, 5), (71, hi, 3)):
            c.tube(ellipse(46, 34, r, r), tone, w, alpha=0.8)
        c.fill(ellipse(46, 34, 15, 15), brass, size=6, tones=[hi, lo], feather=2)
        c.lit(ellipse(46, 34, 15, 15), 5, 0.6, 0.5, 4)
        c.fill(snip((-174, -62), (-150, -70), (-150, 8), (-174, 8)), mix(brass, lo, 0.35), angle=88, size=9, tones=[brass, lo], feather=2.5)  # where the teeth go
        c.line([(-168, -54), (-154, -60)], hi, 6)
        c.line([(-138, -54), (-98, -56), (-54, -56)], "#fff6da", 8, alpha=0.85)
        c.line([(-30, 8), (-32, 44), (-12, 86)], "#fff6da", 8, alpha=0.75)
        c.fill(smooth([(74, 96), (112, 72), (130, 34), (140, 48), (124, 90), (92, 114)]), "#7f9a86", size=8, feather=6, under=0.3)  # salt has been at it
        c.dabs(whole, [lo, "#7f9a86", hi], 26, 6, long=1.5)


@thing("torche")
def lost_torch(c):
    """A child's, for under the blankets and in the sea. It is still on."""
    rubber, hi, lo = "#bfa04a", "#e2ce8a", "#7a6335"
    black, soot = "#34323d", "#5a5866"
    c.rope([(82, 352), (46, 388), (94, 414), (162, 398), (140, 352)], 9, "#4d7fa3", "#1d3047")
    with c.moved(198, 250, -36):
        lens = ellipse(140, 0, 36, 86)
        c.shade(ellipse(156, 0, 52, 92), LAMP, 0.34, 24)
        body = snip((-186, -34), (-172, -46), (30, -46), (84, -88), (132, -92), (132, 92), (84, 88), (30, 46), (-172, 46), (-186, 34))
        c.shade(body, "#1a1228", 0.35, 12, 2, 18)
        c.fill(body, rubber, angle=2, size=36, tones=[mix(rubber, hi, 0.45), mix(rubber, lo, 0.5)], feather=4)
        with c.within(body):
            c.fill(snip((-190, 14), (34, 16), (90, 40), (134, 44), (134, 100), (-190, 100)), lo, angle=2, size=20, tones=["#5f4c32"], feather=2)
            c.fill(snip((-176, -38), (32, -38), (86, -78), (126, -82), (126, -62), (90, -58), (40, -22), (-176, -22)), hi, angle=2, size=20, tones=["#f0e2ac"], feather=2)
            for k in range(6):  # ribs, for wet hands
                x = -158 + k * 19
                c.tube([(x, -52), (x + 5, 0), (x, 52)], "#5f4c32", 7, alpha=0.85)
                c.tube([(x - 6, -48), (x - 1, 0), (x - 6, 20)], hi, 3, alpha=0.8)
        c.lit(body, 18, 0.4, 0.2, 12)
        c.fill(snip((-198, -38), (-176, -50), (-168, 48), (-198, 38)), black, angle=88, size=12, tones=[soot], feather=2.5)
        knob = snip((-24, -34), (22, -36), (26, -10), (-22, -8))
        c.fill(knob, black, angle=2, size=10, tones=[soot], feather=2)
        c.fill(snip((-2, -32), (18, -33), (21, -14), (0, -13)), MADDER, size=8, tones=["#c06055"], feather=1.6)
        c.fill(ellipse(132, 0, 46, 100), black, angle=88, size=20, tones=[soot, "#24222c"], feather=3)
        c.line([(118, -86), (100, -46), (94, -6)], "#8d8b98", 7, alpha=0.8)
        c.fill(lens, "#ffb347", angle=88, size=20, tones=["#ffc870", LAMP], feather=2.5)
        with c.within(lens):
            c.shade(ellipse(146, 6, 24, 58), GLOW, 1, 12)
            c.shade(ellipse(148, 6, 12, 32), "#fffbe6", 1, 7)
            for y in (-52, -26, 34, 58):  # the ribs of the glass
                c.line([(108, y - 3), (140, y + 3), (174, y - 3)], "#d9812e", 3.6, alpha=0.55)
        c.tube(lens, "#ffe2a0", 4, alpha=0.8)


def pack(name, aq=30):
    """The line of pack.sh that goes for the same kind of file."""
    f = f"{ART}/{name}.webp"
    subprocess.run(f"magick '{f}' png:- | cwebp -quiet -exact -q 68 -alpha_q {aq} -m 6 -o '{f}.tmp' -- - && mv '{f}.tmp' '{f}'", shell=True, check=True)


if __name__ == "__main__":
    chosen = lambda names: [n for n in names if not sys.argv[1:] or any(a in n for a in sys.argv[1:])]
    animals, strips, things = chosen(DRAWINGS), chosen(STRIPS), chosen(THINGS)
    if animals:
        run(animals)
    for n in strips:
        plant(n)
        print(n)
    for n in things:
        c = Table(440, 440, seed=sum(map(ord, n)))
        THINGS[n](c)
        c.save(f"{ART}/{n}.webp", 84)
        print(n)
    for n in animals + strips:
        pack(n)
    for n in things:
        pack(n, 60)
