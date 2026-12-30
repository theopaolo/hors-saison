# What hands and feet do: boots on ten grounds, the coat, paper, wood and leather.
import sys
import numpy as np
from lib import SR, band, calm, cut, db, events, fade, quieten, rms, save, shape, sprite, take, tame

rng = np.random.default_rng(12)


def boot(heavy=1.0, soft=1.0):
    """The weight behind a step: heel, then sole. soft: how much the ground gives."""
    n = int(0.3 * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for at, a, f in ((0.004, 1, 92), (0.075 + rng.normal(0, 0.012), 0.5, 118)):
        s = (t - at).clip(0)
        f = f * (1 + rng.normal(0, 0.06)) / soft**0.3
        y += a * 0.55 * np.sin(2 * np.pi * f * s * (1 - 1.2 * s)) * np.exp(-s / (0.021 * soft)) * (1 - np.exp(-s / (0.0016 * soft)))
        slap = band(rng.normal(0, 1, n), 150, 1100 / soft**0.5) * np.exp(-s / (0.016 * soft**0.5)) * (t > at)
        y += a * 1.1 / soft**0.5 * slap
    return band(y, 75) * heavy


def ground(source, a, b, lo, hi, n=8, least=0.07, most=0.42, up=10, gap=0.09):
    """n steps out of a walk, without the place they were recorded in."""
    x = band(take(source, a, b), lo, hi)
    x = quieten(x, calm(x, 0.35, lo, hi), by=18, over=1.8)
    ev = [e for e in events(x, gap=gap, up=up, lo=lo) if e[1] - e[0] > least]
    loud = [rms(x[int(p * SR) : int(q * SR)]) for p, q in ev]
    # The middle of the pack: not the stumbles, not the ones you hardly hear
    keep = sorted(np.argsort(loud)[::-1][len(ev) // 8 : len(ev) // 8 + n]) if len(ev) >= n else range(len(ev))
    cuts = [cut(x, ev[i][0], min(ev[i][1], ev[i][0] + most), 0.008, 0.07) for i in keep]
    if len(cuts) < n: print('  only', len(cuts), 'steps in', source)
    return [cuts[i % len(cuts)] / rms(cuts[i % len(cuts)]) for i in range(n)]


def mix(*layers):
    x = np.zeros(max(len(l) for l in layers))
    for l in layers: x[: len(l)] += l
    return fade(x, 0.002, 0.05)


def steps():
    B = lambda heavy, soft: (lambda y: y / rms(y))(boot(1, soft)) * heavy
    grass = ground('grasswalk', 0, 7.7, 500, 11000)
    frost = ground('frost', 2, 60, 350, 9000)
    sand = ground('beachwalk', 29, 56, 450, 9000)
    damp = ground('dampgravel', 5, 40, 350, 9000)
    stones = ground('pebbles', 16, 120, 250, 9000)
    shingle = ground('shingle', 6, 90, 500, 9000)
    rock = ground('rockwalk', 0, 10.4, 200, 10000)
    slab = ground('concrete', 0, 7.2, 150, 9000)
    leaves = ground('leaves', 0, 24, 300, 7000)
    water = ground('puddle', 0, 39, 200, 9000, most=0.6)
    deck = ground('woodwalk', 0, 8.5, 90, 6000, least=0.15)
    soft = lambda x, hz: band(x, None, hz)
    put = lambda name, make, db_=-22: sprite('step/' + name, [make(i) for i in range(8)], db_, kbps=64, even=0.5)
    put('grass', lambda i: mix(soft(grass[i], 6500) * 0.5, soft(frost[i], 4500) * 0.35, B(0.2, 1.7)))
    put('wetgrass', lambda i: mix(soft(frost[i], 3800) * 0.55, soft(water[i], 2600) * 0.32, B(0.18, 1.8)))
    put('sand', lambda i: mix(soft(sand[i], 7000) * 0.7, B(0.2, 1.8)))
    put('wetsand', lambda i: mix(soft(damp[i], 3000) * 0.45, soft(water[-i - 1], 1400) * 0.25, B(0.4, 1.6)))
    put('road', lambda i: mix(slab[i] * 0.6, damp[i] * 0.22, B(0.6, 0.9)))
    put('gravel', lambda i: mix(stones[i] * 0.5, shingle[i] * 0.4, B(0.5, 1.4)))
    put('stone', lambda i: mix(rock[i] * 0.8, B(0.55, 0.8)))
    put('wood', lambda i: mix(deck[i] * 0.7, np.sin(2 * np.pi * (148 + 9 * (i % 3)) * np.arange(9000) / SR) * np.exp(-np.arange(9000) / 1500) * 0.7, B(0.6, 1.0)))
    put('needles', lambda i: mix(soft(leaves[i], 2600) * 0.4, B(0.16, 1.9)), -24)
    put('puddle', lambda i: mix(water[i] * 0.8, B(0.3, 1.4)))
    c = band(take('jacket', 0, 19.4), 260, 5500)
    c = quieten(c, calm(c, 0.4), by=16)
    ev = [e for e in events(c, gap=0.08, up=9) if 0.1 < e[1] - e[0] < 0.95]
    sprite('step/coat', [cut(c, a, min(b, a + 0.45), 0.03, 0.12) for a, b in ev[:8]], -26, kbps=64)
    # Down on a trunk: cloth, then wood taking the weight
    k = band(take('couch', 0, 1.3), 90, 3500)
    w = quieten(band(take('quay', 0, 60), 160, 2500), band(take('quay', 0, 60), 160, 2500)[:SR], by=16)
    ev = sorted(events(w, gap=0.2, up=12), key=lambda e: e[0] - e[1])[0]
    save('step/sit', mix(fade(k, 0.02, 0.4), np.concatenate([np.zeros(int(0.35 * SR)), cut(w, ev[0], min(ev[1], ev[0] + 0.8), 0.05, 0.4) * 0.3 * rms(k) / rms(w[int(ev[0] * SR) :][:9000])])), -24, kbps=64)



def hurry():
    """Somebody who runs, and boots in snow. The places were quiet enough: nothing is taken out of these."""
    def strides(source, lo, least, most, up, n=12):
        x = band(take(source), lo, 9000)
        ev = [e for e in events(x, gap=0.09, up=up, lo=lo) if e[1] - e[0] > least]
        loud = [rms(x[int(p * SR) : int(q * SR)]) for p, q in ev]
        keep = sorted(np.argsort(loud)[::-1][len(ev) // 10 : len(ev) // 10 + n])
        print(f'   {len(ev)} steps in {source}')
        return [(lambda y: y / rms(y))(fade(x[max(0, int((ev[i][0] - 0.008) * SR)) : int(min(ev[i][1] + 0.05, ev[i][0] + most) * SR)], 0.008, 0.09)) for i in keep]
    weight = lambda heavy, soft: (lambda y: y / rms(y))(boot(1, soft)) * heavy
    # Only the blow and the body above it. The ground adds itself in the game.
    sprite('step/run', [mix(y * 0.7, weight(0.6, 1.2)) for y in strides('stonerun', 110, 0.08, 0.2, 10)], -22, kbps=64, even=0.6)
    sprite('step/snow', [mix(y * 0.8, weight(0.22, 1.9)) for y in strides('snowwalk', 170, 0.2, 0.44, 9)], -22, kbps=64, even=0.6)


def paper():
    pages = [band(take(f'page{i}'), 260, 12000) for i in range(1, 7)] + [band(take('magazine'), 260, 12000)]
    whole = []
    for p in pages:
        p = quieten(p, p[: int(0.09 * SR)] if rms(p[: int(0.09 * SR)]) < rms(p[-int(0.09 * SR) :]) else p[-int(0.09 * SR) :], by=14)
        e = events(p, gap=0.4, up=10)
        whole.append(tame(cut(p, e[0][0] if e[0][1] - e[0][0] > 0.05 else e[-1][0], min(e[-1][1], e[0][0] + 1.1), 0.03, 0.12), 9))
    sprite('paper/page', whole, -25, kbps=64)
    f = band(take('fold', 0, 6.8), 200, 12000)
    save('paper/unfold', tame(fade(f[int(0.05 * SR) : int(2.5 * SR)], 0.02, 0.35), 9), -25, kbps=80)
    save('paper/refold', tame(fade(f[int(4.27 * SR) : int(5.9 * SR)], 0.02, 0.35), 9), -25, kbps=80)
    p = band(take('pencil', 1, 60), 700, 9000)
    p = quieten(p, calm(p, 0.6, 700, 9000), by=12)
    sprite('paper/pencil', [fade(p[int(t * SR) : int((t + 1.3) * SR)], 0.05, 0.25) for t in (4, 13, 24, 40)], -28, kbps=64)
    b = band(take('cardbox', 0, 15.4), 110, 6000)
    sprite('paper/box', [cut(b, a, min(z, a + 0.7), 0.02, 0.15) for a, z in ((0.46, 0.84), (10.78, 11.41), (5.37, 5.7))], -25, kbps=64)
    # A card pulled out of the row and pushed back: a page without its air
    sprite('paper/card', [tame(cut(band(w, 700, 7000), 0.02, min(len(w) / SR - 0.1, 0.32), 0.02, 0.08), 9) for w in whole[:5]], -28, kbps=64)
    # A book leaves the shelf: it drags along its neighbours, and drops into the hand
    drag = band(take('drawer', 7.2, 8.2), 220, 4200)
    thump = band(take('bookdrop'), 70, 3500)
    sprite('paper/book', [mix(fade(drag[int(o * SR) :][: int(0.32 * SR)], 0.05, 0.12) / rms(drag) * 0.35, np.concatenate([np.zeros(int((0.27 + 0.03 * k) * SR)), thump / np.abs(thump).max() * (2.6 + k * 0.4)])) for k, o in enumerate((0.05, 0.25, 0.45))], -25, kbps=64)
    # The satchel: canvas and leather, a buckle on top
    c = quieten(band(take('jacket', 0, 19.4), 180, 4200), band(take('jacket', 0, 0.7), 180, 4200), by=14)
    r = band(take('rummage'), 200, 3500)
    l = quieten(band(take('latch', 0, 39), 500, 9000), band(take('latch', 2.6, 3.6), 500, 9000), by=20)
    buckle = lambda t, g: np.concatenate([np.zeros(int(t * SR)), cut(l, 0.33, 0.5, 0.01, 0.08) / 0.05 * g])
    sprite('paper/satchel', [mix(fade(c[int(9.2 * SR) : int(9.9 * SR)], 0.04, 0.3) / rms(c[int(9.2 * SR) : int(9.9 * SR)]) * 0.6, buckle(0.02, 0.4)), mix(fade(c[int(12.3 * SR) : int(12.8 * SR)], 0.04, 0.2) / rms(c[int(12.3 * SR) : int(12.8 * SR)]) * 0.55, buckle(0.24, 0.5))], -27, kbps=64)
    # Pointing at a thing in the bag: a fingertip on leather
    tip = lambda k: band(rng.normal(0, 1, 2600), 160, 1500 + 200 * k) * np.exp(-np.arange(2600) / 330) * (1 - np.exp(-np.arange(2600) / 60))
    sprite('paper/touch', [fade(tip(k), 0.001, 0.02) for k in range(5)], -30, kbps=64)
    # An old rangefinder: the shutter, then the lever that brings the next picture
    s1, s2 = band(take('shutter'), 300, 12000), band(take('ratchet', 0, 6.5), 1200, 9000)
    lever = np.concatenate([s2[int(0.05 * SR) : int(0.5 * SR)]])
    lever = fade(lever / np.abs(lever).max() * 0.28 * np.linspace(0.6, 1, len(lever)), 0.03, 0.05)
    end = cut(l, 6.79, 6.84, 0.004, 0.05)
    save('paper/shutter', mix(fade(s1, 0.002, 0.05) / np.abs(s1).max() * 0.8, np.concatenate([np.zeros(int(0.95 * SR)), lever]), np.concatenate([np.zeros(int(1.4 * SR)), end / np.abs(end).max() * 0.3])), None, -6, kbps=80)
    # The thermos: two turns of the cup, the stopper, tea
    t = band(take('thermos', 0, 9.4), 180, 7000)
    t = quieten(t, calm(t, 0.4), by=16)
    n = int(1.7 * SR)
    k = np.arange(n) / SR
    pour = sum(band(rng.normal(0, 1, n), f * 0.8, f * 1.25) * a for f, a in ((420, 1), (900, 0.7), (1800, 0.3))) * np.sin(np.pi * k / k[-1]) ** 0.4
    drops = np.zeros(n)
    for _ in range(70):
        i = rng.integers(0, n - 2600); f = rng.uniform(500, 900) * (1 + 0.8 * i / n)
        q = np.arange(2400) / SR
        drops[i : i + 2400] += np.sin(2 * np.pi * f * (q + 6 * q * q)) * np.exp(-q / 0.011) * rng.uniform(0.2, 1)
    pour = fade(pour / rms(pour) * 0.5 + drops / rms(drops) * 0.7, 0.12, 0.4)
    j = lambda a, b, g=1.0: fade(t[int(a * SR) : int(b * SR)], 0.02, 0.05) * g
    gap = lambda s: np.zeros(int(s * SR))
    ref = rms(t[int(5.2 * SR) : int(5.5 * SR)])
    save('paper/thermos', np.concatenate([j(3.2, 3.95), gap(0.12), j(5.2, 5.6), gap(0.25), pour * ref * 0.35, gap(0.2), j(6.4, 7.45)]), -28, -8, kbps=64)
    m = take('lunchbox', 0, 5.7)
    save('paper/flap', fade(band(m, 220, 6500)[int(0.54 * SR) : int(1.3 * SR)], 0.004, 0.25), None, -9, kbps=64)
    g = band(rng.normal(0, 1, 2400), 900, 5200) * np.exp(-np.arange(2400) / 130)
    g += np.sin(2 * np.pi * 2350 * np.arange(2400) / SR) * np.exp(-np.arange(2400) / 260) * 0.8
    save('paper/glass', np.concatenate([g, gap(0.13), g[::1] * 0.8, gap(0.1)]), None, -12, kbps=64)


def stamp():
    s = take('stamp', 0, 40)
    ev = [e for e in events(s, gap=0.3, up=45) if e[1] - e[0] > 0.4]
    # The rubber comes down on card, on a wooden box. 0.16 s later it is lifted off, as in the picture (press, in style.css): the recorded hand takes half a second.
    s = band(s, 70, 7000)
    box = np.sin(2 * np.pi * 172 * np.arange(6000) / SR) * np.exp(-np.arange(6000) / 900) * 0.5
    out = []
    for (a, _), down, up in zip(ev[1:5], (0.095, 0.21, 0.02, 0.15), (0.47, 0.505, 0.505, 0.485)):
        x = np.zeros(int(0.45 * SR))
        for at, on, long, loud in ((0, down, 0.1, 1), (0.16, up, 0.12, 0.45)):
            c = cut(s, a + on, a + on + long, 0.004, 0.05)
            x[int(at * SR) :][: len(c)] += c / np.abs(c).max() * loud
        x[: len(box)] += box
        out.append(x)
    sprite('paper/stamp', out, -24, kbps=64)


if __name__ == '__main__':
    for part in sys.argv[1:] or ['steps', 'hurry', 'paper', 'stamp']: globals()[part]()
