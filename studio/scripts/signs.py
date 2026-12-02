"""Put real words on a background, in the picture's perspective (from studio/):

    npm run signs -- <drawing.png> <signs.json> <out.png>

AI cannot write: Vietnamese comes out as blurred shapes with the wrong marks, so signs are drawn blank and the words go on here. signs.json is a list of
    {"quad": [[x, y] top left, top right, bottom right, bottom left], "text": "PHỞ BÒ", "color": "#ffffff", "plate": "#1f5fa8", "font": "black"}
quad: the board's four corners in the drawing's pixels, read off a gridded crop. plate: paints the board too; without it the words go straight on what is there. font: "bold" or "black".
Use names of no real business. Keep the blank drawing, and its signs.json, beside the result.
"""
import json, pathlib, sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

SHARED = pathlib.Path(__file__).parent.parent.parent / 'library' / 'fonts'
FONTS = {'bold': SHARED / 'BeVietnamPro-Bold.ttf', 'black': SHARED / 'BeVietnamPro-Black.ttf'}
INK = (27, 24, 28, 255)
GROW = 4  # drawn larger and brought down, so small letters keep their marks


def board(sign, w, h):
    picture = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(picture)
    if sign.get('plate'):
        draw.rectangle((0, 0, w - 1, h - 1), fill=sign['plate'], outline=INK, width=max(3, h // 22))
    path = FONTS[sign.get('font', 'bold')]
    size = int(h * 0.74)
    while True:
        font = ImageFont.truetype(path, size)
        x0, y0, x1, y1 = draw.textbbox((0, 0), sign['text'], font=font)
        if (x1 - x0 <= w * 0.86 and y1 - y0 <= h * 0.8) or size < 8:
            break
        size -= 2
    draw.text(((w - (x1 - x0)) / 2 - x0, (h - (y1 - y0)) / 2 - y0), sign['text'], font=font, fill=sign.get('color', '#ffffff'))
    return np.array(picture)


if len(sys.argv) != 4:
    raise SystemExit(__doc__)
out = cv2.imread(sys.argv[1]).astype(np.float32)
h, w = out.shape[:2]
for sign in json.load(open(sys.argv[2], encoding='utf-8')):
    quad = np.array(sign['quad'], np.float32)
    bw = int(max(np.linalg.norm(quad[1] - quad[0]), np.linalg.norm(quad[2] - quad[3]))) * GROW
    bh = int(max(np.linalg.norm(quad[3] - quad[0]), np.linalg.norm(quad[2] - quad[1]))) * GROW
    art = board(sign, bw, bh).astype(np.float32)
    art[..., :3] = art[..., 2::-1].copy()  # RGB to the BGR of the drawing
    art[..., :3] *= art[..., 3:] / 255  # so the soft edges carry no dark fringe
    matrix = cv2.getPerspectiveTransform(np.array([[0, 0], [bw, 0], [bw, bh], [0, bh]], np.float32), quad)
    # brought down in steps inside warpPerspective would alias: blur to the final size first
    art = cv2.GaussianBlur(art, (0, 0), GROW / 2.6)
    flat = cv2.warpPerspective(art, matrix, (w, h), flags=cv2.INTER_LINEAR)
    out = flat[..., :3] + out * (1 - flat[..., 3:] / 255)
cv2.imwrite(sys.argv[3], np.clip(out, 0, 255).astype(np.uint8))
print(sys.argv[3])
