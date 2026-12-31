"""The hens of the Hillman. uv run -q --with skia-python --with numpy tools/draw/hens.py

The red one is drawn in people3.py, as Doctor Fraser. Here are the steps she never takes, and two of her colleagues.
"""
import sys

import figure
import people3
from figure import drawing, run
from people3 import YELLOW, hen, line

figure.DRAWINGS.clear()  # people3.py brings its own along

INKS = {"": people3.HEN, "-blanche": ("#e6dcc6", "#b9a996", "#fbf5e6"), "-noire": ("#4a4350", "#2f2a38", "#76707c")}
REST = ((400, 0), (470, 0))
LEGS = {"-pas-1": ((372, 0), (500, 26)), "-pas-2": ((436, 26), (436, 0))}  # where each foot is, and how high


def bird(c, pose, inks):
    """A whole hen, feet at 800, as in fraser()."""
    people3.HEN = inks
    if pose in ("-assise", "-dort"):
        with c.moved(0, 172, 0, (450, 500), 1):
            hen(c, 470, 420, 1.0)
            if pose == "-dort":
                c.facet([(494, 296), (532, 290), (532, 299), (494, 305)], 90, inks[1])
        return
    (near, up), (far, off) = LEGS.get(pose, REST)
    for hip, foot, lift, ink in ((470, far, off, YELLOW[1]), (400, near, up, YELLOW[0])):
        line(c, [(hip, 600), ((hip + foot) / 2 + 8, 700 - lift / 2), (foot - 2, 786 - lift)], 15, ink)
        for dx in (-34, 14, 46):
            line(c, [(foot - 2, 780 - lift), (foot + dx, 798 - lift)], 11, ink)
    turn = {"-regarde": -7, "-picore": 52, "-picore-2": 60, "-pas-1": 5, "-pas-2": -4}.get(pose, 0)
    peck = pose.startswith("-picore")
    with c.moved(30 if peck else 0, 60 if peck else 0, turn, (420, 560), 1):
        hen(c, 470, 420, 0.94)


for who, inks in INKS.items():
    for pose in ("-pas-1", "-pas-2") if not who else ("", "-assise", "-dort", "-regarde", "-picore", "-picore-2", "-pas-1", "-pas-2"):
        drawing(900, 900, 360, name="poule" + who + pose, crop=(90, 60, 760, 810), pose=pose, inks=inks)(bird)

if __name__ == "__main__":
    run(sys.argv[1:])
