"""Map sprites: each cut-out monster as a smooth (not pixelated) sprite with an eight-frame walk, facing left and right.
Cartoon monsters hop (squash on landing, stretch in the air); fantasy monsters stride (a sway and a bob).

    C:/sdenv/Scripts/python tools/walk.py [ids]
      -> map/<id>.png   a sheet of 128 px cells: 8 frames across; row 0 faces left, row 1 faces right
         map/<id>.webp  the right-facing walk as an animated picture, to preview
"""
import os, sys, json, math
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS

CELL, FRAMES = 128, 8


def pose(hero, i):
    """(width scale, height scale, lift in px, tilt in degrees) for frame i of the walk cycle."""
    a = 2 * math.pi * i / FRAMES
    if hero:
        h = abs(math.sin(a))                       # two hops a cycle: 0 on the ground, 1 at the top
        return 1.07 - 0.1 * h, 0.9 + 0.14 * h, 14 * h, 0
    return 1.0, 1.0 - 0.02 * abs(math.cos(a)), 3 * abs(math.sin(a)), 3 * math.sin(a)


def frame(cut, fill, p):
    sx, sy, lift, tilt = p
    k = CELL * fill / max(cut.size)
    im = cut.resize((max(1, round(cut.width * k * sx)), max(1, round(cut.height * k * sy))), Image.LANCZOS)
    if tilt:
        im = im.rotate(tilt, resample=Image.BICUBIC, expand=True)
        im = im.crop(im.getbbox())
    out = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0))
    out.alpha_composite(im, ((CELL - im.width) // 2, max(0, round(CELL - 2 - im.height - lift))))
    return out


def main():
    ids = sys.argv[1].split(',') if len(sys.argv) > 1 else [m['id'] for m in MONSTERS]
    os.makedirs(os.path.join(ROOT, 'map'), exist_ok=True)
    for m in [m for m in MONSTERS if m['id'] in ids]:
        cut = Image.open(os.path.join(ROOT, 'cut', m['id'] + '.png')).convert('RGBA')
        hero = m['style'] == 'hero'
        # the painting faces left, right or front; make it face left first
        if m.get('face') == 'r':
            cut = cut.transpose(Image.FLIP_LEFT_RIGHT)
        # leave head room for the hop
        left = [frame(cut, 0.8 if hero else 0.96, pose(hero, i)) for i in range(FRAMES)]
        right = [f.transpose(Image.FLIP_LEFT_RIGHT) for f in left]
        sheet = Image.new('RGBA', (CELL * FRAMES, CELL * 2), (0, 0, 0, 0))
        for i, f in enumerate(left): sheet.paste(f, (i * CELL, 0))
        for i, f in enumerate(right): sheet.paste(f, (i * CELL, CELL))
        sheet.save(os.path.join(ROOT, 'map', m['id'] + '.png'), optimize=True)
        right[0].save(os.path.join(ROOT, 'map', m['id'] + '.webp'), save_all=True, append_images=right[1:], duration=90, loop=0, lossless=True)
        print('walk', m['id'], flush=True)


if __name__ == '__main__':
    main()
