"""Cut a talking portrait's head into its own layer, so it can nod with the words while the body holds still (from studio/):

    ../.venv/bin/python scripts/head_layer.py <portrait dir> [--chin 1.25]

A speaker's head and shoulders move a little on nearly every line; a drawing that only opens its mouth reads as a still.
Writes in the portrait folder:
  head.png  everything of base.png above the jaw line (hair, a ponytail above the chin, the face)
  body.png  the rest, with a band of the neck under the cut kept on both, so a nod of a degree or two shows neck, not a gap
and adds "head": {"cut": y, "pivot": [x, y]} to portrait.json with parts.head = true. The jaw line is the mouth box's bottom plus
--chin times its height; the pivot is the neck under the mouth.
Look at check_head.png: the cut must pass under the chin and above the collar.
"""
import argparse, json, pathlib

import cv2
import numpy as np

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('dir'); ap.add_argument('--chin', type=float, default=1.25)
ap.add_argument('--band', type=int, default=14, help='pixels of neck kept on both layers under the cut')
a = ap.parse_args()
folder = pathlib.Path(a.dir)
spec = json.loads((folder / 'portrait.json').read_text(encoding='utf-8'))
base = cv2.imread(str(folder / 'base.png'), cv2.IMREAD_UNCHANGED)
h, w = base.shape[:2]
mx, my, mw, mh = spec['mouth']
cut = int(min(h - 1, my + mh + a.chin * mh))
pivot = [int(mx + mw / 2), int(min(h - 1, cut + 0.35 * mh))]
head = base.copy()
head[cut:, :, 3] = 0
body = base.copy()
body[:max(0, cut - a.band), :, 3] = 0
cv2.imwrite(str(folder / 'head.png'), head)
cv2.imwrite(str(folder / 'body.png'), body)
spec['head'] = {'cut': cut, 'pivot': pivot}
spec.setdefault('parts', {})['head'] = True
(folder / 'portrait.json').write_text(json.dumps(spec, ensure_ascii=False, indent=1), encoding='utf-8')
check = cv2.cvtColor(base[..., :3], cv2.COLOR_BGR2BGRA) if base.shape[2] == 3 else base.copy()
check = check[..., :3].copy()
cv2.line(check, (0, cut), (w, cut), (0, 0, 255), max(2, w // 400))
cv2.circle(check, tuple(pivot), max(6, w // 150), (0, 200, 0), -1)
cv2.imwrite(str(folder / 'check_head.png'), cv2.resize(check, (w // 3, h // 3)))
print(folder / 'check_head.png', spec['head'])
