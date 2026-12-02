"""Talk to a running ComfyUI (npm run comfy): upload images, run a graph, fetch the picture. Shared by the art scripts."""
import json, pathlib, time, urllib.error, urllib.parse, urllib.request

SERVER = 'http://127.0.0.1:8188'
SCHEMA = pathlib.Path(__file__).parent.parent / 'schema'


def post(path, data):
    r = urllib.request.Request(SERVER + path, json.dumps(data).encode(), {'Content-Type': 'application/json'})
    try:
        return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e:
        raise SystemExit(f'ComfyUI refused the request ({e.code}): {e.read().decode()[:800]}')
    except urllib.error.URLError:
        raise SystemExit('ComfyUI is not running: start it with npm run comfy')


def upload(path):
    raw = pathlib.Path(path).read_bytes()
    b = 'studio-boundary'
    body = (f'--{b}\r\nContent-Disposition: form-data; name="image"; filename="{pathlib.Path(path).name}"\r\nContent-Type: application/octet-stream\r\n\r\n').encode() + raw + (f'\r\n--{b}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n--{b}--\r\n').encode()
    req = urllib.request.Request(SERVER + '/upload/image', body, {'Content-Type': f'multipart/form-data; boundary={b}'})
    return json.load(urllib.request.urlopen(req))['name']


def run(graph, output_node):
    """Queue a graph, wait for it, return the bytes of the image saved by output_node."""
    pid = post('/prompt', {'prompt': graph})['prompt_id']
    while True:
        hist = json.load(urllib.request.urlopen(f'{SERVER}/history/{pid}'))
        if pid in hist:
            break
        time.sleep(1)
    entry = hist[pid]
    if entry.get('status', {}).get('status_str') == 'error':
        errs = [m[1] for m in entry['status'].get('messages', []) if m[0] == 'execution_error']
        why = '; '.join(f"{e.get('node_type')}: {e.get('exception_message', '').strip()}" for e in errs) or json.dumps(entry['status'])[:600]
        raise SystemExit(f'ComfyUI failed: {why[:800]}')
    img = entry['outputs'][output_node]['images'][0]
    q = urllib.parse.urlencode({'filename': img['filename'], 'subfolder': img['subfolder'], 'type': img['type']})
    return urllib.request.urlopen(f'{SERVER}/view?{q}').read()


def style(name, scene=False):
    """(prompt words, negative words) of a saved style in schema/styles.json."""
    saved = json.loads((SCHEMA / 'styles.json').read_text(encoding='utf-8'))
    if name not in saved['styles']:
        raise SystemExit(f'unknown style "{name}": use one of {", ".join(saved["styles"])}')
    look = saved['styles'][name]
    if scene:
        return look['scene'], f"{look['scene_negative_extra']}, {saved['scene_negative']}" if look.get('scene_negative_extra') else saved['scene_negative']
    neg = look.get('negative', saved['negative'])  # a style may replace the shared negative (photo: it must not ban realism)
    return look['prompt'], f"{look['negative_extra']}, {neg}" if look.get('negative_extra') else neg


MODEL = 'animagine-xl-4.0-opt.safetensors'
CONTROLNET = 'controlnet-union-sdxl-promax.safetensors'
SAMPLER = {'sampler_name': 'euler_ancestral', 'scheduler': 'normal'}


def text_nodes(model, prompt, negative):
    """Nodes 1-3 of every graph here: the checkpoint and the positive and negative prompts."""
    return {
        '1': {'class_type': 'CheckpointLoaderSimple', 'inputs': {'ckpt_name': model}},
        '2': {'class_type': 'CLIPTextEncode', 'inputs': {'text': prompt, 'clip': ['1', 1]}},
        '3': {'class_type': 'CLIPTextEncode', 'inputs': {'text': negative, 'clip': ['1', 1]}},
    }


def add_pose(graph, i, image, strength=0.9, end=0.9):
    """Hold the body to an OpenPose skeleton image (a [node, slot] reference): ControlNet (union, pose mode) on prompts 2 and 3. Returns the apply node's id."""
    graph.update({
        str(i): {'class_type': 'ControlNetLoader', 'inputs': {'control_net_name': CONTROLNET}},
        str(i + 1): {'class_type': 'SetUnionControlNetType', 'inputs': {'control_net': [str(i), 0], 'type': 'openpose'}},
        str(i + 2): {'class_type': 'ControlNetApplyAdvanced', 'inputs': {'positive': ['2', 0], 'negative': ['3', 0], 'control_net': [str(i + 1), 0], 'image': image, 'strength': strength, 'start_percent': 0.0, 'end_percent': end, 'vae': ['1', 2]}},
    })
    return str(i + 2)


def add_depth(graph, i, image, strength=0.6, end=0.5):
    """Hold the picture to a depth map (a [node, slot] reference, white near, black far): ControlNet (union, depth mode)
    on prompts 2 and 3. Used to give a setting a flat ground where the horizon is known (scripts/ground_guide.py). Returns
    the apply node's id."""
    graph.update({
        str(i): {'class_type': 'ControlNetLoader', 'inputs': {'control_net_name': CONTROLNET}},
        str(i + 1): {'class_type': 'SetUnionControlNetType', 'inputs': {'control_net': [str(i), 0], 'type': 'depth'}},
        str(i + 2): {'class_type': 'ControlNetApplyAdvanced', 'inputs': {'positive': ['2', 0], 'negative': ['3', 0], 'control_net': [str(i + 1), 0], 'image': image, 'strength': strength, 'start_percent': 0.0, 'end_percent': end, 'vae': ['1', 2]}},
    })
    return str(i + 2)


def add_reference(graph, i, image, weight=0.7, end=1.0, kind='linear'):
    """Draw like a reference picture (a [node, slot] reference): IP-Adapter plus on the checkpoint's model, so a character keeps
    its face, hair and clothes in a new view. Returns the id of the node whose output 0 is the model to sample with."""
    graph.update({
        str(i): {'class_type': 'IPAdapterModelLoader', 'inputs': {'ipadapter_file': 'ip-adapter-plus_sdxl_vit-h.safetensors'}},
        str(i + 1): {'class_type': 'CLIPVisionLoader', 'inputs': {'clip_name': 'CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors'}},
        str(i + 2): {'class_type': 'IPAdapterAdvanced', 'inputs': {'model': ['1', 0], 'ipadapter': [str(i), 0], 'image': image, 'weight': weight, 'weight_type': kind, 'combine_embeds': 'concat', 'start_at': 0.0, 'end_at': end, 'embeds_scaling': 'V only', 'clip_vision': [str(i + 1), 0]}},
    })
    return str(i + 2)


def add_control(graph, first_id, image, strength, end):
    """Keep the lines of `image` (a [node, slot] reference): Canny, then ControlNet (union, line mode) on prompts 2 and 3.
    Uses node ids first_id .. first_id + 3 and returns the id of the apply node, whose outputs 0 and 1 are the new
    positive and negative."""
    i = int(first_id)
    graph.update({
        str(i): {'class_type': 'Canny', 'inputs': {'image': image, 'low_threshold': 0.2, 'high_threshold': 0.5}},
        str(i + 1): {'class_type': 'ControlNetLoader', 'inputs': {'control_net_name': CONTROLNET}},
        str(i + 2): {'class_type': 'SetUnionControlNetType', 'inputs': {'control_net': [str(i + 1), 0], 'type': 'canny/lineart/anime_lineart/mlsd'}},
        str(i + 3): {'class_type': 'ControlNetApplyAdvanced', 'inputs': {'positive': ['2', 0], 'negative': ['3', 0], 'control_net': [str(i + 2), 0], 'image': [str(i), 0], 'strength': strength, 'start_percent': 0.0, 'end_percent': end}},
    })
    return str(i + 3)


PROJECTS = pathlib.Path(__file__).parent.parent.parent / 'projects'


def unapproved_style(out, projects=PROJECTS):
    """A warning when `out` is inside a project whose art style the user has not approved yet, else None. Trials belong in
    studio/out/, which is outside every project and never warns."""
    try:
        rel = pathlib.Path(out).resolve().relative_to(pathlib.Path(projects).resolve())
    except ValueError:
        return None
    pj = pathlib.Path(projects) / rel.parts[0] / 'project.json' if rel.parts else None
    if not pj or not pj.exists():
        return None
    if json.loads(pj.read_text(encoding='utf-8')).get('approvals', {}).get('style'):
        return None
    return f'project "{rel.parts[0]}": the style is not approved yet. Show the user a trial first (draw into studio/out/), then npm run approve -- {rel.parts[0]} style.'


def project_setting(name):
    """A project's time and place for backgrounds: "setting": {"place": "...", "avoid": "..."} in project.json."""
    path = PROJECTS / name / 'project.json'
    setting = json.loads(path.read_text(encoding='utf-8')).get('setting')
    if not setting:
        raise SystemExit(f'{path}: add "setting": {{"place": "...", "avoid": "..."}}: the time and place of this project')
    return setting


def warn_unapproved_style(out):
    msg = unapproved_style(out)
    if msg:
        print('warning:', msg)
