"""Bakes Lossay into src/island/ from the painted map and the traced roads.

Run: uv run --with numpy --with scipy --with pillow tools/island/build.py
Reads map.jpg (outline and land cover) and lossay.json (roads, walks with real elevations).
Writes height.bin, cover.png, lines.png, roads.json and a relief preview. The brush textures come from tools/draw/ground.py.
"""
import json
import sys
import zlib
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree

HERE = Path(__file__).parent
OUT = HERE.parent.parent / 'src' / 'island'
OUT.mkdir(exist_ok=True)

UNIT = 5.0  # metres per map unit
RISE = 0.55  # the island is half its real width, so its hills are lower too
CELL = 4.0  # metres between height samples
U0, V0 = 60.0, 95.0  # top left corner of the map, in map units
NX, NZ = 1051, 663
LOW, HIGH = -12.0, 244.0  # range stored in height.bin

data = json.loads((HERE / 'lossay.json').read_text())
rng = np.random.default_rng(1884)
iu = np.arange(NX) * CELL / UNIT + U0
iv = np.arange(NZ) * CELL / UNIT + V0
U, V = np.meshgrid(iu, iv)


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (b - a) * t


def noise(wavelength, shape=(NZ, NX), cell=CELL):
    """Smooth noise in -1..1 with the given wavelength in metres."""
    k = wavelength / cell
    h, w = int(shape[0] / k) + 4, int(shape[1] / k) + 4
    g = rng.uniform(-1, 1, (h, w))
    yy, xx = np.meshgrid(np.arange(shape[0]) / k + 1, np.arange(shape[1]) / k + 1, indexing='ij')
    return nd.map_coordinates(g, [yy, xx], order=3) * 1.25


def fbm(wavelength, octaves=4):
    return sum(noise(wavelength / 2**i) * 0.5**i for i in range(octaves)) / 1.9


# ---------------------------------------------------------------- outline and land cover, from the painting
img = np.asarray(Image.open(HERE / 'map.jpg').convert('RGB')).astype(float) / 255
soft = nd.gaussian_filter(img, (1.6, 1.6, 0))
r, g, b = soft[..., 0], soft[..., 1], soft[..., 2]
land = (b - r) < 0.035
land = nd.binary_opening(land, iterations=2)
labels, n = nd.label(land)
sizes = nd.sum(land, labels, range(1, n + 1))
land = np.isin(labels, [i + 1 for i in range(n) if sizes[i] > 250])
land = nd.binary_fill_holes(land)
land = nd.gaussian_filter(land.astype(float), 2.2) > 0.5
PX = UNIT / 2  # metres per map pixel
inside = nd.distance_transform_edt(land) * PX
outside, (ny, nx) = nd.distance_transform_edt(~land, return_indices=True)
outside *= PX

wide = nd.gaussian_filter(img, (3.5, 3.5, 0))
hi, lo = wide.max(-1), wide.min(-1)
sat = (hi - lo) / np.maximum(hi, 0.02)
hue = np.degrees(np.arctan2(np.sqrt(3) * (wide[..., 1] - wide[..., 2]), 2 * wide[..., 0] - wide[..., 1] - wide[..., 2]))
rock = step(0.34, 0.2, sat) * land
moor = step(52, 32, hue) * (1 - rock) * land
sand = step(0.62, 0.74, hi) * step(0.4, 0.28, sat) * land
yy, xx = np.mgrid[0 : img.shape[0], 0 : img.shape[1]]
wood_box = (np.abs(xx - 1290) < 100) & (np.abs(yy - 300) < 66)
wood = wood_box & (soft[..., 1] > soft[..., 0] * 1.18) & (hi < 0.36)
wood = nd.binary_fill_holes(nd.binary_closing(wood, iterations=6))
rock[wood] = 0
# How cliff-like the nearest shore is, read as the amount of grey right behind it
_, (cy, cx) = nd.distance_transform_edt(~(land & (inside < PX * 2)), return_indices=True)
grey = nd.gaussian_filter(rock * (inside < 60), 7) / (nd.gaussian_filter(land * (inside < 60) * 1.0, 7) + 0.02)
cliff_px = nd.gaussian_filter(step(0.22, 0.6, grey)[cy, cx], 5)

grid = [(V - V0) * 2, (U - U0) * 2]


def sample(a, sigma=0.0):
    a = a.astype(float)
    return nd.map_coordinates(nd.gaussian_filter(a, sigma) if sigma else a, grid, order=1, mode='nearest')


d_in, d_out = sample(inside), sample(outside)
is_land = d_in > d_out
cliff = sample(cliff_px)
cliff *= 1 - np.exp(-((np.hypot(U - 848, V - 414) / 15) ** 4))  # the pier needs a way down
sandy = np.clip(sample(nd.gaussian_filter((nd.maximum_filter(sand, 23) > 0.4).astype(float), 8)) * 1.15, 0, 1)
COVER_ROCK, COVER_MOOR, WOOD = sample(rock, 1.5), sample(moor, 2.5), sample(wood)

# ---------------------------------------------------------------- lie of the land, real metres
anchors = [
    (792, 372, 35), (820, 390, 22), (840, 408, 8), (850, 405, 10), (842, 420, 8), (760, 330, 62), (720, 348, 82), (700, 262, 130), (700, 235, 120), (640, 240, 150),
    (640, 300, 150), (600, 300, 170), (520, 300, 62), (500, 262, 55), (478, 262, 53), (385, 290, 12), (400, 297, 20), (430, 298, 34),
    (480, 300, 55), (488, 350, 60), (450, 332, 45), (400, 336, 42), (350, 344, 40), (300, 380, 45), (292, 392, 48), (280, 430, 34),
    (262, 449, 14), (212, 322, 22), (230, 330, 28), (330, 325, 36), (528, 462, 66), (540, 426, 80), (513, 382, 62), (606, 512, 49),
    (570, 550, 52), (568, 562, 60), (577, 586, 30), (598, 462, 112), (630, 456, 160), (620, 396, 150), (660, 343, 135), (642, 381, 138),
    (627, 394, 142), (592, 432, 104), (760, 400, 42), (700, 400, 92), (690, 430, 84), (735, 425, 52), (800, 330, 40), (790, 290, 52),
    (840, 350, 42), (526, 166, 30), (500, 175, 35), (484, 206, 60), (485, 235, 57), (560, 172, 62), (620, 185, 74), (680, 205, 92),
    (760, 230, 62), (555, 440, 84), (450, 482, 58), (400, 486, 48), (350, 492, 38), (330, 430, 58), (500, 430, 70), (310, 460, 40),
]
for walk in data['walks']:
    if walk['k'] in ('chapel', 'phone', 'stones'):
        pts, e = np.array(walk['p']), walk['e']
        s = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
        for t in np.linspace(0.05, 0.92, 7):
            anchors.append((np.interp(t * s[-1], s, pts[:, 0]), np.interp(t * s[-1], s, pts[:, 1]), e[int(t * (len(e) - 1))]))
anchors = np.array(anchors, float)
coarse_u, coarse_v = np.meshgrid(np.linspace(U.min(), U.max(), 140), np.linspace(V.min(), V.max(), 90))
rbf = RBFInterpolator(anchors[:, :2], anchors[:, 2], kernel='thin_plate_spline', smoothing=60)
inland = rbf(np.c_[coarse_u.ravel(), coarse_v.ravel()]).reshape(coarse_u.shape)
inland = nd.map_coordinates(inland, [(V - V.min()) / (V.max() - V.min()) * 89, (U - U.min()) / (U.max() - U.min()) * 139], order=3)
inland = np.clip(inland, 8, 190)

# The Kettle: a long escarpment, sheer to the west, falling gently to the east
wob = fbm(520, 4) * 5
crest_v = [205, 220, 260, 305, 355, 390, 420, 436]
crest_u = np.interp(V, crest_v, [532, 537, 546, 553, 560, 567, 571, 574]) + wob
crest_h = np.interp(V, crest_v, [60, 205, 285, 322, 342, 318, 215, 60]) + fbm(300, 3) * 16
s = U - crest_u
t = np.clip(-s / 46, 0, 1)
face = np.where(t < 0.12, 1 - t / 0.12 * 0.46, 0.54 * (1 - np.clip((t - 0.12) / 0.88, 0, 1)) ** 1.8)
dip = np.exp(-np.clip(s, 0, None) / 92)
kettle = np.where(s < 0, face, dip)
ends = step(196, 222, V) * step(446, 418, V)
h = inland + np.clip(crest_h - inland, 0, None) * kettle * ends

# The horseshoe: a ridge curling around a hollow
ridge = np.array([(350, 466, 120), (374, 436, 210), (398, 408, 290), (424, 387, 352), (450, 380, 360), (474, 388, 330), (487, 408, 262), (482, 432, 170), (466, 450, 100)], float)
ts = np.linspace(0, 1, 260)
arc = np.r_[0, np.cumsum(np.hypot(*np.diff(ridge[:, :2], axis=0).T))]
arc /= arc[-1]
rp = np.c_[[nd.gaussian_filter1d(np.interp(ts, arc, ridge[:, i]), 9, mode='nearest') for i in range(3)]].T
reach = np.array([np.hypot(U + wob - a, V + wob * 0.6 - b) for a, b in rp[::4, :2]])
dist = reach.min(0)
# Blend the ridge heights around the nearest point, a hard nearest leaves a seam where the two arms meet
pullw = np.exp(-(reach - dist) / 7)
ridge_top = np.tensordot(rp[::4, 2], pullw, 1) / pullw.sum(0)
del reach, pullw
in_bowl = step(30, 8, np.hypot(U - 440, V - 418))
top = ridge_top + fbm(160, 3) * 20
h = np.maximum(h, 0) + np.clip(top - h, 0, None) * np.exp(-((dist / mix(33, 17, in_bowl)) ** 1.35))

# The headland above the beach, on its own so it can be climbed
hr = np.hypot((U - 349) * 0.95, V - 289.5) + noise(90) * 0.8
h += 92 * np.exp(-((np.clip(hr, 0, None) / 12.5) ** 2.8))

h *= RISE  # from here on, game metres

# ---------------------------------------------------------------- ground detail
rough = np.clip(0.35 + COVER_ROCK * 1.0 + step(40, 120, h) * 0.5, 0, 1.5)
h += fbm(300, 4) * 7 * step(20, 160, d_in)
h += (1 - np.abs(fbm(120, 4)) * 2) * 6 * rough * step(15, 90, d_in) - 3 * rough
h += fbm(46, 3) * 1.7 * step(10, 60, d_in) * (0.5 + rough)

# Basalt ledges, the stepped look of Skye
ledge = 10.5
q = h / ledge + fbm(360, 3) * 1.7
fr = q - np.floor(q)
hard = step(14, 34, h) * np.clip(0.25 + COVER_ROCK + step(60, 110, h) * 0.6, 0, 1)
headland = step(17, 11, np.hypot(U - 349, V - 289.5))
hard = np.maximum(hard, headland * step(7, 14, h) * 1.15)
h += hard * (step(0.3, 0.72, fr) - fr) * ledge * 0.62
h += fbm(22, 2) * 0.55 * rough * step(8, 30, d_in)

# ---------------------------------------------------------------- shore
d_wob = d_in + noise(70) * 5 * step(2, 20, d_in) + noise(24) * 2.5 * step(1, 8, d_in)
gentle = np.maximum(h, 2) * (1 - np.exp(-np.clip(d_wob, 0, None) / 75)) + np.clip(d_wob, 0, 12) * 0.06
cliff_top = np.minimum(np.maximum(h, 12), 24 + fbm(200, 3) * 9)
sheer = cliff_top * step(0, 17, d_wob) ** 0.7
sheer = mix(sheer, np.maximum(h, sheer), step(14, 90, d_wob))
beach = np.where(d_in < 58, d_in * 0.052, 3.0 + (d_in - 58) * 0.11)
shore = mix(gentle, sheer, np.clip(cliff, 0, 1))
shore = mix(shore, np.minimum(shore, beach), sandy * step(95, 40, d_in))
sea = -np.minimum(d_out * mix(mix(0.13, 0.55, cliff), 0.035, sandy) + 0.02, 11.5)
h = np.where(is_land, np.maximum(shore, 0.06), sea)
skerry = is_land & (U < 130)
h = np.where(skerry, step(0, 14, d_in) * 8 + fbm(20, 2) * 2 * step(4, 14, d_in) + d_in * 0.12, h)

# ---------------------------------------------------------------- roads: one graph out of the traced loops
STEP = 4.0
world = lambda p: (np.asarray(p, float) - [480, 360]) * UNIT
nodes, links = [], []  # samples in metres, pairs of neighbours


def dense(p, gap):
    p = np.asarray(p, float)
    p = p[np.r_[True, np.hypot(*np.diff(p, axis=0).T) > 1e-6]]
    a = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
    n = max(2, int(round(a[-1] / gap)) + 1)
    return np.c_[np.interp(np.linspace(0, a[-1], n), a, p[:, 0]), np.interp(np.linspace(0, a[-1], n), a, p[:, 1])]


def ease(p, sigma):
    """Round the corners but keep both ends where they are."""
    n = len(p)
    if n < 5:
        return p
    ext = np.r_[2 * p[0] - p[1:n][::-1], p, 2 * p[-1] - p[: n - 1][::-1]]
    return nd.gaussian_filter1d(ext, min(sigma, n / 3), axis=0)[n - 1 : 2 * n - 1]


runs = []
for road in data['roads']:
    line = dense(world(road), 1.0)
    if nodes:
        tree = cKDTree(np.array(nodes))
        gap, idx = tree.query(line)
        fresh = gap > 9.0
    else:
        idx, fresh = np.zeros(len(line), int), np.ones(len(line), bool)
    lab, count = nd.label(fresh)
    for k in range(1, count + 1):
        w = np.where(lab == k)[0]
        if len(w) < 14:
            continue
        first = int(idx[w[0] - 1]) if w[0] > 0 else None
        last = int(idx[w[-1] + 1]) if w[-1] + 1 < len(line) else None
        pts = line[w]
        if first is not None:
            pts = np.r_[[nodes[first]], pts]
        if last is not None:
            pts = np.r_[pts, [nodes[last]]]
        pts = dense(ease(dense(pts, 1.0), 17), STEP)
        ids = []
        for i, p in enumerate(pts):
            if i == 0 and first is not None:
                ids.append(first)
            elif i == len(pts) - 1 and last is not None:
                ids.append(last)
            else:
                nodes.append(p)
                ids.append(len(nodes) - 1)
        links += list(zip(ids, ids[1:]))
        runs.append(ids)
P = np.array(nodes)
L = np.array(links)


def ground(field, p):
    return nd.map_coordinates(field, [(p[:, 1] / UNIT + 360 - V0) * UNIT / CELL, (p[:, 0] / UNIT + 480 - U0) * UNIT / CELL], order=1)


want = np.maximum(ground(nd.gaussian_filter(h, 5), P), 3.4)
want[np.hypot(*(P - world([(846, 412)])).T) < 26] = 2.9
y = want.copy()
deg = np.bincount(L.ravel(), minlength=len(P)).astype(float)
pull = np.full(len(P), 0.02)
for i in range(4000):
    acc = np.zeros(len(P))
    np.add.at(acc, L[:, 0], y[L[:, 1]])
    np.add.at(acc, L[:, 1], y[L[:, 0]])
    y = (1 - pull) * acc / deg + pull * want
    if i % 200 == 199:  # let go of the ground where the road would be too steep
        steep = np.abs(y[L[:, 0]] - y[L[:, 1]]) / STEP > 0.13
        pull[np.unique(L[steep])] *= 0.55
y = np.maximum(y, 2.6)
grade = np.abs(y[L[:, 0]] - y[L[:, 1]]) / np.maximum(np.hypot(*(P[L[:, 0]] - P[L[:, 1]]).T), 1)

HALF = 2.45
seg = np.concatenate([mix(np.c_[P, y][L[:, 0]], np.c_[P, y][L[:, 1]], f) for f in (0, 0.25, 0.5, 0.75)])
X, Z = (U - 480) * UNIT, (V - 360) * UNIT
d_road, near = cKDTree(seg[:, :2]).query(np.c_[X.ravel(), Z.ravel()], distance_upper_bound=46)
near = np.where(near == len(seg), 0, near)
d_road, y_road = d_road.reshape(U.shape), seg[near, 2].reshape(U.shape)
drop = np.abs(h - y_road)
bank = np.clip(9 + drop * 1.5, 9, 34)
bed = 1 - step(HALF + 2.2, HALF + 2.2 + bank, np.minimum(d_road, 60))
h = np.where(d_road < 46, mix(h, y_road - 0.04, bed), h)

# ---------------------------------------------------------------- footpaths
paths = [ease(dense(world(w['p']), 1.0), 5) for w in data['walks']]
walked = np.concatenate(paths)

# ---------------------------------------------------------------- files
OUTS = {}
code = np.clip((h - LOW) / (HIGH - LOW) * 65535, 0, 65535).round().astype(np.uint16)
# Not a PNG: some browsers add noise to canvas pixels, and one bit of the high byte is a metre.
# Row differences, high bytes then low bytes, deflated.
delta = np.diff(code.astype(int), axis=1, prepend=0).astype(np.int64) & 0xFFFF
(OUT / 'height.bin').write_bytes(zlib.compress((delta >> 8).astype(np.uint8).tobytes() + (delta & 255).astype(np.uint8).tobytes(), 9))

gz, gx = np.gradient(h, CELL)
slope = np.hypot(gx, gz)
stone = np.clip(np.maximum(COVER_ROCK * 0.8, step(0.55, 1.0, slope)), 0, 1) * (1 - sandy * step(70, 40, d_in))
sand_out = np.clip(sandy * step(4.6, 3.0, h) * step(-6, -1, h) * 1.2, 0, 1)
Image.fromarray((np.dstack([stone, COVER_MOOR, sand_out]) * 255).round().astype(np.uint8)).save(OUT / 'cover.png', optimize=True)

FX, FZ = 2100, 1325  # 2 m per texel
fx, fz = np.meshgrid((np.arange(FX) + 0.5) * 2 - 2100, (np.arange(FZ) + 0.5) * 2 - 1325)
q = np.c_[fx.ravel(), fz.ravel()]
fine = np.concatenate([mix(P[L[:, 0]], P[L[:, 1]], f) for f in np.arange(0, 1, 0.125)])

T = np.zeros_like(P)
for ids in runs:
    c = P[ids]
    T[ids] = np.gradient(c, axis=0)
T /= np.maximum(np.hypot(*T.T), 1e-6)[:, None]
R = np.c_[-T[:, 1], T[:, 0]]
_, at = cKDTree(P).query(world(data['passing']))
at = np.unique(at)
bays = np.concatenate([P[i] + R[i] * 3.5 + T[i] * np.linspace(-7, 7, 15)[:, None] for i in at])
ends = [i for i in range(len(P)) if deg[i] == 1]
rings = np.concatenate([P[i] + np.c_[np.cos(a), np.sin(a)] * 4.6 for i in ends for a in [np.linspace(0, 6.28, 26)]] + [P[ends]])
d1 = cKDTree(np.r_[fine, bays, rings]).query(q, distance_upper_bound=16)[0]
d2 = cKDTree(walked).query(q, distance_upper_bound=16)[0]
enc = lambda d: (np.clip(np.minimum(d, 16) / 16, 0, 1) * 255).round().astype(np.uint8).reshape(FZ, FX)
wood_fine = nd.map_coordinates(WOOD, [(fz.ravel() + 1325) / CELL, (fx.ravel() + 2100) / CELL], order=1).reshape(FZ, FX)
Image.fromarray(np.dstack([enc(d1), enc(d2), (wood_fine * 255).astype(np.uint8)])).save(OUT / 'lines.png', optimize=True)

width = np.full(len(P), HALF)
for i in at:
    width += 0  # lay-bys widen the samples around them
    d = np.hypot(*(P - P[i]).T)
    width = np.maximum(width, HALF + 3.2 * step(13, 6, d))
for i in ends:
    width = np.maximum(width, HALF + 3.6 * step(9, 4, np.hypot(*(P - P[i]).T)))

# The postman's round. He leaves from Rhona's in the south, fetches the sacks at the pier, sorts them at Hector's in the west
# and comes home. Three times the road ends and he goes back the way he came: at the phone box, the pier and the lighthouse.
adj = {}
for a, b in links:
    adj.setdefault(a, []).append(b)
    adj.setdefault(b, []).append(a)


def route(a, b):
    from heapq import heappop, heappush
    seen, heap, back = {a: 0}, [(0, a)], {}
    while heap:
        c, i = heappop(heap)
        if i == b:
            break
        for j in adj[i]:
            n = c + np.hypot(*(P[i] - P[j]))
            if n < seen.get(j, 1e9):
                seen[j], back[j] = n, i
                heappush(heap, (n, j))
    out = [b]
    while out[-1] != a:
        out.append(back[out[-1]])
    return out[::-1]


find = lambda u, v: int(cKDTree(P).query(world([(u, v)]))[1][0])
stops = [find(*at) for at in [(542, 487), (558, 448), (622, 407), (719, 347), (846, 412), (719, 347), (695, 287), (566, 338), (622, 407),
                              (541, 426), (478, 337), (292, 392), (249, 325), (212, 322), (384, 290), (457, 291), (478, 337), (541, 426), (528, 462), (606, 512), (542, 487)]]
loop = [i for a, b in zip(stops, stops[1:]) for i in route(a, b)[:-1]][::-1]  # the game goes through it backwards
while turns := [k for k in range(1, len(loop) - 1) if loop[k - 1] == loop[k + 1] and len(adj[loop[k]]) > 1]:  # a stop a few steps off the crossroads
    del loop[turns[0]:turns[0] + 2]

json.dump({
    'size': [NX, NZ], 'cell': CELL, 'range': [LOW, HIGH],
    'x': [round(float(v), 1) for v in P[:, 0]], 'y': [round(float(v), 2) for v in y], 'z': [round(float(v), 1) for v in P[:, 1]],
    'w': [round(float(v), 2) for v in width],
    'runs': [[int(i) for i in r] for r in runs], 'bays': [int(i) for i in at], 'loop': [int(i) for i in loop],
    'paths': [[[round(float(a), 1), round(float(b), 1)] for a, b in p[::4]] for p in paths],
}, open(OUT / 'roads.json', 'w'), separators=(',', ':'))

# ---------------------------------------------------------------- preview and numbers
if len(sys.argv) > 1:
    nrm = np.dstack([-gx, np.ones_like(h), -gz])
    nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    lit = np.clip(nrm @ (np.array([-0.6, 0.6, -0.55]) / np.linalg.norm([0.6, 0.6, 0.55])), 0, 1)
    col = np.ones((NZ, NX, 3)) * [0.45, 0.45, 0.2]
    col = mix(col, np.array([0.5, 0.27, 0.14]), COVER_MOOR[..., None])
    col = mix(col, np.array([0.4, 0.4, 0.42]), stone[..., None])
    col = mix(col, np.array([0.86, 0.8, 0.68]), sand_out[..., None])
    col = np.where(WOOD[..., None] > 0.5, [0.1, 0.18, 0.12], col) * (0.25 + 1.0 * lit[..., None])
    col = np.where(h[..., None] < 0, np.array([0.25, 0.42, 0.46]) * (1 + h[..., None] / 24), col)
    col = np.where(np.isclose(np.floor(h / 25), np.floor(np.roll(h, 1, 0) / 25))[..., None] | (h < 1)[..., None], col, col * 0.7 + 0.2)
    col = np.where((d_road < 4)[..., None], [0.92, 0.9, 0.85], col)
    Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8)).save(sys.argv[1])
print(f'height {h.min():.1f}..{h.max():.1f} m, roads {len(L) * STEP / 1000:.1f} km in {len(runs)} runs, grade max {grade.max():.2f}, {np.mean(grade > 0.12) * 100:.1f}% above 12%, loop {len(loop) * STEP / 1000:.1f} km, {len(ends)} dead ends, {len(at)} bays')
for name, u, v in [('pier', 846, 412), ('village', 792, 372), ('wood', 700, 262), ('pass', 566, 338), ('beach', 385, 290), ('stones', 478, 262), ('burn', 488, 350), ('chapel', 292, 392), ('west', 212, 322), ('crofts', 528, 462), ('phone', 606, 512)]:
    i = find(u, v)
    print(f'  {name:8s} x {P[i, 0]:7.0f} z {P[i, 1]:6.0f} road y {y[i]:5.1f}')
