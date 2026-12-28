"""Draws the tiling textures the whole land is printed with.

    uv run -q --with skia-python --with numpy --with scipy tools/draw/ground.py [preview.png]

src/island/brush.png    r: tufts of grass, g: planes of flat ink, b: wide soft wash
src/island/strokes.png  r: long planes along x, g: long thin lines (grey is no line), b: chips, each with its own tone (black is none)
src/island/facets.png   a carved surface. rg: which way each plane leans, b: its edges, pale on the ridge and dark in the crack
src/island/grain.png    crayon grain, its values spread evenly from 0 to 1
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
import skia
from brush import Canvas, grain
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

OUT = Path(__file__).parent.parent.parent / "src" / "island"
N = 1024
grey = lambda v: "#" + f"{int(np.clip(v, 0, 1) * 255):02x}" * 3
big = lambda a: np.tile(a, (2, 2))


class Torus(Canvas):
    """A canvas whose edges meet: every mark that runs off one side comes back on the other."""

    def __init__(self, seed, ground):
        super().__init__(N, N, seed)
        self.c.clear(skia.Color(*[int(ground * 255)] * 3))

    def wrapped(self, mark, *args, **kw):
        page, rec = self.c, skia.PictureRecorder()
        self.c = rec.beginRecording(skia.Rect.MakeLTRB(-N, -N, 2 * N, 2 * N))
        getattr(Canvas, mark)(self, *args, **kw)
        self.c, picture = page, rec.finishRecordingAsPicture()
        for dx in (-N, 0, N):
            for dy in (-N, 0, N):
                page.save()
                page.translate(dx, dy)
                page.drawPicture(picture)
                page.restore()

    def tint(self, hexa, spread=0.05):
        v = int(hexa[1:3], 16) / 255 + self.rng.normal(0, spread)
        return skia.Color4f(*[float(np.clip(v, 0, 1))] * 3, 1)

    def channel(self):
        return self.pixels()[..., 0].astype(float) / 255


def run(c, x, y, length, width, value, sway=0.02, up=False, **kw):
    """One mark along x (or standing up), slightly bowed."""
    k = np.linspace(0, 1, 5)
    bow = np.cumsum(c.rng.normal(0, sway, 5)) * length
    pts = [(x + a * length, y + b) for a, b in zip(k, bow)]
    c.wrapped("stroke", [(b[1] - y + x, y - (b[0] - x)) for b in pts] if up else pts, width, grey(value), **kw)


class Cells:
    """The square cut into planes. long: how many times wider than tall a plane is."""

    def __init__(self, count, seed, long=1.0, wobble=5):
        self.rng = rng = np.random.default_rng(seed)
        squash = np.array([1, long])
        pts = rng.uniform(0, N, (count, 2))
        for _ in range(3):  # push them apart a little, so none is a splinter
            near = cKDTree(pts * squash, boxsize=np.array([N, N * long]) + 1e-6).query(pts * squash, 2)[1][:, 1]
            gap = (pts - pts[near] + N / 2) % N - N / 2
            pts = (pts + gap * 0.18) % N
        y, x = np.mgrid[0:N, 0:N].astype(float)
        bend = [big(np.roll(gaussian_filter(rng.normal(size=(N, N)), 22, mode="wrap"), k, 0))[:N, :N] for k in (0, 400)]
        at = np.stack([x + bend[0] / bend[0].std() * wobble, y + bend[1] / bend[1].std() * wobble], -1) % N
        self.d, self.id = cKDTree(pts * squash, boxsize=np.array([N, N * long]) + 1e-6).query(at * squash, 2)
        a, b = pts[self.id[..., 0]], pts[self.id[..., 1]]
        self.across = ((b - a + N / 2) % N - N / 2) * squash
        self.edge = (self.d[..., 1] ** 2 - self.d[..., 0] ** 2) / (2 * np.linalg.norm(self.across, axis=-1) + 1e-6)  # pixels to the border
        self.out = ((at - a + N / 2) % N - N / 2)
        self.count = count

    def tones(self, fade=0.35):
        """Each plane its own tone, thinning out in grain from one side to the other."""
        rng = self.rng
        tone, turn = rng.permutation(self.count) / self.count, rng.uniform(0, 6.28, self.count)
        i = self.id[..., 0]
        lean = (self.out[..., 0] * np.cos(turn[i]) + self.out[..., 1] * np.sin(turn[i])) / np.sqrt(N * N / self.count)
        g = big(grain())
        inks = np.clip(tone[i] * (1 - fade) + fade * (0.5 + lean), 0, 1) * 5
        return np.clip((np.floor(inks) + (inks % 1 * 1.6 - 0.3 > g)) / 5, 0, 1)


def tufts(seed=13):
    c = Torus(seed, 0.5)
    rng = c.rng
    for _ in range(330):  # a few blades from one root, then nothing for a while
        x, y, pale = *rng.uniform(0, N, 2), rng.random() < 0.6
        for k in range(rng.integers(3, 7)):
            run(c, x + rng.normal(0, 9), y + rng.normal(0, 4), rng.uniform(26, 74), rng.uniform(4, 8), rng.uniform(0.72, 0.98) if pale else rng.uniform(0.08, 0.3), sway=0.07, up=True, dry=0.3, taper=1)
    return c.channel()


def planes():
    return Cells(130, 3, 1.5).tones()


def long():
    return Cells(120, 9, 5, 3).tones(0.5)


def lines(seed=5):
    c = Torus(seed, 0.5)
    rng = c.rng
    for _ in range(46):
        run(c, *rng.uniform(0, N, 2), rng.uniform(120, 620), rng.uniform(3, 7), rng.choice([0.16, 0.24, 0.82, 0.94]), sway=0.012, dry=0.4, taper=0.9)
    return c.channel()


def chips(seed=8):
    c = Torus(seed, 0)
    rng, placed = c.rng, []
    for _ in range(16000):
        s = rng.choice([8, 12, 18], p=[0.5, 0.35, 0.15]) * rng.uniform(0.8, 1.2)
        p = rng.uniform(0, N, 2)
        if any(np.hypot(*(((p - q + N / 2) % N) - N / 2)) < (s + r) * 1.05 for q, r in placed):
            continue
        placed.append((p, s))
        c.wrapped("dabs", skia.Path().addRect(skia.Rect.MakeXYWH(*map(float, p), 0.01, 0.01).makeOutset(0.5, 0.5)), [grey(rng.uniform(0.3, 1))], 1, s, long=rng.uniform(1.2, 2), spread=0.03)
    return c.channel()


def wash(seed=34):
    rng = np.random.default_rng(seed)
    a = sum(k * (lambda t: t / t.std())(gaussian_filter(rng.normal(size=(N, N)), s, mode="wrap")) for s, k in ((95, 0.85), (34, 0.4), (12, 0.12)))
    return np.clip(0.5 + a / a.std() * 0.17, 0, 1)


def facets(seed=61):
    """Two cuts: big planes, and smaller ones that only break some of them."""
    one, two = Cells(70, seed, 0.75, 7), Cells(330, seed + 1, 0.7, 4)
    tilt = np.zeros((N, N, 2))
    pale = np.full((N, N), 0.5)
    chosen = np.random.default_rng(seed).random(one.count) < 0.55
    broken = chosen[one.id[..., 0]]
    for cells, k, only in ((one, 1.0, None), (two, 0.62, broken)):
        lean = cells.rng.normal(0, 0.5, (cells.count, 2))
        t = lean[cells.id[..., 0]] * k
        # Which of the two planes is higher at this border: a ridge catches light, a crack holds the dark
        i, j = cells.id[..., 0], cells.id[..., 1]
        way = cells.across / (np.linalg.norm(cells.across, axis=-1, keepdims=True) + 1e-6)
        fold = ((lean[i] - lean[j]) * way).sum(-1) * k
        width = 2.4 if only is None else 1.6
        line = np.exp(-((cells.edge / width) ** 2)) * np.clip(-fold * 1.1, -0.5, 0.5)
        deep = np.exp(-cells.edge / (width * 12)) * np.clip(-fold, -1, 0) * 0.3  # the dark gathers beside a crack
        if only is not None:
            t, line, deep = t * only[..., None], line * only, deep * only
        tilt += t
        pale = pale + line + deep
    return np.clip(0.5 + tilt * 0.36, 0, 1), np.clip(pale, 0, 1)


def save(name, *channels):
    a = np.dstack(channels)
    px = np.dstack([(np.clip(a, 0, 1) * 255).astype(np.uint8), np.full(a.shape[:2], 255, np.uint8)]).copy()
    skia.Image.fromarray(px, skia.kRGBA_8888_ColorType).save(str(OUT / name), skia.kPNG)


if __name__ == "__main__":
    with ProcessPoolExecutor() as pool:
        jobs = [pool.submit(f) for f in (tufts, planes, wash, long, lines, chips, facets)]
        *sheet, (lean, edge) = [j.result() for j in jobs]
    sheet += [lean[..., 0], lean[..., 1], edge]
    save("brush.png", *sheet[:3])
    save("strokes.png", *sheet[3:6])
    save("facets.png", *sheet[6:9])
    save("grain.png", *[grain()] * 3)
    if len(sys.argv) > 1:
        a = (np.vstack([np.hstack(sheet[k:k + 3]) for k in (0, 3, 6)]) * 255).astype(np.uint8)
        skia.Image.fromarray(np.dstack([a, a, a, np.full_like(a, 255)]).copy(), skia.kRGBA_8888_ColorType).save(sys.argv[1], skia.kPNG)
