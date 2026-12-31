"""Una, Catriona, and Effie at home. uv run -q --with skia-python --with numpy tools/draw/people2.py [part of a name ...]"""
import math
import sys

import skia

import figure
from brush import ellipse
from figure import carve, drawing, rotated, run, sleeve
from people import APRON, BOOTS, CORAL, DOOR, FLAT, FRAME, INDEX, INK, LOOSE, MOSS, OPEN, POWDER, SKIRT, STEEL, WHITE, boot_side, effie_head, eye, shell, stroke, under_chin

figure.DRAWINGS.clear()  # people.py brings its own along, and they are not ours to paint again


def fist(c, x, y, size, turn, inks, held=None, flip=1, thumb=(-0.24, -0.62)):
    """A hand closed round something that stands along its local up. The fingers come over from the right, or from the left with flip=-1. held: paints it, between palm and fingers."""
    at = rotated(x, y, turn)
    q = lambda u, v, *k: at(u * size * flip, v * size, *[n * size for n in k])
    with c.cut([q(-0.06, -0.5, 0.1), q(0.44, -0.5, 0.2), q(0.66, -0.16, 0.2), q(0.62, 0.34, 0.2), q(0.36, 0.52, 0.2), q(-0.06, 0.48, 0.1)], inks[1], size * 0.014):
        c.facet([q(0.1, -0.7), q(0.9, -0.7), q(0.9, 0.0), q(0.3, 0.1)], turn + 90, inks[0], size * 0.8)
    if held:
        held()
    for v, long in ((-0.35, 0.74), (-0.11, 0.82), (0.13, 0.8), (0.36, 0.68)):
        with c.rod([q(0.5, v), q(0.42 - long * 0.5, v - 0.03), q(0.42 - long, v + 0.03)], [size * 0.25, size * 0.25, size * 0.2], inks, (size * 0.08, size * 0.2, size * 0.09), size * 0.012, 0.5):
            pass
    if thumb:
        with c.rod([q(0.36, -0.42), q(0.12, -0.6), q(*thumb)], [size * 0.27, size * 0.26, size * 0.2], inks, (size * 0.08, size * 0.2, size * 0.09), size * 0.012, 0.5):
            pass


# ---------- Una: twenty years of island, and the shelves are for sale too ----------
FAIR = ("#dba386", "#b4796a", "#f4ceb0", "#5f373f")
AUBURN = ("#7c463c", "#502e36", "#a26d5b")
GREYED = "#b5a49c"
PLUM = ("#7e4a63", "#52304a", "#ad7b8e", "#361f33")
PLUM_FAR = ("#714059", "#492a43", "#93627a", "#361f33")
LINEN = ("#d9cfba", "#a79d92", "#f5eddb")
WALE = ("#76604f", "#4c3f3c", "#a18a6f", "#332a2c")
TOOL = ("#3f7672", "#28504f", "#83ada2")


def lids(c, eyes, skin, deep):
    """Looking down at what the hands do: a lid most of the way, and the eye still at work under it. eyes: x, y, width, height."""
    for x, y, w, h in eyes:
        c.facet([(x - w * 1.12, y + 1), (x - w * 0.5, y - h * 1.35), (x + w * 0.5, y - h * 1.35), (x + w * 1.12, y), (x, y + h * 0.2)], 90, skin)
        with c.cut([(x - w * 0.86, y + 1, 2), (x + w * 0.86, y + 1, 2), (x + w * 0.4, y + h * 1.0, 8), (x - w * 0.4, y + h * 1.0, 8)], "#eadcc8", 0.5):
            c.blot(x + w * 0.16, y + h * 0.36, h * 0.8, h * 0.8, INK, rough=0.03)
        c.facet([(x - w * 1.12, y - 1), (x, y - h * 0.16), (x + w * 1.12, y - 1), (x, y + h * 0.42)], 90, deep)


def una_mouth(c, mood):
    c.fresh("una mouth")
    lip = "#7d3a3d"
    if c.close and mood in ("half", "soft"):
        half = mood == "half"  # one end of it finds this funny
        stroke(c, "#b8685f", (486, 616, 2), (536, 606, 11), (586, 598 if half else 607, 2), 0.7)
        stroke(c, "#b8685f", (500, 632, 2), (546, 640 if half else 636, 14), (584, 612 if half else 616, 2), 0.7)
        stroke(c, lip, (474, 624, 3), (538, 626 if half else 620, 7), (602, 586 if half else 611, 3))
        stroke(c, FAIR[1], (508, 662, 2), (544, 669, 8), (574, 656, 2))
        if half:
            stroke(c, "#9a6157", (602, 566, 2), (616, 588, 6), (608, 612, 2))
    elif mood == "half":  # one end of it finds this funny
        c.facet([(474, 622), (528, 620), (580, 602), (598, 584), (602, 594), (588, 612), (532, 632), (476, 630)], 90, lip)
        c.facet([(498, 646), (536, 646), (566, 636), (538, 658)], 90, FAIR[1], alpha=0.8)
        c.facet([(492, 620), (524, 610), (542, 612), (584, 598), (542, 622)], 90, "#b8685f", alpha=0.9)
        c.facet([(604, 562), (612, 566), (616, 590), (606, 610), (606, 588)], 0, "#9a6157")
    elif mood == "soft":
        c.facet([(480, 618), (520, 612), (548, 616), (586, 606), (590, 612), (550, 626), (518, 624), (482, 626)], 90, lip)
        c.facet([(496, 616), (522, 604), (546, 607), (576, 604), (546, 618), (520, 618)], 90, "#b8685f", alpha=0.9)
        c.facet([(502, 642), (536, 644), (566, 634), (536, 656)], 90, FAIR[1], alpha=0.8)
    elif mood == "set":  # a screw that will not come
        c.facet([(486, 612), (534, 616), (584, 602), (588, 610), (536, 628), (488, 622)], 90, lip)
    else:
        shape = [(482, 612, 14), (536, 600, 30), (590, 594, 12), (584, 632, 24), (540, 652, 24), (498, 640, 18)] if mood == "talk" else [(500, 612, 12), (540, 604, 20), (580, 600, 12), (574, 622, 16), (540, 632, 20), (508, 626, 12)]
        with c.cut(shape, "#48222b", 1.3):
            c.facet([(490, 590), (600, 584), (592, 609), (500, 620)], 90, "#eadfca")
            if mood == "talk":
                c.facet([(490, 662), (536, 628), (590, 640), (560, 670)], 90, "#b8574f")


def una_head(c, mood="half", look=0.35, shut=False, down=False):
    """Around (460, 440), chin at 706. Glasses in the hair, where she will look for them last."""
    skin, shade, light, deep = FAIR
    c.fresh("una hairback")
    with c.cut([(350, 590, 20), (296, 604, 20), (226, 590, 4), (210, 500, 50), (208, 360, 70), (250, 240, 70), (340, 176, 60), (480, 150, 70), (604, 184, 60), (668, 280, 50), (680, 390, 30), (664, 470, 5), (640, 420), (480, 400)], AUBURN[1], 2.4):
        pass
    c.fresh("una ear")
    with c.cut([(336, 412, 10), (296, 398, 22), (266, 426, 24), (272, 486, 24), (300, 528, 14), (336, 512, 8)], "#cf9079", 1.8):
        if c.close:
            shell(c, 266, 398, 336, 528, ("#cf9079", shade, light, deep))
        else:
            c.facet([(340, 424), (302, 426), (288, 460), (302, 504), (340, 500)], 180, shade)
    c.blot(303, 520, 7, 7, "#e4ddcf")  # one pair of earrings, the same since Leeds
    c.fresh("una head")
    with c.cut([(316, 330, 20), (420, 270, 40), (560, 262, 50), (634, 320, 30), (640, 376, 16), (630, 410, 14), (648, 462, 26), (632, 566, 30), (596, 668, 26), (548, 706, 18), (488, 702, 28), (404, 652, 40), (344, 572, 40), (322, 470, 30)], skin, 2.2):
        c.facet([(300, 250), (680, 250), (680, 340), (560, 336), (430, 350), (330, 420), (300, 420)], 90, shade)
        c.facet([(592, 320), (690, 320), (690, 720), (548, 720), (590, 640), (606, 560)], 0, shade, 130)
        c.facet([(330, 548), (400, 590), (456, 640), (492, 716), (380, 716), (320, 600)], 250, shade, 120, 0.75)
        c.blush(438, 542, 70, 42, "#c96f5e", 0.75, -6)
    c.fresh("una folds")
    if c.close:
        stroke(c, shade, (506, 558, 2), (476, 590, 7), (472, 630, 2))
    else:
        c.facet([(500, 560), (508, 560), (482, 592), (474, 624), (472, 596)], 180, shade)
    una_mouth(c, mood)
    c.fresh("una eyes")
    if shut:
        c.facet([(436, 440), (466, 451), (498, 438), (466, 461)], 90, deep)
        c.facet([(584, 424), (602, 432), (618, 422), (602, 441)], 90, deep)
    else:
        eye(c, 466, 442, 27, 12.5, look, FAIR, "#66794a")
        eye(c, 602, 426, 15, 10.5, look, FAIR, "#66794a")
        c.close or c.facet([(432, 436), (452, 420), (482, 420), (502, 436), (480, 429), (454, 429)], 90, "#c48c78")  # lids that have read late
        if down:
            lids(c, ((466, 442, 27, 13), (602, 426, 15, 11)), "#c48c78", deep)
        c.facet([(441, 443), (428, 432), (446, 434)], 90, deep)
    if c.close:
        stroke(c, shade, (440, 465, 1), (470, 479, 4), (502, 464, 1))
        for v in (0, 1, 2):
            stroke(c, shade, (426, 438 + v * 9, 4), (410, 432 + v * 15, 4), (390, 420 + v * 26, 1))
    else:
        c.facet([(442, 464), (468, 474), (500, 464), (470, 482)], 90, shade)
        for v in (0, 1):
            c.facet([(424, 440 + v * 10), (422, 444 + v * 11), (390, 430 + v * 32), (393, 427 + v * 32)], 180, shade)
    c.fresh("una nose")
    with c.cut([(538, 404, 8), (566, 400, 8), (586, 440, 14), (604, 470, 14), (642, 536, 14), (620, 564, 12), (558, 562, 12), (532, 538, 12), (548, 470, 30)], "#d29a7e", 1.8):
        c.facet([(566, 390), (670, 500), (670, 580), (600, 580), (614, 544), (588, 484)], 0, "#ad7262")
        c.facet([(536, 396), (558, 396), (580, 460), (612, 536), (586, 540), (556, 476)], 0, light)
        if c.close:
            stroke(c, shade, (562, 534, 2), (552, 550, 6), (566, 562, 2))
    with c.cut([(584, 552, 3), (610, 546, 5), (618, 554, 5), (594, 562, 4)], "#6a333a", 0.7):
        pass
    c.fresh("una brows")
    up = {"half": 14, "talk": 10}.get(mood, 0)  # the far one does the talking
    for pts in ([(404, 402, 3), (440, 377, 14), (496, 384, 10), (516, 398, 3), (476, 395, 18), (440, 389, 14)], [(574, 390 - up, 3), (604, 369 - up * 1.4, 12), (638, 382 - up, 3), (606, 379 - up * 1.3, 14)]):
        with c.cut(pts, AUBURN[1], 1.2):
            pass
    # Cut with the kitchen scissors, tucked behind one ear, and it is going grey without asking her
    c.fresh("una hair")
    with c.cut([(350, 436, 3), (336, 408, 14), (300, 392, 20), (264, 424, 24), (264, 500, 20), (292, 566, 10), (262, 596, 20), (216, 592, 4), (204, 500, 50), (202, 360, 70), (244, 240, 70), (330, 172, 60), (480, 144, 70), (606, 180, 60), (672, 276, 50), (690, 390, 40), (668, 476, 4), (656, 400, 20), (630, 334, 40), (560, 306, 40), (460, 306, 60), (388, 350, 40)], AUBURN[0], 2):
        c.facet([(566, 120), (720, 120), (720, 490), (640, 490), (632, 350), (590, 230)], 0, AUBURN[1], 200)
        c.facet([(350, 450), (372, 360), (450, 292), (560, 292), (660, 380), (660, 330), (570, 262), (450, 262), (350, 330), (320, 400)], 90, AUBURN[1])
        for tri in ([(262, 420), (276, 400), (330, 290), (420, 200), (300, 270)], [(236, 600), (262, 600), (256, 480), (244, 400)]):
            c.facet(tri, 0, AUBURN[1])
        c.facet([(190, 520), (190, 330), (240, 220), (340, 150), (430, 140), (330, 210), (262, 310), (236, 420), (226, 540)], 0, AUBURN[2])
        if c.close:
            c.lift([(530, 120), (590, 230), (632, 350), (640, 490)], AUBURN[1], -9)
            for ink, a, b, d in ((2, (356, 420), (380, 330), (470, 250)), (1, (300, 390), (340, 270), (470, 180)), (2, (270, 420), (300, 270), (420, 176)), (1, (238, 590), (214, 470), (240, 310)), (2, (226, 560), (232, 430), (290, 260)), (1, (270, 590), (252, 500), (262, 420)), (2, (440, 262), (500, 220), (570, 236)), (1, (470, 190), (550, 190), (616, 260)), (2, (640, 330), (672, 390), (668, 460))):
                stroke(c, AUBURN[ink], (*a, 1), (*b, 5), (*d, 1), 0.8)
        for tri in ([(330, 410), (352, 440), (376, 356), (440, 296), (520, 200), (470, 216), (380, 290)], [(280, 396), (300, 390), (340, 300), (430, 200), (404, 206), (316, 290)], [(560, 312), (584, 318), (590, 270), (560, 200), (566, 262)]):  # the grey is winning
            c.facet(tri, 0, GREYED)
    c.fresh("una glasses")
    for x, y, rx, ry in ((448, 226, 56, 30), (578, 220, 42, 28)):
        ring = carve([(x - rx, y - ry * 0.8, 16), (x + rx, y - ry, 16), (x + rx * 0.9, y + ry * 0.7, 26), (x + rx * 0.2, y + ry * 1.1, 40), (x - rx * 0.8, y + ry * 0.8, 26)])
        c.facet(ring, 0, "#a5b4b2", alpha=0.55)
        c.facet([(x - rx * 0.7, y + ry * 0.6), (x - rx * 0.1, y - ry * 0.8), (x + rx * 0.24, y - ry * 0.8), (x - rx * 0.36, y + ry * 0.8)], 0, "#fff8ea", alpha=0.7)
        rim = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=9)
        rim.setColor(skia.ColorSetARGB(255, 58, 38, 48))
        c.c.drawPath(ring, rim)
    c.facet(sleeve([(502, 214), (520, 204), (538, 208)], [9, 9, 9], (2, 14, 2)), 90, "#3a2630")
    c.facet(sleeve([(394, 212), (322, 300), (284, 404)], [9, 9, 7], (2, 60, 2)), 90, "#3a2630")
    # A carpenter's pencil. The shelves went up with it, and they come down with it.
    c.fresh("una pencil")
    with c.rod([(190, 462), (366, 392)], [22, 22], CORAL, (3, 1, 2), 0.8):
        pass
    c.facet([(362, 382), (370, 402), (398, 380)], 0, "#e5cda4")
    c.facet([(386, 380), (390, 387), (400, 379)], 0, INK)


def una_neck(c):
    c.fresh("una neck")
    with c.cut([(404, 610), (560, 640), (570, 780, 20), (506, 850, 30), (400, 790, 20)], FAIR[1], 2):
        c.facet([(390, 590), (462, 640), (456, 800), (480, 860), (390, 860)], 180, FAIR[0], 90)
        c.facet([(500, 690), (512, 690), (500, 780), (508, 850), (494, 850), (490, 780)], 0, FAIR[3], 60, 0.4)


def una_shirt(c):
    c.fresh("una shirt")
    with c.cut([(420, 780), (566, 780), (590, 980), (440, 980)], LINEN[0], 1.6):
        c.facet([(520, 760), (640, 760), (640, 990), (520, 990)], 0, LINEN[1], 130)
        c.facet([(508, 850), (516, 850), (518, 990), (508, 990)], 0, LINEN[1])
    for pts, dark in (([(396, 728, 8), (420, 722, 8), (508, 846, 4), (446, 890, 6), (384, 790, 20)], False), ([(560, 716, 8), (582, 724, 8), (594, 786, 20), (560, 880, 6), (508, 846, 4)], True)):
        with c.cut(pts, LINEN[0], 1.6):
            if dark:
                c.facet([(560, 700), (620, 700), (620, 900), (530, 900)], 0, LINEN[1], 90)
            else:
                c.facet([(380, 700), (404, 716), (402, 790), (452, 900), (380, 900)], 0, LINEN[2])


def una_bust(c):
    """The cardigan, as wide as two of her. She unpicked three others for it."""
    c.fresh("una body")
    with c.cut([(104, 960), (134, 846, 70), (250, 766, 70), (390, 724), (590, 720), (730, 772, 70), (812, 872, 60), (842, 960)], PLUM[0], 3):
        c.facet([(610, 700), (880, 700), (880, 980), (690, 980), (664, 850)], 0, PLUM[1], 330)
        c.lift([(610, 700), (664, 850), (690, 980)], PLUM[1], -11)
        c.facet([(90, 980), (112, 820), (270, 740), (236, 800), (176, 858), (160, 980)], 0, PLUM[2])
        c.lift([(270, 740), (236, 800), (176, 858), (160, 980)], PLUM[2], 8, 2, 0.36)
        for x0, tone in ((262, PLUM[1]), (716, PLUM[3])):  # one cable each side
            for k in range(8):
                y = 744 + k * 30
                c.facet([(x0 - 22, y), (x0 - 12, y - 2), (x0 - 1, y + 20), (x0 - 4, y + 30)], 0, tone)
                c.facet([(x0 + 22, y), (x0 + 12, y - 2), (x0 + 1, y + 20), (x0 + 4, y + 30)], 0, tone)
            for u in (-38, 33):
                c.facet([(x0 + u, 700), (x0 + u + 5, 700), (x0 + u + 5, 980), (x0 + u, 980)], 0, tone, alpha=0.8)
    una_shirt(c)
    c.fresh("una band")
    for pts, dark in (([(392, 706, 16), (338, 740, 30), (336, 830, 60), (396, 960), (404, 990), (486, 990), (440, 880, 50), (402, 790, 30), (408, 722, 10)], False), ([(580, 702, 16), (640, 738, 30), (652, 830, 60), (616, 990), (536, 990), (570, 880, 50), (598, 790, 30), (574, 722, 10)], True)):
        with c.cut(pts, PLUM[0], 2.2):
            if dark:
                c.facet([(612, 690), (690, 690), (690, 1000), (576, 1000), (618, 860)], 0, PLUM[1])
            else:
                c.facet([(320, 700), (376, 700), (358, 750), (358, 830), (420, 1000), (320, 1000)], 0, PLUM[2])
            for k in range(8):
                y = 724 + k * 34
                a, b = ((320, 480) if not dark else (530, 680))
                slope = 16 if not dark else -16
                c.facet([(a, y + slope), (b, y - slope), (b, y - slope + 6), (a, y + slope + 6)], 90, PLUM[1] if not dark else PLUM[3], alpha=0.75)


def screwdriver(c, x, y, turn, k=1.0, spin=0):
    """(x, y): where it is held. The blade is up."""
    at = rotated(x, y, turn)
    q = lambda u, v, *r: at(u * k, v * k, *[n * k for n in r])
    c.fresh("screwdriver")
    with c.cut([q(-7, -196, 1), q(7, -196, 1), q(6, -60, 1), q(-6, -60, 1)], STEEL[0], 0.8 * k):
        c.facet([q(1, -200), q(12, -200), q(12, -50), q(1, -50)], 0, STEEL[1])
        c.facet([q(-10, -206), q(10, -206), q(10, -184), q(-10, -184)], 0, STEEL[2])
    with c.cut([q(-18, -70, 10), q(18, -70, 10), q(23, -20, 20), q(20, 62, 14), q(-20, 62, 14), q(-23, -20, 20)], TOOL[0], 1.4 * k):
        c.facet([q(6, -90), q(40, -90), q(40, 80), q(6, 80)], 0, TOOL[1])
        c.facet([q(-40, -90), q(-11, -90), q(-12, 80), q(-40, 80)], 0, TOOL[2])
        c.facet([q(-4 + spin, -90), q(0 + spin, -90), q(0 + spin, 80), q(-4 + spin, 80)], 0, TOOL[2])


@drawing(900, 900, 700)
def portrait_una(c, soft=False):
    una_bust(c)
    with c.moved(0, 18):
        una_neck(c)
        under_chin(c, FAIR, 404, 562)
    una_shirt_front(c)
    with c.moved(0, 12, 4 if soft else -2, (470, 700)):
        una_head(c, "soft" if soft else "half", -0.9 if soft else 0.3)
    c.fresh("una hand")
    if soft:  # a book she had promised herself not to sell
        with c.cut([(520, 770, 5), (744, 742, 5), (786, 990, 5), (546, 990, 5)], DOOR[0], 2):
            c.facet([(700, 700), (840, 700), (840, 1000), (740, 1000)], 0, DOOR[1])
            c.facet([(500, 760), (544, 760), (572, 1000), (520, 1000)], 0, DOOR[3])
            c.facet([(590, 806), (712, 790), (716, 812), (594, 828)], 90, LINEN[0])
        c.fresh("una reading hand")
        c.hand(700, 868, 128, 188, [(-0.33, 8, 0.82), (-0.11, 3, 0.96), (0.12, -3, 0.98), (0.34, -8, 0.8)], FAIR, back=True)
        cuff = [(820, 1040), (826, 950), (772, 880)]
    else:
        fist(c, 742, 806, 124, 8, FAIR, held=lambda: screwdriver(c, 742 - 8, 800, 8, 1.35))
        cuff = [(800, 990), (782, 930), (770, 872)]
    c.fresh("una cuff")
    with c.woolly(cuff, [140, 132, 112], PLUM, (4, 60, 14), 2.5):
        (x0, y0), (x1, y1) = cuff[-2:]
        at = rotated(x1, y1, math.degrees(math.atan2(y1 - y0, x1 - x0)))
        for k in range(7):
            v = -54 + k * 17
            c.facet([at(-44, v), at(12, v), at(12, v + 5), at(-44, v + 5)], 0, PLUM[1])


def una_shirt_front(c):
    """The collar again, over the neck."""
    c.fresh("una collar")
    for pts, dark in (([(394, 738, 8), (412, 734, 8), (510, 858, 4), (446, 896, 6), (384, 800, 20)], False), ([(566, 730, 8), (584, 734, 8), (594, 796, 20), (564, 890, 6), (510, 858, 4)], True)):
        with c.cut(pts, LINEN[0], 1.6):
            if dark:
                c.facet([(556, 700), (620, 700), (620, 910), (534, 910)], 0, LINEN[1], 90)
            else:
                c.facet([(370, 700), (404, 716), (402, 790), (452, 910), (370, 910)], 0, LINEN[2])


drawing(900, 900, 700, name="portrait-una-2", soft=True)(portrait_una)


def mug(c, x, y, turn=0):
    at = rotated(x, y, turn)
    c.fresh("mug")
    with c.cut([at(-27, -32, 3), at(27, -32, 3), at(25, 30, 8), at(-25, 30, 8)], "#4a6672", 1):
        c.facet([at(9, -50), at(50, -50), at(50, 50), at(9, 50)], turn, "#2e434f")
        c.facet([at(-50, -50), at(-17, -50), at(-17, 50), at(-50, 50)], turn, "#86a1a6")
        c.facet([at(-50, -22), at(50, -22), at(50, -14), at(-50, -14)], turn + 90, "#e4ddcf")
    if turn:
        c.facet([at(-25, -33), at(25, -33), at(20, -26), at(-20, -26)], turn + 90, "#3a2630")


def wrist(hand):
    """Where the sleeve ends, for a hand at (x, y, size, turn)."""
    x, y, size, turn = hand
    return rotated(x, y, turn)(-size * 0.66, 0)


def knit_arm(c, pts, key, inks=PLUM, widths=(88, 84, 66), rib=PLUM[1], fan=True):
    """A sleeve that was measured on somebody larger, with its cuff turned back."""
    c.fresh(key)
    with c.woolly(pts, widths, inks, fan=fan):
        pass
    c.cuff(pts, widths[2], rib)


def una_shoes(c, near=404, far=508):
    for x, back in ((far, True), (near, False)):
        boot_side(c, x, 856, far=back, tall=40)


def wales(c, x, y0, y1, slant, ink, n=8):
    """Corduroy: three or four ribs where the light goes over, not all of them."""
    for k in range(n):
        c.facet([(x + k * 14, y0), (x + k * 14 + 2.6, y0), (x + k * 14 + slant + 2.6, y1), (x + k * 14 + slant, y1)], 0, ink, alpha=0.42)


def una_legs(c):
    una_shoes(c)
    for pts, back in (([(446, 500), (556, 500), (554, 680, 80), (544, 846, 6), (468, 850, 6), (456, 660, 40)], True), ([(346, 500), (470, 500), (456, 660, 40), (440, 850, 6), (360, 846, 6), (348, 680, 80)], False)):
        c.fresh("una trousers")
        with c.cut(pts, WALE[1] if back else WALE[0], 2):
            wales(c, pts[0][0] + 12, 480, 870, 8 if back else 4, WALE[3] if back else WALE[1])
            if back:
                c.facet([(506, 480), (580, 480), (580, 870), (516, 870)], 0, WALE[3], 90)
            else:
                c.facet([(420, 480), (500, 480), (500, 870), (404, 870), (424, 700)], 0, WALE[1], 110)
                c.facet([(330, 480), (366, 480), (368, 700), (376, 870), (330, 870)], 0, WALE[2])


def una_coat(c, lean=0):
    c.fresh("una coat")
    with c.cut([(398 + lean, 208, 12), (502 + lean, 208, 12), (562 + lean, 238, 40), (580, 340, 60), (584, 470, 60), (594, 598, 12), (450, 612, 60), (308, 598, 12), (320, 470, 60), (322, 340, 60), (340 + lean, 238, 40)], PLUM[0], 2.2):
        c.facet([(500, 190), (640, 190), (640, 640), (536, 640), (524, 420)], 0, PLUM[1], 170)
        c.facet([(290, 190), (394, 200), (358, 262), (344, 350), (342, 470), (332, 640), (280, 640)], 0, PLUM[2])
        for x0, tone in ((378, PLUM[1]), (540, PLUM[3])):  # the cables
            for k in range(11):
                y = 262 + k * 19
                c.facet([(x0 - 12, y), (x0 - 6, y - 1), (x0, y + 13), (x0 - 2, y + 19)], 0, tone, alpha=0.8)
                c.facet([(x0 + 12, y), (x0 + 6, y - 1), (x0, y + 13), (x0 + 2, y + 19)], 0, tone, alpha=0.8)
        for x0, x1, tone in ((338, 408, PLUM[1]), (520, 574, PLUM[3])):  # pockets with room for a paperback
            c.facet([(x0, 476), (x1, 476), (x1 + 2, 556), (x0 - 2, 556)], 0, PLUM[0] if x0 < 450 else PLUM[1])
            c.facet([(x0 - 3, 472), (x1 + 3, 472), (x1 + 3, 486), (x0 - 3, 486)], 90, tone)
            c.facet([(x1, 480), (x1 + 4, 480), (x1 + 5, 560), (x1 + 1, 560)], 0, tone)
            c.facet([(x0 - 2, 554), (x1 + 4, 554), (x1 + 4, 559), (x0 - 2, 559)], 90, tone)
        c.facet([(290, 584), (620, 584), (620, 588), (290, 588)], 90, PLUM[3], alpha=0.6)
        for k in range(22):
            x = 306 + k * 13.5
            c.facet([(x, 588), (x + 3, 588), (x + 3, 640), (x, 640)], 0, PLUM[1] if x < 500 else PLUM[3], alpha=0.55)
        # What is under it
        with c.cut([(434 + lean, 200), (480 + lean, 200), (486, 330), (500, 640), (440, 640), (430, 330)], LINEN[0], 1.2):
            c.facet([(468, 190), (520, 190), (520, 650), (476, 650)], 0, LINEN[1])
            c.facet([(459, 190), (462, 190), (466, 500), (463, 500)], 0, LINEN[1])
            for k in range(4):
                c.blot(455, 268 + k * 62, 2.6, 2.6, LINEN[1])
            c.facet([(420, 500), (520, 500), (520, 650), (420, 650)], 90, WALE[0])
            c.facet([(474, 500), (520, 500), (520, 650), (474, 650)], 0, WALE[1])
            c.facet([(420, 496), (520, 496), (520, 510), (420, 510)], 90, WALE[3])
    c.fresh("una facing")
    for pts, dark in (([(418 + lean, 202, 8), (398 + lean, 216, 14), (404, 340, 60), (414, 602, 6), (442, 604, 6), (438, 340, 60), (436 + lean, 214, 8)], False), ([(484 + lean, 202, 8), (506 + lean, 216, 14), (512, 340, 60), (522, 602, 6), (494, 604, 6), (482, 340, 60), (474 + lean, 220, 8)], True)):
        with c.cut(pts, PLUM[1] if dark else PLUM[0], 1.4):
            c.facet([(p[0] + (-7 if not dark else 7), p[1]) for p in pts[:4]] + [(pts[3][0] - 40 if not dark else pts[3][0] + 40, 620), (pts[1][0] - 40 if not dark else pts[1][0] + 40, 200)], 0, PLUM[2] if not dark else PLUM[3])


UNA = {
    "": {}, "-cligne": dict(shut=True), "-bois": dict(pose="sip"), "-parle": dict(pose="tell", mood="talk"), "-parle-2": dict(pose="tell2", mood="less"),
    "-tournevis": dict(pose="tool"), "-tournevis-2": dict(pose="tool2"),
    "-carton": dict(pose="box"), "-carton-2": dict(pose="box2"),
}


def una(c, pose="mug", mood="half", shut=False):
    if pose.startswith("box"):
        return una_packs(c, pose == "box2")
    lean = {"tell": 3, "tell2": -3}.get(pose, 0)
    una_legs(c)
    una_coat(c, lean)
    tilt = {"sip": -7, "tell": 3, "tell2": -3, "tool": 9, "tool2": 13}.get(pose, 0)
    tool = pose.startswith("tool")
    with c.small((470, 780), (454 + lean, 206), 0.28, tilt, bold=1.5):
        una_neck(c)
        una_shirt_front(c)
        una_head(c, "set" if tool else mood, 0.35, shut or pose == "sip", down=tool)
    WRAP = [(-0.3, -6, 0.5), (-0.1, 0, 0.64), (0.12, 4, 0.62), (0.32, 8, 0.48)]
    if pose in ("mug", "sip"):
        if pose == "mug":
            cup, near, far, elbows = (464, 350, 0), (424, 372, 46, -10), (506, 370, 44, 190), ((318, 380), (594, 384))
        else:
            cup, near, far, elbows = (510, 172, -58), (494, 208, 46, -62), (548, 186, 44, 214), ((330, 376), (628, 316))
        knit_arm(c, [(524 + lean, 256), elbows[1], wrist(far)], "una far arm", PLUM_FAR)
        mug(c, *cup)
        c.fresh("una hands")
        c.hand(*far, WRAP, FAIR, back=True)
        c.hand(*near, WRAP, FAIR, back=True)
        knit_arm(c, [(384, 250), elbows[0], wrist(near)], "una near arm")
    elif pose in ("tell", "tell2"):
        far = (734, 270, 50, -52) if pose == "tell" else (748, 358, 50, -6)
        knit_arm(c, [(524 + lean, 256), (626, 356) if pose == "tell" else (618, 376), wrist(far)], "una far arm", PLUM_FAR)
        c.fresh("una hand")
        c.hand(*far, OPEN if pose == "tell" else [(-0.32, -10, 0.64), (-0.1, -3, 0.78), (0.12, 4, 0.76), (0.33, 12, 0.6)], FAIR, thumb=(-0.1, -0.3, -72, 0.6))
        c.fresh("una fist")
        fist(c, 420, 388, 50, 0, FAIR, held=lambda: mug(c, 440, 374), flip=-1, thumb=None)
        knit_arm(c, [(384 + lean, 250), (312, 384), (388, 392)], "una near arm")
    elif tool:  # which end, and whose
        x, y, a = (424, 450, 42) if pose == "tool" else (406, 424, 74)
        tip = rotated(x, y, a)(0, -122)
        far = (tip[0] + 22, tip[1] + 6, 42, 196)
        knit_arm(c, [(524 + lean, 256), (612, 390) if pose == "tool" else (624, 404), wrist(far)], "una far arm", PLUM_FAR)
        c.fresh("una fist")
        fist(c, x, y, 48, a, FAIR, held=lambda: screwdriver(c, x, y, a, 0.72, 0 if pose == "tool" else 13), flip=-1)
        c.fresh("una hand")
        c.hand(*far, [(-0.3, -10, 0.52), (-0.1, 0, 0.6), (0.12, 10, 0.54), (0.32, 22, 0.44)], FAIR, thumb=(0.1, 0.34, 28, 0.6), back=True)
        knit_arm(c, [(384, 250), (316, 394), (x - 32, y + 2 if pose == "tool" else y + 16)], "una near arm")


KRAFT = ("#b7946c", "#86684f", "#d8ba90", "#5e4639")


def una_box(c, x0, x1, taped):
    """Forty kilos of other people's evenings. taped: how far along the top the tape has come."""
    c.fresh("box books")
    inks = ["#3f7672", "#a8534a", "#d9cfba", "#4a6672", "#7e4a63", "#8a7a4c", "#3a2f3c", "#b5a49c", "#5f6f52"]
    x = x0 + 30
    for i in range(12):
        w = 11 + (i * 7) % 9
        if x + w > x1 - 26:
            break
        top = 634 + (i * 5) % 13
        with c.cut([(x, top, 1), (x + w, top, 1), (x + w, 700), (x, 700)], inks[i % 9], 0.7):
            c.facet([(x + w * 0.62, 640), (x + w + 4, 640), (x + w + 4, 710), (x + w * 0.62, 710)], 0, KRAFT[3], alpha=0.5)
        x += w + 1
    c.fresh("box")
    with c.cut([(x0, 688, 3), (x1, 688, 3), (x1 - 5, 888, 4), (x0 + 5, 888, 4)], KRAFT[0], 2):
        c.facet([(x1 - 86, 670), (x1 + 20, 670), (x1 + 20, 900), (x1 - 70, 900)], 0, KRAFT[1], 150)
        c.facet([(x0 - 20, 670), (x0 + 16, 670), (x0 + 20, 900), (x0 - 20, 900)], 0, KRAFT[2])
        for x in (x0 + 96, x0 + 132):  # this way up
            c.facet([(x, 762), (x + 15, 784), (x + 5, 784), (x + 5, 820), (x - 5, 820), (x - 5, 784), (x - 15, 784)], 90, KRAFT[3], alpha=0.75)
    # The flaps do not quite meet
    with c.cut([(x0 - 6, 694, 2), (x0 + 20, 672, 2), (x1 - 20, 672, 2), (x1 + 6, 694, 2)], KRAFT[2], 1.2):
        c.facet([(x1 - 80, 660), (x1 + 20, 660), (x1 + 20, 700), (x1 - 60, 700)], 0, KRAFT[0], 60)
        c.facet([(x0 - 20, 688), (x1 + 20, 688), (x1 + 20, 700), (x0 - 20, 700)], 90, KRAFT[1])
    if taped > x0:
        c.fresh("tape")
        with c.cut([(x0 + 4, 666, 2), (taped, 662, 2), (taped, 679, 2), (x0 + 2, 681, 2)], "#8f6f55", 0.8):
            c.facet([(x0, 660), (taped, 656), (taped, 668), (x0, 671)], 90, "#c7a98a")
        c.facet([(x0 + 2, 676), (x0 + 20, 676), (x0 + 19, 742), (x0 + 13, 738), (x0 + 7, 744), (x0 + 3, 740)], 90, "#8f6f55")


def una_packs(c, pulled):
    """Bent over it, with a roll of tape. pulled: 0 the first strip, 1 the end of it."""
    una_shoes(c)
    for pts, back in (([(412, 524), (560, 664), (506, 846)], True), ([(392, 530), (462, 684), (402, 846)], False)):
        c.fresh("una bent legs")
        with c.rod(pts, [128, 112, 82], (WALE[1], WALE[3], WALE[0]) if back else WALE[:3], (40, 60, 5), 2):
            pass
    roll = 676 + pulled * 74
    far = (roll + 4, 640, 46, 74)
    knit_arm(c, [(604, 352), (672 + pulled * 40, 480), wrist(far)], "una far arm", (PLUM[1], PLUM[3], PLUM[0], PLUM[3]))
    c.fresh("una bent coat")
    with c.cut([(296, 604, 14), (300, 486, 60), (372, 366, 80), (480, 284, 80), (580, 262, 50), (640, 300, 24), (650, 390, 40), (612, 500, 60), (590, 616, 10), (500, 604, 40), (420, 622, 60)], PLUM[0], 2.4):
        c.facet([(660, 300), (700, 640), (440, 640), (450, 560), (540, 440)], 60, PLUM[1], 120)
        c.facet([(280, 640), (280, 470), (360, 340), (480, 260), (600, 240), (600, 286), (490, 312), (396, 390), (336, 490), (328, 640)], 60, PLUM[2])
        c.facet([(338, 500), (424, 520), (420, 536), (334, 516)], 90, PLUM[1])
        c.facet([(420, 522), (425, 522), (410, 592), (405, 592)], 0, PLUM[1])
        c.facet([(332, 572), (408, 588), (407, 593), (331, 577)], 90, PLUM[1])
        c.facet([(280, 594), (600, 594), (600, 599), (280, 599)], 90, PLUM[3], alpha=0.5)
    with c.small((470, 780), (640, 318), 0.28, 46, bold=1.5):
        una_neck(c)
        una_shirt_front(c)
        una_head(c, "set", 0.3, down=True)
    una_box(c, 562, 806, roll)
    c.fresh("una far hand")
    c.hand(*far, [(-0.3, -4, 0.5), (-0.1, 0, 0.6), (0.12, 4, 0.58), (0.32, 8, 0.44)], FAIR, back=True)
    c.fresh("tape roll")
    with c.cut(ellipse(roll + 16, 660, 27, 27), "#a5845f", 1):
        c.facet([(roll + 20, 610), (roll + 50, 610), (roll + 50, 700), (roll + 20, 700)], 0, "#7a5c48")
        c.blot(roll + 16, 660, 13, 13, "#e4ddcf", rough=0.02)
        c.blot(roll + 18, 662, 10, 10, KRAFT[3], rough=0.02)
    near = (604, 656, 48, 34)
    c.fresh("una near hand")
    c.hand(*near, FLAT, FAIR, back=True)
    knit_arm(c, [(548, 350), (520, 506), wrist(near)], "una near arm")


for suffix, how in UNA.items():
    drawing(900, 900, 512, name="una" + suffix, crop=(64, 0, 844, 900), **how)(una)


# ---------- Catriona: 21.40, one light, white, going north ----------
MILK = ("#e3ab8d", "#bf7f6d", "#f8d5b8", "#5d353e")
WILD = ("#40303a", "#281f2c", "#6d525a", "#1c1520")
OAT = ("#cabda3", "#968a83", "#ece2ca", "#6c6163")
GREEN = ("#4c8a4e", "#2f5f41", "#8dbd7c")


def plait(c, pts, size):
    """It was tight this morning. pts: where each lobe sits, from the nape down."""
    c.fresh("plait")
    x, y = pts[-1]
    x0, y0 = pts[-2]
    end = rotated(x, y, math.degrees(math.atan2(y - y0, x - x0)) - 90)
    with c.cut([end(-size * 0.2, 0), end(size * 0.2, 0), end(size * 0.5, size * 0.8, 2), end(size * 0.16, size * 0.74, 3), end(size * 0.1, size * 1.2, 2), end(-size * 0.12, size * 0.8, 3), end(-size * 0.5, size * 0.95, 2)], WILD[0], 1.4):
        c.facet([end(size * 0.02, 0), end(size, 0), end(size, size * 1.3), end(size * 0.06, size * 1.3)], 0, WILD[1])
    for i in range(len(pts) - 1, -1, -1):
        x, y = pts[i]
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        side = 1 if i % 2 else -1
        k = size * (1.0 - 0.05 * i)
        at = rotated(x, y, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])) - 90)
        with c.cut([at(-side * k * 0.42, -k * 0.62, k * 0.2), at(side * k * 0.2, -k * 0.5, k * 0.3), at(side * k * 0.56, 0, k * 0.3), at(side * k * 0.16, k * 0.56, k * 0.2), at(-side * k * 0.3, k * 0.2, k * 0.3)], WILD[0], 1.4):
            c.facet([at(k * 0.1, -k), at(k, -k), at(k, k), at(k * 0.02, k)], 0, WILD[1])
            c.facet([at(-k, -k), at(-k * 0.24, -k), at(-k * 0.3, k), at(-k, k)], 0, WILD[2])
    c.fresh("plait band")
    x, y = pts[-1]
    with c.cut([end(-size * 0.27, -size * 0.02, 4), end(size * 0.27, -size * 0.02, 4), end(size * 0.25, size * 0.24, 4), end(-size * 0.25, size * 0.24, 4)], CORAL[0], 1):
        c.facet([end(size * 0.04, -size), end(size, -size), end(size, size), end(size * 0.04, size)], 0, CORAL[1])


def catriona_mouth(c, x, y, mood, k=1.0):
    c.fresh("catriona mouth")
    q = lambda *pts: [(x + u * (k if u > 0 else 1), y + v, *r) for u, v, *r in pts]
    if mood == "set":
        c.facet(q((-40, 3), (-14, -4), (0, 0), (14, -4), (38, 3), (14, 5), (0, 8), (-14, 5)), 90, "#8a4444")
        c.facet(q((-22, 24), (0, 28), (22, 24), (0, 36)), 90, MILK[1], alpha=0.8)
    elif mood == "o":
        with c.cut(q((-24, -8, 12), (0, -13, 16), (24, -8, 12), (18, 14, 14), (0, 20, 14), (-18, 14, 14)), "#48222b", 1.2):
            c.facet(q((-30, -30), (30, -30), (22, -3), (-22, -3)), 90, "#f2e8d3")
    elif mood == "talk":
        with c.cut(q((-38, -10, 12), (0, -16, 30), (36, -12, 12), (28, 22, 22), (0, 32, 22), (-28, 22, 20)), "#48222b", 1.2):
            c.facet(q((-46, -40), (-8, -40), (-8, 1), (-34, 2)), 90, "#f2e8d3")
            c.facet(q((7, -40), (46, -40), (32, 2), (8, 1)), 90, "#f2e8d3")
            c.facet(q((-34, 34), (0, 12), (34, 34), (0, 50)), 90, "#b8574f")
    else:  # delighted. The tooth went on Sunday, off the pier.
        with c.cut(q((-84, -22, 8), (-40, -8, 60), (0, -4, 60), (40, -8, 60), (82, -24, 8), (56, 36, 40), (0, 62, 40), (-58, 36, 40)), "#48222b", 1.4):
            c.facet(q((-90, -50), (-9, -50), (-9, 20), (-40, 18), (-70, 4)), 90, "#f2e8d3")
            c.facet(q((-44, -20), (-41, -20), (-40, 17), (-43, 17)), 0, "#b9a79c")
            c.facet(q((13, -50), (90, -50), (68, 4), (42, 16), (14, 15)), 90, "#f2e8d3")
            c.facet(q((43, -20), (46, -20), (45, 15), (42, 15)), 0, "#b9a79c")
            c.facet(q((-60, 60), (-20, 32), (24, 32), (60, 60), (0, 90)), 90, "#b8574f")
        for u in (-1, 1):
            c.facet(q((u * 92, -34), (u * 98, -28), (u * 92, -6), (u * 88, -18)), 0, MILK[1])


def catriona_face(c, mood="set", look=0, shut=False, dip=0):
    """Straight at you, around (450, 450), chin at 684. dip: she looks down at something."""
    skin, shade, light, deep = MILK
    glad = mood == "glad"
    c.fresh("catriona hairback")
    with c.cut([(330, 650, 10), (262, 640, 3), (270, 600, 10), (214, 590, 3), (236, 520, 20), (194, 470, 3), (222, 400, 40), (216, 290, 60), (280, 200, 60), (380, 158, 50), (520, 156, 60), (630, 210, 60), (684, 310, 60), (680, 420, 30), (716, 492, 3), (668, 520, 20), (690, 600, 3), (636, 610, 10), (620, 668, 3), (560, 640, 10)], WILD[1], 2.4):
        c.facet([(180, 700), (180, 260), (300, 170), (262, 300), (270, 480), (290, 700)], 0, WILD[0])
    c.fresh("catriona ears")
    with c.cut([(304, 446, 10), (272, 424, 20), (244, 446, 22), (252, 508, 22), (284, 550, 12), (312, 530, 8)], "#d8947c", 1.6):
        if c.close:
            shell(c, 244, 424, 312, 550, ("#d8947c", shade, light, deep))
        else:
            c.facet([(310, 460), (276, 454), (268, 484), (286, 524), (312, 520)], 180, shade)
    c.fresh("catriona head")
    with c.cut([(306, 320, 40), (594, 320, 40), (608, 446, 40), (600, 548, 50), (556, 630, 50), (494, 686, 34), (406, 686, 34), (344, 630, 50), (300, 548, 50), (292, 446, 40)], skin, 2.2):
        c.facet([(280, 300), (620, 300), (620, 400), (520, 384), (400, 392), (280, 420)], 90, shade)
        c.facet([(546, 330), (640, 330), (640, 700), (500, 700), (540, 630), (562, 540)], 0, shade, 130)
        for side, ink in ((-1, "#d9715f"), (1, "#c2604f")):
            c.blush(450 + side * 88, 550, 54, 38, ink, 0.75)
    c.fresh("catriona freckles")
    for x, y in ((362, 520), (384, 508), (404, 524), (378, 536), (424, 514), (478, 512), (498, 524), (520, 508), (536, 522), (514, 538), (396, 550)):
        c.blot(x, y + dip * 0.4, 3.4, 3.2, "#a9604f")
    catriona_mouth(c, 450, 606 + dip * 0.3, mood)
    c.fresh("catriona eyes")
    y = 468 + dip * 0.5
    for side in (-1, 1):
        x = 450 + side * 70
        if shut or dip > 20:
            c.facet([(x - 30, y - 2), (x, y + 10), (x + 30, y - 2), (x, y + 20)], 90, deep)
        else:
            eye(c, x, y, 26, 13 if glad else 16, look, MILK, "#7d5a3a")
            if glad:
                c.facet([(x - 32, y + 12), (x, y + 6), (x + 32, y + 12), (x, y + 22)], 90, skin)
                c.facet([(x - 30, y + 18), (x, y + 13), (x + 30, y + 18), (x, y + 21)], 90, shade)
    c.fresh("catriona nose")
    dy = dip * 0.7
    with c.cut([(436, 462 + dy, 8), (464, 462 + dy, 8), (470, 516 + dy, 14), (488, 542 + dy, 14), (474, 562 + dy, 12), (426, 562 + dy, 12), (412, 542 + dy, 14), (430, 516 + dy, 14)], "#dc9d82", 1.8):
        c.facet([(456, 440 + dy), (520, 440 + dy), (520, 580 + dy), (460, 580 + dy), (468, 536 + dy)], 0, "#bb7a68")
        c.facet([(440, 450 + dy), (455, 450 + dy), (462, 534 + dy), (450, 546 + dy), (432, 540 + dy)], 0, light)
    for x in (434, 466):
        c.blot(x, 558 + dy, 5, 3, "#7a3d41")
    c.fresh("catriona brows")
    lift = 16 if glad else 0
    for side in (-1, 1):
        with c.cut([(450 + side * 30, 432 - lift * 0.6 + dip * 0.4, 3), (450 + side * 40, 414 - lift + dip * 0.4, 8), (450 + side * 92, 408 - lift + dip * 0.4, 12), (450 + side * 114, 426 - lift * 0.5 + dip * 0.4, 3), (450 + side * 88, 424 - lift + dip * 0.4, 14)], WILD[0], 1.2):
            pass
    # Her mother did the parting. Everything since then is the wind.
    c.fresh("catriona hair")
    with c.cut([(306, 470, 3), (300, 420, 14), (284, 470, 4), (262, 440, 14), (244, 500, 3), (222, 400, 50), (214, 300, 60), (270, 206, 60), (350, 164, 40), (340, 132, 3), (404, 152, 30), (470, 146, 50), (540, 120, 3), (536, 158, 20), (630, 206, 60), (688, 310, 60), (684, 420, 40), (652, 516, 3), (640, 440, 14), (612, 480, 3), (600, 420, 20), (572, 380, 20), (560, 412, 3), (530, 364, 30), (500, 396, 3), (476, 350, 20), (438, 330, 20), (420, 392, 3), (396, 362, 20), (370, 416, 3), (346, 380, 20)], WILD[0], 2):
        c.facet([(520, 110), (720, 110), (720, 530), (620, 530), (610, 380), (560, 240)], 0, WILD[1], 220)
        for tri in ([(436, 340), (450, 336), (462, 190), (448, 180)], [(346, 392), (362, 400), (400, 280), (440, 190), (370, 270)], [(520, 366), (536, 372), (530, 280), (480, 190), (510, 270)]):
            c.facet(tri, 0, WILD[3])
        c.facet([(200, 460), (200, 280), (270, 190), (380, 140), (310, 220), (262, 310), (248, 440)], 0, WILD[2])
        c.facet([(300, 400), (312, 404), (340, 300), (410, 200), (320, 280)], 0, WILD[2])
        for ink, a, b, d in ((2, (380, 390), (400, 290), (446, 170)), (3, (330, 400), (350, 290), (420, 170)), (2, (480, 350), (478, 260), (470, 160)), (3, (420, 370), (430, 270), (456, 170)), (2, (560, 390), (546, 280), (490, 170)), (3, (586, 390), (580, 280), (520, 170)), (1, (264, 430), (270, 310), (350, 190)), (3, (240, 470), (236, 350), (280, 240)), (0, (640, 430), (640, 310), (570, 190)), (0, (664, 480), (668, 350), (610, 220))) if c.close else ():
            stroke(c, WILD[ink], (*a, 1), (*b, 5), (*d, 1), 0.8)
    for pts, w in (([(232, 420), (190, 440), (180, 400)], (9, 7, 2)), ([(628, 262), (712, 230), (736, 256)], (9, 7, 2)), ([(420, 156), (430, 116), (466, 96)], (9, 7, 2))):
        with c.rod(pts, w, WILD[:3], (1, 20, 1), 0.6):
            pass


def catriona_head(c, mood="set", look=0.5, shut=False, down=False):
    """Three quarters, to the right: there is something out there. Around (460, 450), chin at 686."""
    skin, shade, light, deep = MILK
    c.fresh("catriona hairback")
    with c.cut([(380, 640, 10), (300, 664, 3), (290, 620, 10), (226, 630, 3), (240, 550, 20), (184, 520, 3), (204, 440, 40), (190, 320, 60), (246, 216, 60), (350, 160, 50), (490, 146, 60), (610, 190, 60), (672, 280, 60), (686, 380, 30), (700, 476, 3), (656, 470, 20), (500, 480)], WILD[1], 2.4):
        c.facet([(170, 680), (170, 260), (280, 170), (236, 300), (244, 480), (262, 680)], 0, WILD[0])
    c.fresh("catriona ears")
    with c.cut([(344, 446, 10), (308, 428, 20), (278, 452, 22), (286, 512, 22), (314, 552, 12), (348, 532, 8)], "#d8947c", 1.6):
        c.facet([(350, 460), (312, 456), (300, 488), (316, 528), (350, 520)], 180, shade)
    c.fresh("catriona head")
    with c.cut([(334, 330, 30), (560, 300, 50), (634, 350, 30), (636, 424, 20), (628, 456, 14), (646, 510, 24), (622, 596, 40), (568, 666, 34), (512, 688, 28), (436, 668, 40), (368, 610, 40), (338, 520, 40)], skin, 2.2):
        c.facet([(300, 290), (660, 290), (660, 390), (540, 378), (430, 390), (320, 430)], 90, shade)
        c.facet([(596, 330), (690, 330), (690, 700), (548, 700), (592, 620), (606, 540)], 0, shade, 120)
        c.blush(442, 552, 66, 40, "#d9715f", 0.75, -6)
    c.fresh("catriona freckles")
    for x, y in ((430, 524), (456, 510), (478, 526), (446, 540), (500, 516), (612, 506), (626, 518), (470, 552)):
        c.blot(x, y, 3.2, 3, "#a9604f")
    catriona_mouth(c, 548, 606, mood, 0.8)
    c.fresh("catriona eyes")
    if shut:
        c.facet([(440, 466), (470, 478), (500, 464), (470, 488)], 90, deep)
        c.facet([(582, 456), (600, 465), (616, 454), (600, 474)], 90, deep)
    else:
        eye(c, 470, 466, 27, 15.5, look, MILK)
        eye(c, 599, 456, 16, 13.5, look, MILK)
        if down:
            lids(c, ((470, 466, 27, 16), (599, 456, 16, 14)), "#d29a80", deep)
    c.fresh("catriona nose")
    with c.cut([(540, 456, 8), (564, 454, 8), (580, 508, 14), (618, 538, 14), (604, 562, 12), (554, 562, 12), (532, 542, 12), (548, 504, 20)], "#dc9d82", 1.8):
        c.facet([(564, 440), (650, 520), (650, 580), (594, 580), (600, 548), (576, 506)], 0, "#bb7a68")
        c.facet([(538, 450), (556, 450), (572, 510), (596, 540), (572, 544), (552, 510)], 0, light)
    c.fresh("catriona brows")
    for pts in ([(418, 430, 3), (446, 410, 10), (500, 414, 10), (520, 428, 3), (490, 428, 16), (446, 426, 14)], [(576, 418, 3), (602, 402, 10), (634, 412, 3), (606, 416, 14)]):
        with c.cut(pts, WILD[0], 1.2):
            pass
    c.fresh("catriona hair")
    with c.cut([(352, 474, 3), (342, 420, 14), (326, 480, 4), (300, 440, 14), (276, 520, 3), (212, 470, 40), (190, 320, 60), (246, 216, 60), (330, 166, 40), (316, 134, 3), (390, 148, 30), (460, 140, 50), (526, 110, 3), (526, 150, 20), (612, 190, 60), (676, 280, 60), (690, 390, 40), (668, 470, 3), (652, 400, 14), (630, 420, 3), (616, 370, 20), (590, 400, 3), (566, 354, 30), (546, 392, 3), (514, 350, 20), (470, 336, 20), (462, 396, 3), (436, 362, 20), (412, 424, 3), (386, 384, 20)], WILD[0], 2):
        c.facet([(536, 100), (720, 100), (720, 490), (640, 490), (632, 370), (584, 240)], 0, WILD[1], 190)
        for tri in ([(474, 344), (490, 342), (494, 190), (478, 180)], [(384, 400), (402, 410), (436, 280), (470, 190), (404, 270)], [(566, 356), (582, 364), (568, 280), (512, 190), (546, 270)]):
            c.facet(tri, 0, WILD[3])
        c.facet([(170, 500), (170, 290), (240, 190), (350, 134), (280, 220), (234, 320), (232, 480)], 0, WILD[2])
        c.facet([(334, 410), (348, 414), (370, 310), (440, 200), (350, 290)], 0, WILD[2])
    for pts, w in (([(204, 420), (164, 446), (150, 408)], (9, 7, 2)), ([(440, 148), (446, 106), (482, 88)], (9, 7, 2))):
        with c.rod(pts, w, WILD[:3], (1, 20, 1), 0.6):
            pass


def band(c, y, x0, x1, bow, k=1.0, inks=("#7e4a63", "#3f7672", "#d9604f")):
    """The one row of pattern she let her aunt keep. bow: how far the middle hangs."""
    c.fresh("band")
    n = max(4, round((x1 - x0) / (44 * k)))
    at = lambda t: (x0 + (x1 - x0) * t, y + bow * (1 - (2 * t - 1) ** 2))
    edge = lambda dy: [(at(i / 10)[0], at(i / 10)[1] + dy) for i in range(11)]
    c.facet(edge(-30 * k) + edge(30 * k)[::-1], 90, inks[0])
    for i in range(n):
        x, v = at((i + 0.5) / n)
        w = (x1 - x0) / n
        c.facet([(x - w * 0.36, v), (x, v - 20 * k), (x + w * 0.36, v), (x, v + 20 * k)], 90, OAT[2])
        c.facet([(x - w * 0.14, v), (x, v - 8 * k), (x + w * 0.14, v), (x, v + 8 * k)], 90, inks[2 if i % 3 == 1 else 1])
    for dy in (-42, 36):
        c.facet(edge(dy * k) + edge((dy + 6) * k)[::-1], 90, inks[1])


@drawing(900, 900, 700)
def portrait_catriona(c, glad=False):
    c.fresh("catriona body")
    with c.cut([(150, 960), (176, 850, 70), (270, 776, 60), (380, 736), (520, 736), (636, 776, 60), (728, 850, 70), (756, 960)], OAT[0], 2.8):
        for r in range(5):  # one plain, one purl
            for x in range(170 + r % 2 * 9, 740, 18):
                c.facet([(x, 744 + r * 17), (x + 4, 750 + r * 17), (x + 8, 744 + r * 17), (x + 4, 755 + r * 17)], 90, OAT[1], alpha=0.55)
        band(c, 862, 130, 780, 16, 1.15)
        c.facet([(560, 700), (800, 700), (800, 980), (640, 980), (610, 850)], 0, "#4e4350", 300, 0.42)
        c.facet([(130, 980), (150, 830), (290, 750), (240, 820), (204, 880), (196, 980)], 0, OAT[2], alpha=0.6)
    c.fresh("catriona neck")
    with c.cut([(392, 640), (510, 640), (520, 780, 20), (450, 806, 30), (384, 780, 20)], MILK[1], 2):
        c.facet([(370, 630), (420, 660), (414, 810), (370, 810)], 180, MILK[0], 80, 0.8)
    with c.cut([(352, 744, 20), (450, 778, 120), (548, 744, 20), (564, 800, 24), (450, 850, 130), (338, 802, 24)], OAT[0], 2):
        c.facet([(470, 700), (600, 700), (600, 880), (490, 880)], 0, OAT[1], 180)
        c.facet([(320, 740), (376, 740), (366, 830), (320, 830)], 0, OAT[2])
        for k in range(11):
            x = 346 + k * 20
            c.facet([(x, 700), (x + 5, 700), (x + 5, 880), (x, 880)], 0, OAT[1 if x < 476 else 3], alpha=0.9)
    under_chin(c, MILK, 392, 512, 668)
    catriona_face(c, "glad" if glad else "set")
    plait(c, [(276, 660), (258, 706), (264, 754), (246, 800), (250, 846)], 58)


drawing(900, 900, 700, name="portrait-catriona-2", glad=True)(portrait_catriona)

TIGHTS = ("#5d4a5c", "#3d3145", "#857082")
SHORTS = ("#6d5243", "#46373a", "#977861")
WELLY = ("#96443f", "#63303a", "#c4786a", "#3c1f2a")
UP = 17  # drawn a little low: the bench is the game's, its seat is at 620 (0.45 m, and 900 units are 1.45 m)


def welly(c, x, y, turn=0, far=False):
    """(x, y): the ankle, hanging. There is room in it for next year."""
    c.fresh("welly")
    at = rotated(x, y, turn)
    ink = (WELLY[1], WELLY[3], WELLY[0], WELLY[3]) if far else WELLY
    c.facet([at(-37, -98), at(37, -98), at(30, -84), at(-30, -84)], 0, WELLY[3])
    with c.cut([at(-39, -94, 4), at(39, -94, 4), at(31, -18, 24), at(66, 6, 16), at(80, 40, 14), at(-37, 40, 8), at(-39, 6, 14), at(-32, -24, 20)], ink[0], 1.6):
        c.facet([at(8, -120), at(90, -120), at(90, 60), at(30, 60), at(6, 14)], turn, ink[1], 110)
        c.facet([at(-70, -120), at(-24, -120), at(-18, -20), at(-26, 10), at(-24, 60), at(-70, 60)], turn, ink[2])
        c.facet([at(-60, -84), at(60, -84), at(60, -77), at(-60, -77)], turn + 90, ink[3], alpha=0.6)
    with c.cut([at(-40, 32, 4), at(82, 32, 5), at(78, 50, 10), at(20, 50, 3), at(14, 45, 3), at(-14, 45, 3), at(-18, 52, 3), at(-36, 52, 6)], "#d9cfbb" if not far else "#a89e96", 1):
        c.facet([at(20, 20), at(100, 20), at(100, 60), at(20, 60)], turn, "#a89e96" if not far else "#80777a")


def catriona_seat(c):
    """The legs go over the edge and do not reach."""
    for hip, knee, foot, turn, far in (((420, 582), (640, 586), (676, 790 + UP), -4, True), ((384, 594), (592, 604), (566, 800 + UP), 14, False)):
        c.fresh("catriona leg")
        ink = (TIGHTS[1], "#2a2333", TIGHTS[0]) if far else TIGHTS
        shin = [knee, ((knee[0] + foot[0]) / 2 + 2, 700), (foot[0], foot[1] - 40)]
        with c.rod([(knee[0] - 6, knee[1] - 4), *shin[1:]], [70, 58, 50], ink, (30, 40, 4), 1.6):
            for k in range(8):
                y = knee[1] + 26 + k * 13
                c.facet([(knee[0] - 50, y), (knee[0] + 50, y + 2), (knee[0] + 50, y + 5), (knee[0] - 50, y + 3)], 90, ink[1], alpha=0.5)
        with c.rod([hip, (knee[0] - 70, (hip[1] + knee[1]) / 2 - 2), knee], [84, 80, 70], ink, (20, 40, 26), 1.6):
            pass
        welly(c, *foot, turn, far)
        c.fresh("catriona shorts")
        ink = (SHORTS[1], "#33282e", SHORTS[0]) if far else SHORTS
        with c.rod([hip, (knee[0] - 90, (hip[1] + knee[1]) / 2 - 2), (knee[0] - 48, knee[1] - 2)], [96, 96, 92], ink, (20, 40, 6), 1.8):
            c.facet([(knee[0] - 62, 500), (knee[0] - 58, 500), (knee[0] - 58, 700), (knee[0] - 62, 700)], 0, ink[1])


def catriona_jumper(c):
    c.fresh("catriona jumper")
    with c.cut([(356, 366, 12), (458, 366, 12), (502, 388, 34), (522, 470, 50), (532, 566, 24), (510, 590, 20), (430, 606, 40), (380, 634, 40), (286, 632, 20), (268, 596, 30), (284, 470, 50), (306, 386, 34)], OAT[0], 2.2):
        band(c, 440, 268, 540, 10, 0.62)
        c.facet([(446, 350), (580, 350), (580, 660), (480, 660), (466, 500)], 0, "#4e4350", 150, 0.42)
        c.facet([(240, 350), (350, 360), (320, 400), (304, 480), (292, 660), (240, 660)], 0, OAT[2], alpha=0.65)
        hem = [(262, 606), (380, 608), (430, 584), (510, 566), (544, 552)]
        c.facet(hem + [(x, y + 4) for x, y in hem[::-1]], 90, OAT[1])
        for k in range(20):
            x = 274 + k * 13.5
            y = 608 if x < 380 else 608 - (x - 380) * 0.36
            c.facet([(x, y), (x + 3, y), (x + 3, y + 40), (x, y + 40)], 0, OAT[1], alpha=0.9)


def notebook(c, x=566, y=562, turn=2):
    """The register. Ruled in columns: hour, light, colour, guess."""
    at = rotated(x, y, turn)
    c.fresh("notebook")
    with c.cut([at(-86, -24, 4), at(86, -24, 4), at(104, 32, 6), at(-104, 32, 6)], "#38505a", 1.4):
        c.facet([at(-120, 22), at(120, 22), at(120, 50), at(-120, 50)], 90, "#22343f")
    for side in (-1, 1):
        with c.cut([at(side * 2, -28, 2), at(side * 80, -28, 3), at(side * 96, 22, 4), at(side * 2, 26, 2)], "#f0e7d2" if side < 0 else "#d9cdb8", 1):
            for k in range(4):
                c.facet([at(side * 10, -16 + k * 10), at(side * 86, -16 + k * 10), at(side * 86, -14 + k * 10), at(side * 10, -14 + k * 10)], 90, "#8b8f98", alpha=0.7)


def pencil(c, x, y, turn, k=1.0):
    """(x, y) is the point."""
    at = rotated(x, y, turn)
    q = lambda u, v: at(u * k, v * k)
    c.fresh("green pencil")
    c.facet([q(0, 0), q(-6, -20), q(6, -20)], 0, "#cda277")
    c.facet([q(0, 2), q(-2.6, -8), q(2.6, -8)], 0, GREEN[1])
    c.facet([q(-6.5, -18), q(6.5, -18), q(6.5, -110), q(-6.5, -110)], 0, GREEN[0])
    c.facet([q(1.5, -18), q(6.5, -18), q(6.5, -110), q(1.5, -110)], 0, GREEN[1])
    c.facet([q(-6.5, -18), q(-3.5, -18), q(-3.5, -110), q(-6.5, -110)], 0, GREEN[2])


def oat_arm(c, pts, key, dark=False):
    knit_arm(c, pts, key, (OAT[0], OAT[1], OAT[2], OAT[3]), (76, 74, 58), OAT[1], False)


def binoculars(c, x, y, k=1.0):
    """Her uncle's, off a trawler. They weigh as much as her head. (x, y): between the two eyepieces, looking off to the right."""
    c.fresh("binoculars")
    q = lambda u, v, *r: (x + u * k, y + v * k, *[n * k for n in r])
    black = ("#3a3844", "#24212d", "#6f7280")
    for u, v, far in ((64, -6, True), (-64, 4, False)):
        ink = (black[1], "#191722", black[0]) if far else black
        with c.cut([q(u - 30, v - 26, 6), q(u + 6, v - 30, 6), q(u + 34, v - 58, 16), q(u + 92, v - 62, 10), q(u + 92, v + 58, 10), q(u + 34, v + 52, 16), q(u + 6, v + 28, 6), q(u - 30, v + 24, 6)], ink[0], 1.6 * k):
            c.facet([q(u - 60, v + 8), q(u + 120, v + 14), q(u + 120, v + 90), q(u - 60, v + 90)], 90, ink[1])
            c.facet([q(u - 60, v - 80), q(u + 120, v - 80), q(u + 120, v - 44), q(u + 36, v - 40), q(u + 6, v - 16), q(u - 60, v - 14)], 90, ink[2])
        with c.cut(ellipse(*q(u + 92, v - 2), 47 * k, 61 * k), ink[2], 1.4 * k):
            pass
        with c.cut(ellipse(*q(u + 95, v - 2), 38 * k, 51 * k), "#4a7686", 1.2 * k):  # the sea, twice
            c.facet([q(u + 40, v + 2), q(u + 150, v - 4), q(u + 150, v + 80), q(u + 40, v + 80)], 90, "#2c4b5c")
            c.facet([q(u + 66, v - 20), q(u + 84, v - 46), q(u + 98, v - 48), q(u + 74, v - 6)], 0, "#dfeae2")
        if far:
            with c.cut([q(-20, -34, 6), q(62, -40, 6), q(62, 6, 6), q(-20, 12, 6)], black[0], 1.4 * k):
                c.facet([q(-40, -14), q(90, -20), q(90, 30), q(-40, 30)], 90, black[1])


CATRIONA = {
    "": {}, "-cligne": dict(shut=True), "-face": dict(face=True), "-ecrit": dict(pose="write"), "-ecrit-2": dict(pose="write2"),
    "-parle": dict(pose="tell", face=True, mood="talk"), "-parle-2": dict(pose="tell2", face=True, mood="o"), "-jumelles": dict(pose="watch"), "-jumelles-2": dict(pose="lower"),
}


def catriona(c, pose="rest", face=False, mood="set", shut=False):
    with c.moved(0, -UP):
        catriona_sits(c, pose, face, mood, shut)


def catriona_sits(c, pose, face, mood, shut):
    writes, glasses = pose.startswith("write"), pose in ("watch", "lower")
    WRAP = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    catriona_seat(c)
    catriona_jumper(c)
    notebook(c)
    with c.small((450, 760), (408 + writes * 6, 374), 0.35, {"write": 13, "write2": 15, "tell": -3, "tell2": 3}.get(pose, 0), bold=1.35):
        c.fresh("catriona neck")
        with c.cut([(392, 640), (510, 640), (520, 780, 20), (450, 806, 30), (384, 780, 20)], MILK[1], 3):
            pass
        with c.cut([(340, 744, 20), (450, 778, 120), (560, 744, 20), (580, 810, 24), (450, 870, 130), (322, 812, 24)], OAT[0], 3):
            c.facet([(470, 700), (600, 700), (600, 890), (490, 890)], 0, OAT[1])
            c.facet([(300, 740), (376, 740), (366, 850), (300, 850)], 0, OAT[2])
        if face:
            catriona_face(c, mood, 0, shut)
        else:
            catriona_head(c, mood, 0.5, shut, writes)
        if pose == "watch":
            binoculars(c, 534, 464)
        plait(c, [(276, 660), (258, 712), (264, 766), (246, 820), (250, 872)], 62)
    if glasses:
        c.fresh("catriona loose pencil")
        pencil(c, 612, 558, -88, 0.95)
        near, far, elbows = ((424, 304, 38, -52), (508, 300, 36, -122), ((290, 450), (566, 436))) if pose == "watch" else ((404, 482, 38, -8), (514, 478, 36, 196), ((304, 510), (566, 510)))
        oat_arm(c, [(464, 408), elbows[1], wrist(far)], "catriona far arm")
        if pose == "lower":
            binoculars(c, 446, 470, 0.35)
        c.fresh("catriona hands")
        c.hand(*far, WRAP, MILK, back=True)
        c.hand(*near, WRAP, MILK, back=True)
        oat_arm(c, [(330, 410), elbows[0], wrist(near)], "catriona near arm")
        return
    far = {"tell": (668, 400, 38, -14), "tell2": (654, 470, 38, -20)}.get(pose, (636, 548, 36, 38))
    oat_arm(c, [(464, 408), {"tell": (566, 456), "tell2": (560, 484)}.get(pose, (548, 482)), wrist(far)], "catriona far arm")
    c.fresh("catriona hands")
    if pose == "tell":  # there. No, there.
        c.hand(*far, INDEX, MILK, thumb=(0.0, -0.24, -50, 0.4))
    elif pose == "tell2":
        c.hand(*far, OPEN, MILK, thumb=(-0.1, -0.3, -76, 0.6))
    else:
        c.hand(*far, WRAP, MILK, back=True)
    tip, lean = {"write": ((520, 566), -38), "write2": ((556, 572), -28)}.get(pose, ((528, 566), -64))
    x, y = rotated(*tip, lean)(-8, -42)
    fist(c, x, y, 36, lean + 62, MILK, held=lambda: pencil(c, *tip, lean, 1.0), flip=-1, thumb=(-0.3, -0.5))
    oat_arm(c, [(344, 408), (322, 512), (x - 30, y + 14)], "catriona near arm")


for suffix, how in CATRIONA.items():
    drawing(900, 900, 512, name="catriona" + suffix, crop=(238, 0, 788, 900), **how)(catriona)


# ---------- Effie at home: the chair was her mother's, the blanket is hers, the tea is for you ----------
ROSE = ("#8d5550", "#5f3a43", "#b98579", "#402733")


def effie_mouth(c, wide=True):
    c.fresh("effie talks")
    with c.cut([(480, 602, 8), (540, 606, 20), (602, 568, 8), (596, 606, 20), (560, 640, 20), (506, 632, 14)] if wide else [(478, 606, 6), (536, 600, 20), (602, 570, 6), (598, 602, 14), (548, 632, 16), (496, 626, 10)], "#48222b", 1.3):
        c.facet([(470, 580), (610, 540), (606, 588), (542, 613), (490, 612)] if wide else [(470, 580), (610, 540), (606, 580), (542, 608), (480, 610)], 90, "#f2e8d3")
        if wide:
            c.facet([(496, 650), (548, 622), (600, 614), (580, 660)], 90, "#b8574f")


def effie_head_left(c, look=-0.6):
    """What the window sees of her. The light stays where it is."""
    skin, shade, light, deep = POWDER
    q = lambda *pts: [(900 - x, *r) for x, *r in pts]
    c.fresh("effie bun")
    with c.cut(q((318, 226, 30), (306, 148, 50), (372, 90, 50), (470, 88, 50), (522, 154, 40), (500, 240, 30)), WHITE[0], 2.5):
        c.facet([(500, 60), (620, 60), (620, 260), (490, 260), (530, 160)], 0, WHITE[1], 160)
        c.facet(q((430, 214), (424, 150), (380, 116), (396, 108), (446, 140), (448, 224)), 0, WHITE[1])
        c.facet([(360, 260), (360, 140), (450, 70), (420, 116), (396, 160), (400, 250)], 0, WHITE[2])
    with c.cut(q((274, 196, 3), (279, 206, 3), (574, 152, 3), (570, 142, 3)), FRAME, 0.8):
        pass
    c.fresh("effie hairback")
    with c.cut(q((262, 470, 20), (240, 370, 60), (284, 250, 60), (400, 194, 50), (530, 200, 50), (626, 276, 60), (660, 380, 40), (648, 470, 16), (480, 330)), WHITE[1], 2.5):
        pass
    c.fresh("effie ear")
    with c.cut(q((314, 430, 10), (268, 420, 20), (238, 462, 24), (252, 536, 24), (286, 572, 12), (324, 520, 8)), "#cf9480", 1.6):
        c.facet(q((316, 446), (276, 446), (264, 486), (282, 540), (316, 526)), 0, shade)
    c.fresh("effie head")
    with c.cut(q((306, 372, 30), (400, 296, 40), (540, 290, 50), (640, 360, 40), (650, 470, 40), (624, 570, 30), (566, 652, 26), (516, 676, 20), (452, 654, 40), (374, 632, 30), (344, 570, 40), (312, 500, 40)), skin, 2.2):
        c.facet([(540, 300), (680, 300), (680, 690), (440, 690), (506, 610), (520, 480)], 0, shade, 150)
        c.blush(468, 560, 74, 48, "#cf6a5a", 0.85, 6)
    c.facet(q((474, 566), (482, 564), (456, 604), (458, 636), (446, 606)), 0, shade)
    c.fresh("effie mouth")
    c.facet(q((488, 606), (540, 610), (588, 588), (592, 594), (544, 620), (488, 614)), 90, "#7a333f")
    c.fresh("effie eyes")
    eye(c, 440, 462, 30, 15, look, POWDER)
    eye(c, 306, 444, 16, 9, look, POWDER)
    c.fresh("effie nose")
    with c.cut(q((536, 424, 8), (560, 420, 8), (590, 472, 16), (626, 530, 14), (606, 560, 12), (546, 556, 12), (520, 532, 12), (538, 470, 30)), "#dba189", 1.8):
        c.facet([(352, 410), (400, 410), (400, 580), (330, 580), (344, 536), (346, 480)], 0, "#bd8070")
        c.facet(q((546, 420), (562, 416), (594, 474), (624, 530), (598, 540), (570, 480)), 0, light)
    c.fresh("effie brows")
    for pts in (q((398, 392, 3), (432, 362, 14), (490, 364, 12), (514, 384, 3), (456, 380, 20)), q((568, 402, 3), (602, 388, 12), (640, 404, 3), (604, 398, 14))):
        with c.cut(pts, WHITE[2], 1.2):
            pass
    c.fresh("effie glasses")
    for x, y, rx, ry in ((440, 462, 68, 61), (302, 444, 47, 50)):
        ring = ellipse(x, y, rx, ry)
        c.facet([(x - rx * 0.86, y + ry * 0.3), (x - rx * 0.2, y - ry * 0.85), (x + rx * 0.02, y - ry * 0.85), (x - rx * 0.68, y + ry * 0.45)], 0, "#fff8ea", alpha=0.6)
        rim = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=13)
        rim.setColor(skia.ColorSetARGB(255, 74, 47, 56))
        c.c.drawPath(ring, rim)
        c.facet(sleeve([(x - rx, y + ry * 0.2), (x - rx * 0.86, y - ry * 0.5), (x - rx * 0.4, y - ry * 0.94)], [4, 5, 3], (1, 40, 1)), 0, "#b98a78")
    c.facet(sleeve(q((526, 450), (538, 436), (554, 442)), [11, 11, 11], (2, 14, 2)), 90, FRAME)
    c.facet(sleeve(q((394, 452), (336, 440), (284, 446)), [11, 10, 7], (2, 40, 2)), 90, FRAME)
    for k in range(4):
        c.facet(q((526 + k * 7, 428 - k), (532 + k * 7, 426 - k), (535 + k * 7, 456 - k * 2), (529 + k * 7, 458 - k * 2)), 0, ("#cd5a4a", "#963c40")[k % 2])
    c.fresh("effie hair")
    with c.cut(q((296, 440, 6), (306, 360, 40), (380, 306, 50), (512, 290, 60), (610, 336, 30), (652, 420, 4), (664, 350, 40), (610, 252, 60), (500, 190, 50), (380, 194, 50), (276, 256, 60), (240, 360, 60), (254, 452, 6)), WHITE[0], 2):
        c.facet([(560, 170), (700, 170), (700, 470), (590, 470), (600, 350), (540, 260), (510, 190)], 0, WHITE[1], 240)
        for tri in ([(340, 326), (366, 308), (440, 180)], [(440, 296), (470, 300), (476, 180)]):
            c.facet(tri, 0, WHITE[1])
        c.facet([(220, 440), (220, 340), (270, 240), (390, 170), (460, 176), (330, 244), (278, 310), (262, 440)], 0, WHITE[2])
    for pts, w in ((q((262, 440), (222, 474), (230, 526), (212, 552)), (8, 8, 6, 2)), (q((636, 320), (676, 306), (690, 268)), (8, 6, 2))):
        with c.rod(pts, w, WHITE[:3], (1, 20, 1), 0.6):
            pass


def blanket(c):
    """Squares, because you can stop after any one of them. She has not."""
    c.fresh("blanket")
    top = lambda x: 236 - 38 * (1 - ((x - 450) / 200) ** 2)
    fringe = [(262 + k * 15.2, 402 + (k * 7) % 9) for k in range(26)]
    for x, y in fringe:
        c.facet([(x, 380), (x + 7, 380), (x + 6, y + 16), (x + 2, y + 16)], 0, "#d9cfba" if x < 520 else "#a79d92")
    with c.cut([(256, top(262) + 6, 30), (320, top(320), 50), (450, top(450), 120), (580, top(580), 50), (644, top(638) + 6, 30), (652, 398, 4), (450, 404, 200), (248, 398, 4)], "#d9cfba", 2.2):
        inks = [DOOR[0], "#7e4a63", "#4a6272", "#a8534a", "#5f3a43", "#7d7350"]
        for i in range(8):
            for j in range(4):
                x, y = 254 + i * 50, 196 + j * 52 + (1 - ((i - 3.5) / 3.5) ** 2) * -14
                for inset, ink in ((3, inks[(i * 5 + j * 3) % 6]), (17, "#cfc4af")):
                    c.facet([(x + inset, y + inset), (x + 48 - inset, y + inset - 1), (x + 48 - inset, y + 48 - inset), (x + inset + 1, y + 48 - inset)], 0, ink)
        c.facet([(560, 150), (700, 150), (700, 440), (580, 440)], 0, "#3a2a3c", 110, 0.5)
        c.facet([(230, 200), (264, 190), (262, 420), (230, 420)], 0, "#f5eddb", alpha=0.6)


def armchair(c):
    c.fresh("chair feet")
    for x, ink in ((226, BOOTS[0]), (676, BOOTS[1])):
        with c.cut([(x - 17, 820), (x + 17, 820), (x + 11, 892, 3), (x - 11, 892, 3)], ink, 1.2):
            c.facet([(x + 3, 800), (x + 30, 800), (x + 30, 900), (x + 3, 900)], 0, BOOTS[1] if x < 450 else "#221a22")
    c.fresh("chair back")
    with c.cut([(246, 640), (236, 330, 60), (262, 236, 50), (450, 198, 180), (638, 236, 50), (664, 330, 60), (654, 640)], ROSE[0], 2.6):
        c.facet([(520, 180), (700, 180), (700, 660), (560, 660)], 0, ROSE[1], 170)
        c.facet([(230, 520), (690, 520), (690, 660), (230, 660)], 270, ROSE[1], 120)
    blanket(c)
    c.fresh("chair wings")
    with c.cut([(192, 560, 20), (196, 360, 50), (226, 268, 40), (262, 262, 24), (286, 330, 60), (290, 560, 10)], ROSE[0], 2.2):
        c.facet([(180, 580), (180, 340), (222, 250), (250, 250), (218, 350), (212, 580)], 0, ROSE[2])
        c.facet([(258, 250), (310, 250), (310, 580), (264, 580), (268, 360)], 0, ROSE[1], 70)
    with c.cut([(708, 560, 20), (704, 360, 50), (674, 268, 40), (638, 262, 24), (614, 330, 60), (610, 560, 10)], ROSE[0], 2.2):
        c.facet([(652, 240), (740, 240), (740, 580), (656, 580), (662, 360)], 0, ROSE[1], 80)
        c.facet([(600, 560), (606, 330), (632, 256), (644, 262), (624, 340), (622, 560)], 0, ROSE[2], alpha=0.7)
    c.fresh("chair seat")
    with c.cut([(262, 672, 10), (640, 672, 10), (640, 842, 4), (262, 842, 4)], ROSE[1], 2):
        c.facet([(250, 780), (650, 750), (650, 860), (250, 860)], 90, ROSE[3], 120)
    with c.cut([(256, 606, 24), (646, 606, 24), (650, 690, 24), (252, 690, 24)], ROSE[0], 2.2):
        c.facet([(500, 590), (670, 590), (670, 710), (540, 710)], 0, ROSE[1], 140)
        c.facet([(240, 664), (660, 664), (660, 710), (240, 710)], 90, ROSE[1])
        c.facet([(240, 596), (660, 596), (660, 616), (240, 616)], 90, ROSE[2], alpha=0.8)


def chair_arms(c):
    c.fresh("chair arms")
    for side in (-1, 1):
        x = 450 + side * 220
        dark = side > 0
        with c.cut([(x - 52, 560, 40), (x - 44, 510, 40), (x, 494, 60), (x + 44, 510, 40), (x + 52, 560, 40), (x + 42, 610, 30), (x + 42, 846, 5), (x - 42, 846, 5), (x - 42, 610, 30)], ROSE[0], 2.2):
            c.facet([(x + 8, 480), (x + 80, 480), (x + 80, 860), (x + 14, 860), (x + 12, 620)], 0, ROSE[1], 110 if not dark else 80)
            c.facet([(x - 80, 480), (x + 10, 480), (x - 24, 512), (x - 34, 560), (x - 26, 610), (x - 26, 860), (x - 80, 860)], 0, ROSE[2] if not dark else ROSE[0])
            c.facet([(x - 60, 740), (x + 60, 730), (x + 60, 860), (x - 60, 860)], 90, ROSE[1], 200, 0.7)
        with c.cut(ellipse(x, 554, 26, 28), ROSE[1], 1.4):  # the roll of the arm, worn by two generations
            c.facet(ellipse(x + 3, 557, 20, 22), 0, ROSE[0])
            c.facet([(x + 6, 520), (x + 40, 520), (x + 40, 590), (x + 6, 590)], 0, ROSE[3], alpha=0.5)


def effie_lap(c):
    c.fresh("effie feet")
    for x in (400, 508):
        with c.cut([(x - 19, 770), (x + 19, 770), (x + 15, 858), (x - 15, 858)], "#8f7a72", 1.2):
            c.facet([(x + 2, 760), (x + 40, 760), (x + 40, 870), (x + 2, 870)], 0, "#5f5058")
        with c.cut([(x - 22, 842, 10), (x + 22, 842, 10), (x + 32, 872, 14), (x + 28, 892, 5), (x - 28, 892, 5), (x - 32, 872, 14)], "#9c4a40", 1.4):
            c.facet([(x + 6, 830), (x + 50, 830), (x + 50, 900), (x + 8, 900)], 0, "#6b3138")
            c.facet([(x - 50, 884), (x + 50, 884), (x + 50, 900), (x - 50, 900)], 90, "#4a2630")
            c.facet([(x - 18, 838), (x + 18, 838), (x + 14, 852), (x - 14, 852)], 90, "#4a2630")
    c.fresh("effie skirt")
    with c.cut([(352, 570), (556, 570), (596, 630, 40), (600, 690, 40), (590, 806, 8), (454, 816, 60), (318, 806, 8), (308, 690, 40), (314, 630, 40)], SKIRT[0], 2.2):
        c.facet([(500, 640), (620, 620), (620, 830), (530, 830)], 0, SKIRT[1], 120)
        c.facet([(290, 640), (340, 652), (342, 830), (290, 830)], 0, SKIRT[2])
        c.facet([(290, 560), (620, 560), (620, 628), (560, 652), (454, 640), (350, 654), (290, 632)], 270, SKIRT[2], alpha=0.75)  # the lap, which is a table
        c.facet([(436, 660), (470, 660), (478, 830), (430, 830)], 180, SKIRT[1], 60)
    c.fresh("effie apron lap")
    with c.cut([(396, 560), (516, 560), (536, 636, 30), (538, 746, 8), (378, 750, 8), (376, 636, 30)], APRON[0], 1.8):
        c.facet([(490, 640), (560, 630), (560, 770), (500, 770)], 0, APRON[1], 60)
        c.facet([(360, 656), (560, 650), (560, 770), (360, 770)], 90, APRON[1], 170, 0.55)
        c.dabs([(390, 670), (530, 670), (530, 740), (390, 740)], ["#3f7672", "#c9675a"], 10, 9, long=1.2)


def effie_coat(c):
    c.fresh("effie coat")
    with c.cut([(404, 380, 14), (512, 380, 14), (572, 412, 40), (590, 500, 50), (596, 622, 10), (312, 622, 10), (318, 500, 50), (340, 412, 40)], MOSS[0], 2.2):
        with c.cut([(420, 370), (500, 370), (516, 500), (524, 640), (390, 640), (400, 500)], APRON[0], 1.2):
            c.facet([(474, 360), (540, 360), (540, 650), (482, 650)], 0, APRON[1], 90)
            c.dabs([(420, 440), (500, 440), (510, 600), (404, 600)], ["#3f7672", "#c9675a"], 12, 9, long=1.2)
        c.facet([(536, 370), (620, 370), (620, 640), (556, 640), (548, 500)], 0, MOSS[1], 150)
        c.facet([(290, 640), (290, 400), (396, 372), (360, 430), (346, 500), (342, 640)], 0, MOSS[2])
        c.facet([(402, 374), (416, 372), (402, 500), (394, 640), (380, 640), (388, 500)], 180, MOSS[1])
        c.facet([(502, 372), (516, 374), (530, 500), (538, 640), (524, 640), (516, 500)], 0, MOSS[1])


def effie_cup(c, x, y, turn=0, saucer=None):
    if saucer:
        c.fresh("effie saucer")
        u, v = saucer
        with c.cut([(u - 56, v - 6, 8), (u + 56, v - 6, 8), (u + 34, v + 12, 8), (u - 34, v + 12, 8)], DOOR[2], 1.4):
            c.facet([(u + 4, v - 30), (u + 80, v - 30), (u + 80, v + 30), (u - 4, v + 30)], 0, DOOR[0])
            c.facet([(u - 60, v - 10), (u + 60, v - 10), (u + 60, v - 2), (u - 60, v - 2)], 90, "#c3d6c8")
    at = rotated(x, y, turn)
    c.fresh("effie cup")
    with c.rod([at(30, -18), at(54, -12), at(48, 10), at(24, 14)], [8, 9, 9, 8], APRON, (2, 14, 2), 0.7):
        pass
    with c.cut([at(-35, -30, 3), at(35, -30, 3), at(29, 14, 16), at(14, 30, 6), at(-14, 30, 6), at(-29, 14, 16)], "#ece7da", 1.2):
        c.facet([at(8, -50), at(60, -50), at(60, 50), at(4, 50)], turn, "#a9b0b2")
        c.facet([at(-60, -14), at(60, -14), at(60, 0), at(-60, 0)], turn + 90, DOOR[0])
    c.facet([at(-32, -31), at(32, -31), at(26, -24), at(-26, -24)], turn + 90, "#7d4630")


def old_book(c, lift=0):
    """Gale reports, 1880 to 1911, with her father in it twice. lift: a page on its way over, 0 to 1."""
    c.fresh("old book")
    with c.cut([(284, 560, 5), (622, 560, 5), (640, 652, 8), (266, 652, 8)], "#6b3b36", 2):
        c.facet([(240, 636), (660, 636), (660, 670), (240, 670)], 90, "#40252b")
        c.facet([(470, 540), (660, 540), (660, 670), (480, 670)], 0, "#4f2c30", 90)
    for side in (-1, 1):
        with c.cut([(454 + side * 2, 566, 3), (454 + side * 70, 546, 60), (454 + side * 154, 556, 4), (454 + side * 170, 634, 5), (454 + side * 80, 624, 60), (454 + side * 2, 640, 3)], "#ece0c4" if side < 0 else "#cfc0a4", 1.2):
            c.facet([(454 + side * 2, 540), (454 + side * 20, 540), (454 + side * 22, 660), (454 + side * 2, 660)], 0, "#b5a58c")
            for k in range(6):
                y = 566 + k * 10
                a, b = 454 + side * (30 + k), 454 + side * (138 + k * 3)
                c.facet([(a, y + 2), ((a + b) / 2, y - 5), (b, y), (b, y + 3), ((a + b) / 2, y - 2), (a, y + 5)], 90, "#8f8071", alpha=0.75)
    if lift:
        c.fresh("page")
        with c.cut([(456, 640, 3), (456, 566, 3), (500, 500, 60), (548, 470, 6), (574, 540, 6), (516, 580, 60)], "#f3ead3", 1.2):
            c.facet([(500, 520), (560, 460), (600, 560), (500, 620)], 60, "#cfc0a4", 90)


AT_HOME = {
    "": {}, "-cligne": dict(shut=True), "-boit": dict(pose="sip", shut=True), "-parle": dict(pose="tell"), "-parle-2": dict(pose="point"),
    "-regarde": dict(pose="window"), "-livre": dict(pose="book"), "-livre-2": dict(pose="leaf"),
}


def effie_at_home(c, pose="cup", shut=False):
    WRAP = [(-0.3, -6, 0.44), (-0.1, 0, 0.56), (0.12, 4, 0.54), (0.32, 8, 0.42)]
    armchair(c)
    effie_lap(c)
    effie_coat(c)
    chair_arms(c)
    reads = pose in ("book", "leaf")
    with c.small((500, 760), (460, 392), 0.42, {"sip": -5, "tell": 2, "point": -4, "window": -2, "book": 13, "leaf": 9}.get(pose, 0), bold=1.25):
        c.fresh("effie neck")
        with c.cut([(430, 620), (576, 620), (584, 760, 20), (436, 760, 20)], POWDER[1], 3):
            pass
        with c.cut([(410, 730, 14), (506, 772, 60), (606, 722, 14), (616, 764, 14), (512, 812, 60), (404, 774, 14)], APRON[2], 3):
            c.facet([(530, 700), (640, 700), (640, 830), (524, 830)], 0, APRON[1])
        if pose == "window":
            with c.moved(56):
                effie_head_left(c)
        else:
            effie_head(c, open_eyes=True, shut=shut)
        if pose in ("tell", "point"):
            effie_mouth(c, pose == "tell")
        if reads:
            c.fresh("effie lids")
            lids(c, ((460, 462, 30, 16), (594, 444, 16, 10)), "#d0a08a", POWDER[3])
    if reads:
        old_book(c, pose == "leaf")
        near, far = (312, 604, 44, 8), (606, 602, 42, 176) if pose == "book" else (590, 498, 42, 200)
        elbows = (300, 512), (616, 512) if pose == "book" else (640, 540)
    elif pose == "sip":
        near, far = (416, 590, 42, -6), (548, 352, 42, 216)
        elbows = (304, 516), (634, 462)
        effie_cup(c, 498, 332, -34)
    else:
        near, far = (414, 584, 42, -8), (510, 584, 40, 188)
        elbows = (304, 512), (606, 514)
        if pose in ("tell", "point"):
            far = (654, 440, 44, -40) if pose == "tell" else (672, 402, 44, -34)
            elbows = elbows[0], (612, 520)
    if not reads and pose != "sip":
        effie_cup(c, 462, 552, 0, (462, 586))
    elif pose == "sip":
        c.fresh("effie saucer")
        with c.cut([(412, 580, 8), (524, 580, 8), (502, 598, 8), (434, 598, 8)], DOOR[2], 1.4):
            c.facet([(472, 560), (560, 560), (560, 620), (464, 620)], 0, DOOR[0])
            c.facet([(400, 576), (540, 576), (540, 584), (400, 584)], 90, "#c3d6c8")
    moss = lambda pts, key, dark=False: knit_arm(c, pts, key, (MOSS[0], MOSS[1], "#97a068" if dark else MOSS[2], MOSS[3]), (82, 78, 58), MOSS[1], False)
    moss([(546, 430), elbows[1], wrist(far)], "effie far arm", True)
    c.fresh("effie hands")
    if pose == "tell":
        c.hand(*far, OPEN, POWDER, thumb=(-0.1, -0.3, -72, 0.6))
    elif pose == "point":
        c.hand(*far, INDEX, POWDER, thumb=(0.0, -0.24, -50, 0.4))
    else:
        c.hand(*far, WRAP, POWDER, back=True)
    c.hand(*near, WRAP, POWDER, back=True)
    moss([(366, 430), elbows[0], wrist(near)], "effie near arm")


for suffix, how in AT_HOME.items():
    drawing(900, 900, 512, name="effie-fauteuil" + suffix, crop=(120, 0, 780, 900), **how)(effie_at_home)


if __name__ == "__main__":
    run(sys.argv[1:])
