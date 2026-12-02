"""Draw character art or backgrounds on this machine with a running ComfyUI (no credits):

    npm run comfy   # once, in another terminal
    npm run art -- <out_dir> <name> "<prompt>" [--style flat] [--seeds 1 2 3 4] [--size 832 1216] [--steps 28] [--cfg 5]

Ask the user which style to use before drawing. --style adds a saved look from schema/styles.json (samples in schema/style-samples/). Put only
the subject in the prompt then. --scene uses the style's background look; --project <name> adds that project's "setting" from project.json, its time and place, so nothing comes out in
AI's default old-European look: name it for every background. --control <image> keeps that image's layout
(ControlNet, line mode): crop out logos and people from a photo first. --depth <map> holds a flat ground to the horizon of
npm run ground, so people can stand on it. --ref <picture> draws like it (IP-Adapter): the same character from
another side, for a turnaround. --pose <skeleton.png> holds the body to an OpenPose skeleton: with --ref, the same
character walking, sitting or holding someone's arm. Writes <out_dir>/<name>_<seed>.png. The same prompt and seed give the same picture, so a good seed can be kept.
"""
import argparse, pathlib, time

import comfy

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument('out'); ap.add_argument('name'); ap.add_argument('prompt')
ap.add_argument('--style')
ap.add_argument('--scene', action='store_true')
ap.add_argument('--refine', help='redraw this image at --refine-scale, keeping its lines (ControlNet): for sharp close-ups')
ap.add_argument('--refine-scale', type=float, default=2.0)
ap.add_argument('--refine-denoise', type=float, default=0.4)
ap.add_argument('--project')
ap.add_argument('--control')
ap.add_argument('--control-strength', type=float, default=0.75)
ap.add_argument('--control-end', type=float, default=0.75)
ap.add_argument('--depth', help='hold the picture to this depth map (white near): a flat ground from npm run ground')
ap.add_argument('--depth-strength', type=float, default=0.6)
ap.add_argument('--depth-end', type=float, default=0.5)
ap.add_argument('--ref', help='draw like this picture (IP-Adapter): the same character in another view or pose')
ap.add_argument('--ref-weight', type=float, default=0.7)
ap.add_argument('--ref-type', default='linear', help="IP-Adapter weight type: 'style transfer' keeps the look and lets the pose go")
ap.add_argument('--pose', help='hold the body to this OpenPose skeleton (scripts/skeleton.py): with --ref, the same character in a new pose')
ap.add_argument('--pose-strength', type=float, default=0.9)
ap.add_argument('--negative', default='lowres, bad anatomy, bad hands, extra fingers, missing fingers, extra limbs, deformed, blurry, watermark, signature, text, logo, cropped, worst quality, low quality, old, oldest, nsfw')
ap.add_argument('--seeds', nargs='+', type=int, default=[1, 2, 3, 4])
ap.add_argument('--size', nargs=2, type=int, default=[832, 1216])
ap.add_argument('--steps', type=int, default=28)
ap.add_argument('--cfg', type=float, default=5.0)
ap.add_argument('--model', default=comfy.MODEL)
a = ap.parse_args()
if a.style:
    words, a.negative = comfy.style(a.style, a.scene)
    a.prompt = f'{a.prompt}, {words}'
if a.project:
    setting = comfy.project_setting(a.project)
    a.prompt = f'{a.prompt}, {setting["place"]}'
    a.negative = f'{setting["avoid"]}, {a.negative}'
elif a.scene:
    print('note: no --project, so no time and place in this background', flush=True)
out = pathlib.Path(a.out); out.mkdir(parents=True, exist_ok=True)
comfy.warn_unapproved_style(out)

control_name = comfy.upload(a.control) if a.control else None
refine_name = comfy.upload(a.refine) if a.refine else None
depth_name = comfy.upload(a.depth) if a.depth else None
ref_name = comfy.upload(a.ref) if a.ref else None
pose_name = comfy.upload(a.pose) if a.pose else None

for seed in a.seeds:
    graph = comfy.text_nodes(a.model, a.prompt, a.negative)
    graph.update({
        '4': {'class_type': 'EmptyLatentImage', 'inputs': {'width': a.size[0], 'height': a.size[1], 'batch_size': 1}},
        '5': {'class_type': 'KSampler', 'inputs': {'model': ['1', 0], 'positive': ['2', 0], 'negative': ['3', 0], 'latent_image': ['4', 0], 'seed': seed, 'steps': a.steps, 'cfg': a.cfg, **comfy.SAMPLER, 'denoise': 1.0}},
        '6': {'class_type': 'VAEDecode', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2]}},
        '7': {'class_type': 'SaveImage', 'inputs': {'images': ['6', 0], 'filename_prefix': f'gen_art/{a.name}_{seed}'}},
    })
    if control_name:
        graph['10'] = {'class_type': 'LoadImage', 'inputs': {'image': control_name}}
        ctl = comfy.add_control(graph, 11, ['10', 0], a.control_strength, a.control_end)
        graph['5']['inputs']['positive'] = [ctl, 0]
        graph['5']['inputs']['negative'] = [ctl, 1]
    if depth_name:
        graph['30'] = {'class_type': 'LoadImage', 'inputs': {'image': depth_name}}
        dep = comfy.add_depth(graph, 31, ['30', 0], a.depth_strength, a.depth_end)
        graph[dep]['inputs']['positive'] = graph['5']['inputs']['positive']
        graph[dep]['inputs']['negative'] = graph['5']['inputs']['negative']
        graph['5']['inputs']['positive'] = [dep, 0]
        graph['5']['inputs']['negative'] = [dep, 1]
    if pose_name:
        graph['50'] = {'class_type': 'LoadImage', 'inputs': {'image': pose_name}}
        pos = comfy.add_pose(graph, 51, ['50', 0], a.pose_strength)
        graph[pos]['inputs']['positive'] = graph['5']['inputs']['positive']
        graph[pos]['inputs']['negative'] = graph['5']['inputs']['negative']
        graph['5']['inputs']['positive'] = [pos, 0]
        graph['5']['inputs']['negative'] = [pos, 1]
    if ref_name:
        graph['40'] = {'class_type': 'LoadImage', 'inputs': {'image': ref_name}}
        graph['5']['inputs']['model'] = [comfy.add_reference(graph, 41, ['40', 0], a.ref_weight, kind=a.ref_type), 0]
    t0 = time.time()
    if a.refine:
        graph.update({
            '20': {'class_type': 'LoadImage', 'inputs': {'image': refine_name}},
            '21': {'class_type': 'ImageScaleBy', 'inputs': {'image': ['20', 0], 'upscale_method': 'lanczos', 'scale_by': a.refine_scale}},
            '22': {'class_type': 'VAEEncodeTiled', 'inputs': {'pixels': ['21', 0], 'vae': ['1', 2], 'tile_size': 512, 'overlap': 64, 'temporal_size': 64, 'temporal_overlap': 8}},
        })
        ctl = comfy.add_control(graph, 23, ['21', 0], 0.8, 0.9)
        del graph['4']
        graph['6'] = {'class_type': 'VAEDecodeTiled', 'inputs': {'samples': ['5', 0], 'vae': ['1', 2], 'tile_size': 512, 'overlap': 64, 'temporal_size': 64, 'temporal_overlap': 8}}
        graph['5']['inputs'].update({'latent_image': ['22', 0], 'positive': [ctl, 0], 'negative': [ctl, 1], 'denoise': a.refine_denoise})
    (out / f'{a.name}_{seed}.png').write_bytes(comfy.run(graph, '7'))
    print(f'{a.name}_{seed}.png  {time.time() - t0:.0f} s', flush=True)
