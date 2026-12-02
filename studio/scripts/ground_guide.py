"""A depth map of open, flat ground for a setting people stand in (from studio/):

    npm run ground -- <out.png> [--horizon 0.45] [--trees 0.05] [--size 1344 768] [--seed 1]

Draw the setting over it with `npm run art -- ... --depth <out.png>`: the picture then keeps a flat ground below a horizon
at a known height. Writes <out>.json beside it, which goes next to the finished background as ground.json:

  {"horizon": 0.45, "floor": [0.62, 0.97]}   fractions of the frame height

The camera stands at eye level, so the horizon runs through the eyes of every standing person, near or far: npm run direct
sizes people in "full" shots from it (a person whose feet are further down the frame is nearer, so larger). "floor" is
the band where feet may go: below it the frame edge, above it people get too small to read.
Depth map: white near, black far. On flat ground seen from eye level nearness grows evenly from the horizon down, so the
ground is a plain vertical ramp; the sky is black, and a band of distant trees sits just above the horizon.
"""
import argparse, json, pathlib

import numpy as np
from PIL import Image, ImageFilter

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('out')
ap.add_argument('--horizon', type=float, default=0.45, help='height of the horizon, a fraction of the frame from the top')
ap.add_argument('--trees', type=float, default=0.05, help='height of the far tree line above the horizon (0 for none)')
ap.add_argument('--size', nargs=2, type=int, default=[1344, 768])
ap.add_argument('--seed', type=int, default=1)
a = ap.parse_args()

W, H = a.size
h = a.horizon * H
y = np.arange(H, dtype=np.float32)[:, None]
depth = np.clip((y - h) / (H - h), 0, 1) * np.ones((1, W), np.float32)
depth = 0.08 + 0.92 * depth * (y >= h)  # the ground starts a little above black, so it reads as ground, not sky
depth[(y < h).ravel(), :] = 0
if a.trees > 0:
    rng = np.random.default_rng(a.seed)
    x = np.arange(W)
    top = np.zeros(W)
    for k in range(1, 7):  # a ragged top: a few overlapping waves
        top += rng.uniform(0.2, 1) / k * np.sin(x / W * np.pi * 2 * k * rng.uniform(1, 3) + rng.uniform(0, 6))
    top = h - a.trees * H * (0.55 + 0.45 * (top - top.min()) / (np.ptp(top) or 1))
    rows = np.arange(H)[:, None]
    depth[(rows >= top[None, :]) & (rows < h)] = 0.06
img = Image.fromarray((depth * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)).convert('RGB')
out = pathlib.Path(a.out)
out.parent.mkdir(parents=True, exist_ok=True)
img.save(out)
floor = [round(a.horizon + (1 - a.horizon) * 0.32, 3), 0.97]
out.with_suffix('.json').write_text(json.dumps({'horizon': a.horizon, 'floor': floor}, indent=1) + '\n', encoding='utf-8')
print(f'{out}  horizon {a.horizon}  floor {floor}')
