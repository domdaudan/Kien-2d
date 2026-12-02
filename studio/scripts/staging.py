"""Check that an episode's shots make sense together, before the storyboard is drawn. Used by npm run check and npm run board.

In episode.json, for a scene with people in it:

  "blocking": {"cafe": {"layout": "facing", "left": "boy", "right": "girl", "walls": {"boy": "opposite", "girl": "wide"}}}
  layout: "facing" (they look at each other), "side" (they stand side by side and look the same way) or "walking". left, right: their side of the screen, which
  holds for the whole scene. walls: the background seen behind each of them: two people facing each other have different walls behind them.

  a walking scene: {"street": {"layout": "walking", "who": "boy", "dir": 1, "place": "<project>/scenes/street", "ambience": "..."}}. dir 1 walks to the right, -1 to the left, for the whole scene.

  each shot: {"scene": "cafe", "front": ["boy"], "back": ["girl"], "wall": "opposite", "speaker": "boy", "moving": false, "feet": true}
  front: who faces the camera. back: who has their back to it. speaker: who talks in this shot. moving: the character travels. feet: the feet are in frame.
"""


def problems(ep):
    """(errors, warnings) for one episode."""
    errors, warnings = [], []
    blocking, shots, cast = ep.get('blocking') or {}, ep.get('shots') or [], ep.get('cast') or []
    if ep.get('render') != 'puppet':
        return errors, warnings
    if len(cast) > 1 and not blocking:
        warnings.append('two or more people and no "blocking": say where they stand (scripts/staging.py)')
    for s in shots:
        name = s.get('id', '?')
        if s.get('moving') and s.get('feet'):
            errors.append(f'{name}: the character moves with the feet in frame: frame it above the waist, or hold them still')
        if s.get('side_view') and s.get('speaker') in (s.get('front') or []):
            warnings.append(f'{name}: {s["speaker"]} speaks in a side view, which has no moving mouth: keep it a thought over the picture, or use "walk": "toward"')
        plan = blocking.get(s.get('scene'))
        if not plan:
            if blocking:
                warnings.append(f'{name}: no "scene" from "blocking"')
            continue
        front, back = s.get('front') or [], s.get('back') or []
        if s.get('speaker') and s['speaker'] not in front:
            warnings.append(f'{name}: {s["speaker"]} speaks with their face out of the shot: keep it only for a reaction')
        for who in front + back:
            if who not in (plan.get('left'), plan.get('right'), plan.get('who')):
                errors.append(f'{name}: {who} is not in the blocking of "{s["scene"]}"')
        if plan.get('layout') == 'facing':
            if len(front) > 1 and (s.get('size') == 'full' or plan.get('framing') == 'camera'):
                # the genre's establishing frame: the camera stands side-on, both people face it and turn only their eyes to each other
                warnings.append(f'{name}: {" and ".join(front)} both face the camera in a full shot, turned to each other by their eyes only: check that it reads')
            elif len(front) > 1:
                errors.append(f'{name}: {" and ".join(front)} both face the camera, but in this scene they face each other: use a wide shot over one shoulder')
            if back and front and front[0] in back:
                errors.append(f'{name}: {front[0]} cannot be both front and back')
            wall = (plan.get('walls') or {}).get(front[0]) if front else None
            # framed by a camera_plan setup, a side-on shot shows the setting ahead, not the wall behind one person
            if wall and s.get('wall') and s['wall'] != wall and plan.get('framing') != 'camera':
                errors.append(f'{name}: looking at {front[0]} shows the wall "{wall}", not "{s["wall"]}"')
            if not wall and front:
                warnings.append(f'{name}: no wall behind {front[0]} in "walls"')
        elif back and front:
            errors.append(f'{name}: they stand side by side, so one cannot face the camera with the other\'s back to it')
    return errors, warnings
