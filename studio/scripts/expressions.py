"""Make a character's expressions from one approved drawing (from studio/):

    npm run faces -- <base.png> <out_dir> --subject "1girl, long dark brown hair" --style webtoon [--only happy sad] [--denoise 0.75] [--seed 3]

Redraws the mouth (the engine draws eyes and brows). The head and the mouth are found automatically; --face X Y SIZE (a square around the head)
and --zones "X,Y,W,H;..." (the parts to redraw) override them, in the drawing's pixels. Only the zones change,
so hair and clothes stay identical. Writes <out_dir>/<expression>.png, the same size as the base, and sheet.png to review.
"""
import argparse, pathlib, time

import cv2
import numpy as np

import comfy
import face_parts

# `comic` is the exaggerated set for funny moments.
# not an expression: the same face with no eyes or brows, redrawn so hair and skin stay whole, for the engine to draw on (npm run prep uses it)
BLANK = 'faceless, no eyes, no eyebrows, no eyelashes, blank smooth skin, clean forehead, hair bangs with clean ink outline'
BLANK_NOT = ', eyes, eyebrows, eyelashes, pupils, glasses, makeup, lines on face, shadow on face'
EXPRESSIONS = {
    'blank': BLANK,
    'neutral': 'closed mouth, small straight mouth, expressionless',
    'talking': 'talking, open mouth, medium open mouth, neutral expression, not smiling',
    'smile': 'gentle smile, closed mouth, upturned mouth corners, curved smiling lips, happy',
    'happy': 'happy, closed eyes, ^_^, big smile, open mouth',
    'sad': 'sad, drooping eyebrows, half-closed eyes, looking down, teary eyes, downturned mouth',
    'crying': 'crying, sobbing, wailing, open mouth, downturned open mouth, trembling lips, sad',
    'angry': 'angry, v-shaped eyebrows, narrowed eyes, glaring, frown, clenched teeth',
    'surprised': 'surprised, raised eyebrows, wide open eyes, tiny pupils, open mouth',
    'shy': 'blush, embarrassed, very small mouth, tiny pursed lips, closed mouth',
    'worried': 'worried, raised eyebrows, wavy mouth, nervous',
    'smug': 'smug, half-closed eyes, smirk',
    'comic_shock': 'comical shock, blank white eyes, gaping mouth, exaggerated expression, comedy',
    'comic_angry': 'comical rage, sharp angry eyes, shouting, wide open mouth with teeth, exaggerated expression, comedy',
}
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('base'); ap.add_argument('out')
ap.add_argument('--subject', required=True)
ap.add_argument('--style', required=True)
ap.add_argument('--face', nargs=3, type=int)
ap.add_argument('--zones')
ap.add_argument('--only', nargs='*', choices=list(EXPRESSIONS))
ap.add_argument('--denoise', type=float, default=0.75)
ap.add_argument('--seed', type=int, default=3)
ap.add_argument('--steps', type=int, default=28)
ap.add_argument('--cfg', type=float, default=5.0)
ap.add_argument('--model', default=comfy.MODEL)
a = ap.parse_args()

base = cv2.imread(a.base)
if base is None:
    raise SystemExit(f'cannot read {a.base}')
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
comfy.warn_unapproved_style(out)
if not (a.face and a.zones):
    found = face_parts.locate(base)
    a.face = a.face or found['face']
    if a.only == ['blank']:
        # each eye with its lashes and the brow above it, and the nose
        nx, ny = found['nose']
        a.zones = a.zones or ';'.join([f'{round(cx - rx * 1.3)},{round(cy - ry * 1.9)},{round(rx * 2.6)},{round(ry * 3.1)}' for cx, cy, rx, ry in found['eyes']] + [f'{nx - 22},{ny - 22},44,44'])
    a.zones = a.zones or ','.join(str(v) for v in found['mouth'])
fx, fy, fs = a.face
if fx < 0 or fy < 0 or fx + fs > base.shape[1] or fy + fs > base.shape[0]:
    raise SystemExit('--face is outside the drawing')
WORK = 1024
k = WORK / fs
# the mask, in the face square: white where the picture may change
mask = np.zeros((fs, fs), np.float32)
for z in a.zones.split(';'):
    x, y, w, h = [int(v) for v in z.split(',')]
    cv2.ellipse(mask, (x + w // 2 - fx, y + h // 2 - fy), (w // 2, h // 2), 0, 0, 360, 1.0, -1)
work_img = cv2.resize(base[fy:fy + fs, fx:fx + fs], (WORK, WORK), interpolation=cv2.INTER_LANCZOS4)
work_mask = cv2.resize(mask, (WORK, WORK), interpolation=cv2.INTER_LINEAR)
cv2.imwrite(str(out / '_work.png'), work_img)
cv2.imwrite(str(out / '_mask.png'), (work_mask * 255).astype(np.uint8))
img_name, mask_name = comfy.upload(out / '_work.png'), comfy.upload(out / '_mask.png')
words, negative = comfy.style(a.style)
feather = cv2.GaussianBlur(mask, (0, 0), max(2.0, fs / 90))[..., None]

for name in a.only or list(EXPRESSIONS):
    t0 = time.time()
    prompt = f'{a.subject}, portrait, close-up, face focus, {EXPRESSIONS[name]}, {words}' if name == 'blank' else f'{a.subject}, portrait, close-up, face focus, eyebrows visible through hair, {EXPRESSIONS[name]}, {words}'
    graph = comfy.text_nodes(a.model, prompt, negative + BLANK_NOT if name == 'blank' else negative)
    graph.update({
        '4': {'class_type': 'LoadImage', 'inputs': {'image': img_name}},
        '5': {'class_type': 'LoadImage', 'inputs': {'image': mask_name}},
        '6': {'class_type': 'ImageToMask', 'inputs': {'image': ['5', 0], 'channel': 'red'}},
        '7': {'class_type': 'VAEEncode', 'inputs': {'pixels': ['4', 0], 'vae': ['1', 2]}},
        '8': {'class_type': 'SetLatentNoiseMask', 'inputs': {'samples': ['7', 0], 'mask': ['6', 0]}},
        '9': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['2', 0], 'negative': ['3', 0], 'latent_image': ['8', 0], 'seed': a.seed, 'steps': a.steps, 'cfg': a.cfg, **comfy.SAMPLER, 'denoise': a.denoise}},
        '10': {'class_type': 'VAEDecode', 'inputs': {'samples': ['9', 0], 'vae': ['1', 2]}},
        '11': {'class_type': 'SaveImage', 'inputs': {'images': ['10', 0], 'filename_prefix': f'faces/{name}'}},
    })
    done = cv2.imdecode(np.frombuffer(comfy.run(graph, '11'), np.uint8), cv2.IMREAD_COLOR)
    small = cv2.resize(done, (fs, fs), interpolation=cv2.INTER_AREA).astype(np.float32)
    result = base.copy().astype(np.float32)
    patch = result[fy:fy + fs, fx:fx + fs]
    result[fy:fy + fs, fx:fx + fs] = patch * (1 - feather) + small * feather
    cv2.imwrite(str(out / f'{name}.png'), np.clip(result, 0, 255).astype(np.uint8))
    print(f'{name}.png  {time.time() - t0:.0f} s', flush=True)
(out / '_work.png').unlink(); (out / '_mask.png').unlink()

tiles = []
names = ['base'] + [p.stem for p in sorted(out.glob('*.png')) if p.stem not in ('sheet',)]
for n in names:
    im = base if n == 'base' else cv2.imread(str(out / f'{n}.png'))
    t = cv2.resize(im[fy:fy + fs, fx:fx + fs], (380, 380), interpolation=cv2.INTER_AREA)
    cv2.rectangle(t, (0, 0), (380, 30), (30, 30, 30), -1)
    cv2.putText(t, n, (8, 22), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (255, 255, 255), 1, cv2.LINE_AA)
    tiles.append(t)
while len(tiles) % 4:
    tiles.append(np.full((380, 380, 3), 255, np.uint8))
cv2.imwrite(str(out / 'sheet.png'), np.vstack([np.hstack(tiles[i:i + 4]) for i in range(0, len(tiles), 4)]))
print(f'{out}/sheet.png')
