# The island itself: sea, wind, rain, and what stands in them. Loops, and a few things that happen now and then.
import sys
import numpy as np
from scipy import signal
from lib import SR, band, calm, cut, db, events, fade, frames, level, loopify, note_in, quieten, rms, save, shape, sprite, steady, take, tame

rng = np.random.default_rng(7)


def sea():
    # Port Ban, Argyll: five waves, each from its first rumble to the last of the foam. The game lets one go when a crest reaches the shore.
    x = take('waves', 0, 164)
    w = quieten(band(x, 45), band(x, 45)[int(2 * SR) : int(7 * SR)], by=14, over=1.1)
    out = []
    for a, b in ((20.6, 32.8), (39, 50.5), (52.2, 64.4), (69.3, 81), (85.6, 97.5)):
        s = w[int(a * SR) : int(b * SR)]
        e = np.convolve(s**2, np.ones(SR // 2) / (SR // 2), 'same')
        p = int(np.argmax(e))  # they all break 3 s after they start
        s = w[int(a * SR) + p - 3 * SR : int(a * SR) + p + int(5.4 * SR)]
        out.append(fade(s, 1.6, 3.4))
    sprite('sea/break', out, rms_db=-19, kbps=48, even=0.5)
    save('sea/surf', loopify(steady(calm(band(take('surf', 26, 97, True), 60), 26), 3, 0.7), 4), -24, loop=True, kbps=56)
    save('sea/lap', tame(loopify(steady(calm(band(take('smallwaves', 3, 150, True), 90), 22), 4, 0.5), 3), 9), -24, loop=True, kbps=56)
    save('sea/pier', loopify(steady(band(take('pierlap', 60, 82), 110, 7000), 4, 0.4), 3), -24, loop=True, kbps=48)


def wind():
    # Heather and bilberry on Snake Pass. The low part is the air itself, the high part is what it combs.
    x = take('moor', 62, 380, True)
    s = calm(x, 30, 100, 3000)
    save('wind/open', loopify(steady(shape(band(s, 45), [(20, 0), (900, 0), (3000, -6), (20000, -12)]), 3, 0.8), 5), -24, loop=True, kbps=56)
    s = calm(band(x, 900), 21, 900, 8000)
    save('wind/heather', loopify(steady(s, 1.5, 0.8), 4), -26, loop=True, kbps=64)
    save('wind/pines', loopify(steady(calm(band(take('pines', 10, 300, True), 140), 23), 3, 0.7), 5), -25, loop=True, kbps=48)
    # A window that moans in a storm, Shap. For the walls of houses, the phone box, and the seals of the van
    m = take('window', 2, 118)
    save('wind/moan', loopify(steady(calm(band(m, 170, 1400), 19), 5, 0.3), 4), -24, loop=True, kbps=48)
    save('wind/cab', loopify(steady(calm(band(take('vanwind', 2, 70), 70), 15), 1.5, 0.7), 3), -24, loop=True, kbps=48)


def rain():
    save('rain/soft', tame(loopify(steady(calm(band(take('rainsoft', 50, 245, True), 250), 17), 2, 0.9), 3)), -26, loop=True, kbps=64)
    save('rain/hard', loopify(steady(calm(band(take('rainhard', 3, 85), 120), 19), 2, 0.9), 3), -24, loop=True, kbps=64)
    save('rain/roof', tame(loopify(steady(calm(band(take('tinroof', 20, 410, True), 130, 6500), 17), 2, 0.7), 3), 15), -24, loop=True, kbps=64)
    save('rain/coat', tame(loopify(steady(calm(band(take('umbrella', 2, 47), 160, 5000), 13), 2, 0.8), 2)), -26, loop=True, kbps=48)


def drops():
    """Single drops, for the beginning and the end of a shower: real ones, as they fell. No noise is taken out of them, on
    something that short it leaves whistles. They only die away a little sooner, and those that sing are thrown out."""
    def fallen(x, n, long, least):
        hop = SR // 500
        e = 20 * np.log10(np.sqrt((band(x, 250, 9000)[: len(x) // hop * hop].reshape(-1, hop) ** 2).mean(1)) + 1e-9)
        found = []
        for i in range(60, len(e) - 150):
            if e[i] < e[i - 12 : i + 25].max() or e[i] - np.median(e[i - 45 : i - 3]) < least: continue
            a = i * hop - int(0.008 * SR)
            y = x[a : a + int(long * SR)] * np.exp(-(np.arange(int(long * SR)) / SR - 0.02).clip(0) / (long / 3))
            found.append((note_in(y), fade(y, 0.006, long / 3)))
        found.sort(key=lambda f: f[0])
        print(f'   {len(found)} drops, the {n} kept have at most {found[min(n, len(found)) - 1][0] * 100:.0f}% in one note')
        return [y for _, y in found[:n]]
    sprite('rain/tin', fallen(band(take('cartop'), 110), 30, 0.22, 9), -22, kbps=80, even=0.5)
    # Wool and wax over your ears: the same umbrella, without what clicks
    dull = shape(band(take('umbrella', 2, 47), 130), [(20, 0), (500, 0), (1200, -4), (2500, -11), (5000, -20), (10000, -32), (20000, -45)])
    sprite('rain/hood', fallen(dull, 30, 0.16, 8), -22, kbps=80, even=0.5)


def radio():
    """The wireless of the van: a man who reads, and what lies between two stations."""
    x = take('voice', 60, 330)
    env = band(x, 200, 5000)
    words = [e for e in events(env, gap=0.3, up=14, lo=200) if e[1] - e[0] > 0.5]
    # Sentences one after the other, the pauses shortened to those of a man who has four minutes before the music
    out, i = [], 0
    for want in (3.4, 4.0, 4.4, 4.8, 5.2, 5.6, 6.0, 6.6, 7.2, 8.0):
        parts, long = [], 0
        while long < want - 0.6 and i < len(words):
            a, b = words[i]
            i += 1
            if long + b - a > want + 1.4: continue
            parts += [fade(x[max(0, int((a - 0.04) * SR)) : int((b + 0.12) * SR)], 0.02, 0.08), np.zeros(int(rng.uniform(0.12, 0.3) * SR))]
            long = sum(len(p) for p in parts) / SR
        out.append(np.concatenate(parts[:-1]))
    # An old transmitter: narrow, pressed flat, a little torn at the top
    def sent(y):
        y = band(y, 260, 2700, 3)
        e = np.sqrt(np.convolve(y**2, np.hanning(2400) / np.hanning(2400).sum(), 'same')) + 0.004
        y = y / e**0.6
        return band(np.tanh(y / rms(y) * 0.8), 260, 2700, 2)
    sprite('tape/bulletin', [fade(sent(y), 0.02, 0.06) for y in out], -20, kbps=40, even=0.9)
    # Here and there a far station whistles in it: the thirteen seconds that whistle least
    s = band(take('amstatic', 1, 46), 220, 3600, 5)
    f, t, Z = signal.stft(s, SR, nperseg=4096, noverlap=3072)
    P = np.abs(Z[(f > 400) & (f < 3200)]) ** 2
    P /= P.mean(1, keepdims=True)
    whistle = signal.convolve2d(P, np.ones((1, 9)) / 9, 'same').max(0)  # noise is never on one note for a tenth of a second
    step = t[1] - t[0]
    n = int(13 / step)
    a = min(range(0, len(whistle) - n, 5), key=lambda i: np.percentile(whistle[i : i + n], 98))
    print(f'   static from {a * step + 1:.1f}s, whistles {np.percentile(whistle[a : a + n], 98):.1f} against {np.percentile(whistle, 98):.1f}')
    save('tape/static', loopify(steady(s[int(a * step * SR) :][: 13 * SR], 1.5, 0.4), 2), -24, loop=True, kbps=56)


def built():
    # Una's shop, from the pavement: talk and warmth, no words
    s = band(take('shop', 5, 115), 120, 620, 3)
    save('place/shop', loopify(steady(calm(s, 13, 120, 620), 2, 0.6), 3), -26, loop=True, kbps=48)
    # Effie's wireless through her door: somebody reads, you cannot tell what
    v = take('voice', 60, 74)
    v = np.tanh(band(v, 300, 1700, 2) * 6) * 0.4 + rng.normal(0, 0.004, len(v))
    v = band(v, 160, 520, 2)
    save('place/wireless', loopify(steady(v, 6, 0.5), 2), -26, loop=True, kbps=48)
    save('place/kettle', loopify(steady(calm(band(take('pot', 5, 115), 180, 3000), 12), 2, 0.6), 2), -26, loop=True, kbps=48)
    # The lamp of the lighthouse: a transformer on 50 Hz, a motor under it, and a gear that ticks as the lens goes round
    n = frames(8)
    t = np.arange(n) / n * 8
    hum = sum(a * np.sin(2 * np.pi * 50 * k * t + k * k) * (1 + 0.12 * np.sin(2 * np.pi * (k % 3 + 1) / 8 * t + k)) for k, a in ((1, 0.25), (2, 1), (3, 0.16), (4, 0.5), (6, 0.3), (8, 0.1), (10, 0.12), (12, 0.06), (14, 0.05)))
    grit = shape(rng.normal(0, 1, n), [(20, -30), (90, -4), (220, 0), (700, -9), (2500, -22), (8000, -40)]) * (1 + 0.4 * np.sin(2 * np.pi * 6 / 8 * t))
    teeth = np.zeros(n)
    for i in range(24):
        k = int((i / 24 + rng.normal(0, 0.001)) * n) % n
        g = np.exp(-np.arange(2400) / 300) * np.sin(2 * np.pi * (820 + 60 * (i % 3)) * np.arange(2400) / SR) * (0.5 + 0.5 * rng.random())
        teeth[(k + np.arange(2400)) % n] += g
    save('place/lamp', shape(hum + grit * 0.5 / rms(grit) + teeth * 0.5, [(20, -10), (100, 0), (1500, -3), (6000, -14)]), -26, loop=True, kbps=48)
    save('place/masts', tame(loopify(calm(band(take('masts', 2, 74), 480, 9000), 17), 3)), -26, loop=True, kbps=48)
    b = take('shopbell', 0, 2.1)
    sprite('place/bell', [fade(band(b, 700)[int(0.45 * SR) :], 0.02, 0.5)], -24)
    q = band(take('quay', 0, 300), 140, 6000)
    q = quieten(q, calm(q, 3), by=16)
    ev = [e for e in events(q, gap=0.3, up=14) if 0.35 < e[1] - e[0] < 2.4]
    ev.sort(key=lambda e: -rms(q[int(e[0] * SR) : int(e[1] * SR)]))
    sprite('place/creak', [cut(q, a, b, 0.05, 0.25) for a, b in ev[2:5]], -24, kbps=64)
    c = band(take('chains', 0, 46), 300)
    ev = [e for e in events(c, gap=0.1, up=9) if 0.15 < e[1] - e[0]]
    ev.sort(key=lambda e: rms(c[int(e[0] * SR) : int(e[1] * SR)]))
    sprite('place/chain', [cut(c, a, min(b, a + 0.9), 0.01, 0.25) for a, b in ev[len(ev) // 3 :][:6]], -26, kbps=64)
    d = band(take('drip', 3, 50), 500)
    d = quieten(d, calm(d, 1), by=20)
    ev = [e for e in events(d, gap=0.1, up=22) if e[1] - e[0] < 0.6]
    sprite('place/drip', [cut(d, a, min(b, a + 0.25), 0.004, 0.12) for a, b in [ev[i] for i in (0, 1, 4, 5, 6)]], -24, kbps=64, even=0.4)
    # The cups of the weather station want oil: one small dry squeak a turn
    s = band(take('squeal', 0, 9.3), 900)
    ev = [e for e in events(s, gap=0.05, up=10) if e[1] - e[0] > 0.05]
    ev.sort(key=lambda e: -rms(s[int(e[0] * SR) : int(e[1] * SR)]))
    sprite('place/cups', [cut(s, a, min(b, a + 0.22), 0.01, 0.08) for a, b in ev[:5]], -28, kbps=64)


def left():
    """What people have left out in the wind."""
    # Telephone wires that sing, Crete. A car goes by at both ends of this stretch.
    w = band(take('wires', 87, 104), 150, 1900, 3)
    save('place/wires', loopify(steady(w, 4, 0.5), 5), -24, loop=True, kbps=48)
    # Wet sheets: a flag without its crack
    f = band(take('flag', 0, 32), 110, 5200)
    sprite('place/flap', [shape(cut(f, a, a + d, 0.03, 0.12), [(20, 0), (900, 0), (2500, -4), (6000, -12), (20000, -30)]) for a, d in ((4.05, 0.3), (9.03, 0.25), (11.32, 0.34), (12.05, 0.22), (12.74, 0.36), (15.76, 0.28), (20.18, 0.34))], -25, kbps=48)
    # A gate on a string: its hinges, and the post it comes back to
    g = band(take('gate', 140, 190), 380, 5500)
    g = quieten(g, g[int(30.5 * SR) : int(33 * SR)], by=16)
    sprite('place/gate', [cut(g, a, b, 0.03, 0.2) for a, b in ((5.8, 6.7), (7.9, 8.7), (14.1, 14.8), (22.9, 23.5), (40.1, 40.8), (47.5, 48.1))], -25, kbps=48)
    b = band(take('boards', 0, 10.8), 90, 2600)
    l = band(take('latch', 0, 39), 700, 6000)
    knocks = []
    for a, t in ((0.03, 4.12), (2.5, 9.72), (4.08, 14.31)):
        k, c = cut(b, a, a + 0.12, 0.003, 0.1), cut(l, t, t + 0.05, 0.003, 0.06)
        x = np.zeros(int(0.3 * SR))
        x[: len(k)] += k / np.abs(k).max()
        x[int(0.05 * SR) :][: len(c)] += c / np.abs(c).max() * 0.3
        knocks.append(x)
    sprite('place/knock', knocks, -24, kbps=48)


if __name__ == '__main__':
    for part in sys.argv[1:] or ['sea', 'wind', 'rain', 'drops', 'radio', 'built', 'left']: globals()[part]()
