"""Paints the monster gallery on this machine's GPU with an open model (Animagine XL 4.0, through diffusers),
then cuts each monster out (rembg, isnet-anime) and makes a small pixel sprite of it.

    C:/sdenv/Scripts/python tools/paint.py [ids] [--seed N] [--force]
      -> art/<id>.png (the painting), cut/<id>.png (transparent), pixel/<id>.png (sprite, 1x) and pixel/<id>@3x.png
"""
import os, sys, json
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = 'C:/sdmodels'
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS, STYLE

NEG = ('human, 1girl, 1boy, text, signature, watermark, logo, frame, border, multiple views, lowres, worst quality, '
       'low quality, blurry, cropped, out of frame, scenery, detailed background')


def pipe():
    import torch
    from diffusers import StableDiffusionXLPipeline, AutoencoderKL
    vae = AutoencoderKL.from_single_file(f'{MODELS}/sdxl-vae-fp16-fix.safetensors', torch_dtype=torch.float16)
    p = StableDiffusionXLPipeline.from_single_file(f'{MODELS}/animagine-xl-4.0-opt.safetensors', vae=vae, torch_dtype=torch.float16)
    p.enable_model_cpu_offload()
    return p


def pixel(cut, size):
    """The cut-out monster shrunk to `size` px across its longer side, colours cut to a small palette,
    the half-transparent edge made hard: a sprite that scales up by whole numbers without blurring."""
    box = cut.getbbox()
    im = cut.crop(box)
    k = size / max(im.size)
    im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS)
    a = im.getchannel('A').point(lambda v: 255 if v > 110 else 0)
    rgb = im.convert('RGB').quantize(colors=32, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert('RGB')
    rgb.putalpha(a)
    return rgb


def main():
    import torch
    from rembg import remove, new_session
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    force = '--force' in sys.argv
    seed0 = int(sys.argv[sys.argv.index('--seed') + 1]) if '--seed' in sys.argv else None
    if seed0 is not None: args = [a for a in args if a != str(seed0)]
    ids = args[0].split(',') if args else [m['id'] for m in MONSTERS]
    for d in ('art', 'cut', 'pixel'): os.makedirs(os.path.join(ROOT, d), exist_ok=True)
    todo = [m for m in MONSTERS if m['id'] in ids and (force or not os.path.exists(os.path.join(ROOT, 'art', m['id'] + '.png')))]
    if not todo: return
    P = pipe()
    sess = new_session('isnet-anime')
    for m in todo:
        st = STYLE[m.get('pstyle', m['style'])]
        prompt = f"no humans, {m['prompt']}, {st['prompt']}"
        seed = seed0 if seed0 is not None else m.get('seed', 1)
        g = torch.Generator('cuda').manual_seed(seed)
        im = P(prompt=prompt, negative_prompt=NEG + ', ' + st['neg'] + (', ' + m['neg'] if m.get('neg') else ''), width=1024, height=1024,
               num_inference_steps=30, guidance_scale=6, generator=g).images[0]
        im.save(os.path.join(ROOT, 'art', m['id'] + '.png'))
        cut = remove(im, session=sess)
        # drop the faint haze the matte leaves around smoke and shadows
        cut.putalpha(cut.getchannel('A').point(lambda v: 0 if v < 70 else v))
        cut = cut.crop(cut.getbbox())
        cut.save(os.path.join(ROOT, 'cut', m['id'] + '.png'))
        sp = pixel(cut, m.get('px', 96 if m['style'] == 'hero' else 128))
        sp.save(os.path.join(ROOT, 'pixel', m['id'] + '.png'))
        sp.resize((sp.width * 3, sp.height * 3), Image.NEAREST).save(os.path.join(ROOT, 'pixel', m['id'] + '@3x.png'))
        print('painted', m['id'], 'seed', seed, flush=True)
    # the list the gallery page reads
    with open(os.path.join(ROOT, 'monsters.json'), 'w', encoding='utf-8') as f:
        json.dump([{**{k: m.get(k, 'f') for k in ('id', 'style', 'zh', 'en', 'about', 'face')}, **{k: m[k] for k in ('family', 'element') if k in m}} for m in MONSTERS], f, ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
