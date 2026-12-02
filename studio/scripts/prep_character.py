"""Turn an approved drawing into puppet parts (from studio/):

    npm run prep -- <drawing.png> <cast_dir> --faces <dir from npm run faces>

Writes to <cast_dir>: base.png (background removed), eyes_blank.png (the face with no eyes, brows or nose, from `npm run faces --only blank`: the engine draws
them), fringe.png (the hair over the forehead, so drawn brows pass under it) and mouths/<name>.png (each mouth as a soft patch), and check.png,
the positions it found: LOOK at it. All in the drawing's pixels. Assumes a front-facing figure on a plain pale background.
Positions are found automatically; --eyes, --mouth, --nose or --neck override one that came out wrong.
"""
import argparse, json, pathlib

import cv2
import numpy as np

import comfy
import face_parts
import head_cut

# which expression of npm run faces gives which mouth; the engine's FACES and its talking use these names
MOUTHS = {'neutral': 'neutral', 'talking': 'open', 'smile': 'smile', 'shy': 'tiny', 'happy': 'wide', 'sad': 'frown', 'crying': 'cry', 'angry': 'teeth', 'surprised': 'small_o', 'worried': 'wavy', 'smug': 'smirk', 'comic_angry': 'shout'}

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('drawing'); ap.add_argument('out')
ap.add_argument('--faces', required=True, help='the folder of npm run faces: blank.png is the face to draw on, each expression gives the mouth of the same mood')
ap.add_argument('--eyes', help='"cx,cy,rx,ry;cx,cy,rx,ry"')
ap.add_argument('--mouth', help='"x,y,w,h"')
ap.add_argument('--nose', help='"x,y" of the nose, drawn in code because the painted one is often too faint')
ap.add_argument('--neck', help='"x,y": the point the head turns around, just under the chin')
ap.add_argument('--bg-tolerance', type=int, default=10)
ap.add_argument('--clean-hair', help='boxes "x,y,w,h;..." where stray light patches on the hair are painted over')
a = ap.parse_args()
img = cv2.imread(a.drawing)
if img is None:
    raise SystemExit(f'cannot read {a.drawing}')
h, w = img.shape[:2]
out = pathlib.Path(a.out); (out / 'mouths').mkdir(parents=True, exist_ok=True)
comfy.warn_unapproved_style(out)

alpha = face_parts.figure_alpha(img, a.bg_tolerance)
try:
    found = face_parts.locate(img, alpha)
except SystemExit:
    if not (a.eyes and a.mouth and a.neck):
        raise
    found = {}
parse = lambda text: [int(float(v)) for v in text.split(',')]
eyes = [parse(e) for e in a.eyes.split(';')] if a.eyes else found['eyes']
mouth = parse(a.mouth) if a.mouth else found['mouth']
neck = parse(a.neck) if a.neck else found['neck']
nose = parse(a.nose) if a.nose else found.get('nose')
face_parts.draw(img, {'eyes': eyes, 'mouth': mouth, 'nose': nose or neck, 'neck': neck, 'face': found.get('face', [0, 0, min(h, w)])}, str(out / 'check.png'))
# background shut in by the figure, such as the gaps between hair and neck, cannot be reached by the flood. Near-white backgrounds are skipped:
# white clothes look the same as them. Only around the head, and never on the face.
paper = np.median(img[alpha == 0], axis=0)
if paper.min() < 235:
    head_end = int(neck[1] + abs(eyes[1][0] - eyes[0][0]))
    shut = (np.abs(img.astype(np.float32) - paper).max(axis=2) < 8).astype(np.uint8)
    shut[head_end:] = 0
    shut[face_parts.face_hull(img, alpha)[1] > 0] = 0
    num, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(shut, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)))
    for i in range(1, num):
        if stats[i, cv2.CC_STAT_AREA] > 150:
            alpha[cv2.dilate((labels == i).astype(np.uint8), np.ones((5, 5), np.uint8)) > 0] = 0
# the outline's soft edge still holds the background's pale colour, which shows as a halo on a darker scene: cut just inside it
alpha = cv2.erode(alpha, np.ones((5, 5), np.uint8))
alpha = cv2.GaussianBlur(alpha, (0, 0), 0.7)
if a.clean_hair:
    # painted before anything else, so every part and mouth uses the clean hair
    probe = eyes[0]
    fix = img[int(probe[1] - probe[3] - 30):int(probe[1] - probe[3] - 18), int(probe[0] - 8):int(probe[0] + 8)].reshape(-1, 3)
    colour = np.median(fix, axis=0)
    region = np.zeros((h, w), np.uint8)
    for b in a.clean_hair.split(';'):
        x, y, bw, bh = [int(v) for v in b.split(',')]
        region[y:y + bh, x:x + bw] = 255
    spots = ((img.astype(np.float32).sum(axis=2) > colour.sum() + 90) & (region > 0) & (alpha > 250)).astype(np.uint8)
    spots = cv2.dilate(spots, np.ones((3, 3), np.uint8))
    img[spots > 0] = colour.astype(np.uint8)
    CLEANED = spots
else:
    CLEANED = None

cv2.imwrite(str(out / 'base.png'), np.dstack([img, alpha]))

# The face without eyes, brows and nose comes from AI, not from erasing: in a flat drawing black hair and a black lash cannot be told apart,
# and any filter that tries damages the hair. npm run faces -- ... --only blank redraws that zone whole.
blank_path = pathlib.Path(a.faces or '') / 'blank.png'
blank = cv2.imread(str(blank_path)) if a.faces else None
if blank is None or blank.shape[:2] != (h, w):
    raise SystemExit(f'{blank_path}: make it first with npm run faces -- {a.drawing} <dir> --subject "..." --style <style> --denoise 1 --only blank')
skin, _ = face_parts.face_hull(img, alpha)
# AI keeps a little nose mark; the engine draws the nose, so it goes. This spot is plain skin, so nothing can be damaged here.
if nose:
    spot = np.zeros((h, w), np.float32)
    cv2.circle(spot, tuple(nose), max(10, round(abs(eyes[1][0] - eyes[0][0]) * 0.16)), 1.0, -1)
    spot = cv2.GaussianBlur(spot, (0, 0), 2.0)[..., None]
    blank = np.clip(blank * (1 - spot) + skin * spot, 0, 255).astype(np.uint8)
changed = (np.abs(blank.astype(np.int16) - img.astype(np.int16)).max(axis=2) > 2).astype(np.uint8)
changed = cv2.dilate(changed, np.ones((5, 5), np.uint8))
cv2.imwrite(str(out / 'eyes_blank.png'), np.dstack([blank, changed * 255]))

# the hair over the forehead, laid over the drawn brows so they pass under it: everything above the eyes that is not skin
rows = int(max(e[1] for e in eyes))
fringe = np.zeros((h, w), np.uint8)
fringe[:rows] = (np.abs(blank.astype(np.float32) - skin).sum(axis=2) > 60)[:rows].astype(np.uint8) * 255
cv2.imwrite(str(out / 'fringe.png'), np.dstack([blank, cv2.GaussianBlur(fringe & alpha, (0, 0), 0.8)]))

# mouths: a soft patch around the mouth zone
x, y, mw, mh = mouth
soft = np.zeros((h, w), np.float32)
cv2.ellipse(soft, (x + mw // 2, y + mh // 2), (mw // 2, mh // 2), 0, 0, 360, 1.0, -1)
soft = cv2.GaussianBlur(soft, (0, 0), 3)
for old in (out / 'mouths').glob('*.png'):
    old.unlink()
names = []
for expression, name in MOUTHS.items():
    path = pathlib.Path(a.faces or '') / f'{expression}.png'
    src = cv2.imread(str(path)) if a.faces else None
    if src is None:
        continue
    if src.shape[:2] != (h, w):
        raise SystemExit(f'{path}: must be an expression of this drawing, the same size')
    cv2.imwrite(str(out / 'mouths' / f'{name}.png'), np.dstack([src, (soft * 255).astype(np.uint8)]))
    names.append(name)
ys, xs = np.where(alpha > 128)
foot = [int((xs[ys > ys.max() - 60].min() + xs[ys > ys.max() - 60].max()) / 2), int(ys.max())]
(out / 'parts.json').write_text(json.dumps({'size': [w, h], 'foot': foot, 'neck': neck, **({'nose': nose} if nose else {}), 'eyes': [{'cx': e[0], 'cy': e[1], 'rx': e[2], 'ry': e[3]} for e in eyes], 'skin': '#%02x%02x%02x' % tuple(int(v) for v in skin[::-1]), 'mouths': sorted(names)}, indent=2) + '\n')
head_cut.cut(out)
print(f'{out}: base, head, body, eyes_blank, fringe, {len(names)} mouths; eyes {eyes}, mouth {mouth}, nose {nose}, neck {neck}. Look at {out}/check.png and check_head.png')
