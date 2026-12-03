"""The picture the 3D model is built from. Flat cartoon paintings (thick outlines, flat colour) come out of the 3D model
as thin cards, so the cartoon monsters are first repainted as round clay figurines (img2img on the same design, with
volume and shading); the fantasy ones are used as they are. The floor shadow is cut away in both, so it does not
become a slab under the model.

    C:/sdenv/Scripts/python tools/figurine.py [ids] [--strength S]   -> 3d_in/<id>.png (transparent, 512 square)
"""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = 'C:/sdmodels'
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS

PROMPT = '3d render of a cute {p}, vinyl toy figurine, round chunky volume, soft studio lighting, pixar style, solo, plain white background'
NEG = 'flat color, lineart, thick outlines, 2d, sketch, text, watermark, multiple monsters, shadow on floor, ground'


def drop_floor(cut):
    """Clear the dark grey floor shadow under the monster: low-saturation dark pixels in the bottom fifth that
    the body above them doesn't continue into."""
    a = np.asarray(cut.convert('RGBA')).astype(np.int16)
    h = a.shape[0]
    rgb, al = a[..., :3], a[..., 3]
    sat = rgb.max(-1) - rgb.min(-1)
    val = rgb.max(-1)
    rows = np.arange(h)[:, None] > h * 0.8
    shadow = rows & (al > 0) & (sat < 28) & (val < 120)
    a[..., 3][shadow] = 0
    return Image.fromarray(a.astype(np.uint8), 'RGBA')


def square(cut, size=512):
    cut = cut.crop(cut.getbbox())
    m = int(max(cut.size) * 1.15)
    out = Image.new('RGBA', (m, m), (0, 0, 0, 0))
    out.paste(cut, ((m - cut.width) // 2, (m - cut.height) // 2))
    return out.resize((size, size), Image.LANCZOS)


def main():
    import torch
    from rembg import remove, new_session
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    strength = float(sys.argv[sys.argv.index('--strength') + 1]) if '--strength' in sys.argv else 0.6
    if '--strength' in sys.argv: args = [a for a in args if a != str(sys.argv[sys.argv.index('--strength') + 1])]
    ids = args[0].split(',') if args else [m['id'] for m in MONSTERS]
    os.makedirs(os.path.join(ROOT, '3d_in'), exist_ok=True)
    todo = [m for m in MONSTERS if m['id'] in ids]
    sess = new_session('isnet-anime')
    P = None
    for m in todo:
        cut = Image.open(os.path.join(ROOT, 'cut', m['id'] + '.png')).convert('RGBA')
        if m['style'] == 'hero':
            if P is None:
                from diffusers import StableDiffusionXLImg2ImgPipeline, AutoencoderKL
                # the plain SDXL base model: the anime model will not leave its flat style
                vae = AutoencoderKL.from_single_file(f'{MODELS}/sdxl-vae-fp16-fix.safetensors', torch_dtype=torch.float16)
                P = StableDiffusionXLImg2ImgPipeline.from_pretrained('stabilityai/stable-diffusion-xl-base-1.0', vae=vae, torch_dtype=torch.float16, variant='fp16', use_safetensors=True)
                P.enable_model_cpu_offload()
            # the monster on white, repainted with volume
            sq = square(cut, 1024)
            base = Image.new('RGB', sq.size, 'white'); base.paste(sq, (0, 0), sq)
            g = torch.Generator('cuda').manual_seed(m.get('seed', 1))
            im = P(prompt=PROMPT.format(p=m['prompt']), negative_prompt=NEG, image=base, strength=strength,
                   num_inference_steps=36, guidance_scale=6, generator=g).images[0]
            cut = remove(im, session=sess)
        out = square(drop_floor(cut))
        out.save(os.path.join(ROOT, '3d_in', m['id'] + '.png'))
        print('in', m['id'], flush=True)


if __name__ == '__main__':
    main()
