"""Turn a drawn pose from npm run redraw into a layer of a character (from studio/):

    npm run pose -- <pose.png> <cast_dir> <name> [--wall 9] [--paste "X,Y,W,H;..."]

--wall: how far ink is thickened to shut gaps in the outline: raise it if the background gets into an arm.
--paste: AI loses or invents small details such as a pocket: each box holds one detail on plain cloth, and its shape comes back from the cast's drawing.

Writes <cast_dir>/poses/<name>.png for <Puppet pose="name">. AI repaints the background of the part it redraws a shade off, so the background is found by
following its soft colour from the top and side edges, up to the outline. The head is left out: the puppet's moving head layer draws it.
"""
import json, pathlib, sys

import cv2
import numpy as np

import cutout
import head_cut

args = sys.argv[1:]


def option(name):
    if name not in args:
        return None
    at = args.index(name)
    value = args[at + 1]
    del args[at:at + 2]
    return value


WALL = int(option('--wall') or 9)
PASTE = option('--paste')
if len(args) != 3:
    raise SystemExit(__doc__)
img = cv2.imread(args[0])
if img is None:
    raise SystemExit(f'cannot read {args[0]}')
cast = pathlib.Path(args[1]); parts = json.loads((cast / 'parts.json').read_text())
h, w = img.shape[:2]


for box in (PASTE.split(';') if PASTE else []):
    # the shape of the detail, not its box: a box's edge lies over whatever was drawn beside the detail and leaves a blur there
    x, y, bw, bh = [int(v) for v in box.split(',')]
    drawing = cv2.imread(str(cast / 'base.png'))
    area = drawing[y:y + bh, x:x + bw].astype(np.float32)
    cloth = np.median(np.vstack([area[0], area[-1], area[:, 0], area[:, -1]]), axis=0)
    detail = (np.abs(area - cloth).sum(axis=2) > 50).astype(np.uint8)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(detail, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)))
    if count < 2:
        raise SystemExit(f'--paste {box}: nothing stands out in that box')
    shape = (labels == 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    contours, _ = cv2.findContours(shape, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(shape, contours, -1, 1, -1)
    soft = cv2.GaussianBlur(cv2.dilate(shape, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)[..., None]
    img[y:y + bh, x:x + bw] = (img[y:y + bh, x:x + bw] * (1 - soft) + area * soft).astype(np.uint8)
CHROMA = cutout.is_chroma(img)
if CHROMA:
    img, alpha, specks, near = cutout.chroma(img)
# Thin AI outlines have gaps, and pale skin is close to a pale background: thickened ink walls the search in, so it cannot leak into an arm.
if not CHROMA:
    ink = (cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) < 170).astype(np.uint8)
    wall = cv2.dilate(ink, np.ones((WALL, WALL), np.uint8))
    mask = np.zeros((h + 2, w + 2), np.uint8)
    mask[1:-1, 1:-1] = wall
    step = (5, 5, 5)
    flags = cv2.FLOODFILL_MASK_ONLY | (128 << 8)  # floating range: each pixel is compared with its neighbour
    for x in range(0, w, 8):
        if not wall[0, x]:
            cv2.floodFill(img, mask, (x, 0), 0, step, step, flags)
    for y in range(0, h, 8):
        for x in (0, w - 1):
            if not wall[y, x]:
                cv2.floodFill(img, mask, (x, y), 0, step, step, flags)
    background = (mask[1:-1, 1:-1] == 128).astype(np.uint8)
    background = cv2.dilate(background, np.ones((WALL + 2, WALL + 2), np.uint8)) & (1 - ink)  # back up to the line
    alpha = cv2.erode((1 - background) * 255, np.ones((3, 3), np.uint8))
alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((WALL, WALL), np.uint8))  # small notches left by the search
# gaps shut in by the figure, such as between an arm and the body, are only reached from inside: pure paper colour beside the arms, away from the chest
paper = np.median(img[alpha < 128].reshape(-1, 3), axis=0) if (alpha < 128).any() else None
if paper is not None and not CHROMA:
    gap_size = abs(parts['eyes'][1]['cx'] - parts['eyes'][0]['cx'])
    mid = (parts['eyes'][0]['cx'] + parts['eyes'][1]['cx']) / 2
    same = (np.abs(img.astype(np.float32) - paper).max(axis=2) < 7).astype(np.uint8)
    same[(alpha < 128)] = 0
    same[:parts['neck'][1]] = 0
    same[:, int(mid - gap_size * 1.7):int(mid + gap_size * 1.7)] = 0
    count, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(same, cv2.MORPH_OPEN, np.ones((17, 17), np.uint8)))  # wide patches only: a white stripe on a sleeve is not a gap
    for i in range(1, count):
        if stats[i, cv2.CC_STAT_AREA] > 300:
            alpha[cv2.dilate((labels == i).astype(np.uint8), np.ones((7, 7), np.uint8)) > 0] = 0
if not CHROMA:
    specks, near = np.zeros((h, w), np.uint8), np.ones((h, w), bool)
img, alpha = cutout.finish(img, alpha, specks, near)
head = cv2.imread(str(cast / 'head.png'), cv2.IMREAD_UNCHANGED)
if head is None:
    raise SystemExit(f'{cast}/head.png is missing: run scripts/head_cut.py {cast}')
layer = head_cut.body_of(np.dstack([img, cv2.GaussianBlur(alpha, (0, 0), 0.7)]), head[..., 3], parts)
out = cast / 'poses'; out.mkdir(exist_ok=True)
cv2.imwrite(str(out / f'{args[2]}.png'), layer)
print(out / f'{args[2]}.png')
