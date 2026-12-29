"""Lossay's air, a ground and its variations: six long arrangements of the tune in score.py. Not in the game yet, listen.py makes the page to hear them.

    uv run --with numpy --with scipy --with soundfile tools/sound/score_suite.py <out folder> [ground round salm asleep waiting leaving]

The order is that of a pibroch: the ground, variations that work the same notes harder and harder, then the ground again, alone.
- ground   the whole air, by a fiddle over a drone. A second tune answers it (ANSWER), then the two are played together, a fourth higher
- round    siubhal, "passing": the air as a jig, for the van
- salm     January, the nine graves. A precentor gives out the line, everybody follows in their own time, as in the psalms of Lewis. Nine bells
- asleep   a canon two bars apart, in F. You are asleep before the last note
- waiting  a strathspey, then a reel, in the waiting room. Iain does not play the last note
- leaving  opens on the note you missed. Crunluath, the crown: every note of the air broken into six. Then the ground, and the B natural
"""
import sys
from pathlib import Path
import numpy as np
import score_band as band
from score import Piece, air, ceiling, fade_ends, midi
from score_band import SR, amp, db

# The second tune. It moves where the air waits and waits where the air moves, so the two can be sung at once
ANSWER = ['z4 d f', 'a4 g2', 'e3 f g2', 'f4 d2', 'e4 d f', "a4 c'2", "d'4 c' a", 'g4 e2', 'e3 d c2',
          'f4 c2', 'f4 g f', 'e4 c2', 'c2 d2 c2', 'f4 d2', 'c4 g2', 'f2 g2 e2', 'd6']
answer = lambda a, b: ' | '.join(ANSWER[a:b + 1])
rest = lambda n, bar='z6': ' | '.join([bar] * n)
line = lambda *bars: ' | '.join(bars)

# The air as a fiddler plays it: a cut from above on the notes that matter
FIDDLED = ['{E}D3 E F2', '{G}E/G7/2 F E', 'D2 {E}C D A,2', 'C4 A,2', '{E}D3 E {G}F2', 'G/A7/2 G F', '{F}E2 F D C2', 'A,4 F G',
           '{GA}A3 c A2'.replace('{GA}', '{G}'), '{d}c/d7/2 c A', '{A}G3 A F E', 'G4 E F', '{c}A3 G F2', '{G}E/G7/2 F E', 'D2 {F}E C A,2', 'D4']


class Suite(Piece):
    """In these a player has several parts, each with its own level."""

    BOWS = {'fiddle', 'violins', 'violas', 'viola', 'reed', 'whistle', 'flute'}
    manner = (0.75, 0.2, 0)

    def part(self, who, abc, gain=0.0, **how):
        name = who.split('#')[0]
        if who in self.BOWS:
            a, b, c = self.manner
            how.setdefault('bow', (a, b, c) if name == 'fiddle' else (a * 0.8, b * 0.6, c * 0.4))
        return super().part(f'{who}{"" if "#" in who else "#"}{gain:+g}', abc, gain=gain, **how)


def ground():
    p = Suite('ground', 57, [(4, 0.2, 50), (4, 0.45, 52), (4, 0.4, 54), (4, 0.15, 56), (4, 0.5, 55), (4, 0, 62), (4, 0.15, 62), (4, 0, 63), (4, 0.3, (63, 58)),
                             (4, 0, 61), (4, 0.2, 61), (4, 0, 62), (4, 0.6, (60, 52)), (6, 0, 50)], rubato=0.075, tail=4, pickup=1)
    tune = line(*FIDDLED[:15], 'D4 z2')
    # The fiddle, alone, over a drone like a set of pipes
    p.part('cello', f'!ppp! {line("D,,6-", "D,,6", "uD,,6-", "D,,6", "uD,,6-", "D,,6", "uD,,6-", "D,,6")}', gain=-7)
    p.part('celli', f'!ppp! {line("z6", "z6", "A,,6-", "A,,6", "uA,,6-", "A,,6", "uA,,6-", "A,,6")}', gain=-9)
    p.part('glass', '!ppp! z6 | d6- | d6 | z6 | z6 | z6 | z6 | d6- | d6', gain=-13)
    p.part('chime', '!pp! z6 | z A c d3', octave=1, ring=6, gain=-3)
    p.part('fiddle', f'z4 !p! A,2 | {line(*FIDDLED[:4])} | !mp! {line(*FIDDLED[4:8])} | !mp! {line(*FIDDLED[8:12])} | !p! {line(*FIDDLED[12:15])} | D4 z2', bar=4, gain=-2)
    # Second line, a harp. Third line, the strings, one voice at a time
    p.part('harp', '!p! [D,A,]6 | z2 _B,D F2 | z2 G,C E2 | z EAc z2 | !mp! z CF A c2 | z2 D F _B2 | z CE G c2 | z2 CE G2 | !p! z2 DF A2 | z GC E z2 | z6 | [D,A,D]6',
           bar=9, ring='bar', gain=-1)
    p.part('cello', '!pp! uD,6 | _B,,6 | uC,,6 | A,,6 | !p! uF,,6 | _B,,6 | uC,6 | E,,6 | uD,,6 | C,,6 | u_B,,2 C,2 A,,2 | D,,6', bar=9, gain=-4)
    p.part('celli', '!pp! uF,6- | F,6 | uE,6- | E,6 | !p! uF,6- | F,6 | uG,6- | G,6 | uF,6 | G,6 | uD,2 E,2- E,2 | D,6', bar=9, gain=-6)
    p.part('violas', '!pp! uA,6 | _B,6 | uG,6 | C4 z2 | !p! uC6 | D6 | uC6- | C6 | uD6 | C6 | u_B,2 G,2 C2 | A,6', bar=9, gain=-7)
    # The answer: a whistle, in F, in the daylight
    p.part('whistle', f'!mp! {answer(0, 7)} | f4 z2', bar=20, gain=-7)
    p.part('harp', '''!p! F,C FA FC | E,C EG EC | D,A, DF DA, | C,G, CE CG, | _B,,F, _B,D FD | G,,D, _B,D FD | C,G, CF EC | F,C FA GF |
        !mp! D,A, DF AF | C,G, CE GE | _B,,F, DF _BF | A,,E, CE GE | !mp! !to! F,,C, A,C FA | _B,,F, DF AF | _E,_B, _EG _BG | !mf! D,A, CF Ac''', bar=21, ring='bar', gain=-1)
    p.part('pizz', '''!mp! F,,4 C,2 | E,,4 z2 | D,,4 A,,2 | C,4 z2 | _B,,4 F,,2 | G,,4 z2 | C,4 G,,2 | F,,4 z2 |
        D,,4 A,,2 | C,4 z2 | _B,,4 F,,2 | A,,4 z2 | F,,4 C,2 | _B,,4 z2 | _E,,4 _B,,2 | D,,4 z2''', bar=21, ring=2.5, gain=-3)
    p.part('celli', '!pp! uC6- | C6 | uA,6 | G,6 | uF,4 A,2 | _B,6 | uG,4 _B,2 | A,6 | uA,6 | G,4 C2 | u_B,6 | C6 | !p! !to! uC4 F2 | F4 D2 | u_E4 _B,2 | !mf! C4 uG, _B,', bar=21, gain=-8)
    # The strings take the answer, the fiddle goes over the top. E flat, and the ground moves
    p.part('violas', '!p! z4 D F | A4 G2 | E3 F G2 | F4 D2 | E4 D F | !mp! !to! A4 c2 | d4 c A | G4 _B2 | !mf! A4 z2', bar=28, gain=-1)
    p.part('fiddle', '!p! z4 f2 | d6 | uc4 e2 | d4 f2 | ue6 | !mp! !to! f4 a2 | ug4 f2 | g4 f2 | !mf! ud4 z2', bar=28, gain=-6)
    p.part('violins', '!pp! !to! uC4 F2 | F4 D2 | u_E6 | !mf! D4 z2', bar=33, gain=-4)
    # Both tunes, a fourth higher. Violins the air, cellos and a horn the answer, violas one long D
    p.part('violins', f'!mf! z4 A,2 | {air(1, 8)} | !f! {air(9, 12)} | !mf! {air(13, 15)} | D6', bar=36, key=5, gain=-1.5)
    p.part('fiddle', f'!mp! {air(1, 7)} | A,4 F G | !mf! {air(9, 12)} | {air(13, 15)} | D4 z2', bar=37, key=5, gain=-3)
    p.part('whistle', f'!mp! z4 F G | {air(9, 12)} | {air(13, 14)} | D2 E C A,2 | D4 z2', bar=44, key=5, octave=1, gain=-12)
    second = answer(1, 16)
    p.part('celli', f'!mf! {second}', bar=37, octave=-2, key=5, gain=-4.5)
    p.part('horn', f'!p! z4 d f | !to! {answer(9, 12)} | !mf! {answer(13, 15)} | !p! d6', bar=44, octave=-2, key=5, gain=-5)
    p.part('violas', '!p! uD6 | D6 | uD6 | D6 | uD6 | D6 | uD6 | D6 | !mf! u_B4 _B2 | G4 _B2 | uA4 F2 | F4 F2 | uD4 D2 | C4 F2 | u_B,2 C2 A,2 | !p! D6', bar=37, gain=-6)
    p.part('harp', '''!mp! G,,D, G,_B, DG | F,,C, F,A, CF | _E,_B, G_B G_B, | D,A, DF AF | G,,D, _B,D G_B | _E,_B, G_B _eg | F,,C, A,C FA | D,A, FA df |
        !mf! _B,,F, DF _Bd | _E,_B, G_B df | F,C Ac fa | A,,F, CF Ac | G,,D, G,_B, DG | F,,C, F,A, CF | z6 | !p! G,,D, G,_B, D2''', bar=37, ring='bar', gain=-3.5)
    p.part('harp', '!mp! _E,G, F,A, D,A,', bar=51, gain=-3.5)
    p.part('cello', '!mp! uG,,6 | F,,6 | u_E,,6 | D,,6 | uG,,6 | _E,,6 | uF,,6 | D,,4 F,,2 | !mf! u_B,,6 | _E,,6 | uF,,6 | A,,6 | uG,,6 | F,,6 | u_E,,2 F,,2 D,,2 | !p! G,,6', bar=37, gain=-1.5)
    p.part('drum', f'''!pp! C4 E2 | {line(*["C4 E2"] * 7)} | !p! {line(*["C4 DE"] * 7)} | !pp! C6''', bar=37, gain=3)
    # Down again, a step at a time, to the first two notes: A, D. That is Calum
    p.part('violins', '!p! uA4 F2 | !pp! E4 z2', bar=53, gain=-6)
    p.part('celli', '!pp! uC6 | G,6 | !ppp! uA,6- | A,6 | uA,6- | A,6', bar=53, gain=-7)
    p.part('cello', '!pp! uF,,6 | E,,6 | !ppp! uD,,6- | D,,6 | uD,,6- | D,,6', bar=53, gain=-6)
    p.part('harp', '!p! z2 A,C F2 | z2 G,C D2 | z6 | z6 | z6 | [D,A,]6', bar=53, ring='bar', gain=-6)
    p.part('fiddle', '!p! z4 A,2 | !pp! {E}D6- | D4 z2', bar=54, gain=2)
    p.part('chime', '!pp! z A c d3', bar=56, octave=1, ring=6, gain=-3)
    p.sheet = [('The air, by a fiddle', 5, line(*FIDDLED[:15], 'D4 z2')), ('The answer, by a whistle', 21, answer(1, 8)), ('Both at once, sounding a fourth higher', 37, tune, answer(1, 16))]
    return p


# ---------------------------------------------------------------- the van

JIG_A = ['D/D/D D DEF', '{A}G2F E2D', 'DCD A,2D', 'C2E G2E', 'D2D DEF', '{c}A2G F2D', 'EFD C2E', 'D3 D2A,']
JIG_B = ['{G}A2A A2c', '{d}cdc A2G', '{A}G2A GEC', 'E2F G2E', '{c}A2G F2D', 'EGE C2E', 'D2E C2A,', 'D3 D2G']
SLOW_ANSWER = ['A3 G3', 'E3 G3', 'F3 D3', 'E3 F3', 'A3 c3', 'd3 A3', 'G3 E3', 'D6']
STRUM = {'Dm': 'D,A,D FDA,', 'D5': 'D,A,D A,DA,', 'C': 'G,CE GEC', 'F': 'A,CF AFC', 'Bb': 'F,_B,D FD_B,', 'Am': 'E,A,C ECA,', 'Bb C': 'F,_B,D E,G,C'}
DEEP = {'Dm': 'D,,2D, A,,2D,', 'D5': 'D,,3 A,,2z', 'C': 'C,2G,, C,2E,', 'F': 'F,,2C, F,2C,', 'Bb': '_B,,2F,, _B,,2D,', 'Am': 'A,,2E,, A,,2C,', 'Bb C': '_B,,2_B,, C,2C,', 'Dm Am': 'D,2D, A,,2A,,'}
VAMP = {'Dm': 'D,2[A,DF] A,,2[A,DF]', 'C': 'C,2[G,CE] G,,2[G,CE]', 'F': 'F,,2[A,CF] C,2[A,CF]', 'Bb': '_B,,2[_B,DF] F,,2[_B,DF]', 'Bb C': '_B,,2[_B,DF] C,2[G,CE]'}
PLAIN_A, PLAIN_B = 'Dm C Dm C Dm Dm C Dm'.split(), 'Dm F C C Dm C Dm Dm'.split()
RICH_A, RICH_B = 'Dm C Bb C Dm Bb C Dm'.split(), 'F Bb C C Dm C'.split() + ['Bb C', 'Dm']
by = lambda book, chords: line(*(book.get(c) or book[c.split()[0]] for c in chords))


def round_():
    q = 150
    p = Suite('round', q, [8, 8, 8, 8, 8, 8, 8, 8, 8, (4, 0, (q, 108)), (4, 0.7, 104), (2, 0, (118, q)), 8, 8, (4, 0, (q, 140))], rubato=0.012, tail=3, pulse=1.5, lilt=(0, 0.55, 1.03))
    p.manner = (1, 0.9, 0.45)
    a, a2 = line(*JIG_A), line(*JIG_A[:7], 'D3 D2G')
    b, b2 = line(*JIG_B), line(*JIG_B[:7], 'D3 D2A,')
    tick, turn = 'CzE DzE', 'CzE DEE'
    beat = line(tick, tick, tick, turn)
    # The engine turns over, the wheels find the road
    p.part('drum', f'!pp! {beat} | !p! {beat}', gain=0)
    p.part('dulcimer', f'!p! {line("D,A,D A,DA,", "D,A,D A,DA,", "D,A,C A,CA,", "D,A,D A,DA,")} | !mp! {line("D,A,D A,DA,", "D,A,E A,EA,", "D,A,F A,EA,", "D,A,D A,DA,")}', ring=1.6, gain=-5)
    p.part('pizz', '!p! D,,6 | z6 | D,,6 | z3 A,,3', bar=5, ring=1.5, gain=-3)
    # Once with a fiddle
    p.part('fiddle', f'!mf! {a} | {a2} | {b} | {b2}', bar=9, gain=-2)
    p.part('drum', f'!mp! {line(*[beat] * 8)}', bar=9, gain=-1)
    p.part('dulcimer', f'!mp! {by(STRUM, PLAIN_A)} | {by(STRUM, PLAIN_A)} | {by(STRUM, PLAIN_B)} | {by(STRUM, PLAIN_B)}', bar=9, ring=1.4, gain=-9)
    p.part('pizz', f'!mp! {by(DEEP, PLAIN_A)} | {by(DEEP, PLAIN_A)} | {by(DEEP, PLAIN_B)} | {by(DEEP, PLAIN_B)}', bar=9, ring=1, gain=-3)
    p.part('reed#low', '!p! uD6- | D6 | uE6- | E6 | uD6 | E6 | uD3 C3 | D6 | uA,6 | C6- | uC6- | C6 | uA,6 | C6 | u_B,3 C3 | A,6', bar=25, gain=-8)
    p.part('reed#high', '!p! uA6- | A6 | uG6- | G6 | uA6 | G6 | uF3 E3 | A6 | uF6- | F6 | uG6- | G6 | uF6 | E6 | uF3 E3 | D6', bar=25, gain=-8)
    # Once with a mouth organ, and the answer under it, at a quarter of the speed. The chords have seen more of the island
    p.part('reed', f'!mf! {a}', bar=41, gain=-1)
    p.part('viola', f'!mp! {line(*SLOW_ANSWER)}', bar=41, gain=-6)
    p.part('fiddle', f'!mf! {a2} | !mp! {b} | !mf! {b2}', bar=49, gain=-3)
    p.part('violas', f'!mp! {line(*SLOW_ANSWER)}', bar=49, gain=-6)
    p.part('whistle', f'!mp! {b} | {b2}', bar=57, octave=1, gain=-10)
    p.part('celli', '!p! uA,6 | G,6 | uF,6 | E,3 G,3 | uF,6 | D,3 F,3 | uE,6 | D,6 | uA,6 | G,6 | uF,6 | E,3 G,3 | uF,6 | D,3 F,3 | uE,6 | D,6', bar=41, gain=-7)
    p.part('celli', '!mp! uA,6 | _B,6 | uC6 | G,6 | uA,6 | G,6 | uF,3 E,3 | D,6 | uA,6 | _B,6 | uC6 | G,6 | uA,6 | G,6 | uF,3 E,3 | D,6', bar=57, gain=-6)
    p.part('violas', '!mp! uC6 | F6 | uE6 | C6 | uD6 | E6 | uD3 C3 | A,6', bar=65, gain=-7)
    p.part('piano', f'!mp! {by(VAMP, RICH_A)} | {by(VAMP, RICH_A)} | {by(VAMP, RICH_B)} | {by(VAMP, RICH_B)}', bar=41, gain=-10)
    p.part('pizz', f'!mp! {by(DEEP, RICH_A)} | {by(DEEP, RICH_A)} | {by(DEEP, RICH_B)} | {by(DEEP, RICH_B)}', bar=41, ring=1, gain=-3)
    p.part('dulcimer', f'!mp! {by(STRUM, RICH_A)} | {by(STRUM, RICH_B)} | {by(STRUM, RICH_B)}', bar=49, ring=1.4, gain=-9)
    p.part('drum', f'!mp! {line(*[beat] * 8)}', bar=41, gain=-1)
    # A passing place. A sheep has it
    p.part('drum', '!p! C2z z3 | z6 | C2z z3', bar=73, gain=0)
    p.part('harp', '!mp! D2D DEF | G2F E2D | !p! DCD A,2z | C6', bar=73, ring=3, gain=-2)
    p.part('pizz', '!p! D,,6 | C,6 | D,,6 | A,,6 | z6 | !p! A,,2z D,3 | z6 | z3 D,3', bar=73, ring=3, gain=1)
    p.part('kalimba', '!p! z6 | z6 | z2 D C3', bar=77, ring=4, gain=-2)
    # It gets up. Everybody, a fourth higher
    p.part('drum', f'!p! !to! {tick} | {turn} | !mf! {line(*[line(tick, turn)] * 8)} | {tick} | {turn} | {tick} | C3 z3', bar=81, gain=0)
    p.part('dulcimer', f'!p! !to! D,A,D A,DA, | D,A,D FGA | !mf! z6', bar=81, ring=1.4, gain=-6)
    p.part('fiddle', '!mp! z6 | !to! D2E FGA | !mf! z6', bar=81, gain=-3)
    last = line(a2, b2, *JIG_B[6:8], JIG_B[6], 'D3 z3')
    p.part('fiddle', f'!mf! {last}', bar=83, key=5, gain=-2)
    p.part('reed', f'!mp! {last}', bar=83, key=5, gain=-8)
    p.part('whistle', f'!mp! {last}', bar=83, key=5, gain=-7)
    p.part('violas', f'!mp! {line(*SLOW_ANSWER)} | uC6 | F6 | uE6 | C6 | uD6 | E6 | uD3 C3 | A,6 | uD3 C3 | A,6 | uD3 C3 | A,3 z3', bar=83, key=5, gain=-5)
    p.part('celli', '!mp! uA,6 | G,6 | uF,6 | E,3 G,3 | uF,6 | D,3 F,3 | uE,6 | D,6 | uA,6 | _B,6 | uC6 | G,6 | uA,6 | G,6 | uF,3 E,3 | D,6 | uF,3 E,3 | D,6 | uF,3 E,3 | D,3 z3', bar=83, key=5, gain=-5)
    chords = RICH_A + RICH_B + ['Bb C', 'Dm', 'Bb C']
    p.part('piano', f'!mp! {by(VAMP, chords)} | [D,A,D]3 z3', bar=83, key=5, gain=-9)
    p.part('pizz', f'!mf! {by(DEEP, chords)} | D,,3 z3', bar=83, key=5, ring=1, gain=-5)
    p.part('dulcimer', f'!mp! {by(STRUM, chords)} | [D,A,D]3 z3', bar=83, key=5, ring=1.4, gain=-8)
    p.sheet = [('The air, going', [9, 17], line(*JIG_A)), ('Its second half', [25, 33, 57, 65, 91], line(*JIG_B)), ('The answer goes under it, slowly', [41, 49, 83], line(*JIG_A), line(*SLOW_ANSWER))]
    return p


# ---------------------------------------------------------------- nine graves

PSALM = [  # each line: what the precentor gives out, then what is sung: (note, beats)
    ('A,DDF EDC2', [('A,', 1), ('D', 2), ('F', 1), ('G', 2), ('E', 1), ('D', 1), ('C', 2)]),
    ('DFGA GECA,', [('D', 1), ('F', 1), ('A', 3), ('G', 1), ('E', 1), ('C', 1), ('A,', 2)]),
    ('AAcd cAG2', [('A', 1), ('c', 1), ('d', 3), ('c', 1), ('A', 1), ('G', 3)]),
    ('AAGF EDC2', [('A', 1), ('G', 1), ('F', 2), ('E', 1), ('D', 1), ('C', 1), ('A,', 1), ('D', 4)]),
]
GAPPED = [m for o in range(3, 8) for m in (12 * o, 12 * o + 2, 12 * o + 5, 12 * o + 7, 12 * o + 9)]  # C D F G A


def salm():
    # Four lines, one bar given out and three sung
    p = Suite('salm', 46, [(4, 0, 46), (1, 0, 60), (3, 0, 48), (1, 0, 60), (3, 0, 48), (1, 0, 60), (3, 0, 47), (1, 0, 58), (3, 0.6, 45), (5, 0, 46)], rubato=0.05, tail=5, bar=4, lead=1.2)
    rng = np.random.default_rng(1884)
    above = lambda m: next(g for g in GAPPED if g > m)
    below = lambda m: next(g for g in reversed(GAPPED) if g < m)

    def follow(who, lines, lag, octave=0, gain=0.0, loose=0.07, free=0.6):
        """One of the congregation: the same line, in their own time, with their own turns."""
        p.gains[who] = gain
        mine = p.notes.setdefault(who, [])
        for i in lines:
            at, late = (5 + 4 * i) * 4, 0.0
            notes = PSALM[i][1]
            strong = (0.42, 0.52, 0.72, 0.6)[i]
            for k, (name, beats) in enumerate(notes):
                m = midi(name)
                after = midi(notes[k + 1][0]) if k + 1 < len(notes) else m
                late = 0.55 * late + rng.normal(0, loose)
                start = at + max(0, lag + late if k else lag * 0.6 + abs(late))
                # A turn at the end of the note, or a step on the way to the next one
                parts, dice = [(m, 1.0)], rng.random()
                if k + 1 < len(notes) and dice < free:
                    toward = above(m) if after > m else below(m)
                    if beats >= 2 and dice < free * 0.6:
                        parts = [(m, 0.5), (above(m), 0.11), (m, 0.16), (toward if toward != after else below(m) if after > m else above(m), 0.23)]
                    elif toward != after:
                        parts = [(m, 0.62), (toward, 0.38)]
                    else:
                        parts = [(m, 0.7), (above(m) if after < m else below(m), 0.3)]
                end = at + beats + (lag + rng.normal(0, 0.05) if k + 1 < len(notes) else 1.5 + lag if i < 3 else lag * 0.5)  # the last note hangs until the next line is given out
                u = (k + 0.5) / len(notes)
                vel = float(np.clip(strong + 0.09 * np.sin(np.pi * u) - 0.06 * u + rng.normal(0, 0.025), 0.15, 0.9))
                if rng.random() < 0.4 and k:
                    t = p.time(start)
                    mine.append(dict(t=t - 0.02, dur=0.07, pitch=above(m) + 12 * octave, vel=vel * 0.85, new=False, written=t, grace=True))
                    start += 0.05 * 46 / 60
                for q, share in parts:
                    a, b = p.time(start), p.time(start + share * (end - start))
                    mine.append(dict(t=a, dur=max(0.1, b - a), pitch=q + 12 * octave, vel=vel, new=k == 0 and q == m and start < at + 1, written=a))
                    start += share * (end - start)
                at += beats
        # Nobody overlaps with themselves
        mine.sort(key=lambda n: n['t'])
        for a, b in zip(mine, mine[1:]):
            if a['t'] + a['dur'] > b['t'] or b['t'] - a['t'] - a['dur'] < 0.12:
                a['dur'] = max(0.05, b['t'] - a['t'])

    # The precentor, who starts while the last line is still in the air
    for i, (given, _) in enumerate(PSALM):
        p.part('cello', f'{("!mp!", "!mp!", "!mf!", "!mp!")[i]} {given}', bar=5 + 4 * i, octave=-1, gain=1, lean=-0.8 if i else 0)
    follow('violas', (0, 1, 2, 3), 0.05, gain=-2, free=0.45)
    follow('celli', (0, 1, 2, 3), 0.22, octave=-1, gain=-1.5, free=0.4)
    follow('viola', (0, 1, 2, 3), 0.32, gain=-4, loose=0.1, free=0.75)
    follow('fiddle', (0, 1, 2, 3), 0.15, gain=-6, loose=0.1, free=0.85)
    follow('reed', (0, 1, 2, 3), 0.42, gain=-9, loose=0.09, free=0.7)
    follow('horn', (1, 2, 3), 0.28, octave=-1, gain=-7, free=0.3)
    follow('viola#2', (1, 2, 3), 0.5, gain=-7, loose=0.12, free=0.8)
    follow('reed#2', (1, 2, 3), 0.18, octave=-1, gain=-10, loose=0.1, free=0.6)
    follow('fiddle#2', (2, 3), 0.38, octave=1, gain=-11, loose=0.1, free=0.8)
    follow('violins', (2, 3), 0.1, octave=1, gain=-7, free=0.4)
    follow('whistle', (2, 3), 0.55, octave=1, gain=-13, loose=0.1, free=0.8)
    # No chords in a psalm. Only here, once, on the last line, when the ship has a name
    for k, voice in enumerate(('!mp! u_B,,8 | C,4 A,,4 | D,8- | !pp! D,8', '!mp! uF,8 | G,4 E,4 | A,8- | !pp! A,8', '!mp! uD8 | E4 C4 | uD8- | !pp! D8')):
        p.part(f'organ#{k}', voice, bar=18, gain=-6)
    p.part('cello#deep', f'!ppp! {line("D,,8-", "D,,8", "uD,,8-", "D,,8")} | {line(*["z8"] * 13)} | !p! u_B,,8 | C,4 A,,4 | uD,,8- | !pp! D,,8 | !ppp! uD,,8- | D,,8', gain=-5)
    # Nine
    for bar, vel in ((1, 'pp'), (3, 'pp'), (5, 'pp'), (9, 'pp'), (13, 'p'), (17, 'p'), (21, 'pp'), (22, 'pp'), (23, 'ppp')):
        p.part('chime', f'!{vel}! D8', bar=bar, ring=8, gain=4)
    p.part('cello', '!p! z4 A,,4 | D,8', bar=23, gain=0)
    p.sheet = [('The line, as it is given out, then sung', 5, ' | '.join(f'{g} | {s}' for g, s in zip(
        [g for g, _ in PSALM], ['A,2 D4 F2 | G4 E2 D2 | C4 z4', 'D2 F2 A4- | A2 G2 E2 C2 | A,4 z4', 'A2 c2 d4- | d2 c2 A2 G2- | G4 z4', 'A2 G2 F4 | E2 D2 C2 A,2 | D8'])))]
    p.more = 1.5
    return p


# ---------------------------------------------------------------- night, in the back of the van

def asleep():
    p = Suite('asleep', 50, [(4, 0.2, 52), (4, 0.1), (4, 0.15), (4, 0.1), (4, 0.2), (2, 0.1), (4, 0, 48), (4, 0.4, 48), (4, 0.5, 46), (4, 0.6, (45, 38)), (3, 0, 40)], rubato=0.07, tail=4, pickup=1)
    # Something on the shelf ticks, the lamp goes round
    p.part('harp', '!pp! F,2 C4 | _B,,2 F,4 | F,2 C2 G2 | _B,,2 F,2 D2', ring=4, gain=-3)
    p.part('chime', '!pp! z A c d3 | z6 | z A c d3', octave=1, ring=6, gain=-4)
    # The tune, and two bars later the tune
    p.part('kalimba', f'!p! {"z6 | " * 3} z4 {air(0, 8)[:-4]} z2', ring=3, gain=1)
    p.part('harp', f'!p! z4 A,2 | {air(1, 8)}', bar=6, octave=1, ring=3, gain=-6)
    p.part('piano', f'!p! z4 F G | {air(9, 15)} | D6', bar=12, octave=1, ring=1, gain=0)
    p.part('whistle', f'!pp! {air(9, 15)} | D4 z2', bar=15, gain=-12)
    p.part('piano', '''!pp! [_B,,F,]2 D4 | [A,,F,]2 C4 | [_B,,F,]2 D4 | [F,,C,]2 A,4 | [_B,,F,]2 D4 | [F,,C,]2 A,2 C2 | [D,A,]2 C4 | [F,,C,]2 A,4 |
        [F,,C,]2 A,2 C2 | [D,A,]2 C4 | [C,G,]2 C4 | [E,,C,]2 G,4 | [F,,C,]2 A,4 | [E,,C,]2 G,4 | [G,,D,]2 _B,2 [A,,F,]2 | [_B,,F,]2 D4 | [G,,D,]2 G,2 [A,,F,]2 | [_B,,F,]6''', bar=5, ring='bar', gain=-5)
    # Breathing: in for a bar, out for a bar
    breath = line('uF,6-', 'F,6', 'uF,6-', 'F,6')
    p.part('celli', f'!ppp! {breath} | {breath} | {line("uF,6-", "F,6", "uG,6-", "G,6", "uA,6", "G,6", "uF,6-", "F,6", "uF,6-", "F,6")}', bar=5, gain=-14)
    p.part('violas', f'!ppp! {rest(8)} | uC6- | C6 | uC6- | C6 | uC6- | C6 | uD4 C2 | D6 | uD4 C2 | D6', bar=5, gain=-15)
    # Far off, over the water, the other tune
    p.part('flute', f'!p! {answer(0, 7)} | f4 z2', bar=22, gain=-17)
    p.part('glass', f"!pp! {line(*["uc'6-", "c'6"] * 4)}", bar=23, gain=-26)
    p.part('kalimba', '!pp! C2 F2 A2 | C2 E2 G2 | D2 F2 A2 | C2 E2 G2 | D2 F2 A2 | D2 F2 _B2 | C2 E2 G2 | C2 F2 z2', bar=23, ring='bar', gain=-2)
    p.part('celli', '!pp! uF,6 | E,6 | uD,6 | C,6 | u_B,,6 | G,,6 | uC,6 | F,,6', bar=23, gain=-12)
    p.part('violas', '!pp! uA,6 | G,6 | uF,6 | G,6 | uF,4 A,2 | _B,6 | uG,4 _B,2 | A,6', bar=23, gain=-14)
    # It comes back with holes in it
    p.part('piano', f'!p! z4 A,2 | {line("D3 E F2", "E/G7/2 F2", "D4 A,2", "C6")} | !pp! {line("z4 F2", "E/G7/2 z2", "z2 E C A,2", "z6")}', bar=30, octave=1, ring=4, gain=1)
    p.part('piano', '!pp! [_B,,F,]6 | [A,,F,]6 | [G,,D,]6 | [F,,C,]6 | !ppp! [_B,,F,]6 | [C,G,]6 | [G,,D,]4 [A,,E,]2', bar=31, ring='bar', gain=-4)
    p.part('celli', '!ppp! uF,6- | F,6 | uD,6 | C,6 | uD,6 | C,6 | uD,4 E,2-| E,6 | uE,6', bar=31, gain=-14)
    p.part('chime', '!ppp! z A c d3', bar=39, octave=1, ring=6, gain=-3)
    p.sheet = [('The air, and two bars later the air', 5, air(1, 16), f'z6 | z4 A,2 | {air(1, 14)}'), ('The answer, over the water', 23, answer(1, 7) + ' | f6'), ('With holes in it', 31, line('D3 E F2', 'E/G7/2 F2', 'D4 A,2', 'C6', 'z4 F2', 'E/G7/2 z2', 'z2 E C A,2', 'z6'))]
    return p


# ---------------------------------------------------------------- the waiting room, everybody in out of the rain

SNAP = ['D>E F<A E<G F>E', 'D>C D<A, C2 C>A,', 'D>E F<A G<A G>F', 'E>F D<C D2 D2', 'A<c A>F c<d c>A', 'G>A F<E G2 G>E', 'A>G F<D E<G F>E', 'D>E C<A, D2 D2']
REEL = ['D2FD EGFE', 'DCDA, C2A,C', 'D2FD GAGF', 'EFDC D2DC', 'A2cA d2cA', 'GAFE GECE', 'A2GF EGFE', 'DECA, D2D2']
HALVES = ['Dm C', 'Dm Am', 'Dm F', 'C Dm', 'F Dm', 'C C', 'Dm C', 'Am Dm']  # two chords a bar
OOM = {'Dm': 'D,2[A,DF]2', 'C': 'C,2[G,CE]2', 'F': 'F,,2[A,CF]2', 'Am': 'A,,2[A,CE]2', 'Bb': '_B,,2[_B,DF]2'}
LOW = {'Dm': 'D,,2A,,2', 'C': 'C,2G,,2', 'F': 'F,,2C,2', 'Am': 'A,,2E,,2', 'Bb': '_B,,2F,,2'}
RUN = {'Dm': 'D,A,DA,', 'C': 'E,G,CG,', 'F': 'F,CFC', 'Am': 'E,A,CA,', 'Bb': 'F,_B,D_B,'}
PAIR = {'Dm': ('D4', 'A4'), 'C': ('E4', 'G4'), 'F': ('F4', 'A4'), 'Am': ('E4', 'A4'), 'Bb': ('F4', '_B4')}
two = lambda book, bars: line(*(' '.join(book[c] for c in b.split()) for b in bars))


def waiting():
    r = 204
    p = Suite('waiting', 112, [(2, 0, 112), (8, 0), (8, 0), (8, 0.35), (1, 0, r), (8, 0, r), (8, 0, r), (8, 0, r), (8, 0.5, (r, r + 4)), (2, 0, 92), (1, 0, 92)], rubato=0.015, tail=2.5, bar=4)
    p.manner = (1, 0.85, 0.55)
    snap, reel = line(*SNAP), line(*REEL[:4], *REEL[:3], 'EFDC D2D2', *REEL[4:8], *REEL[4:8])
    foot = 'E2z2 E2z2'
    p.part('drum', f'!p! {line(*[foot] * 10)}', gain=1)
    p.part('piano', f'!p! {two(OOM, ["Dm C", "Dm C"])} | {two(OOM, HALVES)}', gain=-5)
    # Iain has a mouth organ
    p.part('reed', f'!mp! {snap}', bar=3, gain=-1)
    # Somebody has a fiddle, of course
    p.part('fiddle', f'!mf! {snap}', bar=11, gain=-1.5)
    p.part('piano', f'!mp! {two(OOM, HALVES)}', bar=11, gain=-6)
    p.part('drum', f'!p! {line(*["C2zE D2zE"] * 8)}', bar=11, gain=0)
    p.part('pizz', f'!mp! {two(LOW, HALVES)}', bar=11, ring=1.2, gain=-2)
    for k in (0, 1):
        p.part(f'reed#{k}', '!p! ' + line(*(' '.join(('u' if i % 2 == 0 and not j else '') + PAIR[c][k] for j, c in enumerate(b.split())) for i, b in enumerate(HALVES))), bar=11, gain=-12)
    # Una and Effie listen: the harp, the answer on a viola
    p.part('harp', f'!mp! {snap}', bar=19, octave=0, ring=1.5, gain=-2)
    p.part('harp', '!p! [D,A,]4 [C,G,]4 | [D,A,]4 [A,,E,]4 | [D,A,]4 [F,,C,]4 | [C,G,]4 [D,A,]4 | [F,,C,]4 [D,A,]4 | [C,G,]8 | [D,A,]4 [C,G,]4 | [A,,E,]4 [D,A,]4', bar=19, ring=3, gain=-4)
    p.part('viola', '!mp! uA3 G E2 G2 | F2 D2 E4 | uA2 c2 d2 A2 | G2 E2 F4 | uc4 d2 A2 | G4 E2 G2 | uF2 A2 G4 | E4 F2 A2', bar=19, gain=-5)
    p.part('pizz', '!p! D,,4 C,4 | D,,4 A,,4 | D,,4 F,,4 | C,4 D,4 | F,,4 D,,4 | C,8 | D,,4 C,4 | A,,4 D,,4', bar=19, ring=2, gain=-6)
    p.part('drum', f'!pp! {line(*["E4 E4"] * 6)} | !to! E2E2 E2E2 | !mf! E2E2 D2D2', bar=19, gain=1)
    # Four stamps
    p.part('drum', '!mf! C2C2 C2C2', bar=27, gain=-2)
    p.part('fiddle', '!mf! z6 A,C', bar=27, gain=-2)
    p.part('fiddle', f'!mf! {reel} | !f! {reel} | D2 z6', bar=28, gain=-1)
    p.part('drum', f'!mp! {line(*["C2zE D2EE", "C2zE DEDE"] * 8)} | !mf! {line(*["C2EE D2EE", "C2EE DEDE"] * 8)} | C2z6', bar=28, gain=-2)
    aabb = HALVES[:4] * 2 + HALVES[4:] * 2
    warm = ['Bb C', 'Dm Am', 'Bb F', 'C Dm'] + HALVES[:4] + ['F Bb', 'C C', 'Bb C', 'Am Dm'] + HALVES[4:]
    p.part('piano', f'!mp! {two(OOM, aabb)} | !mf! {two(OOM, warm)} | [D,A,D]2 z6', bar=28, gain=-6.5)
    p.part('pizz', f'!mp! {two(LOW, aabb)} | !mf! {two(LOW, warm)} | D,,2 z6', bar=28, ring=0.8, gain=-3)
    p.part('dulcimer', f'!mp! {two(RUN, HALVES[4:] * 2)} | {two(RUN, warm)} | [D,A,D]2 z6', bar=36, ring=1, gain=-10)
    p.part('whistle', f'!mp! {reel} | D2 z6', bar=44, octave=1, gain=-10)
    p.part('reed', f'!mp! {reel} | D2 z6', bar=44, gain=-8)
    p.part('viola', '!mp! uA4 G4 | F4 E4 | uA4 c4 | G4 F4 | uA4 G4 | F4 E4 | uA4 c4 | G4 F4 | uc4 d4 | G4 E4 | uF4 G4 | E4 F4 | uc4 d4 | G4 E4 | uF4 G4 | E4 F4 | D2 z6', bar=44, gain=-6)
    # One more, says Iain. He stops before the last note
    p.part('reed', '!mp! z4 A>G F>E | z8', bar=61, gain=1)
    p.sheet = [('The air, a strathspey', [3, 11, 19], line(*SNAP)), ('The air, a reel', [28, 32, 44, 48], line(*REEL[:4])), ('Its second half', [36, 40, 52, 56], line(*REEL[4:])), ('Iain, on his own', 61, 'z4 A>G F>E | z8')]
    return p


# ---------------------------------------------------------------- the first of April

# The air by half beats, what is left of it when you take the ornaments off
BONES = ['D D D E F F', 'E G G G F E', 'D D C D A, A,', 'C C C C A, A,', 'D D D E F F', 'G A A A G F', 'E E F D C C', 'A, A, A, A, F G',
         'A A A c A A', 'c d d d c A', 'G G G A F E', 'G G G G E F', 'A A A G F F', 'E G G G F E', 'D D E C A, A,', 'D D D D D D']


def siubhal(bars, under):
    """Siubhal: every note of the air alternates with one that stays."""
    return line(*(''.join(f'{n}/{u}/' for n in b.split()) for b, u in zip(bars, under.split())))


def crunluath(bars, under, over):
    """The crown: every half beat of the air is three notes, itself, one under and one over."""
    return line(*(''.join(f'{n}/3{u}/3{o}/3' for n in b.split()) for b, u, o in zip(bars, under.split(), over.split())))


def leaving():
    p = Suite('leaving', 60, [(2, 0.5, 50), (4, 0, 56), (4, 0.5, 57), (4, 0, 62), (4, 0.1, 62), (4, 0, 63), (4, 0.1, (63, 65)), (4, 0, 66), (4, 0, 66), (4, 0, 67), (3, 0, 66), (3, 1.9, (66, 58)),
                              (4, 0.7, 52), (3, 0.3, 52), (4, 0, (50, 44)), (3, 0, 44)], rubato=0.06, tail=5, pickup=1)
    # The note you slept through
    p.part('piano', '!p! [D,,A,,D]6', ring=6, gain=4)
    p.part('piano', '!p! z4 d f', bar=2, gain=5)
    p.part('piano', f'!mp! {answer(1, 7)} | f4 z2', bar=3, gain=5)
    p.part('piano', '!p! F,2 C4 | E,2 C4 | D,2 A,4 | C,2 G,4 | _B,,2 F,2 D2 | G,,2 D,2 _B,2 | C,2 G,2 _B,2 | F,2 C4', bar=3, ring='bar', gain=2)
    p.part('viola', '!pp! z4 F2 | uF4 A2 | _B4 A F | uE4 G2 | F4 A,2', bar=6, gain=-3)
    p.part('celli', '!pp! u_B,,6 | G,,6 | uC,6 | F,,6', bar=7, gain=-5)
    # Siubhal. The harp walks, the whistle only has the bones
    p.part('harp', '!mp! ' + siubhal(BONES[:8], 'A, C A, A, A, D G, E,'), bar=11, ring=0.6, gain=-1)
    p.part('whistle', '!p! d6 | g4 f2 | d6 | c4 A2 | d4 f2 | a6 | e4 c2 | A6', bar=11, gain=-6)
    p.part('cello', '!p! uD,6 | C,6 | u_B,,6 | A,,6 | uD,6 | _B,,6 | uC,6 | A,,6', bar=11, gain=-4)
    p.part('celli', '!pp! uF,6 | G,6 | uF,6 | E,6 | uF,6- | F,6 | uE,6- | E,6', bar=11, gain=-7)
    p.part('harp', '!mp! ' + siubhal(BONES[8:], 'C F E C D C D A,'), bar=19, ring=0.6, gain=-2)
    p.part('fiddle', f'!mp! z4 F G | {line(*FIDDLED[8:15])} | D4 z2', bar=18, gain=-0.5)
    p.part('piano', '!p! F,,2 C,2 A,2 | _B,,2 F,2 D2 | C,2 G,2 C2 | E,2 G,2 C2 | D,2 A,2 D2 | C,2 G,2 C2 | z6 | D,2 A,2 D2', bar=19, ring='bar', gain=-6)
    p.part('piano', '!p! [_B,,F,]2 [C,G,]2 [A,,E,]2', bar=25, gain=-6)
    p.part('cello', '!p! uF,,6 | _B,,6 | uC,6 | E,,6 | uD,,6 | C,6 | u_B,,2 C,2 A,,2 | D,6', bar=19, gain=-3.5)
    p.part('celli', '!p! uA,6 | F,6 | uG,6- | G,6 | uF,6 | G,6 | uF,2 G,2 E,2 | F,4 !mp! uD, F,', bar=19, gain=-6)
    p.part('violas', '!p! uC6 | D6 | uC6- | C6 | uA,6 | C6 | uD2 C2- C2 | A,6', bar=19, gain=-8)
    # Crunluath. Both tunes, all the hands there are
    first, then = BONES[:8], BONES[8:15] + ['D D D D D D']
    p.part('harp', '!mp! !to! ' + crunluath(first, 'A, C F, A, A, D G, E,', 'A c A E A d G A') + ' | !mf! ' + crunluath(then, 'C F E C D C D F', 'f f c c d c A A'), bar=27, ring=0.5, gain=-4)
    p.part('dulcimer', '!p! !to! ' + siubhal(first, 'A, C A, A, A, D G, E,') + ' | !mp! ' + siubhal(then, 'C F E C D C D A,'), bar=27, ring=0.5, gain=-10)
    p.part('violins', f'!mp! z4 A,2 | !to! {air(1, 7)} | A,4 F G | !f! {air(9, 15)} | D6-', bar=26, octave=1, gain=-0.5)
    p.part('fiddle', f'!mp! {air(1, 7)} | A,4 F G | !mf! {air(9, 15)} | D6-', bar=27, gain=-6)
    p.part('celli', f'!mp! {answer(1, 8)} | !mf! {answer(9, 15)} | f6', bar=27, octave=-2, gain=-3)
    p.part('horn', f'!mp! {answer(9, 12)} | !mf! {answer(13, 15)} | f6', bar=35, octave=-2, gain=-3)
    p.part('violas', '!mp! uF6 | E6 | uD6 | E6 | uF6 | D4 F2 | uG4 E2 | E4 G2 | !mf! uA4 F2 | F4 F2 | uE6 | E4 G2 | uF6 | E6 | uD2 E2 C2 | F6', bar=27, gain=-7)
    p.part('cello', '!mp! uD,6 | C,6 | u_B,,6 | A,,6 | uD,6 | _B,,6 | uC,6 | A,,6 | !mf! uF,,6 | _B,,6 | uC,6 | E,6 | uD,6 | C,6 | u_B,,2 C,2 A,,2 | _B,,6', bar=27, gain=-1.5)
    p.part('drum', f'!p! !to! {line(*["C2EE DE"] * 7)} | !mp! C2EE DD | {line(*["C2EE DE"] * 3)} | !mf! {line(*["C2EE DE"] * 3)} | C2D2 D2 | C2EE DE | !to! C2EE DE | !f! CDCD CC', bar=27, gain=1)
    # It should go home here. It goes to B flat, climbs, and stops
    p.part('violins', '!f! D4 E2 | G6-', bar=43, octave=1, gain=-3)
    p.part('fiddle', '!mf! D4 E2 | G6-', bar=43, octave=1, gain=-8)
    p.part('celli', '!f! uF2 D4 | uE2 G4', bar=43, octave=-1, gain=-2)
    p.part('horn', '!mf! uF2 D4 | uE2 G4', bar=43, octave=-1, gain=-5)
    p.part('violas', '!mf! uF6 | G6', bar=43, gain=-5)
    p.part('cello', '!f! u_B,,6 | C,6', bar=43, gain=-1)
    p.part('harp', '!mf! ' + crunluath(['D D F D E F', 'G E G c G E'], 'F C', '_B c'), bar=43, ring=0.5, gain=-4)
    for who, octave, gain, last in (('violins', 1, -3, 'A4 z2'), ('fiddle', 1, -8, 'A4 z2'), ('celli', -1, -2, 'E4 z2'), ('horn', -1, -5, 'E4 z2'), ('violas', 0, -5, 'c4 z2'), ('cello', 0, -1, 'A,,4 z2')):
        p.part(who, f'!f! {last}', bar=45, octave=octave, gain=gain)
    # The ground
    p.part('fiddle', f'!p! {line(*FIDDLED[8:12])}', bar=46, gain=4)
    p.part('cello', '!ppp! uD,,6- | D,,6 | uD,,6- | D,,6 | uD,,6- | D,,6 | uD,,6 | G,,6 | uD,,6- | D,,6 | uD,,6- | D,,6', bar=46, gain=-5)
    p.part('piano', f'!p! {air(13, 14)} | D2 E C A,2 | !mp! =B,4 A,2 | !p! D6', bar=50, lean=-0.012, gain=6)
    p.part('piano', '!pp! [D,,A,,]2 F,4 | C,2 G,4 | F,2 C,2 A,,2 | G,,2 D,4 | [D,,A,,]6', bar=50, ring='bar', gain=3)
    p.part('celli', '!pp! uA,6- | A,2 G,4 | uF,6 | G,6 | !ppp! uA,6- | A,6', bar=50, gain=-6)
    p.part('chime', '!pp! z A c d3', bar=55, octave=1, ring=6, gain=4)
    # The ferry, already out in the sound: Calum's two notes, very low
    p.part('horn', '!p! z4 A,,2 | D,6- | D,4 z2', bar=55, gain=-4)
    p.sheet = [('The answer, on the first morning', 3, answer(1, 7) + ' | f6'), ('Siubhal: every note alternates with one that stays', 11, siubhal(BONES[:8], 'A, C A, A, A, D G, E,')),
               ('Crunluath: every note is broken in three', 27, crunluath(first, 'A, C F, A, A, D G, E,', 'A c A E A d G A')), ('The ground', 46, f'{line(*FIDDLED[8:12])} | {air(13, 14)} | D2 E C A,2 | =B,4 A,2 | D6')]
    return p


SUITE = dict(ground=ground, round=round_, salm=salm, asleep=asleep, waiting=waiting, leaving=leaving)
LOUD = dict(ground=-19, round=-19, salm=-20, asleep=-21.5, waiting=-19, leaving=-19)


def make(name):
    p = SUITE[name]()
    x = band.tape(band.mix(p.perform(), more=getattr(p, 'more', 1)))
    x = fade_ends(ceiling(x * amp(LOUD[name] - band.lufs(x)), -1.5), 2)
    return p, x


if __name__ == '__main__':
    import soundfile as sf
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or SUITE:
        p, x = make(name)
        sf.write(out / f'{name}.wav', x, SR, subtype='PCM_24')
        print(f'{name:9s} {len(x) / SR:6.1f} s  {band.lufs(x):6.1f} LUFS  peak {db(np.abs(x).max()):5.1f}  {len(p.notes)} parts, {sum(map(len, p.notes.values()))} notes')
