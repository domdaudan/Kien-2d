"""Redraw a scene's cartoon outlines thinner (from studio/):

    ../.venv/bin/python scripts/net_manh.py <scene.png> <background.png> <out.png> [--width 1.6] [--size 1920 1080]

The scene is the people drawn by klein into the background photo (same size). Only the people are touched: they are found as
what differs from the photo. Inside them the thin dark lines are found (dark and narrower than ~9 px), wiped by filling each
line pixel with the colours around it (inpaint), then drawn again along their centre line at `--width`
(pixels at the output size), in the drawing's own line colour. Fills, eyes and hair stay as drawn.
"""
import argparse

import cv2
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('scene'); ap.add_argument('background'); ap.add_argument('out')
ap.add_argument('--width', type=float, default=1.6, help='line width in output pixels')
ap.add_argument('--size', type=int, nargs=2, default=[1920, 1080])
ap.add_argument('--debug', action='store_true', help='also write <out>_mask.png')
a = ap.parse_args()

S = cv2.imread(a.scene); B = cv2.imread(a.background)
if B.shape != S.shape:
    B = cv2.resize(B, (S.shape[1], S.shape[0]), interpolation=cv2.INTER_AREA)
H, W = S.shape[:2]; k = W / a.size[0]          # drawing pixels per output pixel

# people = what differs from the photo, filled solid
d = np.abs(S.astype(np.int16) - B.astype(np.int16)).max(axis=2) > 45
d = cv2.morphologyEx(d.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(d)
people = np.zeros_like(d)
for i in range(1, n):
    if st[i, cv2.CC_STAT_AREA] > 0.01 * W * H:
        cs, _ = cv2.findContours((lab == i).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(people, cs, -1, 1, -1)
people = cv2.dilate(people, np.ones((9, 9), np.uint8))

# lines = dark and thin (black-hat), inside the people
g = cv2.cvtColor(S, cv2.COLOR_BGR2GRAY)
bh = cv2.morphologyEx(g, cv2.MORPH_BLACKHAT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13)))
line = ((bh > 28) & (g < 140) & (people > 0)).astype(np.uint8)
line = cv2.morphologyEx(line, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
n, lab, st, _ = cv2.connectedComponentsWithStats(line)
keep = np.zeros(n, bool); keep[1:] = st[1:, cv2.CC_STAT_AREA] > 12
line = keep[lab].astype(np.uint8)

ink = np.median(S[line > 0], axis=0)                       # the drawing's line colour
core = line & (g < np.percentile(g[line > 0], 60)).astype(np.uint8)

# wipe: every line pixel (and its soft edge) is filled from the colours around it
wipe = cv2.dilate(line, np.ones((7, 7), np.uint8))   # also the light fringe klein leaves beside lines
F = cv2.inpaint(S, wipe, 3, cv2.INPAINT_TELEA)

# draw again along the centre line
sk = cv2.ximgproc.thinning(line * 255) > 0
r = a.width * k / 2
dist = cv2.distanceTransform((~sk).astype(np.uint8), cv2.DIST_L2, 5)
alpha = np.clip(r + 0.5 - dist, 0, 1)[..., None]
out = F * (1 - alpha) + ink * alpha
out = cv2.resize(out.clip(0, 255).astype(np.uint8), tuple(a.size), interpolation=cv2.INTER_AREA)
cv2.imwrite(a.out, out)
if a.debug:
    cv2.imwrite(a.out.replace('.png', '_mask.png'), np.dstack([line * 255, people * 80, sk * 255]).astype(np.uint8))
print(f'{a.out}: line colour {ink.astype(int).tolist()}, {int(sk.sum())} centre-line px, width {a.width} px')
