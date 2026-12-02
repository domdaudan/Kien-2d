"""Other head poses of a talking portrait, from the one drawing: nodding down, looking up, tilting, turning (from studio/):

    $LIVEPORTRAIT_DIR/.venv/bin/python scripts/head_pose.py <portrait dir> [--pose down1=4,0,0 ...]

A head that nods or turns is drawn as 2-4 poses; drawing each by AI gives a slightly different face every time. LivePortrait (MIT, https://github.com/KwaiVGI/LivePortrait, installed by hand; LIVEPORTRAIT_DIR in the environment, default ../tools/LivePortrait) turns the head of the drawing itself in 3D, but it
paints the face again at 512 px and the lines go soft. So only its motion is kept: the optical flow from its posed face back to the
drawing, smoothed, moves the drawing's own pixels. The lines stay as sharp as the drawing, and the mouth and eye patches and the
cut-out's edge move by the same flow, so they always sit where the posed face has them.

Each pose is written as its own portrait folder beside the first, <dir>-<name> (base.png, the patches, portrait.json with the mouth
and eye boxes moved, and its head layer for the small nods on words), to swap between as the head moves.
Poses are pitch,yaw,roll in degrees: pitch down is positive, yaw to the picture's right is positive. The default set is an
in-between and a full pose each way of a nod, a tilt and a turn. Look at <dir>/check_poses.jpg.
"""
import argparse, json, os, pathlib, subprocess, sys, time

import cv2
import numpy as np

DEFAULT = ['down1=4,0,0', 'down2=8,0,0', 'up1=-4,0,0', 'tilt1=0,0,4', 'turnl1=0,-7,0', 'turnl2=0,-14,0', 'turnr1=0,7,0', 'turnr2=0,14,0']
PATCHES = ['mouth_half', 'mouth_open', 'eyes_shut', 'eyes_away', 'eyes_down']

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('dir')
ap.add_argument('--pose', nargs='+', default=DEFAULT, help='name=pitch,yaw,roll')
ap.add_argument('--smooth', type=float, default=6, help='blur of the flow in pixels: higher holds the drawing together, lower follows the face closer')
a = ap.parse_args()
folder = pathlib.Path(a.dir).resolve()
spec = json.loads((folder / 'portrait.json').read_text(encoding='utf-8'))
base = cv2.imread(str(folder / 'base.png'), cv2.IMREAD_UNCHANGED)
H, W = base.shape[:2]
parts = {p: cv2.imread(str(folder / f'{p}.png'), cv2.IMREAD_UNCHANGED) for p in PATCHES if (folder / f'{p}.png').exists()}

# the face: the eyes and the mouth, with room for the hair and the chin
ex, ey, ew, eh = spec['eyes']
mx, my, mw, mh = spec['mouth']
cx, cy = ex + ew / 2, (ey + my + mh) / 2
side = int(min(1280, max(600, 3.3 * ew), W, H)) // 16 * 16  # LivePortrait reads sizes in steps of 16
x0 = int(min(max(0, cx - side / 2), W - side))
y0 = int(min(max(0, cy - side / 2 - 0.08 * side), H - side))


def on_white(rgba):
    a = rgba[..., 3:4].astype(np.float32) / 255
    return (rgba[..., :3].astype(np.float32) * a + 255 * (1 - a)).astype(np.uint8)


def over(top, under):
    a = top[..., 3:4].astype(np.float32) / 255
    out = under.astype(np.float32).copy()
    out[..., :3] = top[..., :3] * a + under[..., :3] * (1 - a)
    out[..., 3:4] = np.maximum(under[..., 3:4], top[..., 3:4])
    return out.astype(np.uint8)


LP = os.environ.get('LIVEPORTRAIT_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'tools', 'LivePortrait')
os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')
sys.path.insert(0, LP)
here = os.getcwd()
os.chdir(LP)
from src.config.argument_config import ArgumentConfig  # noqa: E402
from src.config.crop_config import CropConfig  # noqa: E402
from src.config.inference_config import InferenceConfig  # noqa: E402
from src.gradio_pipeline import GradioPipeline  # noqa: E402


def fields(cls, kw):
    return cls(**{k: v for k, v in kw.items() if hasattr(cls, k)})


args = ArgumentConfig()
args.det_thresh = 0.05  # anime faces score low on the face finder
pipe = GradioPipeline(inference_cfg=fields(InferenceConfig, args.__dict__), crop_cfg=fields(CropConfig, args.__dict__), args=args)
os.chdir(here)

crop = base[y0:y0 + side, x0:x0 + side]
src_rgb = on_white(crop)
tmp = folder / '_pose_src.png'
cv2.imwrite(str(tmp), src_rgb)
eye0, lip0 = pipe.init_retargeting_image(2.3, 0.35, 0.0, str(tmp))
dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
src_gray = cv2.cvtColor(src_rgb, cv2.COLOR_BGR2GRAY)
gx, gy = np.meshgrid(np.arange(side, dtype=np.float32), np.arange(side, dtype=np.float32))
sheet = [cv2.resize(src_rgb, (400, 400))]
t0 = time.time()
made = []
for item in a.pose:
    name, nums = item.split('=')
    pitch, yaw, roll = (float(v) for v in nums.split(','))
    _, posed = pipe.execute_image_retargeting(eye0, lip0, pitch, yaw, roll, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, str(tmp), 2.3)
    posed = cv2.cvtColor(posed, cv2.COLOR_RGB2BGR)
    if posed.shape[:2] != (side, side):
        posed = cv2.resize(posed, (side, side), interpolation=cv2.INTER_CUBIC)
    # where each pixel of the posed face came from in the drawing
    flow = dis.calc(cv2.cvtColor(posed, cv2.COLOR_BGR2GRAY), src_gray, None)
    flow = cv2.GaussianBlur(flow, (0, 0), a.smooth)
    edge = np.ones((side, side), np.float32)  # the flow fades to nothing at the crop's edge, so the paste has no seam
    m = max(8, side // 20)
    edge[:m] = edge[-m:] = 0
    edge[:, :m] = edge[:, -m:] = 0
    edge = cv2.GaussianBlur(edge, (0, 0), m / 2)[..., None]
    flow *= edge
    mapx, mapy = gx + flow[..., 0], gy + flow[..., 1]

    def moved(full):
        out = full.copy()
        out[y0:y0 + side, x0:x0 + side] = cv2.remap(full[y0:y0 + side, x0:x0 + side], mapx, mapy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
        return out

    def shift_of(box):
        """The box's new place: the flow averaged over it, in the opposite sense (flow points back to the drawing)."""
        bx, by, bw, bh = box
        lx, ly = int(bx + bw / 2 - x0), int(by + bh / 2 - y0)
        if not (0 <= lx < side and 0 <= ly < side):
            return box
        # find the posed pixel whose source is the box centre: search the map near it
        d = (mapx - (bx + bw / 2 - x0)) ** 2 + (mapy - (by + bh / 2 - y0)) ** 2
        py, px = np.unravel_index(np.argmin(d), d.shape)
        return [int(bx + px - lx), int(by + py - ly), bw, bh]

    out = folder.parent / f'{folder.name}-{name}'
    out.mkdir(exist_ok=True)
    new_base = moved(base)
    cv2.imwrite(str(out / 'base.png'), new_base)
    for p, im in parts.items():
        cv2.imwrite(str(out / f'{p}.png'), moved(im))
    s = json.loads(json.dumps(spec))
    s['mouth'] = shift_of(spec['mouth'])
    s['eyes'] = shift_of(spec['eyes'])
    s['pose'] = {'of': folder.name, 'pitch': pitch, 'yaw': yaw, 'roll': roll, 'by': 'LivePortrait flow on the drawing'}
    s.pop('head', None)
    s.get('parts', {}).pop('head', None)
    (out / 'portrait.json').write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding='utf-8')
    if spec.get('head'):
        subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('head_layer.py')), str(out)], check=True, stdout=subprocess.DEVNULL)
    view = on_white(over(parts['mouth_open'], new_base) if 'mouth_open' in parts else new_base)[y0:y0 + side, x0:x0 + side]
    sheet.append(cv2.putText(cv2.resize(view, (400, 400)), name, (8, 30), 0, 0.9, (0, 0, 255), 2))
    made.append(out.name)
tmp.unlink()
while len(sheet) % 5:
    sheet.append(np.full_like(sheet[0], 255))
cv2.imwrite(str(folder / 'check_poses.jpg'), np.vstack([np.hstack(sheet[i:i + 5]) for i in range(0, len(sheet), 5)]))
print(f'{len(made)} poses in {time.time() - t0:.0f} s:', ' '.join(made))
print(folder / 'check_poses.jpg')
