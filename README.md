# 怪物圖庫 Monster Gallery

Twenty original RPG monsters for future games, in two looks:

- **勇者風 hero**: bright, round and cartoonish, with thick outlines and flat colour, in the manner of the classic
  cartoon quest RPGs.
- **幻想風 myth**: dark, detailed and painterly, in the manner of the painted fantasy RPGs.

The designs are original: no monster from an existing game is copied.

Browse them at https://ywchen0711.github.io/monster-gallery/

## Files

Each monster comes in four forms:

- `art/<id>.png` is the painting, 1024 x 1024.
- `cut/<id>.png` is the monster cut out on a transparent background. Use it for battles drawn in a painted style.
- `pixel/<id>.png` is a pixel sprite: 96 px across for hero monsters, 128 px for myth ones, with 32 colours and hard
  edges. `pixel/<id>@3x.png` is the same sprite enlarged three times. Scale a sprite only by whole numbers, or it blurs.
- `map/<id>.png` is a map sprite sheet for walking around a game map: 128 px cells, eight walk frames across, row 0
  facing left and row 1 facing right. The frames are smooth, not pixelated. Hero monsters hop, squashing as they land;
  myth ones stride and sway. `map/<id>.webp` is the right-facing walk as an animated picture. Draw the frames in order,
  about 11 a second, with smoothing on.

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

## Licence

The pictures are released under CC0. Use them in any game, free or sold. The code is MIT licensed.
