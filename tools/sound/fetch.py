# Brings the recordings listed in sources.json from archive.org to $SOUND_RAW. All are CC0 or public domain. Skips what is there.
import json, os, subprocess, sys, urllib.parse
here = os.path.dirname(os.path.abspath(__file__))
raw = os.environ.get('SOUND_RAW', os.path.join(here, 'raw'))
for s in json.load(open(os.path.join(here, 'sources.json'))).values():
    path = os.path.join(raw, s['item'], os.path.basename(s['file']))
    if os.path.exists(path): continue
    os.makedirs(os.path.dirname(path), exist_ok=True)
    print(s['item'], s['file'])
    subprocess.run(['curl', '-sfL', '--retry', '3', '-o', path + '.part', f"https://archive.org/download/{s['item']}/" + urllib.parse.quote(s['file'])], check=True)
    os.rename(path + '.part', path)
