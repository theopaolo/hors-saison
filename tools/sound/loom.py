# Murdo's loom, made from nothing: no recording to fetch. One turn of the pedals a second, two threads, and each thread is a clack, a flight and a blow.
import numpy as np
from lib import SR, band, db, frames, rms, save, shape

rng = np.random.default_rng(1998)
TURNS = 6
n = frames(TURNS)
x = np.zeros(n)


def put(y, at, gain):
    """Whatever goes past the end comes back at the beginning."""
    i = (int(at * SR) + np.arange(len(y))) % n
    np.add.at(x, i, y * gain)


def knock(partials, dull, seconds=0.35):
    """Wood or iron that is struck: a few notes that die, and the noise of the contact."""
    t = np.arange(int(seconds * SR)) / SR
    y = sum(a * np.sin(2 * np.pi * f * rng.normal(1, 0.012) * t + rng.uniform(0, 6)) * np.exp(-t / d) for f, a, d in partials)
    grit = band(rng.normal(0, 1, len(t)), 200, dull) * np.exp(-t / 0.011)
    y = (y / rms(y[: SR // 20]) + 0.9 * grit / rms(grit[: SR // 50])) * (1 - np.exp(-t / 0.0007))
    return y * np.minimum(1, (seconds - t) / 0.04)


for k in range(TURNS * 2):
    at = k * n / SR / (TURNS * 2)
    loud = rng.uniform(0.85, 1.1)
    way = 1 if k % 2 else 0.9  # the box on the left does not sound like the one on the right
    # The stick throws the shuttle, which crosses and lands
    put(knock([(410 * way, 1, 0.03), (930 * way, 0.7, 0.02), (1710, 0.4, 0.012)], 6000, 0.2), at + 0.02 + rng.normal(0, 0.004), 0.42 * loud)
    t = np.arange(int(0.16 * SR)) / SR
    put(band(rng.normal(0, 1, len(t)), 700, 3800) * np.sin(np.pi * t / 0.16) ** 2, at + 0.05, 0.16)
    put(knock([(350 / way, 1, 0.035), (760 / way, 0.8, 0.025), (1480, 0.3, 0.014)], 5000, 0.2), at + 0.21 + rng.normal(0, 0.005), 0.5 * loud)
    # The reed strikes the cloth: the whole shed gets it
    put(knock([(68, 1.5, 0.07), (112, 1.2, 0.055), (196, 0.8, 0.04), (505, 0.25, 0.02)], 1500, 0.4), at + 0.33 + rng.normal(0, 0.004), 1.0 * loud)
    put(knock([(1230, 1, 0.05), (2110, 0.7, 0.035), (3170, 0.4, 0.02)], 8000, 0.25), at + 0.335, 0.09)  # iron that is loose somewhere
    put(knock([(270, 1, 0.03), (610, 0.6, 0.02)], 3000, 0.15), at + 0.43 + rng.normal(0, 0.006), 0.24)  # the shafts change places

# The chain, tooth by tooth, a little faster when the leg pushes
teeth = TURNS * 38
for k in range(teeth):
    u = k / teeth
    at = (u + 0.0022 * np.sin(2 * np.pi * u * TURNS * 2)) * n / SR
    put(knock([(2300, 1, 0.004), (3900, 0.6, 0.003)], 7000, 0.03), at, 0.035 * (1 + 0.4 * np.sin(2 * np.pi * u * TURNS * 2)))

# A shed of boards answers, quickly
X = np.fft.rfft(x)
t = np.arange(n) / SR
room = rng.normal(0, 1, n) * np.exp(-t / 0.06) * (t > 0.006)
room = band(room, 160, 3500)
x = x + np.fft.irfft(X * np.fft.rfft(room / np.sqrt((room**2).sum())), n) * db(-9)
save('place/loom', shape(x, [(30, -12), (70, 0), (300, 1), (2500, 0), (7000, -5), (14000, -18)]), -24, peak=-4, loop=True, kbps=64)
