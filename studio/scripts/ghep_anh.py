"""Assemble a clip from held drawings plus small patches (mouth, eyes), on a timeline (from studio/):

    ../.venv/bin/python scripts/ghep_anh.py <timeline.json> <out.mp4> [--compare]

timeline.json (paths relative to the file):
{
  "fps": 30, "size": [1080, 600],
  "audio": {"src": "ref.mp4", "start": 9.03, "end": 18.67},          # optional: cut from this file
  "ref": {"src": "ref.mp4", "start": 9.03, "crop": [0, 685, 1080, 600]}, # optional: --compare stacks it above
  "patches": {"lan_open": {"base": "a.png", "img": "a_open.png", "box": [x0, y0, x1, y1]}},
  "shots": [{"start": 0, "end": 5.54,
             "holds": [{"t": 0, "img": "a.png"}, {"t": 3.6, "img": "b.png"}],
             "flap": [{"patch": "lan_open", "spans": [[0.1, 0.9], [1.0, 3.5]], "every": 4}],
             "show": [{"patch": "minh_blink", "spans": [[0.9, 1.03]]}]}]
}
Times are seconds from the clip's start. A hold lasts until the next one. A patch is the part of `img` that differs from `base`
inside `box` (the drawing's pixels, around a mouth or the eyes), feathered and pasted over the frame, only while the held drawing
is its `base` (or one of them, when `base` is a list: a blink kept on every head pose): so a mouth opens and closes without
the rest of the drawing changing. Head motion while talking is a change of held drawing (a head pose edited from the same
picture), each with its own mouth patch. `flap` opens it for `every` frames, then
closes it for `every` frames, through each span (a line of speech); `show` holds it through each span (a blink).
Every drawing is scaled to cover `size` and cropped at the centre; a shot's "view": [x0, y0, x1, y1] first crops it to that
part of the drawing (a closer framing of the same drawing).
"""
import json, pathlib, subprocess, sys, tempfile

import cv2
import numpy as np

tl_path = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2]); compare = '--compare' in sys.argv
T = json.loads(tl_path.read_text()); root = tl_path.parent
fps = T.get('fps', 30); W, H = T['size']


def rd(p):
    im = cv2.imread(str(root / p))
    if im is None:
        raise SystemExit(f'cannot read {root / p}')
    return im


def cover(im, view=None):
    if view:
        x0, y0, x1, y1 = view; im = im[y0:y1, x0:x1]
    h, w = im.shape[:2]; s = max(W / w, H / h)
    im = cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4)
    y, x = (im.shape[0] - H) // 2, (im.shape[1] - W) // 2
    return im[y: y + H, x: x + W]


cache = {}
def drawing(p):
    if p not in cache:
        cache[p] = rd(p)
    return cache[p]


patches = {}  # name -> {base: (img, mask)}; a list of bases makes the same patch for each held drawing (a blink on every head pose)
for name, P in T.get('patches', {}).items():
    img0 = rd(P['img'])
    patches[name] = {}
    for b in (P['base'] if isinstance(P['base'], list) else [P['base']]):
        base = drawing(b); img = img0
        if img.shape != base.shape:
            img = cv2.resize(img, (base.shape[1], base.shape[0]), interpolation=cv2.INTER_LANCZOS4)
        x0, y0, x1, y1 = P['box']
        d = np.abs(img.astype(np.int16) - base.astype(np.int16)).max(axis=2) > 30
        m = np.zeros(d.shape, np.uint8); m[y0:y1, x0:x1] = d[y0:y1, x0:x1]
        m = cv2.dilate(m, np.ones((9, 9), np.uint8))
        m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3)[..., None]
        patches[name][b] = (img, np.clip(m * 1.5, 0, 1))
        print(f'patch {name} on {pathlib.Path(b).name}: {int((m > 0.5).sum())} px')

frames = tempfile.mkdtemp()
n = 0
total = round(max(s['end'] for s in T['shots']) * fps)
for i in range(total):
    t = i / fps
    shot = next(s for s in T['shots'] if s['start'] <= t < s['end'])
    hold = [h for h in shot['holds'] if h['t'] <= t][-1]['img']
    im = drawing(hold).astype(np.float32)
    on = []
    for f in shot.get('flap', []):
        for a, b in f['spans']:
            if a <= t < b and ((i - round(a * fps)) // f.get('every', 4)) % 2 == 0:
                on.append(f['patch'])
    for s in shot.get('show', []):
        if any(a <= t < b for a, b in s['spans']):
            on.append(s['patch'])
    for p in on:
        if hold in patches[p]:
            img, m = patches[p][hold]
            im = im * (1 - m) + img.astype(np.float32) * m
    cv2.imwrite(f'{frames}/{i:05d}.png', cover(im.clip(0, 255).astype(np.uint8), shot.get('view')))
    n += 1

cmd = ['ffmpeg', '-v', 'error', '-y', '-framerate', str(fps), '-i', f'{frames}/%05d.png']
A = T.get('audio')
if A:
    cmd += ['-ss', str(A['start']), '-to', str(A['end']), '-i', str(root / A['src'])]
vf = 'format=yuv420p'
if compare and 'ref' in T:
    R = T['ref']; x, y, w, h = R['crop']
    cmd += ['-ss', str(R['start']), '-t', str(total / fps), '-i', str(root / R['src'])]
    ri = 2 if A else 1
    cmd += ['-filter_complex', f'[{ri}:v]fps={fps},crop={w}:{h}:{x}:{y},scale={W}:{H},setsar=1[r];[0:v]setsar=1[o];[r][o]vstack=inputs=2,format=yuv420p[v]', '-map', '[v]']
    if A:
        cmd += ['-map', '1:a']
else:
    cmd += ['-vf', vf, '-map', '0:v']
    if A:
        cmd += ['-map', '1:a']
cmd += ['-c:v', 'libx264', '-crf', '18', '-c:a', 'aac', '-shortest', str(out)]
subprocess.run(cmd, check=True)
print(f'{out}: {n} frames, {n / fps:.2f} s')
