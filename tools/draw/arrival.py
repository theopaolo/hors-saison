"""The crossing: Effie's daughter, who sells the tickets on the boat, and what the autumn hands you. uv run -q --with skia-python --with numpy tools/draw/arrival.py [part of a name ...]
The walker with a suitcase is in people.py, next to all the other walkers."""
import math
import sys

import skia

import figure
from brush import ellipse
from figure import drawing, rotated, run, sleeve
from people import CORAL, INK, OPEN, STEEL, stroke, suitcase
from people2 import fist, knit_arm, wrist
from people3 import FRECKLED, GREY, SEA, SLATE, SOOT, TEAL, YELLOW, body, cuffed, face, line, neck

figure.DRAWINGS.clear()  # the others are drawn by their own scripts

HAIR = ("#77564a", "#513a39", "#a98370")
OILSKIN = ("#d9a53a", "#a5742e", "#f3cf7e", "#6b4a2a")
BAG = ("#8a5334", "#5f3730", "#b97a4c")
CARD = ("#2f5f73", "#1f4155", "#6fa0a8")


# ---------- Effie's daughter: thirty years beside an engine, and her mother's hairpin ----------


def deaf(c, x0, y0, x1, y1, k=1.0):
    """Ear defenders, worn round the neck. She takes them off for passengers she likes."""
    for x, y, far in ((x1, y1, True), (x0, y0, False)):
        c.fresh("cup" + str(far))
        c.flat(ellipse(x + (10 if far else -4) * k, y, 34 * k, 48 * k), SLATE[1])
        with c.cut(ellipse(x - (6 if far else 12) * k, y - 2 * k, 32 * k, 46 * k), CORAL[1] if far else CORAL[0], 1.4):
            c.facet([(x - 2 * k, y - 60 * k), (x + 60 * k, y - 60 * k), (x + 60 * k, y + 60 * k), (x + 2 * k, y + 60 * k)], 0, CORAL[1], 40 * k)
            c.facet([(x - 60 * k, y - 60 * k), (x - 26 * k, y - 60 * k), (x - 32 * k, y + 60 * k), (x - 60 * k, y + 60 * k)], 0, CORAL[2])


def boat_head(c, mood="talk", look=0.55, shut=False):
    with c.moved(0, 12, -2, (470, 700), 0.98):
        c.fresh("boat bun")
        with c.cut([(286, 210, 30), (300, 130, 40), (372, 92, 40), (446, 116, 40), (462, 186, 40), (400, 246, 40), (320, 250, 30)], HAIR[1], 2.4):
            c.facet([(270, 220), (290, 120), (376, 84), (420, 96), (340, 150), (322, 230)], 0, HAIR[0])
            c.facet([(300, 190), (316, 134), (372, 104), (350, 150)], 0, HAIR[2])
            for ink, a, b, d in ((HAIR[0], (330, 236), (400, 210), (448, 130)), (HAIR[2], (320, 214), (380, 180), (430, 112)), (HAIR[0], (380, 244), (430, 224), (456, 170))) if c.close else ():
                stroke(c, ink, (*a, 1), (*b, 6), (*d, 1), 0.85)
        c.fresh("boat hairback")
        with c.cut([(352, 560, 20), (296, 566, 30), (252, 520, 30), (226, 440, 50), (236, 330, 60), (290, 236, 70), (390, 182, 60), (520, 172, 70), (622, 224, 60), (668, 320, 50), (660, 420, 30), (640, 400), (480, 400)], HAIR[1], 2.4):
            pass
        face(c, "boat", FRECKLED, "#cf6a56", look, mood, HAIR[1], 1, 8, shut=shut, iris="#4f7c80")
        c.fresh("boat hair")  # pulled back, once, early in the morning
        with c.cut([(342, 446, 8), (334, 400, 16), (300, 392, 20), (264, 432, 24), (270, 512, 14), (246, 500, 30), (222, 430, 50), (232, 324, 60), (284, 230, 70), (388, 174, 60), (520, 164, 70), (626, 216, 60), (676, 316, 40), (668, 384, 8), (646, 340, 30), (604, 290, 40), (540, 272, 40), (450, 290, 50), (384, 340, 40)], HAIR[0], 2.2):
            c.facet([(580, 140), (720, 140), (720, 420), (650, 420), (634, 320), (590, 240)], 0, HAIR[1], 170)
            for strand in ([(388, 336), (420, 300), (452, 170), (410, 190)], [(300, 400), (322, 340), (360, 230), (318, 250)], [(500, 280), (540, 268), (540, 170), (512, 168)]):
                c.facet(strand, 0, HAIR[1])
            c.facet([(214, 470), (222, 320), (276, 220), (380, 166), (450, 160), (340, 236), (276, 330), (250, 440), (256, 510)], 0, HAIR[2])
            c.facet([(330, 372), (344, 330), (400, 200), (380, 206)], 0, GREY[2])  # it is going grey from the front
            c.facet([(456, 288), (474, 284), (490, 172), (476, 172)], 0, GREY[2])
            if c.close:
                c.lift([(560, 140), (590, 240), (634, 320), (650, 420)], HAIR[1], -9)
                for ink, a, b, d in ((HAIR[1], (254, 490), (248, 350), (330, 224)), (HAIR[2], (360, 356), (386, 280), (434, 172)), (HAIR[1], (430, 298), (444, 230), (456, 170)), (HAIR[2], (520, 270), (524, 220), (516, 168)), (HAIR[1], (580, 276), (576, 220), (552, 172)), (HAIR[2], (300, 380), (312, 300), (370, 210)), (GREY[2], (404, 322), (426, 250), (462, 172))):
                    stroke(c, ink, (*a, 1), (*b, 5), (*d, 1), 0.85)
        # Her mother's hairpin
        line(c, [(250, 96), (360, 168), (478, 238)], 11, SOOT[1])
        # What the wind has undone since
        for pts in ([(620, 226), (690, 214), (742, 236)], [(642, 262), (706, 262), (736, 290)], [(270, 500), (252, 548), (270, 590)]):
            line(c, pts, 6, HAIR[0])


def tin(c, x, y, k=1.0, steam=True):
    """The cup of a flask."""
    c.fresh("tin cup")
    if steam:
        for u, h in ((-14, 118), (14, 84)) if c.close else ():
            c.facet(sleeve([(x + (u + v) * k, y - (52 + h * t) * k) for v, t in ((8, 0), (-7, 0.35), (9, 0.7), (-1, 1))], [4, 10, 9, 2], (2, 26, 2)), 270, "#fffaf0", 120, 0.7)
        for u, h in () if c.close else ((-10, 74), (14, 58)):
            c.pencil([(x + u * k, y - 50 * k), (x + (u + 12) * k, y - (50 + h * 0.4) * k), (x + (u - 6) * k, y - (50 + h * 0.75) * k), (x + (u + 8) * k, y - (50 + h) * k)], "#f3ead9", 5 * k, 0.75)
    with c.cut([(x - 46 * k, y - 46 * k, 6 * k), (x + 46 * k, y - 46 * k, 6 * k), (x + 38 * k, y + 50 * k, 12 * k), (x - 38 * k, y + 50 * k, 12 * k)], TEAL[0], 1.4):
        c.facet([(x + 8 * k, y - 60 * k), (x + 60 * k, y - 60 * k), (x + 60 * k, y + 60 * k), (x + 12 * k, y + 60 * k)], 0, TEAL[1], 60 * k)
        c.facet([(x - 60 * k, y - 60 * k), (x + 60 * k, y - 60 * k), (x + 60 * k, y - 32 * k), (x - 60 * k, y - 32 * k)], 0, STEEL[2])
        c.facet([(x - 60 * k, y - 60 * k), (x - 30 * k, y - 60 * k), (x - 26 * k, y + 60 * k), (x - 60 * k, y + 60 * k)], 0, TEAL[2])


def ticket(c, x, y, k=1.0, turn=0):
    at = rotated(x, y, turn)
    c.fresh("ticket")
    with c.cut([at(-60 * k, -30 * k, 3), at(60 * k, -30 * k, 3), at(60 * k, 30 * k, 3), at(-60 * k, 30 * k, 3)], "#ecd9a4", 1.2):
        c.facet([at(-70 * k, -24 * k), at(70 * k, -24 * k), at(70 * k, -17 * k), at(-70 * k, -17 * k)], 0, TEAL[0])
        c.facet([at(-44 * k, -4 * k), at(20 * k, -4 * k), at(20 * k, 1 * k), at(-44 * k, 1 * k)], 0, SEA[0])
        c.facet([at(-44 * k, 8 * k), at(2 * k, 8 * k), at(2 * k, 13 * k), at(-44 * k, 13 * k)], 0, SEA[0])
        c.blot(*at(42 * k, 2 * k), 6 * k, 6 * k, SLATE[2])


@drawing(900, 900, 700)
@drawing(900, 900, 700, "portrait-passeuse-2", mood="smile", look=0.2)
def portrait_passeuse(c, mood="talk", look=0.55):
    body(c, "boat", OILSKIN, 1.04, 726)
    boat_neck(c)
    # The strap of the ticket bag
    line(c, [(690, 746), (640, 830), (560, 960)], 24, BAG[1])
    line(c, [(686, 746), (636, 830), (554, 960)], 9, BAG[2])
    boat_collar(c)
    for x, ink in ((500, OILSKIN[1]), (534, OILSKIN[3])):  # the flap that hides the buttons
        stroke(c, ink, (x, 860, 2), (x + 3, 930, 6), (x + 2, 990, 3), 0.8)
    boat_head(c, mood, look)
    c.fresh("boat arm")
    cuffed(c, "boat", [(1000, 980), (880, 950), (806, 906)], (OILSKIN[1], OILSKIN[3], OILSKIN[0]), (150, 140, 112), SEA[1])
    tin(c, 744, 790, 1.35)
    fist(c, 748, 842, 104, 196, FRECKLED, None, -1)


def boat_neck(c):
    line(c, [(370, 740), (376, 690), (430, 654), (540, 650), (602, 680), (610, 726)], 17, SLATE[0])  # the band goes round the back
    line(c, [(364, 736), (371, 688), (424, 650)], 5, STEEL[1])
    neck(c, "boat", FRECKLED)


def boat_collar(c):
    c.fresh("boat collar")
    with c.cut([(372, 728, 14), (478, 812, 60), (590, 720, 14), (640, 786, 20), (500, 880, 60), (336, 796, 20)], SEA[1], 1.8):
        c.facet([(500, 700), (660, 700), (660, 900), (506, 900)], 0, SEA[3], 130)
        c.facet([(330, 780), (372, 724), (474, 806), (468, 826), (384, 762)], 90, SEA[0])
    c.blot(516, 884, 11, 11, STEEL[2])
    deaf(c, 366, 768, 612, 752, 1.12)


PASSEUSE = {
    "": {}, "-cligne": dict(shut=True), "-parle": dict(pose="tell", mood="talk"), "-parle-2": dict(pose="tell", mood="grin"), "-ecoute": dict(pose="sip"), "-billet": dict(pose="give", mood="smile"),
}


def passeuse(c, pose="rest", mood="smile", shut=False):
    """On deck, with her feet apart. The boat moves and she does not."""
    lean = {"tell": 5, "give": 9, "sip": -3}.get(pose, 0)
    for x, back in ((512, True), (404, False)):
        c.fresh("boat boot" + str(back))
        ink = (SEA[1], SEA[3], SEA[0], INK) if back else (SEA[0], SEA[1], SEA[2], INK)
        with c.cut([(x - 38, 700, 6), (x + 38, 700, 6), (x + 34, 836, 14), (x + 80, 856, 18), (x + 82, 880, 6), (x - 36, 880, 6)], ink[0], 1.8):
            c.facet([(x + 8, 690), (x + 90, 690), (x + 90, 890), (x + 14, 890)], 0, ink[1])
            c.facet([(x - 44, 868), (x + 90, 868), (x + 90, 890), (x - 44, 890)], 90, ink[3])
            c.facet([(x - 44, 690), (x + 44, 690), (x + 44, 708), (x - 44, 708)], 90, "#e8dfcc")
    for pts, back in (([(456, 540), (566, 540), (556, 716, 8), (476, 720, 8)], True), ([(346, 540), (458, 540), (446, 720, 8), (362, 716, 8)], False)):
        c.fresh("boat trousers" + str(back))
        with c.cut(pts, SLATE[1] if back else SLATE[0], 2):
            c.facet([(pts[0][0] + 56, 520), (pts[1][0] + 20, 520), (pts[1][0] + 20, 740), (pts[0][0] + 60, 740)], 0, SLATE[3] if back else SLATE[1], 90)
    c.fresh("boat oilskin")
    with c.cut([(384 + lean, 222, 14), (522 + lean, 222, 14), (604 + lean, 256, 44), (636, 380, 60), (640, 640, 14), (456, 660, 60), (274, 640, 14), (280, 380, 60), (308 + lean, 256, 44)], OILSKIN[0], 2.4):
        c.facet([(520, 200), (700, 200), (700, 690), (560, 690), (548, 420)], 0, OILSKIN[1], 200)
        c.facet([(250, 200), (384, 210), (326, 280), (306, 390), (308, 690), (250, 690)], 0, OILSKIN[2])
        c.facet([(456, 230), (464, 230), (468, 690), (456, 690)], 0, OILSKIN[3])
        for y in (330, 410, 490, 570):
            c.blot(444, y, 8, 8, STEEL[2])
        for x, ink in ((322, OILSKIN[1]), (520, OILSKIN[3])):
            c.facet([(x, 520), (x + 86, 516), (x + 86, 532), (x, 536)], 90, ink)
        line(c, [(566 + lean, 210), (500, 390), (398, 520)], 16, BAG[1])
        line(c, [(561 + lean, 210), (495, 388), (394, 516)], 5, BAG[2])
    # The ticket bag, worn in front, and the roll that never ends
    c.fresh("boat bag")
    with c.cut([(318, 500, 10), (440, 508, 10), (436, 604, 18), (312, 598, 18)], BAG[0], 1.8):
        c.facet([(396, 490), (460, 490), (460, 620), (400, 620)], 0, BAG[1], 60)
        c.facet([(300, 490), (450, 496), (450, 548), (380, 562), (300, 542)], 90, BAG[2], 90)
        c.blot(376, 556, 9, 9, "#dfb45a")
    for k in range(3):
        c.facet([(332 + k * 5, 560 + k * 26), (362 + k * 5, 562 + k * 26), (360 + k * 5, 584 + k * 26), (330 + k * 5, 582 + k * 26)], 0, "#ecd9a4" if k % 2 == 0 else "#d9c186")
    with c.small((478, 784), (456 + lean, 228), 0.29, {"tell": 4, "give": 5, "sip": -5}.get(pose, 0), bold=1.4):
        boat_neck(c)
        boat_collar(c)
        boat_head(c, mood, 0.3 if pose != "give" else -0.2, shut)
    grip = [(-0.3, -6, 0.5), (-0.1, 0, 0.62), (0.12, 4, 0.6), (0.32, 8, 0.46)]
    near, far, elbows = (372, 492, 46, 34), (552, 398, 46, 200), ((286, 420), (646, 430))
    if pose == "tell":
        near, elbows = (214, 300, 50, -138), ((262, 420), elbows[1])
    elif pose == "sip":
        far, elbows = (548, 268, 46, 214), (elbows[0], (654, 392))
    elif pose == "give":
        near, elbows = (196, 372, 48, 176), ((258, 440), elbows[1])
    dark = (OILSKIN[1], OILSKIN[3], OILSKIN[0], OILSKIN[3])
    knit_arm(c, [(562 + lean, 282), elbows[1], wrist(far)], "boat far arm", dark, (98, 92, 72), SEA[1])
    tin(c, far[0] - 16, far[1] - 26, 0.62, pose != "sip")
    c.fresh("boat far hand")
    c.hand(*far, grip, FRECKLED, back=True)
    if pose == "give":
        ticket(c, 150, 366, 0.92, -8)
    c.fresh("boat near hand")
    if pose == "tell":
        c.hand(*near, OPEN, FRECKLED, thumb=(-0.1, 0.3, 72, 0.6))
    else:
        c.hand(*near, grip, FRECKLED, back=True)
    knit_arm(c, [(350 + lean, 274), elbows[0], wrist(near)], "boat near arm", OILSKIN, (100, 94, 74), SEA[1])


for suffix, how in PASSEUSE.items():
    drawing(900, 900, 800, name="passeuse" + suffix, crop=(80, 0, 800, 900), **how)(passeuse)


# ---------- What the autumn hands you ----------


@drawing(900, 900, 440)
def objet_atlas(c):
    """Una's atlas, which bent the shelf it stood on. Two hands."""
    at = rotated(450, 470, -7)
    c.fresh("atlas pages")
    with c.cut([at(-240, 236, 4), at(240, 236, 4), at(246, 262, 10), at(240, 296, 10), at(-236, 296, 10)], "#efe3c4", 1.6):
        for k in range(5):
            c.facet([at(-240, 246 + k * 11), at(290, 246 + k * 11), at(290, 249 + k * 11), at(-240, 249 + k * 11)], 90, "#c6b48f")
    c.fresh("atlas board")
    with c.cut([at(-262, -300, 10), at(236, -300, 14), at(250, -286, 14), at(250, 250, 14), at(-262, 250, 10)], CARD[0], 2.4):
        c.facet([at(40, -320), at(290, -320), at(290, 280), at(130, 280), at(90, 20)], 0, CARD[1], 260)
        c.facet([at(-290, -320), at(-206, -320), at(-206, 280), at(-290, 280)], 0, SEA[3])
        c.facet([at(-196, -320), at(-190, -320), at(-190, 280), at(-196, 280)], 0, "#dcb765")
        c.facet([at(-190, -330), at(80, -330), at(-60, -200), at(-190, -40)], 0, CARD[2], 220, 0.55)
    # The world, with the islands worn off
    globe = ellipse(462, 440, 158, 158)
    c.fresh("atlas globe")
    c.flat(ellipse(462, 440, 172, 172), "#dcb765")
    with c.cut(globe, "#d9e2d2", 1.4):
        c.facet([(470, 260), (640, 260), (640, 640), (500, 640), (540, 440)], 0, "#a9bfb4", 150)
        for land in ([(366, 330, 14), (430, 300, 20), (468, 330, 14), (452, 382, 20), (414, 396, 12), (430, 440, 14), (394, 452, 14), (362, 400, 14)], [(410, 470, 14), (468, 476, 20), (478, 530, 20), (446, 580, 10), (416, 540, 14)], [(520, 312, 16), (580, 330, 20), (604, 400, 20), (568, 436, 14), (560, 496, 20), (530, 480, 14), (518, 420, 14), (496, 380, 14)]):
            with c.cut(land, "#c78a4e", 1.2):
                c.facet([(land[0][0] + 50, 280), (700, 280), (700, 640), (land[0][0] + 60, 640)], 0, "#9c6241", 60)
        for r in (58, 112):
            ring = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=3)
            ring.setColor(skia.ColorSetARGB(130, 47, 95, 115))
            c.c.drawOval(skia.Rect.MakeLTRB(462 - r, 282, 462 + r, 598), ring)
        c.facet([(300, 437), (624, 437), (624, 441), (300, 441)], 90, CARD[0], alpha=0.5)
    c.fresh("atlas corners")
    for u, v, s, t in ((250, -300, -1, 1), (250, 250, -1, -1)):
        c.facet([at(u, v), at(u + s * 56, v), at(u, v + t * 56)], 0, "#dcb765")
    for k in range(4):  # the edge it stood on
        c.facet([at(-262 + k * 9, 262 - k * 3), at(-250 + k * 9, 262 - k * 3), at(-256 + k * 9, 238)], 0, "#efe3c4")


@drawing(900, 900, 440)
def objet_piquet(c):
    """A surveyor's peg, clean, and somebody else's opinion cut under it."""
    c.fresh("peg grass")
    for k in range(18):
        x = 330 + k * 14
        c.facet([(x - 7, 900), (x + (k * 37 % 60) - 30, 900 - 60 - (k * 53) % 70), (x + 7, 900)], 90, ("#5b6b35", "#8a8a45", "#46552f")[k % 3])
    c.fresh("peg")
    with c.cut([(376, 92, 8), (450, 40, 8), (524, 92, 8), (516, 880, 4), (384, 880, 4)], "#d8b98a", 2.2):
        c.facet([(470, 20), (560, 20), (560, 900), (486, 900)], 0, "#a88359", 110)
        c.facet([(360, 20), (398, 20), (404, 900), (360, 900)], 0, "#f0dcb4")
        c.facet([(340, 40), (560, 40), (560, 128), (340, 128)], 90, CORAL[0])
        c.facet([(480, 40), (560, 40), (560, 128), (486, 128)], 0, CORAL[1])
        for x, y0, y1 in ((420, 640, 880), (458, 150, 330), (494, 560, 800)):
            c.facet([(x, y0), (x + 3, (y0 + y1) / 2), (x, y1), (x - 3, (y0 + y1) / 2)], 0, "#a88359")
    font = skia.Font(skia.Typeface("Futura", skia.FontStyle.Bold()), 56)
    paint = skia.Paint(AntiAlias=True)
    paint.setColor(skia.ColorSetARGB(255, 0x24, 0x38, 0x4c))
    c.c.drawString("600", 400, 222, font, paint)
    font.setSize(50)
    c.c.drawString("m", 426, 272, font, paint)
    # Cut with a knife, by several people, over several years
    knife = "#6d4a34"
    c.c.save()
    c.c.rotate(-3, 450, 380)
    carved = skia.Font(skia.Typeface("Marker Felt"), 46)
    paint.setColor(skia.ColorSetARGB(255, 0x6d, 0x4a, 0x34))
    c.c.drawString("un", 420, 372, carved, paint)
    c.c.drawString("mile", 402, 416, carved, paint)
    c.c.restore()
    c.fresh("peg names")
    for k in range(12):
        x, y = 402 + (k % 2) * 48, 458 + (k // 2) * 34
        for j in range(3 + k % 2):
            u = x + j * 11
            c.facet([(u, y - 9 - (k + j) % 3 * 3), (u + 3, y - 9), (u + 8 - (j % 2) * 7, y + 9), (u + 4 - (j % 2) * 7, y + 9)], 0, knife)


@drawing(900, 900, 440)
def objet_bocal(c):
    """Kept dry for somebody who does not smoke any more."""
    c.fresh("jar back")
    with c.cut([(262, 300, 40), (640, 300, 40), (660, 420, 60), (652, 872, 40), (250, 872, 40), (242, 420, 60)], "#a9c4bc", 2.2):
        c.facet([(480, 280), (700, 280), (700, 900), (560, 900), (600, 600)], 0, "#7ba098", 180)
    c.fresh("jar box")
    at = rotated(452, 700, -8)
    with c.cut([at(-140, -96, 4), at(140, -96, 4), at(140, 96, 4), at(-140, 96, 4)], "#e7c35c", 1.8):
        c.facet([at(-150, -110), at(150, -110), at(150, -70), at(-150, -70)], 90, CORAL[0])
        c.facet([at(-150, 70), at(150, 70), at(150, 110), at(-150, 110)], 90, CORAL[0])
        c.facet([at(80, -110), at(160, -110), at(160, 110), at(100, 110)], 0, "#a88137", 70, 0.6)
    # The gull on the label
    gull = [at(-78, 10, 3), at(-40, -34, 20), at(-4, -8, 6), at(34, -44, 20), at(84, -14, 3), at(36, -14, 14), at(8, 24, 10), at(-20, 26, 10), at(-44, -8, 14)]
    with c.cut(gull, "#fbf6ea", 1.2):
        c.facet([at(0, 6), at(90, -20), at(90, 40), at(0, 40)], 90, "#c9d2d0")
    c.facet([at(6, 18), at(32, 26), at(10, 32)], 0, "#dd8a3a")
    line(c, [at(150, 132), at(40, 142), at(-50, 134)], 9, "#efdcb4")  # one that did not fit
    c.blot(*at(154, 131), 11, 8, CORAL[0])
    c.fresh("jar glass")
    c.facet([(286, 330), (334, 324), (320, 840), (282, 840)], 0, "#f3f7ee", alpha=0.75)
    c.facet([(350, 336), (366, 334), (356, 560), (346, 560)], 0, "#f3f7ee", alpha=0.6)
    c.facet([(606, 420), (624, 430), (622, 800), (604, 806)], 0, "#dfeae2", alpha=0.45)
    c.fresh("jar lid")
    with c.cut([(258, 206, 20), (642, 206, 20), (650, 304, 14), (250, 304, 14)], STEEL[0], 2):
        c.facet([(500, 190), (700, 190), (700, 320), (540, 320)], 0, STEEL[1], 130)
        c.facet([(240, 200), (660, 200), (660, 226), (240, 226)], 90, STEEL[2])
        for k in range(14):
            c.facet([(270 + k * 28, 236), (275 + k * 28, 236), (275 + k * 28, 296), (270 + k * 28, 296)], 0, STEEL[1], alpha=0.7)


@drawing(1500, 860, 460)
def ferry(c):
    """The boat that does not wait. Going away to the right, seen a little from behind."""
    navy, white, red = SEA, ("#ece4d2", "#b9b4ad", "#fffaf0"), CORAL
    c.fresh("ferry upper")
    line(c, [(980, 250), (980, 96)], 9, SLATE[0])
    line(c, [(948, 140), (1012, 140)], 6, SLATE[0])
    with c.cut([(520, 330, 6), (508, 168, 12), (628, 156, 12), (644, 330, 6)], red[0], 2.4):
        c.facet([(590, 130), (700, 130), (700, 350), (600, 350)], 0, red[1], 60)
        c.facet([(480, 130), (700, 130), (700, 196), (480, 204)], 90, SLATE[1])
        c.facet([(490, 200), (528, 200), (536, 350), (490, 350)], 0, red[2])
    with c.cut([(860, 330, 6), (872, 214, 10), (1074, 208, 10), (1112, 330, 6)], white[0], 2.4):
        c.facet([(1010, 190), (1160, 190), (1160, 350), (1030, 350)], 0, white[1], 80)
        c.facet([(868, 236), (1096, 230), (1104, 272), (866, 276)], 90, navy[1])
        for k in range(5):
            c.facet([(908 + k * 42, 228), (914 + k * 42, 228), (914 + k * 42, 280), (908 + k * 42, 280)], 0, white[0])
    c.fresh("ferry deck")
    with c.cut([(400, 470, 6), (404, 326, 8), (1130, 318, 8), (1196, 470, 6)], white[0], 2.4):
        c.facet([(1040, 300), (1220, 300), (1220, 480), (1080, 480)], 0, white[1], 120)
        c.facet([(380, 446), (1220, 446), (1220, 480), (380, 480)], 90, white[1])
        for k in range(12):
            with c.cut([(444 + k * 54, 372, 8), (476 + k * 54, 372, 8), (476 + k * 54, 414, 8), (444 + k * 54, 414, 8)], navy[1], 1.2):
                pass
    for x0, x1, y in ((404, 860, 318), (1112, 1290, 446)):
        line(c, [(x0, y - 34), (x1, y - 34)], 5, white[1])
        for k in range(int((x1 - x0) / 44)):
            line(c, [(x0 + 6 + k * 44, y - 34), (x0 + 6 + k * 44, y)], 4, white[1])
    # The hull, and the ramp they lower for sheep, lorries and one mobile library
    c.fresh("ferry stern")
    with c.cut([(196, 492, 6), (360, 462, 6), (380, 800, 6), (240, 800, 30)], navy[3], 2.6):
        c.facet([(224, 508), (342, 486), (352, 700), (250, 706)], 0, STEEL[1])
        for k in range(5):
            c.facet([(230, 540 + k * 34), (350, 522 + k * 34), (350, 528 + k * 34), (230, 546 + k * 34)], 90, STEEL[0])
    c.fresh("ferry hull")
    with c.cut([(352, 462, 6), (1210, 452, 40), (1386, 404, 10), (1300, 640, 90), (1230, 800, 30), (372, 800, 6)], navy[0], 2.8):
        c.facet([(1060, 380), (1420, 380), (1420, 820), (1120, 820), (1180, 600)], 0, navy[1], 200)
        c.facet([(330, 640), (1420, 620), (1420, 820), (330, 820)], 90, navy[1], 160)
        c.facet([(330, 500), (1400, 486), (1400, 500), (330, 514)], 90, white[0])
        c.facet([(330, 742), (1420, 736), (1420, 820), (330, 820)], 90, red[1])
    for u, v, w in ((160, 792, 300), (420, 806, 420), (900, 800, 420), (1210, 786, 180)):
        c.facet([(u, v, 6), (u + w * 0.4, v - 16, 30), (u + w, v - 2, 6), (u + w * 0.6, v + 18, 30)], 90, "#f3f1e4")


@drawing(900, 700, 420)
def chambre_valise(c):
    """Set down in the back of the van. It waits for the next boat."""
    suitcase(c, 450, 120, 720, 500)
    c.fresh("case marks")
    for x in (238, 662):
        for y in (150, 612):
            c.facet([(x - 28, y - 18), (x + 28, y - 18), (x + 28, y + 18), (x - 28, y + 18)], 0, "#e8cb8c")
    for x in (234, 666):
        c.blot(x, 262, 17, 13, "#e8cb8c")
    # A label from somewhere with a bus station
    at = rotated(470, 410, 6)
    with c.cut([at(-104, -58, 4), at(104, -58, 4), at(104, 58, 4), at(-104, 58, 4)], "#ecdfc2", 1.4):
        c.facet([at(-120, -70), at(120, -70), at(120, -36), at(-120, -36)], 90, TEAL[0])
        for k in range(3):
            c.facet([at(-78, -12 + k * 22), at(74 - k * 30, -12 + k * 22), at(74 - k * 30, -7 + k * 22), at(-78, -7 + k * 22)], 90, SEA[0])


if __name__ == "__main__":
    run(sys.argv[1:])
