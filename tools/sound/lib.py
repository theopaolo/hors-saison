# What the sound scripts share: reading a recording, cutting it, making it loop, writing it for the game.
# Recordings come from sources.json: python3 tools/sound/fetch.py brings them to $SOUND_RAW (tools/sound/raw by default).
import fcntl, json, os, subprocess
import numpy as np
from scipy import signal

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.environ.get('SOUND_RAW', os.path.join(HERE, 'raw'))
OUT = os.path.join(HERE, '../../src/sound')
SOURCES = json.load(open(os.path.join(HERE, 'sources.json')))
FRAME = 1024  # AAC works in blocks of this many samples. A loop that is a whole number of them is coded the same way on both sides of its join
EDGE = 6 * FRAME / SR  # a loop is written with this much of itself again on both sides, so a decoder may shift it and it still joins

db = lambda v: 10 ** (v / 20)
to_db = lambda x: 20 * np.log10(max(x, 1e-9))
rms = lambda x: float(np.sqrt(np.mean(np.square(x)) + 1e-18))


def take(source, a=0, b=None, stereo=False):
    """Seconds a to b of a recording. Mono: (n,), stereo: (2, n)."""
    path = os.path.join(RAW, SOURCES[source]['item'], os.path.basename(SOURCES[source]['file']))
    cut = ['-ss', str(a)] + (['-t', str(b - a)] if b else [])
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', *cut, '-i', path, '-ac', '2' if stereo else '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4').astype(float)
    return x.reshape(-1, 2).T if stereo else x


def band(x, lo=None, hi=None, order=2):
    """Keeps what lies between lo and hi, without moving it in time."""
    nyq = SR / 2 * 0.98
    if lo and hi: sos = signal.butter(order, [lo, min(hi, nyq)], 'band', fs=SR, output='sos')
    elif lo: sos = signal.butter(order, lo, 'high', fs=SR, output='sos')
    else: sos = signal.butter(order, min(hi, nyq), fs=SR, output='sos')
    return signal.sosfiltfilt(sos, x, axis=-1)


def shape(x, curve):
    """Equalises in circles, so a loop stays a loop. curve: [(Hz, dB)...]"""
    X = np.fft.rfft(x, axis=-1)
    f = np.fft.rfftfreq(x.shape[-1], 1 / SR)
    hz, gain = zip(*curve)
    return np.fft.irfft(X * 10 ** (np.interp(np.log(f + 1), np.log(np.array(hz) + 1), gain) / 20), x.shape[-1], axis=-1)


def quieten(x, noise, by=18, over=1.6):
    """Takes a steady background out of a recording. noise: a stretch of it alone."""
    n, hop = 1024, 256
    _, _, N = signal.stft(noise, SR, nperseg=n, noverlap=n - hop)
    floor = np.sqrt((np.abs(N) ** 2).mean(1, keepdims=True)) * over
    _, _, X = signal.stft(x, SR, nperseg=n, noverlap=n - hop)
    gain = np.clip(1 - (floor / (np.abs(X) + 1e-12)) ** 2, db(-by) ** 2, 1) ** 0.5
    gain = signal.convolve2d(gain, np.outer(np.hanning(5) + 0.1, np.hanning(7) + 0.1) / ((np.hanning(5) + 0.1).sum() * (np.hanning(7) + 0.1).sum()), 'same')
    return signal.istft(X * gain, SR, nperseg=n, noverlap=n - hop)[1][: x.shape[-1]]


def fade(x, a=0.004, b=0.03):
    x = np.array(x, float)
    na, nb = int(a * SR), int(b * SR)
    if na: x[..., :na] *= np.sin(np.linspace(0, np.pi / 2, na)) ** 2
    if nb: x[..., -nb:] *= np.cos(np.linspace(0, np.pi / 2, nb)) ** 2
    return x


def frames(seconds):
    """The nearest number of samples a loop may have."""
    return int(round(seconds * SR / FRAME)) * FRAME


def loopify(x, cross=1.5):
    """Folds the end over the start at equal power. What comes back repeats without a seam."""
    n = int(cross * SR)
    n += (x.shape[-1] - n) % FRAME
    t = np.linspace(0, np.pi / 2, n)
    y = x[..., :-n].copy()
    y[..., :n] = y[..., :n] * np.sin(t) + x[..., -n:] * np.cos(t)
    return y


def steady(x, seconds=4, by=1.0):
    """Evens out slow changes of level, by: 0 leaves them, 1 removes them."""
    e = np.sqrt(signal.sosfiltfilt(signal.butter(1, 1 / seconds, fs=SR, output='sos'), np.atleast_2d(x).mean(0) ** 2).clip(1e-12))
    return x * (rms(x) / e) ** by


def tame(x, over=13):
    """Holds back what jumps more than `over` dB above the rest: a drop on the microphone, a clank."""
    y = np.abs(np.atleast_2d(x)).max(0)
    top = np.maximum.accumulate(y[::-1])[::-1] if len(y) < 200 else signal.windows.hann(481)
    e = np.sqrt(np.convolve(y**2, top / top.sum(), 'same')) if len(y) >= 200 else y
    lim = rms(x) * db(over) / 1.6
    g = np.minimum(1, lim / np.maximum(np.maximum(e, y * 0.55), 1e-9))
    g = -np.array(signal.sosfiltfilt(signal.butter(1, 60, fs=SR, output='sos'), -g))
    return x * np.clip(g, 0.02, 1)


INDEX = os.path.join(OUT, 'index.json')  # what the game has to know about the files: how long a loop is, how a sprite is cut


def note(kind, name, value):
    with open(INDEX, 'a+') as f:  # several scripts may be at it
        fcntl.flock(f, fcntl.LOCK_EX)
        f.seek(0)
        known = json.loads(f.read() or '{"loops": {}, "sprites": {}}')
        known[kind][name] = value
        f.truncate(0)
        json.dump({k: dict(sorted(v.items())) for k, v in known.items()}, f, indent=1)


def level(x, rms_db=None, peak=-3):
    """rms_db: loudness wanted, peak: not above."""
    x = np.asarray(x, float)
    x = x - x.mean(-1, keepdims=True)
    if rms_db is not None: x = x * db(rms_db) / rms(x)
    top = np.abs(x).max()
    return x * db(peak) / top if rms_db is None or top > db(peak) else x


# ffmpeg's own encoder, not Apple's: on these files its error is 2 to 18 dB lower, and Apple's lets the two halves of the motor run into each other
def write(name, x, kbps):
    path = os.path.join(OUT, name + '.m4a')
    os.makedirs(os.path.dirname(path), exist_ok=True)
    stereo = x.ndim > 1
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2' if stereo else '1', '-i', '-', '-c:a', 'aac', '-b:a', f'{kbps}k', '-movflags', '+faststart', '-map_metadata', '-1', path], input=(x.T if stereo else x).astype('f4').tobytes(), check=True)
    print(f'{name:22} {x.shape[-1] / SR:6.2f}s  {to_db(rms(x)):6.1f} dB  peak {to_db(np.abs(x).max()):5.1f}  {os.path.getsize(path) / 1024:6.1f} kB')


def save(name, x, rms_db=None, peak=-3, loop=False, kbps=96):
    x = level(x, rms_db, peak)
    if loop:
        assert x.shape[-1] % FRAME == 0, f'{name}: cut it with loopify, or to a whole number of frames'
        note('loops', name, round(x.shape[-1] / SR, 6))
        e = 6 * FRAME
        x = np.concatenate([x[..., -e:], x, x[..., :e]], -1)
    write(name, x, kbps)


def sprite(name, cuts, rms_db=-22, peak=-3, kbps=80, even=0.7):
    """Several takes of one thing in one file, one after the other. even: how far their loudness is brought together."""
    loud = lambda c: rms(c[np.abs(c) > np.abs(c).max() * 0.05])
    mean = np.exp(np.mean([np.log(loud(c)) for c in cuts]))
    cuts = [c * (mean / loud(c)) ** even for c in cuts]
    gap = int(0.07 * SR)  # a decoder may be 45 ms late
    x = np.concatenate([np.concatenate([c, np.zeros(gap)]) for c in cuts])
    ends = np.cumsum([len(c) + gap for c in cuts])
    scale = min(db(rms_db) / np.mean([loud(c) for c in cuts]), db(peak) / np.abs(x).max())
    note('sprites', name, [[round((e - gap - len(c)) / SR, 4), round((len(c) + gap) / SR, 4)] for e, c in zip(ends, cuts)])
    write(name, x * scale, kbps)


def events(x, gap=0.12, up=12, lo=80, least=0.02):
    """Where something happens: [(start, end)] in seconds."""
    y, h = band(x, lo), 240
    e = np.sqrt((y[: len(y) // h * h].reshape(-1, h) ** 2).mean(1) + 1e-14)
    d = 20 * np.log10(e)
    on = d > np.percentile(d, 20) + up
    out, i, g = [], 0, int(gap * SR / h)
    while i < len(on):
        if on[i]:
            j = i
            while on[j + 1 : j + 1 + g].any(): j += 1 + int(np.argmax(on[j + 1 : j + 1 + g]))
            if (j + 1 - i) * h / SR >= least: out.append((i * h / SR, (j + 1) * h / SR))
            i = j
        i += 1
    return out


def cut(x, a, b, before=0.006, tail=0.06):
    s = x[max(0, int((a - before) * SR)) : int((b + tail) * SR)]
    return fade(s, min(0.004, before), tail)


def note_in(x):
    """How much of a short sound is one single note above 400 Hz, 0 to 1. A small sound that has one is a beep."""
    s = np.concatenate([x[int(np.argmax(np.abs(x))) :], np.zeros(4096)])[:4096] * np.exp(-np.arange(4096) / 1500)
    X, f = np.abs(np.fft.rfft(s, 16384)) ** 2, np.fft.rfftfreq(16384, 1 / SR)
    ok = (f > 400) & (f < 9000)
    top = f[np.argmax(X * ok)]
    return X[(f > top / 1.06) & (f < top * 1.06)].sum() / X[ok].sum()


def calm(x, seconds, lo=150, hi=8000):
    """The steadiest stretch of that length: few bumps, no slow slope."""
    y = np.atleast_2d(x).mean(0)
    h = SR // 10
    e = np.log(np.sqrt((band(y, lo, hi)[: len(y) // h * h].reshape(-1, h) ** 2).mean(1)) + 1e-7)
    n = int(seconds * 10)
    best = min(range(0, len(e) - n, 5), key=lambda i: e[i : i + n].std() + 0.5 * np.abs(np.diff(e[i : i + n])).max())
    print(f'   steadiest at {best / 10:.1f}s, moves {e[best : best + n].std() * 8.7:.1f} dB')
    return x[..., best * h : best * h + int(seconds * SR)]
