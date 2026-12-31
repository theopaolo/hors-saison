# The motor of the library van: a tired four-cylinder diesel of about 1970, at nine settings that all repeat without a seam.
# The pipe is worked out from the physics: four uneven cylinders blow into a long pipe with a silencer and a hole in it.
# The block is real: single knocks cut out of the recording of an old marine diesel, put back at the times our cylinders fire.
# Left channel: the pipe, heard from behind. Right channel: the block, heard from the front and through the floor of the cab.
import sys
import numpy as np
from scipy import signal
from lib import SR, band, calm, cut, db, events, fade, frames, loopify, note_in, quieten, rms, save, shape, sprite, steady, take, tame, to_db

ORDER = [0, 2, 3, 1]  # which cylinder fires at each quarter of the cycle
LATE = np.array([0.0, 0.011, -0.007, 0.016])  # each injector has its own idea of the moment, in cycles
STRONG = np.array([1.0, 0.8, 1.1, 0.68])  # and of the dose


def knocks():
    """Single combustion knocks, sorted by which event of the cycle they come from. And what the engine sounds like between two of them."""
    x = take('diesel', 58, 98)
    env = np.abs(band(x, 1200, 9000))
    env = signal.sosfiltfilt(signal.butter(2, 400, fs=SR, output='sos'), env)
    # The speed drifts, so every knock is found on its own, not from a period
    at, _ = signal.find_peaks(env, distance=int(0.006 * SR), height=np.median(env) * 1.7)
    at = at[(at > 1000) & (at < len(x) - 3000)]
    # One cylinder knocks louder than all others: follow it from cycle to cycle, the rest of the head keeps its distance to it
    cycle = 0.0914 * SR
    lead = [max(at[at < cycle * 1.2], key=lambda i: env[i])]
    while lead[-1] < len(x) - 2 * cycle:
        want = lead[-1] + (np.median(np.diff(lead[-9:])) if len(lead) > 4 else cycle)
        near = at[np.abs(at - want) < 0.0014 * SR]
        lead.append(int(near[np.argmax(env[near])]) if len(near) else int(want))
    lead = np.array(lead[2:-2])
    mean = np.mean([env[i - int(0.045 * SR) : i + int(0.045 * SR)] for i in lead], 0)
    tops, _ = signal.find_peaks(mean, distance=int(0.006 * SR))
    tops = sorted(tops, key=lambda i: -mean[i])[:6]
    r = int(0.0012 * SR)
    chains = [[i + o - r + int(np.argmax(env[i + o - r : i + o + r])) for i in lead] for o in (t - int(0.045 * SR) for t in tops)]
    pre, post = int(0.0022 * SR), int(0.021 * SR)
    after = np.arange(post) / SR
    win = np.concatenate([np.linspace(0, 1, pre) ** 4, (0.86 * np.exp(-after / 0.0042) + 0.14 * np.exp(-after / 0.011)) * np.cos(np.linspace(0, np.pi / 2, post))])  # the room it stood in goes, the blow stays
    hi = band(x, 260)
    grains = [[hi[a - pre : a + post] * win for a in c] for c in chains]
    # Only those that stand out of the noise, all cylinders at the same strength
    grains = [sorted(g, key=rms)[-len(g) // 3 : -4] for g in grains]
    grains = [[y / rms(np.array(g)) * 0.1 for y in g] for g in grains]
    # Between knocks: short pieces around the quietest moments
    dips, _ = signal.find_peaks(-env, distance=int(0.01 * SR))
    dips = dips[(dips > 3000) & (dips < len(x) - 3000)]
    dips = dips[np.argsort(env[dips])][:500]
    print('knocks kept per event', [len(g) for g in grains], 'at', [round((t / SR - 0.045) * 1000, 1) for t in tops], 'ms, contrast', [round(to_db(mean[t] / np.median(mean)), 1) for t in tops], 'dB')
    return grains, [hi[d - 480 : d + 480] * np.hanning(960) for d in dips], pre


GRAINS, QUIET, PRE = knocks()


def put(y, at, g):
    """Adds a grain, going round the end."""
    i = (int(round(at)) + np.arange(len(g))) % len(y)
    y[i] += g


def pipe_filter(n):
    """From the exhaust ports to the open air behind the van, in circles."""
    f = np.fft.rfftfreq(n, 1 / SR)
    w = 2j * np.pi * f
    back = -0.72 * np.exp(-((f / 700) ** 1.2))  # what the open end sends back
    tail = 1 / (1 - back * np.exp(-w * 2 * 1.9 / 470))  # tailpipe, 1.9 m of warm gas
    down = 1 / (1 - 0.45 * back * np.exp(-w * 2 * 2.6 / 520))  # downpipe to the silencer
    box = 1 / (1 + (f / 260) ** 2) ** 0.6 + 0.04  # silencer, rusted through in one place
    leak = 0.3 * np.exp(-((f / 2600) ** 2)) * f / (f + 400)
    air = f / (f + 170)  # a small opening does not push the low notes far
    ground = 1 + 0.5 * np.exp(-w * 0.0031) + 0.2 * np.exp(-w * 0.0147) * np.exp(-((f / 1500) ** 2))
    return (tail * down * box + leak) * air * ground


def body_filter(n):
    f = np.fft.rfftfreq(n, 1 / SR)
    return 1 / (1 + (f / 95) ** 2) * f / (f + 28)


def engine(crank, load, seconds, seed=1, rough=0.0):
    """crank: function of time in seconds, revolutions so far. load: 0 to 1, a number or a function of time.
    Returns pipe and block. Everything goes round the end, so when crank grows by whole cycles over `seconds` the result is a loop."""
    rng = np.random.default_rng(seed)
    n = int(round(seconds * SR))
    t = np.arange(n) / SR
    turns = np.array([crank(v) for v in t[::48]])
    when = lambda c: np.interp(c, turns / 2, t[::48]) * SR  # sample at which so many cycles are done
    force = load if callable(load) else (lambda _: load)
    cycles = int(np.floor(turns[-1] / 2 + 0.5))
    rate = np.interp(t, t[::48], np.gradient(turns, t[::48]))  # rev/s
    pipe, block, thump = np.zeros(n), np.zeros(n), np.zeros(n)
    flow = np.zeros(n)
    drift = rng.normal(0, 1, (cycles + 1, 4))
    for c in range(cycles):
        for q, cyl in enumerate(ORDER):
            at = when(c + (q + 0.02) / 4 + LATE[cyl] + drift[c, cyl] * (0.0016 + 0.004 * rough))
            if at >= n - 1: continue
            k = min(int(at), n - 1)
            hz, L = max(rate[k], 1.0), force(k / SR)
            miss = rough and rng.random() < rough * 0.35
            a = STRONG[cyl] ** (1.3 - 0.8 * L) * (1 + rng.normal(0, 0.05 + 0.13 * (1 - L))) * (0.25 if miss else 1)
            # Blow-down: the valve lets the pressure go in about 40 degrees of crank, then the piston pushes the rest out
            tau = 0.00035 + 0.011 / hz
            m = int(min(tau * 30, 0.09) * SR)
            s = np.arange(m) / SR / tau
            puff = s * np.exp(1 - s) + 0.16 * np.sin(np.linspace(0, np.pi, m)) - 0.3 * np.exp(-((s - 6) ** 2) / 5)
            put(pipe, at + 0.33 / hz * SR, puff * a * (0.35 + 0.95 * L) * (1 + 0.012 * hz))
            put(flow, at + 0.33 / hz * SR, puff.clip(0) * a * (0.25 + L))
            # The knock: hard when it idles, harder when it pulls, nearly gone when the wheels drive it
            hit = a * (0.5 + 0.75 * L) * (0.55 + 0.014 * hz)
            g = GRAINS[cyl][rng.integers(len(GRAINS[cyl]))]
            put(block, at - PRE + rng.normal(0, 6), g * hit)
            put(thump, at, np.exp(-np.arange(1600) / 260) * np.sin(np.arange(1600) / 1600 * np.pi) * hit * 0.9)
            # Two valves close for every fire, lighter, from the other end of the head
            for off, light in ((0.31, 0.2), (0.62, 0.15)):
                g = GRAINS[4 + (cyl + (off > 0.5)) % 2]
                put(block, at + off / hz * SR, g[rng.integers(len(g))] * light * (0.7 + 0.01 * hz))
    # Gears, pump and belt between the knocks: grains of the quiet moments, thick enough to be a floor
    bed = np.zeros(n)
    step = 200
    for i in range(0, n, step): put(bed, i + rng.integers(-90, 90), QUIET[rng.integers(len(QUIET))] * (1 if rng.random() < 0.5 else -1))
    hzn = rate / 10.8
    bed *= 0.3 * (0.35 + 0.65 * hzn / hzn.max()) * (0.4 + 0.02 * rate.max())
    # Breath of the pipe and of the air filter, loudest while gas moves
    hiss = rng.normal(0, 1, n)
    flow /= max(flow.max(), 1e-6)
    L = np.array([force(v) for v in t[::480]]).repeat(480)[:n] if callable(load) else load
    pipe += hiss * (flow + 0.12 * flow.mean()) * 0.5 * (0.3 + L)
    suck = np.roll(flow, int(0.5 / max(rate.mean(), 1) * SR)) * rng.normal(0, 1, n)
    P = np.fft.irfft(np.fft.rfft(pipe) * pipe_filter(n), n)
    P = shape(P, [(20, -14), (45, -10), (68, -6), (110, 0), (240, 2), (700, 4), (2000, 5), (6000, 0), (20000, -10)])  # measured against old trucks on the road
    # It stands in a tin box full of pipes. Without it the knocks tick: over one cycle the level moved by 55%, on seven real engines it is 18 to 32%.
    k = np.arange(int(0.07 * SR)) / SR
    box = rng.normal(0, 1, len(k)) * np.exp(-k / 0.016) * (1 - np.exp(-k / 0.003))
    B = block + bed
    B += np.fft.irfft(np.fft.rfft(block) * np.fft.rfft(box / rms(box) / len(k) ** 0.5, n), n) * 0.85
    T = np.fft.irfft(np.fft.rfft(thump) * body_filter(n), n)
    S = shape(suck, [(20, -40), (120, -6), (240, 0), (480, -5), (900, -14), (2500, -26), (9000, -46), (20000, -60)])
    B = shape(B, [(20, 0), (300, 0), (520, -4), (900, -5), (1500, 1), (3000, 4), (6000, 2), (12000, -4), (20000, -20)])
    return np.stack([P, B * 1.0 + T * 0.5 + S * 0.35 * (0.2 + L)])


def loop(rpm, load, seconds=4.0, **k):
    # A whole number of cycles in a whole number of frames: the game works the exact speed out from the length
    cycles = round(seconds * rpm / 120)
    seconds = frames(cycles * 120 / rpm) / SR
    # The governor hunts a little when it idles
    hunt = 0.05 if rpm < 700 else 0.006
    crank = lambda t: 2 * cycles * t / seconds + hunt * (np.sin(2 * np.pi * 3 * t / seconds) + 0.6 * np.sin(2 * np.pi * 7 * t / seconds + 1))
    return engine(crank, load, seconds, seed=int(rpm + load * 10), **k)


SPEEDS = [640, 1000, 1450, 1950, 2500]


def motor():
    """Loops. Louder with speed and load, but only half as much as in life: the game adds the rest."""
    made = {'idle': loop(640, 0.3, 7.0, rough=0.35)}
    for rpm in SPEEDS[1:]:
        made[f'{rpm}-off'] = loop(rpm, 0.08, 3.6)
        made[f'{rpm}-on'] = loop(rpm, 1.0, 3.6)
    for name, x in made.items():
        x = np.stack([c * (db(-20) / rms(c)) ** 0.5 for c in x])
        save('van/' + name, x, rms_db=to_db(rms(x)), peak=-2, loop=True, kbps=96)


def turning():
    """The engine comes to life, and dies."""
    # Starter motor: the real one of an old truck, slowed a little, then ours takes over, coughing
    s = band(take('oldtruck', 4.76, 5.5), 160, 6500)
    s = signal.resample(s, int(len(s) * 1.12))
    pump = 1 + 0.45 * np.sin(2 * np.pi * 6.4 * np.arange(len(s)) / SR)  # each compression holds it back
    s = fade(s * pump, 0.012, 0.09)
    grid_t = np.array([0, 0.55, 0.85, 1.15, 1.5, 1.9, 2.4, 3.0])
    rpm = np.array([170, 190, 420, 820, 1120, 930, 700, 640])
    fine = np.linspace(0, 3, 3001)
    turns = np.concatenate([[0], np.cumsum(np.interp(fine, grid_t, rpm)[:-1] / 60 * 0.001)])
    force = lambda t: float(np.interp(t, [0, 0.42, 0.5, 0.9, 1.3, 1.8, 3], [0, 0, 0.55, 1, 0.8, 0.35, 0.3]))
    x = engine(lambda t: np.interp(t, fine, turns), force, 3.0, seed=5, rough=0.8)
    x[:, : int(0.44 * SR)] *= 0.12  # nothing burns yet
    x = np.stack([c * db(-19) / rms(c[int(1.4 * SR) :]) for c in x])
    x[1, : len(s)] += s / rms(s) * db(-17)
    clunk = np.exp(-np.arange(4000) / 500) * np.sin(2 * np.pi * 130 * np.arange(4000) / SR)
    x[1, :4000] += clunk * 0.25
    save('van/start', np.stack([fade(c, 0.002, 0.9) for c in x]), rms_db=-22, peak=-2, kbps=96)
    # Fuel off: it runs on for three beats, shakes on its mounts and rolls back
    grid_t = np.array([0, 0.25, 0.5, 0.72, 0.9, 1.6])
    rpm = np.array([630, 560, 380, 170, 0, 0])
    fine = np.linspace(0, 1.6, 1601)
    turns = np.concatenate([[0], np.cumsum(np.interp(fine, grid_t, rpm)[:-1] / 60 * 0.001)])
    x = engine(lambda t: np.interp(t, fine, turns + 1e-9 * np.arange(1601)), lambda t: 0.25 * max(0, 1 - t / 0.35), 1.6, seed=9, rough=0.3)
    x = np.stack([c * db(-19) / rms(c[: int(0.25 * SR)]) for c in x])
    t = np.arange(x.shape[1]) / SR
    for at, a in ((0.42, 0.4), (0.62, 0.75), (0.83, 1), (1.0, 0.5), (1.13, 0.22)):  # the body of the van takes the last turns
        k = (t - at).clip(0)
        x[1] += a * 0.32 * np.sin(2 * np.pi * (31 - 4 * at) * k) * np.exp(-k / 0.05) * (t > at) + a * 0.05 * band(rng.normal(0, 1, len(t)), 250, 1600) * np.exp(-k / 0.018) * (t > at)
    save('van/stop', np.stack([fade(c, 0.002, 0.3) for c in x]), rms_db=-24, peak=-3, kbps=96)


def ticks():
    """Hot iron going cold: single knocks of the real engine, small and far down in the block. Sines sounded like beeps here."""
    r = np.random.default_rng(8)
    out = []
    for i in range(60):
        g = band(GRAINS[i % 4][r.integers(len(GRAINS[i % 4]))], 700, 7000)
        k = np.arange(len(g)) / SR
        out.append(np.concatenate([fade(g * np.exp(-(k - PRE / SR).clip(0) / 0.006), 0.001, 0.008), np.zeros(480)]))
    sprite('van/tick', sorted(out, key=note_in)[:12], -28, kbps=64, even=0.4)


def gears():
    # The stick through its gate, and a clutch: two dull clacks
    b = take('boards', 0, 10.8)
    hits = [cut(band(b, 120, 2600), a, a + 0.09, 0.003, 0.06) for a in (0.03, 1.33, 2.5, 4.08, 5.94, 7.65)]
    metal = lambda f: np.sin(2 * np.pi * f * np.arange(3000) / SR) * np.exp(-np.arange(3000) / 420)
    out = []
    for i in range(4):
        x = np.zeros(int(0.42 * SR))
        for at, h, g in ((0.01, hits[i], 0.6), (0.17 + 0.02 * i, hits[(i + 2) % 6], 1.0)):
            k = int(at * SR)
            x[k : k + len(h)] += h / np.abs(h).max() * g
            x[k : k + 3000] += metal(410 + 60 * i) * g * 0.12
        out.append(fade(band(x, 90, 1900), 0.002, 0.06))
    sprite('van/shift', out, -24, kbps=64)
    # Second gear catches: teeth against teeth, 0.4 s
    n = int(0.46 * SR)
    t = np.arange(n) / SR
    teeth = np.zeros(n)
    at = 0.0
    while at < t[-1] - 0.02:
        g = GRAINS[int(rng.integers(6))]
        g = g[rng.integers(len(g))][:900]
        k = int(at * SR)
        m = min(900, n - k)
        teeth[k : k + m] += g[:m] * rng.uniform(0.5, 1.2)
        at += 1 / (330 - 260 * at) * rng.uniform(0.9, 1.1)
    save('van/grind', fade(shape(teeth, [(20, -30), (300, -4), (900, 0), (2400, 2), (6000, -12), (20000, -40)]) * np.interp(t, [0, 0.05, 0.3, 0.46], [0.3, 1, 0.8, 0]), 0.01, 0.06), rms_db=-22, kbps=64)
    # Straight-cut gears sing at the speed of the road
    n = frames(3)
    t = np.arange(n) / n * 3
    wob = 0.5 * np.sin(2 * np.pi * 7 * t) + 0.25 * np.sin(2 * np.pi * 16 / 3 * t)
    y = sum(a * np.sin(2 * np.pi * 480 * k * t + k * wob + k) * (1 + 0.3 * np.sin(2 * np.pi * (7 * k % 11 + 1) / 3 * t)) for k, a in ((1, 1), (2, 0.42), (3, 0.2), (4, 0.06)))
    hiss = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * np.exp(-((np.fft.rfftfreq(n, 1 / SR) - 500) / 130) ** 2), n)
    save('van/whine', y + hiss / rms(hiss) * 0.35, -24, loop=True, kbps=48)


def scatter(seconds, rate, grains, spread=0.6):
    """A loop made of many small things that knock, at random."""
    n = frames(seconds)
    y = np.zeros(n)
    for _ in range(int(seconds * rate)):
        g = grains[rng.integers(len(grains))]
        put(y, rng.integers(n), g * np.exp(rng.normal(0, spread)))
    return y


def body():
    """What the road does to it: tyres, shelves, tins."""
    save('van/road', loopify(steady(calm(band(take('cabdrive', 4, 105), 70, 5000), 11, 70, 5000), 1, 0.9), 2), -24, loop=True, kbps=64)
    save('van/spray', loopify(steady(calm(band(take('rainhard', 3, 85), 1100, 11000), 9), 1, 0.9), 2), -26, loop=True, kbps=64)
    w = band(take('shingle', 6, 90), 220, 7000)
    ev = [e for e in events(w, gap=0.05, up=9) if e[1] - e[0] > 0.05]
    grit = [cut(w, a, min(b, a + 0.12), 0.004, 0.05) for a, b in ev[:70]]
    grit = [g / rms(g) for g in grit]
    save('van/rough', scatter(7, 60, grit, 0.5), -24, loop=True, kbps=64)
    s = band(take('sticks', 0, 58), 350, 5200)
    ev = [e for e in events(s, gap=0.04, up=20) if e[1] - e[0] < 0.4]
    wood = [cut(s, a, min(b, a + 0.07), 0.002, 0.03) for a, b in ev[:40]]
    b = band(take('bookdrop'), 80, 2500)
    l = band(take('latch', 0, 39), 700, 6500)
    ev = [e for e in events(l, gap=0.04, up=18) if e[1] - e[0] < 0.2]
    tin = [cut(l, a, b_, 0.002, 0.03) for a, b_ in ev[:20]]
    one = lambda gs, g: [x / np.abs(x).max() * g for x in gs]
    save('van/rattle', tame(scatter(8, 34, one(wood, 0.8) + one([b, b, b, b, b, b], 1.4) + one(tin[:8], 0.25), 0.55), 12), -26, loop=True, kbps=64)
    # Books lean into a bend: a slide along the board, then one after the other against the end of the shelf
    d = band(take('drawer', 7.2, 8.2), 150, 2600)
    out = []
    for i in range(4):
        x = np.zeros(int(1.1 * SR))
        k = fade(d[int(0.1 * i * SR) :][: int(0.5 * SR)], 0.12, 0.2)
        x[: len(k)] += k / rms(k) * 0.05
        for j in range(3 + i % 3):
            at = int((0.22 + 0.11 * j + rng.uniform(0, 0.07)) * SR)
            g = b / np.abs(b).max() * rng.uniform(0.35, 1) * 0.6
            x[at:][: len(g)] += g[: len(x) - at]
        out.append(fade(x, 0.01, 0.2))
    sprite('van/books', out, -25, kbps=64)
    m = band(take('lunchbox', 0, 5.7), 260, 6000)
    sprite('van/clink', [cut(m, a, b_, 0.004, 0.12) for a, b_ in ((1.04, 1.27), (1.76, 1.83), (0.36, 0.4), (3.07, 3.12))], -28, kbps=64)


def tyres():
    """Off the road, one loop for each ground: the same footsteps as in foley.py, cut small and thrown under the wheels."""
    def crumbs(source, a, b, lo, hi, long, up=9):
        x = band(take(source, a, b), lo, hi)
        x = quieten(x, calm(x, 0.35, lo, hi), by=18, over=1.8)
        ev = [e for e in events(x, gap=0.05, up=up, lo=lo) if e[1] - e[0] > 0.05]
        out = []
        for p, q in ev[:90]:
            for at in np.arange(p, max(p + 0.01, q - long), long * 0.7): out.append(cut(x, at, at + long, 0.02, 0.06))
        return [g / rms(g) for g in out if len(g) > 0.04 * SR and rms(g) > 0]
    # Under the crumbs, what the rubber does to the ground: a dull push that never stops
    def push(seconds, lo, hi):
        n = frames(seconds)
        f = np.fft.rfftfreq(n, 1 / SR)
        y = np.fft.irfft(np.fft.rfft(rng.normal(0, 1, n)) * (f > 30) / (1 + (lo / np.maximum(f, 1)) ** 4) ** 0.5 / (1 + (f / hi) ** 4) ** 0.5, n)
        return y / rms(y)
    over = lambda y: y / rms(y)
    blades = crumbs('grasswalk', 0, 7.7, 500, 9000, 0.12)
    frost = crumbs('frost', 2, 60, 350, 6000, 0.1)
    grass = over(scatter(8, 45, blades, 0.4)) * 0.8 + over(scatter(8, 40, frost, 0.5)) * 0.5
    # Blades that whip the floor: high and light, over a soft roll
    save('van/grass', tame(over(shape(grass, [(20, -20), (500, -14), (1000, -7), (2500, 0), (6000, 2), (9000, 0), (20000, -14)])) * 0.8 + push(8, 60, 170) * 0.8, 11), -24, loop=True, kbps=64)
    # Water that a wheel parts: it flies and falls back, nothing slaps
    x = band(take('fountain', 5, 95), 250, 9000)
    save('van/splash', tame(loopify(steady(calm(shape(x, [(20, -12), (250, -4), (600, 0), (2200, 0), (4500, -6), (9000, -16), (20000, -34)]), 10, 300, 8000), 0.5, 0.8), 2), 9), -24, loop=True, kbps=64)
    # Peat that is full of water: it gives, it sucks at the tread, and a little of it flies up
    water = crumbs('puddle', 0, 39, 180, 5000, 0.16)
    mud = over(scatter(9, 14, water, 0.7)) * 0.7 + over(scatter(9, 40, frost, 0.5)) * 0.4
    save('van/mud', tame(over(shape(mud, [(20, 0), (700, 0), (1500, -6), (3500, -16), (9000, -30), (20000, -40)])) + push(9, 70, 220) * 0.6, 11), -24, loop=True, kbps=64)
    # So many grains that none can be heard: a long hush
    sand = crumbs('beachwalk', 29, 56, 450, 9000, 0.14)
    save('van/sand', over(shape(scatter(8, 160, sand, 0.2), [(20, 0), (400, 0), (900, -5), (2000, -9), (4500, -15), (9000, -26), (20000, -40)])) * 0.6 + push(8, 130, 480) * 0.8, -24, loop=True, kbps=64)


def doors():
    c = band(take('cardoor', 0, 27.6), 48, 9000)
    c = quieten(c, c[int(13.2 * SR) : int(14.2 * SR)], by=14)
    hit = lambda a, w=0.62: cut(c, a, a + w, 0.012, 0.2)
    sprite('van/door', [hit(3.28), hit(7.12), hit(11.55), hit(21.45), hit(25.08)], -20, kbps=80, even=0.9)
    # Handle, latch, then hinges that have not been greased since the last keeper
    o = band(take('cardoor2', 7.9, 12.6), 90, 8000)
    o = quieten(o, o[int(1.4 * SR) : int(2.0 * SR)], by=14)
    q = band(take('squeal', 0, 9.3), 700, 4200)
    e = sorted(events(q, gap=0.08, up=10), key=lambda e: e[0] - e[1])[0]
    hinge = cut(q, e[0], min(e[1], e[0] + 0.5), 0.05, 0.2)
    x = np.zeros(int(1.25 * SR))
    k = cut(o, 0.33, 0.98, 0.01, 0.2)
    x[: len(k)] += k / np.abs(k).max()
    x[int(0.36 * SR) :][: len(hinge)] += hinge / np.abs(hinge).max() * 0.2
    save('van/open', fade(x, 0.002, 0.15), -24, kbps=80)
    s = take('couch', 0, 1.53)
    spring = np.zeros(int(1.2 * SR))
    for at, f, a in ((0.1, 610, 1), (0.19, 730, 0.6), (0.42, 540, 0.5), (0.55, 820, 0.25)):
        k = np.arange(int(0.35 * SR)) / SR
        y = sum(np.sin(2 * np.pi * f * r * k * (1 + 0.05 * np.exp(-k / 0.05))) / r * np.exp(-k * r / 0.09) for r in (1, 1.52, 2.31, 3.4))
        spring[int(at * SR) :][: len(y)] += y * a * (1 - np.exp(-k / 0.008))
    seat = band(s, 55, 2800)
    seat = seat / np.abs(seat).max()
    seat[: min(len(seat), len(spring))] += spring[: len(seat)] * 0.035
    save('van/seat', fade(seat, 0.01, 0.4), -25, kbps=64)
    w = band(take('squeakywindow', 4.4, 7.0), 180, 7500)
    w = quieten(w, band(take('squeakywindow', 7.2, 8.3), 180, 7500), by=14)
    save('van/window', tame(fade(w[int(0.15 * SR) : int(2.35 * SR)], 0.03, 0.15), 11), -27, kbps=64)
    l = band(take('latch', 0, 39), 350, 7000)
    sprite('van/switch', [cut(l, a, a + 0.05, 0.003, 0.05) for a in (4.12, 9.72, 14.31)], -26, kbps=64)


def wipers():
    x = band(take('wipers', 0, 15.2), 90, 6500)
    x = quieten(x, calm(x, 0.4), by=10)
    r = band(take('rubber', 0, 58), 500, 5000)
    ev = sorted([e for e in events(r, gap=0.1, up=14) if 0.12 < e[1] - e[0] < 0.7], key=lambda e: e[0])
    out = []
    for i, a in enumerate((0.55, 2.05, 3.55, 5.05, 8.07, 9.57)):
        s = fade(x[int(a * SR) : int((a + 0.68) * SR)], 0.08, 0.12)
        s = shape(s, [(20, -30), (90, -12), (200, -3), (400, 0), (3000, 3), (20000, 0)])  # you hear the blade, the motor is behind the dashboard
        s = s / rms(s)
        e = ev[(i * 5 + 3) % len(ev)]
        q = cut(r, e[0], min(e[1], e[0] + 0.3), 0.05, 0.12)
        q = band(q / rms(q), None, 2600) * (0.5 if i % 2 else 0.28)  # the blade drags, not every time as much
        k = int(0.12 * SR)
        s[k : k + len(q)] += q[: len(s) - k]
        out.append(s)
    sprite('van/wiper', out, -26, kbps=64)


def habits():
    """What only this one does."""
    # The belt slips when it is cold and damp: a chirp for every turn, until it has warmed its groove
    n = int(0.95 * SR)
    t = np.arange(n) / SR
    f = np.interp(t, [0, 0.12, 0.5, 0.95], [1010, 1190, 1120, 930]) * (1 + 0.012 * np.sin(2 * np.pi * 21 * t)) + 14 * band(rng.normal(0, 1, n), None, 60) / 0.05
    p = 2 * np.pi * np.cumsum(f) / SR
    slip = np.clip(np.sin(2 * np.pi * np.cumsum(np.interp(t, [0, 0.95], [16, 23])) / SR) * 0.6 + 0.55, 0.08, 1)
    x = sum(a * np.sin(k * p + k) for k, a in ((1, 1), (2, 0.5), (3, 0.42), (4, 0.16), (5, 0.12))) + band(rng.normal(0, 1, n), 1800, 6000) * 1.3
    save('van/belt', fade(x * slip * np.interp(t, [0, 0.08, 0.4, 0.95], [0.2, 1, 0.7, 0]), 0.02, 0.2), -26, kbps=48)
    # The lid of the glove box, at 1500 turns a minute: it answers every fire of the engine, and misses some
    cycles, n = 32, 120 * 1024
    l = band(take('latch', 0, 39), 800, 5600)
    ev = [e for e in events(l, gap=0.04, up=18) if e[1] - e[0] < 0.2]
    tin = [cut(l, a, min(b, a + 0.02), 0.001, 0.012) for a, b in ev[:16]]
    tin = [g / np.abs(g).max() for g in tin]
    y = np.zeros(n)
    for i in range(cycles * 4):
        wave = 0.55 + 0.45 * np.sin(2 * np.pi * i / (cycles * 4) * 3)
        for off, a in ((0, 1), (0.42, 0.5)):
            if rng.random() < 0.12: continue
            put(y, (i + off + rng.normal(0, 0.03)) / (cycles * 4) * n, tin[rng.integers(len(tin))] * a * wave * rng.uniform(0.5, 1))
    save('van/lid', shape(y, [(20, -20), (900, 0), (2400, 0), (5000, -8), (20000, -30)]), -26, loop=True, kbps=64)


def grid():
    """A tyre drops between two bars of a cattle grid and hits the next: rubber, then the steel tube, then the pit under it."""
    rail = [band(take(r, 0, 0.5), 160, 5000) for r in ('railing', 'railing2')]
    rail = [r[int(np.abs(r).argmax()) - 60 :][: int(0.3 * SR)] / np.abs(r).max() for r in rail]
    out = []
    for i in range(8):
        k = np.arange(int(0.3 * SR)) / SR
        f = 236 * rng.uniform(0.93, 1.07)
        tube = sum(a * np.sin(2 * np.pi * f * r * k + rng.uniform(0, 6)) * np.exp(-k / t) for r, a, t in ((1, 1, 0.075), (2.76, 0.55, 0.05), (5.4, 0.22, 0.03), (8.9, 0.08, 0.02)))
        pit = np.sin(2 * np.pi * (74 * k + 0.6 * np.exp(-k / 0.012))) * np.exp(-k / 0.04)
        r = rail[i % 2]
        x = tube * 0.6 + pit * 0.6
        x[: len(r)] += r * 0.45 * rng.uniform(0.7, 1.1)
        out.append(fade(band(x * (1 - np.exp(-k / 0.0007)), 50), 0, 0.12))
    sprite('van/grid', out, -22, kbps=48)


def horn():
    """Two trumpets that were tuned together in 1970."""
    n = int(0.62 * SR)
    t = np.arange(n) / SR
    y = np.zeros(n)
    for f0, late in ((331, 0.0), (421, 0.012)):
        k = (t - late).clip(0)
        f = f0 * (1 - 0.05 * np.exp(-k / 0.02) - 0.03 * (k > 0.43) * (k - 0.43) / 0.1)
        p = np.cumsum(f) / SR + 0.0015 * np.cumsum(rng.normal(0, 1, n)) / 30
        pulse = np.exp(-((p % 1) / 0.13) ** 2) - 0.23  # a steel plate that slaps its seat once a turn
        e = np.interp(k, [0, 0.018, 0.05, 0.43, 0.5], [0, 0.6, 1, 0.92, 0])
        y += pulse * e
    x = shape(y, [(20, -60), (250, -12), (420, 0), (900, 3), (1900, 5), (2700, 1), (4200, -9), (8000, -26), (20000, -60)])
    save('van/horn', fade(x, 0.002, 0.05), -20, kbps=80)


def toot():
    """The postman's horn: smaller, higher, and two short pushes with the heel of the hand. Then the single one he answers with."""
    def push(long, bend):
        n = int((long + 0.09) * SR)
        t = np.arange(n) / SR
        y = np.zeros(n)
        for f0, late, loud in ((402, 0.0, 1), (507, 0.007, 0.8)):
            k = (t - late).clip(0)
            f = f0 * bend * (1 - 0.07 * np.exp(-k / 0.014) - 0.05 * ((k - long) / 0.05).clip(0, 1))  # the plate takes a moment to get going, and sags when he lets go
            p = np.cumsum(f) / SR + 0.0018 * np.cumsum(rng.normal(0, 1, n)) / 30
            pulse = np.exp(-((p % 1) / 0.12) ** 2) - 0.21
            y += loud * pulse * np.interp(k, [0, 0.014, 0.04, long, long + 0.045], [0, 0.55, 1, 0.9, 0])
        return y
    def outdoors(y):
        x = np.concatenate([y, np.zeros(int(0.12 * SR))])
        for late, loud in ((0.0043, 0.45), (0.019, 0.2), (0.047, 0.1)):  # off the road, off the other van, off the bank
            x[int(late * SR):] += band(x, None, 2600)[:-int(late * SR)] * loud
        return fade(shape(x, [(20, -60), (280, -14), (480, 0), (1000, 2), (2100, 4), (3000, 0), (4600, -10), (8000, -26), (20000, -60)]), 0.002, 0.06)
    two = np.zeros(int(0.5 * SR))
    for at, long, bend, loud in ((0, 0.075, 1.004, 0.85), (0.178, 0.135, 1, 1)):
        y = push(long, bend) * loud
        two[int(at * SR):][:len(y)] += y
    sprite('van/toot', [outdoors(two), outdoors(push(0.16, 1.002))], -20, kbps=80)


def post():
    """The postman's petrol engine: lighter, smoother, no knock. Three speeds."""
    for rpm in (820, 1700, 2700):
        x = loop(rpm, 0.35 if rpm < 900 else 0.6, 2.6, rough=0.1 if rpm < 900 else 0)
        y = x[0] / rms(x[0]) + shape(x[1], [(20, -20), (500, -12), (1500, -8), (3000, 0), (7000, 0), (20000, -30)]) / rms(x[1]) * 0.4
        save(f'van/post-{rpm}', y, -23, loop=True, kbps=48)


rng = np.random.default_rng(31)

if __name__ == '__main__':
    for part in sys.argv[1:] or ['motor', 'turning', 'ticks', 'gears', 'body', 'tyres', 'doors', 'wipers', 'habits', 'grid', 'horn', 'toot', 'post']: globals()[part]()
