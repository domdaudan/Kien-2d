"""Draw a body pose as an OpenPose skeleton, so AI follows the gesture instead of guessing it from words (from studio/):

    ../.venv/bin/python scripts/skeleton.py <cast_dir> <gesture> <out.png>

Uses the character's parts.json for size. Pass the result to npm run redraw --skeleton. Gestures: see GESTURES; add more there. Each arm is two angles in
degrees from hanging straight down, outward from the body: (upper arm, forearm). Sides are as seen on screen. None keeps that arm down.
"""
import json, math, pathlib, sys

import cv2
import numpy as np

GESTURES = {
    'stand': ((8, 4), (8, 4)),
    'wave': ((115, 160), (8, 4)),
    'panic': ((105, 150), (105, 150)),
    'open': ((35, 95), (35, 95)),
    'point': ((80, 85), (8, 4)),
    'hands_hips': ((40, -40), (40, -40)),
    'hand_up': ((20, 150), (8, 4)),
}
COLOURS = [(255, 0, 0), (255, 85, 0), (255, 170, 0), (255, 255, 0), (170, 255, 0), (85, 255, 0), (0, 255, 0), (0, 255, 85), (0, 255, 170), (0, 255, 255), (0, 170, 255), (0, 85, 255), (0, 0, 255), (85, 0, 255), (170, 0, 255), (255, 0, 255), (255, 0, 170), (255, 0, 85)]
LIMBS = [(1, 2), (1, 5), (2, 3), (3, 4), (5, 6), (6, 7), (1, 8), (8, 9), (9, 10), (1, 11), (11, 12), (12, 13), (1, 0), (0, 14), (14, 16), (0, 15), (15, 17)]


def skeleton(parts, gesture):
    eyes, neck, foot = parts['eyes'], parts['neck'], parts['foot']
    gap = abs(eyes[1]['cx'] - eyes[0]['cx'])
    mid = (eyes[0]['cx'] + eyes[1]['cx']) / 2
    top = neck[1] + gap * 0.35
    half, shoulder_y, length = gap * 2.3, neck[1] + gap * 1.2, gap * 3.5
    hip_y = neck[1] + (foot[1] - neck[1]) * 0.36
    knee_y, ankle_y = hip_y + (foot[1] - hip_y) * 0.5, foot[1] - gap * 0.4
    k = [None] * 18
    k[0] = (mid, eyes[0]['cy'] + gap * 0.4)
    k[1] = (mid, top)
    k[14], k[15] = (eyes[0]['cx'], eyes[0]['cy']), (eyes[1]['cx'], eyes[1]['cy'])
    k[16], k[17] = (mid - gap, eyes[0]['cy']), (mid + gap, eyes[1]['cy'])
    for side, (shoulder, elbow, wrist), (a, b) in ((-1, (2, 3, 4), GESTURES[gesture][0]), (1, (5, 6, 7), GESTURES[gesture][1])):
        sx = mid + side * half
        ex, ey = sx + side * length * math.sin(math.radians(a)), shoulder_y + length * math.cos(math.radians(a))
        k[shoulder], k[elbow] = (sx, shoulder_y), (ex, ey)
        k[wrist] = (ex + side * length * math.sin(math.radians(b)), ey + length * math.cos(math.radians(b)))
    for side, (hip, knee, ankle) in ((-1, (8, 9, 10)), (1, (11, 12, 13))):
        x = mid + side * gap * 1.1
        k[hip], k[knee], k[ankle] = (x, hip_y), (x, knee_y), (x, ankle_y)
    return k, max(4, round(gap * 0.12))


def draw(parts, gesture):
    w, h = parts['size']
    out = np.zeros((h, w, 3), np.uint8)
    k, width = skeleton(parts, gesture)
    for i, (a, b) in enumerate(LIMBS):
        (x1, y1), (x2, y2) = k[a], k[b]
        centre = (round((x1 + x2) / 2), round((y1 + y2) / 2))
        axis = (round(math.hypot(x2 - x1, y2 - y1) / 2), width)
        c = COLOURS[i][::-1]
        cv2.ellipse(out, centre, axis, math.degrees(math.atan2(y2 - y1, x2 - x1)), 0, 360, tuple(int(v * 0.6) for v in c), -1, cv2.LINE_AA)
    for i, p in enumerate(k):
        cv2.circle(out, (round(p[0]), round(p[1])), width, COLOURS[i][::-1], -1, cv2.LINE_AA)
    return out


if __name__ == '__main__':
    if len(sys.argv) != 4 or sys.argv[2] not in GESTURES:
        raise SystemExit(__doc__ + f'\nGestures: {", ".join(GESTURES)}')
    cv2.imwrite(sys.argv[3], draw(json.loads((pathlib.Path(sys.argv[1]) / 'parts.json').read_text()), sys.argv[2]))
