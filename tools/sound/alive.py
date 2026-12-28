# Birds, sheep and seals: single calls, one file per kind.
import sys
import numpy as np
from lib import SR, band, calm, cut, events, fade, loopify, quieten, rms, save, sprite, steady, take, tame


def calls(source, a, b, lo, hi, quiet, by=18, over=1.5):
    """A stretch of recording with its background taken away. quiet: a moment without a call, in seconds from a."""
    x = band(take(source, a, b), lo, hi)
    return quieten(x, x[int(quiet[0] * SR) : int(quiet[1] * SR)], by, over)


def pieces(x, spans, before=0.03, tail=0.15):
    return [cut(x, a, b, before, tail) for a, b in spans]


def sheep():
    x = calls('sheep', 0, 151, 190, 9000, (7, 10), by=20)
    ev = [e for e in events(x, gap=0.2, up=22) if 0.5 < e[1] - e[0] < 2]
    ev.sort(key=lambda e: -rms(x[int(e[0] * SR) : int(e[1] * SR)]))
    ev = [(a, min(b, a + 1.35)) for a, b in sorted(ev[:9])]
    print('  bleats', [(round(a, 1), round(b - a, 2)) for a, b in ev])
    sprite('beast/sheep', pieces(x, ev, 0.05, 0.2), -20, kbps=64)
    # Teeth on short grass, from a flock in Toulouse without its electric fence
    g = band(take('grazing', 25, 120), 1500, 9000)
    g = quieten(g, calm(g, 2, 1500, 9000), by=14)
    save('beast/graze', tame(loopify(calm(g, 7, 1500, 9000), 1)), -28, loop=True, kbps=64)


def seals():
    x = calls('seals', 0, 124, 170, 2200, (50, 55), by=20, over=1.3)
    sprite('beast/seal', pieces(x, [(60.2, 64.4), (65.6, 67.9), (71, 74), (110, 114.5)], 0.2, 0.8), -22, kbps=48)


def shore():
    g = calls('gulls', 57, 130, 700, 9000, (13.2, 14.6), by=18)
    ev = [e for e in events(g, gap=0.25, up=16) if 0.15 < e[1] - e[0] < 1.6][:12]
    ev.sort(key=lambda e: -rms(g[int(e[0] * SR) : int(e[1] * SR)]))
    long = calls('gullsnight', 14, 40, 600, 9000, (0.2, 1.4), by=18)
    print('  gulls', [(round(a, 1), round(b - a, 2)) for a, b in sorted(ev[:4])])
    sprite('bird/gull', pieces(g, sorted(ev[:4]), 0.04, 0.3) + pieces(long, [(2.6, 5.2), (9.0, 12.4)], 0.2, 0.5), -22, kbps=64)
    o = calls('oyster', 20, 112, 1900, 12000, (30, 34), by=22)
    sprite('bird/oyster', pieces(o, [(5.6, 9.2), (8.6, 12.6), (81.2, 85.6)], 0.3, 1.2), -23, kbps=48)


def moor():
    c = calls('curlew', 0, 250, 900, 6000, (55, 60), by=22, over=1.4)
    sprite('bird/curlew', pieces(c, [(66.2, 70.4), (95.8, 98.8), (123.2, 126.6), (217.8, 220.2)], 0.2, 0.8), -23, kbps=48)
    r = calls('ravens', 0, 122, 420, 9000, (14.4, 16.4), by=22)
    w = calls('ravenwood', 0, 60, 600, 6000, (12.6, 14.8), by=14)
    sprite('bird/raven', pieces(r, [(3.9, 4.8), (17.6, 18.2), (21.5, 22.1), (42.2, 43.2), (58.1, 59)], 0.03, 0.25) + pieces(w, [(25.4, 26.4)], 0.05, 0.4), -22, kbps=64)
    g = calls('geese', 8, 34, 380, 7000, (0, 2), by=12)
    save('bird/geese', fade(steady(g[int(3 * SR) : int(16 * SR)], 4, 0.4), 4, 4.5), -24, kbps=48)
    p = calls('pigeon', 40, 122, 380, 560, (60, 62), by=16, over=1.2)
    save('bird/pigeon', fade(p[int(2 * SR) : int(9 * SR)], 0.4, 0.8), -24, kbps=48)


def night():
    # A tawny owl in Fen Covert: the long call and its shiver. Last, what the other one answers.
    o = calls('owl', 90, 160, 560, 3200, (42.5, 48), by=24, over=1.6)
    k = calls('kewick', 0, 12, 950, 5000, (4.8, 6.6), by=20)
    sprite('bird/owl', pieces(o, [(50.4, 54.6), (63.2, 67.2), (2.4, 5.4)], 0.1, 0.5) + pieces(k, [(8.8, 9.9)], 0.05, 0.5), -22, kbps=48)
    # Somebody's dog on the other side of the hill, with the hill still in it. Then Calum's: one word.
    d = calls('fardog', 8, 60, 330, 2800, (3.4, 5.6), by=20)
    sprite('beast/fardog', pieces(d, [(6.1, 7.9), (14.5, 16.6), (27.0, 30.2)], 0.05, 0.5), -23, kbps=48)
    save('beast/woof', fade(band(take('woof', 0, 0.62), 70, 5000), 0.004, 0.15), -22, kbps=48)


def yard():
    h = calls('hens', 0, 126, 320, 6000, (52, 55), by=16)
    sprite('bird/hen', pieces(h, [(43.9, 44.7), (46.5, 47.3), (88.0, 88.7), (99.1, 100.1), (117.4, 118.2), (11.4, 14.0)], 0.04, 0.2), -24, kbps=48)
    c = calls('cows', 100, 220, 90, 2400, (90, 93), by=18)
    sprite('beast/cow', pieces(c, [(18.2, 20.2), (52.7, 54.1), (103.95, 104.9)], 0.08, 0.4), -22, kbps=48)
    d = calls('ducks', 0, 32, 900, 8000, (16.2, 19), by=20)
    sprite('bird/duck', pieces(d, [(7.3, 11.2), (24.2, 25.7), (28.4, 29.2)], 0.04, 0.4), -23, kbps=48)
    # A hundred small waders talking at once
    save('bird/waders', loopify(steady(band(take('waders', 93, 110), 1700, 9000), 1, 0.9)[int(1.5 * SR) : -int(1.5 * SR)], 4), -25, loop=True, kbps=48)
    # The air under the wings of a gull that leaves, and its feet on the tin roof, heard from below
    save('bird/wings', fade(band(take('wings', 0, 1.7), 140, 7000), 0.02, 0.5), -24, kbps=48)
    rng = np.random.default_rng(3)
    l = band(take('latch', 0, 39), 900, 6500)
    ev = [e for e in events(l, gap=0.04, up=18) if e[1] - e[0] < 0.2]
    out = []
    for i in range(4):
        x, at = np.zeros(int(0.95 * SR)), 0.01
        while at < 0.7:
            a, b = ev[rng.integers(len(ev))]
            g = cut(l, a, min(b, a + 0.03), 0.001, 0.02)
            k = np.arange(4000) / SR
            tin = sum(w * np.sin(2 * np.pi * f * rng.uniform(0.97, 1.03) * k) * np.exp(-k / t) for f, w, t in ((286, 1, 0.022), (447, 0.7, 0.016), (815, 0.4, 0.01)))
            j, loud = int(at * SR), rng.uniform(0.35, 1)
            x[j : j + len(g)] += g / np.abs(g).max() * 0.5 * loud
            x[j : j + 4000] += tin[: len(x) - j] * 0.7 * loud
            at += rng.choice([0.045, 0.09, 0.16]) * rng.uniform(0.8, 1.3)
        out.append(fade(x, 0.002, 0.1))
    sprite('bird/claws', out, -26, kbps=48)
    save('sea/plop', fade(band(take('splash', 0, 1.2), 160, 6000), 0.004, 0.4), -24, kbps=48)


if __name__ == '__main__':
    for part in sys.argv[1:] or ['sheep', 'seals', 'shore', 'moor', 'night', 'yard']: globals()[part]()
