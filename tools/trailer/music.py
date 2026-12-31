"""The music of the film: "The ground" of score_suite.py, shortened note by note, so no tail is cut.

    SOUND_RAW=<samples> uv run --with numpy --with scipy --with soundfile tools/trailer/music.py <out.wav>

Prints when each bar starts: film.mjs cuts the pictures there.
"""
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parents[1] / 'sound'))
import numpy as np
import soundfile as sf
import score_band as band
from score import ceiling, fade_ends
from score_suite import ground
from score_band import SR, amp

# Bars of the ground that stay, last one not included. The drone and the fiddle alone, the last line of the strings, and down again.
KEEP = [(1, 9), (17, 21), (53, 58)]

p = ground()
notes, bars, now = {who: [] for who in p.notes}, [], p.lead
for first, end in KEEP:
    # A line begins one beat before its bar line
    a, b = max(0, (first - 1) * 3 - 1), (end - 1) * 3 - (end < 58)
    t0, t1 = p.time(a), p.time(b) if end < 58 else 1e9
    for who, part in p.notes.items():
        notes[who] += [{**n, 't': n['t'] - t0 + now, 'written': n['written'] - t0 + now} for n in part if t0 - 1e-6 <= n['written'] < t1 - 1e-6]
    bars += [(k, round(p.time((k - 1) * 3) - t0 + now, 3)) for k in range(first, end)]
    now += (p.end if end == 58 else t1) - t0
p.notes, p.end = {who: part for who, part in notes.items() if part}, now
print(json.dumps({'bars': bars, 'end': round(now, 2)}))
if len(sys.argv) > 1:
    x = band.tape(band.mix(p.perform(), more=getattr(p, 'more', 1)))
    x = fade_ends(ceiling(x * amp(-16 - band.lufs(x)), -1.5), 2)
    sf.write(sys.argv[1], x, SR, subtype='PCM_24')
    print(len(x) / SR, 's', round(band.lufs(x), 1), 'LUFS', [round(float(20 * np.log10(np.sqrt((x[i:i + 2 * SR] ** 2).mean()) + 1e-6)), 1) for i in range(0, len(x), 2 * SR)])
