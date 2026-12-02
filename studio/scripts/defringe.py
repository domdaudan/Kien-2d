"""Take the old backdrop's colour off the soft edges of a cut-out drawing (from studio/):

    ../.venv/bin/python scripts/defringe.py <png or folder> ...

Every half-transparent edge pixel takes the colour of the nearest solid pixel inside the figure, so no pale or coloured rim
shows when the camera goes close (an extreme close-up enlarges the edge four or five times). Rewrites the files in place;
a folder does every .png in it (not its subfolders).
"""
import pathlib, sys

import cv2
import numpy as np

files = []
for arg in sys.argv[1:]:
    p = pathlib.Path(arg)
    files += sorted(p.glob('*.png')) if p.is_dir() else [p]
if not files:
    raise SystemExit(__doc__)
for f in files:
    im = cv2.imread(str(f), cv2.IMREAD_UNCHANGED)
    if im is None or im.ndim != 3 or im.shape[2] != 4 or not im[:, :, 3].any():
        continue
    solid = (im[:, :, 3] >= 250).astype(np.uint8)
    if not solid.any():
        continue
    # the label of the nearest solid pixel for every other pixel
    _, labels = cv2.distanceTransformWithLabels(1 - solid, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.nonzero(solid)
    lut = np.zeros((labels.max() + 1, 2), np.int64)
    order = labels[ys, xs]
    lut[order, 0], lut[order, 1] = ys, xs
    edge = (im[:, :, 3] > 0) & (solid == 0)
    ey, ex = np.nonzero(edge)
    src = lut[labels[ey, ex]]
    im[ey, ex, :3] = im[src[:, 0], src[:, 1], :3]
    cv2.imwrite(str(f), im)
    print(f'{f}: {len(ey)} edge pixels')
