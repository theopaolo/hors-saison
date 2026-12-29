"""The score of Hors-saison: written here, played by score_band.py, chosen in the game by src/audio/music.js.

    uv run --with numpy --with scipy --with soundfile tools/sound/score.py            everything
    uv run --with numpy --with scipy --with soundfile tools/sound/score.py title mist  only these

Everything grows from one tune, Lossay's air, which Ishbel hums on the round. Any ABC reader plays it as it stands:

X:1
T:Lossay's air
C:for Hors-saison
M:3/4
L:1/8
Q:1/4=58
K:Dm
A,2 | D3 E F2 | E/G7/2 F E | D2 C D A,2 | C4 A,2 |
D3 E F2 | G/A7/2 G F | E2 F D C2 | A,4 F G |
A3 c A2 | c/d7/2 c A | G3 A F E | G4 E F |
A3 G F2 | E/G7/2 F E | D2 E C A,2 | D4 |]

How it is made:
- Six notes, D E F G A C. The sixth degree, B, is missing. The tune goes round it and the harmony decides: B natural in daylight
  (dorian), B flat at dusk (aeolian). The tune sings it only once in the whole game, a B natural, when the round is over ('end').
- Each line opens or ends with the fourth A, D. That is Calum: two notes and a wait.
- The short-long snap (E/G7/2) is somebody calling a name of two syllables: Ish-bel. Her notes are that snap.
- The first three lines stop on C, A and G. Only the last one gets home. Iain never plays that last note.
- A c d, the top of the tune, is the lamp.
- Under it the bass walks down D C B A, then up D F G A.
All pieces share these notes, so a phrase may ring over whatever plays next.
"""
import json, re, sys
from pathlib import Path
import numpy as np
import score_band as band
from score_band import SR, amp, db

OUT = Path(__file__).parents[2] / 'src/sound/music'
FACTS = Path(__file__).parents[2] / 'src/audio/score.json'  # lengths and phrase ends, for music.js
AIR = re.search(r'^A,2 \|.*?\|\]', __doc__, re.M | re.S)[0].replace('|]', 'z2')
BARS = [b.strip() for b in AIR.replace('\n', ' ').split('|')]  # BARS[0] is the pickup, then 1 to 16
air = lambda a, b: ' | '.join(BARS[a:b + 1])

LOUD = {'ppp': 0.22, 'pp': 0.32, 'p': 0.43, 'mp': 0.54, 'mf': 0.65, 'f': 0.78}
TOKEN = re.compile(r"!(\w+)!|([uv]?)(\[[^\]]+\]|[_=^]?[A-Ga-g][,']*|z)(\d*)(/*)(\d*)([<>]?)(-?)|(\|)|\{([^}]*)\}")


def midi(s):
    flat = {'_': -1, '^': 1, '=': 0}.get(s[0], 0)
    s = s.lstrip('_^=')
    return 60 + band.STEPS[s[0].upper()] + (12 if s[0].islower() else 0) + 12 * (s.count("'") - s.count(',')) + flat


def read(abc, unit=0.5, bar=3):
    """ABC to notes: {beat, beats, pitch, level, chord, new}. Every bar is counted, so a wrong one stops the render.
    !p! !to! !f! grows from one to the other, {ga} are grace notes."""
    notes, at, level, half, bars, since, tied = [], 0.0, 0.54, 0, 0, 0.0, False
    ramp, cuts = None, []
    for mark, bow, what, num, slash, den, swing, tie, line, grace in TOKEN.findall(abc):
        if mark == 'to':
            ramp = (len(notes), at, level)
        elif mark:
            level = LOUD[mark]
            if ramp:
                first, a, was = ramp
                for n in notes[first:]:
                    n['level'] = was + (level - was) * (n['beat'] - a) / (at - a)
                ramp = None
        elif grace:
            cuts = [midi(p) for p in re.findall(r"[_=^]?[A-Ga-g][,']*", grace)]
        elif line:
            if at > since + 1e-6:
                assert abs((at - since) - bar) < 1e-6, f'bar {bars + 1} has {(at - since) / unit:g} units: {abc}'
                bars, since = bars + 1, at
        else:
            n = int(num or 1) / ((int(den) if den else 2 ** len(slash)) if slash else 1) * unit
            n *= {'': 1, '>': 0.5, '<': 1.5}[half] if half else 1
            if swing:
                n, half = n * (1.5 if swing == '>' else 0.5), swing
            else:
                half = 0
            pitches = [] if what == 'z' else re.findall(r"[_=^]?[A-Ga-g][,']*", what)
            if tied:  # one line at a time, the players here tie nothing else
                notes[-1]['beats'] += n
                pitches = []
            tied = bool(tie)
            for i, p in enumerate(pitches):
                notes.append(dict(beat=at, beats=n, pitch=midi(p), level=level, i=i, of=len(pitches), new=bool(bow), cuts=cuts if i == len(pitches) - 1 else []))
            cuts = [] if pitches else cuts
            at += n
    return notes, at


class Piece:
    """One piece: a tempo that breathes, and players who follow it, each a little in their own way."""

    def __init__(self, name, bpm, phrases, rubato=0.06, breath=0.0, tail=3.0, lead=0.6, pickup=0, bar=3, pulse=1, lilt=None):
        """phrases: bars, or (bars, seconds of breath after), or (bars, breath, bpm), or (bars, breath, (bpm, bpm at the end)).
        bar and pulse are in crotchets, 3 and 1.5 for a jig. lilt: where the quavers of one pulse really fall, as in (0, 0.56, 1.04)."""
        self.name, self.tail, self.lead, self.pickup, self.bar, self.pulse, self.lilt = name, tail, lead, pickup, bar, pulse, lilt
        self.rng = np.random.default_rng(sum(map(ord, name)) * 7919)
        self.notes, self.gains = {}, {}
        step = 1 / 8
        beat, now, self.beats, self.secs, self.ends, self.breaths = 0.0, lead, [0.0], [lead], [], {}
        for i, bars in enumerate(phrases):
            bars, wait, *pace = bars if isinstance(bars, tuple) else (bars, breath)
            slow, fast = (pace[0] if isinstance(pace[0], tuple) else (pace[0], pace[0])) if pace else (bpm, bpm)
            # A line of the tune ends one beat before the bar line, where the next one begins
            total = bars * bar - pickup * (i == 0) + pickup * (i == len(phrases) - 1)
            for k in range(int(total / step)):
                u = (k + 0.5) * step / total
                # Leans into the phrase, eases out of it
                pace = 1 + rubato * (np.sin(np.pi * u ** 0.85) - 0.55) - rubato * 1.6 * max(0, (u - 0.82) / 0.18) ** 2
                now += step * 60 / (slow + (fast - slow) * u) / pace
                beat += step
                self.beats.append(beat)
                self.secs.append(now)
            self.ends.append(round(now, 3))
            if wait:
                self.breaths[round(beat, 3)] = now
            now += wait
            self.secs[-1] += wait
        self.end = now

    def time(self, beat):
        if self.lilt:  # the long, the short and the one between
            inside = beat % self.pulse
            beat += np.interp(inside, np.linspace(0, self.pulse, len(self.lilt) + 1), [*self.lilt, self.pulse]) - inside
        return float(np.interp(beat, self.beats, self.secs))

    def part(self, who, abc, bar=1, octave=0, gain=0.0, ring=None, spread=None, lean=0.0, key=0, bow=None):
        """who plays what, from which bar. ring: 'bar' keeps the notes until the bar line, as with a pedal, or a number of beats. key: semitones up.
        bow: how likely a new bow or a new breath is on the first beat of a bar, on another beat, between beats."""
        notes, _ = read(abc, bar=self.bar)
        name = who.split('#')[0]
        rng = self.rng
        spread = spread if spread is not None else {'harp': 0.045, 'piano': 0.014, 'dulcimer': 0.03}.get(name, 0.02)
        pitches = [n['pitch'] for n in notes] or [60]
        middle = np.mean(pitches)
        drift = 0.0
        start = (bar - 1) * self.bar
        for n in notes:
            beat = start + n['beat']
            drift = 0.72 * drift + rng.normal(0, 0.0065)
            late = drift + rng.normal(0, 0.004) + lean
            if n['of'] > 1:  # rolled from the bottom, never twice at the same speed
                late += n['i'] * spread * rng.uniform(0.75, 1.3) - spread * (n['of'] - 1) * 0.4
            t = self.time(beat) + late
            end = beat + n['beats']
            if ring == 'bar':
                end = max(end, np.floor(beat / self.bar + 1e-6) * self.bar + self.bar)
            elif ring:
                end = max(end, beat + ring)
            stop = self.breaths.get(round(end, 3)) if not ring else None
            new = n['new'] or (round(beat, 3) in self.breaths and n['beats'] < 6)
            if bow and rng.random() < bow[0 if beat % self.bar == 0 else 1 if beat % self.pulse == 0 else 2]:
                new = True
            dur = (stop or self.time(end)) - self.time(beat) + (0.18 if name == 'piano' else 0)
            # Accent: first beats a little, the short note of a snap less, high notes sing out, a slow arch over four bars
            inside = beat % self.bar
            vel = n['level'] + 0.035 * (inside == 0) - 0.025 * (inside % self.pulse != 0) - 0.05 * (n['beats'] <= 0.25)
            vel += 0.006 * (n['pitch'] - middle) + 0.05 * np.sin(np.pi * (((beat + self.pickup) % (4 * self.bar)) / (4 * self.bar))) - 0.025
            if n['of'] > 1:
                vel += -0.04 if n['i'] < n['of'] - 1 else 0.02
            vel += rng.normal(0, 0.028)
            mine, up, vel = self.notes.setdefault(who, []), 12 * octave + key, float(np.clip(vel, 0.12, 0.95))
            for k, cut in enumerate(n['cuts']):  # on the beat, as pipers do: the note itself comes after
                quick = rng.uniform(0.045, 0.06)
                mine.append(dict(t=t, dur=quick, pitch=cut + up, vel=vel * 0.9, new=new and k == 0, written=self.time(beat), grace=True))
                t, dur, new = t + quick, dur - quick, False
            mine.append(dict(t=t, dur=max(0.08, dur), pitch=n['pitch'] + up, vel=vel, new=new, written=self.time(beat)))
        self.gains[who] = gain
        return self

    def perform(self):
        length = self.end + self.tail
        return {who: band.tone(who.split('#')[0], band.play(who.split('#')[0], notes, length, self.rng)) * amp(self.gains[who]) for who, notes in self.notes.items()}


# ---------------------------------------------------------------- pieces heard from start to end

def title():
    """The air, stated plainly on a felt piano. It starts as Calum's two notes and only then becomes a tune."""
    p = Piece('title', 61, [4, 4, 4, 4, 4, 4], rubato=0.07, breath=0.32, tail=2.5, pickup=1)
    p.part('chime', '!pp! z6 | z A c d3 | z6 | z6', octave=1, ring=6, gain=-9)
    p.part('cello', '!ppp! D,,6 | D,,6 | D,,6 | D,,6', gain=-9)
    p.part('piano', f'z6 | z6 | z4 !p! A,2 | D4 !mp! {air(0, 16)[:-3]} z2', lean=-0.014)
    # Two voices, then the left hand opens. No two bars move the same way
    p.part('piano', '''!pp! D,4 A,2 | C,2 G,4 | =B,,4 D,2 | A,,2 E,4 | !p! [D,,A,,]4 F,2 | F,,2 C,4 | G,,2 [E,G,]4 | A,,3 E,3 |
        !mp! F,,2 C,A, C2 | G,,2 [D,=B,]4 | C,3 G, C2 | G,,2 D,2 =B,2 | !p! D,,4 [A,,F,]2 | C,2 G,4 | =B,,4 A,,2 | [D,,A,,D,A,]6''', bar=5, ring='bar', gain=-2.5)
    # The cello holds what the harmony has already left, then gives in
    p.part('cello', '!pp! A,,6 | !p! uA,6- | A,2 G,4- | G,2 C4- | C2 =B,4 | uA,6- | A,2 G,4 | D,2 G,2 E,2 | D,6 | !pp! uD,,6 | D,,6 | uD,,6', bar=12, gain=-5)
    p.part('harp', '!p! z2 E A c2', bar=8, ring=4, gain=-7)
    p.part('harp', '!p! z2 E A e2', bar=12, ring=4, gain=-7)
    p.part('harp', '!p! z2 G =B d2 | z3 A d2 | z6 | z =B, G z3 | z2 [A,DA]4', bar=16, ring=3, gain=-7)
    p.part('whistle', '!p! d2 e c A2 | d6', bar=21, gain=-9)
    p.part('chime', '!pp! z A c d3 | z6', bar=23, octave=1, ring=6, gain=-10)
    return p


def beach():
    """You sit down. The tune tries to begin three times, each time one note further. The last note is the first one."""
    p = Piece('beach', 55, [(2, 1.1), (2, 0.8), (2, 0.5), 4, 4, 4, 4, (2, 0.5), 4, 4, (4, 0.6), (4, 0.7), 5], rubato=0.09, breath=0.5, tail=3, pickup=1)
    p.part('piano', '!p! D6 | z4 A,2 | D6 | z4 A,2 | D3 E3 | z4 z2', lean=-0.01, ring=5)
    # First time round: a harp over a drone that does not move, as with pipes
    p.part('cello', '!ppp! D,,6 | D,,6 | uD,,6 | D,,6 | !pp! uD,,6 | D,,6 | D,,6 | D,,6 | uD,,6 | D,,6 | D,,6 | D,,6', bar=3, gain=-8)
    p.part('cello#fifth', '!ppp! A,,6 | A,,6 | A,,6 | z6 | uA,,6 | A,,6 | A,,6 | A,,6', bar=8, gain=-9)
    p.part('harp', f'{"z6 | " * 5} z4 !p! {air(0, 8)[:-4]} z2', ring=2.5, lean=-0.01)
    p.part('harp', '!pp! [D,A,]6 | z6 | z4 G,2 | z2 E,4 | [D,A,]6 | z6 | z2 G,4 | z2 E,4', bar=7, ring='bar', gain=-4)
    # The viola takes it higher, in daylight
    p.part('viola', f'!pp! z4 F G | !p! {air(9, 12)[:-4]} E F | {air(13, 16)}', bar=14, gain=-7)
    p.part('piano', '''!pp! F,,2 C,A, C2 | z2 D,G, =B,2 | C,3 G, E2 | G,,2 [D,=B,]4 | D,,2 A,,F, A,2 | z2 G,C E2 | =B,,2 G,2 A,,2 | [D,,A,,F,]6''', bar=15, ring='bar', gain=-3)
    p.part('cello', '!pp! uC,6- | C,2 =B,,4 | uC,4 E,2 | D,6 | uD,4 F,2- | F,2 E,4 | uD,4 C,2 | D,6 | uD,,6 | D,,6', bar=15, gain=-6)
    # The light turns: B flat
    p.part('reed', '!pp! D6- | D6', bar=23, gain=-12)
    p.part('reed#low', '!pp! A,6 | _B,6', bar=23, gain=-13)
    p.part('chime', '!pp! z A c d3 | z6', bar=23, octave=1, ring=6, gain=-10)
    # Second time: the whistle, and the viola going its own way under it
    p.part('whistle', 'z4 !p! A2 | d3 e f2 | e/g7/2 f e | d2 c d A2 | c4 A2 | d3 e f2 | g/a7/2 g f | e2 f d c2 | A4 z2', bar=24, gain=-8)
    p.part('viola', '!pp! F6- | F2 E4 | uF4 D2 | A,4 z2 | uF4 A2 | uD4 F2- | F2 E4 | C4 F G', bar=25, gain=-9)
    p.part('piano', '''!pp! D,,2 [A,,F,]4 | z2 C,G, C2 | _B,,2 F,4 | A,,3 F, C2 | D,,4 F,2 | _B,,2 F,_B, D2 | z2 C,G, E2 | F,,2 C,A, C2''', bar=25, ring='bar', gain=-3)
    p.part('cello', '!pp! uD,6 | C,6 | u_B,,6 | A,,6 | uD,6 | _B,,6 | uC,6 | F,,6', bar=25, gain=-7)
    # The top of it: everybody, once
    p.part('viola', '!mf! uA3 c A2 | c/d7/2 c A | !mp! uG3 A F E | !p! G4 z2', bar=33, gain=-4)
    p.part('piano', '!mp! A3 c A2 | c/d7/2 c A | !p! G3 A F E | G4 E F', bar=33, octave=1, gain=-6, lean=-0.01)
    p.part('piano', '!mp! [D,,D,]2 A,D F2 | [_B,,F,]2 _B,D F2 | !p! [C,G,]2 CE G2 | [G,,D,]2 _B,D G2', bar=33, ring='bar', gain=-2.5)
    p.part('harp', '!p! z DFA d2 | z F_Bd f2 | z EGc e2 | z G _B2 d2', bar=33, ring=4, gain=-5)
    p.part('cello', '!mp! uD,4 A,2 | _B,4 F,2 | !p! uG,4 C,2 | D,4 G,,2', bar=33, gain=-4)
    p.part('reed', '!pp! F6- | F6 | E6 | D6', bar=33, gain=-11)
    p.part('reed#low', '!pp! A,6 | _B,6- | _B,2 C4 | _B,6', bar=33, gain=-12)
    # And home, nearly alone
    p.part('piano', f'!p! {air(13, 15)} | D6', bar=37, lean=-0.012)
    p.part('piano', '!pp! _B,,2 F,4 | A,,2 E,C z2 | G,,4 A,,2 | [D,,A,,]6', bar=37, ring='bar', gain=-3)
    p.part('cello', '!ppp! uD,,6 | D,,6 | uD,,6', bar=40, gain=-8)
    p.part('whistle', '!pp! d6', bar=40, gain=-12)
    p.part('harp', '!pp! z2 E C A,2 | z6 | z6 | z6', bar=41, ring=5, gain=-3)
    p.part('chime', '!pp! z A c d3 | z6 | z6', bar=42, octave=1, ring=6, gain=-11)
    p.part('piano', '!pp! z6 | z6 | z4 A,2 | D6 | z6', bar=41, ring=6)
    return p


def dusk():
    """The same tune an octave down, tired and warm, over the small reed organ. The sixth is flat now."""
    p = Piece('dusk', 51, [2, 4, 4, 4, 4, 3], rubato=0.08, breath=0.6, tail=3, pickup=1)
    p.part('cello', f'z6 | z4 !p! {air(0, 3)} | C4 !pp! A,2 | {air(5, 8)[:-4]} z2 | z6 | z6 | z6 | z4 z2 | !mp! {air(13, 14)} | !p! {air(15, 16)}', octave=-1, gain=-2)
    # Two voices, each moving when the other waits
    p.part('reed', '''!pp! uD6- | D6 | uF6- | F2 E4 | uD6 | C4 z2 | uF6- | F6- | F2 E4 | F4 z2 | uD6- | D6 | uE6 | D6 | uD6- | D2 C4- | C2 _B,2 C2 | D6- | D6''', gain=-6.5)
    p.part('reed#low', '''!pp! uA,6- | A,6 | uA,6- | A,2 G,4- | G,2 F,4 | F,4 z2 | uA,6 | _B,6 | uG,6 | A,4 z2 | uA,2 F,4- | F,6 | uG,6- | G,6 | uF,6- | F,2 E,4 | uD,4 E,2 | A,6- | A,6''', gain=-7.5)
    p.part('reed#tune', f'!p! {air(9, 12)[:-4]} z2', bar=11, gain=-1.5)
    p.part('piano', '''!pp! D,,6 | z6 | D,,4 A,,2 | C,4 z2 | _B,,2 F,4 | F,,4 z2 | D,,4 A,,2 | _B,,4 z2 | z2 C,4 | F,,4 C,2 |
        D,4 A,2 | _B,,2 F,2 D2 | z2 C,2 G,2 | G,,2 D,4 | _B,,4 z2 | A,,4 E,2 | G,,4 A,,2 | [D,,A,,]6''', ring='bar', gain=-2.5)
    p.part('harp', '!pp! z4 c2 | z6 | z2 F _B d2 | z6 | z2 D G _B2', bar=6, ring=4, gain=-6)
    p.part('chime', '!pp! z A c d3 | z6 | z6', bar=19, octave=1, ring=6, gain=-8)
    p.part('piano', '!pp! z4 A,2 | D6', bar=20, ring=6)
    return p


def end():
    """The round is over. The tune gets home, and on its way it sings the note it had always left out."""
    p = Piece('end', 58, [(4, 0.5), 2], rubato=0.08, tail=3, pickup=1)
    p.part('piano', f'!mp! {air(13, 14)} | D2 E C A,2 | =B,4 A,2 | D6', lean=-0.012)
    p.part('piano', '!p! D,,2 A,, F, A,2 | C,2 G, C z2 | F,,2 C, A, z2 | G,,2 D, G, z2 | [D,,A,,D,A,]6', ring='bar', gain=-3)
    p.part('cello', '!p! uA,6- | A,2 G,4 | uF,6- | F,2 G,4 | uD,,6 | D,,6', gain=-5)
    p.part('whistle', '!pp! z6 | z6 | z6 | d4 c2 | d6', gain=-9)
    p.part('harp', '!p! z6 | z6 | z6 | z =B, D G =B2 | z D A d e2', ring=5, gain=-4)
    p.part('chime', '!pp! z A c d3', bar=6, octave=1, ring=6, gain=-9)
    return p


# ---------------------------------------------------------------- driving: short cells that fit together
# Half a phrase each (4 bars), a and b. music.js lays them end to end: a pulse, a low line, a tune or none, a colour or none.

DRIVE = {
    # D dorian, the lament under it. Harp, a cello, a whistle far away
    'mist': dict(bpm=66, cells={
        'pulse-a1': ('harp', '!p! D,A, D2 A,2 | C,G, E2 G,2 | =B,,G, D2 G,2 | A,,E, C2 E,2', dict(ring=3)),
        'pulse-a2': ('harp', '!p! zA, DE D2 | zG, CD C2 | zG, =B,D z2 | zE, A,C A,2', dict(ring=3)),
        'pulse-b1': ('harp', '!p! F,C A2 C2 | G,D =B2 D2 | C,G, E2 C2 | D,A, D2 z2', dict(ring=3)),
        'pulse-b2': ('harp', '!p! zC FG F2 | zD GA G2 | zG, CE C2 | zA, DE z2', dict(ring=3)),
        'low-a': ('cello', '!p! D,6 | C,6 | u=B,,6 | A,,6', {}),
        'low-b': ('cello', '!p! F,,6 | G,,6 | uC,6 | D,,6', {}),
        'tune-a1': ('whistle', '!p! d3 e f2 | e/g7/2 f e | d4 A2 | c4 z2', {}),
        'tune-a2': ('viola', '!p! A3 G F2 | G/E7/2 F G | uG2 A G D2 | E4 z2', {}),
        'tune-b1': ('whistle', '!p! A3 c A2 | c/d7/2 c A | uG4 E2 | D4 z2', {}),
        'tune-b2': ('viola', '!p! F4 A2 | G4 D2 | uE3 F G2 | A4 z2', {}),
        'colour-a': ('piano', '!pp! z4 a2 | z6 | z2 d4 | z4 e2', dict(ring=4)),
        'colour-b': ('piano', '!pp! z6 | z4 g2 | z6 | z2 a e3', dict(ring=4)),
        'fin': ('harp', '!p! [D,A,DEA]6 | z6', dict(ring=6, spread=0.09)),
    }),
    # F, with the B natural that makes it glow. Dulcimer, a plucked bass, the reed in a good mood
    'golden': dict(bpm=84, cells={
        'pulse-a1': ('dulcimer', '!mp! F,C FA FC | F,D G=B GD | E,C Gc GC | D,A, DA DA,', dict(ring=2)),
        'pulse-a2': ('dulcimer', '!mp! F,2 C2 [FA]2 | F,2 D2 [G=B]2 | E,2 C2 [Gc]2 | D,2 A,2 [DA]2', dict(ring=2)),
        'pulse-b1': ('dulcimer', '!mp! F,C FA FC | E,A, CE AE | D,G, =B,D GD | C,G, CE Gc', dict(ring=2)),
        'pulse-b2': ('dulcimer', '!mp! F,2 C2 [FA]2 | E,2 C2 [EA]2 | D,2 =B,2 [DG]2 | C,2 G,2 [CE]2', dict(ring=2)),
        'low-a': ('pizz', '!mp! F,,4 C,2 | F,,4 z2 | E,,4 C,2 | D,,4 A,,2', dict(ring=2.5)),
        'low-b': ('pizz', '!mp! F,,4 C,2 | A,,4 E,2 | G,,4 D,2 | C,,4 z2', dict(ring=2.5)),
        'tune-a1': ('whistle', '!mp! d3 e f2 | e/g7/2 f e | d2 c d A2 | c4 z2', {}),
        'tune-a2': ('reed', '!mp! A>G F>G A2 | G>A d>c A2 | uc>A G>F G2 | F>E D4', {}),
        'tune-b1': ('whistle', '!mp! d3 e f2 | g/a7/2 g e | ue2 f d c2 | c4 z2', {}),
        'tune-b2': ('viola', '!mp! c3 A c2 | c/d7/2 c A | uG3 A d2 | c4 z2', {}),
        'colour-a': ('harp', '!p! z2 f4 | z6 | z4 g2 | z2 a4', dict(ring=4)),
        'colour-b': ('harp', '!p! z4 c2 | z2 e4 | z6 | z2 gc\' e\'2', dict(ring=4)),
        'fin': ('harp', '!p! [F,CFGc]6 | z6', dict(ring=6, spread=0.09)),
    }),
    # G dorian: the air a fourth up, so B flat is in and it is E that goes missing. Its rhythm alone, as drops
    'rain': dict(bpm=72, cells={
        'pulse-a1': ('psaltery', '!p! d3 d d2 | d/d7/2 d d | d2 c d d2 | d4 z2', dict(ring=2)),
        'pulse-a2': ('piano', '!p! G,z Dz Gz | A,z Cz Fz | _B,z Dz Fz | Cz Ez Gz', dict(ring=1.5)),
        'pulse-b1': ('psaltery', '!p! d3 d d2 | d/f7/2 d d | c2 d c c2 | A4 z2', dict(ring=2)),
        'pulse-b2': ('piano', '!p! G,z Dz Gz | _B,z Dz Fz | A,z Cz Fz | D,z A,z Dz', dict(ring=1.5)),
        'low-a': ('cello', '!p! G,,6 | A,,6 | u_B,,6 | C,6', {}),
        'low-b': ('cello', '!p! G,,6 | _B,,6 | uF,,6 | D,,6', {}),
        'tune-a1': ('viola', '!p! G3 A _B2 | A/c7/2 _B A | uG2 F G D2 | F4 z2', {}),
        'tune-a2': ('cello', '!p! D4 _B,2 | C4 A,2 | u_B,3 C D2 | G,4 z2', {}),
        'tune-b1': ('viola', '!p! G3 A _B2 | c/d7/2 c _B | uA2 _B G F2 | D4 z2', {}),
        'tune-b2': ('reed', '!p! d4 _B2 | d3 c _B2 | uc4 A2 | A4 z2', {}),
        'colour-a': ('harp', '!p! z4 g2 | z6 | z2 f z2 _b | z6', dict(ring=4)),
        'colour-b': ('harp', '!p! z6 | z3 d f2 | z6 | z2 a2 d2', dict(ring=4)),
        'fin': ('harp', '!p! [G,DGAd]6 | z6', dict(ring=6, spread=0.09)),
    }),
}
ROLE = {'pulse': -27, 'low': -29, 'tune': -25.5, 'colour': -31, 'fin': -27}  # LUFS
LEAD = 0.3  # seconds before the first beat in every cell, for the notes that come early


def cells(mood):
    m = DRIVE[mood]
    for name, (who, abc, how) in m['cells'].items():
        p = Piece(f'{mood}/{name}', m['bpm'], [abc.count('|') + 1], rubato=0.025, lead=LEAD, tail=2.2)
        yield p.part(who, abc, **how)


# ---------------------------------------------------------------- small things

SMALL = {
    # Under the spruce the wind stops. One low note, and later the fifth above it, hardly
    'wood': (50, [('cello', '!p! D,,6- | D,,6 | uD,,6- | !pp! D,,6', {}), ('bow', '!ppp! z6 | z6 | z2 a4 | z6', dict(gain=-18))]),
    # On foot: a few notes, then the wind for a long time
    'moor-1': (58, [('whistle', '!p! z4 A2 | d3 e f2 | e4 z2', {})]),
    'moor-2': (54, [('harp', '!p! d2 A2 G F | G4 z2 | D4 z2', dict(ring=5))]),  # the first line upside down
    'moor-3': (50, [('piano', '!p! [D,A,]6 | z2 e4', dict(ring=6))]),
    'moor-4': (58, [('psaltery', '!p! A/c7/2 d2 | z2 c A G2', dict(ring=5))]),
    'moor-5': (52, [('cello', '!p! D,4 F,2 | E,/G,7/2 F,E, | D,4 z2', {})]),
    'moor-6': (54, [('bow', '!p! c/d7/2 c A | G6', {})]),
    'moor-7': (56, [('piano', '!pp! z2 A4 | F3 G C2 | D4 z2', dict(ring=5))]),
    # Arriving. The kettle whistles, the phone rings, seven stones are plucked, the one who is always out does not finish
    'arrive-attente': (76, [('reed', '!p! [DA]3 [EG] [DF]2 | u[CG]4 [DA]2', {})]),
    'arrive-allume': (72, [('piano', '!p! F,C GA c2 | f4 z2', dict(ring=5)), ('kalimba', '!p! z6 | z2 A c z2', dict(ring=4, gain=-5))]),
    'arrive-barrieres': (60, [('pizz', '!mp! A,,3 z D,2 | z6', dict(ring=4)), ('harp', '!p! z6 | z2 A,4', dict(ring=4, gain=-3))]),
    'arrive-bouilloire': (66, [('whistle', '!pp! G A c2 !p! d2 | !mp! g6', {}), ('harp', '!p! z6 | [C,G,D]6', dict(ring=4, gain=-4))]),
    'arrive-vaches': (54, [('harp', '!p! D,3 A,, D,2 | F,4 C2', dict(ring=4)), ('pizz', '!p! D,,6 | z6', dict(ring=4, gain=-2))]),
    'arrive-sorti': (54, [('piano', '!p! D2 E C A,2 | z6', dict(ring=4)), ('piano', '!pp! G,,4 A,,2 | z6', dict(ring=4, gain=-3))]),
    'arrive-lampe': (54, [('chime', '!p! z A c d3 | z6', dict(octave=1, ring=6)), ('cello', '!pp! D,6 | D,6', dict(gain=-3))]),
    'arrive-bureau': (80, [('dulcimer', '!mp! d/d/d/d/ d z d/d/d/d/ | d z3 F,2', dict(ring=1.5))]),
    'arrive-arret': (63, [('harp', '!p! D,2 A, D3 | E G2 A z2 | d6', dict(ring=6))]),
    'arrive-compagnie': (52, [('reed', '!pp! [D,A,D]4 [C,G,E]2 | [D,A,D]6', {})]),
    # People. Iain stops before the last note, Calum says two, Effie asks from behind a door
    'meet-iain-1': (92, [('reed', '!mp! A>G F>G A>c | A2 G>F E z', {})]),
    'meet-iain-2': (92, [('reed', '!mp! A>c d>c A>G | F>G F>E z2', {})]),
    'meet-calum-1': (56, [('cello', '!p! uA,,3 z D,2- | D,3 z3'.replace('-', ''), {})]),
    'meet-calum-2': (56, [('cello', '!p! uD,3 z A,,2 | A,,4 z2', {})]),
    'meet-effie-1': (66, [('pizz', '!pp! D,z D,z3 | z6', dict(ring=1)), ('kalimba', '!mp! z4 DF | E2 A4', dict(ring=5))]),
    'meet-effie-2': (66, [('pizz', '!pp! D,z D,z3 | z6', dict(ring=1)), ('kalimba', '!mp! z4 FE | G2 c4', dict(ring=5))]),
    # A book changes hands: the harp plays the note they did not
    'lend-iain': (72, [('reed', '!mp! D>E C>A, z2 | z6', {}), ('harp', '!mp! z4 z2 | [D,A,DA]6', dict(ring=6))]),
    'lend-calum': (60, [('cello', '!mp! uA,,2 D,2 F,2 | D,6', {}), ('harp', '!p! z6 | [D,A,DF]6', dict(ring=6))]),
    'lend-effie': (63, [('kalimba', '!mp! E2 A4 | z6', dict(ring=5)), ('piano', '!p! z6 | z G F E D2', dict(ring=5)), ('piano', '!pp! z6 | [D,A,]6', dict(ring=6))]),
    # Ishbel's hand: the snap
    'note-1': (56, [('piano', '!p! E/G7/2 F E | D6', dict(ring=5)), ('piano', '!pp! C,6 | [D,A,]6', dict(ring=6))]),
    'note-2': (56, [('piano', '!p! G/A7/2 G F | E6', dict(ring=5)), ('piano', '!pp! F,6 | [C,G,]6', dict(ring=6))]),
    'note-3': (56, [('piano', '!p! c/d7/2 c A | G6', dict(ring=5)), ('piano', '!pp! F,6 | [C,G,E]6', dict(ring=6))]),
    # Something in the grass
    'find-1': (66, [('harp', '!mp! A, D E2 A2 | e6', dict(ring=6))]),
    'find-2': (66, [('psaltery', '!p! d2 c2 A2 | f6', dict(ring=6)), ('harp', '!p! z6 | [F,CG]6', dict(ring=6))]),
}


def small(name):
    bpm, parts = SMALL[name]
    bars = parts[0][1].count('|') + 1
    p = Piece(name, bpm, [bars], rubato=0.06, lead=0.12, tail=2.2)
    for i, (who, abc, how) in enumerate(parts):
        same = any(who == w for w, _, _ in parts[:i])
        p.part(who + ('#low' if same else ''), abc, **how)
    return p


# ---------------------------------------------------------------- the desk

WHOLE = {f.__name__: f for f in (title, beach, dusk, end)}
LEVEL = {'title': -20, 'beach': -20.5, 'dusk': -21, 'end': -20}


def fade_ends(x, tail=0.6, quiet=0.002):
    """Cuts the silence after the last sound, softly."""
    m = np.abs(x) if x.ndim == 1 else np.abs(x).max(1)
    last = len(m) - int(np.argmax(m[::-1] > m.max() * quiet))
    x = x[:min(len(x), last + int(0.1 * SR))].copy()
    n = min(int(tail * SR), len(x))
    x[-n:] *= (np.cos(np.linspace(0, np.pi, n)) / 2 + 0.5).reshape(-1, *[1] * (x.ndim - 1))
    return x


def ceiling(x, top=-3.0):
    peak = np.abs(x).max()
    return x * min(1, amp(top) / peak)


def render(name):
    """Renders one name (a piece, a driving mood, or a small thing). Returns the facts the game needs."""
    facts = {}
    if name in WHOLE:
        p = WHOLE[name]()
        x = band.tape(band.mix(p.perform()))
        x = fade_ends(ceiling(x * amp(LEVEL[name] - band.lufs(x))), 1.5)
        band.encode(x, OUT / f'{name}.m4a')
        facts[name] = dict(length=round(len(x) / SR, 2), ends=p.ends)
        return facts, {name: (p, x)}
    made = {}
    if name in DRIVE:
        some = {p.name: p for p in cells(name)}
        dry = {n: sum(p.perform().values()) for n, p in some.items()}
        # Each role has its level, whoever plays it, so any pulse goes with any tune
        dry = {n: x * amp(ROLE[n.split('/')[1].split('-')[0]] - band.lufs(x)) for n, x in dry.items()}
        low = some[f'{name}/low-a']
        facts[name] = dict(half=round(low.end - LEAD, 4), middle=round(low.time(6) - LEAD, 4), lead=LEAD,
                           pan={c: band.SEAT[who][0] for c, (who, *_) in DRIVE[name]['cells'].items()})
    else:
        some = {name: small(name)}
        dry = {name: sum(p.perform().values()) for p in some.values()}
        dry = {name: x * amp(-21 - band.lufs(x)) for x in dry.values()}
    for n, x in dry.items():
        x = fade_ends(ceiling(band.lean(np.tanh(x * 1.2) / 1.2)), quiet=0.006)  # the room does the rest
        band.encode(x, OUT / f'{n}.m4a')
        made[n] = (some[n], x)
    if name in SMALL:
        facts[name] = dict(length=round(len(x) / SR, 2))
    return facts, made


if __name__ == '__main__':
    names = sys.argv[1:] or [*WHOLE, *DRIVE, *SMALL, 'room']
    for name in names:
        if name == 'room':  # the chapel, for the cells the game puts together itself
            band.encode(band.chapel(), OUT / 'room.m4a')
            continue
        facts, made = render(name)
        old = json.loads(FACTS.read_text()) if FACTS.exists() else {}
        FACTS.write_text(json.dumps(old | facts, indent=1, sort_keys=True) + '\n')
        for n, (p, x) in made.items():
            print(f'{n:22s} {len(x) / SR:6.1f} s  {band.lufs(x):6.1f} LUFS  peak {db(np.abs(x).max()):5.1f}  {(OUT / (n + ".m4a")).stat().st_size / 1000:6.0f} kB')
