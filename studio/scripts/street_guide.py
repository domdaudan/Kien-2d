"""Build a plain layout of a Vietnamese street for AI to draw over, from numbers (from studio/):

    npm run guide -- <out.png> [--seed 1] [--size 1344 768] [--width 11] [--trees 3]

A real photo holds too much for AI to follow cleanly (people, cars, leaves), and with no layout at all it draws someone else's country. This holds only what makes the place: rows of
narrow tube houses of uneven height, balconies, shop shutters, utility poles and their wires, seen straight along the street. Use with `npm run art -- ... --control <out.png>`. Each --seed is a different street.
"""
import argparse, random

import cv2
import numpy as np

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('out')
ap.add_argument('--seed', type=int, default=1)
ap.add_argument('--size', nargs=2, type=int, default=[1344, 768])
ap.add_argument('--width', type=float, default=15, help='metres between the two rows of houses')
ap.add_argument('--trees', type=int, default=3)
a = ap.parse_args()
rng = random.Random(a.seed)
W, H = a.size
canvas = np.full((H, W), 235, np.uint8)  # the sky
CX, HORIZON, F, EYE = W * 0.5, H * 0.62, W * 0.62, 1.5
ROAD, FLOOR = a.width / 2, 3.3


def at(x, y, z):
    return int(CX + F * x / z), int(HORIZON - F * (y - EYE) / z)


def face(points, shade):
    cv2.fillPoly(canvas, [np.array(points, np.int32)], int(shade), cv2.LINE_AA)


def wall(x, y0, y1, z0, z1, shade):
    """A rectangle on a house front, along the street."""
    face([at(x, y0, z0), at(x, y1, z0), at(x, y1, z1), at(x, y0, z1)], shade)


face([(0, H), (W, H), (W, int(HORIZON)), (0, int(HORIZON))], 150)  # the ground
face([at(-ROAD + 2.2, 0, 400), at(ROAD - 2.2, 0, 400), at(ROAD - 2.2, 0, 2.2), at(-ROAD + 2.2, 0, 2.2)], 95)  # the road, with a sidewalk on each side

for side in (-1, 1):
    x = side * ROAD
    houses, z = [], 9.0
    while z < 150:
        width = rng.uniform(3.4, 4.6)
        houses.append((z, z + width, rng.choice((2, 3, 3, 4, 4, 5, 6)), rng.choice((175, 195, 215, 165, 205))))
        z += width
    for i, (z0, z1, storeys, shade) in reversed(list(enumerate(houses))):
        top = storeys * FLOOR
        nearer = houses[i - 1][2] * FLOOR if i else 0
        # a house taller than the one in front shows its bare side wall
        if top > nearer:
            face([at(x, nearer, z0), at(x, top, z0), at(x + side * 7, top, z0), at(x + side * 7, nearer, z0)], shade - 25)
        wall(x, 0, top, z0, z1, shade)
        margin = (z1 - z0) * 0.18
        # the shop: a shutter, and a blank sign above it
        wall(x, 0.1, 2.5, z0 + margin * 0.5, z1 - margin * 0.5, 120 if i % 2 else 70)
        wall(x, 2.6, 3.2, z0 + 0.1, z1 - 0.1, rng.choice((250, 60, 230)))
        for floor in range(1, storeys):
            base = floor * FLOOR
            wall(x, base + 0.9, base + 2.5, z0 + margin, z1 - margin, 55)  # the window
            face([at(x + side * -0.6, base + 0.15, z0 + 0.3), at(x, base + 0.15, z0 + 0.3), at(x, base + 0.15, z1 - 0.3), at(x + side * -0.6, base + 0.15, z1 - 0.3)], 245)  # the balcony floor
            wall(x - side * 0.6, base + 0.15, base + 1.15, z0 + 0.3, z1 - 0.3, 130)  # its rail
    # utility poles on the sidewalk, and the wires between them
    z, last = 11 + rng.uniform(0, 5), None
    while z < 110:
        px = side * (ROAD - 1.6)
        p0, p1 = at(px, 0, z), at(px, 9.5, z)
        cv2.line(canvas, p0, p1, 20, max(2, int(F * 0.28 / z)), cv2.LINE_AA)
        cv2.line(canvas, at(px - 1, 8.8, z), at(px + 1, 8.8, z), 20, max(1, int(F * 0.1 / z)), cv2.LINE_AA)
        for lift in (0, 0.5, 1.0):
            here = at(px, 8.0 + lift, z)
            if last:
                there = at(px, 8.0 + lift, last)
                mid = ((here[0] + there[0]) // 2, (here[1] + there[1]) // 2 + 6)
                cv2.polylines(canvas, [np.array([here, mid, there], np.int32)], False, 25, 1, cv2.LINE_AA)
        last, z = z, z + rng.uniform(22, 30)
    for _ in range(a.trees):
        z = rng.uniform(16, 70)
        c = at(side * (ROAD - 1.2), 5.2, z)
        cv2.ellipse(canvas, c, (int(F * 2.2 / z), int(F * 2.0 / z)), 0, 0, 360, 110, -1, cv2.LINE_AA)
        cv2.line(canvas, at(side * (ROAD - 1.2), 0, z), at(side * (ROAD - 1.2), 4, z), 60, max(2, int(F * 0.2 / z)), cv2.LINE_AA)
cv2.imwrite(a.out, canvas)
print(a.out)
