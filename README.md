# 怪物圖庫 Monster Gallery

Twenty original RPG monsters for future games, in two looks:

- **勇者風 hero**: bright, round and cartoonish, with thick outlines and flat colour, in the manner of the classic
  cartoon quest RPGs.
- **幻想風 myth**: dark, detailed and painterly, in the manner of the painted fantasy RPGs.

The designs are original: no monster from an existing game is copied.

Browse them at https://ywchen0711.github.io/monster-gallery/

## Files

Each monster comes in five forms:

- `art/<id>.png` is the painting, 1024 x 1024.
- `cut/<id>.png` is the monster cut out on a transparent background. Use it for battles drawn in a painted style.
- `pixel/<id>.png` is a pixel sprite: 96 px across for hero monsters, 128 px for myth ones, with 32 colours and hard
  edges. `pixel/<id>@3x.png` is the same sprite enlarged three times. Scale a sprite only by whole numbers, or it blurs.
- `map/<id>.png` is a map sprite sheet for walking around a game map: 128 px cells, eight walk frames across, row 0
  facing left and row 1 facing right. The frames are smooth, not pixelated. Hero monsters hop, squashing as they land;
  myth ones stride and sway. `map/<id>.webp` is the right-facing walk as an animated picture. Draw the frames in order,
  about 7 a second, with smoothing on.

- `3d/<id>.glb` is a 3D model (about 12,000 triangles, vertex colours) for web or game engines. The front of the
  model is +z; `face` in `monsters.json` says when the head points left (-x) or right (+x) instead. The colours are
  projected from the painting, so the back mirrors the front.

`field.html` is the 3D meadow: all the monsters wander about together. Drag to turn the view, scroll or pinch to zoom,
and click a monster to follow it. There are two looks:
- 勇者風 3D is the default: the ten cartoon monsters are real 3D models built in code from their paintings
  (`toon3d.js`: cel shading in three tones, a black outline, each with its own movement — hops, flapping wings, a biting
  lid, swaying tentacles, smoke rings); the fantasy monsters are standees.
- 原畫立牌 (standees): each monster is its cut-out painting on an upright card. The card turns to the
  camera, flips to look the way the monster walks, and casts the monster's silhouette as a shadow. It is as sharp as the
  painting.
- 3D 模型 shows the 3D models below.

`monsters.json` lists every monster: its id, look, Chinese and English names, and a line about it.

## Painting more

The pictures are painted on a local GPU with the open model
[Animagine XL 4.0](https://huggingface.co/cagliostrolab/animagine-xl-4.0) (CreativeML Open RAIL++-M) through diffusers,
and cut out with [rembg](https://github.com/danielgatis/rembg) (isnet-anime).

1. Add a monster to `tools/monsters.py`. Keep the prompt short, since CLIP reads only 77 tokens.
2. Run:

```
C:/sdenv/Scripts/python tools/paint.py [id,id,...] [--seed N] [--force]
```

Monsters that already have a picture are skipped unless you pass `--force`. Use `--seed` to try another version.
To compare a few versions first, run `tools/cands.py id 11,12,13,14 outdir`. Then put the seed you like into the monster's
entry as `seed=`.

3. Make the map sprites with `C:/sdenv/Scripts/python tools/walk.py [ids]`. Set `face='l'` or `face='r'` on a monster
   that is painted facing sideways, so its walk faces the right way.

## The cartoon monsters in 3D

`toon3d.js` builds each cartoon monster from simple shapes, following its painting: `build(id)` returns
`{ root, update(t, moving) }`. The root stands on the ground facing +z, about 1.5 units tall. Use it in any three.js
scene (version 0.160) and call `update` every frame. `toon.html` shows all ten; `toon.html?only=<id>` shows one up close.

## Making the 3D models

The shapes come from [Hunyuan3D-2mini](https://huggingface.co/tencent/Hunyuan3D-2mini), an open image-to-3D model
(code at C:/h3d/Hunyuan3D-2). It makes shape only, so the colour is projected onto the model from the painting.

1. `C:/sdenv/Scripts/python tools/figurine.py [ids]` makes the picture each shape is built from, in `3d_in/`.
   - Cartoon monsters are repainted as clay figurines with the SDXL base model, so the 3D model sees volume.
   - The floor shadow is cut away for all monsters.
2. `C:/sdenv/Scripts/python tools/model3d.py [ids]` builds `3d_vc/<id>.glb` (the shape, with rough vertex colours).
   - A cartoon model that still comes out as a thin card is inflated like a balloon.
   - Its colours are sampled just inside the black outline.
   - The script renames DINOv2 weights saved with older transformers so they load with the installed version.
3. `C:/sdenv/Scripts/python tools/texture.py [ids]` paints a proper texture and writes `3d/<id>.glb`.
   - The model is rendered from five sides.
   - The front view is the painting itself, fitted to the model's outline.
   - The back, the two sides and the top are painted by Animagine from the render. The painting is the reference
     (IP-Adapter), so those sides keep its colours and style. Their five pictures are kept in `views/`.
   - Each face of the model takes its colour from the view that faces it most squarely.
   - The hidden sides start from the painting's main colour. Set `base3d=(r, g, b)` on a monster to choose another,
     and `look3d=` to describe the whole body's colours.
   - So far only 咬咬寶箱 (chestnip) is textured this way; the others still use the vertex colours from step 2.

## Licence

The pictures are released under CC0. Use them in any game, free or sold. The code is MIT licensed.
