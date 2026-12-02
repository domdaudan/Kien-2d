"""Turn a drawing of a character from another side into a flat view of the puppet (from studio/):

    ../.venv/bin/python scripts/view_prep.py <drawing.png> <cast_dir> <view> --facing right [--faces <dir> --mouth X,Y,W,H]

A view is the whole figure as one picture: no moving head, the drawn eyes stay (the engine's eyes are drawn for front and
three-quarter faces only). It breathes, its hanging hair swings (scripts/hair_split.py on the view), and with --faces
(npm run faces on this drawing, mouth zone only) its mouth talks. Use it for a profile, a back or a front view.
--facing says where the drawing looks: right, left, camera or away; the engine flips it to face the other way.
Draw it on the green backdrop (#00A651 or "plain solid green background"), so the cut is clean.

Writes <cast_dir>/views/<view>/: base.png and body.png (the figure), head.png (empty: the head is in the body),
mouths/<name>.png, parts.json ({"flat": true, "facing": ...}).
"""
import argparse, json, pathlib

import cv2
import numpy as np

import cutout
import face_parts

# the same mouth names as the main puppet (prep_character.py runs on import, so the table is repeated here)
MOUTHS = {'neutral': 'neutral', 'talking': 'open', 'smile': 'smile', 'shy': 'tiny', 'happy': 'wide', 'sad': 'frown', 'crying': 'cry', 'angry': 'teeth', 'surprised': 'small_o', 'worried': 'wavy', 'smug': 'smirk', 'comic_angry': 'shout'}

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('drawing'); ap.add_argument('cast_dir'); ap.add_argument('view')
ap.add_argument('--facing', required=True, choices=['right', 'left', 'camera', 'away'])
ap.add_argument('--faces')
ap.add_argument('--mouth', help='"x,y,w,h" of the mouth zone given to npm run faces')
ap.add_argument('--tolerance', type=int, default=40, help='colour distance from the backdrop still taken as backdrop (a plain, not chroma, backdrop)')
ap.add_argument('--scale', type=float, default=1.0, help='resize the drawing first (2 for a 768x1344 drawing to match a 1536x2688 cast)')
a = ap.parse_args()

img = cv2.imread(a.drawing)
if img is None:
    raise SystemExit(f'cannot read {a.drawing}')
if a.scale != 1:
    img = cv2.resize(img, None, fx=a.scale, fy=a.scale, interpolation=cv2.INTER_LANCZOS4)
h, w = img.shape[:2]
out = pathlib.Path(a.cast_dir) / 'views' / a.view
(out / 'mouths').mkdir(parents=True, exist_ok=True)
if cutout.is_chroma(img):
    img, alpha = cutout.finish(*cutout.chroma(img, peel=False))
else:
    # a plain pale backdrop, often blotchy after upscaling: its colour from the border, then the one big figure in it
    border = np.concatenate([img[:8].reshape(-1, 3), img[-8:].reshape(-1, 3), img[:, :8].reshape(-1, 3), img[:, -8:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((img.astype(np.float32) - bg) ** 2).sum(axis=2))
    fig = (dist > a.tolerance).astype(np.uint8)
    fig = cv2.morphologyEx(fig, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    num, labels, stats, _ = cv2.connectedComponentsWithStats(fig)
    fig = (labels == 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    holes = cutout.small_holes(fig * 255)
    fig[holes > 0] = 1
    # backdrop-coloured fringe left on the edge goes too
    mx, mn = img.max(axis=2).astype(np.float32), img.min(axis=2).astype(np.float32)
    fig[(dist < a.tolerance * 1.6) & ((mx - mn) / np.maximum(mx, 1) > 0.12) & (cv2.erode(fig, np.ones((9, 9), np.uint8)) == 0)] = 0
    alpha = cv2.GaussianBlur(fig * 255, (0, 0), 0.8)
cv2.imwrite(str(out / 'base.png'), np.dstack([img, alpha]))
cv2.imwrite(str(out / 'body.png'), np.dstack([img, alpha]))
cv2.imwrite(str(out / 'head.png'), np.zeros((h, w, 4), np.uint8))

names = []
for old in (out / 'mouths').glob('*.png'):
    old.unlink()
if a.faces and a.mouth:
    x, y, mw, mh = [int(round(float(v) * a.scale)) for v in a.mouth.split(',')]
    soft = np.zeros((h, w), np.float32)
    cv2.ellipse(soft, (x + mw // 2, y + mh // 2), (mw // 2, mh // 2), 0, 0, 360, 1.0, -1)
    soft = cv2.GaussianBlur(soft, (0, 0), 3) * (alpha.astype(np.float32) / 255)
    for expression, name in MOUTHS.items():
        src = cv2.imread(str(pathlib.Path(a.faces) / f'{expression}.png'))
        if src is None:
            continue
        if a.scale != 1:
            src = cv2.resize(src, (w, h), interpolation=cv2.INTER_LANCZOS4)
        cv2.imwrite(str(out / 'mouths' / f'{name}.png'), np.dstack([src, (soft * 255).astype(np.uint8)]))
        names.append(name)

ys, xs = np.where(alpha > 128)
foot = [int((xs[ys > ys.max() - 60].min() + xs[ys > ys.max() - 60].max()) / 2), int(ys.max())]
top = int(ys.min())
parts = {'size': [w, h], 'foot': foot, 'neck': [foot[0], top + (foot[1] - top) // 7], 'eyes': [], 'mouths': sorted(names),
         'flat': True, 'facing': a.facing, 'top': top}
(out / 'parts.json').write_text(json.dumps(parts, indent=2) + '\n', encoding='utf-8')
print(f'{out}: flat view facing {a.facing}, {len(names)} mouths, foot {foot}, {w}x{h}')
