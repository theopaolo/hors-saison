"""Nobody hears the score while it is made, so it is measured. Prints what is off and draws what was played.

    uv run --with numpy --with scipy --with soundfile --with matplotlib tools/sound/score_check.py <out folder> title beach mist ground ...
"""
import subprocess, sys
from pathlib import Path
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from scipy.signal import spectrogram
import score, score_band as band, score_suite
from score_band import SR, db, hz, smooth

INK = {'piano': '#22333b', 'harp': '#b0762f', 'cello': '#7a3b2e', 'viola': '#c06c54', 'whistle': '#3b7f86', 'reed': '#8a7a2f', 'chime': '#d9a520', 'dulcimer': '#6c7f3b',
       'psaltery': '#6b5b8c', 'pizz': '#4a4a4a', 'kalimba': '#a34f7a', 'bow': '#5b8ca5',
       'fiddle': '#c0392b', 'violins': '#d98880', 'violas': '#e59866', 'celli': '#935116', 'flute': '#1a9c8c', 'horn': '#b7950b', 'organ': '#7f8c8d', 'glass': '#85c1e9', 'drum': '#17202a'}
OCT = [(40, 90), (90, 180), (180, 355), (355, 710), (710, 1400), (1400, 2800), (2800, 5600), (5600, 11000)]


def decoded(path):
    """What a player gets back from the file."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def cents(x, t, dur, pitch):
    """How far a played note is from its target, from its first partials. None when it is buried."""
    a = int((t + min(0.12, dur * 0.3)) * SR)
    n = int(min(max(dur * 0.75, 0.25), 0.9) * SR)
    seg = x[a:a + n]
    if len(seg) < 0.15 * SR:
        return None
    X = np.abs(np.fft.rfft(seg * np.hanning(len(seg)), 1 << 18))
    w = SR / (1 << 18)
    got = []
    for h in (1, 2, 3):
        lo, hi = (int(hz(pitch + s) * h / w) for s in (-0.8, 0.8))
        k = lo + int(np.argmax(X[lo:hi]))
        got.append((1200 * np.log2(k * w / h / hz(pitch)), X[k] / h))
    got = np.array(got)
    if got[:, 1].max() < 2e-4 * len(seg):
        return None
    return float(np.average(got[:, 0], weights=got[:, 1] ** 2))


def alone(name, pitch):
    """The tuning of one note played by itself, so that nothing else is in the way."""
    x = band.play(name, [dict(t=0.4, dur=1.6, pitch=pitch, vel=0.5)], 3, np.random.default_rng(pitch))
    return cents(x, 0.5, 1.4, pitch)


def onset(x, t):
    """Where the level climbs fastest, within 90 ms of where it should."""
    a = int((t - 0.09) * SR)
    if a < 0:
        return None
    r = db(np.sqrt(smooth(x[a:a + int(0.18 * SR)] ** 2, 0.006)) + 1e-6)
    d = r[int(0.008 * SR):] - r[:-int(0.008 * SR)]
    k = int(np.argmax(d))
    return (k + 0.004 * SR) / SR - 0.09 if d[k] > 3 else None


def study(name, p, folder):
    parts = p.perform()
    n = max(map(len, parts.values()))
    print(f'\n=== {name}')
    for who, x in parts.items():
        notes = sorted(p.notes[who], key=lambda n: n['t'])
        held = band.BAND[who.split('#')[0]][-1] == 'held'
        c = np.array([v for q in {m['pitch'] for m in notes if who.split('#')[0] != 'drum'} if (v := alone(who.split('#')[0], q)) is not None])
        late = np.array([m['t'] - m['written'] for m in notes]) * 1000
        vel = np.array([m['vel'] for m in notes])
        line = f'{who:12s} {len(notes):3d} notes  {band.lufs(x):6.1f} LUFS  tuning median {np.median(c) if len(c) else 0:+4.1f} worst {max(c, key=abs) if len(c) else 0:+5.1f} c  timing sd {late.std():4.1f} ms  touch {vel.min():.2f} to {vel.max():.2f}'
        if held:  # a slur must not dip, nor bump
            r = db(np.sqrt(smooth(x * x, 0.03)) + 1e-6)
            dips = []
            for a, b in zip(notes, notes[1:]):
                if not b['new'] and a['t'] + a['dur'] > b['t'] - 0.06 and abs(a['t'] - b['t']) > 0.2:
                    k = int(b['t'] * SR)
                    around = (r[max(0, k - int(0.22 * SR))] + r[min(len(r) - 1, k + int(0.22 * SR))]) / 2
                    dips.append(r[k - int(0.08 * SR):k + int(0.08 * SR)].min() - around)
            if dips:
                line += f'  slurs dip {np.median(dips):+.1f}, worst {min(dips):+.1f} dB'
        else:
            o = [v for v in (onset(x, m['t']) for m in notes) if v is not None]
            line += f'  attack heard {np.median(o) * 1000:+.0f} ms after its time'
        print(line)
    x = band.mix({w: v for w, v in parts.items()})
    bands = {}
    for w, v in parts.items():  # one transform, then its slices
        P, edge = np.abs(np.fft.rfft(v)) ** 2, len(v) / SR
        bands[w] = [db(np.sqrt(2 * P[int(a * edge):int(b * edge)].sum()) / len(v) + 1e-9) for a, b in OCT]
    print(f'{"octaves Hz":12s}' + ''.join(f'{int(np.sqrt(a * b)):7d}' for a, b in OCT))
    for w, v in bands.items():
        print(f'{w:12s}' + ''.join(f'{b:7.1f}' for b in v))
    if len(p.ends) > 1:  # who is in front, phrase by phrase: a tune that is buried shows here
        weighed = {w: band.weighed(v) ** 2 for w, v in parts.items()}
        for a, e in zip([0, *p.ends], p.ends):
            now = sorted(((-0.691 + 10 * np.log10(v[int(a * SR):int(e * SR)].mean() + 1e-12), w) for w, v in weighed.items()), reverse=True)
            print(f'{a:5.0f} to {e:3.0f} s  ' + '  '.join(f'{w.split("#")[0]} {l:.0f}' for l, w in now[:9] if l > now[0][0] - 25))
    draw(name, p, x, folder)
    return x


def draw(name, p, x, folder):
    fig, ax = plt.subplots(3, 1, figsize=(18, 13), height_ratios=[5, 1.2, 4], sharex=True, layout='constrained')
    for who, notes in p.notes.items():
        for m in notes:
            ax[0].barh(m['pitch'], m['dur'], left=m['t'], height=0.7, color=INK[who.split('#')[0]], alpha=0.25 + 0.75 * m['vel'], linewidth=0)
        ax[0].barh(0, 0, color=INK[who.split('#')[0]], label=who)
    pitches = [m['pitch'] for v in p.notes.values() for m in v]
    lo, hi = int(min(pitches)) - 2, int(max(pitches)) + 3
    names = 'C C# D Eb E F F# G G# A Bb B'.split()
    ax[0].set(ylim=(lo, hi), yticks=[q for q in range(lo, hi) if q % 12 in (0, 2, 4, 5, 7, 9)], title=name)
    ax[0].set_yticklabels([f'{names[int(q) % 12]}{int(q) // 12 - 1}' for q in ax[0].get_yticks()], fontsize=7)
    for e in p.ends:
        ax[0].axvline(e, color='#bbb', lw=0.8)
    ax[0].grid(axis='y', alpha=0.25)
    ax[0].legend(ncols=8, fontsize=8, loc='upper left')
    t = np.arange(len(x)) / SR
    ax[1].plot(t[::20], x[::20].mean(1), color='#22333b', lw=0.4)
    f, s, S = spectrogram(x.mean(1), SR, nperseg=4096, noverlap=3072)
    S = 10 * np.log10(S + 1e-14)
    ax[2].pcolormesh(s, f, S, vmin=S.max() - 85, vmax=S.max(), cmap='magma', shading='auto', rasterized=True)
    ax[2].set(yscale='log', ylim=(50, 14000), xlim=(0, len(x) / SR), ylabel='Hz', xlabel='seconds')
    fig.savefig(Path(folder) / f'{name.replace("/", "-")}.png', dpi=75)
    plt.close(fig)


def air(folder):
    """The main air as a piano roll, with its bars and what is under it."""
    tune, _ = score.read('z4 ' + score.air(0, 16)[:-3] + ' z2')
    fig, ax = plt.subplots(4, 1, figsize=(16, 14), layout='constrained')
    names = {57: 'A', 60: 'C', 62: 'D', 64: 'E', 65: 'F', 67: 'G', 69: 'A', 71: 'B missing', 72: 'C', 74: 'D'}
    for row, a in enumerate(ax):
        x0 = 2 + row * 12
        for m in tune:
            if x0 - 0.01 <= m['beat'] < x0 + 12:
                a.barh(m['pitch'], m['beats'] - 0.04, left=m['beat'], height=0.8, color='#c45a10' if m['beats'] <= 0.25 else '#22333b')
                a.text(m['beat'] + 0.03, m['pitch'] + 0.55, names[m['pitch']], fontsize=8)
        for b in range(13):
            a.axvline(x0 + b, color='#888' if (x0 + b) % 3 == 0 else '#e4e4e4', lw=1.2 if (x0 + b) % 3 == 0 else 0.7, zorder=0)
        for b in range(4):
            a.text(x0 + 1 + b * 3 + 0.04, 75.4, f'bar {row * 4 + b + 1}', fontsize=9, color='#666')
        a.axhline(71, color='#c45a10', lw=0.7, ls=':', zorder=0)
        a.set(xlim=(x0, x0 + 12), ylim=(55.5, 77), yticks=list(names), xticks=[])
        a.set_yticklabels(names.values())
    fig.suptitle("Lossay's air, bar by bar (3/4, 58 to the crotchet). The short note of each snap in orange")
    fig.savefig(Path(folder) / 'air.png', dpi=80)


if __name__ == '__main__':
    folder, *names = sys.argv[1:]
    Path(folder).mkdir(parents=True, exist_ok=True)
    for name in names:
        if name == 'air':
            air(folder)
        elif name in score_suite.SUITE:
            study(name, score_suite.SUITE[name](), folder)
        elif name in score.WHOLE:
            study(name, score.WHOLE[name](), folder)
        elif name in score.DRIVE:
            for p in score.cells(name):
                study(p.name, p, folder)
        else:
            study(name, score.small(name), folder)
