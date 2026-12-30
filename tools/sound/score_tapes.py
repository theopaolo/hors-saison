"""What the wireless of the van plays, and the cassettes people give you. Played by the band of score_band.py.

    uv run --with numpy --with scipy --with soundfile tools/sound/score_tapes.py [bal brahms selon ete]

Writes src/sound/tape/*.m4a in mono. The small loudspeaker is made in the game, by src/audio/radio.js.
- bal      Lossay's air as a waltz, as the hall plays it on a Saturday. This is what the wireless finds
- brahms   Murdo's. The cradle song of 1868, at the speed of a loom, with the loom behind it: two threads a second, one crotchet each
- selon    Donnie's band. They rehearsed all winter without him and left a bar of silence for each of his solos. Then the same with him
- ete      Ishbel's, August 1974: the sea and the birds, and the waltz through the window of the hall
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt
import score_band as band
from score import air, ceiling, fade_ends
from score_band import SR, amp
from score_suite import Suite, line

OUT = Path(__file__).parent / '../../src/sound/tape'
LOOPS = json.loads((OUT / '../index.json').read_text())['loops']
CHORDS = 'Dm Bb C Am F Bb C C F Bb C C Dm C Bb Dm'.split()
OOM = {'Dm': '[D,A,]2 [A,DF]2 [A,DF]2', 'Bb': '_B,,2 [_B,DF]2 [_B,DF]2', 'C': 'C,2 [G,CE]2 [G,CE]2', 'Am': 'A,,2 [A,CE]2 [A,CE]2', 'F': 'F,2 [A,CF]2 [A,CF]2'}
DEEP = {'Dm': 'D,,4 A,,2', 'Bb': '_B,,4 F,,2', 'C': 'C,4 G,,2', 'Am': 'A,,4 E,,2', 'F': 'F,,4 C,2'}


def bal():
    p = Suite('bal', 152, [2, 8, 8, 8, 8, (2, 0, (150, 110))], rubato=0.02, tail=2.5)
    p.manner = (1, 0.7, 0.3)
    vamp = lambda book: line(*(book[c] for c in CHORDS))
    p.part('piano', f'!mf! {OOM["Dm"]} | {OOM["Dm"]} | {vamp(OOM)} | {vamp(OOM)} | [D,A,D]6 | z6', gain=-3)
    p.part('pizz', f'!mf! {DEEP["Dm"]} | {DEEP["Dm"]} | {vamp(DEEP)} | {vamp(DEEP)} | D,,6 | z6', ring=1, gain=-1)
    p.part('drum', f'!p! {line(*["C2 E2 E2"] * 34)} | C6 | z6', gain=-3)
    p.part('reed', f'!f! z4 A,2 | {air(1, 15)} | D4 A,2', bar=2, gain=0)
    p.part('fiddle', f'!f! {air(1, 15)} | D6- | D6', bar=19, octave=1, gain=-3)
    p.part('reed', f'!mf! {air(1, 15)} | D6- | D6', bar=19, gain=-3)
    p.part('viola', '!mf! uF6 | F6 | uE6 | E6 | uF6 | F6 | uG6 | G6 | uA6 | F6 | uG6 | E6 | uF6 | E6 | uD6 | F6 | F6', bar=19, gain=-7)
    return p


SONG = ['c3 A A2', 'c4 A c', 'f2 e3 d', 'd2 c2 G A', '_B3 G G A', '_B4 G _B', 'e d c2 e2', 'f4 F F',
        'f4 d _B', 'c4 A F', '_B2 c2 d2', 'c4 F F', 'f4 d _B', 'c4 A F', '_B2 A2 G2', 'F4 z2']
CRADLE = {'F': 'F, C A, C A, C', 'C7': 'C, G, _B, C _B, G,', 'Bb': '_B,, F, D F, D F,'}
UNDER = 'F F F C7 C7 C7 C7 F Bb F C7 F Bb F C7 F'.split()


def brahms():
    p = Suite('brahms', 120, [2, 16, 16, 1], rubato=0, tail=2, lead=0.5)
    rock = line(*(CRADLE[c] for c in UNDER))
    p.part('harp', f'!mp! {CRADLE["F"]} | {CRADLE["F"]} | {rock} | {rock} | [F,,C,F,A,]6', ring=1.5, gain=-2)
    p.part('pizz', f'!mp! F,,6 | F,,6 | {line(*({"F": "F,,6", "C7": "C,6", "Bb": "_B,,6"}[c] for c in UNDER * 2))} | F,,6', ring=2, gain=-4)
    p.part('violins', f'!mf! z4 A A | {line(*SONG[:15])} | F4 A A', bar=2, gain=0)
    p.part('flute', f'!mf! {line(*SONG)} | F6', bar=19, octave=1, gain=-5)
    p.part('violins', f'!mf! {line(*SONG)} | F6', bar=19, gain=-1)
    p.part('celli', '!mp! uA,6- | A,6 | uA,6 | _B,6- | _B,6 | uG,6 | uG,6 | A,6 | uD6 | C6 | uG,6 | A,6 | uD6 | C6 | uG,6 | F,6 | F,6', bar=19, gain=-5)
    p.part('horn', '!mp! uC6- | C6 | z6 | uC6- | C6 | z6 | uC6 | C6 | uF6 | F6 | uE6 | F6 | uF6 | F6 | uE6 | C6 | C6', bar=19, octave=-1, gain=-6)
    return p


REEL_A = ['D2FD ADFD', 'E2CE GECE', 'D2FD ADFA', 'c2AG FDCE', 'D2FD ADFD', 'E2CE GEce', 'dcAG FAGE', '{E}D2 z6']
REEL_B = ['{e}d2ed cAGc', 'A2cA GEDE', '{e}d2ed cAce', 'dcAG A4', 'f2fe dcAc', 'd2dc AGFE', 'DEFG AcGE', '{E}D2 z6']
CHOP = {'Dm': '[D,A,D]z[A,DF][A,DF] z[A,DF]z[A,DF]', 'C': '[G,CE]z[G,CE][G,CE] z[G,CE]z[G,CE]', 'Am': '[A,CE]z[A,CE][A,CE] z[A,CE]z[A,CE]', 'F': '[A,CF]z[A,CF][A,CF] z[A,CF]z[A,CF]', '-': '[D,A,D]2 z6'}
WALK = {'Dm': 'D,,3 A,, D,2 A,,2', 'C': 'C,3 G,, C,2 G,,2', 'Am': 'A,,3 E,, A,,2 E,,2', 'F': 'F,,3 C, F,2 C,2', '-': 'D,,2 z6'}
REEL = ['Dm', 'C', 'Dm', 'F', 'Dm', 'C', 'F', '-', 'Dm', 'Am', 'Dm', 'Am', 'F', 'Dm', 'C', '-']
BEAT = 'C2 ee CCe2'
FILLS = ['zcdc CcdC', 'c/c/dc/c/d CdCC', 'CcCc c/c/c/c/ CC', 'c/c/c/c/ dd CCC2']


def selon():
    # Four on the sticks, sixteen bars without him, the tape stops and starts, sixteen with
    p = Suite('selon', 118, [1, 8, (8, 0.4), 1, 8, 8, 1], bar=4, rubato=0, tail=2, lead=0.3)
    p.manner = (1, 0.8, 0.35)
    for start in (2, 19):
        last = ' | D8' if start == 19 else ''
        p.part('fiddle', f'!f! {line(*REEL_A)} | {line(*REEL_B)}{last}', bar=start, gain=0)
        p.part('dulcimer', f'!f! {line(*(CHOP[c] for c in REEL))}{" | [D,A,D]8" if last else ""}', bar=start, ring=0.6, gain=-4)
        p.part('pizz', f'!f! {line(*(WALK[c] for c in REEL))}{" | D,,8" if last else ""}', bar=start, ring=0.7, gain=1)
        p.part('whistle', f'!mf! {line(*REEL_B)}', bar=start + 8, octave=1, gain=-11)
    beats = [BEAT] * 16
    beats[7], beats[15] = FILLS[0], FILLS[1]
    p.part('drum', f'!mp! c2c2c2c2 | {line(*["z8"] * 16)} | !f! c2c2 c/c/c/c/ CC | {line(*beats)} | C8', gain=5)
    return p


def found(name, seconds, at=0.0):
    """A recording of the game, long enough, from a given second."""
    path = Path(__file__).parent / f'../../src/sound/{name}.m4a'
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, 'f4').astype(float)
    if name in LOOPS:  # a loop is written with a bit of itself again at both ends, see lib.py
        x = x[int(0.128 * SR):int((0.128 + LOOPS[name]) * SR)]
    x = np.tile(x, int(np.ceil((at + seconds) * SR / len(x))) + 1)[int(at * SR):]
    return x[:int(seconds * SR)] / (np.sqrt((x ** 2).mean()) + 1e-9)


def level(x, lufs):
    return x * amp(lufs - band.lufs(x))


def loom(x):
    """The machine stands next to the recorder. Its clacks fall on the crotchets of the waltz."""
    y = found('place/loom', len(x) / SR + 1)[:len(x)]
    shift = int(0.5 * SR)  # the lead of the piece
    y = np.concatenate([np.zeros(shift), y])[:len(x)]
    return x + level(y, -27)[:len(x)]


def summer(waltz):
    n = 62 * SR
    out = np.zeros(n)

    def lay(x, at, lufs, fade=1.5):
        a = int(at * SR)
        x = level(x, lufs)[:n - a].copy()
        k = min(int(fade * SR), len(x) // 2)
        x[:k] *= np.linspace(0, 1, k)
        x[-k:] *= np.linspace(1, 0, k)
        out[a:a + len(x)] += x
    lay(found('sea/lap', 62), 0, -30)
    lay(found('bird/wren', 9), 2, -31)
    lay(found('bird/oyster', 5), 14, -34)
    lay(found('bird/wren', 8, 4), 27, -32)
    lay(found('beast/sheep', 6), 38, -36)
    lay(found('bird/gull', 7), 46, -35)
    # The hall across the road: a door opens, and the top of the band comes with it
    m = np.concatenate([np.zeros(6 * SR), waltz])[:n]
    m = np.pad(m, (0, n - len(m)))
    shut, wide = (sosfilt(butter(3, f, fs=SR, output='sos'), m) for f in (420, 2400))
    t = np.arange(n) / SR
    door = np.interp(t, [0, 21, 22, 37, 37.4, 62], [0, 0, 1, 1, 0, 0])
    out += level(shut * (1 - 0.5 * door) + wide * door * 0.8, -25)
    for at in (22.6, 23.4):
        c = found('van/clink', 0.8)
        lay(c, at, -30, 0.02)
    return out


def make(name):
    if name == 'ete':
        x = summer(make('bal'))
    else:
        x = band.mix({'bal': bal, 'brahms': brahms, 'selon': selon}[name]().perform(), more=0.7).mean(1)
        if name == 'brahms':
            x = loom(x)
    return fade_ends(ceiling(level(x, -20), -2), 1.2)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[1:] or ('bal', 'brahms', 'selon', 'ete'):
        x = make(name)
        band.encode(x, OUT / f'{name}.m4a')
        print(f'{name:7s} {len(x) / SR:5.1f} s  {band.lufs(x):5.1f} LUFS')
