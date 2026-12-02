"""Give a puppet hair that sways (from studio/):

    ../.venv/bin/python scripts/hair_split.py <cast_dir> [--below Y] [--open 11] [--min-area 2000]

Takes the hanging hair out of the head and the body (long hair runs on below the jaw, in the body layer): the dark
masses below the eye line (thin ink lines stay where they are, by an opening of --open px). Writes into <cast_dir>:
  hair.png       the hanging hair, which the engine swings from the crown
  hair_under.png the same hair shrunk and filled flat, left still under it, so no gap opens when the hair moves
  head_core.png, body_core.png  the head and the body without that hair
  check_hair.png what moves, in red: LOOK at it
and "hair": {"pivot": [x, y], "rows": [cut, tips]} in parts.json: the engine bends the hair in thin bands between them,
still at the cut (so no seam shows) and furthest at the tips. Only dark masses joined to the hair on top of the head count, down to the chest. Short hair has nothing below the eyes and gets nothing; run it again after
npm run prep, which rewrites the head.
"""
import argparse, json, pathlib

import cv2
import numpy as np

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('cast_dir')
ap.add_argument('--below', type=int, help='hair under this line moves (default: just under the eyes)')
ap.add_argument('--open', type=int, default=11, help='strokes thinner than this many px stay in the head')
ap.add_argument('--min-area', type=int, default=2000)
ap.add_argument('--shrink', type=int, default=4, help='how far the still underlay is shrunk inside the hair, in px')
a = ap.parse_args()

d = pathlib.Path(a.cast_dir)
parts = json.loads((d / 'parts.json').read_text(encoding='utf-8'))
layers = {n: cv2.imread(str(d / f'{n}.png'), cv2.IMREAD_UNCHANGED) for n in ('head', 'body')}
# the two layers seen together: the head over the body
head = layers['body'].copy()
over = layers['head'][..., 3:4].astype(np.float32) / 255
head[..., :3] = (layers['head'][..., :3] * over + head[..., :3] * (1 - over)).astype(np.uint8)
head[..., 3] = np.maximum(layers['head'][..., 3], head[..., 3])
rgb, alpha = head[..., :3], head[..., 3]
if a.below is None and not parts.get('eyes'):
    raise SystemExit('this view has no eyes to find the cut by: pass --below Y (just under the head)')
below = a.below if a.below is not None else int(max(e['cy'] + e['ry'] * 0.6 for e in parts['eyes']))

dark = ((rgb.max(axis=2) < 75) & (alpha > 128)).astype(np.uint8)
mask = cv2.morphologyEx(dark, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (a.open, a.open)))
# only the dark mass joined to the hair on top of the head: shoes and trouser shadows are dark too
# joined in the drawing itself (before the opening, which can cut a strand off at a thin neck); every dark mass with a
# good share of itself above the eyes is hair
num, labels = cv2.connectedComponents(dark)
crown = np.bincount(labels[:below][dark[:below] > 0], minlength=num)
keep = np.zeros_like(mask)
if crown[1:].any():
    ids = [i for i in range(1, num) if crown[i] >= max(a.min_area, 0.15 * crown[1:].max())]
    keep = (np.isin(labels, ids) & (mask > 0)).astype(np.uint8)
    neck_y = parts['neck'][1]
    keep[:below] = 0
    keep[int(neck_y + (neck_y - np.nonzero(alpha > 128)[0].min()) * 0.9):] = 0  # hair hangs to the chest at most
if keep.sum() < a.min_area:
    raise SystemExit(f'{d}: no hanging hair below y={below}: nothing to swing (short hair?)')
# take the soft outline with it
moving = cv2.dilate(keep, np.ones((5, 5), np.uint8)) & (alpha > 0)

hair = head.copy(); hair[..., 3] = np.where(moving > 0, alpha, 0)
for n, layer in layers.items():
    core = layer.copy(); core[..., 3] = np.where(moving > 0, 0, layer[..., 3])
    cv2.imwrite(str(d / f'{n}_core.png'), core)
colour = np.median(rgb[keep > 0], axis=0)
under = np.zeros_like(head)
inner = cv2.erode(keep, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (a.shrink * 2 + 1, a.shrink * 2 + 1)))
under[..., :3] = colour.astype(np.uint8); under[..., 3] = inner * 255
cv2.imwrite(str(d / 'hair.png'), hair)
cv2.imwrite(str(d / 'hair_under.png'), under)
rows = np.nonzero(keep.any(axis=1))[0]

ys, xs = np.nonzero(alpha > 128)
xs_h = np.nonzero(keep)[1]
pivot = [int((xs_h.min() + xs_h.max()) / 2), int(ys.min())]  # the crown: the hair hangs from the top of the head
parts['hair'] = {'pivot': pivot, 'rows': [int(below), int(rows.max())]}
(d / 'parts.json').write_text(json.dumps(parts, indent=2) + '\n', encoding='utf-8')

check = cv2.cvtColor(rgb, cv2.COLOR_BGR2BGRA).copy()
check[..., 3] = 255
check[alpha == 0, :3] = 235
check[moving > 0, :3] = (0.4 * check[moving > 0, :3] + 0.6 * np.array([40, 40, 230])).astype(np.uint8)
cv2.circle(check, tuple(pivot), 14, (0, 200, 0, 255), -1)
y0, y1 = max(0, ys.min() - 20), min(head.shape[0], np.nonzero(moving)[0].max() + 40)
cv2.imwrite(str(d / 'check_hair.png'), check[y0:y1])
print(f'{d}: {int(moving.sum())} px of hair swing from {pivot}; look at {d / "check_hair.png"}')
