# The second visit: what you hear with wet boots, indoors, and on the rocks.
import sys
import numpy as np
from scipy import signal
from foley import boot, ground, mix
from lib import SR, band, calm, cut, fade, frames, loopify, quieten, rms, save, shape, sprite, steady, take, tame


def rejoin(x, low, high, cross=0.3, ear=2.5):
    """A loop that comes back on its own beat: a clock, a cat. Between low and high seconds, takes the length after which the sound repeats itself best."""
    e = np.abs(signal.hilbert(band(np.atleast_2d(x).mean(0), 200, 7000)))
    e = e[: len(e) // 48 * 48].reshape(-1, 48).mean(1)  # one value per ms
    n = int(ear * 1000)
    alike = [np.corrcoef(e[:n], e[k : k + n])[0, 1] for k in range(int(low * 1000), int(high * 1000))]
    long = int(low * 1000) + int(np.argmax(alike))
    print(f'   comes back after {long / 1000:.3f} s, {max(alike):.2f} alike')
    # Stretched by a thousandth at most, so that it is a whole number of frames
    y = x[..., : long * 48 + int(cross * SR)]
    size = frames(long / 1000)
    y = signal.resample(y, round(y.shape[-1] * size / (long * 48)), axis=-1)
    t = np.linspace(0, np.pi / 2, y.shape[-1] - size)
    out = y[..., :size].copy()
    out[..., : len(t)] = out[..., : len(t)] * np.sin(t) + y[..., size:] * np.cos(t)
    return out


def steps():
    # Through the shallows: the boot goes in, then pushes the water away. One round of a tape loop, so that no step comes twice.
    x = band(take('wading', 0, 29), 200, 9000)
    x = quieten(x, x[int(16.45 * SR) : int(16.9 * SR)], by=16, over=1.5)
    out = []
    for a, b in ((9.17, 9.78), (9.86, 10.38), (10.62, 11.84), (12.0, 12.52), (12.74, 13.8), (14.17, 15.22), (15.41, 16.45), (16.98, 18.05)):
        s = tame(cut(x, a, b, 0.01, 0.12), 12)
        out.append(mix(s / rms(s), boot(1, 1.8) * 1.8))
    sprite('sea/wade', out, -22, kbps=64, even=0.6)
    # Small stones that are still wet: shingle, with a little water between
    soft = lambda x, hz: band(x, None, hz)
    small, damp, drops = ground('shingle', 100, 190, 700, 11000, most=0.3), ground('dampgravel', 40, 75, 350, 9000, most=0.3), ground('puddle', 0, 39, 900, 9000, most=0.3)
    settle = lambda x: x * np.exp(-(np.arange(len(x)) / SR - 0.07).clip(0) / 0.13)  # they stop rolling once the weight is on them
    sprite('step/shingle', [mix(settle(small[i]) * 0.55, settle(soft(damp[-i - 1], 5000)) * 0.3, soft(drops[i], 5000) * 0.16, boot(1, 1.5) * 0.7) for i in range(8)], -22, kbps=64, even=0.5)
    # Boots on somebody's floor. Every second board has something to say.
    f = band(take('floorboots', 0, 30), 60, 7000)
    f = quieten(f, f[int(8.25 * SR) : int(8.6 * SR)], by=12, over=1.2)
    f = shape(f, [(20, -3), (150, -3), (500, 3), (1200, 8), (3000, 9), (7000, 4), (20000, -20)])  # the old tape has lost the leather
    c = band(take('floorcreak'), 260, 5000)
    c = quieten(c, c[int(3.0 * SR) : int(3.6 * SR)], by=18, over=1.6)
    out = []
    for i, (a, b) in enumerate(((3.71, 4.02), (4.47, 4.8), (8.63, 8.86), (9.5, 9.84), (10.28, 10.6), (2.73, 2.98))):
        s = cut(f, a, b, 0.008, 0.12)
        s = s / rms(s)
        if i % 2:
            p, q, after = ((4.04, 4.5, 0.12), (6.33, 6.66, 0.2), (7.88, 8.3, 0.1))[i // 2]
            k = tame(cut(c, p, q, 0.03, 0.12), 10)
            s = mix(s, np.concatenate([np.zeros(int(after * SR)), k / rms(k) * 0.42]))
        out.append(s)
    sprite('step/plank', out, -22, kbps=64, even=0.5)


def water():
    # A stream in the hills of Trás-os-Montes, the recorder held close to the stones
    b = band(take('burn', 1, 75, True), 110)
    save('sea/burn', tame(loopify(steady(calm(b, 17), 4, 0.5), 3), 10), -26, loop=True, kbps=56)


def birds():
    # Ringed plovers on the shore at Kylesku, Sutherland: what they say to each other, not the alarm
    x = band(take('plover', 0, 105), 1500, 7000, 3)
    out = []
    for a, b, na, nb in ((6.22, 7.68, 8.6, 9.4), (22.55, 23.72, 20, 21.5), (97.48, 98.95, 94, 97)):
        s = quieten(x[int((a - 1) * SR) : int((b + 1) * SR)], x[int(na * SR) : int(nb * SR)], by=22, over=1.8)
        out.append(cut(s, 1, 1 + b - a, 0.04, 0.35))
    sprite('bird/sanderling', out, -23, kbps=48, even=0.9)
    # A wren at Dartington, Devon. A whole song is spring: here it starts, and thinks better of it.
    w = band(take('wren', 0, 88), 3300, 12000, 3)
    w = quieten(w, w[int(37.4 * SR) : int(38.4 * SR)], by=20, over=1.6)
    sprite('bird/wren', [cut(w, a, b, 0.02, 0.25) for a, b in ((1.08, 2.95), (53.93, 55.27), (35.21, 36.35))], -23, kbps=64)


def house():
    # A wood stove in the Netherlands, quiet and gentle: hardly any flame, some wood that cracks
    s = shape(band(take('woodstove', 51.4, 65.2), 45), [(20, -12), (60, 4), (160, 5), (500, 0), (1500, -5), (4000, -12), (9000, -20), (20000, -40)])
    save('place/stove', tame(tame(loopify(s, 1.6), 9), 9), -27, loop=True, kbps=48)
    # A clock on somebody's shelf, tick and tock
    c = shape(band(take('clock', 0.25, 13), 90), [(20, 0), (250, 3), (900, 0), (2500, -5), (5000, -14), (12000, -30)])
    save('place/clock', rejoin(tame(c, 15), 8.6, 9.4, 0.1), -30, loop=True, kbps=48)
    # A cat in Randburg, on the bed: 26 beats a second
    p = shape(band(take('purr', 218, 233.5), 45, 4000), [(20, -14), (50, -6), (150, 2), (400, 9), (1000, 12), (2000, 6), (4000, -10), (8000, -30)])
    save('place/purr', rejoin(tame(steady(p, 3, 0.6), 12)[SR:], 8, 11.5), -25, loop=True, kbps=64)  # at 48 the coder does not write both ends of the loop alike
    # The front door: latch and hinges, then shut again
    d = band(take('housedoor'), 70, 9000)
    d = quieten(d, d[int(0.05 * SR) : int(0.4 * SR)], by=16, over=1.4)
    sprite('place/doorin', [tame(cut(d, 0.43, 1.35, 0.03, 0.25), 13), tame(cut(d, 2.98, 4.1, 0.03, 0.3), 13)], -23, kbps=64, even=0.4)
    # Two raps, the last two of longer knocks, so that the door can ring out
    k = band(take('knocks', 0, 68), 90, 7000)
    sprite('place/rap', [cut(k, a, a + 0.32, 0.008, 0.15) for a in (59.897, 63.052, 65.832)], -22, kbps=64)


def rocks():
    # Storm Éowyn plays with a tin can, Edinburgh
    x = band(take('tincan'), 650, 11000, 3)
    out = []
    for a, b, na, nb in ((18.92, 20.2, 20.3, 20.85), (59.22, 61.8, 62.2, 63.4), (92.32, 95.15, 97.75, 98.7), (95.55, 97.6, 97.75, 98.7)):
        s = quieten(x[int((a - 1) * SR) : int((b + 1) * SR)], x[int(na * SR) : int(nb * SR)], by=20, over=1.7)
        out.append(tame(cut(s, 1, 1 + b - a, 0.01, 0.25), 15))
    sprite('place/can', out, -24, kbps=64, even=0.6)
    # A shell that somebody drops: one crack, and it hardly bounces
    out = []
    for i, at, long in ((7, 0.0, 0.5), (1, 0.03, 0.46), (5, 0.012, 0.44)):
        c = band(take(f'shell{i}'), 420, 14000)[int(at * SR) :][: int((long + 0.12) * SR)]
        t = np.arange(len(c)) / SR
        out.append(tame(fade(c * np.exp(-((t - 0.05).clip(0)) / 0.17), 0.001, 0.12), 14))
    sprite('place/shell', out, -23, kbps=64)
    # The mooring rope of a ship at Ajaccio
    r = band(take('rope', 0, 112), 260, 6500)
    out = [tame(cut(quieten(r[int((a - 1) * SR) : int((b + 1) * SR)], r[int(110.2 * SR) : int(111 * SR)], by=14, over=1.4), 1, 1 + b - a, 0.08, 0.3), 11) for a, b in ((36.15, 37.95), (47.6, 49.1), (105.1, 106.75))]
    sprite('place/rope', out, -24, kbps=64)
    # A black tarpaulin over a stack of hay, with the wind under it
    t = band(take('tarp', 297.4, 309.4, True), 200, 7500)
    save('place/flaprope', tame(loopify(steady(t, 1.5, 0.4), 1.5), 11), -26, loop=True, kbps=48)


if __name__ == '__main__':
    for part in sys.argv[1:] or ['steps', 'water', 'birds', 'house', 'rocks']: globals()[part]()
