"""The band that plays tools/sound/score.py: real instruments recorded note by note, the room they sit in, and how people play.

The recordings are two CC0 libraries, VSCO 2 CE and VCSL (see CREDITS.md). Missing files are fetched into $SOUND_RAW (default tools/sound/raw).
Nobody recorded a solo cello or a concertina there. The cello of this score is a double bass played high on the neck,
the viola is a violin tuned down, the reed is a chromatic harmonica.
"""
import hashlib, inspect, json, os, pickle, re, subprocess, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy.signal import butter, fftconvolve, hilbert, istft, lfilter, resample_poly, sosfilt, sosfiltfilt, stft

SR = 44100
HERE = Path(__file__).parent
RAW = Path(os.environ.get('SOUND_RAW', HERE / 'raw'))
VCSL, VSCO = 'VCSL', 'VSCO-2-CE'

# lib, folder, which files, octave (the libraries call middle C "C3"), channel, kind.
# struck: rings and dies. held: bowed or blown, goes on as long as the note is written. hit: a drum, the note says which stroke.
BAND = {
    'piano': (VCSL, 'Chordophones/Zithers/Upright Piano, Knight/Sustains', r'vl[12]_rr1_(A0|B0|[A-G]#?[1-4]|C#5|D#5)\.wav', 1, 0, 'struck'),
    'key': (VCSL, 'Chordophones/Zithers/Upright Piano, Knight/Releases', r'_(A|C#|F)[1-4]\.wav', 1, 0, 'noise'),
    'harp': (VCSL, 'Chordophones/Composite Chordophones/Folk Harp', r'.', 1, 0, 'struck'),
    'dulcimer': (VCSL, 'Chordophones/Composite Chordophones/Strumstick/Finger', r'vl[12]', 1, 0, 'struck'),
    'psaltery': (VCSL, 'Chordophones/Zithers/Psaltery, Bowed and Plucked/Pluck', r'.', 1, 0, 'struck'),
    'chime': (VCSL, 'Idiophones/Struck Idiophones/Hand Chimes', r'.', 1, 0, 'struck'),
    'kalimba': (VCSL, 'Idiophones/Plucked Idiophones/Kalimba, Kenya', r'(B2|B3_k12|C#3|D#3_k6|F#3_k10|G#3_k11|C#4)', 1, 0, 'struck'),
    'pizz': (VSCO, 'Strings/Solo Contrabass/Pizz', r'_v1_', 1, 0, 'struck'),
    'cello': (VSCO, 'Strings/Solo Contrabass/SusNV', r'_v1_', 1, 0, 'held'),
    'viola': (VSCO, 'Strings/Solo Violin/Arco Vib', r'_[ACEG][345]_p', 0, 0, 'held'),
    'reed': (VCSL, 'Aerophones/Free Aerophones/Harmonica-Hohner-Super64/Sustains/Normal', r'.', 1, 0, 'held'),
    'whistle': (VCSL, 'Aerophones/Edge-blown Aerophones/Baroque Tenor Recorder/Sustain', r'_(?!C4)[A-G]#?\d_', 1, 0, 'held'),
    'bow': (VCSL, 'Chordophones/Zithers/Psaltery, Bowed and Plucked/LongBow', r'.', 1, 0, 'held'),
    # For the long arrangements, score_suite.py
    'fiddle': (VSCO, 'Strings/Solo Violin/Arco Vib', r'_[ACEG][345]_[pf]', 0, 0, 'held'),
    'bite': (VSCO, 'Strings/Solo Violin/spic', r'_v1_', 1, 0, 'struck'),  # the bow catching the string, under each new stroke of the fiddle
    'violins': (VSCO, 'Strings/Violin Section/susVib', r'.', 1, 0, 'held'),
    'violas': (VSCO, 'Strings/Viola Section/susvib', r'.', 1, 0, 'held'),
    'celli': (VSCO, 'Strings/Cello Section/susvib', r'.', 1, 0, 'held'),
    'flute': (VSCO, 'Woodwinds/Flute/susNV', r'.', 1, 0, 'held'),
    'horn': (VSCO, 'Brass/F Horn/sus', r'_v[13]_', 1, 0, 'held'),
    'organ': (VCSL, "Aerophones/Edge-blown Aerophones/Renaissance Organ/8'", r'.', 1, 0, 'held'),
    'glass': (VCSL, 'Idiophones/Friction Idiophones/Wine Glasses/Sustains/Slow', r'.', 1, 0, 'held'),
    'drum': (VCSL, 'Membranophones/Struck Membranophones/Frame Drum', r'.', 1, 0, 'hit'),
}
# Strokes of the drum, by the note that writes them: open, damped, hand. Capitals the big drum, small letters the small one
STROKE = {60: 'HDrumL_Hit_', 62: 'HDrumL_HitMuted', 64: 'HDrumL_Hand', 72: 'HDrumS_Hit_', 74: 'HDrumS_HitMuted', 76: 'HDrumS_Hand'}
STEPS = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def fetch(name):
    lib, folder, pick, *_ = BAND[name]
    out = RAW / name
    listing = RAW / f'{lib}.json'
    if not listing.exists():
        RAW.mkdir(parents=True, exist_ok=True)
        subprocess.run(['curl', '-sfL', '-A', 'curl', '-o', listing, f'https://api.github.com/repos/sgossner/{lib}/git/trees/master?recursive=1'], check=True)
    files, missing = [], []
    for path in (e['path'] for e in json.loads(listing.read_text())['tree']):
        leaf = path[len(folder) + 1:]
        if path.startswith(folder + '/') and leaf.lower().endswith('.wav') and '/' not in leaf and re.search(pick, leaf):
            to = out / (re.sub(r'[^A-Za-z0-9#_-]', '_', leaf[:-4]) + '.wav')
            if not to.exists():
                missing.append((f'https://raw.githubusercontent.com/sgossner/{lib}/master/{urllib.parse.quote(path)}', to))
            files.append(to)

    def bring(job):  # under another name until it is whole
        subprocess.run(['curl', '-sfL', '-A', 'curl', '--retry', '3', '-o', job[1].with_suffix('.part'), job[0]], check=True)
        job[1].with_suffix('.part').rename(job[1])
    if missing:
        out.mkdir(parents=True, exist_ok=True)
        with ThreadPoolExecutor(12) as pool:
            list(pool.map(bring, missing))
    return files


db = lambda x: 20 * np.log10(np.maximum(x, 1e-9))
amp = lambda d: 10 ** (d / 20)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)


def smooth(x, sec):
    n = max(1, int(sec * SR))
    c = np.cumsum(np.concatenate([np.zeros(n), x, np.zeros(n)]))
    return ((c[n:] - c[:-n]) / n)[n // 2:n // 2 + len(x)]


def loud(x):
    """Level the way ears weigh it: bass counts less, 2 to 4 kHz counts more."""
    return np.sqrt(smooth(sosfilt(butter(1, 180, 'high', fs=SR, output='sos'), x) ** 2, 0.05))


def tuned(x, near):
    """The pitch really played, within a semitone of what the file name says, from its first partials."""
    n = min(len(x), SR)
    X = np.abs(np.fft.rfft(x[:n] * np.hanning(n), 1 << 19))
    bin_hz = SR / (1 << 19)
    votes = []
    for h in (1, 2, 3, 4):
        a, b = (int(hz(near + s) * h / bin_hz) for s in (-0.7, 0.7))
        k = a + int(np.argmax(X[a:b]))
        votes.append((69 + 12 * np.log2(k * bin_hz / h / 440), X[k] / h))
    votes = np.array(votes)
    votes = votes[votes[:, 1] > votes[:, 1].max() * 0.1]
    return float(np.average(votes[:, 0], weights=votes[:, 1]))


def clean(x, noise):
    """Takes the hiss of the room down by at most 14 dB. More than that and it starts to gurgle."""
    if len(noise) < 4096:
        return x
    _, _, X = stft(x, SR, nperseg=2048, noverlap=1536)
    _, _, N = stft(noise, SR, nperseg=2048, noverlap=1536)
    floor = np.median(np.abs(N) ** 2, 1)[:, None] * 1.6
    P = np.abs(X) ** 2
    P[:, 1:-1] = (P[:, :-2] + P[:, 1:-1] + P[:, 2:]) / 3
    gain = np.clip(1 - 1.5 * floor / (P + 1e-18), 0.2, 1)
    return istft(X * gain, SR, nperseg=2048, noverlap=1536)[1][:len(x)]


def plain(x, near, by=0.6):
    """A folk fiddle hardly shakes: takes most of the vibrato out of a recording, by following its pitch and reading it at the opposite speed."""
    h = 1 if near >= 62 else 2  # the lowest string has a weak first partial
    y = sosfiltfilt(butter(2, [hz(near - 1.5) * h, hz(near + 1.5) * h], 'band', fs=SR, output='sos'), x)
    f = np.gradient(np.unwrap(np.angle(hilbert(y)))) * SR / 2 / np.pi / h
    f = smooth(np.clip(f, hz(near - 1), hz(near + 1)), 0.03)
    slow = smooth(f, 0.5)
    went = np.cumsum((f / slow) ** by)  # where each sample lands
    return read_at(x, np.interp(np.arange(int(went[-1])), went, np.arange(len(x))))


def prepare(name):
    """Every recorded note of an instrument: one channel, trimmed, cleaned, its true pitch, its level."""
    how = hashlib.md5(''.join(map(inspect.getsource, (prepare, clean, tuned, loud))).encode()).hexdigest()[:8]
    cache = RAW / f'{name}-{how}.pickle'  # another way of preparing makes another file
    if cache.exists():
        return pickle.loads(cache.read_bytes())
    *_, octave, channel, kind = BAND[name]
    notes = []
    for path in fetch(name):
        x, sr = sf.read(path, always_2d=True)
        # One microphone and not the sum: the pairs are far apart, several notes cancel in mono
        x = x[:, channel]
        if sr != SR:
            x = resample_poly(x, 147, 160)
        x = sosfiltfilt(butter(2, 30, 'high', fs=SR, output='sos'), x)
        r = np.sqrt(smooth(x * x, 0.01))
        top = r.max()
        a = int(np.argmax(r > top * (0.04 if kind != 'held' else 0.12)))
        # Held notes end with the recording: the last bit is the empty room
        x = clean(x, x[-int(0.35 * SR):] if kind != 'held' else np.concatenate([x[:a], x[-int(0.08 * SR):]]))
        x = x[max(0, a - int(0.003 * SR)):]
        m = re.search(r'_([A-G]#?)(-?\d)(?=_|$)', path.stem)
        near = 12 * (int(m[2]) + octave + 1) + STEPS[m[1][0]] + m[1].count('#') if m else 60
        if name == 'fiddle':
            x = plain(x, near)
        if kind == 'held':
            live = loud(x)
            end = len(live) - int(np.argmax(live[::-1] > np.median(live) * 0.5))
            x = x[:max(end - int(0.15 * SR), SR)]
            level = np.median(loud(x))
            # Our own bow and breath give the shape, so most of theirs is levelled
            env = np.sqrt(smooth(x * x, 0.12)) + np.median(np.abs(x)) * 0.05
            x = x * np.clip(np.median(env) / env, 0.2, 5) ** 0.9
        else:
            level = loud(x)[:int(0.4 * SR)].max()
        if kind == 'held':  # vibrato and breath wander, so listen in several places
            early = int(3.4 * SR) if name in ('celli', 'violas', 'violins', 'horn', 'fiddle') else len(x)  # several people settle on a note, and only its first seconds are played
            pitch = float(np.median([tuned(x[a:a + SR // 2], near) for a in range(int(0.3 * SR), max(min(len(x), early) - SR // 2, int(0.31 * SR)), SR // 5)]))
        else:
            pitch = tuned(x[int(0.12 * SR):], near) if kind == 'struck' else near
        layer = 1 if re.search(r'vl2|_v3|_v2_RR|Ens_.*_v2|ArcoVib_.*_f$', path.stem) else 0
        if name == 'harp':
            layer = 1 if '_v3' in path.stem else 0
        notes.append(dict(x=x.astype(np.float32), pitch=pitch, name=near, level=db(level), layer=layer, file=path.name))
    # Even out the notes, keep the slope from low to high that the instrument has
    for layer in {n['layer'] for n in notes}:
        some = [n for n in notes if n['layer'] == layer]
        p, l = np.array([n['pitch'] for n in some]), np.array([n['level'] for n in some])
        fit = np.polyfit(p, l, 1) if len(some) > 3 else [0, np.median(l)]
        for n in some:
            n['gain'] = float(amp(np.clip(fit[0], -0.35, 0.35) * (n['pitch'] - 60) - 23 - n['level']))
    cache.write_bytes(pickle.dumps(notes))
    return notes


_loaded = {}
def recorded(name):
    if name not in _loaded:
        _loaded[name] = prepare(name)
    return _loaded[name]


def read_at(x, where):
    """x read at fractional positions, cubic."""
    where = np.clip(where, 1, len(x) - 3)
    i = where.astype(np.int64)
    f = (where - i).astype(np.float32)
    a, b, c, d = x[i - 1], x[i], x[i + 1], x[i + 2]
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))


# A body of another size: the viola borrows violin notes from higher up and slows them, the cello takes bass notes from lower down
SIZE = {'viola': 5, 'cello': -4}


def pick(name, pitch, vel, rng, last):
    """The nearest recording at this dynamic, and not the one used just before if a neighbour is as good."""
    notes = recorded(name)
    pitch = pitch + SIZE.get(name, 0)
    layers = sorted({n['layer'] for n in notes})
    layer = layers[-1] if vel > 0.72 else layers[0]
    some = sorted((n for n in notes if n['layer'] == layer), key=lambda n: abs(n['pitch'] - pitch))
    near = [n for n in some[:3] if abs(n['pitch'] - pitch) < 2.6 and n['file'] != last.get(round(pitch))] or some[:1]
    best = near[0] if rng.random() < 0.6 else near[-1]
    last[round(pitch)] = best['file']
    return best


def shelf(x, cutoff, gain_db):
    """Turns everything above the cutoff up or down, gently."""
    low = lfilter(*butter(1, cutoff, fs=SR), x)
    return low + (x - low) * amp(gain_db)


# How each of them is played: ring (seconds for a stopped note to die), how much a soft touch darkens it
RING = {'bite': 0.03, 'piano': 0.16, 'harp': 0.5, 'dulcimer': 0.35, 'psaltery': 0.6, 'chime': 0.9, 'kalimba': 0.6, 'pizz': 0.2}
# Attack, slur, end of a note in seconds, and the vibrato we add (cents)
BOW = {'cello': (0.16, 0.10, 0.30, 7), 'viola': (0.13, 0.08, 0.28, 0),
       'reed': (0.07, 0.05, 0.12, 0), 'whistle': (0.05, 0.045, 0.10, 6), 'bow': (0.25, 0.12, 0.35, 0),
       'fiddle': (0.06, 0.05, 0.16, 0), 'violins': (0.18, 0.11, 0.35, 0), 'violas': (0.2, 0.12, 0.38, 0), 'celli': (0.2, 0.12, 0.4, 0),
       'flute': (0.07, 0.05, 0.14, 5), 'horn': (0.12, 0.08, 0.3, 0), 'organ': (0.05, 0.04, 0.12, 0), 'glass': (0.9, 0.5, 1.2, 0)}
CUT = 0.02  # seconds from a grace note to the next


def strike(out, name, note, rng, last):
    t, dur, pitch, vel = note['t'], note['dur'], note['pitch'], note['vel']
    s = pick(name, pitch, vel, rng, last)
    ratio = 2 ** ((pitch - s['pitch']) / 12)
    ring = RING[name]
    n = int(min((dur + ring * 6) * SR, (len(s['x']) - 8) / ratio))
    x = read_at(s['x'], np.arange(n) * ratio + 1) * s['gain']
    # The psaltery is steel under a nail: a softer finger
    soft = int({'psaltery': 0.007, 'kalimba': 0.004}.get(name, 0.001) * SR)
    x[:soft] *= 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, soft))
    held = int(dur * SR)
    if held < n:
        x[held:] *= np.exp(-np.arange(n - held) / (ring * SR))
    tail = min(int(0.08 * SR), n)
    x[-tail:] *= np.linspace(1, 0, tail)
    # A soft finger is darker, not only quieter
    x = shelf(x, 2200, -6 * (1 - vel)) * amp(-22 * (1 - vel))
    put(out, x, t)
    if name == 'piano' and dur < 3:  # the damper falls back
        k = min(recorded('key'), key=lambda n: abs(n['name'] - pitch))
        put(out, k['x'][:int(0.35 * SR)] * k['gain'] * amp(-24 - 6 * (1 - vel) + rng.normal(0, 1.5)), t + dur)


def put(out, x, t):
    a = int(round(t * SR))
    if a < 0:
        x, a = x[-a:], 0
    x = x[:max(0, len(out) - a)]
    out[a:a + len(x)] += x


def sing(out, name, line, rng, last):
    """A line for a bow or a breath. Slurred notes run into each other, a gap or a mark takes a new bow."""
    attack, slur, end, vib = BOW[name]
    bites = {}
    # A bow is only so long: a drone is several of them, overlapped
    line, whole = [], line
    for note in whole:
        cuts = int(np.ceil(note['dur'] / 3.1))
        each = note['dur'] / cuts
        line += [note | dict(t=note['t'] + k * each, dur=each, **({'new': False, 'bow': True} if k else {})) for k in range(cuts)]
    for i, note in enumerate(line):
        before = line[i - 1] if i and not note.get('new') and line[i - 1]['t'] + line[i - 1]['dur'] > note['t'] - 0.06 else None
        after = line[i + 1] if i + 1 < len(line) and not line[i + 1].get('new') and note['t'] + note['dur'] > line[i + 1]['t'] - 0.06 else None
        if not note.get('bow'):  # the next bow of the same note stays on the same string
            s = pick(name, note['pitch'], note['vel'], rng, last)
        # Slow notes change slowly
        cross = lambda n: 0.3 if n.get('bow') else CUT if n.get('grace') or note.get('grace') else max(slur, min(0.24, 0.075 * min(n['dur'], note['dur'])))
        # Long quiet notes come from nowhere and leave the same way
        slow = np.clip((note['dur'] - 2) / 1.2, 0, 1) * (1 - note['vel'])
        fade_in = cross(note) if before else attack * (1.25 - 0.5 * note['vel']) + slow * 0.9
        fade_out = cross(after) if after else min(end, note['dur'] * 0.5) + slow * 1.9
        if note.get('grace') and not before:
            fade_in = CUT
        if name == 'fiddle' and not before and not note.get('bow'):  # louder on a short stroke, a long one starts from the air
            strike(out, 'bite', note | dict(dur=0.12, vel=note['vel'] * np.clip(1.05 - 0.25 * note['dur'], 0.35, 0.95)), rng, bites)
        lead = fade_in * (0.5 if before else 0.35)  # the ear puts the note in the middle of its fade
        n = int((note['dur'] + lead + fade_out * 0.5) * SR)
        sec = np.arange(n) / SR
        cents = np.zeros(n)
        if before and name not in ('reed', 'bow', 'organ', 'glass') and not note.get('grace') and not before.get('grace'):  # the finger slides the last bit
            cents += np.clip((before['pitch'] - note['pitch']) * 100, -120, 120) * 0.55 * np.exp(-sec / (slur * 0.45))
        if vib and note['dur'] > 0.9:
            rate = 5.1 + rng.normal(0, 0.25)
            cents += vib * np.clip((sec - 0.45) / 0.8, 0, 1) * np.sin(2 * np.pi * rate * sec + rng.uniform(0, 6))
        # Nobody holds a pitch like a machine
        cents += np.interp(sec, np.arange(0, sec[-1] + 1, 0.35), rng.normal(0, 2.2, int(np.ceil((sec[-1] + 1) / 0.35))))
        ratio = 2 ** ((note['pitch'] - s['pitch'] + cents / 100) / 12)
        x = s['x']
        # A slurred note has no bite: start once the string already speaks
        start = (0.45 + rng.uniform(0, 0.4)) * SR if before else 0
        where = start + np.cumsum(ratio)
        start = min(start, max(0, len(x) - 8 - (where[-1] - start)))
        where = where - where[0] + start + ratio[0]
        y = read_at(x, where) * s['gain']
        env = np.ones(n)
        a, b = min(int(fade_in * SR), n // 2), min(int(fade_out * SR), n // 2)
        env[:a] = np.sin(np.linspace(0, np.pi / 2, a)) ** (1 if before else 1.5)
        env[-b:] *= np.cos(np.linspace(0, np.pi / 2, b)) ** (1 if after else 1.5)
        # Long notes breathe: they grow a little and leave, unless the line goes on
        u = np.linspace(0, 1, n)
        swell = min(1, note['dur'] / 2.5) * (0.4 if name == 'reed' else 1)
        shape = swell * (1.5 * np.sin(np.pi * u) ** 0.8 - (0 if before else 2.5) * (1 - u) ** 3 - (0 if after else 3) * u ** 3)
        # Two halves of a slur are different recordings: they add up in power, so a little is given back
        shape += 0.8 * bool(before) * np.exp(-sec / slur) + 0.8 * bool(after) * np.exp(-(sec[-1] - sec) / slur)
        went = before['vel'] if before else note['vel']
        vel = np.interp(sec, [0, min(0.4, note['dur'])], [went, note['vel']])
        # Under the note there is only the rumble of the bow
        y = sosfilt(butter(2, hz(note['pitch']) * 0.75, 'high', fs=SR, output='sos'), y)
        y = shelf(y, 1700, -8 * (1 - note['vel'])) * env * amp(shape - 20 * (1 - vel))
        put(out, y, note['t'] - lead)


def beat(out, note, rng, last):
    """One stroke on the drum. Hard and soft strokes are different recordings, and no stroke comes twice in a row."""
    some = [n for n in recorded('drum') if n['file'].startswith(STROKE[note['pitch']])]
    some = [n for n in some if n['layer'] == (note['vel'] > 0.6)] or some
    k = int(rng.integers(len(some)))
    if some[k]['file'] == last.get('drum'):
        k = (k + 1) % len(some)
    s = some[k]
    last['drum'] = s['file']
    n = int(min(max(note['dur'], 0.5) * SR, len(s['x']) - 8))
    x = shelf(s['x'][:n] * s['gain'], 900, -12 * (1 - note['vel'])) * amp(-26 * (1 - note['vel']))
    x[-int(0.1 * SR):] *= np.linspace(1, 0, int(0.1 * SR))
    put(out, x, note['t'])


def play(name, notes, length, rng):
    """All the notes of one player, dry, close to the microphone. Mono."""
    out = np.zeros(int(length * SR), np.float32)
    last = {}
    if BAND[name][-1] == 'hit':
        for note in notes:
            beat(out, note, rng, last)
        return out
    if BAND[name][-1] == 'held':
        sing(out, name, sorted(notes, key=lambda n: n['t']), rng, last)
    else:
        for note in notes:
            strike(out, name, note, rng, last)
    return out


# Tone of each instrument on the desk: (kind, Hz, dB) shelves and cuts
TONE = {
    'piano': [('low', 9000), ('dip', 330, -3), ('high', 50)],  # felt between hammer and string
    'harp': [('low', 7500), ('dip', 300, -1.5), ('high', 60)],
    'dulcimer': [('low', 5200), ('dip', 900, -2), ('high', 80)],
    'psaltery': [('low', 3400), ('dip', 3200, -4), ('high', 200)],
    'chime': [('low', 5000)],
    'kalimba': [('low', 4500), ('high', 120)],
    'pizz': [('low', 2600), ('dip', 85, -4), ('high', 60)],
    'cello': [('low', 3200), ('dip', 330, -2), ('high', 45)],
    'viola': [('low', 3000), ('dip', 2300, -4), ('high', 110)],
    'reed': [('low', 2300), ('dip', 1900, -4), ('high', 90)],
    'whistle': [('low', 5200), ('dip', 2400, -2), ('high', 180)],
    'bow': [('low', 4500), ('dip', 3000, -3), ('high', 200)],
    'fiddle': [('low', 3600), ('dip', 2600, -4), ('high', 150)],
    'violins': [('low', 4200), ('dip', 2600, -3), ('high', 170)],
    'violas': [('low', 3600), ('dip', 2200, -2), ('high', 110)],
    'celli': [('low', 3400), ('dip', 300, -2), ('high', 55)],
    'flute': [('low', 4200), ('high', 200)],
    'horn': [('low', 1900), ('dip', 400, -2), ('high', 70)],
    'organ': [('low', 1800), ('high', 60)],
    'glass': [('low', 4000), ('high', 300)],
    'drum': [('low', 1500), ('dip', 180, -2), ('high', 45)],  # played round the corner of the room
}


def tone(name, x):
    for kind, f, *g in TONE[name]:
        if kind == 'low':
            x = sosfilt(butter(1, f, fs=SR, output='sos'), sosfilt(butter(1, f * 1.5, fs=SR, output='sos'), x))
        elif kind == 'high':
            x = sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
        else:
            x = x - sosfilt(butter(1, [f * 0.7, f * 1.4], 'band', fs=SR, output='sos'), x) * (1 - amp(g[0]))
    return x


def chapel(seed=1889, side=0.0):
    """A small stone chapel, 11 x 6 x 5.5 m: first echoes from the walls (mirror images), then a diffuse tail that loses its top first."""
    rng = np.random.default_rng(seed)
    n = int(2.6 * SR)
    ir = np.zeros((n, 2))
    size, ears = np.array([11.0, 6.0, 5.5]), np.array([[6.2, 2.9, 1.6], [6.2, 3.1, 1.6]])
    src = np.array([3.9, 3.0 + side * 1.6, 1.3])
    direct = np.linalg.norm(src - ears.mean(0))
    for i in range(-3, 4):
        for j in range(-4, 5):
            for k in range(-4, 5):
                bounces = abs(i) + abs(j) + abs(k)
                if not 0 < bounces < 7:
                    continue
                cell = np.array([i, j, k])
                img = np.where(cell % 2 == 0, cell * size + src, (cell + 1) * size - src)
                for ear in (0, 1):
                    d = np.linalg.norm(img - ears[ear])
                    lean = 1 + (0.45 if ear else -0.45) * np.sign(img[1] - 3) * min(1, abs(img[1] - 3) / d)
                    at = (d - direct) / 343 * SR + rng.uniform(-6, 6)
                    a = int(at)
                    # rough stone smears each bounce a little more
                    width = 2 + bounces * 5
                    burst = rng.normal(0, 1, width) * np.hanning(width + 2)[1:-1]
                    burst += np.hanning(width + 2)[1:-1] * 1.2
                    if a + width < n:
                        ir[a:a + width, ear] += burst / np.sqrt(width) * 0.86 ** bounces * direct / d * lean
    ir = sosfilt(butter(1, 5200, fs=SR, output='sos'), ir, axis=0)
    t = np.arange(n) / SR
    tail = np.zeros((n, 2))
    # seconds to lose 60 dB in each octave
    for f, rt, g in ((90, 2.2, 0.8), (180, 2.3, 0.9), (355, 2.3, 1), (710, 2.2, 1), (1400, 2.0, 0.9), (2800, 1.6, 0.7), (5600, 1.05, 0.45), (11000, 0.6, 0.2)):
        same = rng.normal(0, 1, n)
        for ear in (0, 1):
            own = rng.normal(0, 1, n)
            mix = 0.75 if f < 250 else 0.25
            band = sosfilt(butter(2, [f / 1.42, min(f * 1.42, 20000)], 'band', fs=SR, output='sos'), same * mix + own * np.sqrt(1 - mix * mix))
            tail[:, ear] += band / band.std() * g * 10 ** (-3 * t / rt)
    grow = np.clip((t - 0.008) / 0.05, 0, 1) ** 1.5
    tail *= grow[:, None]
    ir /= np.sqrt((ir ** 2).sum(0).mean())
    tail /= np.sqrt((tail ** 2).sum(0).mean())
    out = 0.62 * ir + 0.78 * tail
    out[-int(0.3 * SR):] *= np.linspace(1, 0, int(0.3 * SR))[:, None]
    return out / np.sqrt((out ** 2).sum(0).mean())


def lean(x):
    """Less weight at the bottom: the sea, the wind and the motor live there."""
    return x - (1 - amp(-5)) * sosfilt(butter(1, 190, fs=SR, output='sos'), x, axis=0)


def tape(x):
    """What a good tape does: rounds the peaks, takes the glass off the top, and never runs quite straight."""
    n = len(x)
    t = np.arange(n) / SR
    wow = (0.9 * np.sin(2 * np.pi * 0.43 * t) + 0.5 * np.sin(2 * np.pi * 1.07 * t + 1)) / 1200 * np.log(2)  # about 1.5 cents
    where = np.arange(n) + np.cumsum(wow)
    x = np.stack([read_at(c.astype(np.float32), where) for c in x.T], 1)
    x = np.tanh(x * 1.25) / 1.25
    x = lean(x)
    return sosfilt(butter(1, 11000, fs=SR, output='sos'), x, axis=0)


# Where they sit (-1 left, 1 right) and how much of the room they get
SEAT = {'piano': (-0.12, 0.42), 'harp': (0.34, 0.5), 'dulcimer': (0.28, 0.45), 'psaltery': (-0.4, 0.62), 'chime': (0.45, 0.9), 'kalimba': (0.2, 0.55),
        'pizz': (-0.05, 0.36), 'cello': (-0.28, 0.52), 'viola': (0.18, 0.62), 'reed': (0.12, 0.52), 'whistle': (0.05, 0.75), 'bow': (0.4, 0.85),
        'fiddle': (-0.1, 0.55), 'violins': (-0.45, 0.8), 'violas': (0.3, 0.75), 'celli': (0.5, 0.65), 'flute': (0.15, 0.8), 'horn': (-0.5, 1.1),
        'organ': (0.0, 0.8), 'glass': (-0.3, 1.0), 'drum': (-0.08, 0.5)}


def mix(parts, rooms={}, more=1):
    """{player: dry mono} to stereo in the chapel. more: how much further back everybody sits."""
    n = max(len(x) for x in parts.values()) + int(2.4 * SR)
    out = np.zeros((n, 2))
    for name, x in parts.items():
        pan, wet = SEAT[name.split('#')[0]]
        key = round(pan * 2) / 2
        if key not in rooms:
            rooms[key] = chapel(side=key)
        a = (pan + 1) * np.pi / 4
        for ear, g in enumerate((np.cos(a), np.sin(a))):
            out[:len(x), ear] += x * g * 1.2
            w = fftconvolve(x, rooms[key][:, ear]) * wet * more
            out[:min(n, len(w)), ear] += w[:n]
    return out


def weighed(x):
    """The sound as EBU R128 hears it, before the averaging."""
    b1, a1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]  # 48 kHz numbers, close enough at 44.1
    return lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], lfilter(b1, a1, x, axis=0), axis=0)


def lufs(x):
    """Integrated loudness, EBU R128."""
    y = weighed(x if x.ndim == 2 else np.stack([x, x], 1) / np.sqrt(2))
    w, h = int(0.4 * SR), int(0.1 * SR)
    p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, max(1, len(y) - w), h)])
    L = -0.691 + 10 * np.log10(p + 1e-12)
    p = p[L > -70]
    if not len(p):
        return -99
    gate = -0.691 + 10 * np.log10(p.mean()) - 10
    return float(-0.691 + 10 * np.log10(p[-0.691 + 10 * np.log10(p) > gate].mean()))


def encode(x, path):
    """AAC through Apple's encoder, the best one here. What it adds stays about 20 dB under the music in every octave that counts."""
    path.parent.mkdir(parents=True, exist_ok=True)
    wav = path.with_suffix('.wav')
    sf.write(wav, x, SR, subtype='PCM_24')
    how = ['-s', '2', '-b', '72000'] if x.ndim == 2 else ['-s', '3', '-u', 'vbrq', '45']
    subprocess.run(['afconvert', '-f', 'm4af', '-d', 'aac@44100', '-q', '127', *how, wav, path], check=True)
    wav.unlink()
    # Apple leaves 2 kB of nothing for tags before the sound, that is a lot on a 20 kB file: close it, and move the pointers to the sound
    data = path.read_bytes()
    hole = data.find(b'free') - 4
    size, table = int.from_bytes(data[hole:hole + 4], 'big'), data.find(b'stco') + 8
    if hole > 0 and data[hole + size + 4:hole + size + 8] == b'mdat':
        ends = table + 4 + 4 * int.from_bytes(data[table:table + 4], 'big')
        moved = np.frombuffer(data[table + 4:ends], '>u4') - size
        path.write_bytes(data[:table + 4] + moved.astype('>u4').tobytes() + data[ends:hole] + data[hole + size:])
