"""Sketch an arm in a new angle, for AI to draw cleanly: AI will not move an arm by words alone (from studio/):

    npm run swing -- <drawing.png> <out_dir> <name> --arm "x,y x,y ..." --pivot X,Y --deg -30 [--far 28] --under "x,y x,y ...;#RRGGBB;..."

--arm: outline of the near arm with its sleeve. --pivot: the shoulder. --deg: the turn, + counter-clockwise. --far: also lays a copy of the arm, turned this much, behind the body.
--under: outlines with the colour of what the arm hid, painted where it was. Writes <out_dir>/<name>_sketch.png on the green backdrop and prints the outline to redraw: pass both to
`npm run redraw -- <sketch> <out_dir> <name> "..." --poly "<that outline>" --denoise 0.6`, and look at the seeds.
"""
import argparse, pathlib

import cv2
import numpy as np

import face_parts

GREEN = (0x51, 0xA6, 0x00)
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('drawing'); ap.add_argument('out'); ap.add_argument('name')
ap.add_argument('--arm', required=True); ap.add_argument('--pivot', required=True); ap.add_argument('--deg', type=float, required=True)
ap.add_argument('--far', type=float); ap.add_argument('--under', default='')
a = ap.parse_args()
img = cv2.imread(a.drawing)
if img is None:
    raise SystemExit(f'cannot read {a.drawing}')
h, w = img.shape[:2]
points = lambda text: np.array([[int(v) for v in p.split(',')] for p in text.split()], np.int32)
pivot = tuple(float(v) for v in a.pivot.split(','))
figure = cv2.GaussianBlur(cv2.erode(face_parts.figure_alpha(img, 14), np.ones((3, 3), np.uint8)), (0, 0), 0.7)[..., None] / 255.0
flat = (img * figure + np.array(GREEN) * (1 - figure)).astype(np.uint8)
arm = np.zeros((h, w), np.uint8)
cv2.fillPoly(arm, [points(a.arm)], 255)
arm = (arm * figure[..., 0]).astype(np.uint8)
turned = lambda deg, src, border=0: cv2.warpAffine(src, cv2.getRotationMatrix2D(pivot, deg, 1), (w, h), flags=cv2.INTER_CUBIC, borderValue=border)
body = flat.copy()
body[arm > 128] = GREEN
parts = a.under.split(';')
for outline, colour in zip(parts[::2], parts[1::2]):
    cv2.fillPoly(body, [points(outline)], [int(colour[i:i + 2], 16) for i in (5, 3, 1)])
out = body
if a.far is not None:
    # the far arm passes behind whatever the body covers: only on the backdrop
    k = (turned(a.far, arm)[..., None] / 255.0) * np.all(body == GREEN, axis=2, keepdims=True)
    shade = (turned(a.far, flat) * 0.88).astype(np.float32)
    out = (out * (1 - k) + shade * k).astype(np.uint8)
k = turned(a.deg, arm)[..., None] / 255.0
out = (out * (1 - k) + turned(a.deg, flat) * k).astype(np.uint8)
folder = pathlib.Path(a.out); folder.mkdir(parents=True, exist_ok=True)
cv2.imwrite(str(folder / f'{a.name}_sketch.png'), out)
changed = (np.abs(out.astype(np.int16) - flat.astype(np.int16)).max(axis=2) > 12).astype(np.uint8)
changed = cv2.dilate(changed, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))
contours, _ = cv2.findContours(changed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
print(';'.join(' '.join(f'{p[0][0]},{p[0][1]}' for p in cv2.approxPolyDP(c, 6, True)) for c in contours if cv2.contourArea(c) > 2000))
