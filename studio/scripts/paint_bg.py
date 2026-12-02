"""Turn a reference photo into a painted animation background (local, no credits):

    npm run paint -- <photo> <out.jpg> --crop X Y W H [--size 2400] [--line 0.3]

The crop is in source pixels: choose it so that watermarks, credits and people are outside it, rather than erasing them.
Steps: flatten small detail keeping edges, group tones softly into painted planes, tame blown-out whites, warm the lights and
cool the shadows, then add a thin brown ink line along the strong edges.
"""
import argparse
import cv2
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument('photo'); ap.add_argument('out')
ap.add_argument('--crop', nargs=4, type=int, required=True)
ap.add_argument('--size', type=int, default=2400)
ap.add_argument('--line', type=float, default=0.3)
ap.add_argument('--bands', type=int, default=11)
a = ap.parse_args()

img = cv2.imread(a.photo)
if img is None:
    raise SystemExit(f'cannot read {a.photo}')
x, y, w, h = a.crop
if x < 0 or y < 0 or x + w > img.shape[1] or y + h > img.shape[0]:
    raise SystemExit(f'crop is outside the {img.shape[1]}x{img.shape[0]} image')
img = img[y:y + h, x:x + w]
img = cv2.resize(img, (a.size, round(a.size * h / w)), interpolation=cv2.INTER_LANCZOS4)

# 1. painted planes: remove fine detail, keep the edges
p = cv2.pyrMeanShiftFiltering(img, 5, 9)
p = cv2.edgePreservingFilter(p, flags=cv2.RECURS_FILTER, sigma_s=14, sigma_r=0.12)

lab = cv2.cvtColor(p, cv2.COLOR_BGR2LAB).astype(np.float32)
L = lab[..., 0] / 255
# 2. soft tone bands: a stepped curve mixed with the original, so planes read without hard posterising
stepped = np.round(L * a.bands) / a.bands
stepped = cv2.GaussianBlur(stepped, (0, 0), 3)
L = 0.8 * L + 0.2 * stepped
# 3. tame blown highlights and lift the darkest shadows
L = np.where(L > 0.82, 0.82 + (L - 0.82) * 0.55, L)
L = 0.05 + L * 0.95
lab[..., 0] = np.clip(L, 0, 1) * 255
# 4. warm lights, cool shadows, a little more colour
lab[..., 1] = 128 + (lab[..., 1] - 128) * 1.08
lab[..., 2] = 128 + (lab[..., 2] - 128) * 1.1 + (L - 0.35) * 7
lab[..., 1] += (L - 0.5) * 1.5
p = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR).astype(np.float32)

# 5. ink: difference of Gaussians on the flattened picture, so only structural edges draw
g = cv2.cvtColor(cv2.edgePreservingFilter(img, flags=cv2.RECURS_FILTER, sigma_s=30, sigma_r=0.4), cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
dog = cv2.GaussianBlur(g, (0, 0), 1.1) - cv2.GaussianBlur(g, (0, 0), 2.6)
ink = np.clip((-dog - 0.006) / 0.03, 0, 1)
ink = cv2.GaussianBlur(ink, (0, 0), 0.6)[..., None] * a.line
line_colour = np.array([45, 55, 80], np.float32)  # BGR: a warm dark brown
p = p * (1 - ink) + line_colour * ink

cv2.imwrite(a.out, np.clip(p, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 94])
print(f'{a.out}: {p.shape[1]}x{p.shape[0]}')
