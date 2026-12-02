"""Plan an episode's shots from its script (from studio/), after npm run voice:  npm run direct -- <slug>

The script says what happens; these rules choose how to show it, so no episode needs code of its own. In episode.json:

  "blocking": see scripts/staging.py; add "place": the folder of its backgrounds, such as "<project>/scenes/<place>". Several places may follow one another.
  "direction": one entry per script line, every field optional:
      {"scene": "cafe", "emotion": "worried", "stress": "nghiêm", "gesture": "crossed", "effect": "rays", "mood": "tense", "react": "start", "size": "close", "walk": "past"}
      scene  a name from "blocking", from this line on; the first one otherwise.
      emotion  a name from FACES. stress  a word in the line, the moment that matters. gesture  a pose made with npm run pose: pick ones that hide the fingers.
      effect "rays"  the setting gives way to colour. mood "tense"  the room dims. react "start"  the listener jumps at the stress.
      size  wide, medium or close, to overrule the choice below; "full" shows both people head to toe on the ground, side by side (never chosen by itself).
            If the place has ground.json (npm run ground), "full" stands them on its floor and sizes them so their eyes meet the
            horizon; "full_depth" in the blocking, 0 far to 1 near (default 0.75), says how near.
  "framing": "camera" in a blocking: for people drawn turned to each other (three-quarter view), so no back views are needed.
            Every line keeps the one full staging on the ground and the camera moves in: medium frames both from the waist,
            close the speaker's head and shoulders. Setting and people grow together, so the perspective stays right.
            More sizes there: "wide" (the camera backs off: both small on the road), "single" (the speaker from the waist,
            the other's shoulder at the edge). In a line's direction: "move": "pan" (the camera slides from the speaker to
            the listener), "cut": "react" (a close shot of the listener at the stress word, then back), "then": an emotion the
            speaker turns to at the stress word (or halfway), "listener": the listener's face after the stress (else REACT).
  "life": {"idle": 1, "wind": 18}  breathing and weight shift, and hanging hair in the wind (scripts/hair_split.py), for everyone.
      walk  in a walking scene: "toward" comes along the street to the camera, close enough to talk; "past" goes by from the side, with the street in layers. The side view has no moving mouth,
            so "past" suits a voice over the picture: the walker's own lines default to "toward", anyone else's to "past". The place needs walk.json, the walker walk/steps.json.
  "direction_level": "light", "medium" (default) or "strong"
  "cast_options": {"boy": {"lashes": false}}, "captions": true
  "music": a music clip from library/sfx/sounds.json, default "music"; "music": null for none. Sound comes only from that catalogue, so it costs no credits.
  "backdrop_blur": {"wide": 2, "medium": 7, "close": 14}  blurs the background by shot size, in px (a photo look: the closer, the softer, like a
            shallow lens; it also hides how far a background is enlarged). Leave it out for drawn settings, which stay sharp.

Writes `shots` and `edit` in episode.json, and directed.json and shots.tsx in the episode: both generated, so change the direction, not them.
Then npm run plan and the storyboard as usual.
"""
import json, pathlib, re

from wi import cli, ep_dir, load_episode, load_json, save_json

STRONG = {'shy', 'crying', 'comic_shock', 'comic_angry'}  # faces that want to be seen close
AWAY = {'worried', 'sad'}  # the eyes leave the other person for a moment
TENSE = '#9FB2D6'
LEVEL = {'light': 0.5, 'medium': 1.0, 'strong': 1.4}
# where people stand on a 1920x1080 frame; the near person's back fills the other side
LAYOUT = {
    'wide': {'left': dict(x=700, y=400, scale=0.62, back=dict(left=1030, top=330, width=800)), 'right': dict(x=1220, y=400, scale=0.62, back=dict(left=90, top=330, width=800)), 'room': dict(zoom=1, left=960, right=960)},
    'medium': {'left': dict(x=780, y=430, scale=0.84, back=dict(left=1180, top=300, width=980)), 'right': dict(x=1160, y=430, scale=0.84, back=dict(left=-200, top=250, width=980)), 'room': dict(zoom=1.25, left=820, right=1100)},
    'close': {'left': dict(x=880, y=440, scale=1.3), 'right': dict(x=1040, y=440, scale=1.3), 'room': dict(zoom=1.6, left=700, right=1250)},
    # both people stand head to toe on the ground, side by side, turned to each other (the genre's establishing frame);
    # the body holds still, so the feet may show. x, y is where the camera looks; foot is where the drawing's foot lands.
    'full': {'left': dict(x=730, y=600, scale=0.37, foot=[730, 1005]), 'right': dict(x=1190, y=600, scale=0.37, foot=[1190, 1005]), 'room': dict(zoom=1, left=960, right=960)},
}

slug = cli(__doc__)[0]
ep = load_episode(slug)
folder = ep_dir(slug)
words = load_json(folder / 'words.json', [])
if not words:
    raise SystemExit('No words.json yet: run npm run voice first.')
script, notes = ep['script'], ep.get('direction') or []
if len(notes) != len(script):
    raise SystemExit(f'"direction" needs one entry per script line: {len(script)} lines, {len(notes)} entries')
places = ep.get('blocking') or {}
if not places:
    raise SystemExit('Say where the episode happens in "blocking"')
FPS, level = ep.get('fps', 30), LEVEL[ep.get('direction_level', 'medium')]
blur_by_size = ep.get('backdrop_blur') or {}
CAM_ZOOM = {'medium': 1.9, 'single': 2.3, 'close': 3.0, 'ecu': 4.4}  # framing "camera": how far the camera moves in on the full staging
# framing "camera": how the listener answers the speaker's moment, when the direction does not say ("listener")
REACT = {'shy': 'surprised', 'angry': 'worried', 'smug': 'smile', 'smile': 'smile', 'happy': 'happy', 'worried': 'smug', 'surprised': 'surprised', 'sad': 'worried'}
life = ep.get('life') or {}
inserts = []  # reaction shots cut into a line, merged into the edit at the end
posing = {}  # who -> the pose drawn (cast/<who>/views/<pose>), None for the main drawing
camera_plan = ep.get('camera_plan') or []  # optional, one entry a line: setup, size, angle, move, cut per line


def cast_key(who, view):
    """The cast entry for a person seen from one side: cast/<who>/views/<view> when it was drawn, else the main puppet."""
    if view and (PROJECTS / ep['project'] / 'cast' / who / 'views' / view / 'parts.json').exists():
        return f'{who}/views/{view}'
    return who


_tops = {}


def head_of(key):
    """(top of the head, eye x, eye y, head height) of a drawing, in its pixels: the head is the one measure that does not
    change with the pose, so a person sitting and the same person standing come out the same size."""
    parts = load_json(PROJECTS / ep['project'] / 'cast' / key / 'parts.json')
    if key not in _tops:
        if 'top' in parts:
            _tops[key] = parts['top']
        else:
            import cv2
            a = cv2.imread(str(PROJECTS / ep['project'] / 'cast' / key / 'base.png'), cv2.IMREAD_UNCHANGED)[..., 3]
            _tops[key] = int((a > 128).any(axis=1).argmax())
    top = _tops[key]
    if parts.get('flat') or not parts.get('eyes'):
        head = parts['neck'][1] - top
        return top, parts['foot'][0], top + head * 0.5, head
    ex, ey = (sum(e[k] for e in parts['eyes']) / len(parts['eyes']) for k in ('cx', 'cy'))
    return top, ex, ey, parts['neck'][1] - top


def heads_tall(who):
    """How many heads from the ground up to the eyes, measured on the person's main standing drawing."""
    parts = load_json(PROJECTS / ep['project'] / 'cast' / who / 'parts.json')
    _, _, ey, head = head_of(who)
    return (parts['foot'][1] - ey) / head


def stand(key, x, feet_y, horizon, cam_h=1.0, want=None):
    """One person on the ground: the lowest point of the drawing at (x, feet_y). The camera's height is the horizon, and a
    standing person's eyes are cam_h times higher: so the size comes from the depth and the person's head, whatever the pose
    (sitting, crossed arms, a view from another side). Flipped to look `want` ('left'/'right') when the drawing looks the other way."""
    parts = load_json(PROJECTS / ep['project'] / 'cast' / key / 'parts.json')
    _, ex, ey, head = head_of(key)
    flip = bool(want and parts.get('facing') in ('left', 'right') and parts['facing'] != want)
    scale = (feet_y - horizon) / (heads_tall(key.split('/')[0]) * head * cam_h)
    eye = [x + (ex - parts['foot'][0]) * scale * (-1 if flip else 1), feet_y + (ey - parts['foot'][1]) * scale]
    return {'who': key, 'x': round(eye[0]), 'y': round(eye[1]), 'scale': round(scale, 4), 'foot': [round(x), round(feet_y)], 'flip': flip, 'shadow': True, 'eye': eye, **life}
PROJECTS = pathlib.Path(__file__).parent.parent.parent / 'projects'
STEP = 14  # frames of one step, as in stepCycle
TOWARD = dict(x=960, y=470, scale=1.05)  # close enough that the frame hides the legs and hands
PAST = dict(x=900, y=1160, scale=1.05)


def other_side(side):
    return 'right' if side == 'left' else 'left'


def side_of(plan):
    return {plan['left']: 'left', plan['right']: 'right'}


def is_walking(plan):
    return plan.get('layout') == 'walking'

# each line's words, in order: voice.py keeps the script's own words
at, spans = 0, []
for line in script:
    n = len(line['text'].split())
    spans.append(words[at:at + n])
    at += n
token = lambda w: re.sub(r'\W', '', w).lower()


def frame_of(word, span):
    target = token(word.split()[0])
    for w in span:
        if token(w['w']) == target:
            return round(w['s'] * FPS)
    raise SystemExit(f'stress "{word}" is not in the line "{" ".join(w["w"] for w in span)}"')


CATALOGUE = json.loads((pathlib.Path(__file__).parent.parent.parent / 'library' / 'sfx' / 'sounds.json').read_text(encoding='utf-8'))
# one sound for each thing that happens on screen, low enough to stay under the voice
HITS = {'gesture': ('pop', 0.22, 'onset'), 'punch': ('fall_whoosh', 0.22, 'peak'), 'rays': ('title_boom', 0.2, 'onset'), 'tense': ('drone_hit', 0.3, 'onset'), 'start': ('gulp', 0.5, 'onset'), 'shy': ('sparkle', 0.2, 'onset')}
events = []
hit = lambda kind, frame: events.append([f'f:{max(0, frame)}', *HITS[kind]])
shots, edit, directed, last_face, dimmed, cast, scene_of = [], [], [], {}, False, [], []
scene = next(iter(places))
for i, (line, note, span) in enumerate(zip(script, notes, spans)):
    who = line.get('speaker')
    came_in = i > 0 and note.get('scene', scene) != scene
    scene = note.get('scene', scene)
    if scene not in places:
        raise SystemExit(f'line {i + 1}: no scene "{scene}" in "blocking"')
    plan = places[scene]
    scene_of.append(scene)
    sid = f'S{i + 1}'
    start = 0 if i == 0 else max(0, round(span[0]['s'] * FPS) - ep.get('lead', 2))
    if is_walking(plan):
        walker = plan['who']
        if walker not in cast:
            cast.append(walker)
        kind = note.get('walk') or ('toward' if who == walker else 'past')
        where = PROJECTS / plan['place'] / 'walk.json'
        rig_at = PROJECTS / ep['project'] / 'cast' / walker / 'walk' / 'steps.json'
        for need in (where, rig_at):
            if not need.exists():
                raise SystemExit(f'line {i + 1}: {need} is missing')
        emotion = note.get('emotion', 'neutral')
        last_face[walker] = emotion
        d = {'id': sid, 'walk': {'kind': kind, 'dir': plan.get('dir', 1), 'set': json.loads(where.read_text(encoding='utf-8')), 'rig': {**json.loads(rig_at.read_text(encoding='utf-8')), 'dir': f'{ep["project"]}/cast/{walker}/walk'}, **PAST},
             'front': {'who': walker, **TOWARD, 'faces': [[0, emotion]], 'looks': [[0, 0]]}}
        if ep.get('captions'):
            d['caption'] = line['text']
        directed.append(d)
        shots.append({'id': sid, 'size': 'close' if kind == 'toward' else 'medium', 'key': 30, 'note': f'{walker} walks {kind}', 'scene': scene, 'front': [walker], 'back': [], 'speaker': who, 'moving': True, 'feet': False, 'side_view': kind == 'past'})
        edit.append({'shot': sid, 'at': f'f:{start}'})
        continue
    side_map = side_of(plan)
    other = {plan['left']: plan['right'], plan['right']: plan['left']}
    for person in side_map:
        if person not in cast:
            cast.append(person)
    if who not in side_map:
        raise SystemExit(f'line {i + 1}: {who} is not in the blocking of {scene}')
    first, final = i == 0 or came_in, i == len(script) - 1
    emotion = note.get('emotion', 'neutral')
    effect = note.get('effect')
    cp = camera_plan[i] if i < len(camera_plan) else {}
    posing.update(note.get('pose') or {})  # each person's pose holds from line to line until a line changes it
    note = {**note, **{k: cp[k] for k in ('move', 'cut') if k in cp}}
    size = cp.get('size') or note.get('size') or ('wide' if first or final else 'close' if emotion in STRONG or effect else 'medium')
    side, listener = side_map[who], other[who]
    lay, sign = LAYOUT.get(size, LAYOUT['medium']), 1 if side == 'left' else -1
    spot = lay[side]
    wall = plan['walls'][who]
    stress = frame_of(note['stress'], span) if note.get('stress') else None
    d = {
        'id': sid,
        'room': {'src': f'{plan["place"]}/{wall}.png', 'zoom': lay['room']['zoom'], 'cx': lay['room'][side]},
        'cam': {'zoom': [1.03, 1.06], 'pan': [0, 0], 'focus': [spot['x'] + (0 if size != 'wide' else 60 * sign), spot['y']]},
        'front': {'who': who, 'x': spot['x'], 'y': spot['y'], 'scale': spot['scale'], 'faces': [[0, emotion]], 'looks': [[0, 0.7 * sign]]},
    }
    if blur_by_size.get(size):
        d['room']['blur'] = blur_by_size[size]
    camera = plan.get('framing') == 'camera'
    if size == 'full' or camera:
        mate = dict(LAYOUT['full'][other_side(side)])
        spot = dict(LAYOUT['full'][side])
        d['room'].update(zoom=1, cx=960)
        ground = load_json(PROJECTS / plan['place'] / 'ground.json', None)
        if ground:
            # stand both on the ground at the same depth and size them so their eyes sit on the horizon (an eye-level camera)
            horizon, (near, far) = ground['horizon'] * 1080, (ground['floor'][1], ground['floor'][0])
            feet_y = 1080 * (far + (near - far) * plan.get('full_depth', 0.75))
            far_k = 0.45 if size == 'wide' and camera else 1.0  # the camera backs off: both further down the road
            feet_y = horizon + (feet_y - horizon) * far_k
            for s_, person in ((spot, who), (mate, listener)):
                parts = load_json(PROJECTS / ep['project'] / 'cast' / person / 'parts.json')
                eye_y = sum(e['cy'] for e in parts['eyes']) / len(parts['eyes'])
                # further away, the two also close up towards the vanishing point in the middle
                s_.update(scale=round((feet_y - horizon) / (parts['foot'][1] - eye_y), 3), foot=[round(960 + (s_['foot'][0] - 960) * far_k), round(feet_y)])
        for s_, person in ((spot, who), (mate, listener)):
            # where the eyes land in the frame, for the camera to frame them
            parts = load_json(PROJECTS / ep['project'] / 'cast' / person / 'parts.json')
            ex, ey = (sum(e[k] for e in parts['eyes']) / len(parts['eyes']) for k in ('cx', 'cy'))
            s_['eye'] = [s_['foot'][0] + (ex - parts['foot'][0]) * s_['scale'], s_['foot'][1] + (ey - parts['foot'][1]) * s_['scale']]
        d['room']['src'] = f'{plan["place"]}/{plan.get("full_wall", "wide")}.png'
        d["cam"]["focus"] = [960, 600]
        d['front'].update(foot=spot['foot'], scale=spot['scale'], shadow=True, **life)
        d['also'] = [{'who': listener, 'x': mate['x'], 'y': mate['y'], 'scale': mate['scale'], 'foot': mate['foot'], 'shadow': True,
                      'faces': [[0, last_face.get(listener, 'neutral')]], 'looks': [[0, 0.7 * -sign]], **life}]
    # the camera: quiet by default, one accent a line
    if size == 'close':
        d['cam']['zoom'] = [1.03, 1 + 0.12 * level]
    if size == 'medium':
        d['cam'].update(zoom=[1.03, 1 + 0.1 * level], pan=[10 * -sign, 10 * sign])
    if final:
        d['cam']['zoom'] = [1 + 0.08 * level, 1.03]
    if note.get('react') == 'start' and 'back' in spot and stress is not None:
        d['start'] = stress + 1
    elif stress is not None:
        d['cam'].update(zoom=[1.03, 1.05], punchF=stress - 2, punch=0.2 * level)
    # after the punch: the camera's move in multiplies whatever drift and punch the line has
    base_zoom = list(d['cam']['zoom'])

    def aim(z, h, at):
        # ShotCam keeps `focus` still on screen while it scales: solve for the focus that puts point h at screen point `at`
        return [round((z * h[0] - at[0]) / (z - 1)), round((z * h[1] - at[1]) / (z - 1))]
    if camera and size not in ('full', 'wide'):
        # one staging for the whole scene; the camera moves in, so setting and people grow together and the perspective holds
        if size == 'medium':
            z, h, at = CAM_ZOOM['medium'], [(a + b) / 2 for a, b in zip(spot['eye'], mate['eye'])], (960, 420)
        elif size == 'single':
            z, h, at = CAM_ZOOM['single'], spot['eye'], (960 - 330 * sign, 400)
        else:
            z, h, at = CAM_ZOOM['close'], spot['eye'], (960 - 110 * sign, 440)
        d['cam']['focus'] = aim(z, h, at)
        d['cam']['zoom'] = [round(z * v, 3) for v in d['cam']['zoom']]
        d['cam']['pan'] = [0, 0]
        if note.get('move') == 'pan':
            # slide across to the listener over the line: the same height, the other face where the speaker's was
            d['cam']['pan'] = [0, round(-(mate['eye'][0] - spot['eye'][0]) * z * 0.75)]
            d['cam']['zoom'] = [z, z]
    if camera and size == 'wide':
        d['cam']['focus'] = [960, round(spot['foot'][1] - 120)]
    setup = cp.get('setup', 'two')
    if camera:
        # the director of photography's setups: each restages the people for where the camera stands
        ground = load_json(PROJECTS / plan['place'] / 'ground.json')
        hz, g_near, g_far = ground['horizon'] * 1080, ground['floor'][1], ground['floor'][0]
        feet_at = lambda depth: hz + (1080 * (g_far + (g_near - g_far) * depth) - hz)
        ch = {'low': 0.8, 'high': 1.25}.get(cp.get('angle'), 1.0)

        def inside(focus):
            # a focus inside the background keeps the scaled picture over the whole frame: no edge of the photo shows
            return [min(1920, max(0, focus[0])), min(1080, max(0, focus[1]))]
        looks_to, listens_to = ('right', 'left') if side == 'left' else ('left', 'right')
        full_wall, own_wall = f'{plan["place"]}/{plan.get("full_wall", "wide")}.png', f'{plan["place"]}/{plan["walls"][who]}.png'
        others = []
        if setup == 'ots':
            # over the listener's shoulder: the listener's back near the lens, big and soft at the edge; the speaker across
            fs = feet_at(0.45)
            sp = stand(who, 700 if side == 'left' else 1220, fs, hz, ch)
            wall_src, z, h, at = own_wall, 1.75, sp['eye'], (760 if side == 'left' else 1160, 410)
            # placed by where it must show on screen, at the frame's edge on the listener's side, then taken back into the world
            fx = inside(aim(z, h, at))[0]
            near = stand(cast_key(listener, 'back'), fx + ((1640 if side == 'left' else 280) - fx) / z, hz + 1.8 * (fs - hz), hz, ch, want=listens_to)
            others = [dict(near, blur=6, near=True, shadow=False)]
        elif setup == 'profile':
            # the camera square to the line between them: both in profile, face to face
            fy = feet_at(0.85)
            sp = stand(cast_key(who, 'profile'), 830 if side == 'left' else 1090, fy, hz, ch, want=looks_to)
            others = [stand(cast_key(listener, 'profile'), 1090 if side == 'left' else 830, fy, hz, ch, want=listens_to)]
            wall_src, z, h, at = full_wall, 1.8, [(a + b) / 2 for a, b in zip(sp['eye'], others[0]['eye'])], (960, 430)
        elif setup == 'pov':
            # through the listener's eyes: the speaker alone, looking straight into the lens
            sp = stand(cast_key(who, 'front'), 960, feet_at(0.9), hz, ch)
            wall_src, z, h, at = own_wall, 2.5, sp['eye'], (960, 430)
        elif setup == 'insert':
            # a cutaway to the sky over them: nobody in frame
            sp = dict(stand(who, spot['foot'][0], feet_at(0.75), hz), hidden=True)
            wall_src, z, h, at = full_wall, 2.0, [960, hz - 170], (960, 520)
        else:
            # the plain staging: both on the ground side by side, in this line's poses; the camera picks the size
            depth = plan.get('full_depth', 0.75) * (0.3 if size == 'wide' else 1.0)
            fy = feet_at(depth)
            k = (fy - hz) / (feet_at(plan.get('full_depth', 0.75)) - hz)  # further away, the two close up toward the middle
            seated = posing.get(who) == 'sit' and posing.get(listener) == 'sit'
            gap = plan.get('gap_seated', 300) if seated else plan.get('gap', 460)  # people sitting together sit close
            xs = {who: 960 + (-1 if side == 'left' else 1) * gap / 2 * k, listener: 960 + (1 if side == 'left' else -1) * gap / 2 * k}
            sp = stand(cast_key(who, posing.get(who)), xs[who], fy, hz, ch)
            others = [stand(cast_key(listener, posing.get(listener)), xs[listener], fy, hz, ch)]
            z = {'medium': CAM_ZOOM['medium'], 'single': CAM_ZOOM['single'], 'close': CAM_ZOOM['close'], 'ecu': CAM_ZOOM['ecu']}.get(size, 1.0)
            both = [(a + b) / 2 for a, b in zip(sp['eye'], others[0]['eye'])]
            h = sp['eye'] if size in ('single', 'close') else both
            wall_src, at = full_wall, (960 - 110 * sign, 440) if size == 'close' else (960 - 330 * sign, 400) if size == 'single' else (960, 520) if size == 'ecu' else (960, 430)
        keep = {k: d['front'][k] for k in ('faces', 'looks', 'poses') if k in d['front']}
        d['front'] = {**sp, **keep}
        d['also'] = [dict(o, faces=[[0, last_face.get(listener, 'neutral')]], looks=[[0, 0.7 * -sign]]) for o in others]
        # a pose changed within the line, on a word: the drawing swaps with a small settle (pose to pose, as in the genre)
        for person, entry in [(who, d['front'])] + [(listener, o) for o in d['also'] if not o.get('near')]:
            swaps = [[frame_of(word, span) - start, cast_key(person, pose), stand(cast_key(person, pose), entry['foot'][0], entry['foot'][1], hz, ch)['scale']]
                     for word, pose in (note.get('swap') or {}).get(person, [])]
            if swaps:
                entry['swaps'] = swaps
                posing[person] = pose  # the last swap holds into the next lines
        d['room'].update(src=wall_src, zoom=1, cx=960)
        wall = pathlib.Path(wall_src).stem
        if cp.get('move') == 'push':
            base_zoom = [1.0, 1.14]  # a slow push in over the line, as the feeling builds
        if z > 1:
            d['cam'].update(focus=inside(aim(z, h, at)), zoom=[round(z * v, 3) for v in base_zoom], pan=[0, 0])
        else:
            d['cam'].update(focus=[960, 600], zoom=base_zoom, pan=[0, 0])
    if camera and cp.get('roll'):
        d['cam']['roll'] = cp['roll']
    # the face changes before the words where the shot has time for it
    before = last_face.get(who)
    if before and before != emotion and not effect and size != 'medium':
        d['front']['faces'] = [[0, before], [8, emotion]]
    last_face[who] = emotion
    if camera:
        # the face moves within the line: the speaker turns to "then" at the stress (or halfway), the listener answers it
        turn_at = (stress - start) if stress is not None else round((span[-1]['e'] * FPS - start) / 2)
        if note.get('then'):
            d['front']['faces'] = d['front']['faces'] + [[max(1, turn_at), note['then']]]
            last_face[who] = note['then']
        answer = note.get('listener') or REACT.get(note.get('then') or emotion)
        if answer and d.get('also'):
            d['also'][0]['faces'] = d['also'][0]['faces'] + [[max(1, turn_at + 5), answer]]
            last_face[listener] = answer
    if emotion == 'shy':
        d['front']['looks'] = [[0, 0.8 * -sign], [30, 0.6 * sign]]
    elif emotion in AWAY and size == 'medium':
        d['front']['looks'] = [[0, 0.7 * sign], [26, 0.4 * -sign], [40, 0.7 * sign]]
    if note.get('gesture'):
        d['front']['poses'] = [[0, ''], [6 if size == 'medium' else 8, note['gesture']]]
    if 'back' in spot:
        back = {'who': listener, **spot['back']}
        if 'start' in d:
            back.update(hop=30 * level, hopF=d.pop('start'), decay=12)
        else:
            back.update(hop=5, hopF=round(span[-1]['e'] * FPS))
        d['back'] = back
    if note.get('mood') == 'tense':
        d['mood'] = {'color': TENSE, 'amount': 0.75 * min(level, 1.2)}
        if not dimmed:
            d['mood']['fade'] = 30
        dimmed = True
    else:
        dimmed = False
    if effect == 'rays':
        d.update(rays={'color': '#F2C230', 'ray': '#F7D769'}, flash=True)
        d['cam'].update(zoom=[1.12, 1.16], punchF=start, punch=-0.1)
    if note.get('gesture'):
        hit('gesture', start + d['front']['poses'][1][0])
    if d['cam'].get('punchF') is not None and not effect:
        hit('punch', d['cam']['punchF'] + 3)
    if effect == 'rays':
        hit('rays', start)
    if d.get('mood', {}).get('fade'):
        hit('tense', start + 6)
    if d.get('back', {}).get('decay'):
        hit('start', d['back']['hopF'])
    if emotion == 'shy':
        hit('shy', start + 8)
    if ep.get('captions'):
        d['caption'] = line['text']
    directed.append(d)
    shots.append({'id': sid, 'size': size, 'key': 30, 'note': f'{who}, {emotion}' + (f', {note["gesture"]}' if note.get('gesture') else ''), 'scene': scene, 'front': [who],
                  'back': [listener] if 'back' in spot else [], 'wall': wall, 'speaker': who, 'moving': False, 'feet': size == 'full'})
    if size == 'full' or camera:
        shots[-1]['front'].append(listener)
    if camera and cp.get('pause') and i:
        # the director's breath before the line: the sky over them, from just after the last word
        p_ = json.loads(json.dumps(d))
        p_['id'] = pid = f'{sid}P'
        ground = load_json(PROJECTS / plan['place'] / 'ground.json')
        hz = ground['horizon'] * 1080
        p_['front'] = {**p_['front'], 'hidden': True}
        p_['also'] = []
        p_['room'].update(src=f'{plan["place"]}/{plan.get("full_wall", "wide")}.png', zoom=1, cx=960, blur=1)
        p_['cam'] = {'zoom': [2.0, 2.12], 'pan': [0, 0], 'focus': aim(2.0, [960, hz - 170], (960, 520))}
        p_.pop('caption', None)
        directed.append(p_)
        shots.append({'id': pid, 'size': 'insert', 'key': 10, 'note': 'the sky, a breath', 'scene': scene, 'front': [], 'back': [], 'wall': wall, 'speaker': who, 'moving': False, 'feet': False})
        inserts.append((len(edit), [{'shot': pid, 'at': f'f:{round(spans[i - 1][-1]["e"] * FPS) + 6}'}]))
    edit.append({'shot': sid, 'at': f'f:{start}'})
    if camera and note.get('cut') == 'react' and stress is not None:
        # a close shot of the listener as the stress word lands, then back to the speaker where its clock had got to
        r = json.loads(json.dumps(d))
        r['id'] = rid = f'{sid}R'
        z = CAM_ZOOM['close']
        # the listener close in the line's own staging (its poses and places), the speaker beside
        if d.get('also') and not d['also'][0].get('near'):
            lis, spk = d['also'][0], d['front']
        else:
            fy = feet_at(plan.get('full_depth', 0.75))
            lis = stand(cast_key(listener, posing.get(listener)), mate['foot'][0], fy, hz)
            spk = stand(cast_key(who, posing.get(who)), spot['foot'][0], fy, hz)
        r['front'] = {**lis, 'faces': [[0, last_face.get(listener, 'neutral')]], 'looks': [[0, 0.7 * -sign]]}
        r['also'] = [{**{k: v for k, v in spk.items() if k != 'swaps'}, 'faces': [[0, emotion]], 'looks': [[0, 0.7 * sign]]}]
        r['room'].update(src=f'{plan["place"]}/{plan.get("full_wall", "wide")}.png', zoom=1, cx=960)
        r['cam'] = {'zoom': [z * 1.02, z * 1.06], 'pan': [0, 0], 'focus': inside(aim(z, lis['eye'], (960 + 110 * sign, 440)))}
        r.pop('caption', None)
        directed.append(r)
        shots.append({**shots[-1], 'id': rid, 'size': 'close', 'note': f'{listener} reacts', 'speaker': who})
        a, b = stress - 2, stress + 34
        # the next line's cut comes first when the stress falls late: then the reaction runs on to it
        nxt = round(spans[i + 1][0]['s'] * FPS) - ep.get('lead', 2) if i + 1 < len(spans) else None
        if nxt is not None and i + 1 < len(camera_plan) and camera_plan[i + 1].get('pause'):
            nxt = min(nxt, round(span[-1]['e'] * FPS) + 6)  # the sky insert before the next line comes first
        cut_in = {'shot': rid, 'at': f'f:{a}', 'from': a - start}
        if a > start + 3 and (nxt is None or a < nxt - 6):
            inserts.append((len(edit), [cut_in] + ([{'shot': sid, 'at': f'f:{b}', 'from': b - start}] if nxt is None or b < nxt - 6 else [])))

ep['shots'], ep['edit'] = shots, edit
save_json(folder / 'directed.json', directed)
source = json.loads((folder / 'episode.json').read_text(encoding='utf-8'))
end = round(words[-1]['e'] * FPS)
starts = [int(e['at'][2:]) for e in edit] + [end + 30]
# each place has its own air, and the steps land when the drawing's foot does
for n, name in enumerate(scene_of):
    if n and scene_of[n - 1] == name:
        continue
    upto = next((starts[k] for k in range(n, len(scene_of)) if scene_of[k] != name), starts[-1])
    ambience = places[name].get('ambience', 'room_tone')
    events += [[f'f:{f}', ambience, 0.1, 'onset'] for f in range(starts[n], upto, int(CATALOGUE[ambience]['seconds'] * FPS) - 15)]
for n, s in enumerate(shots):
    if s['moving']:
        events += [[f'f:{f}', 'step', 0.16, 'onset'] for f in range(starts[n] + (-starts[n] % STEP), starts[n + 1], STEP)]
music = ep.get('music', 'music')
sound = {'events': events, 'levels': (ep.get('sound') or {}).get('levels') or {'sfx_lu': -13.0, 'music_lu': -19.0}}
if music:
    sound['music'] = {'clip': music}
used = {e[1] for e in events} | ({music} if music else set())
sound['clips'] = {n: [CATALOGUE[n]['prompt'], CATALOGUE[n]['seconds']] for n in sorted(used)}
# from the last position back, and at one position the later insert first, so they land in the order they were made
for _, (at, entries) in sorted(enumerate(inserts), key=lambda x: (x[1][0], x[0]), reverse=True):
    edit[at:at] = entries
source.update(shots=shots, edit=edit, sound=sound)
(folder / 'episode.json').write_text(json.dumps(source, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
for dd in directed:
    for person in [dd.get('front')] + (dd.get('also') or []):
        if person and person['who'] not in cast:
            cast.append(person['who'])
options = ep.get('cast_options') or {}
project = ep['project']
var = lambda c: c.replace('/', '__')
imports = '\n'.join(f"import {var(c)} from '../../cast/{c}/parts.json';" for c in cast)
members = ', '.join(f"{json.dumps(c)}: {{ ...{var(c)}, dir: '{project}/cast/{c}', {''.join(f'{k}: {json.dumps(v)}, ' for k, v in options.get(c, {}).items())}}} as unknown as PuppetParts" for c in cast)
(folder / 'shots.tsx').write_text(f"""// Generated by npm run direct from episode.json: change the direction there, not this file.
import {{ Directed, PuppetParts, VoiceWord, autoShots }} from '@engine';
{imports}
import spec from './directed.json';
import WORDS from './words.json';

const all = autoShots(spec as Directed[], {{ {members} }}, WORDS as VoiceWord[]);
""" + '\n'.join(f'export const {d["id"]} = all.{d["id"]};' for d in directed) + '\n', encoding='utf-8')
index = folder / 'index.tsx'
source_index = index.read_text(encoding='utf-8')
if 'puppet: true' not in source_index:
    index.write_text(re.sub(r"(defineEpisode\('\w+', \{\n)", r"\1  puppet: true,\n  grain: false,\n  vignette: false,\n", source_index), encoding='utf-8')
print(f'{slug}: {len(directed)} shots: ' + ', '.join(f'{s["id"]} {s["size"]}' for s in shots))
print('Next: npm run plan, npm run check, the storyboard.')
