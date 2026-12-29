"""Proofreads the long arrangements on paper: the notes that make the chord of each bar, bass first, and every semitone that two players hold against each other.

    uv run --with numpy --with scipy --with soundfile tools/sound/score_harmony.py [ground round ...]
"""
import bisect, collections, sys
from score_suite import SUITE

NAMES = 'C C# D Eb E F F# G Ab A Bb B'.split()
say = lambda m: f'{NAMES[m % 12]}{m // 12 - 1}'

for name in sys.argv[1:] or SUITE:
    p = SUITE[name]()
    notes = [n | dict(who=w) for w, v in p.notes.items() if not w.startswith('drum') for n in v if not n.get('grace')]
    bars = [p.time(b * p.bar) for b in range(int(p.beats[-1] / p.bar) + 1)]
    at = lambda t: bisect.bisect_right(bars, t + 0.02)
    names, weight = [], [collections.Counter() for _ in bars + [0, 0]]
    for n in notes:
        for b in range(max(1, at(n['t'])), min(len(bars), at(n['t'] + n['dur'] - 0.05)) + 1):
            a, z = bars[b - 1], bars[b] if b < len(bars) else bars[b - 1] + 3
            weight[b][n['pitch']] += max(0, min(z, n['t'] + n['dur']) - max(a, n['t'])) * n['vel']
    for b in range(1, len(bars)):
        w = collections.Counter()
        for q, v in weight[b].items():
            w[q % 12] += v
        top = max(w.values(), default=0)
        main = [q for q in w if w[q] > top * 0.3]
        low = min((q for q in weight[b] if q % 12 in main), default=None)
        if low is None:
            names.append('-')
            continue
        names.append(f'{NAMES[low % 12]}:' + '.'.join(NAMES[q] for q in sorted(main, key=lambda q: (q - low) % 12)))
    print(f'\n=== {name}')
    for i in range(0, len(names), 8):
        print(f'{i + 1:4d} ', '  '.join(names[i:i + 8]))
    rubs = collections.defaultdict(list)
    for i, a in enumerate(notes):
        for z in notes[i + 1:]:
            if a['who'] == z['who'] or abs(a['pitch'] - z['pitch']) not in (1, 13, 25):
                continue
            both = min(a['t'] + a['dur'], z['t'] + z['dur']) - max(a['t'], z['t'])
            if both > 0.3:
                rubs[at(max(a['t'], z['t']))].append(f"{a['who'].split('#')[0]} {say(a['pitch'])} / {z['who'].split('#')[0]} {say(z['pitch'])} {both:.1f}s")
    for b in sorted(rubs):
        print(f'  bar {b}: ' + '; '.join(sorted(set(rubs[b]))[:6]))
