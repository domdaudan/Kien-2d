"""Cut a thing drawn on a flat backdrop out of it (from studio/):

    npm run cutout -- <drawing.png> <out.png> [--trim] [--no-peel]

Writes the same picture with a clear background; --trim also cuts it down to the thing itself, for props. Everything that needs a clean edge uses this: `npm run pose` too.
--no-peel: the edge is clean, with no pale sticker rim to take off. Use it whenever you can: peeling gets in through any gap in the outline and eats pale skin and clothes.
"""
import sys

import cv2
import numpy as np

import face_parts


def small_holes(alpha):
    """Small holes inside the figure are mistakes: a real gap, such as between an arm and the body, is much larger."""
    h, w = alpha.shape
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha < 128).astype(np.uint8))
    holes = np.zeros((h, w), np.uint8)
    for i in range(1, count):
        x0, y0, bw, bh, area = stats[i]
        if 0 < area < 4000 and x0 > 0 and y0 > 0 and x0 + bw < w and y0 + bh < h:
            holes[labels == i] = 1
    return holes


def is_chroma(img):
    return cv2.cvtColor(img[:10, :10], cv2.COLOR_BGR2HSV)[5, 5, 1] > 110


def chroma(img, peel=True):
    """On a saturated backdrop the colour alone tells figure from background, whatever the outlines do. Returns the picture, its alpha, the specks shut inside the figure and where the backdrop's colour is."""
    img = img.copy()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.int16)
    corner = hsv[5, 5]
    near = (np.abs(hsv[..., 0] - corner[0]) < 14) & (hsv[..., 1] > 70) & (hsv[..., 2] > 60)
    alpha = cv2.morphologyEx((~near).astype(np.uint8) * 255, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    alpha = cv2.erode(alpha, np.ones((3, 3), np.uint8))
    # AI often leaves a pale sticker rim around the figure: peel pale pixels off the edge, layer by layer; the ink line stops it
    pale = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) > 150
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    # a speck of backdrop inside the clothes is shut first: peeling only works from the outside, or it eats its way out of the speck and leaves a blur
    specks = small_holes(alpha)
    alpha[specks > 0] = 255
    for _ in range(20 if peel else 0):
        edge = (alpha > 0) & (cv2.erode(alpha, np.ones((3, 3), np.uint8)) == 0)
        alpha[edge & pale] = 0
    alpha = cv2.dilate(alpha, np.ones((3, 3), np.uint8))
    tinted = (np.abs(hsv[..., 0] - corner[0]) < 22) & (hsv[..., 1] > 28)  # weak traces of the backdrop near the edge go too
    alpha[tinted & (cv2.dilate(255 - alpha, np.ones((25, 25), np.uint8)) > 0)] = 0
    # the backdrop's colour on soft edges goes grey, so no green rim shows on a scene
    spill = (cv2.dilate(255 - alpha, np.ones((7, 7), np.uint8)) > 0) & (alpha > 0) & (img[..., 1].astype(np.int16) > np.maximum(img[..., 0], img[..., 2]).astype(np.int16))
    img[spill, 1] = np.maximum(img[..., 0], img[..., 2])[spill]
    return img, alpha, specks, near


def finish(img, alpha, specks, near):
    """Shuts what is left inside the figure. Holes are filled from their surroundings: only the pixels that are really wrong, as the rest of a hole is good drawing."""
    holes = small_holes(alpha) | specks
    if holes.any():
        wrong = holes & near.astype(np.uint8)
        if wrong.any():
            img = cv2.inpaint(img, cv2.dilate(wrong, np.ones((3, 3), np.uint8)), 3, cv2.INPAINT_TELEA)
        alpha[holes > 0] = 255
    # scraps are islands: only the figure itself stays
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > 128).astype(np.uint8))
    alpha[labels != 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))] = 0
    return img, alpha


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    peel = '--no-peel' not in sys.argv
    if len(args) != 2:
        raise SystemExit(__doc__)
    picture = cv2.imread(args[0])
    if picture is None:
        raise SystemExit(f'cannot read {args[0]}')
    if is_chroma(picture):
        picture, a, specks, near = chroma(picture, peel)
        picture, a = finish(picture, cv2.morphologyEx(a, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)), specks, near)
    else:  # AI often paints a soft flat background instead: it is followed in from the edges, up to the outline
        a = cv2.erode(face_parts.figure_alpha(picture, 16), np.ones((3, 3), np.uint8))
        light = cv2.cvtColor(picture, cv2.COLOR_BGR2GRAY) > 105
        for _ in range(16 if peel else 0):  # and the sticker rim AI leaves goes up to the ink line
            a[(a > 0) & (cv2.erode(a, np.ones((3, 3), np.uint8)) == 0) & light] = 0
        picture, a = finish(picture, a, np.zeros(a.shape, np.uint8), np.zeros(a.shape, bool))
    layer = np.dstack([picture, cv2.GaussianBlur(a, (0, 0), 0.7)])
    if '--trim' in sys.argv:
        x, y, bw, bh = cv2.boundingRect(cv2.findNonZero(a))
        layer = layer[y:y + bh, x:x + bw]
    cv2.imwrite(args[1], layer)
    print(args[1])
