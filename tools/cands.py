"""Paints a few versions of some monsters side by side, to pick a seed from:

    C:/sdenv/Scripts/python tools/cands.py id,id 11,12,13,14 outdir   -> outdir/<id>_<seed>.png and outdir/sheet.png
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import torch
from PIL import Image
from monsters import MONSTERS, STYLE
from paint import pipe, NEG
ids = sys.argv[1].split(',')
seeds = [int(s) for s in sys.argv[2].split(',')]
out = sys.argv[3]
os.makedirs(out, exist_ok=True)
P = pipe()
rows = []
for m in [m for m in MONSTERS if m['id'] in ids]:
    st = STYLE[m.get('pstyle', m['style'])]
    row = []
    for sd in seeds:
        g = torch.Generator('cuda').manual_seed(sd)
        im = P(prompt=f"no humans, {m['prompt']}, {st['prompt']}", negative_prompt=NEG + ', ' + st['neg'] + (', ' + m['neg'] if m.get('neg') else ''), width=1024, height=1024,
               num_inference_steps=30, guidance_scale=6, generator=g).images[0]
        im.save(f'{out}/{m["id"]}_{sd}.png')
        row.append(im.resize((256, 256)))
    rows.append(row)
    print('done', m['id'], flush=True)
W = Image.new('RGB', (256 * len(seeds), 256 * len(rows)), 'white')
for i, r in enumerate(rows):
    for j, im in enumerate(r): W.paste(im, (j * 256, i * 256))
W.save(f'{out}/sheet.png')
