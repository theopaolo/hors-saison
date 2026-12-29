"""Makes the listening page for the long arrangements in score_suite.py, before any of them goes into the game.

    uv run --with numpy --with scipy --with soundfile tools/sound/listen.py [<out folder>] [ground round ... | page]

Writes tools/ecoute/index.html, which opens by itself, from the dev server at /tools/ecoute/, or on GitHub Pages after a push to main (.github/workflows/ecoute.yml). For each piece: the music, the island under it
on a track of its own (the recordings of src/sound, so what you hear is what the game has), pictures from <out folder>/pictures
(stills of film/hors-saison.mp4, and shots of the game taken with window.hs),
and the tune in notation, set by abcjs from the same ABC the players read. With names, only those are rendered again. With the word page, none: only the text, the notation and the layout.
"""
import json, re, shutil, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
import soundfile as sf
import score_band as band
from score_band import SR, amp
from score_suite import SUITE, make

HERE = Path(__file__).parent
SOUND = HERE / '../../src/sound'
KNOWN = json.loads((SOUND / 'index.json').read_text())
EDGE = 6 * 1024 / 48000  # what lib.py writes on both sides of a loop

# when, what it does, where the idea comes from, sections (bar, name), pictures (bar, file), the island: (bar, recording, loudness, more)
# A recording ends at bar `to`. take: which one of a sprite. Loudness in LUFS, the music is at about -19
PAGES = {
    'ground': dict(
        title='The ground', when='Arriving, when the road first opens on the whole island',
        text='A fiddle plays the whole air over a drone, the way a piper would. The harp joins on the second line and the strings on the third. Then a whistle answers with a second tune, new to the score and written to fit against the first. The two are played together, a fourth higher, and it all comes down to Calum’s two notes, A and D.',
        source='A pibroch opens with its <a href="https://en.wikipedia.org/wiki/Pibroch">ùrlar</a>, the ground, a slow statement of the theme. The size of the band is close to <a href="https://laurence-chapman.squarespace.com/highland">A Highland Song</a>: a few strings, a harp, a piano.',
        marks=[(1, 'Drone'), (5, 'One fiddle'), (13, 'Strings'), (21, 'The answer'), (29, 'Strings take it'), (37, 'Both tunes at once'), (53, 'Two notes')],
        pictures=[(1, 'mist'), (21, 'cliffs'), (37, 'coast'), (53, 'mist')],
        island=[(1, 'wind/open', -40, {}), (1, 'sea/surf', -39, {}), (2, 'bird/curlew', -30, dict(take=0, pan=-0.5)), (21, 'bird/oyster', -36, dict(take=1, pan=0.6)), (30, 'bird/gull', -37, dict(take=2, pan=-0.6)), (56, 'bird/curlew', -32, dict(take=1, pan=0.4))]),
    'round': dict(
        title='The round', when='On the road with a van full of books',
        text='The air as a jig, one bar for one bar, over the pulse of the engine. The second time round Iain’s mouth organ has the tune and the answer goes under it in long notes, with richer chords. Then there is a sheep in the passing place. When it has gone, everybody plays, a fourth higher.',
        source='The first half rocks between two chords a tone apart, D minor and C: the <a href="https://en.wikipedia.org/wiki/Double_tonic">double tonic</a> of so many Scottish tunes. The first variation of a pibroch is called <a href="https://en.wikipedia.org/wiki/Pibroch">siubhal</a>, passing.',
        marks=[(1, 'Engine'), (9, 'The jig'), (25, 'Second half'), (41, 'Mouth organ'), (57, 'Whistle on top'), (73, 'A sheep'), (83, 'Everybody')],
        pictures=[(1, 'village'), (9, 'passing'), (41, 'coast'), (73, 'sheep'), (83, 'cliffs')],
        island=[(1, 'van/idle', -33, dict(to=9)), (7, 'van/1000-on', -36, dict(to=42)), (9, 'van/road', -41, dict(to=74)), (41, 'van/1450-on', -37, dict(to=73)), (73, 'van/idle', -34, dict(to=83)),
                (77.3, 'beast/sheep', -27, dict(take=1, pan=0.2)), (79.4, 'beast/sheep', -28, dict(take=4, pan=0.35)), (80.4, 'step/road', -36, dict(take=2, pan=0.4)), (82, 'van/1000-on', -35, dict(to=92)), (90, 'van/1450-on', -36, dict(to=102)), (90, 'van/road', -40, dict(to=102))]),
    'salm': dict(
        title='Nine graves', when='January, at the chapel, in the gale',
        text='A cello gives out each line, low and quick. The others follow in their own time and with their own turns, so no two players move together. Nobody plays a chord until the last line, when the ship gets its name. A bell sounds nine times.',
        source='In the <a href="https://en.wikipedia.org/wiki/Gaelic_psalm_singing">Gaelic psalms</a> of Lewis and Harris a precentor sings a line, and each person in the congregation follows and embellishes it freely. There is no harmony. The instruments here do the same.',
        marks=[(1, 'Bell'), (5, 'First line'), (9, 'Second'), (13, 'Third'), (17, 'Last line, and chords'), (21, 'Bell')],
        pictures=[(1, 'gale'), (5, 'graves'), (21, 'gale')],
        island=[(1, 'wind/moan', -36, {}), (1, 'wind/open', -36, {}), (1, 'rain/hard', -42, {}), (2, 'sea/break', -33, dict(take=0)), (8.5, 'sea/break', -34, dict(take=2)), (12.5, 'sea/break', -33, dict(take=3)), (21, 'sea/break', -33, dict(take=1)), (23.5, 'sea/break', -34, dict(take=4))]),
    'asleep': dict(
        title='Asleep in the van', when='The night between two Wednesdays',
        text='A canon. Effie’s kalimba plays the air, and two bars later the harp plays it too. The chords sit in F, so the same notes sound warmer. The answer crosses the water on a flute. When the air comes back it has holes in it, and it stops before its last note, because you are asleep.',
        source='Jessica Curry says of <a href="https://daily.bandcamp.com/high-scores-jessica-curry">Everybody’s Gone to the Rapture</a> that where the sound or the music trails off, the other steps in. The rain on the roof does that here.',
        marks=[(1, 'Lamp'), (5, 'Canon'), (13, 'Piano and whistle'), (23, 'The answer, far off'), (31, 'With holes in it'), (39, 'Asleep')],
        pictures=[(1, 'light-night'), (5, 'van-inside'), (23, 'hill-night'), (31, 'van-inside')],
        island=[(1, 'rain/roof', -38, dict(to=30)), (1, 'sea/lap', -42, {}), (4, 'bird/owl', -36, dict(take=1, pan=-0.6)), (22.5, 'bird/owl', -37, dict(take=2, pan=0.6)), (39, 'sea/lap', -36, {})]),
    'waiting': dict(
        title='The waiting room', when='January, everybody in out of the rain',
        text='The air as a strathspey, all snaps. Iain has it on the mouth organ, then a fiddle, then a harp and a viola while the others listen. Four stamps and it turns into a reel. Iain goes on alone and stops one note short.',
        source='The snap, short then long, is <a href="https://en.wikipedia.org/wiki/Strathspey_(dance)">what makes a strathspey</a>. It was in the air from the start, as somebody calling Ishbel.',
        marks=[(1, 'Piano'), (3, 'Mouth organ'), (11, 'Fiddle'), (19, 'Harp and viola'), (28, 'Reel'), (44, 'Everybody'), (61, 'Iain')],
        pictures=[(1, 'street'), (3, 'waiting-room'), (28, 'waiting-room'), (61, 'street')],
        island=[(1, 'rain/roof', -38, {}), (1, 'place/stove', -40, {}), (1, 'place/clock', -44, dict(to=3)), (2, 'place/cups', -36, dict(take=1, pan=0.5)), (12, 'place/cups', -39, dict(take=3, pan=-0.4)), (60.5, 'beast/woof', -30, dict(pan=-0.5)), (61, 'place/clock', -40, {}), (62, 'place/cups', -34, dict(take=0, pan=0.4))]),
    'leaving': dict(
        title='The keys or the ferry', when='The first of April',
        text='It opens on the note you slept through. Then the variations close in: every note of the air alternates with one that stays, then every note is broken in three while the violins play the air and the cellos the answer. It stops just short of home. The air is played once more, nearly alone, and sings the B natural the tune has left out until now.',
        source='The last variation of a pibroch is the <a href="https://en.wikipedia.org/wiki/Pibroch">crunluath</a>, the crown. The idea of one theme that stands for the player and grows with them is <a href="https://en.wikipedia.org/wiki/Journey_(2012_video_game)">Journey</a>, which won the BAFTA for music in 2013.',
        marks=[(1, 'D'), (3, 'The answer'), (11, 'Siubhal'), (19, 'Second half'), (27, 'Crunluath'), (43, 'Not home'), (46, 'The ground'), (53, 'B natural')],
        pictures=[(1, 'pier'), (11, 'beach'), (27, 'cliffs'), (46, 'dusk')],
        island=[(1, 'sea/pier', -38, {}), (1, 'place/masts', -42, dict(to=27)), (2, 'bird/wren', -37, dict(take=0, pan=0.5)), (9, 'bird/gull', -36, dict(take=0, pan=-0.5)), (25, 'bird/oyster', -38, dict(take=0, pan=0.5)), (45.4, 'sea/surf', -36, {}), (55, 'bird/gull', -34, dict(take=3, pan=-0.3))]),
}
# To compare with
GAME = {'title': ('Title', 'cover'), 'beach': ('The beach', 'beach'), 'dusk': ('Dusk', 'dusk')}


def decoded(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def mp3(x, path, kbps):
    """Constant bit rate, or a browser is late after a jump."""
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', path], input=x.astype('f4').tobytes(), check=True)


def island(p, events, length):
    """The recordings of the game, laid under a piece."""
    n = int(length * SR)
    out = np.zeros((n, 2))
    at = lambda bar: p.time((bar - 1) * p.bar) if (bar - 1) * p.bar <= p.beats[-1] else p.end
    for bar, name, loud, how in events:
        x = decoded(SOUND / f'{name}.m4a')
        a = int(at(bar) * SR) if bar > 1 else 0
        if name in KNOWN['loops']:
            one = x[int(EDGE * SR):int((EDGE + KNOWN['loops'][name]) * SR)]
            z = min(n, int(at(how['to']) * SR)) if 'to' in how else n
            x = np.resize(one, (z - a, 2)) if z > a else one[:0]
            x = x * amp(loud - band.lufs(one))
            f = min(int(3.0 * SR), len(x) // 3)
            x[:f] *= np.sin(np.linspace(0, np.pi / 2, f))[:, None]
            x[-f:] *= np.cos(np.linspace(0, np.pi / 2, f))[:, None]
        else:
            if name in KNOWN['sprites']:
                start, long = KNOWN['sprites'][name][how.get('take', 0)]
                x = x[int(start * SR):int((start + long) * SR)]
            x = x * amp(loud + 16) / max(np.abs(x).max(), 1e-6)  # by its peak, it is over too soon to have a loudness
            turn = (how.get('pan', 0) + 1) * np.pi / 4
            x = x.mean(1, keepdims=True) * [np.cos(turn), np.sin(turn)]
        x = x[:n - a]
        out[a:a + len(x)] += x
    return np.tanh(out)


def shape(x, n=480):
    """The outline of a piece, 0 to 1."""
    r = np.sqrt([(c ** 2).mean() for c in np.array_split(x.mean(1), n)])
    return [round(float(v), 3) for v in (r / r.max()) ** 0.7]


def engraved(abc):
    """Our ABC to everybody's: no bowing, no hairpins, and three notes in the time of a quaver are a triplet."""
    abc = re.sub(r'!\w+!|u(?=[\[_=^A-Ga-g])', '', abc)
    note = r"([_=^]?[A-Ga-g][,']*)/3"
    return re.sub(note * 3, r'(3\1/\2/\3/', abc)


def one(job):
    """Renders a piece, unless what was heard last time will do, and returns what the page says about it."""
    out, name, heard = job
    about = PAGES[name]
    if heard:
        p = SUITE[name]()
    else:
        p, x = make(name)
        heard = dict(length=round(len(x) / SR, 1), shape=shape(x))
        mp3(x, out / f'audio/{name}.mp3', 192)
        mp3(island(p, about['island'], len(x) / SR), out / f'audio/{name}-island.mp3', 128)
    time = lambda bar: round(p.time((bar - 1) * p.bar), 2) if bar > 1 else 0
    last = int(p.beats[-1] / p.bar)
    return dict(id=name, **{k: about[k] for k in ('title', 'when', 'text', 'source')}, length=heard['length'], shape=heard['shape'],
                bars=[round(p.time(b * p.bar), 2) for b in range(last + 1)], metre={3: '3/4', 4: '4/4'}[p.bar] if p.pulse == 1 else '6/8',
                marks=[[time(b), t] for b, t in about['marks']], pictures=[[time(b), f] for b, f in about['pictures']],
                sheet=[dict(label=label, at=at if isinstance(at, list) else [at], voices=[engraved(v) for v in voices]) for label, at, *voices in p.sheet])


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a not in SUITE]
    names = [a for a in sys.argv[1:] if a in SUITE] or ([] if 'page' in args else list(SUITE))
    args = [a for a in args if a != 'page']
    out = Path(args[0]) if args else HERE / '../ecoute'
    (out / 'audio').mkdir(parents=True, exist_ok=True)
    old = {p['id']: p for p in json.loads((out / 'pieces.json').read_text())} if (out / 'pieces.json').exists() else {}
    with ProcessPoolExecutor(6) as pool:
        old |= {p['id']: p for p in pool.map(one, [(out, n, None if n in names else old.get(n)) for n in SUITE])}
    for name, (title, picture) in GAME.items():
        if name not in old:
            x = decoded(SOUND / f'music/{name}.m4a')
            mp3(x, out / f'audio/{name}.mp3', 160)
            old[name] = dict(id=name, title=title, when='Already in the game', text='', source='', length=round(len(x) / SR, 1), shape=shape(x), bars=[], marks=[], pictures=[[0, picture]], sheet=[])
    pieces = [old[n] for n in [*SUITE, *GAME] if n in old]
    (out / 'pieces.json').write_text(json.dumps(pieces, ensure_ascii=False))
    for font in ('cabin', 'reenie-beanie'):
        shutil.copy(HERE / f'../../src/fonts/{font}.woff2', out)
    page = (HERE / 'listen.html').read_text()
    (out / 'index.html').write_text(page.replace('/*PIECES*/[]', json.dumps(pieces, ensure_ascii=False).replace('</', '<\\/')))
    for p in pieces:
        print(f"{p['id']:9s} {p['length']:6.1f} s  {len(p['sheet'])} pages of notes")
