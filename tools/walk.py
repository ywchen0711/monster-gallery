"""Map sprites: each cut-out monster made into a small pixel sprite with a four-frame walk, facing left and right.
Cartoon monsters hop (squash, stretch, a jump); fantasy monsters stride (a sway and a bob).

    C:/sdenv/Scripts/python tools/walk.py [ids]
      -> map/<id>.png   a sheet: 4 frames across; row 0 faces left, row 1 faces right (cell 48 px, or 64 for fantasy)
         map/<id>.gif   the right-facing walk, three times the size, to preview
"""
import os, sys, json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS

# frames: (width scale, height scale, lift in px of the cell, tilt in degrees)
HOP = [(1.0, 1.0, 0, 0), (1.1, 0.88, 0, 0), (0.93, 1.07, 5, 0), (0.98, 1.02, 2, 0)]
STRIDE = [(1.0, 1.0, 0, 0), (1.0, 0.98, 1, 3), (1.0, 1.0, 0, 0), (1.0, 0.98, 1, -3)]


def frame(cut, cell, fill, fx):
    """One frame: the monster scaled to fill `fill` of the cell, squashed or tilted, standing on the cell's bottom."""
    sx, sy, lift, tilt = fx
    k = cell * fill / max(cut.size)
    w, h = max(1, round(cut.width * k * sx)), max(1, round(cut.height * k * sy))
    im = cut.resize((w, h), Image.LANCZOS)
    if tilt:
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
        im = im.crop(im.getbbox())
    out = Image.new('RGBA', (cell, cell), (0, 0, 0, 0))
    out.alpha_composite(im, ((cell - im.width) // 2, max(0, cell - 1 - im.height - lift)))
    return out


def harden(frames):
    """Pixel-art finish: one shared 32-colour palette for all frames (so colours don't flicker), hard edges."""
    pal = frames[0].convert('RGB').quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = []
    for f in frames:
        rgb = f.convert('RGB').quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
        rgb.putalpha(f.getchannel('A').point(lambda v: 255 if v > 110 else 0))
        out.append(rgb)
    return out


def main():
    ids = sys.argv[1].split(',') if len(sys.argv) > 1 else [m['id'] for m in MONSTERS]
    os.makedirs(os.path.join(ROOT, 'map'), exist_ok=True)
    for m in [m for m in MONSTERS if m['id'] in ids]:
        cut = Image.open(os.path.join(ROOT, 'cut', m['id'] + '.png')).convert('RGBA')
        hero = m['style'] == 'hero'
        cell = 48 if hero else 64
        # the painting faces left, right or front; make it face left first
        if m.get('face') == 'r':
            cut = cut.transpose(Image.FLIP_LEFT_RIGHT)
        left = harden([frame(cut, cell, 0.82 if hero else 0.92, fx) for fx in (HOP if hero else STRIDE)])
        right = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in left]
        sheet = Image.new('RGBA', (cell * 4, cell * 2), (0, 0, 0, 0))
        for i, f in enumerate(left): sheet.paste(f, (i * cell, 0))
        for i, f in enumerate(right): sheet.paste(f, (i * cell, cell))
        sheet.save(os.path.join(ROOT, 'map', m['id'] + '.png'))
        big = [f.resize((cell * 3, cell * 3), Image.NEAREST) for f in right]
        # GIF transparency: draw on a key colour nobody uses
        gif = []
        for f in big:
            g = Image.new('RGBA', f.size, (255, 0, 255, 255)); g.alpha_composite(f)
            gif.append(g.convert('RGB').quantize(colors=64, dither=Image.Dither.NONE))
        gif[0].save(os.path.join(ROOT, 'map', m['id'] + '.gif'), save_all=True, append_images=gif[1:], duration=140, loop=0, disposal=2)
        print('walk', m['id'], flush=True)
    with open(os.path.join(ROOT, 'monsters.json'), 'w', encoding='utf-8') as f:
        json.dump([{**{k: m[k] for k in ('id', 'style', 'zh', 'en', 'about')}, 'cell': 48 if m['style'] == 'hero' else 64} for m in MONSTERS], f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
