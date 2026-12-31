"""The six who came later: Hector, Rhona, Murdo, Agnes, Donnie, Eilidh. Hector in his shop, Murdo at his loom, Agnes at her bench, Rhona at home and Donnie in his kitchen too. uv run -q --with skia-python --with numpy tools/draw/people3.py [part of a name ...]"""
import math
import sys

import skia

import figure
from brush import ellipse, smooth
from figure import carve, drawing, rotated, run, sleeve
from people import CORAL, INK, OPEN, STEEL, boot_side, curve, eye, shell, stroke, under_chin
from people2 import WALE, fist, knit_arm, lids, wrist

figure.DRAWINGS.clear()  # people.py and people2.py bring theirs along

# Inks come as: ink, shade, light, inside of a fold
PINK = ("#dc9c80", "#b87465", "#f5cbae", "#643540")
SALT = ("#d6a183", "#ab7665", "#f3d0b2", "#5c3840")
PALE = ("#e8bda2", "#c69180", "#fbe2cc", "#6d404a")
FRECKLED = ("#e0a88a", "#bb7d69", "#f7d2b6", "#663a40")
OLIVE = ("#c08c68", "#94634f", "#e2b48d", "#4a2d30")
FINE = ("#e6b496", "#c08975", "#fadcc4", "#693d47")
SAND = ("#b98a52", "#865d3f", "#dcb87e")
GREY = ("#9a959b", "#6f6b79", "#c9c3c2")
COPPER = ("#a9502f", "#743431", "#d8834f")
CROP = ("#ddd6d2", "#a39da9", "#fbf6ee")
SOOT = ("#3a3038", "#261f2b", "#66545a")
STRAW = ("#d8b468", "#a7803f", "#f2dc9c")
DUST = ("#8c7a5c", "#5e5145", "#bba883", "#3d3433")
SEA = ("#2f5470", "#1f384f", "#6d95a8", "#14263a")
YELLOW = ("#d9ab3f", "#a37a31", "#f3d587", "#6b4f2a")
HEATHER = ("#80617f", "#554060", "#ae90a6", "#392b45")
SLATE = ("#3b3f4c", "#272935", "#666a78", "#1a1b25")
TEAL = ("#3f7672", "#28504f", "#83ada2", "#17333a")
BRICK = ("#b4543f", "#7e3638", "#dd8a68", "#572a30")
LODEN = ("#6f7f58", "#4a573f", "#a6b17d", "#33392c")
LINEN = ("#d9cfba", "#a79d92", "#f5eddb", "#7d746e")
HEN = ("#a85a35", "#733a30", "#d68f56")


def face(c, key, skin, cheek="#cf7362", look=0.3, mood="calm", brows=SOOT[0], age=1, lift=0, nose=1.0, eyes=1.0, ear=True, blush=0.75, bald=False, shut=False, down=False, iris="#6a4636"):
    """Three quarters, looking right: around (460, 440), chin at 706. Hair and hats come after. age: 0 smooth, 1 lived in, 2 a lot."""
    ink, shade, light, deep = skin
    if ear:
        c.fresh(key + " ear")
        with c.cut([(336, 412, 10), (296, 398, 22), (266, 426, 24), (272, 486, 24), (300, 528, 14), (336, 512, 8)], ink, 1.8):
            if c.close:
                shell(c, 266, 398, 336, 528, skin)
            else:
                c.facet([(340, 424), (302, 426), (288, 460), (302, 504), (340, 500)], 180, shade)
    c.fresh(key + " head")
    with c.cut([(316, 330, 20), (420, 270, 40), (560, 262, 50), (634, 320, 30), (640, 376, 16), (630, 410, 14), (648, 462, 26), (632, 566, 30), (596, 668, 26), (548, 706, 18), (488, 702, 28), (404, 652, 40), (344, 572, 40), (322, 470, 30)], ink, 2.2):
        if not bald:  # what the hair keeps in the shade
            c.facet([(300, 250), (680, 250), (680, 340), (560, 336), (430, 350), (330, 420), (300, 420)], 90, shade)
        c.facet([(592, 320), (690, 320), (690, 720), (548, 720), (590, 640), (606, 560)], 0, shade, 130)
        c.facet([(330, 548), (400, 590), (456, 640), (492, 716), (380, 716), (320, 600)], 250, shade, 120, 0.65)
        c.blush(438, 542, 72, 42, cheek, blush, -6)
    if age and c.close:
        c.fresh(key + " folds")
        stroke(c, shade, (506, 558, 2), (478, 588, 7), (474, 628, 2))
        stroke(c, shade, (440, 465, 1), (470, 479, 4), (502, 464, 1))
        for v in range(age + 1):
            stroke(c, shade, (426, 438 + v * 9, 4), (410, 432 + v * 15, 4), (390, 420 + v * 26, 1))
    elif age:
        c.fresh(key + " folds")
        c.facet([(500, 560), (508, 560), (482, 592), (474, 624), (472, 596)], 180, shade)
        c.facet([(442, 464), (468, 474), (500, 464), (470, 482)], 90, shade)
        for v in range(age + 1):
            c.facet([(424, 436 + v * 10), (422, 440 + v * 11), (390, 422 + v * 26), (393, 419 + v * 26)], 180, shade)
    c.fresh(key + " mouth")
    lip = "#7d3a3d"
    if mood == "calm":
        c.facet([(480, 618), (520, 612), (548, 616), (586, 604), (590, 611), (550, 627), (518, 624), (482, 626)], 90, lip)
    elif mood == "smile":
        if c.close:
            stroke(c, "#b8685f", (500, 628, 2), (544, 649, 14), (582, 622, 2), 0.6)
            stroke(c, lip, (474, 604, 3), (540, 636, 10), (602, 590, 3))
            stroke(c, shade, (510, 668, 2), (544, 676, 8), (574, 663, 2))
            stroke(c, shade, (468, 594, 2), (464, 606, 5), (472, 618, 2))
        else:
            c.facet(curve((474, 606, 6), (540, 640, 13), (602, 592, 6)), 90, lip)
            c.facet(curve((504, 660, 3), (540, 667, 8), (572, 656, 3)), 90, shade)
    elif mood == "grin":
        with c.cut([(466, 598, 4), (530, 612, 30), (602, 584, 4), (590, 630, 20), (552, 654, 20), (506, 648, 24)], "#5e2832", 1):
            if c.close:
                c.facet(smooth([(500, 662), (520, 640), (552, 636), (586, 642), (580, 670)]), 90, "#b8574f")
            c.facet([(460, 590), (530, 604), (610, 576), (604, 606), (534, 630), (474, 616)], 90, "#f3ead9")
            for x in (498, 520, 545, 570, 588) if c.close else ():
                c.facet([(x, 590), (x + 2, 590), (x + 1, 640), (x - 1, 640)], 0, "#b9a79c", alpha=0.6)
        if c.close:
            stroke(c, "#b8685f", (502, 650, 2), (550, 664, 9), (592, 632, 2), 0.6)
            stroke(c, shade, (460, 588, 2), (455, 600, 5), (464, 614, 2))
    elif mood == "talk":
        with c.cut([(488, 612, 6), (530, 602, 12), (582, 600, 6), (572, 634, 14), (532, 646, 16), (500, 634, 12)], "#5e2832", 1):
            c.facet([(480, 596), (590, 590), (586, 612), (490, 618)], 90, "#f3ead9")
            c.facet([(500, 634), (560, 626), (560, 660), (500, 660)], 90, "#b8574f")
        if c.close:
            stroke(c, "#b8685f", (498, 638, 2), (538, 654, 10), (578, 632, 2), 0.6)
            stroke(c, "#b8685f", (486, 610, 2), (532, 598, 7), (584, 598, 2), 0.6)
            stroke(c, shade, (510, 672, 2), (540, 679, 7), (568, 668, 2))
    elif c.close and mood in ("wry", "soft"):  # wry: one end of it finds this funny. soft: she means it, and hopes it does not show
        wry = mood == "wry"
        stroke(c, "#b8685f", (490, 612, 2), (538, 606 if wry else 612, 10), (584, 594 if wry else 600, 2), 0.6)
        stroke(c, "#b8685f", (502, 634, 2), (546, 644, 13), (580, 614, 2), 0.6)
        stroke(c, lip, *((476, 624, 3), (542, 627, 8), (602, 582, 3)) if wry else ((484, 612, 3), (540, 631, 8), (594, 599, 3)))
        stroke(c, shade, (510, 664, 2), (544, 672, 8), (574, 658, 2))
        if wry:
            stroke(c, shade, (600, 560, 2), (616, 584, 7), (608, 612, 2))
        else:
            stroke(c, shade, (476, 602, 2), (471, 612, 5), (480, 624, 2))
    elif mood == "wry":
        c.facet([(478, 614), (530, 618), (580, 600), (598, 582), (602, 592), (588, 610), (532, 630), (480, 624)], 90, lip)
    c.fresh(key + " eyes")
    if shut:
        c.facet([(436, 440), (466, 451), (498, 438), (466, 461)], 90, deep)
        c.facet([(584, 424), (602, 432), (618, 422), (602, 441)], 90, deep)
    elif eyes:
        eye(c, 466, 442, 27 * eyes, 13 * eyes, look, skin, iris)
        eye(c, 602, 426, 15 * eyes, 11 * eyes, look, skin, iris)
        if down and c.close:
            for x, y, w, h in ((466, 442, 27, 13), (602, 426, 15, 11)):
                c.facet(smooth([(x - w * 1.14, y + h * 0.2), (x - w * 0.66, y - h * 1.2), (x + w * 0.42, y - h * 1.5), (x + w * 1.18, y - h * 0.3), (x + w * 0.6, y - h * 0.1), (x - w * 0.4, y - h * 0.05)]), 90, ink)
                stroke(c, deep, (x - w * 1.2, y + h * 0.2, 2), (x, y - h * 0.02, h * 0.36), (x + w * 1.25, y - h * 0.05, 2))
        elif down:
            lids(c, ((466, 442, 27, 13), (602, 426, 15, 11)), shade, deep)
    c.fresh(key + " nose")
    if c.close:  # what the nose keeps from the lip
        c.facet(smooth([(584, 560), (622, 558), (612, 580), (590, 584)]), 90, shade, alpha=0.7)
    with c.moved(about=(560, 480), wide=nose, tall=1):
        with c.cut([(538, 404, 8), (566, 400, 8), (586, 440, 14), (604, 470, 14), (642, 536, 14), (620, 564, 12), (558, 562, 12), (532, 538, 12), (548, 470, 30)], ink, 1.8):
            c.facet([(530, 390), (680, 390), (680, 580), (530, 580)], 0, cheek, 0, 0.18)
            c.facet([(566, 390), (670, 500), (670, 580), (600, 580), (614, 544), (588, 484)], 0, shade)
            c.facet([(540, 396), (556, 396), (580, 460), (612, 536), (592, 540), (560, 476)], 0, light, alpha=0.7)
            if c.close:
                stroke(c, shade, (562, 534, 2), (552, 550, 6), (566, 562, 2))
        with c.cut([(584, 552, 3), (610, 546, 5), (618, 554, 5), (594, 562, 4)], deep, 0.7):
            pass
    c.fresh(key + " brows")
    up = 13 if c.close and mood == "wry" else 5 if c.close and mood == "soft" else 0
    for pts in ([(404, 402 - up * 0.4, 3), (440, 377 - up, 14), (496, 384 - up, 10), (516, 398 - up * 0.6, 3), (476, 395 - up, 18), (440, 389 - up, 14)], [(574, 390 - lift, 3), (604, 369 - lift * 1.3, 12), (638, 382 - lift, 3), (606, 379 - lift * 1.2, 14)]):
        with c.cut(pts, brows, 1.3):
            pass


def neck(c, key, skin, x0=404, x1=566):
    c.fresh(key + " neck")
    with c.cut([(x0, 600), (x1, 630), (x1 + 10, 790, 20), (506, 850, 30), (x0 - 4, 800, 20)], skin[1], 2):
        c.facet([(x0 - 14, 590), (x0 + 58, 640), (x0 + 52, 800), (x0 + 76, 860), (x0 - 14, 860)], 180, skin[0], 90)
        if c.close:
            under_chin(c, skin, x0, x1)


def body(c, key, inks, broad=1.0, top=724):
    """Shoulders, cut by the bottom of the picture."""
    c.fresh(key + " body")
    x = lambda v: 470 + (v - 470) * broad
    with c.cut([(x(104), 960), (x(134), top + 122, 70), (x(250), top + 42, 70), (390, top), (590, top - 4), (x(730), top + 48, 70), (x(812), top + 148, 60), (x(842), 960)], inks[0], 3):
        c.facet([(x(610), 690), (x(900), 690), (x(900), 980), (x(690), 980), (x(664), 850)], 0, inks[1], 330)
        c.lift([(x(610), 690), (x(664), 850), (x(690), 980)], inks[1], -11)
        c.facet([(x(90), 980), (x(112), top + 96), (x(270), top + 16), (x(236), top + 76), (x(176), top + 134), (x(160), 980)], 0, inks[2])
        c.lift([(x(270), top + 16), (x(236), top + 76), (x(176), top + 134), (x(160), 980)], inks[2], 8, 2, 0.36)
        for ink, *seam in ((inks[1], (x(262), top + 40, 2), (x(218), top + 140, 5), (x(230), 985, 3)), (inks[3], (x(722), top + 44, 2), (x(752), top + 140, 5), (x(738), 985, 3))):  # where the sleeve is set in
            stroke(c, ink, *seam, 0.8)


def line(c, pts, w, ink):
    c.facet(sleeve(pts, [w] * len(pts), (2, 40, 2)), 90, ink)


def glasses(c, ink, rings, bridge, arm, w=10, glint=True):
    rgb = [int(ink[i:i + 2], 16) for i in (1, 3, 5)]
    for x, y, rx, ry in rings:
        ring = carve([(x - rx, y - ry * 0.8, 20), (x + rx, y - ry, 20), (x + rx * 0.9, y + ry * 0.8, 30), (x - rx * 0.86, y + ry * 0.9, 30)])
        if glint:
            c.facet([(x - rx * 0.76, y + ry * 0.3), (x - rx * 0.2, y - ry * 0.8), (x + rx * 0.05, y - ry * 0.8), (x - rx * 0.56, y + ry * 0.5)], 0, "#fff8ea", alpha=0.55)
        rim = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=w)
        rim.setColor(skia.ColorSetARGB(255, *rgb))
        c.c.drawPath(ring, rim)
    line(c, bridge, w * 0.9, ink)
    line(c, arm, w * 0.8, ink)


def cuffed(c, key, pts, inks, widths=(140, 132, 112), rib=None):
    c.fresh(key + " cuff")
    with c.woolly(pts, widths, inks, (4, 60, 14), 2.5):
        (x0, y0), (x1, y1) = pts[-2:]
        at = rotated(x1, y1, math.degrees(math.atan2(y1 - y0, x1 - x0)))
        c.facet([at(-36, -90), at(20, -90), at(20, 90), at(-36, 90)], 0, rib or inks[1], 0, 1 if rib else 0.7)


def disk(c, at):
    """A floppy disk: the whole shop fits on it."""
    c.fresh("hector disk")
    with c.cut([at(-92, -106, 6), at(76, -106, 4), at(94, -88, 4), at(94, 96, 6), at(-92, 96, 6)], SEA[0], 1.8):
        c.facet([at(40, -120), at(110, -120), at(110, 110), at(60, 110)], 0, SEA[1])
        c.facet([at(-60, -110), at(52, -110), at(52, -46), at(-60, -46)], 0, STEEL[0])
        c.facet([at(16, -102), at(38, -102), at(38, -54), at(16, -54)], 0, SEA[3])
        c.facet([at(-70, -20), at(72, -20), at(72, 110), at(-70, 110)], 0, "#efe6d2")
        for k in range(3):
            c.facet([at(-56, 4 + k * 22), at(40 - k * 18, 4 + k * 22), at(40 - k * 18, 9 + k * 22), at(-56, 9 + k * 22)], 0, CORAL[0] if k == 0 else SLATE[2])


# ---------- Hector: post, parcels, paraffin, and an opinion on who owns a program ----------
def hector_shirt(c):
    neck(c, "hector", PINK, 376, 590)
    c.fresh("hector shirt")
    with c.cut([(404, 790), (590, 780), (606, 980), (420, 980)], "#c9d2cc", 1.6):
        for k in range(5):
            c.facet([(424 + k * 38, 760), (432 + k * 38, 760), (438 + k * 38, 990), (430 + k * 38, 990)], 0, "#7f9ea2")
        c.facet([(540, 760), (640, 760), (640, 990), (540, 990)], 0, "#8c9a9c", 120, 0.6)
    for pts in ([(380, 748, 8), (404, 744, 8), (508, 850, 4), (446, 900, 6), (372, 812, 20)], [(576, 738, 8), (606, 744, 8), (620, 806, 20), (566, 890, 6), (508, 850, 4)]):
        with c.cut(pts, "#dfe3da", 1.6):
            c.facet([(540, 700), (660, 700), (660, 920), (560, 920)], 0, "#a4adab", 90)
    with c.cut([(490, 846, 8), (528, 844, 8), (540, 990), (482, 990)], BRICK[0], 1.4):  # knitted tie, worn with everything
        for k in range(5):
            c.facet([(470, 872 + k * 30), (550, 866 + k * 30), (550, 874 + k * 30), (470, 880 + k * 30)], 90, BRICK[1])


def hector_head(c, mood="grin", look=0.35, shut=False, down=False):
    with c.moved(8, 16, 1, (470, 700), 1.22, 0.99):
        c.fresh("hector hairback")
        with c.cut([(328, 350, 30), (280, 372, 30), (262, 440, 30), (276, 540, 14), (312, 566, 6), (346, 520), (350, 380)], SAND[0], 2.2):
            c.facet([(306, 350), (360, 350), (360, 580), (312, 580), (320, 460)], 0, SAND[1])
            for y in (410, 450, 520) if c.close else ():
                stroke(c, SAND[1], (268, y + 24, 1), (284, y, 5), (312, y - 20, 1))
        face(c, "hector", PINK, "#d2624f", look, mood, SAND[1], 1, 6, 1.08, blush=0.9, bald=True, shut=shut, down=down, iris="#56748a")
        c.fresh("hector chin")  # the second one
        c.facet([(420, 668), (490, 704), (552, 702), (576, 678), (566, 688), (544, 692), (494, 692), (440, 664)], 90, PINK[1])
        c.fresh("hector pate")
        with c.cut([(322, 410, 20), (324, 320, 50), (380, 236, 70), (480, 206, 70), (580, 230, 60), (636, 300, 40), (642, 376, 20), (600, 340, 60), (460, 330, 70), (360, 370, 40)], PINK[0], 0.6):
            c.facet([(560, 190), (700, 190), (700, 400), (610, 400), (600, 290)], 0, PINK[1], 120)
            c.facet([(350, 330), (386, 254), (470, 222), (500, 226), (420, 268), (384, 340)], 0, PINK[2])
        for y, x0, x1 in ((0, 336, 614), (26, 334, 626), (54, 340, 604)):  # three hairs, and they are combed
            c.facet(sleeve([(x0, 338 + y), (376 + y * 0.5, 268 + y), (474, 220 + y), (570, 244 + y), (x1, 284 + y)], [5, 8, 8, 6, 3], (2, 60, 2)), 90, SAND[1])
        with c.cut([(438, 590, 4), (470, 556, 24), (540, 556, 20), (586, 552, 20), (620, 568, 14), (632, 600, 4), (590, 590, 24), (540, 596, 20), (486, 596, 24)], SAND[0], 2):
            c.facet([(560, 540), (650, 540), (650, 620), (570, 620)], 0, SAND[1])
            c.facet([(430, 590), (470, 550), (530, 556), (480, 574)], 90, SAND[2])
            for x0, x1 in ((530, 452), (536, 480), (540, 508), (552, 580), (556, 606)) if c.close else ():
                stroke(c, SAND[1] if x1 < 540 else DUST[3], (x0, 560, 1), ((x0 + x1) / 2, 570, 4), (x1, 592, 1), 0.7)
        c.fresh("hector glasses")
        glasses(c, "#5b3a2c", ((466, 444, 60, 46), (604, 428, 40, 42)), [(526, 432), (544, 422), (564, 426)], [(406, 432), (340, 426), (288, 432)], 11)
        with c.cut([(536, 414, 3), (556, 408, 3), (560, 440, 3), (540, 446, 3)], "#e6e0d0", 0.8):  # tape. It still works
            pass


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-hector-2", mood="soft", look=0.0, turn=4)
def portrait_hector(c, mood="grin", look=0.35, turn=0):
    body(c, "hector", DUST, 1.14, 734)
    hector_shirt(c)
    c.fresh("hector lapels")
    for pts, dark in (([(372, 748, 10), (330, 790, 30), (352, 900, 20), (410, 990), (458, 990), (394, 860, 30)], False), ([(610, 742, 10), (656, 784, 30), (640, 900, 20), (604, 990), (560, 990), (606, 860, 30)], True)):
        with c.cut(pts, DUST[0], 2):
            c.facet([(300, 720), (358, 740), (372, 880), (420, 1000), (300, 1000)] if not dark else [(626, 700), (700, 700), (700, 1000), (580, 1000), (630, 860)], 0, DUST[2 if not dark else 1])
    c.fresh("hector pocket")  # everything he may need before eleven
    for x, ink, tall in ((214, CORAL[0], 66), (238, STEEL[2], 84), (262, TEAL[0], 58)):
        with c.cut([(x, 880 - tall, 4), (x + 15, 878 - tall, 4), (x + 17, 910), (x + 1, 910)], ink, 1):
            pass
    with c.cut([(192, 886, 6), (300, 880, 6), (304, 990), (196, 990)], DUST[0], 1.8):
        c.facet([(180, 870), (320, 866), (320, 890), (180, 898)], 90, DUST[2])
    with c.moved(0, 0, turn, (470, 780)):
        hector_head(c, mood, look)
    disk(c, rotated(742, 740, 7))
    c.fresh("hector hand")
    c.hand(748, 858, 126, -96, [(-0.33, -8, 0.5), (-0.11, -3, 0.58), (0.12, 3, 0.56), (0.34, 9, 0.46)], PINK, thumb=(-0.1, -0.3, -40, 0.6), back=True)
    cuffed(c, "hector", [(818, 1010), (796, 960), (764, 920)], DUST, (150, 142, 124))


def trousers(c, key, inks, x0=346, x1=556):
    for x, back in ((x1 - 48, True), (x0 + 58, False)):
        boot_side(c, x, 856, far=back, tall=40)
    for pts, back in (([(x0 + 100, 500), (x1, 500), (x1 - 2, 680, 80), (x1 - 12, 846, 6), (x0 + 122, 850, 6), (x0 + 110, 660, 40)], True), ([(x0, 500), (x0 + 124, 500), (x0 + 110, 660, 40), (x0 + 94, 850, 6), (x0 + 14, 846, 6), (x0 + 2, 680, 80)], False)):
        c.fresh(key + " trousers")
        with c.cut(pts, inks[1] if back else inks[0], 2):
            c.facet([(pts[1][0] - 50, 480), (pts[1][0] + 30, 480), (pts[1][0] + 30, 870), (pts[1][0] - 40, 870)], 0, inks[3] if back else inks[1], 90)


HECTOR = {
    "": {}, "-cligne": dict(shut=True), "-tape": dict(pose="type"), "-tape-2": dict(pose="type2"), "-parle": dict(pose="tell", mood="talk"), "-parle-2": dict(pose="tell2", mood="grin"),
}


def hector(c, pose="rest", mood="smile", shut=False):
    """Behind the counter, which hides the rest: his hands are at the height of the till."""
    lean = {"tell": 4, "tell2": -3}.get(pose, 0)
    trousers(c, "hector", WALE, 330, 580)
    c.fresh("hector coat")
    with c.cut([(384 + lean, 212, 12), (520 + lean, 212, 12), (598 + lean, 244, 44), (632, 350, 60), (640, 480, 60), (630, 690, 12), (456, 704, 60), (284, 690, 12), (276, 480, 60), (284, 350, 60), (312 + lean, 244, 44)], DUST[0], 2.2):
        c.facet([(520, 190), (680, 190), (680, 720), (566, 720), (556, 420)], 0, DUST[1], 180)
        c.facet([(250, 190), (380, 200), (330, 268), (308, 360), (304, 480), (300, 720), (240, 720)], 0, DUST[2])
        with c.cut([(424 + lean, 200), (488 + lean, 200), (506, 330), (520, 720), (424, 720), (416, 330)], "#c9d2cc", 1.2):
            c.facet([(482, 190), (540, 190), (540, 720), (490, 720)], 0, "#8c9a9c")
            c.facet([(450 + lean, 200), (468 + lean, 200), (474, 440), (450, 440)], 0, BRICK[0])
            c.facet([(400, 536), (540, 536), (540, 720), (400, 720)], 90, WALE[0])
            c.facet([(486, 536), (540, 536), (540, 720), (490, 720)], 0, WALE[1])
            c.facet([(400, 530), (540, 530), (540, 548), (400, 548)], 90, WALE[3])
        for x in (330, 548):
            c.facet([(x, 500), (x + 62, 500), (x + 62, 506), (x, 506)], 90, DUST[1])
    down = pose.startswith("type")
    with c.small((470, 780), (454 + lean, 214), 0.28, {"tell": 3, "tell2": -4, "type": 8, "type2": 10}.get(pose, 0), bold=1.5):
        hector_shirt(c)
        hector_head(c, mood, 0.35, shut, down)
    rest = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    near, far, elbows = (400, 404, 50, 24), (556, 402, 48, 156), ((290, 384), (648, 380))
    if down:
        k = 8 if pose == "type2" else 0
        near, far, elbows = (424, 392 + k, 48, 6), (524, 400 - k, 46, 176), ((288, 384), (640, 384))
    elif pose == "tell":
        far, elbows = (752, 268, 52, -52), (elbows[0], (660, 372))
    elif pose == "tell2":
        far, elbows = (764, 356, 52, -8), (elbows[0], (644, 392))
    inks = DUST
    knit_arm(c, [(560, 278), elbows[1], wrist(far)], "hector far arm", (DUST[1], DUST[3], DUST[0], DUST[3]), (96, 90, 70), DUST[1])
    c.fresh("hector hands")
    c.hand(*far, OPEN if pose.startswith("tell") else rest, PINK, back=not pose.startswith("tell"), **(dict(thumb=(-0.1, -0.3, -72, 0.6)) if pose.startswith("tell") else {}))
    c.hand(*near, rest, PINK, back=True)
    knit_arm(c, [(350 + lean, 262), elbows[0], wrist(near)], "hector near arm", inks, (98, 92, 70), DUST[1])


for suffix, how in HECTOR.items():
    drawing(900, 900, 512, name="hector" + suffix, crop=(64, 0, 844, 900), **how)(hector)


# ---------- Rhona: forty years of other people's temperatures, and seven hens ----------
def hen(c, x, y, k=1.0):
    """Sitting in the crook of an arm, head to the right. (x, y): where the neck leaves the body."""
    q = lambda u, v, *r: (x + u * k, y + v * k, *[n * k for n in r])
    c.fresh("hen tail")
    with c.cut([q(-236, 60, 10), q(-286, -46, 10), q(-250, -40, 6), q(-256, -86, 10), q(-206, -46, 10), q(-140, 30, 40), q(-150, 120, 20)], HEN[1], 2):
        c.facet([q(-280, -60), q(-250, -90), q(-190, 20), q(-220, 40)], 0, HEN[0])
    c.fresh("hen body")
    with c.cut([q(-214, 40, 50), q(-150, 4, 60), q(-74, 0, 60), q(-42, -70, 40), q(-14, -140, 34), q(44, -154, 34), q(74, -112, 24), q(70, -50, 50), q(104, 40, 70), q(98, 130, 70), q(40, 200, 70), q(-70, 216, 80), q(-176, 168, 70)], HEN[0], 2.4):
        c.facet([q(20, -170), q(110, -170), q(110, 230), q(10, 230), q(40, 60)], 0, HEN[1], 150 * k)
        c.facet([q(-250, 40), q(-150, -10), q(-74, -10), q(-48, -80), q(-16, -156), q(12, -156), q(-18, -80), q(-40, 20), q(-130, 30), q(-220, 80)], 0, HEN[2])
        c.facet(carve([q(-196, 92, 30), q(-150, 46, 40), q(-40, 44, 50), q(24, 84, 40), q(-10, 140, 40), q(-90, 162, 50), q(-170, 142, 10)]), 0, HEN[1])  # the wing, and its feathers laid over the shade
        with c.cut([q(-206, 72, 10), q(-150, 34, 40), q(-44, 32, 50), q(22, 72, 40), q(-14, 126, 40), q(-90, 146, 40), q(-120, 128, 6), q(-160, 128, 10), q(-168, 102, 6)], HEN[0], 1.4 * k):
            for i in range(3):
                c.facet(curve(q(-176 + i * 52, 84 + i * 18, 2), q(-130 + i * 46, 84 + i * 14, 9), q(-70 + i * 34, 66 + i * 10, 2)), 0, HEN[1])
        for i in range(3):
            c.facet([q(-24 + i * 26, -34 + i * 8), q(-12 + i * 26, -36 + i * 8), q(-4 + i * 24, 14), q(-12 + i * 24, 18)], 0, HEN[2])
    c.fresh("hen head")
    with c.cut([q(-6, -138, 6), q(-14, -178, 8), q(8, -166, 4), q(16, -196, 8), q(32, -170, 4), q(50, -190, 8), q(58, -150, 6), q(30, -136, 8)], CORAL[0], 1.4):
        c.facet([q(28, -200), q(70, -200), q(70, -130), q(34, -130)], 0, CORAL[1])
    with c.cut([q(66, -128, 4), q(106, -108, 3), q(66, -98, 4)], YELLOW[0], 1):
        c.facet([q(60, -112), q(110, -110), q(60, -90)], 90, YELLOW[1])
    with c.cut([q(48, -100, 8), q(70, -98, 8), q(68, -62, 12), q(52, -62, 12)], CORAL[0], 1.2):
        pass
    c.blot(*q(40, -122), 9 * k, 9 * k, "#f0c860")
    c.blot(*q(42, -122), 5.4 * k, 5.6 * k, INK)


def rhona_neck(c):
    neck(c, "rhona", SALT)
    c.fresh("rhona collar")
    with c.cut([(392, 742, 14), (480, 800, 60), (580, 734, 14), (606, 780, 16), (498, 858, 60), (372, 790, 16)], YELLOW[0], 1.8):
        c.facet([(500, 720), (640, 720), (640, 880), (506, 880)], 0, YELLOW[1], 130)
        c.facet([(370, 740), (400, 736), (480, 800), (470, 820), (380, 780)], 90, YELLOW[2])


def rhona_head(c, mood="talk", look=0.75, shut=False):
    with c.moved(0, 14, -3, (470, 700), 0.99):
        c.fresh("rhona hairback")
        with c.cut([(352, 560, 20), (300, 584, 30), (244, 560, 30), (216, 470, 50), (222, 350, 60), (272, 240, 70), (380, 176, 60), (520, 160, 70), (630, 210, 60), (684, 310, 50), (684, 420, 30), (656, 450, 10), (640, 400), (480, 400)], GREY[1], 2.4):
            pass
        face(c, "rhona", SALT, "#d0664f", look, mood, GREY[1], 2, 12, shut=shut, iris="#5d7a5c")
        c.fresh("rhona hair")  # cut short in 1961, for the ward, and never discussed again
        with c.cut([(346, 446, 8), (330, 400, 16), (298, 392, 20), (262, 430, 24), (268, 510, 20), (292, 556, 14), (250, 566, 30), (212, 470, 50), (216, 350, 60), (262, 236, 70), (372, 168, 60), (520, 150, 70), (636, 204, 60), (692, 306, 50), (690, 420, 14), (660, 410, 10), (646, 350, 30), (600, 322, 14), (566, 352, 10), (520, 300, 40), (440, 330, 40), (380, 360, 30)], GREY[0], 2.2):
            c.facet([(580, 130), (720, 130), (720, 440), (650, 440), (640, 330), (600, 240)], 0, GREY[1], 190)
            for tri in ([(372, 372), (402, 340), (470, 180), (420, 214)], [(520, 306), (556, 340), (560, 200), (528, 200)], [(262, 440), (282, 400), (330, 300), (290, 320)]):
                c.facet(tri, 0, GREY[1])
            c.facet([(204, 500), (208, 350), (256, 226), (366, 160), (440, 150), (330, 230), (270, 330), (240, 460), (244, 560)], 0, GREY[2])
            c.facet([(440, 320), (470, 306), (520, 196), (486, 190)], 0, GREY[2])
            if c.close:
                c.lift([(566, 130), (600, 240), (640, 330), (650, 440)], GREY[1], -9)
                for ink, a, b, d in ((1, (238, 500), (244, 350), (330, 220)), (1, (298, 384), (316, 280), (396, 184)), (2, (352, 372), (384, 260), (460, 168)), (1, (414, 336), (446, 250), (478, 172)), (1, (498, 300), (524, 232), (520, 168)), (2, (590, 318), (592, 240), (556, 172)), (1, (616, 326), (612, 250), (580, 186)), (1, (256, 556), (228, 450), (250, 300))):
                    stroke(c, GREY[ink], (*a, 1), (*b, 5), (*d, 1), 0.85)
        for x in (304,):
            c.blot(x, 524, 7, 7, YELLOW[2])


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-rhona-2", mood="wry", look=-0.5, turn=-2)
def portrait_rhona(c, mood="talk", look=0.75, turn=0):
    body(c, "rhona", SEA, 1.02, 726)
    rhona_neck(c)
    for x in (508, 552):  # she did it up herself, stitch by stitch
        stroke(c, SEA[3], (x, 846, 2), (x + 4, 920, 5), (x + 2, 990, 3), 0.7)
    c.blot(531, 886, 11, 11, YELLOW[2])
    c.blot(533, 888, 4, 4, YELLOW[1])
    # The watch hangs upside down for everybody but her. It is the only thing she kept from the ward.
    c.fresh("rhona watch")
    with c.cut([(640, 800, 4), (668, 796, 4), (672, 840, 4), (646, 844, 4)], STEEL[0], 1):
        pass
    c.flat(ellipse(662, 872, 37, 37), STEEL[1])
    c.flat(ellipse(660, 870, 33, 33), STEEL[2])
    c.flat(ellipse(660, 870, 26, 26), "#fbf6ea")
    line(c, [(660, 870), (660, 888)], 5, INK)
    line(c, [(660, 870), (676, 860)], 5, CORAL[0])
    with c.moved(0, 0, turn, (470, 780)):
        rhona_head(c, mood, look)
    # An indoor hen
    hen(c, 356, 802, 0.92)
    c.fresh("rhona arm")
    cuffed(c, "rhona", [(40, 990), (170, 940), (300, 896)], SEA, (150, 140, 110))
    c.hand(366, 878, 112, -12, [(-0.33, -10, 0.74), (-0.11, -4, 0.86), (0.12, 2, 0.84), (0.34, 8, 0.68)], SALT, back=True)


RHONA = {
    "": {}, "-cligne": dict(shut=True), "-the": dict(pose="tea"), "-the-2": dict(pose="sip", shut=True), "-parle": dict(pose="tell", mood="talk"), "-parle-2": dict(pose="hands", mood="grin"),
}


def mug(c, x, y, k=1.0):
    c.fresh("rhona mug")
    line(c, [(x + 16 * k, y - 10 * k), (x + 34 * k, y - 8 * k), (x + 32 * k, y + 14 * k), (x + 14 * k, y + 14 * k)], 6 * k, CORAL[1])
    with c.cut([(x - 20 * k, y - 22 * k, 3), (x + 20 * k, y - 22 * k, 3), (x + 17 * k, y + 24 * k, 5), (x - 17 * k, y + 24 * k, 5)], CORAL[0], 1):
        c.facet([(x + 4 * k, y - 30 * k), (x + 26 * k, y - 30 * k), (x + 26 * k, y + 30 * k), (x + 8 * k, y + 30 * k)], 0, CORAL[1])


def rhona(c, pose="rest", mood="smile", shut=False):
    """In her sitting room, in the boots she says are clean."""
    lean = {"tell": 5, "hands": -4, "sip": -3}.get(pose, 0)
    for x, back in ((500, True), (408, False)):
        c.fresh("rhona boot" + str(back))
        ink = ("#5b2f38", "#40222d", "#7c4a50", "#2b1820") if back else ("#7f3d43", "#5b2f38", "#a86363", "#2b1820")
        with c.cut([(x - 34, 740, 6), (x + 34, 740, 6), (x + 32, 836, 14), (x + 78, 856, 18), (x + 80, 880, 6), (x - 34, 880, 6)], ink[0], 1.8):
            c.facet([(x + 8, 730), (x + 90, 730), (x + 90, 890), (x + 14, 890)], 0, ink[1])
            c.facet([(x - 40, 868), (x + 90, 868), (x + 90, 890), (x - 40, 890)], 90, ink[3])
    c.fresh("rhona skirt")
    with c.cut([(330, 500, 30), (584, 500, 30), (612, 776, 10), (456, 792, 60), (304, 776, 10)], LODEN[0], 2.2):
        c.facet([(508, 480), (640, 480), (640, 800), (540, 800)], 0, LODEN[1], 160)
        for k in range(5):
            c.facet([(344 + k * 54, 480), (347 + k * 54, 480), (336 + k * 62, 800), (332 + k * 62, 800)], 0, LODEN[2] if k % 2 else YELLOW[1], alpha=0.5)
        for k in range(4):
            c.facet([(290, 560 + k * 62), (630, 560 + k * 62), (630, 564 + k * 62), (290, 564 + k * 62)], 90, LODEN[2], alpha=0.4)
    c.fresh("rhona cardigan")
    with c.cut([(386 + lean, 222, 14), (518 + lean, 222, 14), (594 + lean, 254, 44), (626, 360, 60), (616, 560, 40), (456, 580, 60), (298, 560, 40), (290, 360, 60), (318 + lean, 254, 44)], SEA[0], 2.2):
        c.facet([(520, 200), (680, 200), (680, 600), (556, 600), (548, 420)], 0, SEA[1], 180)
        c.facet([(260, 200), (384, 210), (334, 280), (314, 370), (316, 600), (260, 600)], 0, SEA[2])
        with c.cut([(426 + lean, 210), (484 + lean, 210), (494, 380), (498, 600), (430, 600), (424, 380)], YELLOW[0], 1.2):
            c.facet([(474, 200), (520, 200), (520, 600), (482, 600)], 0, YELLOW[1])
        for y in (330, 390, 450, 510):
            c.blot(414, y, 6, 6, YELLOW[2])
    with c.small((478, 784), (456 + lean, 226), 0.282, {"tell": 4, "hands": -4, "sip": -7}.get(pose, 0), bold=1.5):
        rhona_neck(c)
        rhona_head(c, mood, 0.4, shut)
    grip = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    near, far, elbows = (470, 470, 46, 8), (456, 452, 44, 172), ((294, 408), (626, 408))
    if pose == "tea":
        near, far = (440, 408, 44, -20), (500, 412, 42, 196)
    elif pose == "sip":
        near, far, elbows = (470, 262, 44, -40), (500, 456, 42, 186), ((330, 420), (626, 412))
    elif pose == "tell":
        far, elbows = (742, 288, 50, -44), (elbows[0], (662, 392))
    elif pose == "hands":  # show me yours
        near, far, elbows = (590, 420, 48, -4), (704, 404, 46, -8), ((330, 430), (640, 416))
    if pose == "tea":
        mug(c, 470, 382, 1.15)
    open_far = pose in ("tell", "hands")
    knit_arm(c, [(554 + lean, 277), elbows[1], wrist(far)], "rhona far arm", (SEA[1], SEA[3], SEA[0], SEA[3]), (92, 86, 64), SEA[3])
    c.facet([(518 + lean, 292), (527 + lean, 292), (527 + lean, 312), (518 + lean, 312)], 0, STEEL[0])  # the watch
    c.flat(ellipse(523 + lean, 322, 12, 12), STEEL[1])
    c.flat(ellipse(522 + lean, 321, 8, 8), "#fbf6ea")
    c.fresh("rhona hands")
    c.hand(*far, OPEN if open_far else grip, SALT, back=not open_far, **(dict(thumb=(-0.1, -0.3, -72, 0.6)) if open_far else {}))
    if pose == "sip":
        mug(c, 492, 246, 0.95)
    c.hand(*near, OPEN if pose == "hands" else grip, SALT, back=pose != "hands", **(dict(thumb=(-0.1, -0.3, -72, 0.6)) if pose == "hands" else {}))
    knit_arm(c, [(358 + lean, 272), elbows[0], wrist(near)], "rhona near arm", SEA, (94, 88, 66), SEA[1])


for suffix, how in RHONA.items():
    drawing(900, 900, 512, name="rhona" + suffix, crop=(140, 0, 860, 900), **how)(rhona)


# ---------- Doctor Fraser: she caught cold in 94 and has not been out since ----------
def fraser(c, pose="rest"):
    """A whole hen, feet at 800. At home she sits, stands up, and looks for crumbs."""
    if pose in ("sit", "sleep"):
        with c.moved(0, 172, 0, (450, 500), 1):
            hen(c, 470, 420, 1.0)
            if pose == "sleep":
                c.facet([(494, 296), (532, 290), (532, 299), (494, 305)], 90, HEN[1])
        return
    for x, back in ((470, True), (400, False)):
        ink = YELLOW[1] if back else YELLOW[0]
        line(c, [(x, 600), (x + 6, 700), (x - 2, 786)], 15, ink)
        for dx in (-34, 14, 46):
            line(c, [(x - 2, 780), (x + dx, 798)], 11, ink)
    if pose.startswith("peck"):
        with c.moved(30, 60, 52 if pose == "peck" else 60, (420, 560), 1):
            hen(c, 470, 420, 0.94)
    else:
        with c.moved(0, 0, {"look": -7}.get(pose, 0), (420, 560), 1):
            hen(c, 470, 420, 0.94)


for name, how in {"": "rest", "-assise": "sit", "-dort": "sleep", "-regarde": "look", "-picore": "peck", "-picore-2": "peck2"}.items():
    drawing(900, 900, 360, name="poule" + name, crop=(90, 60, 760, 810), pose=how)(fraser)


def shuttle(c, at):
    """With today's thread on it."""
    c.fresh("murdo shuttle")
    with c.cut([at(-190, 0, 8), at(-120, -40, 30), at(120, -40, 30), at(190, 0, 8), at(120, 40, 30), at(-120, 40, 30)], SAND[0], 1.8):
        c.facet([at(-200, 8), at(200, 8), at(200, 60), at(-200, 60)], 70, SAND[1])
        c.facet([at(-180, -4), at(-116, -36), at(116, -36), at(150, -20), at(-100, -20)], 90, SAND[2])
        with c.cut([at(-92, -22, 8), at(92, -22, 8), at(92, 22, 8), at(-92, 22, 8)], SOOT[0], 1):
            with c.cut([at(-80, -16, 10), at(70, -16, 10), at(70, 16, 10), at(-80, 16, 10)], CORAL[0], 1):
                for k in range(9):
                    c.facet([at(-74 + k * 17, -20), at(-68 + k * 17, -20), at(-76 + k * 17, 20), at(-82 + k * 17, 20)], 0, CORAL[1])


# ---------- Murdo: he pedals all day and has not left the shed ----------
def murdo_neck(c):
    c.fresh("murdo neck")  # there is a lot of it
    with c.cut([(412, 600), (552, 620), (560, 800, 20), (500, 870, 30), (404, 810, 20)], FRECKLED[1], 2):
        c.facet([(396, 590), (468, 640), (456, 810), (476, 880), (396, 880)], 180, FRECKLED[0], 90)
        c.facet([(500, 700), (512, 700), (520, 790), (508, 850), (498, 850), (508, 790)], 0, FRECKLED[3], 60, 0.4)
        if c.close:
            under_chin(c, FRECKLED, 412, 552)
            stroke(c, FRECKLED[1], (446, 740, 1), (462, 790, 6), (482, 840, 2))
    for pts in ([(386, 768, 8), (410, 762, 8), (500, 872, 4), (446, 916, 6), (380, 826, 20)], [(556, 758, 8), (580, 764, 8), (596, 826, 20), (556, 906, 6), (500, 872, 4)]):
        with c.cut(pts, LINEN[0], 1.6):
            c.facet([(530, 730), (640, 730), (640, 930), (540, 930)], 0, LINEN[1], 90)


def foam(c, x, y):
    c.flat(ellipse(x + 5, y + 4, 45, 56), "#a34a1f")
    c.flat(ellipse(x, y, 38, 48), "#d9743a")
    c.facet([(x - 27, y - 22), (x - 7, y - 42), (x + 15, y - 38), (x - 11, y - 10), (x - 21, y + 26)], 0, "#f2a869", alpha=0.8)
    c.flat(ellipse(x + 1, y + 2, 15, 19), SOOT[0])


def murdo_head(c, mood="grin", look=0.4, shut=False, down=False, music=True):
    """music: the headphones are on his ears. Otherwise they hang round his neck, and still play."""
    with c.moved(4, 4, 4, (470, 700), 0.84, 1.03):
        if music:  # the other one, on the ear that does not show
            c.flat(ellipse(662, 440, 26, 50), "#a34a1f")
        c.fresh("murdo hairback")
        with c.cut([(340, 520, 14), (292, 520, 14), (262, 430, 30), (262, 330, 50), (330, 240, 60), (460, 196, 60), (590, 210, 60), (660, 300, 40), (664, 390, 10), (480, 400)], GREY[1], 2.4):
            pass
        face(c, "murdo", FRECKLED, "#cf6650", look, mood, "#7a6660", 2, 10, 1.06, shut=shut, down=down, iris="#5f7f94")
        c.fresh("murdo stubble")
        c.facet([(390, 600), (440, 640), (500, 664), (560, 660), (604, 620), (590, 676), (548, 700), (490, 698), (412, 650)], 90, "#9a7a72", 70, 0.5)
        c.fresh("murdo hair")  # it stands up where the band has been
        with c.cut([(342, 440, 6), (326, 398, 14), (300, 392, 14), (270, 420, 20), (262, 330, 50), (320, 236, 40), (372, 196, 6), (392, 176, 8), (430, 184, 6), (470, 156, 8), (508, 178, 8), (560, 168, 8), (588, 196, 14), (650, 270, 40), (662, 372, 8), (636, 360, 14), (606, 306, 30), (540, 296, 30), (470, 330, 40), (400, 340, 30), (366, 390, 30)], "#a88f7c", 2.2):
            c.facet([(560, 150), (700, 150), (700, 400), (640, 400), (620, 300)], 0, "#7a6660", 150)
            for tri in ([(470, 326), (500, 310), (500, 190), (470, 200)], [(380, 372), (404, 346), (420, 220), (384, 260)]):
                c.facet(tri, 0, "#7a6660")
            c.facet([(256, 420), (258, 324), (314, 230), (380, 190), (340, 260), (300, 340), (290, 400)], 0, "#cdb8a2")
            if c.close:
                c.lift([(560, 150), (620, 300), (640, 400)], "#7a6660", -9)
                for ink, a, b, d in (("#8f7867", (352, 420), (350, 320), (400, 210)), ("#8f7867", (410, 336), (432, 270), (452, 190)), ("#cdb8a2", (440, 330), (462, 260), (470, 180)), ("#7a6660", (532, 292), (536, 240), (520, 180)), ("#cdb8a2", (580, 294), (574, 236), (548, 184)), ("#a88f7c", (282, 400), (286, 320), (350, 222)), ("#7a6660", (616, 310), (606, 250), (580, 200))):
                    stroke(c, ink, (*a, 1), (*b, 5), (*d, 1), 0.85)
        if music:
            c.fresh("murdo headphones")  # of the kind that comes free with the player, with orange foam
            c.facet([(374, 198), (392, 178), (480, 160), (560, 172), (566, 190), (500, 188)], 0, "#a88f7c")  # the band holds it down
            line(c, [(296, 430), (264, 332), (314, 232), (390, 174), (480, 154), (572, 168), (640, 238), (672, 320), (666, 396)], 15, SOOT[0])
            line(c, [(293, 420), (265, 334), (315, 236), (390, 178), (440, 166)], 5, STEEL[1])
            foam(c, 297, 462)
    if not music:
        c.fresh("murdo headphones")
        line(c, [(396, 800), (350, 744), (372, 700), (420, 700)], 15, SOOT[0])
        foam(c, 420, 842)
        foam(c, 580, 830)


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-murdo-2", mood="wry", look=-0.2)
def portrait_murdo(c, mood="grin", look=0.4):
    body(c, "murdo", LINEN, 0.88, 742)
    c.fresh("murdo waistcoat")
    with c.cut([(264, 990), (272, 870, 40), (318, 780, 30), (380, 750, 10), (414, 860, 40), (490, 960, 20), (570, 860, 40), (590, 744, 10), (664, 780, 30), (706, 880, 40), (714, 990)], HEATHER[0], 2.4):
        c.facet([(600, 700), (800, 700), (800, 1000), (630, 1000), (630, 850)], 0, HEATHER[1], 220)
        c.facet([(240, 1000), (256, 840), (320, 760), (340, 770), (306, 860), (300, 1000)], 0, HEATHER[2])
        for k in range(9):  # a check he wove himself, so it meets at the seams
            c.facet([(216 + k * 66, 700), (222 + k * 66, 700), (222 + k * 66, 1000), (216 + k * 66, 1000)], 0, YELLOW[0] if k % 2 else TEAL[2], alpha=0.65)
            c.facet([(200, 760 + k * 44), (800, 760 + k * 44), (800, 765 + k * 44), (200, 765 + k * 44)], 90, YELLOW[0] if k % 2 else TEAL[2], alpha=0.5)
    murdo_neck(c)
    murdo_head(c, mood, look)
    line(c, [(348, 496), (318, 620), (344, 780), (324, 990)], 6, SOOT[0])
    at = rotated(700, 790, -20)
    shuttle(c, at)
    line(c, [at(80, 0), (840, 828), (862, 910), (846, 990)], 6, CORAL[0])
    c.fresh("murdo hand")
    c.hand(706, 884, 122, -92, [(-0.33, -9, 0.6), (-0.11, -3, 0.72), (0.12, 3, 0.7), (0.34, 10, 0.54)], FRECKLED, thumb=(-0.16, -0.28, -44, 0.64), back=True)
    cuffed(c, "murdo", [(762, 1010), (748, 980), (718, 944)], LINEN, (124, 116, 100))


MURDO = {
    "": dict(turn=0), "-2": dict(turn=90), "-3": dict(turn=180), "-4": dict(turn=270),
    "-face": dict(turn=100, music=False), "-cligne": dict(turn=100, music=False, shut=True), "-parle": dict(turn=100, music=False, pose="tell", mood="talk"), "-parle-2": dict(turn=100, music=False, pose="show", mood="grin"),
}
GREEN = ("#33594a", "#213f38", "#5d8571", "#16292a")  # of the loom


def murdo(c, turn=0, pose="weave", mood="smile", music=True, shut=False):
    """On his bicycle seat, 486 to the metre and the floor at 900. The loom begins at 660."""
    CRANK, HIP = (500, 742), (372, 494)
    c.fresh("murdo seat")
    c.facet([(330, 520), (352, 520), (352, 884), (330, 884)], 0, GREEN[0])
    c.facet([(345, 520), (352, 520), (352, 884), (345, 884)], 0, GREEN[1])
    c.facet([(300, 872), (720, 872), (720, 892), (300, 892)], 90, GREEN[0])
    c.facet([(300, 884), (720, 884), (720, 892), (300, 892)], 90, GREEN[1])
    c.facet([(490, 742), (510, 742), (510, 874), (490, 874)], 0, GREEN[1])

    def leg(back):
        a = math.radians(turn + (180 if back else 0))
        px, py = CRANK[0] + math.cos(a) * 54, CRANK[1] + math.sin(a) * 54
        hx, hy = HIP[0] + (14 if back else 0), HIP[1]
        ax, ay = px - 26, py - 62  # the ankle
        d = math.hypot(ax - hx, ay - hy)
        thigh, shin = 194, 186
        bend = math.acos(max(-1, min(1, (thigh ** 2 + d ** 2 - shin ** 2) / (2 * thigh * d))))
        way = math.atan2(ay - hy, ax - hx) - bend
        kx, ky = hx + math.cos(way) * thigh, hy + math.sin(way) * thigh
        c.fresh("murdo leg" + (" far" if back else ""))
        line(c, [CRANK, (px, py)], 13, STEEL[1] if back else STEEL[0])
        inks = (SLATE[1], SLATE[3], SLATE[0], SLATE[3]) if back else SLATE
        boot = ("#3b4638", "#2a3329", "#5c6b55", "#1d2420") if back else ("#59684f", "#3b4638", "#8a9a78", "#232b24")
        c.facet([(px - 30, py + 1), (px + 32, py + 1), (px + 32, py + 13), (px - 30, py + 13)], 90, SOOT[0])
        with c.cut([(ax - 34, ay + 10, 14), (ax + 30, ay + 6, 14), (px + 34, py - 34, 20), (px + 62, py - 14, 16), (px + 58, py + 2, 6), (px - 50, py + 2, 8), (px - 58, py - 24, 14)], boot[0], 1.8):
            c.facet([(px - 70, py - 12), (px + 80, py - 12), (px + 80, py + 10), (px - 70, py + 10)], 90, boot[1])
        with c.rod([(hx, hy), (kx, ky), (ax, ay)], [104, 88, 66], inks, (60, 60, 8), 2):
            pass
        mx, my = kx + (ax - kx) * 0.42, ky + (ay - ky) * 0.42  # wellingtons, up to here
        with c.rod([(mx, my), (ax, ay + 24)], [80, 66], boot, (2, 30, 8), 1.6):
            pass

    leg(True)
    for r, ink in ((44, STEEL[1]), (37, SOOT[1])):
        c.flat(ellipse(*CRANK, r, r), ink)
    for k in range(5):
        a = math.radians(turn + k * 72)
        line(c, [CRANK, (CRANK[0] + math.cos(a) * 40, CRANK[1] + math.sin(a) * 40)], 8, STEEL[1])
    c.fresh("murdo saddle")
    with c.cut([(262, 506, 16), (300, 494, 20), (430, 506, 8), (432, 520, 8), (340, 546, 20), (272, 538, 14)], SOOT[0], 1.6):
        c.facet([(250, 490), (440, 490), (440, 510), (250, 510)], 90, SOOT[2])
    lean = {"tell": -8, "show": 6}.get(pose, 0 if music else -12)
    tell = pose in ("tell", "show")
    # Far arm, then the back, long and a little bent
    near, far = (668, 446, 46, 14), (690, 434, 42, 14)
    if pose == "tell":
        far = (706, 300, 50, -46)
    elif pose == "show":
        far = (742, 372, 50, 16)
    elif not music:
        near, far = (520, 452, 46, 34), (690, 434, 42, 14)
    grip = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    linen = (LINEN[1], LINEN[3], LINEN[0], LINEN[3])
    knit_arm(c, [(446 + lean, 268), (560 + lean, 392 if not tell else 380), wrist(far)], "murdo far arm", linen, (72, 66, 52), LINEN[3])
    c.fresh("murdo far hand")
    c.hand(*far, OPEN if tell else grip, FRECKLED, back=not tell, **(dict(thumb=(-0.1, -0.3, -72, 0.6)) if tell else {}))
    c.fresh("murdo back")
    with c.cut([(372 + lean, 202, 14), (450 + lean, 208, 14), (486 + lean, 246, 40), (480, 380, 80), (456, 520, 30), (372, 544, 40), (292, 520, 40), (286, 400, 80), (312 + lean, 250, 60)], HEATHER[0], 2.2):
        c.facet([(436, 190), (520, 190), (520, 560), (430, 560), (420, 380)], 0, HEATHER[1], 150)
        c.facet([(260, 190), (360, 200), (326, 280), (318, 400), (330, 550), (260, 550)], 0, HEATHER[2])
        for k in range(7):
            c.facet([(270 + k * 34, 190), (273 + k * 34, 190), (276 + k * 34, 560), (273 + k * 34, 560)], 0, YELLOW[0] if k % 2 else TEAL[2], alpha=0.65)
        for k in range(12):
            c.facet([(260, 216 + k * 28), (520, 222 + k * 28), (520, 225 + k * 28), (260, 219 + k * 28)], 90, YELLOW[0] if k % 2 else TEAL[2], alpha=0.5)
    leg(False)
    with c.small((478, 800), (416 + lean, 226), 0.262, {"tell": -5, "show": 4}.get(pose, 5 if music else -2) + (2 if turn in (90, 270) and music else 0), bold=1.5):
        murdo_neck(c)
        murdo_head(c, mood, 0.4, shut, music, music)
    line(c, [(387 + lean, 146), (366 + lean, 200), (330 + lean, 300), (318, 420), (340, 500)] if music else [(396 + lean, 246), (380 + lean, 330), (340, 430), (342, 500)], 3, SOOT[0])
    c.fresh("murdo player")  # clipped to his belt
    c.facet([(322, 470), (362, 470), (362, 524), (322, 524)], 0, SEA[0])
    c.facet([(329, 477), (355, 477), (355, 499), (329, 499)], 0, "#c9d2cc")
    c.fresh("murdo near hand")
    c.hand(*near, grip, FRECKLED, back=True)
    knit_arm(c, [(362 + lean, 276), (430 + lean, 420) if music or tell else (380 + lean, 420), wrist(near)], "murdo near arm", LINEN, (76, 70, 54), LINEN[1])


for suffix, how in MURDO.items():
    drawing(900, 900, 512, name="murdo" + suffix, crop=(140, 0, 860, 900), **how)(murdo)


def block(c, at):
    """The block, the size of a matchbox, and a raven on it."""
    c.fresh("agnes block")
    with c.cut([at(-88, -72, 4), at(88, -72, 4), at(88, 72, 4), at(-88, 72, 4)], "#c79b62", 1.6):
        c.facet([at(-76, -60), at(76, -60), at(76, 60), at(-76, 60)], 0, SOOT[1])
        c.flat(ellipse(*at(-46, -34), 14, 14), "#f0e2c4")
        for k in range(5):
            c.facet([at(-76, 26 + k * 8), at(76, 20 + k * 8), at(76, 22 + k * 8), at(-76, 29 + k * 8)], 90, "#f0e2c4")
        with c.cut([at(-60, 14, 4), at(-30, -22, 14), at(0, -34, 10), at(20, -26, 2), at(4, -16, 8), at(-6, 10, 14), at(-30, 20, 10)], "#f0e2c4", 0.8):
            c.facet([at(-54, 14), at(-26, -12), at(-8, -18), at(-14, 6)], 0, SOOT[1])


# ---------- Agnes: the whole island, at a scale of one to twenty thousand, in boxwood ----------
def agnes_neck(c):
    c.fresh("agnes neck")
    with c.cut([(424, 600), (544, 620), (550, 800, 20), (492, 850, 30), (416, 806, 20)], PALE[1], 2):
        c.facet([(410, 590), (474, 640), (462, 800), (480, 860), (410, 860)], 180, PALE[0], 90)
        c.facet([(494, 700), (504, 700), (512, 780), (502, 836), (494, 836), (502, 780)], 0, PALE[3], 60, 0.35)
        if c.close:
            under_chin(c, PALE, 424, 544)
    for pts in ([(394, 752, 14), (420, 740, 10), (490, 836, 6), (452, 884, 16), (386, 816, 24)], [(546, 738, 10), (570, 750, 14), (580, 812, 24), (536, 876, 16), (490, 836, 6)]):  # a round collar, ironed
        with c.cut(pts, LINEN[2], 1.6):
            c.facet([(520, 700), (640, 700), (640, 900), (530, 900)], 0, LINEN[1], 90)


def agnes_head(c, mood="calm", look=0.1, shut=False, down=False):
    """She has cheekbones, and has not noticed. Her hair has been white for so long that nobody remembers the other colour."""
    with c.moved(6, 6, -2, (470, 700), 0.84, 1.0):
        c.fresh("agnes knot")
        with c.cut([(232, 420, 30), (190, 440, 40), (176, 510, 40), (204, 570, 40), (260, 570, 30), (286, 510, 20)], CROP[1], 2.2):
            c.facet([(170, 520), (180, 440), (230, 420), (214, 480), (206, 560)], 0, CROP[0])
            c.facet([(230, 440), (242, 440), (232, 560), (220, 560)], 0, SLATE[2], alpha=0.35)
            if c.close:
                stroke(c, CROP[2], (190, 540, 1), (186, 470, 6), (222, 430, 1))
                stroke(c, SLATE[2], (206, 566, 1), (252, 510, 5), (262, 440, 1), 0.4)
        c.fresh("agnes hairback")
        with c.cut([(340, 560, 20), (280, 560, 30), (238, 470, 40), (236, 350, 60), (300, 236, 60), (430, 186, 60), (570, 196, 60), (656, 290, 50), (668, 400, 20), (640, 420), (480, 400)], CROP[1], 2.4):
            pass
        face(c, "agnes", PALE, "#d98a78", look, mood, CROP[1], 1, 2, 0.94, 1.08, blush=0.6, shut=shut, down=down, iris="#6d93a8")
        if not c.close:
            c.facet([(384, 508), (440, 540), (500, 548), (470, 560), (410, 546)], 80, PALE[2], 30, 0.7)  # the light on a cheekbone
        c.fresh("agnes hair")
        with c.cut([(350, 470, 8), (338, 420, 14), (306, 398, 20), (272, 430, 20), (276, 520, 20), (300, 566, 14), (250, 552, 30), (228, 460, 50), (230, 344, 60), (296, 226, 60), (430, 172, 60), (576, 184, 60), (664, 282, 50), (676, 404, 16), (652, 430, 6), (642, 350, 30), (590, 290, 50), (520, 268, 20), (450, 300, 60), (388, 372, 50)], CROP[0], 2):
            c.facet([(570, 160), (700, 160), (700, 440), (640, 440), (630, 320), (590, 230)], 0, CROP[1], 160)
            for strand in (((610, 262, 3), (424, 206, 12), (246, 392, 5)), ((520, 270, 3), (392, 256, 15), (256, 430, 6)), ((424, 322, 3), (346, 326, 13), (268, 460, 5))):  # combed back, in three
                c.facet(curve(*strand), 0, CROP[1])
            c.facet([(222, 470), (224, 340), (290, 220), (420, 166), (500, 168), (360, 226), (280, 320), (252, 440), (258, 540)], 0, CROP[2])
            if c.close:
                c.lift([(560, 150), (590, 230), (630, 320), (640, 440)], CROP[1], -9)
                for ink, a, b, d in ((1, (570, 268), (408, 226), (250, 420)), (2, (560, 262), (416, 212), (270, 380)), (1, (470, 294), (374, 284), (262, 450)), (2, (470, 288), (384, 268), (282, 420)), (1, (396, 350), (336, 348), (274, 470)), (1, (630, 300), (560, 200), (440, 180)), (2, (620, 270), (548, 206), (470, 196))):
                    stroke(c, CROP[ink], (*a, 1), (*b, 5), (*d, 1.5), 0.85)
        for pts, w in (([(352, 440), (334, 520), (350, 600), (338, 650)], (9, 8, 6, 2)), ([(660, 400), (674, 470), (660, 540)], (8, 6, 2)), ([(230, 552), (214, 610), (228, 650)], (8, 6, 2))):  # those that would not stay
            with c.rod(pts, w, (CROP[0], CROP[1], CROP[2]), (1, 20, 1), 0.6):
                pass


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-agnes-2", mood="soft", look=0.5, turn=5, down=True)
def portrait_agnes(c, mood="smile", look=-0.5, turn=0, down=False):
    body(c, "agnes", TEAL, 0.74, 766)
    c.fresh("agnes blouse")
    with c.cut([(412, 780), (566, 776), (600, 990), (400, 990)], LINEN[0], 1.6):
        c.facet([(510, 760), (640, 760), (640, 1000), (520, 1000)], 0, LINEN[1], 120)
        for y in (900, 950):
            c.blot(494, y, 6, 6, LINEN[1])
    c.fresh("agnes cardigan")
    for pts, dark in (([(398, 768, 14), (356, 790, 30), (360, 990), (424, 990), (412, 860, 40)], False), ([(566, 764, 14), (614, 790, 30), (626, 990), (566, 990), (570, 860, 40)], True)):
        with c.cut(pts, TEAL[0], 2):
            c.facet([(330, 750), (388, 760), (378, 1000), (330, 1000)] if not dark else [(592, 740), (660, 740), (660, 1000), (590, 1000)], 0, TEAL[2 if not dark else 1])
    agnes_neck(c)
    # The loupe hangs on a bootlace, where she will not have to ask for it
    line(c, [(414, 800), (426, 880), (462, 930)], 6, SOOT[0])
    line(c, [(556, 796), (530, 880), (488, 930)], 6, SOOT[0])
    c.flat(ellipse(474, 954, 42, 42), "#b08a48")
    c.flat(ellipse(474, 954, 32, 32), "#dfe6dc")
    c.facet([(454, 966), (470, 926), (484, 926), (466, 974)], 0, "#fffdf4", alpha=0.8)
    with c.moved(0, 0, turn, (470, 780)):
        agnes_head(c, mood, look, down=down)
    block(c, rotated(716, 846, 10))
    c.fresh("agnes hand")
    c.hand(756, 924, 102, -100, [(-0.33, -8, 0.52), (-0.11, -3, 0.62), (0.12, 3, 0.6), (0.34, 9, 0.48)], PALE, back=True)
    for x, y in ((720, 868), (746, 860), (774, 862)):  # ink. It has not come off since the spring
        c.blot(x, y - 6, 7, 5, SOOT[0])
    cuffed(c, "agnes", [(806, 1020), (792, 996), (766, 966)], TEAL, (108, 102, 88))


AGNES = {
    "": dict(down=True), "-grave": dict(down=True, k=1), "-grave-2": dict(down=True, k=2), "-leve": {}, "-cligne": dict(shut=True),
    "-parle": dict(pose="tell", mood="talk"), "-parle-2": dict(pose="tell", mood="smile", k=1),
}


def agnes(c, **how):
    with c.moved(about=(450, 0), wide=0.86):  # there is not much of her
        agnes_sits(c, **how)


def agnes_sits(c, pose="work", mood="calm", shut=False, down=False, k=0):
    """Sitting at her bench. The top of the table comes at 456, whatever is below stays behind it."""
    c.fresh("agnes skirt")
    with c.cut([(330, 560, 40), (560, 560, 40), (600, 890, 20), (300, 890, 20)], SLATE[0], 2):
        c.facet([(480, 540), (640, 540), (640, 900), (500, 900)], 0, SLATE[1], 120)
    bow = 14 if down else 0
    c.fresh("agnes jacket")
    with c.cut([(392 + bow, 268, 14), (494 + bow, 268, 14), (552 + bow, 304, 44), (566, 400, 60), (560, 620, 30), (446, 634, 60), (334, 620, 30), (332, 400, 60), (340 + bow, 304, 44)], TEAL[0], 2.2):
        c.facet([(496, 250), (620, 250), (620, 650), (520, 650), (512, 440)], 0, TEAL[1], 150)
        c.facet([(300, 250), (396, 262), (362, 320), (354, 420), (356, 640), (300, 640)], 0, TEAL[2])
        with c.cut([(424 + bow, 262), (470 + bow, 262), (486, 400), (492, 640), (420, 640), (416, 400)], LINEN[0], 1.2):
            c.facet([(462, 250), (520, 250), (520, 650), (468, 650)], 0, LINEN[1])
    with c.small((478, 790), (442 + bow, 278), 0.31, {"tell": -3}.get(pose, 0) + (13 if down else 0) + k, bold=1.35):
        agnes_neck(c)
        agnes_head(c, mood, 0.35, shut, down)
    slim = lambda pts, key, dark=False: knit_arm(c, pts, key, (TEAL[1], TEAL[3], TEAL[0], TEAL[3]) if dark else TEAL, (66, 60, 48), TEAL[1])
    # The block turns on its cushion of sand, the tool hardly moves
    c.fresh("agnes cushion")
    with c.cut([(430, 462, 14), (446, 426, 24), (586, 426, 24), (604, 462, 14), (590, 480, 10), (444, 480, 10)], "#8a5a3c", 1.6):
        c.facet([(530, 410), (630, 410), (630, 490), (540, 490)], 0, "#5c3b33", 60)
    with c.cut([(474, 414 + k * 2, 2), (558, 408 - k * 2, 2), (562, 426 - k * 2, 2), (478, 432 + k * 2, 2)], "#c79b62", 0.8):
        c.facet([(476, 410 + k * 2), (560, 404 - k * 2), (560, 412 - k * 2), (476, 419 + k * 2)], 90, SOOT[1])
    WRAP = [(-0.3, -4, 0.5), (-0.1, 0, 0.6), (0.12, 4, 0.58), (0.32, 8, 0.46)]
    if pose == "tell":
        far, elbow = ((660, 356, 40, -48), (588, 430)) if not k else ((654, 396, 40, -14), (580, 446))
    else:
        far, elbow = (582, 424, 36, 188), (604, 440)
    slim([(520 + bow, 322), elbow, wrist(far)], "agnes far arm", True)
    c.fresh("agnes hands")
    if pose == "tell":
        c.hand(*far, OPEN, PALE, thumb=(-0.1, -0.3, -72, 0.6))
    else:
        c.hand(*far, WRAP, PALE, back=True)
    x, y = 462 + k * 5, 404 + k * 2
    line(c, [(x - 6, y - 4), (x + 54, y + 10)], 5, STEEL[2])
    c.hand(x - 18, y + 4, 36, 12, WRAP, PALE, back=True)
    slim([(371 + bow, 316), (330, 446), (x - 40, y + 2)], "agnes near arm")


for suffix, how in AGNES.items():
    drawing(900, 900, 512, name="agnes" + suffix, crop=(140, 0, 760, 900), **how)(agnes)


# ---------- Donnie: he cooks for sixty in July and for a gull in October ----------
def taco(c, x, y, k=1.0):
    q = lambda u, v, *r: (x + u * k, y + v * k, *[n * k for n in r])
    c.fresh("taco")
    with c.cut([q(-112, 30, 20), q(-96, -40, 40), q(-30, -92, 50), q(50, -88, 50), q(108, -30, 40), q(118, 34, 20)], YELLOW[1], 1.8):
        pass
    for u, v, ink in ((-84, -34, TEAL[2]), (-52, -66, "#7b3f2e"), (-14, -84, TEAL[0]), (22, -90, "#7b3f2e"), (54, -74, CORAL[0]), (84, -44, TEAL[2]), (-30, -62, CORAL[0]), (8, -66, "#5a2d28"), (44, -52, "#7b3f2e")):
        with c.cut([q(u - 24, v + 8, 8), q(u - 10, v - 18, 8), q(u + 18, v - 14, 8), q(u + 24, v + 14, 8), q(u, v + 24, 8)], ink, 1.2):
            pass
    with c.cut([q(-120, 40, 14), q(-108, -20, 40), q(-52, -62, 50), q(24, -62, 50), q(84, -20, 40), q(98, 44, 14)], YELLOW[0], 2):
        c.facet([q(20, -90), q(120, -90), q(120, 60), q(40, 60)], 0, YELLOW[1], 110 * k)
        c.facet([q(-130, 40), q(-116, -24), q(-56, -70), q(-10, -70), q(-70, -20), q(-96, 40)], 0, YELLOW[2])
        for u, v in ((-60, 4), (-20, -26), (10, 14), (44, -8), (-34, 26)):
            c.blot(*q(u, v), 7, 5, YELLOW[1])


def donnie_head(c, mood="calm", look=0.9, shut=False, down=False):
    with c.moved(0, 14, 2, (470, 700), 1.02, 0.98):
        c.fresh("donnie hairback")
        with c.cut([(346, 560, 14), (290, 560, 20), (250, 480, 40), (250, 360, 50), (340, 300), (640, 300), (660, 420, 10), (480, 420)], SOOT[1], 2.2):
            pass
        face(c, "donnie", OLIVE, "#b8604a", look, mood, SOOT[1], 0, 16, 1.08, blush=0.55, shut=shut, down=down, iris="#7a4c2c")
        c.fresh("donnie beard")
        with c.cut([(330, 500, 10), (352, 540, 20), (420, 590, 40), (470, 594, 14), (530, 584, 16), (596, 574, 14), (630, 540, 10), (640, 590, 20), (606, 686, 26), (550, 726, 20), (486, 722, 28), (396, 668, 40), (336, 584, 40)], SOOT[0], 2):
            c.facet([(570, 540), (680, 540), (680, 740), (550, 740), (590, 650)], 0, SOOT[1])
            c.facet([(322, 490), (346, 520), (380, 600), (440, 664), (520, 706), (520, 740), (440, 720), (340, 620)], 0, SOOT[2], alpha=0.55)
            if c.close:  # every hair of it is oiled
                for ink, a, b, d in ((2, (356, 548), (386, 620), (452, 668)), (2, (384, 574), (424, 636), (490, 688)), (1, (340, 540), (372, 640), (470, 706)), (2, (430, 600), (460, 650), (520, 700)), (1, (400, 600), (446, 672), (530, 714)), (0, (606, 590), (606, 640), (580, 690)), (0, (626, 580), (622, 640), (590, 700)), (2, (520, 660), (536, 684), (566, 700))):
                    stroke(c, SOOT[ink], (*a, 1), (*b, 5), (*d, 1), 0.8)
                stroke(c, SOOT[1], (482, 604, 3), (536, 590, 11), (592, 588, 3))  # the moustache leans on it
                if mood == "grin":
                    with c.cut([(470, 600, 4), (530, 612, 30), (602, 586, 4), (590, 632, 20), (552, 658, 20), (506, 652, 24)], "#48222b", 1):
                        c.facet(smooth([(500, 664), (520, 644), (552, 640), (584, 646), (578, 672)]), 90, "#b8574f")
                        c.facet([(460, 590), (530, 604), (610, 576), (604, 608), (534, 632), (474, 618)], 90, "#f3ead9")
                        for x in (498, 520, 545, 570, 588):
                            c.facet([(x, 590), (x + 2, 590), (x + 1, 640), (x - 1, 640)], 0, "#b9a79c", alpha=0.6)
                    stroke(c, "#b8685f", (504, 654, 2), (550, 668, 9), (590, 636, 2), 0.9)
                else:
                    stroke(c, "#8f4a45", (490, 616, 2), (536, 614, 12), (584, 602, 2))
                    stroke(c, "#b8685f", (500, 624, 2), (538, 632, 13), (574, 612, 2))
                    stroke(c, "#3f1d28", (482, 614, 3), (534, 621, 5), (592, 599, 3))
                    stroke(c, SOOT[1], (508, 646, 2), (540, 652, 8), (568, 638, 2))
            else:
                with c.cut([(484, 616, 6), (532, 606, 12), (586, 600, 6), (574, 622, 10), (530, 632, 14)], "#8f4a45", 1):
                    c.facet([(480, 612), (590, 598), (590, 608), (530, 616), (480, 620)], 90, "#5e2832")
        c.fresh("donnie scarf")  # tied at seven, untied when the last plate is dry
        with c.cut([(322, 420, 10), (304, 372, 20), (316, 270, 60), (400, 196, 60), (520, 180, 60), (620, 230, 50), (656, 320, 30), (656, 366, 8), (560, 334, 40), (430, 346, 40)], TEAL[0], 2.4):
            c.facet([(560, 170), (700, 170), (700, 380), (640, 380), (610, 270)], 0, TEAL[1], 160)
            c.facet([(296, 400), (300, 270), (390, 190), (470, 180), (370, 250), (334, 340), (330, 410)], 0, TEAL[2])
            if c.close:  # it pulls towards the knot
                c.lift([(560, 160), (610, 270), (640, 380)], TEAL[1], -9)
                for a, b, d in (((322, 392), (400, 334), (520, 326)), ((318, 372), (380, 290), (500, 268)), ((326, 408), (380, 366), (440, 350))):
                    stroke(c, TEAL[1], (*a, 5), (*b, 5), (*d, 1), 0.8)
            for u, v in ((400, 260), (470, 226), (540, 250), (450, 300), (530, 306), (600, 290), (370, 320)):
                c.blot(u, v, 8, 8, "#efe6d2")
        for pts in ([(316, 372, 6), (268, 350, 14), (214, 372, 6), (246, 392, 6), (300, 398, 6)], [(306, 392, 6), (262, 410, 14), (226, 460, 6), (270, 448, 8), (316, 410, 6)]):
            with c.cut(pts, TEAL[0], 1.6):
                c.facet([(200, 390), (330, 384), (330, 470), (200, 470)], 90, TEAL[1])


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-donnie-2", mood="grin", look=0.1, turn=-4)
def portrait_donnie(c, mood="calm", look=0.9, turn=0):
    body(c, "donnie", BRICK, 1.06, 726)
    c.fresh("donnie apron")
    with c.cut([(330, 990), (352, 846, 16), (610, 842, 16), (634, 990)], "#e3dccb", 2):
        c.facet([(540, 820), (680, 820), (680, 1000), (560, 1000)], 0, "#aaa39b", 130)
        for k in range(6):
            c.facet([(352 + k * 52, 830), (362 + k * 52, 830), (358 + k * 54, 1000), (346 + k * 54, 1000)], 0, SEA[0])
    line(c, [(362, 850), (392, 740)], 17, "#e3dccb")
    line(c, [(602, 846), (590, 736)], 17, "#aaa39b")
    neck(c, "donnie", OLIVE, 396, 576)
    with c.moved(0, 0, turn, (470, 780)):
        donnie_head(c, mood, look)
    taco(c, 726, 800, 1.06)
    c.fresh("donnie hand")
    c.hand(722, 890, 126, -90, [(-0.33, -9, 0.44), (-0.11, -3, 0.52), (0.12, 3, 0.5), (0.34, 10, 0.4)], OLIVE, thumb=(-0.2, -0.3, -50, 0.62), back=True)
    cuffed(c, "donnie", [(780, 1020), (764, 990), (734, 948)], BRICK, (146, 138, 118))


DONNIE = {
    "": {}, "-cligne": dict(shut=True), "-hache": dict(pose="chop"), "-hache-2": dict(pose="chop2"), "-tend": dict(pose="offer"), "-parle": dict(pose="offer", mood="talk"), "-parle-2": dict(pose="tell", mood="grin"),
}


def donnie(c, pose="rest", mood="smile", shut=False):
    """Behind his counter, a board of cabbage in front of him. The hands are at the height of the board."""
    lean = {"offer": 5, "tell": -4}.get(pose, 0)
    chop = pose.startswith("chop")
    trousers(c, "donnie", SLATE, 336, 584)
    c.fresh("donnie shirt")
    with c.cut([(384 + lean, 222, 12), (524 + lean, 222, 12), (606 + lean, 252, 44), (636, 360, 60), (612, 500, 60), (590, 600, 12), (456, 610, 60), (322, 600, 12), (302, 500, 60), (280, 360, 60), (308 + lean, 252, 44)], BRICK[0], 2.2):
        c.facet([(530, 190), (690, 190), (690, 720), (566, 720), (556, 420)], 0, BRICK[1], 180)
        c.facet([(250, 190), (376, 210), (328, 280), (312, 380), (316, 720), (240, 720)], 0, BRICK[2])
    c.fresh("donnie bib")
    with c.cut([(366, 348, 10), (548, 344, 10), (560, 470, 20), (604, 500, 20), (612, 760, 14), (302, 760, 14), (304, 500, 20), (354, 470, 20)], "#e3dccb", 1.8):
        c.facet([(520, 330), (640, 330), (640, 780), (548, 780)], 0, "#aaa39b", 90)
        for k in range(8):
            c.facet([(310 + k * 38, 340), (317 + k * 38, 340), (315 + k * 39, 770), (307 + k * 39, 770)], 0, SEA[0])
    for a, b, ink in (((374, 352), (414 + lean, 226), "#e3dccb"), ((540, 348), (498 + lean, 226), "#aaa39b")):
        line(c, [a, b], 12, ink)
    with c.small((478, 784), (456 + lean, 226), 0.282, {"offer": 5, "tell": -5, "chop": 7, "chop2": 9}.get(pose, 0), bold=1.5):
        neck(c, "donnie", OLIVE, 396, 576)
        donnie_head(c, mood, 0.5, shut, chop)
    rest = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    near, far, elbows = (400, 420, 50, 22), (556, 418, 48, 158), ((286, 396), (650, 392))
    if chop:
        k = -26 if pose == "chop2" else 0
        near, far = (420, 428, 48, 10), (534, 416 + k, 48, 172)
    elif pose == "offer":
        far, elbows = (748, 356, 50, -14), (elbows[0], (650, 398))
    elif pose == "tell":
        far, elbows = (752, 272, 52, -50), (elbows[0], (662, 382))
    if pose == "chop" or pose == "chop2":  # a big knife, and no hurry
        c.fresh("donnie knife")
        x, y = far[0] - 34, far[1] + 8
        c.facet([(x - 86, y - 6), (x + 6, y - 16), (x + 6, y + 14), (x - 70, y + 14)], 90, STEEL[0])
        c.facet([(x - 86, y - 6), (x + 6, y - 16), (x + 6, y - 8), (x - 80, y + 1)], 90, STEEL[2])
    if pose == "offer":
        taco(c, 770, 312, 0.52)
    knit_arm(c, [(566 + lean, 284), elbows[1], wrist(far)], "donnie far arm", (BRICK[1], BRICK[3], BRICK[0], BRICK[3]), (100, 92, 70), BRICK[3])
    c.fresh("donnie hands")
    wide = pose == "tell"
    c.hand(*far, OPEN if wide else rest, OLIVE, back=not wide, **(dict(thumb=(-0.1, -0.3, -72, 0.6)) if wide else {}))
    c.hand(*near, rest, OLIVE, back=True)
    knit_arm(c, [(350 + lean, 272), elbows[0], wrist(near)], "donnie near arm", BRICK, (102, 94, 70), BRICK[1])


for suffix, how in DONNIE.items():
    drawing(900, 900, 512, name="donnie" + suffix, crop=(140, 0, 860, 900), **how)(donnie)


# ---------- What hangs in the café ----------
HAND = None


def chalked(c, text, x, y, size, ink="#ece7da", turn=0):
    import os
    import tempfile
    from fontTools.ttLib import TTFont
    global HAND
    if HAND is None:
        font = TTFont(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../src/fonts/reenie-beanie.woff2"))
        font.flavor = None
        path = os.path.join(tempfile.gettempdir(), "reenie-beanie.ttf")
        font.save(path)
        HAND = skia.Typeface.MakeFromFile(path)
    f = skia.Font(HAND, size)
    c.c.save()
    c.c.rotate(turn, x, y)
    c.c.drawString(text, x - f.measureText(text) / 2, y, f, skia.Paint(AntiAlias=True, Color=skia.Color(*[int(ink[k:k + 2], 16) for k in (1, 3, 5)])))
    c.c.restore()


def gull(c, x, y, k=1.0, ink="#ece7da", chip=True, turn=0):
    """In four strokes: he has been drawn often."""
    at = rotated(x, y, turn)
    q = lambda *pts: [at(u * k, v * k) for u, v in pts]
    line(c, q((-70, 10), (-20, 30), (40, 14), (62, -30), (92, -44), (110, -30)), 6 * k, ink)
    line(c, q((-70, 10), (-10, -22), (44, -30), (62, -30)), 6 * k, ink)
    line(c, q((110, -30), (146, -22), (110, -18)), 6 * k, ink)
    for u in (-6, 16):
        line(c, q((u, 26), (u + 2, 58), (u + 18, 60)), 5 * k, ink)
    c.blot(*at(94 * k, -34 * k), 4 * k, 4 * k, ink)
    if chip:
        c.facet(q((140, -36), (186, -50), (190, -40), (144, -26)), 0, "#e8b84a")


def board(c, lines, extra=None):
    c.fresh("board")
    c.facet([(20, 20), (880, 20), (880, 680), (20, 680)], 0, "#8a6545")
    c.facet([(20, 640), (880, 640), (880, 680), (20, 680)], 90, "#6b4b36")
    c.facet([(50, 50), (850, 50), (850, 646), (50, 646)], 0, "#2f3a3a")
    c.facet([(500, 50), (850, 50), (850, 646), (700, 646)], 0, "#28302f", 200)
    for _ in range(9):  # what was rubbed out
        x, y = c.rng.uniform(120, 700), c.rng.uniform(110, 600)
        c.facet([(x, y), (x + 160, y - 10), (x + 170, y + 22), (x + 6, y + 30)], 0, "#465250", 80, 0.35)
    for text, x, y, size, ink in lines:
        chalked(c, text, x, y, size, ink, c.rng.uniform(-1, 1))
    if extra:
        extra(c)


@drawing(900, 700, 560)
def ardoise_cafe(c):
    board(c, [("today", 450, 134, 74, "#b9c9c2"), ("SOUP", 450, 244, 116, "#ece7da"), ("CHIPS", 450, 352, 116, "#ece7da"), ("SOUP WITH CHIPS", 450, 458, 104, "#ece7da"), ("veggie haggis, please", 450, 574, 82, "#e8b84a")], lambda c: gull(c, 700, 330, 0.9))


@drawing(900, 700, 560)
def ardoise_cafe_2(c):
    def more(c):
        line(c, [(120, 252), (450, 262), (786, 246)], 7, "#e8b84a")
        for a in range(7):
            t = math.radians(200 + a * 23)
            line(c, [(98 + math.cos(t) * 20, 158 + math.sin(t) * 20), (98 + math.cos(t) * 38, 158 + math.sin(t) * 38)], 6, "#e8b84a")
        gull(c, 660, 560, 0.72)
    board(c, [("VEGGIE HAGGIS TACO", 474, 226, 92, "#e8b84a"), ("soup", 360, 352, 92, "#ece7da"), ("chips", 360, 446, 92, "#ece7da"), ("soup with chips", 360, 540, 92, "#ece7da")], more)


@drawing(700, 900, 480)
def affiche_groupe(c):
    """The band, by the hand of the shop next door: a drum, and somebody who counts."""
    c.facet([(40, 40), (660, 30), (664, 868), (36, 872)], 0, "#e8ddc4")
    c.facet([(66, 66), (634, 58), (638, 640), (64, 642)], 0, SEA[0])
    c.facet([(380, 62), (634, 58), (638, 640), (500, 641)], 0, SEA[1], 160)
    c.flat(ellipse(352, 420, 176, 172), "#7f2b32")
    c.flat(ellipse(350, 414, 158, 156), "#efe6d2")
    c.flat(ellipse(350, 414, 158, 156), "#efe6d2")
    gull(c, 322, 420, 1.15, SOOT[0], chip=False)
    for x0, x1 in ((110, 250), (600, 456)):
        line(c, [(x0, 130), (x1, 262)], 17, YELLOW[0])
        c.flat(ellipse(x1, 262, 15, 12), YELLOW[2])
    chalked(c, "LIVE, AND LOUD", 350, 740, 108, SOOT[0])
    chalked(c, "drummer back in April", 350, 826, 76, BRICK[0])


# ---------- Eilidh: she draws the words so that people wear them ----------
@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-eilidh-2", mood="wry", look=-0.4, turn=-3)
def portrait_eilidh(c, mood="smile", look=0.4, turn=0):
    body(c, "eilidh", LODEN, 0.94, 736)
    neck(c, "eilidh", FINE)
    with c.moved(0, 10, -3 + turn, (470, 700), 0.95, 0.98):
        c.fresh("eilidh hairback")
        with c.cut([(356, 690, 6), (300, 704, 10), (232, 676, 10), (222, 520, 40), (240, 380, 40), (340, 320), (640, 320), (676, 460, 20), (676, 600, 10), (640, 640, 6), (600, 640), (480, 420)], STRAW[1], 2.4):
            c.facet([(210, 700), (222, 500), (250, 400), (270, 420), (262, 560), (280, 700)], 0, STRAW[0])
        face(c, "eilidh", FINE, "#db7664", look, mood, STRAW[1], 0, 8, 0.94, 1.12, ear=False, iris="#5e8a80")
        c.fresh("eilidh hair")
        with c.cut([(330, 330, 20), (430, 320, 20), (520, 330, 10), (470, 366, 50), (400, 420, 40), (362, 500, 40), (350, 610, 20), (364, 696, 6), (296, 706, 12), (232, 680, 10), (226, 520, 40), (246, 390, 40)], STRAW[0], 2):
            c.facet([(330, 480), (380, 440), (366, 560), (372, 710), (330, 710), (336, 600)], 0, STRAW[1])
            for tri in ([(262, 420), (280, 400), (272, 560), (286, 700), (270, 700), (252, 560)], [(312, 400), (330, 380), (314, 520), (316, 660), (304, 560)]):
                c.facet(tri, 0, STRAW[1])
            c.facet([(214, 690), (216, 510), (240, 390), (262, 380), (244, 520), (252, 690)], 0, STRAW[2])
            for ink, a, b, d in ((2, (292, 410), (292, 540), (306, 696)), (1, (344, 400), (322, 520), (326, 690)), (2, (380, 370), (344, 460), (346, 600)), (1, (430, 350), (374, 410), (352, 520)), (2, (460, 344), (400, 382), (366, 460)), (1, (240, 430), (236, 560), (250, 690)), (1, (500, 334), (450, 356), (410, 396))):
                stroke(c, STRAW[ink], (*a, 1), (*b, 5), (*d, 1), 0.85)
        with c.cut([(640, 330, 6), (672, 400, 30), (684, 520, 20), (676, 610, 6), (644, 640, 4), (652, 520, 20), (636, 420, 10)], STRAW[1], 1.8):
            pass
        c.fresh("eilidh cap")  # of her own making. The band says something, and she will tell you how it is said
        with c.cut([(270, 330, 20), (286, 220, 60), (380, 132, 70), (500, 112, 70), (610, 156, 60), (668, 260, 50), (670, 330, 10)], CORAL[0], 2.6):
            c.facet([(540, 90), (720, 90), (720, 350), (620, 350), (600, 220)], 0, CORAL[1], 190)
            c.facet([(262, 330), (276, 214), (372, 126), (460, 110), (350, 190), (316, 330)], 0, CORAL[2])
            for x0, x1 in ((420, 452), (500, 512), (580, 566)):
                c.facet([(x0, 340), (x1, 120), (x1 + 6, 120), (x0 + 9, 340)], 0, CORAL[1])
            c.lift([(540, 90), (600, 220), (620, 350)], CORAL[1], -10)
            for x0, x1 in ((340, 398), (380, 424), (460, 482), (540, 540), (622, 588)):
                stroke(c, CORAL[1], (x0, 320, 3), ((x0 * 1.7 + x1) / 2.7, 230, 4), (x1, 130, 1), 0.55)
        with c.cut([(248, 316, 16), (460, 276, 80), (676, 304, 16), (684, 380, 16), (470, 350, 80), (254, 400, 16)], "#efe4cc", 2.2):
            c.facet([(590, 260), (720, 260), (720, 400), (610, 400)], 0, "#b5a99c", 90)
            for k in range(7):
                x = 286 + k * 60
                y = 352 - math.sin(k / 6 * math.pi) * 34
                with c.cut([(x - 17, y, 2), (x, y - 21, 2), (x + 17, y, 2), (x, y + 21, 2)], TEAL[0] if k % 2 else SEA[0], 0.9):
                    pass
                c.blot(x + 30, y - 4, 5, 5, CORAL[0])
    c.fresh("eilidh scarf")
    with c.cut([(330, 742, 30), (420, 720, 30), (500, 752, 30), (590, 712, 30), (668, 756, 30), (664, 836, 30), (510, 884, 60), (340, 836, 30)], YELLOW[0], 2.4):
        c.facet([(540, 700), (700, 700), (700, 900), (530, 900), (570, 800)], 0, YELLOW[1], 170)
        c.facet([(320, 750), (420, 716), (470, 740), (380, 776), (344, 830)], 90, YELLOW[2])
        c.lift([(530, 900), (570, 800), (540, 700)], YELLOW[1], -10)
        for x in range(350, 660, 22):  # moss stitch
            for v in (762, 800, 838):
                c.blot(x + v % 3 * 5, v + math.sin((x - 330) / 340 * math.pi) * 26, 3, 2.4, YELLOW[1])
        for v in (782, 820):
            c.facet(sleeve([(330, v - 6), (500, v + 42), (670, v - 14)], [8, 8, 8], (1, 90, 1)), 90, SEA[0])
    with c.cut([(350, 820, 14), (440, 844, 14), (430, 990), (326, 990)], YELLOW[0], 2.2):
        c.facet([(400, 820), (460, 820), (460, 1000), (396, 1000)], 0, YELLOW[1])
        for v in (892, 926):
            c.facet([(320, v), (450, v + 8), (450, v + 17), (320, v + 9)], 90, SEA[0])
    def brush():
        at = rotated(734, 790, 12)
        c.fresh("eilidh brush")
        with c.cut([at(-9, -150, 2), at(9, -150, 2), at(11, 90, 3), at(-11, 90, 3)], BRICK[0], 1):
            c.facet([at(2, -160), at(20, -160), at(20, 100), at(2, 100)], 0, BRICK[1])
        with c.cut([at(-12, -196, 2), at(12, -196, 2), at(10, -146, 2), at(-10, -146, 2)], STEEL[2], 0.8):
            c.facet([at(2, -200), at(20, -200), at(20, -140), at(2, -140)], 0, STEEL[1])
        with c.cut([at(-14, -194, 6), at(-10, -238, 14), at(6, -272, 3), at(15, -230, 14), at(13, -194, 6)], TEAL[0], 1):
            c.facet([at(2, -280), at(24, -280), at(24, -190), at(4, -190)], 0, TEAL[1])
    c.fresh("eilidh hand")
    fist(c, 742, 828, 112, 12, FINE, held=brush)
    cuffed(c, "eilidh", [(796, 1020), (780, 960), (766, 892)], LODEN, (126, 120, 104))


# ---------- What they hold, on its own ----------
IRONWORK = ("#3a3b46", "#24252e", "#7b7e8a", "#15161c")


def press(c):
    """The hand press, black iron with a brass hat."""
    c.fresh("press")
    for x in (326, 544):
        with c.cut([(x - 22, 596, 6), (x + 22, 596, 6), (x + 44, 636, 10), (x - 44, 636, 10)], IRONWORK[0], 1.6):
            c.facet([(x + 4, 590), (x + 60, 590), (x + 60, 640), (x + 8, 640)], 0, IRONWORK[1])
        with c.cut([(x - 16, 340), (x + 16, 340), (x + 16, 600), (x - 16, 600)], IRONWORK[0], 1.4):
            c.facet([(x + 3, 330), (x + 30, 330), (x + 30, 610), (x + 3, 610)], 0, IRONWORK[1])
            c.facet([(x - 20, 330), (x - 9, 330), (x - 9, 610), (x - 20, 610)], 0, IRONWORK[2])
    with c.cut([(290, 352, 10), (300, 318, 10), (404, 290, 10), (470, 290, 10), (572, 318, 10), (582, 352, 10)], IRONWORK[0], 1.6):
        c.facet([(280, 300), (430, 284), (430, 304), (290, 334)], 90, IRONWORK[2])
        c.facet([(440, 280), (600, 280), (600, 360), (450, 360)], 0, IRONWORK[1])
    with c.cut([(410, 294, 4), (412, 262, 14), (424, 252, 6), (450, 252, 6), (462, 262, 14), (464, 294, 4)], "#c59a42", 1.2):
        c.facet([(442, 240), (480, 240), (480, 300), (444, 300)], 0, "#8c6a30")
        c.facet([(408, 260), (420, 256), (420, 296), (408, 296)], 0, "#f0d48c")
    with c.cut([(412, 350), (460, 350), (460, 430), (412, 430)], IRONWORK[0], 1.2):
        c.facet([(438, 340), (470, 340), (470, 440), (440, 440)], 0, IRONWORK[1])
    with c.cut([(346, 430, 6), (526, 430, 6), (540, 462, 6), (332, 462, 6)], IRONWORK[0], 1.6):
        c.facet([(330, 426), (540, 426), (540, 438), (330, 438)], 90, IRONWORK[2])
    with c.cut([(286, 500, 4), (640, 500, 4), (640, 524, 4), (286, 524, 4)], IRONWORK[1], 1.4):
        c.facet([(280, 496), (650, 496), (650, 505), (280, 505)], 90, IRONWORK[2])
    with c.cut([(550, 492, 3), (606, 372, 4), (640, 384, 4), (590, 500, 3)], "#efe6d0", 1.2):
        c.facet([(584, 440), (610, 390), (624, 396), (600, 446)], 0, SOOT[0])
    line(c, [(420, 392), (330, 420), (262, 396)], 13, IRONWORK[1])
    line(c, [(300, 410), (262, 396)], 13, SAND[0])


def player(c):
    """A cassette player, with the headphones that came with it."""
    c.fresh("player")
    line(c, [(380, 470), (360, 380), (430, 330), (520, 340), (556, 400), (540, 480)], 11, SOOT[0])
    for x, y in ((376, 480), (540, 486)):
        c.flat(ellipse(x, y, 34, 38), "#a34a1f")
        c.flat(ellipse(x - 4, y - 4, 27, 31), "#d9743a")
    line(c, [(386, 512), (400, 552), (440, 560)], 6, SOOT[0])
    with c.cut([(412, 440, 10), (520, 432, 10), (534, 580, 10), (424, 588, 10)], SEA[0], 1.8):
        c.facet([(486, 420), (560, 420), (560, 600), (500, 600)], 0, SEA[1])
        with c.cut([(428, 462, 6), (506, 456, 6), (512, 516, 6), (434, 522, 6)], "#c9d2cc", 1):
            for x in (452, 488):
                c.flat(ellipse(x, 490 - (x - 452) * 0.08, 11, 11), SOOT[0])
        for k in range(3):
            c.facet([(440 + k * 24, 540), (456 + k * 24, 539), (457 + k * 24, 552), (441 + k * 24, 553)], 0, YELLOW[0] if k == 1 else STEEL[2])
def alone(name, half, paint, x=450, y=450):
    """440 a side, like the other objects. half: from the middle of the picture to its edge."""
    drawing(900, 900, 440, name=f"objet-{name}", crop=(x - half, y - half, x + half, y + half))(paint)


# ---------- What waits in the little red houses by the road ----------
def eggbox(c):
    at = rotated(450, 460, -5)
    c.fresh("egg box")
    with c.cut([at(-150, -20, 10), at(150, -20, 10), at(134, 74, 14), at(-134, 74, 14)], "#9a9590", 2):
        c.facet([at(40, -40), at(170, -40), at(170, 90), at(70, 90)], 0, "#77727a", 90)
    for k, (u, v, ink, dark) in enumerate(((-92, -46, "#d9a57c", "#b9805c"), (0, -52, "#efdcc2", "#cfb698"), (92, -46, "#c98f66", "#a56f50"))):
        with c.cut([at(u - 38, v + 22, 34), at(u - 24, v - 40, 34), at(u + 24, v - 40, 34), at(u + 38, v + 22, 34), at(u, v + 52, 34)], ink, 1.4):
            c.facet([at(u + 6, v - 60), at(u + 60, v - 60), at(u + 60, v + 60), at(u + 16, v + 60)], 0, dark, 60)
    with c.cut([at(-154, -14, 8), at(-120, 8, 16), at(-46, -12, 16), at(0, 8, 16), at(46, -12, 16), at(120, 8, 16), at(154, -14, 8), at(136, 76, 14), at(-136, 76, 14)], "#aeaaa4", 1.6):
        c.facet([at(40, -40), at(170, -40), at(170, 90), at(70, 90)], 0, "#8b868a", 90)
    with c.cut([at(-52, 20, 4), at(52, 20, 4), at(52, 56, 4), at(-52, 56, 4)], "#f3ead9", 1):
        for v, u in ((31, 34), (43, 20)):
            line(c, [at(-38, v), at(u, v)], 4, "#6f6268")


def crumbs(c, at, spots, ink):
    for u, v, r in spots:
        c.blot(*at(u, v), r, r * 0.7, ink)


def brownie(c):
    at = rotated(450, 450, -6)
    c.fresh("brownie")
    with c.cut([at(-120, 0, 10), at(20, 46, 10), at(20, 118, 12), at(-118, 66, 12)], "#4a2723", 2):
        c.facet([at(-130, 40), at(30, 90), at(30, 130), at(-130, 80)], 90, "#35191c", 40)
    with c.cut([at(20, 46, 10), at(126, -18, 10), at(122, 50, 12), at(20, 118, 12)], "#35191c", 2):
        pass
    with c.cut([at(-120, 0, 12), at(-10, -62, 14), at(126, -18, 12), at(20, 46, 12)], "#74412f", 2):
        c.facet([at(20, -60), at(130, -30), at(60, 30), at(10, 0)], 30, "#5c3027", 60)
    for a, b in (((-84, -6), (-20, -10)), ((-20, -10), (30, -34)), ((10, 14), (70, -8)), ((-40, 14), (4, 26))):
        line(c, [at(*a), at(*b)], 5, "#9c6243")
    crumbs(c, at, ((-138, 96, 7), (-96, 116, 5), (60, 128, 6), (148, 62, 5)), "#4a2723")


def shortbread(c):
    for k, (x, y, t) in enumerate(((430, 510, -16), (470, 416, 12))):
        at = rotated(x, y, t)
        c.fresh(f"shortbread {k}")
        with c.cut([at(-142, -30, 10), at(142, -30, 10), at(142, 46, 10), at(-142, 46, 10)], "#c08a48", 1.8):
            pass
        with c.cut([at(-142, -46, 10), at(142, -46, 10), at(142, 28, 10), at(-142, 28, 10)], "#e3b877", 1.8):
            c.facet([at(20, -60), at(160, -60), at(160, 40), at(60, 40)], 0, "#cf9f5e", 120)
            for u in range(-110, 120, 44):
                for v in (-24, 6):
                    c.blot(*at(u, v), 6, 5, "#a8743c")
            for u, v in ((-90, -34), (-20, -8), (50, -36), (96, 10), (-60, 16)):
                c.blot(*at(u, v), 3.4, 3, "#fff6df")


def bananabread(c):
    at = rotated(450, 450, -4)
    c.fresh("banana bread")
    with c.cut([at(-100, 110, 14), at(-104, -40, 30), at(-50, -112, 50), at(50, -112, 50), at(104, -40, 30), at(100, 110, 14)], "#7a4a2c", 2):
        with c.cut([at(-82, 94, 12), at(-86, -34, 26), at(-42, -92, 44), at(42, -92, 44), at(86, -34, 26), at(82, 94, 12)], "#d9a761", 1.6):
            c.facet([at(20, -120), at(120, -120), at(120, 120), at(50, 120)], 0, "#bf8a4a", 120)
            for u, v, r in ((-40, -30, 15), (24, -48, 12), (-8, 30, 16), (44, 24, 12), (-50, 56, 10)):
                c.blot(*at(u, v), r, r * 0.8, "#f0d596")
                c.blot(*at(u, v), r * 0.3, r * 0.3, "#7a4a2c")
            for u, v in ((-20, -66), (50, -10), (6, 70), (-62, 14)):
                c.facet([at(u - 14, v), at(u, v - 8), at(u + 14, v), at(u, v + 9)], 30, "#8a5a38")


def flapjack(c):
    at = rotated(450, 450, 5)
    c.fresh("flapjack")
    with c.cut([at(-124, 10, 10), at(16, 52, 10), at(16, 110, 12), at(-122, 66, 12)], "#a8702f", 2):
        pass
    with c.cut([at(16, 52, 10), at(128, -8, 10), at(126, 50, 12), at(16, 110, 12)], "#80522a", 2):
        pass
    with c.cut([at(-124, 10, 12), at(-8, -48, 14), at(128, -8, 12), at(16, 52, 12)], "#d9a03f", 2):
        for k in range(46):  # oats
            u, v = c.rng.uniform(-110, 116), c.rng.uniform(-44, 50)
            t = c.rng.uniform(-0.6, 0.6)
            c.facet([at(u - 11, v - 6 * t), at(u, v - 5), at(u + 11, v + 6 * t), at(u, v + 5)], 40, ("#f0cf86", "#b97f34", "#f7e0a8")[k % 3])
    crumbs(c, at, ((-140, 90, 7), (-70, 116, 6), (150, 58, 6)), "#d9a03f")


def chest(c):
    """For the money. There is a lock on it, and the key is in the lock."""
    c.fresh("chest")
    with c.cut([(318, 452, 6), (582, 440, 6), (576, 566, 6), (326, 574, 6)], "#5b3a30", 2):
        c.facet([(490, 420), (600, 420), (600, 590), (510, 590)], 0, "#40272a", 90)
        for y in (486, 524):
            c.facet([(310, y), (590, y - 10), (590, y - 6), (310, y + 4)], 90, "#40272a")
    with c.cut([(312, 452, 8), (318, 376, 40), (372, 330, 40), (528, 322, 40), (582, 366, 40), (588, 440, 8)], "#7a4d3a", 2):
        c.facet([(490, 300), (620, 300), (620, 460), (520, 460)], 0, "#5b3a30", 90)
        for y in (362, 400):
            c.facet([(300, y), (600, y - 12), (600, y - 8), (300, y + 4)], 90, "#5b3a30")
    for x in (330, 548):
        c.facet([(x, 340 if x < 400 else 334), (x + 24, 332), (x + 24, 572), (x, 574)], 0, YELLOW[0])
        c.facet([(x + 14, 330), (x + 24, 330), (x + 24, 572), (x + 14, 573)], 0, YELLOW[1])
        for y in (380, 430, 490, 548):
            c.blot(x + 9, y, 5, 5, YELLOW[2])
    with c.cut([(430, 428, 4), (472, 426, 4), (468, 484, 14), (434, 485, 14)], YELLOW[0], 1.2):
        c.facet([(452, 420), (480, 420), (480, 490), (454, 490)], 0, YELLOW[1])
    c.blot(451, 456, 6, 9, SOOT[1])
    line(c, [(404, 330), (414, 296), (484, 292), (496, 326)], 11, YELLOW[1])


alone("disquette", 134, lambda c: disk(c, rotated(450, 450, 7)))
alone("navette", 204, lambda c: shuttle(c, rotated(450, 450, -24)))
alone("gravure", 106, lambda c: block(c, rotated(450, 450, -5)))
alone("taco", 136, lambda c: taco(c, 450, 450), y=428)
alone("presse", 200, lambda c: press(c))
alone("baladeur", 150, lambda c: player(c))
alone("oeuf", 176, eggbox)
alone("brownie", 168, brownie)
alone("sable", 168, shortbread, y=460)
alone("banane", 146, bananabread)
alone("avoine", 172, flapjack, y=470)
alone("coffret", 160, chest, y=436)
alone("poule", 226, lambda c: hen(c, 540, 440))


if __name__ == "__main__":
    run(sys.argv[1:])
