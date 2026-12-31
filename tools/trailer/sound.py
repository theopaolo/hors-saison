"""The sound of the film: the music, and under it the sounds of the game, placed by hand on each shot.

    uv run --with numpy --with scipy --with soundfile tools/trailer/sound.py <music.wav> <shots.json> <out.wav>

`film.mjs cut` calls this and writes shots.json.
"""
import json
import subprocess
import sys
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

SR = 48000
SOUND = Path(__file__).parents[2] / 'src' / 'sound'
music, times, out = sys.argv[1:4]
shots = json.load(open(times))
long = max(s['cut'] for s in shots.values()) + 0.2
mix = np.zeros((int(long * SR), 2))


def load(path, rate=1.0):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '2', '-af', f'asetrate={int(44100 * rate)},aresample={SR}' if rate != 1 else f'aresample={SR}', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(pcm, 'f4').reshape(-1, 2).astype(float)


def soften(x, low=None, high=None):
    if low:
        x = sosfilt(butter(2, low, 'low', fs=SR, output='sos'), x, axis=0)
    if high:
        x = sosfilt(butter(2, high, 'high', fs=SR, output='sos'), x, axis=0)
    return x


def lay(x, at, gain, pan=0.0):
    i = int(at * SR)
    x = x[: max(0, len(mix) - i)] * 10 ** (gain / 20) * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    mix[i:i + len(x)] += x


def bed(name, shot, gain, low=None, rate=1.0, until=None, start=0.0, after=0.0, most=None):
    """A sound that lasts as long as the shot, or until another one, and melts with the picture. after, most: seconds into the shot, and how long."""
    if shot not in shots or (until or shot) not in shots:  # filmed once, not in the film any more
        return
    a, b = shots[shot]['from'] + after, shots[until or shot]
    b = a + most if most else b['from'] + b['long']
    x = load(SOUND / f'{name}.m4a', rate)
    n, over = int((b - a) * SR), int(0.15 * SR)
    x = np.roll(x, -int(start * SR), axis=0)
    while len(x) < n:  # the ends of a loop cross
        w = np.linspace(0, 1, over)[:, None]
        x = np.concatenate([x[:-over], x[-over:] * (1 - w) + x[:over] * w, x[over:]])
    x = soften(x[:n].copy(), low)
    k = min(int(1.2 * SR), n // 2)
    x[:k] *= np.sin(np.linspace(0, np.pi / 2, k))[:, None]
    x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k))[:, None]
    lay(x, a, gain)


CUTS = json.load(open(SOUND / 'index.json'))['sprites']  # where each call is in a recording


def hit(name, shot, t, gain, take=None, low=None, rate=1.0, pan=0.0, most=None):
    if shot not in shots:
        return
    x = load(SOUND / f'{name}.m4a', rate)
    if take is not None:
        a, d = CUTS[name][take]
        x = x[int(a / rate * SR): int((a + d) / rate * SR)]
    x = soften(x[: int(most * SR)] if most else x, low).copy()
    k = min(len(x), int(0.06 * SR))
    x[-k:] *= np.linspace(1, 0, k)[:, None]
    lay(x, shots[shot]['from'] + t, gain, pan)
    print(f'  {name:14s} {shot:9s} {len(x) / SR:5.2f} s, peak {20 * np.log10(np.abs(x).max() + 1e-6) + gain:6.1f} dB')


# The crossing and the pier
bed('sea/lap', 'mer', -5)
bed('wind/open', 'mer', -16, until='jetee')
bed('van/idle', 'mer', -12, low=420, rate=0.42)
bed('van/idle', 'jetee', -20, low=300, rate=0.38)
hit('bird/gull', 'mer', 3.6, -10, take=1, low=5000, pan=0.4)
hit('van/horn', 'jetee', 1.6, -11, low=900, rate=0.36, pan=-0.3)
bed('sea/pier', 'jetee', -6)
hit('bird/gull', 'jetee', 7.2, -9, take=0, pan=0.3)
# In the van
bed('sea/pier', 'fourgon', -17, low=600)
hit('van/switch', 'fourgon', 1.9, 2)
hit('paper/page', 'livre', 0.9, 1, take=0)
# On the road
bed('van/1450-on', 'depart', -14)
bed('van/road', 'depart', -13)
hit('van/splash', 'depart', 1.5, -11, most=1.4)
bed('van/1450-on', 'cabine', -13, low=2600, most=5.6)  # it stops for the sheep, waits, and goes
bed('van/idle', 'cabine', -13, low=1800, after=4.6, most=6.3)
bed('van/1450-on', 'cabine', -13, low=2600, after=9.6)
bed('wind/cab', 'cabine', -14)
hit('beast/sheep', 'cabine', 5.6, -8, take=2, pan=0.15)
hit('beast/sheep', 'cabine', 8.6, -11, take=1, pan=-0.3)
bed('wind/open', 'falaise', -12)
bed('van/1450-on', 'falaise', -23, low=1500)
hit('bird/raven', 'falaise', 5.5, -9, take=0, pan=-0.4)
bed('place/stove', 'effie', -10)
bed('place/clock', 'effie', -7)
bed('rain/roof', 'effie', -17, low=1800)
bed('sea/surf', 'plage', -12)
bed('van/1450-on', 'plage', -20, low=1800)
hit('bird/curlew', 'plage', 0.6, -11, take=0, pan=0.5)
bed('place/loom', 'metier', -8)
bed('wind/pines', 'lucioles', -11)
bed('van/1450-on', 'lucioles', -21, low=1300)
hit('bird/owl', 'lucioles', 1.0, -11, take=0, pan=0.5)
hit('van/switch', 'lucioles', 2.4, 1)
# Winter
bed('wind/moan', 'col', -11)
bed('van/1450-on', 'col', -20, low=1600)
bed('rain/hard', 'pluie', -10)
bed('step/puddle', 'pluie', -4, most=7.2)  # the walker stops at the window
bed('van/1950-on', 'roy', -14, low=2200)
bed('wind/cab', 'roy', -13)
hit('beast/woof', 'roy', 1.7, -10)
bed('sea/surf', 'galet', -10, start=6)
hit('beast/woof', 'galet', 0.75, -9, rate=1.03, pan=0.2)
hit('step/shingle', 'galet', 1.3, -12, take=0, pan=0.2)
# Spring, then the night
bed('wind/heather', 'agneaux', -13)
hit('beast/sheep', 'agneaux', 0.9, -10, take=1, rate=1.42, pan=-0.3)
hit('beast/sheep', 'agneaux', 2.3, -12, take=4, rate=1.5, pan=0.2)
hit('bird/wren', 'agneaux', 0.3, -17)
bed('wind/open', 'phare', -15)
bed('van/1450-on', 'phare', -19, low=1600)
bed('sea/surf', 'phare', -21, low=1200)
hit('bird/curlew', 'phare', 3.2, -13, take=0, pan=-0.4)
bed('sea/surf', 'banc', -11, start=12)
hit('bird/oyster', 'banc', 1.1, -16, take=0, pan=0.5)
bed('sea/surf', 'mareel', -11, start=2)
bed('sea/wade', 'mareel', -7)
bed('sea/surf', 'colline', -19, low=900)
bed('wind/open', 'colline', -17)
hit('bird/curlew', 'colline', 0.9, -15, take=1, pan=-0.4)
bed('sea/lap', 'titre', -9)
hit('bird/gull', 'titre', 3.0, -9, take=1, pan=0.1)

x, sr = sf.read(music)
n = int(len(x) * SR / sr)
x = np.stack([np.interp(np.arange(n) * sr / SR, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
# The drone begins far away: a computer would lose it. Up at the start, and the last two notes stay under the strings.
t = np.arange(n) / SR
x *= 10 ** (np.interp(t, [0, 11, 18, 28, 43, 47, 56, 66], [8, 5, 2, 1, 1, -2, -2, 3]) / 20)[:, None]
# The sounds stay under the music, and come up with it
mix *= 10 ** (np.interp(np.arange(len(mix)) / SR, [0, 18, 22, 43, 47, 66], [2, 3, 7, 7, 5, 4]) / 20)[:, None]
rms = lambda y: [round(float(20 * np.log10(np.sqrt((y[i:i + 4 * SR] ** 2).mean()) + 1e-6))) for i in range(0, len(y) - SR, 4 * SR)]
print('music ', rms(x))
print('sounds', rms(mix))
m = min(len(x), len(mix))
mix[:m] += x[:m]
mix[: int(0.6 * SR)] *= np.linspace(0, 1, int(0.6 * SR))[:, None]
k = int(2 * SR)
mix[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
sf.write(out, mix * 0.8, SR, subtype='PCM_24')
