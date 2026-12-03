"""Proper textures for the 3D models. Vertex colours (one colour per corner of ~6000 points) blur everything, and the
front-only projection gives the back and sides nothing of their own. Instead:

  1. render the model from five sides (front, back, left, right, top) with a small z-buffer rasterizer;
  2. the front view is the painting itself, fitted to the model's front outline;
     the other four are painted by Animagine (img2img on the render, same design, that side's view);
  3. every face of the model takes its colour from the view that looks at it most squarely, through a texture atlas.

    C:/sdenv/Scripts/python tools/texture.py [ids] [--strength S]
      reads 3d_vc/<id>.glb (the shape with rough vertex colours, from model3d.py), writes 3d/<id>.glb (textured)
      and views/<id>_<view>.png (the five pictures)
"""
import os, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS = 'C:/sdmodels'
sys.path.insert(0, os.path.join(ROOT, 'tools'))
from monsters import MONSTERS, STYLE

CELL = 768
# view: (direction from the model to the camera, the picture's right, the picture's up)
VIEWS = {
    'front': ((0, 0, 1), (1, 0, 0), (0, 1, 0)),
    'back': ((0, 0, -1), (-1, 0, 0), (0, 1, 0)),
    'right': ((1, 0, 0), (0, 0, -1), (0, 1, 0)),
    'left': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)),
    'top': ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
}
ORDER = list(VIEWS)
WORDS = {'back': 'from behind, back view', 'right': 'side view, profile', 'left': 'side view, profile', 'top': 'from above, top view'}


def frame(v, name):
    """Picture coordinates of the vertices in one view: x, y in 0..CELL (a square around the model), and depth."""
    d, r, u = (np.array(a, float) for a in VIEWS[name])
    x, y, z = v @ r, v @ u, v @ d
    cx, cy = (x.min() + x.max()) / 2, (y.min() + y.max()) / 2
    half = max(x.max() - x.min(), y.max() - y.min()) / 2 * 1.08
    px = (x - cx) / half * CELL / 2 + CELL / 2
    py = CELL / 2 - (y - cy) / half * CELL / 2
    return np.stack([px, py], 1), z


def raster(pts, depth, faces, shade):
    """Z-buffer: for each pixel the nearest face and its brightness; returns (face id or -1, shade image)."""
    zbuf = np.full((CELL, CELL), -np.inf); fid = np.full((CELL, CELL), -1)
    for i, f in enumerate(faces):
        p = pts[f]; z = depth[f]
        x0, y0 = np.floor(p.min(0)).astype(int); x1, y1 = np.ceil(p.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, CELL - 1), min(y1, CELL - 1)
        if x1 < x0 or y1 < y0: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        (ax, ay), (bx, by), (cx, cy) = p
        den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / den
        l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / den
        l3 = 1 - l1 - l2
        inside = (l1 >= -1e-4) & (l2 >= -1e-4) & (l3 >= -1e-4)
        zz = l1 * z[0] + l2 * z[1] + l3 * z[2]
        sub = zbuf[y0:y1 + 1, x0:x1 + 1]
        win = inside & (zz > sub)
        sub[win] = zz[win]
        fid[y0:y1 + 1, x0:x1 + 1][win] = i
    img = np.where((fid >= 0)[..., None], shade[np.maximum(fid, 0)], 0)
    return fid, img


def main_colour(cut):
    """The painting's commonest clear colour (leaving out near-black outlines, near-white and greys)."""
    a = np.asarray(cut.convert('RGBA')).reshape(-1, 4)
    a = a[a[:, 3] > 128][:, :3].astype(float)
    sat = a.max(1) - a.min(1)
    pick = a[(sat > 40) & (a.max(1) > 60)]
    if len(pick) < 200:
        pick = a
    q = (pick // 32).astype(int)
    keys, counts = np.unique(q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2], return_counts=True)
    top = keys[counts.argmax()]
    return pick[(q[:, 0] * 64 + q[:, 1] * 8 + q[:, 2]) == top].mean(0)


def fill(a, mask):
    """Fill the pixels of `mask` that have no colour (alpha 0) from the nearest coloured pixel."""
    from scipy import ndimage
    have = a[..., 3] > 128
    idx = ndimage.distance_transform_edt(~have, return_distances=False, return_indices=True)
    out = a[idx[0], idx[1]].copy()
    out[..., 3] = np.where(mask, 255, 0)
    return out


def fit_painting(cut, mask):
    """The painting scaled into the box of the model's front outline (both are the same shape seen from the front)."""
    ys, xs = np.nonzero(mask)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    c = cut.crop(cut.getbbox()).resize((x1 - x0 + 1, y1 - y0 + 1), Image.LANCZOS)
    canvas = Image.new('RGBA', (CELL, CELL), (0, 0, 0, 0)); canvas.paste(c, (x0, y0))
    return fill(np.asarray(canvas).copy(), mask)


def main():
    import torch, trimesh
    from diffusers import StableDiffusionXLImg2ImgPipeline, AutoencoderKL
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    strength = float(sys.argv[sys.argv.index('--strength') + 1]) if '--strength' in sys.argv else 0.75
    if '--strength' in sys.argv: args = [a for a in args if a != str(strength)]
    ids = args[0].split(',') if args else [m['id'] for m in MONSTERS]
    os.makedirs(os.path.join(ROOT, 'views'), exist_ok=True)
    from transformers import CLIPVisionModelWithProjection
    # IP-Adapter: the painting is shown to the painter as a reference, so every side keeps its colours and style
    enc = CLIPVisionModelWithProjection.from_pretrained(f'{MODELS}/ipadapter/image_encoder', torch_dtype=torch.float16)
    vae = AutoencoderKL.from_single_file(f'{MODELS}/sdxl-vae-fp16-fix.safetensors', torch_dtype=torch.float16)
    P = StableDiffusionXLImg2ImgPipeline.from_single_file(f'{MODELS}/animagine-xl-4.0-opt.safetensors', vae=vae, image_encoder=enc,
                                                          torch_dtype=torch.float16, use_safetensors=True)
    P.load_ip_adapter(f'{MODELS}/ipadapter', subfolder='', weight_name='ip-adapter-plus_sdxl_vit-h.safetensors')
    P.set_ip_adapter_scale(0.65)
    P.enable_model_cpu_offload()
    for m in [m for m in MONSTERS if m['id'] in ids]:
        mesh = trimesh.load(os.path.join(ROOT, '3d_vc', m['id'] + '.glb'), force='mesh')
        v, faces = mesh.vertices, mesh.faces
        old = mesh.visual.vertex_colors[:, :3].astype(float)
        # the old colours are linear light; back to sRGB for pictures
        old = 255 * (old / 255) ** (1 / 2.2)
        fn = mesh.face_normals
        light = np.clip(fn @ np.array([0.3, 0.8, 0.5]) / np.linalg.norm([0.3, 0.8, 0.5]), 0, 1) * 0.5 + 0.6
        cut = Image.open(os.path.join(ROOT, 'cut', m['id'] + '.png')).convert('RGBA')
        st = STYLE[m['style']]
        ref = Image.new('RGB', cut.size, 'white'); ref.paste(cut, (0, 0), cut)
        # the body colour the hidden sides start from: given (base3d) or the painting's commonest clear colour
        body = np.array(m['base3d'], float) if 'base3d' in m else main_colour(cut)
        cells, frames = {}, {}
        for name in ORDER:
            pts, depth = frame(v, name)
            frames[name] = pts
            fcol = old[faces].mean(1) * light[:, None]
            fid, img = raster(pts, depth, faces, np.clip(fcol, 0, 255))
            mask = fid >= 0
            if name == 'front':
                pic = fit_painting(cut, mask)
            else:
                # the render, coloured roughly, repainted as a picture of that side
                # the hidden sides start from the body colour with light and shade (its shape, nothing else: the old
                # colours there are the front's, mirrored, and the painter would copy the face onto the back);
                # the details and the other colours come from the painting through the IP-Adapter
                base = np.full((CELL, CELL, 3), 255.0)
                lit = light[np.maximum(fid, 0)]
                base[mask] = np.clip(body[None, None, :] * lit[..., None], 0, 255)[mask]
                init = Image.fromarray(base.astype(np.uint8)).resize((1024, 1024), Image.LANCZOS)
                g = torch.Generator('cuda').manual_seed(7)
                # look3d (when given) describes the colours of the whole body, for the sides the painting never shows
                out = P(prompt=f"no humans, {m.get('look3d', m['prompt'])}, {WORDS[name]}, solo, white background, {st['prompt']}",
                        negative_prompt='text, watermark, multiple monsters, frame, ' + st['neg'], image=init, strength=strength,
                        num_inference_steps=32, guidance_scale=6, generator=g, ip_adapter_image=ref).images[0].resize((CELL, CELL), Image.LANCZOS)
                a = np.asarray(out.convert('RGBA')).copy(); a[..., 3] = np.where(mask, 255, 0)
                pic = fill(a, mask)
            Image.fromarray(pic.astype(np.uint8), 'RGBA').save(os.path.join(ROOT, 'views', f"{m['id']}_{name}.png"))
            cells[name] = pic
        # the atlas: 3 x 2 cells; each face reads the view that looks at it most squarely
        atlas = np.zeros((CELL * 2, CELL * 3, 4), np.uint8)
        for k, name in enumerate(ORDER):
            atlas[(k // 3) * CELL:(k // 3 + 1) * CELL, (k % 3) * CELL:(k % 3 + 1) * CELL] = cells[name]
        dirs = np.array([VIEWS[n][0] for n in ORDER], float)
        best = np.argmax(fn @ dirs.T, 1)
        verts = v[faces].reshape(-1, 3)
        uv = np.zeros((len(verts), 2))
        for k, name in enumerate(ORDER):
            sel = np.repeat(best == k, 3)
            p = frames[name][faces].reshape(-1, 2)[sel]
            col, row = k % 3, k // 3
            uv[sel, 0] = (col * CELL + p[:, 0]) / (CELL * 3)
            uv[sel, 1] = 1 - (row * CELL + p[:, 1]) / (CELL * 2)
        new_faces = np.arange(len(verts)).reshape(-1, 3)
        tex = Image.fromarray(atlas[..., :3])
        mat = trimesh.visual.material.PBRMaterial(baseColorTexture=tex, roughnessFactor=0.85, metallicFactor=0.0)
        out = trimesh.Trimesh(verts, new_faces, visual=trimesh.visual.TextureVisuals(uv=uv, material=mat), process=False)
        # smooth normals from the welded shape, carried over to the split corners
        out.vertex_normals = mesh.vertex_normals[faces].reshape(-1, 3)
        out.export(os.path.join(ROOT, '3d', m['id'] + '.glb'), include_normals=True)
        print('textured', m['id'], flush=True)


if __name__ == '__main__':
    main()
