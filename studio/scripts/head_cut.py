"""Separate a character's moving head from the still body (from studio/):

    ../.venv/bin/python scripts/head_cut.py <cast_dir>

Writes <cast_dir>/head.png and body.png, and draws check_head.png: what moves in red, to look at. `npm run prep` does this for a new character, and
`npm run pose` takes the same head out of every pose.

The cut follows the jaw, not a straight line: a collar can rise as high as the chin, and anything in the head layer turns with the head. Below the jaw only
loose pieces of the head stay in it, such as the end of a lock of hair. The neck belongs to the body, carried up behind the jaw so a turning head never opens a gap.
"""
import json, pathlib, sys

import cv2
import numpy as np

import face_parts

FADE = 0.5   # hair beside the face fades out over this many eye-gaps below the chin, into the same hair on the body
BEHIND = 0.25   # how far the body continues up behind the jaw, in eye-gaps: more than the head moves


def head_alpha(bgra, parts):
    """The head as an alpha: 255 where it is the only thing there, fading on hair that runs on into the body."""
    img, alpha = bgra[..., :3], bgra[..., 3]
    nx, ny = parts['neck']
    gap = abs(parts['eyes'][1]['cx'] - parts['eyes'][0]['cx'])
    _, hull = face_parts.face_hull(img, alpha)
    h, w = alpha.shape
    limit = np.full(w, ny, np.int32)  # beside the face everything above the chin is head
    face = np.where(hull.any(axis=0))[0]
    # the jaw's own outline lies just outside the skin
    limit[face] = [int(np.where(hull[:, x])[0].max()) + round(gap * 0.08) for x in face]
    core = (np.arange(h)[:, None] <= limit) & (alpha > 0)
    # what no longer touches the body is a piece of the head, such as a stray line of the jaw
    rest = ((alpha > 128) & ~core).astype(np.uint8)
    _, labels = cv2.connectedComponents(rest)
    # the clothes below the neck hold the body's piece, whatever the neck itself shows there
    below = labels[min(h - 1, ny + gap * 2), max(0, nx - gap):nx + gap]
    keep = int(np.bincount(below[below > 0]).argmax()) if below.any() else 0
    core |= (rest > 0) & (labels != keep)
    out = np.where(core, 255, 0).astype(np.float32)
    # hair running on past the chin beside the face fades out, as hair covers hair there
    fade = np.clip(1 - (np.arange(h, dtype=np.float32) - ny) / (gap * FADE), 0, 1)[:, None]
    beside = ~hull.any(axis=0)[None, :] & (np.arange(h)[:, None] > ny) & (alpha > 0)
    out[beside & ~core] = np.broadcast_to(fade * 255, (h, w))[beside & ~core]
    return np.minimum(cv2.GaussianBlur(out, (0, 0), 0.7).round(), alpha).astype(np.uint8)


def body_of(bgra, head, parts):
    """A drawing with the head taken out: the neck, and whatever else lies under the jaw, carried up behind it, column by column."""
    out = bgra.copy()
    head_solid = (head > 250).astype(np.uint8)
    reach = round(abs(parts['eyes'][1]['cx'] - parts['eyes'][0]['cx']) * BEHIND)
    # the body stays on under the head's edge, as one sheet under another, or the background shows through wherever that edge moves away
    kept = cv2.morphologyEx(((bgra[..., 3] > 128) & (head_solid == 0)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7), np.uint8))
    under = cv2.dilate(kept, np.ones((reach, reach), np.uint8))
    # the head's soft edge goes too on the figure's outline, or a thin line stays behind
    outer = cv2.dilate((bgra[..., 3] == 0).astype(np.uint8), np.ones((9, 9), np.uint8))
    out[..., 3][((head_solid | (cv2.dilate(head_solid, np.ones((5, 5), np.uint8)) & outer)) > 0) & (under == 0)] = 0
    for x in np.where(head_solid.any(axis=0))[0]:
        at = int(np.where(head_solid[:, x])[0].max()) + 2
        if at < out.shape[0] and out[at, x, 3] > 128:
            out[at - reach:at, x] = out[at, x]
    count, labels, stats, _ = cv2.connectedComponentsWithStats((out[..., 3] > 0).astype(np.uint8))
    out[..., 3][labels != 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))] = 0  # hair tips the edge left behind
    return out


def cut(cast):
    cast = pathlib.Path(cast)
    parts = json.loads((cast / 'parts.json').read_text())
    base = cv2.imread(str(cast / 'base.png'), cv2.IMREAD_UNCHANGED)
    head = head_alpha(base, parts)
    cv2.imwrite(str(cast / 'head.png'), np.dstack([base[..., :3], head]))
    cv2.imwrite(str(cast / 'body.png'), body_of(base, head, parts))
    k = (head[..., None] / 255.0) * 0.55
    show = base[..., :3] * (1 - k) + np.array((60, 60, 255)) * k
    cv2.imwrite(str(cast / 'check_head.png'), show.astype(np.uint8)[:parts['neck'][1] + 300])
    return head


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    cut(sys.argv[1])
    print(f'{sys.argv[1]}: head.png, body.png. Look at {sys.argv[1]}/check_head.png')
