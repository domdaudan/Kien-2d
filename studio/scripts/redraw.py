"""Have AI redraw one part of a drawing, such as the clothes, leaving the rest untouched (from studio/):

    npm run redraw -- <drawing.png> <out_dir> <name> "<what the part should be>" --style <style> --pale X,Y,W,H [--denoise 0.85] [--seeds 1 2]

--pale redraws the pale flat area inside that box (a white shirt, say); --zones "X,Y,W,H;..." redraws those ellipses instead. Both can be used
together. Pixels of the drawing. Writes <out_dir>/<name>_<seed>.png, the same size as the drawing. Use it in place of pixel filters.

--tint "#RRGGBB" recolours the area with no AI, keeping every line, for a colour that must match exactly (AI cannot turn a white area dark at
partial denoise, and at full denoise it redraws the shape): --keep "X,Y,W,H;..." leaves the pale shapes centred there, such as a collar.
"""
import argparse, pathlib

import cv2
import numpy as np

import comfy
import face_parts

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('drawing'); ap.add_argument('out'); ap.add_argument('name'); ap.add_argument('prompt')
ap.add_argument('--style', required=True)
ap.add_argument('--pale')
ap.add_argument('--zones')
ap.add_argument('--poly', help='outlines to redraw, "x,y x,y x,y;..."')
ap.add_argument('--crop', help='"X,Y,SIZE": work on this square at full resolution, for sharp detail such as hands on a large drawing')
ap.add_argument('--backdrop', help='"#RRGGBB": put the figure on this flat colour first, one that is nowhere on the figure: pale skin and white clothes then separate cleanly from it (npm run pose)')
ap.add_argument('--skeleton', help='an image from scripts/skeleton.py, the same size as the drawing: AI follows this body pose')
ap.add_argument('--tint')
ap.add_argument('--keep')
ap.add_argument('--denoise', type=float, default=0.85)
ap.add_argument('--seeds', nargs='+', type=int, default=[1])
ap.add_argument('--steps', type=int, default=28)
ap.add_argument('--cfg', type=float, default=5.0)
ap.add_argument('--model', default=comfy.MODEL)
a = ap.parse_args()
if not (a.pale or a.zones or a.poly):
    raise SystemExit('say what to redraw: --pale, --zones or --poly')
base = cv2.imread(a.drawing)
if base is None:
    raise SystemExit(f'cannot read {a.drawing}')
h, w = base.shape[:2]
if a.backdrop:
    colour = np.array([int(a.backdrop[i:i + 2], 16) for i in (5, 3, 1)], np.float32)
    figure = cv2.GaussianBlur(cv2.erode(face_parts.figure_alpha(base, 14), np.ones((3, 3), np.uint8)), (0, 0), 0.7)[..., None] / 255.0
    base = (base * figure + colour * (1 - figure)).astype(np.uint8)
    a.prompt += ', plain solid green background, simple background'
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
comfy.warn_unapproved_style(out)

mask = np.zeros((h, w), np.uint8)
if a.pale:
    x, y, bw, bh = [int(v) for v in a.pale.split(',')]
    hsv = cv2.cvtColor(base, cv2.COLOR_BGR2HSV)
    pale = ((hsv[..., 1] < 18) & (hsv[..., 2] > 215)).astype(np.uint8)  # skin has more colour than this, so arms stay
    box = np.zeros_like(pale); box[y:y + bh, x:x + bw] = 1
    area = cv2.morphologyEx(pale & box, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    if a.keep:
        num, labels, _, centres = cv2.connectedComponentsWithStats(area)
        for z in a.keep.split(';'):
            kx, ky, kw, kh = [int(v) for v in z.split(',')]
            for i in range(1, num):
                if kx <= centres[i][0] <= kx + kw and ky <= centres[i][1] <= ky + kh:
                    area[labels == i] = 0
    mask |= area
    # the thin creases inside the area go with it; the outline stays, because it lies at the area's edge
    if not a.tint:
        mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
for z in (a.zones.split(';') if a.zones else []):
    x, y, bw, bh = [int(v) for v in z.split(',')]
    cv2.ellipse(mask, (x + bw // 2, y + bh // 2), (bw // 2, bh // 2), 0, 0, 360, 1, -1)
for line in (a.poly.split(';') if a.poly else []):
    cv2.fillPoly(mask, [np.array([[int(v) for v in pt.split(',')] for pt in line.split()], np.int32)], 1)
if not mask.any():
    raise SystemExit('nothing to redraw: the box holds no pale flat area')
if a.tint:
    # multiplying keeps the lines: ink stays dark and only the pale fill takes the colour
    colour = np.array([int(a.tint[i:i + 2], 16) for i in (5, 3, 1)], np.float32) / 255
    soft = cv2.GaussianBlur(cv2.dilate(mask, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), 0.8)[..., None]
    path = out / f'{a.name}.png'
    cv2.imwrite(str(path), np.clip(base * (1 - soft) + base * colour * soft, 0, 255).astype(np.uint8))
    print(path)
    raise SystemExit(0)
work_img, work_mask = out / f'_{a.name}_work.png', out / f'_{a.name}_mask.png'
cx, cy, cs = [int(v) for v in a.crop.split(',')] if a.crop else (0, 0, 0)
WORK = 1024
if a.crop and mask.sum() != mask[cy:cy + cs, cx:cx + cs].sum():
    raise SystemExit(f'the area to redraw runs outside --crop {a.crop}: the part left out would stay as it is')
if a.crop:
    cv2.imwrite(str(work_img), cv2.resize(base[cy:cy + cs, cx:cx + cs], (WORK, WORK), interpolation=cv2.INTER_LANCZOS4))
    cv2.imwrite(str(work_mask), cv2.resize(mask[cy:cy + cs, cx:cx + cs] * 255, (WORK, WORK), interpolation=cv2.INTER_LINEAR))
else:
    cv2.imwrite(str(work_img), base)
    cv2.imwrite(str(work_mask), mask * 255)
img_name, mask_name = comfy.upload(work_img), comfy.upload(work_mask)
bones_name = None
if a.skeleton:
    bones = cv2.imread(a.skeleton)
    work_bones = out / f'_{a.name}_bones.png'
    cv2.imwrite(str(work_bones), cv2.resize(bones[cy:cy + cs, cx:cx + cs], (WORK, WORK), interpolation=cv2.INTER_AREA) if a.crop else bones)
    bones_name = comfy.upload(work_bones)
    work_bones.unlink()
words, negative = comfy.style(a.style)
feather = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 1.5)[..., None]

for seed in a.seeds:
    graph = comfy.text_nodes(a.model, f'{a.prompt}, {words}', negative)
    graph.update({
        '4': {'class_type': 'LoadImage', 'inputs': {'image': img_name}},
        '5': {'class_type': 'LoadImage', 'inputs': {'image': mask_name}},
        '6': {'class_type': 'ImageToMask', 'inputs': {'image': ['5', 0], 'channel': 'red'}},
        '7': {'class_type': 'VAEEncode', 'inputs': {'pixels': ['4', 0], 'vae': ['1', 2]}},
        '8': {'class_type': 'SetLatentNoiseMask', 'inputs': {'samples': ['7', 0], 'mask': ['6', 0]}},
        '9': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['2', 0], 'negative': ['3', 0], 'latent_image': ['8', 0], 'seed': seed, 'steps': a.steps, 'cfg': a.cfg, **comfy.SAMPLER, 'denoise': a.denoise}},
        '10': {'class_type': 'VAEDecode', 'inputs': {'samples': ['9', 0], 'vae': ['1', 2]}},
        '11': {'class_type': 'SaveImage', 'inputs': {'images': ['10', 0], 'filename_prefix': f'redraw/{a.name}'}},
    })
    if bones_name:
        graph['20'] = {'class_type': 'LoadImage', 'inputs': {'image': bones_name}}
        ctl = comfy.add_pose(graph, 21, ['20', 0])
        graph['9']['inputs'].update({'positive': [ctl, 0], 'negative': [ctl, 1]})
    done = cv2.imdecode(np.frombuffer(comfy.run(graph, '11'), np.uint8), cv2.IMREAD_COLOR)
    if a.crop:
        whole = base.copy()
        whole[cy:cy + cs, cx:cx + cs] = cv2.resize(done, (cs, cs), interpolation=cv2.INTER_AREA)
        done = whole
    elif done.shape[:2] != (h, w):
        done = cv2.resize(done, (w, h), interpolation=cv2.INTER_AREA)
    result = base * (1 - feather) + done * feather
    path = out / f'{a.name}_{seed}.png'
    cv2.imwrite(str(path), np.clip(result, 0, 255).astype(np.uint8))
    print(path, flush=True)
work_img.unlink(); work_mask.unlink()
