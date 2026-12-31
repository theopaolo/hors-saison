"""The postman, at the wheel of his van. uv run -q --with skia-python --with numpy tools/draw/postman.py

Three quarters, to the right: he looks at you as he goes by. The game turns him over when you stand on his other side.
"""
import sys

import figure
from figure import drawing, rotated, run
from people import OPEN
from people3 import face, line, neck

figure.DRAWINGS.clear()  # people3.py brings its own along

SKIN = ("#d39b7c", "#a86f5f", "#f1cbab", "#5a363c")
HAIR = ("#6d5a50", "#47393a", "#9a8472")
SERGE = ("#3d5573", "#263951", "#7f97ad", "#1b283a")
CAP = ("#2f4360", "#1d2b42", "#5f7a97")
PIPING = "#b8463c"
SHIRT = ("#d9dfe0", "#9fb0b8", "#f6f7f2")


def shoulders(c):
    c.fresh("postman body")
    with c.cut([(120, 980), (140, 850, 70), (250, 764, 70), (390, 722), (590, 720), (716, 768, 70), (802, 866, 60), (820, 980)], SERGE[0], 3):
        c.facet([(606, 690), (900, 690), (900, 990), (680, 990), (650, 850)], 0, SERGE[1], 330)
        c.facet([(90, 990), (112, 830), (270, 740), (236, 800), (176, 858), (160, 990)], 0, SERGE[2])
    neck(c, "postman", SKIN, 404, 566)
    c.fresh("postman shirt")
    with c.cut([(392, 716, 8), (500, 800, 10), (590, 716, 8), (606, 760, 10), (520, 990), (478, 990), (380, 770, 10)], SHIRT[0], 1.8):
        c.facet([(540, 700), (640, 700), (620, 990), (510, 990)], 0, SHIRT[1])
        c.facet([(486, 800), (516, 800), (536, 1000), (470, 1000)], 90, CAP[0])
    for s in ([(384, 712, 8), (356, 772, 10), (430, 990), (486, 990)], [(598, 712, 8), (632, 772, 10), (572, 990), (512, 990)]):
        with c.cut(s, SERGE[1], 1.8):
            c.facet([(p[0] - 14, p[1]) for p in s], 0, SERGE[0])


def head(c, mood="calm", shut=False):
    c.fresh("postman hair")
    with c.cut([(330, 330, 20), (300, 420, 20), (318, 540, 16), (356, 560, 10), (384, 470, 10), (420, 330)], HAIR[1], 2):
        c.facet([(300, 330), (344, 330), (330, 540), (300, 540)], 0, HAIR[0])
    face(c, "postman", SKIN, "#c8604f", 0.45, mood, HAIR[1], 1, 8 if mood == "smile" else 0, 1.12, shut=shut)
    c.fresh("postman moustache")
    with c.cut([(462, 604, 8), (494, 572, 18), (548, 562, 8), (606, 564, 16), (640, 588, 8), (610, 604, 12), (552, 596, 8), (506, 612, 14)], HAIR[0], 2):
        c.facet([(556, 550), (660, 550), (660, 620), (540, 620)], 0, HAIR[1])
        c.facet([(470, 598), (500, 570), (548, 562), (520, 582), (480, 606)], 90, HAIR[2])
    cap(c)


def cap(c):
    """Soft crown, red piping, and a peak that has seen weather."""
    c.fresh("postman cap")
    with c.cut([(300, 366, 12), (276, 268, 50), (330, 176, 70), (470, 142, 90), (616, 172, 70), (676, 254, 40), (654, 350, 12), (520, 322, 60), (400, 334, 60)], CAP[0], 2.4):
        c.facet([(566, 130), (720, 130), (720, 380), (640, 380), (612, 260)], 0, CAP[1], 170)
        c.facet([(262, 330), (290, 230), (350, 168), (470, 140), (392, 200), (340, 280), (330, 360)], 0, CAP[2])
    with c.cut([(302, 372, 6), (300, 330, 6), (404, 298, 60), (524, 288, 60), (656, 316, 6), (656, 354, 6), (520, 326, 60), (404, 338, 60)], CAP[1], 1.6):
        c.facet([(290, 330), (404, 296), (524, 286), (670, 314), (670, 324), (524, 297), (404, 307), (290, 342)], 90, PIPING)
    with c.cut([(452, 330, 8), (560, 318, 40), (668, 340, 10), (716, 394, 14), (660, 392, 30), (560, 366, 40), (470, 372, 10)], "#20242f", 1.8):
        c.facet([(470, 336), (560, 324), (650, 342), (664, 354), (560, 336), (476, 346)], 90, "#6d7a8a")
    c.blot(560, 262, 17, 20, "#d9b765")


def salute(c, k):
    """A hand off the wheel, on the side of the middle of the van: on the other, the post of the windscreen hides it."""
    x, y, turn = (150, 400, -84) if not k else (120, 410, -108)
    c.fresh("postman hand")
    c.hand(x, y, 124, turn, [(-v, -a, long) for v, a, long in OPEN], SKIN, thumb=(-0.1, 0.3, 58, 0.6))
    at = rotated(x, y, turn)
    wrist = at(-58, 0)
    with c.woolly([(250, 1010), (150 + k * 4, 740), wrist], (176, 150, 112), SERGE, (4, 60, 14), 2.5):
        pass
    c.cuff([(150 + k * 4, 740), wrist], 108, SERGE[1], 26)
    line(c, [at(-86, -52), at(-86, 52)], 7, PIPING)


for suffix, how in {"": {}, "-cligne": dict(shut=True), "-salue": dict(mood="smile", hand=0), "-salue-2": dict(mood="smile", hand=1)}.items():
    @drawing(900, 900, 420, name="facteur" + suffix, crop=(0, 110, 880, 900), **how)
    def postman(c, mood="calm", shut=False, hand=None):
        shoulders(c)
        head(c, mood, shut)
        if hand is not None:
            salute(c, hand)

drawing(900, 900, 440, name="objet-casquette", crop=(261, 33, 731, 503))(cap)  # on the hook at Rhona's

if __name__ == "__main__":
    run(sys.argv[1:])
