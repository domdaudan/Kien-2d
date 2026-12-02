"""Record the user's approval, so the next step may run (from studio/). Only after the user has really said yes.

    npm run approve -- <slug> script|storyboard      an episode's script or storyboard
    npm run approve -- <project> style|cast|scenes   a project's style, characters or settings
An episode's approval is fingerprinted: if the script (or the shots and edit) change afterwards, the step stops until it is approved again.
    add --undo to take it back
"""
import json, pathlib, sys

from wi import PROJECTS, approval_hash

args = [a for a in sys.argv[1:] if a != '--undo']
if len(args) != 2:
    raise SystemExit(__doc__)
name, what = args
root = PROJECTS
if what in ('script', 'storyboard'):
    found = list(root.glob(f'*/episodes/{name}/episode.json'))
elif what in ('style', 'cast', 'scenes'):
    found = list(root.glob(f'{name}/project.json'))
else:
    raise SystemExit(__doc__)
if len(found) != 1:
    raise SystemExit(f'"{name}": found {len(found)} matches for {what}')
d = json.loads(found[0].read_text(encoding='utf-8'))
yes = '--undo' not in sys.argv
d.setdefault('approvals', {})[what] = yes
if what in ('script', 'storyboard'):  # remember what was approved, so a later change is noticed
    hashes = d.setdefault('approved_hash', {})
    if yes:
        hashes[what] = approval_hash(d, what)
    else:
        hashes.pop(what, None)
    if not hashes:
        del d['approved_hash']
found[0].write_text(json.dumps(d, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
print(f'{name}: {what} {"approved" if yes else "not approved"}')
