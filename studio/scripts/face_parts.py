"""Find a face's parts in a front-facing drawing on a plain background, so nobody has to type positions.

    ../.venv/bin/python scripts/face_parts.py <drawing.png> [<check.png>]

Prints the positions and, with a second path, draws them on a crop to look at. `npm run prep` and `npm run faces` use it when their
position options are left out. It reads the drawing's shapes and knows nothing about any character; the result must still be looked at.
"""
import json, sys

import cv2
import numpy as np


def figure_alpha(img, tolerance=10):
    """255 on the figure, 0 on the background: floods from the top and side edges, so white inside the outline (a shirt) stays. Not from the
    bottom edge: a figure cropped there would flood from its own clothes, and the background below a standing figure is reached from the sides."""
    h, w = img.shape[:2]
    mask = np.zeros((h + 2, w + 2), np.uint8)
    t = (tolerance,) * 3
    flags = cv2.FLOODFILL_MASK_ONLY | cv2.FLOODFILL_FIXED_RANGE | (255 << 8)
    for x in range(0, w, 4):
        cv2.floodFill(img, mask, (x, 0), 0, t, t, flags)
    for y in range(0, h, 4):
        for x in (0, w - 1):
            cv2.floodFill(img, mask, (x, y), 0, t, t, flags)
    return 255 - mask[1:-1, 1:-1]


def _face_skin(img, alpha):
    """The face: the largest bright, low-colour patch in the top of the figure. Returns its colour and its mask."""
    ys, xs = np.where(alpha > 128)
    top, bottom = ys.min(), ys.max()
    head_h = int((bottom - top) * 0.32)
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    light = ((hsv[..., 2] > 200) & (hsv[..., 1] >= 5) & (hsv[..., 1] < 70) & (alpha > 200)).astype(np.uint8)  # skin has a tint; paper-white cloth has none
    light[top + head_h:] = 0
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(light, cv2.MORPH_OPEN, kernel))
    if n < 2 or stats[1:, cv2.CC_STAT_AREA].max() < (bottom - top) ** 2 * 0.002:  # very pale skin has no tint to go by
        light = ((hsv[..., 2] > 200) & (hsv[..., 1] < 70) & (alpha > 200)).astype(np.uint8)
        light[top + head_h:] = 0
        n, labels, stats, _ = cv2.connectedComponentsWithStats(cv2.morphologyEx(light, cv2.MORPH_OPEN, kernel))
    if n < 2:
        raise SystemExit('no face found: is this a front-facing drawing on a plain background?')
    # a white shirt can be larger than the face: of the patches of real size, the face is the one nearest the top
    largest = stats[1:, cv2.CC_STAT_AREA].max()
    big = [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] > largest * 0.25]
    best = min(big, key=lambda i: stats[i, cv2.CC_STAT_TOP])
    face = (labels == best).astype(np.uint8)
    return np.median(img[face > 0], axis=0), face


def face_hull(img, alpha):
    """The face's skin colour, and its convex outline: the jaw's ink line lies just outside it."""
    skin, face = _face_skin(img, alpha)
    hull = np.zeros(face.shape, np.uint8)
    cv2.fillConvexPoly(hull, cv2.convexHull(cv2.findNonZero(face)), 1)
    return skin, hull


def locate(img, alpha=None):
    """Positions in the drawing's pixels: eyes (cx, cy, rx, ry, left to right), mouth (x, y, w, h), nose (x, y), neck (x, y), face square (x, y, size)."""
    alpha = figure_alpha(img) if alpha is None else alpha
    skin, face = _face_skin(img, alpha)
    pts = cv2.findNonZero(face)
    hull = np.zeros(face.shape, np.uint8)
    cv2.fillConvexPoly(hull, cv2.convexHull(pts), 1)
    x0, y0, fw, fh = cv2.boundingRect(pts)
    not_skin = (np.abs(img.astype(np.float32) - skin).sum(axis=2) > 60).astype(np.uint8)
    # the eyes are the two roundest solid shapes side by side: an iris survives eroding, and it is round where hair, brows and lash arcs are not.
    # Eroding cuts the bridges where a lash touches a strand. An eye may touch the face's edge, so this looks at shapes of the hull, not holes in it.
    pairs = []
    for divisor in (40, 24, 14):
        cut = max(5, round(fw / divisor)) | 1
        core = cv2.erode(not_skin & hull, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (cut, cut)))
        contours, _ = cv2.findContours(core, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        blobs = []
        for c in contours:
            area, perimeter = cv2.contourArea(c), cv2.arcLength(c, True)
            bx, by, bw, bh = cv2.boundingRect(c)
            if area < 20 or perimeter == 0 or bw > fw * 0.4 or bh > fw * 0.4:
                continue
            round_ = 4 * np.pi * area / perimeter ** 2
            if round_ > 0.55:
                blobs.append((area, bx + bw / 2, by + bh / 2, round_))
        for i, a in enumerate(blobs):
            for b in blobs[i + 1:]:
                if abs(a[2] - b[2]) < fw * 0.14 and fw * 0.2 < abs(a[1] - b[1]) < fw * 0.8 and max(a[2], b[2]) < y0 + fh * 0.75 and 0.4 < a[0] / b[0] < 2.5:
                    pairs.append((min(a[0], b[0]) * min(a[3], b[3]), a, b))
        if pairs:
            break
    if not pairs:
        raise SystemExit('no pair of eyes found: pass --eyes by hand')
    _, a, b = max(pairs, key=lambda p: p[0])
    (lx, ly), (rx, ry) = sorted(((a[1], a[2]), (b[1], b[2])))
    gap = rx - lx
    eye_rx, eye_ry = gap * 0.48, gap * 0.43
    # the jaw: the face's lowest point, where it narrows to the chin
    chin_x = float(np.median(np.where(face[y0 + fh - 3])[0]))
    chin_y = y0 + fh
    mid_x, mid_y = (lx + rx) / 2, (ly + ry) / 2
    tilt = (ry - ly) / gap
    # the mouth: the widest thin mark below the eyes; if the drawing's mark is too faint to survive, two-thirds of the way down to the chin
    below = (not_skin > 0) & (hull > 0)
    band = np.zeros_like(below)
    span_y0, span_y1 = int(mid_y + (chin_y - mid_y) * 0.42), int(chin_y - fh * 0.04)
    band[span_y0:span_y1, int(mid_x - gap * 0.55):int(chin_x + gap * 0.55)] = True
    edge = cv2.morphologyEx(hull, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * cut + 1, 2 * cut + 1)))
    n2, lab2, st2, cen2 = cv2.connectedComponentsWithStats((below & band & (edge == 0)).astype(np.uint8))
    marks = [(st2[i, cv2.CC_STAT_WIDTH], *cen2[i]) for i in range(1, n2) if st2[i, cv2.CC_STAT_AREA] > 12]
    if marks:
        _, mx, my = max(marks)
    else:
        mx, my = (mid_x + chin_x) / 2, mid_y + (chin_y - mid_y) * 0.68
    mw, mh = gap * 0.78, gap * 0.52
    # the nose: the mark nearest the middle between the eyes and the mouth, if the drawing has one
    n3, _, st3, cen3 = cv2.connectedComponentsWithStats((not_skin & hull).astype(np.uint8))
    nose_at = np.array([(mid_x + mx) / 2, (mid_y + my) / 2])
    noses = [cen3[i] for i in range(1, n3) if st3[i, cv2.CC_STAT_AREA] < gap * gap * 0.05 and np.linalg.norm(cen3[i] - nose_at) < gap * 0.4 and mid_y + gap * 0.15 < cen3[i][1] < my - gap * 0.1]
    nose = min(noses, key=lambda c: np.linalg.norm(c - nose_at)) if noses else nose_at
    size = int(gap * 3.8)
    fx = max(0, min(img.shape[1] - size, int(mid_x - size / 2)))
    fy = max(0, min(img.shape[0] - size, int(mid_y - size * 0.5)))
    return {
        'eyes': [[round(lx), round(ly), round(eye_rx), round(eye_ry)], [round(rx), round(ry), round(eye_rx), round(eye_ry)]],
        'mouth': [round(mx - mw / 2), round(my - mh / 2), round(mw), round(mh)],
        'nose': [round(float(nose[0])), round(float(nose[1]))],
        'neck': [round(chin_x), round(chin_y + gap * 0.08)],  # just below the jaw's outline
        'face': [fx, fy, size],
        'tilt': round(float(np.degrees(np.arctan(tilt))), 1),
        'skin': [int(v) for v in skin],
    }


def draw(img, p, path):
    fx, fy, fs = p['face']
    out = img.copy()
    for cx, cy, rx, ry in p['eyes']:
        cv2.ellipse(out, (cx, cy), (rx, ry), 0, 0, 360, (0, 200, 0), 2)
    x, y, w, h = p['mouth']
    cv2.rectangle(out, (x, y), (x + w, y + h), (200, 0, 200), 2)
    cv2.drawMarker(out, tuple(p['nose']), (0, 0, 255), cv2.MARKER_CROSS, 24, 2)
    cv2.drawMarker(out, tuple(p['neck']), (255, 0, 0), cv2.MARKER_CROSS, 24, 2)
    cv2.imwrite(path, out[fy:fy + fs, fx:fx + fs])


if __name__ == '__main__':
    im = cv2.imread(sys.argv[1])
    if im is None:
        raise SystemExit(f'cannot read {sys.argv[1]}')
    found = locate(im)
    print(json.dumps(found))
    if len(sys.argv) > 2:
        draw(im, found, sys.argv[2])
