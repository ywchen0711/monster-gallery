"""3D models: each cut-out monster made into a mesh with Hunyuan3D-2mini (an open image-to-3D model), coloured by
projecting the painting onto it from the front (the model makes shape only), saved as a small GLB for the web.

    C:/sdenv/Scripts/python tools/model3d.py [ids]      -> 3d_vc/<id>.glb (rough vertex colours; tools/texture.py paints it properly)
Needs the Hunyuan3D-2 code at C:/h3d/Hunyuan3D-2 and its weights (tencent/Hunyuan3D-2mini) in the Hugging Face cache.
"""
import os, sys, time
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
sys.path.insert(0, 'C:/h3d/Hunyuan3D-2')
from monsters import MONSTERS

FACES = 12000


def patch_dinov2_names():
    """The weights were saved with older transformers: rename DINOv2's attention and SwiGLU weights to today's names."""
    import torch
    orig = torch.nn.Module.load_state_dict

    def load(self, sd, *a, **k):
        if any('.attention.attention.query.' in key for key in sd):
            new = {}
            for key, v in sd.items():
                key2 = (key.replace('.attention.attention.query.', '.attention.q_proj.')
                        .replace('.attention.attention.key.', '.attention.k_proj.')
                        .replace('.attention.attention.value.', '.attention.v_proj.')
                        .replace('.attention.output.dense.', '.attention.o_proj.')
                        .replace('.mlp.weights_out.', '.mlp.down_proj.'))
                if '.mlp.weights_in.' in key:
                    # one layer that made both halves: the first half is the gate, the second is "up"
                    g, u = v.chunk(2, dim=0)
                    new[key.replace('.mlp.weights_in.', '.mlp.gate_proj.')] = g
                    new[key.replace('.mlp.weights_in.', '.mlp.up_proj.')] = u
                else:
                    new[key2] = v
            sd = new
        return orig(self, sd, *a, **k)
    torch.nn.Module.load_state_dict = load


def square(cut):
    """The cut-out centred on a transparent square with a margin, as the model likes it."""
    m = int(max(cut.size) * 1.15)
    out = Image.new('RGBA', (m, m), (0, 0, 0, 0))
    out.paste(cut, ((m - cut.width) // 2, (m - cut.height) // 2))
    return out.resize((512, 512), Image.LANCZOS)


def no_outline(img, width=7):
    """The cartoon pictures have thick dark outlines; on a model they would paint a black stripe round the sides.
    Replace dark pixels near the edge with the nearest colour from inside."""
    from scipy import ndimage
    a = np.asarray(img.convert('RGBA')).copy()
    solid = a[..., 3] > 128
    near_edge = solid & (ndimage.distance_transform_edt(solid) <= width)
    rgb = a[..., :3].astype(np.int16)
    dark = near_edge & (rgb.max(-1) < 95)
    keep = solid & ~dark
    if keep.sum() < 0.3 * solid.sum():
        return img          # a dark monster: its outline is its colour
    idx = ndimage.distance_transform_edt(~keep, return_distances=False, return_indices=True)
    a[dark, :3] = a[idx[0][dark], idx[1][dark], :3]
    return Image.fromarray(a, 'RGBA')


def paint(mesh, img, inset=0.0):
    """Colour every vertex from the picture, looking from the front: the mesh's x and y map onto the picture's
    non-transparent box. Hidden sides take the colour of the front at the same height and width."""
    a = np.asarray(img.convert('RGBA')).astype(np.float32)
    ys, xs = np.nonzero(a[..., 3] > 128)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    v = mesh.vertices
    lo, hi = v.min(0), v.max(0)
    # inset > 0 samples a little inside the outline, so the sides take the body's colour, not the line's
    u = inset + (1 - 2 * inset) * (v[:, 0] - lo[0]) / (hi[0] - lo[0])
    w = inset + (1 - 2 * inset) * (hi[1] - v[:, 1]) / (hi[1] - lo[1])
    px = np.clip(np.round(x0 + u * (x1 - x0)).astype(int), 0, a.shape[1] - 1)
    py = np.clip(np.round(y0 + w * (y1 - y0)).astype(int), 0, a.shape[0] - 1)
    # where the picture is transparent at that spot, take the nearest painted pixel along the row
    col = a[py, px]
    holes = col[:, 3] < 128
    if holes.any():
        from scipy import ndimage
        idx = ndimage.distance_transform_edt(a[..., 3] < 128, return_distances=False, return_indices=True)
        col[holes] = a[idx[0][py[holes], px[holes]], idx[1][py[holes], px[holes]]]
    # glTF vertex colours are linear light; the picture is sRGB
    lin = np.round(255 * (col[:, :3] / 255) ** 2.2)
    rgba = np.concatenate([lin, np.full((len(v), 1), 255)], 1).astype(np.uint8)
    mesh.visual.vertex_colors = rgba
    return mesh


def inflate(mesh, img, thick=0.32):
    """A model that came out as a thin card (cartoon pictures often do) is blown up like a balloon: each vertex is
    pushed out to the front or back by how far its spot lies inside the outline, so the middle bulges most."""
    from scipy import ndimage
    v = mesh.vertices
    lo, hi = v.min(0), v.max(0)
    size = hi - lo
    if size[2] > 0.35 * max(size[0], size[1]):
        return mesh
    a = np.asarray(img.convert('RGBA'))[..., 3] > 128
    ys, xs = np.nonzero(a)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    dt = ndimage.distance_transform_edt(ndimage.binary_closing(a, iterations=3))
    dt = ndimage.gaussian_filter(dt, 4)
    u = (v[:, 0] - lo[0]) / size[0]
    w = (hi[1] - v[:, 1]) / size[1]
    px = np.clip(np.round(x0 + u * (x1 - x0)).astype(int), 0, a.shape[1] - 1)
    py = np.clip(np.round(y0 + w * (y1 - y0)).astype(int), 0, a.shape[0] - 1)
    d = np.sqrt(dt[py, px] / dt.max())
    mid = (lo[2] + hi[2]) / 2
    side = np.where(v[:, 2] >= mid, 1.0, -1.0)
    v = v.copy()
    v[:, 2] = mid + side * (d * thick * max(size[0], size[1]) + np.abs(v[:, 2] - mid))
    mesh.vertices = v
    # soften the creases the push leaves
    import trimesh
    trimesh.smoothing.filter_taubin(mesh, iterations=8)
    return mesh


def main():
    import torch
    patch_dinov2_names()
    from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline, FloaterRemover, DegenerateFaceRemover, FaceReducer
    ids = sys.argv[1].split(',') if len(sys.argv) > 1 else [m['id'] for m in MONSTERS]
    os.makedirs(os.path.join(ROOT, '3d_vc'), exist_ok=True)
    P = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained('tencent/Hunyuan3D-2mini', subfolder='hunyuan3d-dit-v2-mini', use_safetensors=True)
    for m in [m for m in MONSTERS if m['id'] in ids]:
        t0 = time.time()
        # the shape comes from 3d_in/ (made by figurine.py) when there is one; the colour always from the painting
        src = os.path.join(ROOT, '3d_in', m['id'] + '.png')
        img = square(Image.open(os.path.join(ROOT, 'cut', m['id'] + '.png')).convert('RGBA'))
        shape = Image.open(src).convert('RGBA') if os.path.exists(src) else img
        mesh = P(image=shape, num_inference_steps=30, octree_resolution=256, num_chunks=8000,
                 generator=torch.manual_seed(12345), output_type='trimesh')[0]
        mesh = FloaterRemover()(mesh); mesh = DegenerateFaceRemover()(mesh); mesh = FaceReducer()(mesh, max_facenum=FACES)
        if m['style'] == 'hero':
            mesh = inflate(mesh, img)
        mesh = paint(mesh, no_outline(img), 0.035) if m['style'] == 'hero' else paint(mesh, img)
        mesh.vertex_normals  # computed now, so the GLB carries them
        mesh.export(os.path.join(ROOT, '3d_vc', m['id'] + '.glb'), include_normals=True)
        print('3d', m['id'], len(mesh.faces), f'{time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
