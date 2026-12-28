# Listens to the finished files the way a machine can: does every loop join, does every take end in silence, is anything too loud or empty.
# uv run -q --with numpy --with scipy tools/sound/check.py
import glob, json, os, re, subprocess, sys
import numpy as np
from lib import EDGE, INDEX, OUT, SR, to_db

known = json.load(open(INDEX))
wrong, total = [], 0
for path in sorted(glob.glob(os.path.join(OUT, '**/*.m4a'), recursive=True)):
    name = os.path.relpath(path, OUT)[:-4]
    total += os.path.getsize(path)
    if name.startswith('music/'): continue  # score_check.py looks after those
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(pcm, 'f4').reshape(-1, 2).mean(1)
    say = lambda text: wrong.append(f'{name}: {text}')
    if np.abs(x).max() > 0.99: say('clips')
    if to_db(np.sqrt((x**2).mean())) < -48: say('nearly empty')
    if name in known['loops']:
        a, n = int(EDGE * SR), int(round(known['loops'][name] * SR))
        turn = np.concatenate([x[a : a + n], x[a : a + n]])  # as the game plays it, twice
        step = np.abs(np.diff(turn))
        join = step[n - 3 : n + 3].max()
        usual = np.sort(step[: n - 1])[int(0.999 * (n - 1))]
        level = lambda at: to_db(np.sqrt((turn[at - 2400 : at + 2400] ** 2).mean()))
        jump = abs(level(n - 2400) - level(n + 2400))
        swing = np.percentile([abs(level(i) - level(i + 4800)) for i in range(4800, n - 9600, 2400)], 95)
        if join > usual * 1.5: say(f'the loop clicks, {join / usual:.1f} times a usual step')
        if jump > max(swing * 1.6, 3): say(f'the loop jumps by {jump:.1f} dB, it moves by {swing:.1f} on its own')
    for i, (start, long) in enumerate(known['sprites'].get(name, [])):
        tail = x[int((start + long - 0.06) * SR) : int((start + long - 0.03) * SR)]
        if len(tail) and np.abs(tail).max() > 0.012: say(f'take {i} does not end in silence')
# Every name written in the code has a file
root = os.path.join(OUT, '..')
for path in glob.glob(os.path.join(root, 'audio/*.js')) + [os.path.join(root, 'systems/audio.js')]:
    for n in set(re.findall(r"'((?:beast|bird|paper|place|rain|sea|step|van|wind|music)/[\w-]+)(?:@\w+)?'", open(path).read())):
        if not os.path.exists(os.path.join(OUT, n + '.m4a')): wrong.append(f'{os.path.basename(path)} plays {n}, no such file')
missing = [n for kind in known.values() for n in kind if not os.path.exists(os.path.join(OUT, n + '.m4a'))]
wrong += [f'{n}: in index.json, no such file' for n in missing]
if total > 12e6: wrong.append(f'{total / 1e6:.2f} MB, over 12')
print('\n'.join(wrong) or 'all well', f'({total / 1e6:.2f} MB)')
sys.exit(bool(wrong))
