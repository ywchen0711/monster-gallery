"""While a long painting run is going: make the map sprites for every finished monster that lacks them and write
monsters.json with only the finished monsters (so the gallery never shows an empty card). Prints how many are done.

    C:/sdenv/Scripts/python -I tools/publish_done.py
"""
import os, sys, json, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS

has = lambda d, i, ext='.png': os.path.exists(os.path.join(ROOT, d, i + ext))
done = [m for m in MONSTERS if has('art', m['id']) and has('cut', m['id']) and has('pixel', m['id'])]
need_map = [m['id'] for m in done if not has('map', m['id'])]
if need_map:
    subprocess.run([sys.executable, '-I', os.path.join(ROOT, 'tools', 'walk.py'), ','.join(need_map)], check=True, capture_output=True)
rows = [{**{k: m.get(k, 'f') for k in ('id', 'style', 'zh', 'en', 'about', 'face')}, **{k: m[k] for k in ('family', 'element') if k in m}}
        for m in done if has('map', m['id'])]
with open(os.path.join(ROOT, 'monsters.json'), 'w', encoding='utf-8') as f:
    json.dump(rows, f, ensure_ascii=False, indent=1)
print(sum(1 for m in rows if m.get('family')))
